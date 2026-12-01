// @not-prod-safe — drives the panel calendar cores against this file's own freshly migrated test-only local D1 (writes bloqueos, liberaciones, ajustes) and serves .ics files from a temp directory.
// Panel calendar handlers (task adm-2.4; design D-7 table, D-4, D-5, D-6, D-17) called with the
// dev-bypass env against a REAL local D1, plus the 401 path. The sync cases use a REAL local iCal
// server (scripts/serve-static.mjs). No HTTP or DB mock (P-07).
import { mkdtempSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db/client";
import { hayEmpalme } from "@/db/bloqueos";
import { handleDisponibilidad } from "@/lib/server/disponibilidad";
import {
  handleBloqueo,
  handleBloqueoCrear,
  handleImportar,
  handleSincronizar,
  handleToken,
  type CalendarioEnv,
} from "@/lib/server/panel-calendario";
// @ts-expect-error -- plain node:http helper written as .mjs so it also runs standalone (RD-34); typed below.
import { serveStatic as serveStaticUntyped } from "../../scripts/serve-static.mjs";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const serveStatic = serveStaticUntyped as (dir: string, port: number) => Promise<Server>;

const SITE = "http://localhost:8787";
const SITE_URL = "https://sitio-pendiente.invalid";
const AHORA = new Date("2026-12-01T10:00:00.000Z");
const T0 = "2026-11-01T00:00:00.000Z";
const deps = { fetch: (i: RequestInfo | URL, init?: RequestInit) => fetch(i, init), now: () => AHORA };

let fresh: TestD1;
let server: Server;
let dir: string;
let base: string;

beforeAll(async () => {
  clave = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  jwk = (await crypto.subtle.exportKey("jwk", clave.publicKey)) as JsonWebKey;
  fresh = await getFreshMigratedD1();
  dir = mkdtempSync(path.join(tmpdir(), "cb-panel-cal-"));
  server = await serveStatic(dir, 0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise((r) => server?.close(r));
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare(
      "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL WHERE id = 1",
    ),
  ]);
});

const dev = (over: Partial<CalendarioEnv> = {}): CalendarioEnv => ({
  ACCESS_DEV_BYPASS: "1",
  SITE_ENV: "development",
  DB: fresh.db,
  NEXT_PUBLIC_SITE_URL: SITE_URL,
  ...over,
});
/** Production rule with the dev bypass inert (it only works with SITE_ENV=development). */
const prodBypassInert = (over: Partial<CalendarioEnv> = {}): CalendarioEnv =>
  dev({ SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]", ...over });

const req = (method: string, ruta: string, body?: unknown, init: { origin?: string | null; raw?: string; jwt?: string } = {}) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (init.jwt) headers.set("Cf-Access-Jwt-Assertion", init.jwt);
  if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
  const cuerpo = init.raw ?? (body === undefined ? undefined : JSON.stringify(body));
  return new Request(`${SITE}${ruta}`, { method, headers, ...(cuerpo === undefined || method === "GET" ? {} : { body: cuerpo }) });
};

// A GRANTED production guard, so the production URL rule of D-5 runs behind a real Access check:
// a test RS256 key whose JWKS is served by the injected certs fetch (the tests/unit/access.test.ts
// precedent); every other URL goes to the real network / real local server.
const AUD = "aud-panel-calendario";
let domainSeq = 0;
let clave: CryptoKeyPair;
let jwk: JsonWebKey;
const b64url = (d: string | Uint8Array) => Buffer.from(typeof d === "string" ? new TextEncoder().encode(d) : d).toString("base64url");
async function prodConAcceso(): Promise<{ env: CalendarioEnv; jwt: string; deps: typeof deps }> {
  const dominio = `t${++domainSeq}.panel-calendario.cloudflareaccess.com`;
  const nowS = Math.floor(AHORA.getTime() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" }));
  const body = b64url(JSON.stringify({ aud: [AUD], iss: `https://${dominio}`, exp: nowS + 600, nbf: nowS - 10, iat: nowS - 10, email: "owner@example.com" }));
  const firma = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", clave.privateKey, new TextEncoder().encode(`${header}.${body}`));
  const certsUrl = `https://${dominio}/cdn-cgi/access/certs`;
  return {
    env: { SITE_ENV: "production", ACCESS_TEAM_DOMAIN: dominio, ACCESS_AUD: AUD, DB: fresh.db, NEXT_PUBLIC_SITE_URL: SITE_URL },
    jwt: `${header}.${body}.${b64url(new Uint8Array(firma))}`,
    deps: {
      now: () => AHORA,
      fetch: async (i: RequestInfo | URL, init?: RequestInit) =>
        String(i) === certsUrl ? new Response(JSON.stringify({ keys: [{ ...jwk, kid: "k1", alg: "RS256", use: "sig" }] })) : fetch(i, init),
    },
  };
}
const leer = async (r: Response) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> });

async function seed(origen: "manual" | "airbnb" | "propuesta", llegada: string, salida: string, extra: Record<string, unknown> = {}): Promise<number> {
  const row: Record<string, unknown> = {
    origen,
    llegada,
    salida,
    nota: null,
    propuesta_id: origen === "propuesta" ? Math.floor(Math.random() * 1e9) + 1 : null,
    tipo_airbnb: origen === "airbnb" ? "no_disponible" : null,
    creado_en: T0,
    actualizado_en: T0,
    ...extra,
  };
  const keys = Object.keys(row);
  const r = await fresh.db
    .prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")}) RETURNING id`)
    .bind(...Object.values(row))
    .first<{ id: number }>();
  return r!.id;
}
const fila = (id: number) => fresh.db.prepare("SELECT * FROM bloqueos WHERE id = ?").bind(id).first<Record<string, unknown>>();
const airbnb = async () =>
  (await fresh.db.prepare("SELECT llegada, salida, tipo_airbnb FROM bloqueos WHERE origen = 'airbnb' ORDER BY llegada").all()).results;
const libs = async () => (await fresh.db.prepare("SELECT llegada, salida FROM liberaciones ORDER BY llegada").all()).results;
const ajustes = () => fresh.db.prepare("SELECT * FROM ajustes WHERE id = 1").first<Record<string, unknown>>();
const libre = async (llegada: string, salida: string) => !(await hayEmpalme(getDb(fresh.db), llegada, salida));
/** The public availability endpoint's answer for the range (GET /api/disponibilidad core). */
const disponible = async (llegada: string, salida: string) =>
  ((await (await handleDisponibilidad(new Request(`${SITE}/api/disponibilidad?llegada=${llegada}&salida=${salida}`), { DB: fresh.db })).json()) as { disponible: boolean })
    .disponible;

const crear = (body: unknown, env = dev()) => handleBloqueoCrear(req("POST", "/panel/calendario/bloqueos", body), env, deps);
const editar = (id: number | string, body: unknown, env = dev()) => handleBloqueo(req("POST", `/panel/calendario/bloqueos/${id}`, body), String(id), env, deps);
const borrar = (id: number | string, env = dev()) => handleBloqueo(req("DELETE", `/panel/calendario/bloqueos/${id}`), String(id), env, deps);

describe("POST /panel/calendario/bloqueos (create)", () => {
  it("creates manual blocks and reports an overlap with empalme", async () => {
    const a = await leer(await crear({ llegada: "2031-03-10", salida: "2031-03-14", nota: "Renta WhatsApp – familia López" }));
    expect(a.status).toBe(200);
    expect(a.body).toEqual({ id: expect.any(Number), empalme: false });
    const b = await leer(await crear({ llegada: "2031-03-12", salida: "2031-03-16" }));
    expect(b.body).toEqual({ id: expect.any(Number), empalme: true });
    expect(await fila(a.body["id"] as number)).toMatchObject({ origen: "manual", llegada: "2031-03-10", salida: "2031-03-14", nota: "Renta WhatsApp – familia López" });
    expect(await fila(b.body["id"] as number)).toMatchObject({ origen: "manual", nota: null });
  });

  it("answers 400 field errors and writes nothing", async () => {
    const casos: [unknown, Record<string, string>][] = [
      [{}, { llegada: "required", salida: "required" }],
      [{ llegada: "2031-03-14", salida: "2031-03-14" }, { salida: "after_llegada" }],
      [{ llegada: "2031-03-14", salida: "2031-03-10" }, { salida: "after_llegada" }],
      [{ llegada: "14/03/2031", salida: "2031-03-20" }, { llegada: "invalid" }],
      [{ llegada: "2031-03-10", salida: "2031-03-14", nota: "x".repeat(501) }, { nota: "too_long" }],
    ];
    for (const [body, fields] of casos) {
      const r = await leer(await crear(body));
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect(r.body).toEqual({ error: "validation", fields });
    }
    expect((await fresh.db.prepare("SELECT COUNT(*) AS n FROM bloqueos").first<{ n: number }>())?.n).toBe(0);
  });
});

describe("POST / DELETE /panel/calendario/bloqueos/[id]", () => {
  it("editing a lone block → empalme:false; editing it onto another block → empalme:true", async () => {
    const id = await seed("manual", "2031-03-01", "2031-03-03");
    await seed("manual", "2031-03-10", "2031-03-14");
    expect(await leer(await editar(id, { llegada: "2031-03-01", salida: "2031-03-04" }))).toEqual({ status: 200, body: { id, empalme: false } });
    expect(await fila(id)).toMatchObject({ salida: "2031-03-04", actualizado_en: AHORA.toISOString() });
    expect(await leer(await editar(id, { llegada: "2031-03-08", salida: "2031-03-11" }))).toEqual({ status: 200, body: { id, empalme: true } });
  });

  it("refuses Airbnb and proposal blocks with 409 read_only and leaves them unchanged", async () => {
    for (const origen of ["airbnb", "propuesta"] as const) {
      const id = await seed(origen, "2031-03-20", "2031-03-22");
      const antes = await fila(id);
      expect(await leer(await editar(id, { llegada: "2031-03-20", salida: "2031-03-25" }))).toEqual({ status: 409, body: { error: "read_only" } });
      expect(await leer(await borrar(id))).toEqual({ status: 409, body: { error: "read_only" } });
      expect(await fila(id)).toEqual(antes);
    }
  });

  it("answers 404 for an unknown or malformed id, and validates the edit body first", async () => {
    for (const id of ["999999", "abc", "0", "01"]) {
      expect((await leer(await editar(id, { llegada: "2031-03-01", salida: "2031-03-02" }))).status, id).toBe(404);
      expect(await leer(await borrar(id))).toEqual({ status: 404, body: { error: "not_found" } });
    }
    expect((await leer(await editar("abc", { llegada: "2031-03-02", salida: "2031-03-01" }))).body).toEqual({
      error: "validation",
      fields: { salida: "after_llegada" },
    });
  });

  it("a delete removes the block and its echo in the same request and frees its nights", async () => {
    const id = await seed("manual", "2031-03-20", "2031-03-24");
    await seed("airbnb", "2031-03-20", "2031-03-24");
    expect(await leer(await borrar(id))).toEqual({ status: 200, body: { id } });
    expect(await fila(id)).toBeNull();
    expect(await airbnb()).toEqual([]);
    expect(await libs()).toEqual([{ llegada: "2031-03-20", salida: "2031-03-24" }]);
    expect(await libre("2031-03-20", "2031-03-24")).toBe(true);
    expect(await disponible("2031-03-20", "2031-03-24")).toBe(true);
  });

  it("a shift removes the echo only over the nights it leaves and records only those nights", async () => {
    const id = await seed("manual", "2031-03-10", "2031-03-14");
    await seed("airbnb", "2031-03-10", "2031-03-14");
    expect(await leer(await editar(id, { llegada: "2031-03-12", salida: "2031-03-16" }))).toEqual({ status: 200, body: { id, empalme: false } });
    expect(await airbnb()).toEqual([{ llegada: "2031-03-12", salida: "2031-03-14", tipo_airbnb: "no_disponible" }]);
    expect(await libs()).toEqual([{ llegada: "2031-03-10", salida: "2031-03-12" }]);
    expect(await libre("2031-03-10", "2031-03-12")).toBe(true);
    expect(await disponible("2031-03-10", "2031-03-12")).toBe(true);
  });

  it("an extension records no liberation and keeps the echo; editing the echoed block → empalme:false", async () => {
    const id = await seed("manual", "2031-03-01", "2031-03-03");
    await seed("airbnb", "2031-03-01", "2031-03-03");
    expect(await leer(await editar(id, { llegada: "2031-03-01", salida: "2031-03-04" }))).toEqual({ status: 200, body: { id, empalme: false } });
    expect(await libs()).toEqual([]);
    expect(await airbnb()).toEqual([{ llegada: "2031-03-01", salida: "2031-03-03", tipo_airbnb: "no_disponible" }]);
  });

  it("a note-only edit of an echoed block → empalme:false, echo still stored, nothing released", async () => {
    const id = await seed("manual", "2031-03-01", "2031-03-03", { nota: "antes" });
    await seed("airbnb", "2031-03-01", "2031-03-03");
    expect(await leer(await editar(id, { llegada: "2031-03-01", salida: "2031-03-03", nota: "después" }))).toEqual({
      status: 200,
      body: { id, empalme: false },
    });
    expect(await fila(id)).toMatchObject({ nota: "después" });
    expect(await airbnb()).toHaveLength(1);
    expect(await libs()).toEqual([]);
  });

  it("a merged echo over two adjacent blocks: shrinking one → empalme:false with the remainder kept; deleting it frees its nights at once", async () => {
    const a = await seed("manual", "2031-03-01", "2031-03-03");
    const b = await seed("manual", "2031-03-03", "2031-03-05");
    await seed("airbnb", "2031-03-01", "2031-03-05");
    expect(await leer(await editar(a, { llegada: "2031-03-01", salida: "2031-03-02" }))).toEqual({ status: 200, body: { id: a, empalme: false } });
    expect(await airbnb()).toEqual([
      { llegada: "2031-03-01", salida: "2031-03-02", tipo_airbnb: "no_disponible" },
      { llegada: "2031-03-03", salida: "2031-03-05", tipo_airbnb: "no_disponible" },
    ]);
    expect(await leer(await borrar(a))).toEqual({ status: 200, body: { id: a } });
    expect(await libre("2031-03-01", "2031-03-03")).toBe(true);
    expect(await disponible("2031-03-01", "2031-03-03")).toBe(true);
    expect(await disponible("2031-03-03", "2031-03-05")).toBe(false);
    expect(await airbnb()).toEqual([{ llegada: "2031-03-03", salida: "2031-03-05", tipo_airbnb: "no_disponible" }]);
    expect(await fila(b)).toMatchObject({ llegada: "2031-03-03", salida: "2031-03-05" });
    expect(await libre("2031-03-03", "2031-03-05")).toBe(false);
  });

  it("moving onto a not-available night outside the previous range, or onto an Airbnb reservation → empalme:true", async () => {
    const id = await seed("manual", "2031-03-01", "2031-03-03");
    await seed("airbnb", "2031-03-05", "2031-03-07");
    expect(await leer(await editar(id, { llegada: "2031-03-01", salida: "2031-03-06" }))).toEqual({ status: 200, body: { id, empalme: true } });
    const otro = await seed("manual", "2031-04-01", "2031-04-03");
    await seed("airbnb", "2031-04-10", "2031-04-12", { tipo_airbnb: "reserva" });
    expect(await leer(await editar(otro, { llegada: "2031-04-09", salida: "2031-04-11" }))).toEqual({ status: 200, body: { id: otro, empalme: true } });
  });
});

describe("POST /panel/calendario/importar", () => {
  const importar = (body: unknown, env = dev()) => handleImportar(req("POST", "/panel/calendario/importar", body), env, deps);
  const importarProd = async (body: unknown) => {
    const p = await prodConAcceso();
    return handleImportar(req("POST", "/panel/calendario/importar", body, { jwt: p.jwt }), p.env, p.deps);
  };

  it("stores a valid URL and answers only its mask", async () => {
    const url = "https://www.airbnb.mx/calendar/ical/123456.ics?s=abcd1234";
    const r = await leer(await importar({ url }));
    expect(r).toEqual({ status: 200, body: { mascara: "https://www.airbnb.mx/…1234" } });
    expect(JSON.stringify(r.body)).not.toContain("123456");
    expect((await ajustes())?.["ical_import_url"]).toBe(url);
    expect((await leer(await importar({ url: `${base}/cal.ics` }))).body).toEqual({ mascara: `${base}/….ics` });
  });

  it("accepts URLs from other Airbnb country sites under the production rule", async () => {
    for (const url of [
      "https://www.airbnb.pl/calendar/ical/1.ics?s=x1y2",
      "https://www.airbnb.co.in/calendar/ical/1.ics?s=x1y2",
      "https://www.airbnb.com.au/calendar/ical/1.ics?s=x1y2",
    ]) {
      const r = await leer(await importarProd({ url }));
      expect(r.status, url).toBe(200);
      expect(r.body["mascara"]).toBe(`${new URL(url).origin}/…x1y2`);
      expect((await ajustes())?.["ical_import_url"]).toBe(url);
    }
  });

  it("rejects non-Airbnb, non-https and non-string URLs with 400 and leaves D1 unchanged", async () => {
    await fresh.db.prepare("UPDATE ajustes SET ical_import_url = 'https://www.airbnb.com/calendar/ical/9.ics?s=prev' WHERE id = 1").run();
    const antes = await ajustes();
    for (const url of ["https://example.com/cal.ics", "https://airbnb.ab.io/calendar/ical/1.ics", "http://www.airbnb.mx/calendar/ical/1.ics", `${base}/cal.ics`]) {
      expect(await leer(await importarProd({ url })), url).toEqual({ status: 400, body: { error: "validation", fields: { url: "invalid" } } });
    }
    for (const body of [{}, { url: 42 }, { url: null }]) {
      expect((await leer(await importar(body))).status).toBe(400);
    }
    expect(await ajustes()).toEqual(antes);
  });

  it('"" clears the URL, every sync_* column and every Airbnb block, keeping manual and proposal blocks', async () => {
    await fresh.db
      .prepare("UPDATE ajustes SET ical_import_url = ?, sync_ultima_en = ?, sync_ultimo_resultado = 'ok', sync_ultimos_eventos = 1 WHERE id = 1")
      .bind("https://www.airbnb.mx/calendar/ical/1.ics?s=abcd", T0)
      .run();
    await seed("airbnb", "2031-06-01", "2031-06-05", { tipo_airbnb: "reserva" });
    const m = await seed("manual", "2031-06-10", "2031-06-12");
    const p = await seed("propuesta", "2031-06-20", "2031-06-22");
    expect(await leer(await importar({ url: "" }))).toEqual({ status: 200, body: { mascara: null } });
    expect(await ajustes()).toMatchObject({
      ical_import_url: null,
      sync_ultima_en: null,
      sync_ultimo_resultado: null,
      sync_ultimo_detalle: null,
      sync_ultimos_eventos: null,
    });
    expect(await airbnb()).toEqual([]);
    expect(await fila(m)).not.toBeNull();
    expect(await fila(p)).not.toBeNull();
    expect(await libre("2031-06-01", "2031-06-05")).toBe(true);
  });
});

describe("POST /panel/calendario/sincronizar", () => {
  const sincronizar = (env = dev(), d = deps) => handleSincronizar(req("POST", "/panel/calendario/sincronizar"), env, d);
  const ICS = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Airbnb Inc//Hosting Calendar 0.8.8//EN",
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20310601",
    "DTEND;VALUE=DATE:20310605",
    "SUMMARY:Reserved",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20310610",
    "DTEND;VALUE=DATE:20310612",
    "SUMMARY:Airbnb (Not available)",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  const setUrl = (url: string) => fresh.db.prepare("UPDATE ajustes SET ical_import_url = ? WHERE id = 1").bind(url).run();

  it("200 {resultado:'ok', eventos, en} with the blocks stored and the sync recorded", async () => {
    writeFileSync(path.join(dir, "cal.ics"), ICS);
    await setUrl(`${base}/cal.ics`);
    expect(await leer(await sincronizar())).toEqual({ status: 200, body: { resultado: "ok", eventos: 2, en: AHORA.toISOString() } });
    expect(await airbnb()).toHaveLength(2);
    expect(await ajustes()).toMatchObject({ sync_ultimo_resultado: "ok", sync_ultima_en: AHORA.toISOString(), sync_ultimos_eventos: 2 });
  });

  it("409 no_url when no URL is stored, recording nothing", async () => {
    expect(await leer(await sincronizar())).toEqual({ status: 409, body: { error: "no_url" } });
    expect((await ajustes())?.["sync_ultimo_resultado"]).toBeNull();
  });

  it("502 sync_failed with the detail: invalid_ical, and invalid_url under the production rule", async () => {
    writeFileSync(path.join(dir, "malo.ics"), "esto no es un calendario");
    await setUrl(`${base}/malo.ics`);
    expect(await leer(await sincronizar())).toEqual({ status: 502, body: { error: "sync_failed", detalle: "invalid_ical" } });
    await setUrl(`${base}/cal.ics`);
    const p = await prodConAcceso();
    const r = await handleSincronizar(req("POST", "/panel/calendario/sincronizar", undefined, { jwt: p.jwt }), p.env, p.deps);
    expect(await leer(r)).toEqual({ status: 502, body: { error: "sync_failed", detalle: "invalid_url" } });
    expect(await ajustes()).toMatchObject({ sync_ultimo_resultado: "error", sync_ultimo_detalle: "invalid_url" });
  });

  it("409 sync_superseded when the URL is replaced while the sync fetches; nothing written", async () => {
    writeFileSync(path.join(dir, "cal.ics"), ICS);
    await setUrl(`${base}/cal.ics`);
    const otra = "https://www.airbnb.mx/calendar/ical/2.ics?s=bbbb";
    const conCambio = {
      ...deps,
      // Real fetch to the real local server; once it has answered, the stored URL is replaced in D1
      // before the sync writes (a genuine interleaving, no HTTP mock).
      fetch: async (i: RequestInfo | URL, init?: RequestInit) => {
        const r = await fetch(i, init);
        await setUrl(otra);
        return r;
      },
    };
    expect(await leer(await sincronizar(dev(), conCambio))).toEqual({ status: 409, body: { error: "sync_superseded" } });
    expect(await airbnb()).toEqual([]);
    expect(await ajustes()).toMatchObject({ ical_import_url: otra, sync_ultimo_resultado: null });
  });
});

describe("POST /panel/calendario/token", () => {
  it("regenerates the token and answers the full export URL from the site URL", async () => {
    const antes = (await ajustes())?.["ical_export_token"];
    const r = await leer(await handleToken(req("POST", "/panel/calendario/token"), dev(), deps));
    expect(r.status).toBe(200);
    const m = /^https:\/\/sitio-pendiente\.invalid\/calendario\/([A-Za-z0-9_-]{32})\.ics$/.exec(String(r.body["url"]));
    expect(m).not.toBeNull();
    expect((await ajustes())?.["ical_export_token"]).toBe(m?.[1]);
    expect(m?.[1]).not.toBe(antes);
    expect(Object.keys(r.body)).toEqual(["url"]);
  });
});

describe("guard-first preamble on every core (design D-7)", () => {
  type Core = { nombre: string; metodos: string[]; run: (r: Request, env: CalendarioEnv) => Promise<Response> };
  const cores: Core[] = [
    { nombre: "bloqueos", metodos: ["POST"], run: (r, e) => handleBloqueoCrear(r, e, deps) },
    { nombre: "bloqueos/[id]", metodos: ["POST", "DELETE"], run: (r, e) => handleBloqueo(r, "1", e, deps) },
    { nombre: "importar", metodos: ["POST"], run: (r, e) => handleImportar(r, e, deps) },
    { nombre: "sincronizar", metodos: ["POST"], run: (r, e) => handleSincronizar(r, e, deps) },
    { nombre: "token", metodos: ["POST"], run: (r, e) => handleToken(r, e, deps) },
  ];

  it.each(cores)("$nombre: 401 without Access (every exported method), 405 outside the allow-list, 403 cross origin, 413 over 16 KiB", async (c) => {
    const tokenAntes = (await ajustes())?.["ical_export_token"];
    for (const m of c.metodos) {
      expect(await leer(await c.run(req(m, "/panel/x", {}), prodBypassInert())), m).toEqual({ status: 401, body: { error: "unauthorized" } });
    }
    for (const m of ["GET", "PUT", "PATCH", ...(c.metodos.includes("DELETE") ? [] : ["DELETE"])]) {
      expect(await leer(await c.run(req(m, "/panel/x", m === "GET" ? undefined : {}), dev())), m).toEqual({ status: 405, body: { error: "method" } });
    }
    expect(await leer(await c.run(req("POST", "/panel/x", {}, { origin: "https://evil.example" }), dev()))).toEqual({ status: 403, body: { error: "origin" } });
    expect(await leer(await c.run(req("POST", "/panel/x", undefined, { raw: JSON.stringify({ a: "x".repeat(17 * 1024) }) }), dev()))).toEqual({
      status: 413,
      body: { error: "too_large" },
    });
    expect(await leer(await c.run(req("POST", "/panel/x", undefined, { raw: "{x" }), dev()))).toEqual({ status: 400, body: { error: "invalid_json" } });
    expect((await ajustes())?.["ical_export_token"]).toBe(tokenAntes);
  });

  it("503 without a DB binding and 500 storage on a D1 failure (real unmigrated D1), logged without values", async () => {
    const bodies: Record<string, unknown> = {
      bloqueos: { llegada: "2031-03-01", salida: "2031-03-02", nota: "nota-canario-551" },
      "bloqueos/[id]": { llegada: "2031-03-01", salida: "2031-03-02", nota: "nota-canario-551" },
      importar: { url: "https://www.airbnb.mx/calendar/ical/1.ics?s=canario551" },
      sincronizar: {},
      token: {},
    };
    for (const c of cores) {
      expect(await leer(await c.run(req("POST", "/panel/x", bodies[c.nombre]), dev({ DB: undefined }))), c.nombre).toEqual({
        status: 503,
        body: { error: "unavailable" },
      });
    }
    const vacio = await getUnmigratedD1();
    const lineas: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void lineas.push(a.map(String).join(" ")));
    try {
      for (const c of cores) {
        expect(await leer(await c.run(req("POST", "/panel/x", bodies[c.nombre]), dev({ DB: vacio.db }))), c.nombre).toEqual({
          status: 500,
          body: { error: "storage" },
        });
      }
    } finally {
      spy.mockRestore();
      await vacio.dispose();
    }
    expect(lineas.length).toBeGreaterThanOrEqual(cores.length);
    for (const l of lineas) {
      expect(l).toMatch(/^panel calendario: D1 failure: /);
      expect(l).not.toContain("canario");
    }
  });
});
