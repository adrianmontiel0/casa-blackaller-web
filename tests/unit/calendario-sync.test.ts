// @not-prod-safe — writes bloqueos, liberaciones and ajustes in this file's own freshly migrated test-only local D1 and serves .ics files from a temp directory.
// Airbnb iCal sync core (task adm-2.2; design D-4, D-17) against a REAL local D1 and a REAL local
// HTTP server (scripts/serve-static.mjs with its optional { onRequest, redirects } argument, AD-30).
// No HTTP mock (P-07): the timeout case uses a real TCP listener that accepts and never answers, and
// the network case a closed port.
import { mkdtempSync, writeFileSync } from "node:fs";
import type { IncomingMessage, Server } from "node:http";
import { createServer as createTcpServer, type AddressInfo, type Server as TcpServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb, type Db } from "@/db/client";
import { borrarUrlImportacionStatements } from "@/db/ajustes";
import { ejecutarLote, reemplazarAirbnbStatements } from "@/db/bloqueos";
import {
  ICAL_USER_AGENT,
  SYNC_MAX_BYTES,
  escribirSincronizacion,
  procesarCalendario,
  sincronizarAirbnb,
} from "@/lib/server/calendario-sync";
import { todayInMazatlan } from "@/lib/validation/propuesta";
// @ts-expect-error -- plain node:http helper written as .mjs so it also runs standalone (RD-34); typed below.
import { serveStatic as serveStaticUntyped } from "../../scripts/serve-static.mjs";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

type Redirects = Record<string, { status: number; location?: string }>;
const serveStatic = serveStaticUntyped as (
  dir: string,
  port: number,
  opts?: { onRequest?: (req: IncomingMessage) => void; redirects?: Redirects },
) => Promise<Server>;

const AHORA = new Date("2026-12-01T10:00:00.000Z");
const T0 = "2026-11-01T00:00:00.000Z";
const deps = { fetch: (i: RequestInfo | URL, init?: RequestInit) => fetch(i, init), now: () => AHORA };

let fresh: TestD1;
let db: Db;
let server: Server;
let dir: string;
let base: string;
const redirects: Redirects = {};
const recibidas: { url: string; headers: IncomingMessage["headers"] }[] = [];

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  db = getDb(fresh.db);
  dir = mkdtempSync(path.join(tmpdir(), "cb-sync-"));
  server = await serveStatic(dir, 0, { onRequest: (req) => void recibidas.push({ url: req.url ?? "", headers: req.headers }), redirects });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise((r) => server?.close(r));
  await fresh?.dispose();
});
beforeEach(async () => {
  recibidas.length = 0;
  for (const k of Object.keys(redirects)) delete redirects[k];
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare(
      "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL WHERE id = 1",
    ),
  ]);
});

const env = (siteEnv = "development") => ({ DB: fresh.db, SITE_ENV: siteEnv });

const setUrl = (url: string | null) => fresh.db.prepare("UPDATE ajustes SET ical_import_url = ? WHERE id = 1").bind(url).run();
const ajustes = () =>
  fresh.db
    .prepare("SELECT ical_import_url, sync_ultima_en, sync_ultimo_resultado, sync_ultimo_detalle, sync_ultimos_eventos FROM ajustes WHERE id = 1")
    .first<Record<string, unknown>>();
const airbnb = async () =>
  (await fresh.db.prepare("SELECT llegada, salida, tipo_airbnb FROM bloqueos WHERE origen = 'airbnb' ORDER BY llegada, salida").all()).results;
const otros = async () => (await fresh.db.prepare("SELECT * FROM bloqueos WHERE origen <> 'airbnb' ORDER BY id").all()).results;
const libs = async () => (await fresh.db.prepare("SELECT id, llegada, salida FROM liberaciones ORDER BY llegada").all()).results;

async function seedBloqueo(origen: "manual" | "propuesta" | "airbnb", llegada: string, salida: string, extra: Record<string, unknown> = {}) {
  const row: Record<string, unknown> = {
    origen,
    llegada,
    salida,
    nota: origen === "manual" ? "Renta directa" : null,
    propuesta_id: origen === "propuesta" ? 4242 : null,
    tipo_airbnb: origen === "airbnb" ? "no_disponible" : null,
    creado_en: T0,
    actualizado_en: T0,
    ...extra,
  };
  const keys = Object.keys(row);
  await fresh.db.prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`).bind(...Object.values(row)).run();
}
const seedLib = (llegada: string, salida: string, creado = "2026-12-01T08:00:00.000Z") =>
  fresh.db.prepare("INSERT INTO liberaciones (llegada, salida, creado_en) VALUES (?, ?, ?)").bind(llegada, salida, creado).run();

type Ev = [llegada: string, salida: string, summary?: string];
const NA = "Airbnb (Not available)";
/** An Airbnb-shaped export (VALUE=DATE, CRLF) with the given events. */
const ics = (eventos: Ev[]) =>
  [
    "BEGIN:VCALENDAR",
    "PRODID;X-RICAL-TZSOURCE=TZINFO:-//Airbnb Inc//Hosting Calendar 0.8.8//EN",
    "CALSCALE:GREGORIAN",
    "VERSION:2.0",
    ...eventos.flatMap(([ll, sa, summary = "Reserved"], i) => [
      "BEGIN:VEVENT",
      `DTEND;VALUE=DATE:${sa.replace(/-/g, "")}`,
      `DTSTART;VALUE=DATE:${ll.replace(/-/g, "")}`,
      `UID:evento-${i}@airbnb.com`,
      `SUMMARY:${summary}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
const servir = (nombre: string, contenido: string) => writeFileSync(path.join(dir, nombre), contenido);
const DOS: Ev[] = [
  ["2031-06-01", "2031-06-05", "Reserved"],
  ["2031-06-10", "2031-06-12", NA],
];

describe("sincronizarAirbnb: replacement (calendario-ical 'On-demand sync replaces Airbnb blocks')", () => {
  it("imports two events, records ok, and never touches manual or proposal blocks", async () => {
    await seedBloqueo("manual", "2031-06-01", "2031-06-03");
    await seedBloqueo("propuesta", "2031-06-20", "2031-06-24");
    await seedBloqueo("airbnb", "2031-01-01", "2031-01-02", { tipo_airbnb: "reserva" });
    const antes = await otros();
    servir("cal.ics", ics(DOS));
    await setUrl(`${base}/cal.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 2 });
    expect(await airbnb()).toEqual([
      { llegada: "2031-06-01", salida: "2031-06-05", tipo_airbnb: "reserva" },
      { llegada: "2031-06-10", salida: "2031-06-12", tipo_airbnb: "no_disponible" },
    ]);
    expect(await ajustes()).toEqual({
      ical_import_url: `${base}/cal.ics`,
      sync_ultima_en: AHORA.toISOString(),
      sync_ultimo_resultado: "ok",
      sync_ultimo_detalle: null,
      sync_ultimos_eventos: 2,
    });
    expect(await otros()).toEqual(antes);

    servir("cal.ics", ics(DOS.slice(0, 1)));
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 1 });
    expect(await airbnb()).toEqual([{ llegada: "2031-06-01", salida: "2031-06-05", tipo_airbnb: "reserva" }]);
    expect(await otros()).toEqual(antes);
  });

  it("sends the explicit User-Agent and an Accept naming text/calendar", async () => {
    servir("cal.ics", ics(DOS));
    await setUrl(`${base}/cal.ics`);
    await sincronizarAirbnb(env(), deps);
    expect(recibidas).toHaveLength(1);
    expect(recibidas[0]?.headers["user-agent"]).toBe(ICAL_USER_AGENT);
    expect(ICAL_USER_AGENT).toBe("Mozilla/5.0 (compatible; CasaBlackallerCalendario/1.0)");
    expect(recibidas[0]?.headers["accept"]).toContain("text/calendar");
  });

  it("with no URL answers sin_url, records nothing and requests nothing", async () => {
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "sin_url" });
    expect(await ajustes()).toEqual({ ical_import_url: null, sync_ultima_en: null, sync_ultimo_resultado: null, sync_ultimo_detalle: null, sync_ultimos_eventos: null });
    expect(recibidas).toEqual([]);
  });

  // Timeout: the batch itself takes ~0.3 s, but through getPlatformProxy every prepare()/bind() on the
  // D1 binding is a synchronous RPC to workerd (~3 ms each, ~13 s for 2003 statements, 41-44 s under
  // load; expectations/rca/calendario-sync-2000-20261130T2330Z.json; the harness yields before the
  // batch, tests/unit/setup/d1.ts). In a Worker those calls are in-isolate.
  it("imports a 2000-event Airbnb-shaped calendar in one batch (CPU time recorded for the review evidence)", { timeout: 120_000 }, async () => {
    const eventos: Ev[] = Array.from({ length: 2000 }, (_, i) => {
      const d = new Date(Date.UTC(2031, 0, 1 + i * 2));
      const iso = d.toISOString().slice(0, 10);
      const fin = new Date(d.getTime() + 86_400_000).toISOString().slice(0, 10);
      return [iso, fin, i % 2 ? NA : "Reserved"];
    });
    const texto = ics(eventos);
    servir("grande.ics", texto);
    await setUrl(`${base}/grande.ics`);

    const cpu0 = process.cpuUsage();
    const procesado = procesarCalendario(texto, [], AHORA);
    if (!procesado.ok) throw new Error("expected the 2000-event calendar to parse");
    const sentencias = reemplazarAirbnbStatements(db, procesado.eventos, todayInMazatlan(AHORA), `${base}/grande.ics`, procesado.terminadas, AHORA);
    const cpu = process.cpuUsage(cpu0);
    const ms = (cpu.user + cpu.system) / 1000;
    console.info(`calendario-sync CPU (parse + subtraction + statement build, 2000 events, ${texto.length} chars): ${ms.toFixed(1)} ms`);
    expect(sentencias).toHaveLength(2000 + 2);

    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 2000 });
    const n = await fresh.db.prepare("SELECT COUNT(*) AS n FROM bloqueos WHERE origen = 'airbnb'").first<{ n: number }>();
    expect(n?.n).toBe(2000);
  });
});

describe("sincronizarAirbnb: failures keep the blocks and are recorded", () => {
  const conPrevio = async () => {
    servir("cal.ics", ics(DOS));
    await setUrl(`${base}/cal.ics`);
    expect((await sincronizarAirbnb(env(), deps)).resultado).toBe("ok");
    await seedBloqueo("manual", "2031-06-02", "2031-06-04");
    return { blocks: await airbnb(), manual: await otros() };
  };
  const expectFallo = async (previo: { blocks: unknown; manual: unknown }, detalle: string, eventos: number | null = 2) => {
    expect(await airbnb()).toEqual(previo.blocks);
    expect(await otros()).toEqual(previo.manual);
    expect(await ajustes()).toMatchObject({ sync_ultima_en: AHORA.toISOString(), sync_ultimo_resultado: "error", sync_ultimo_detalle: detalle, sync_ultimos_eventos: eventos });
  };

  it("garbage → invalid_ical", async () => {
    const previo = await conPrevio();
    servir("cal.ics", "esto no es un calendario");
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "invalid_ical" });
    await expectFallo(previo, "invalid_ical");
  });

  it("an out-of-range DURATION → invalid_ical recorded, never a thrown error (review round 1)", async () => {
    const previo = await conPrevio();
    servir("cal.ics", ics(DOS).replace("DTEND;VALUE=DATE:20310605\r\n", "DURATION:P99999999D\r\n"));
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "invalid_ical" });
    await expectFallo(previo, "invalid_ical");
  });

  it("a port where nothing listens → network", async () => {
    const previo = await conPrevio();
    const tcp = createTcpServer();
    await new Promise<void>((r) => tcp.listen(0, "127.0.0.1", r));
    const port = (tcp.address() as AddressInfo).port;
    await new Promise((r) => tcp.close(r));
    await setUrl(`http://127.0.0.1:${port}/cal.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "network" });
    await expectFallo(previo, "network");
  });

  // 120 s cap: the sync waits its real 15 s AbortSignal.timeout; the slack absorbs the harness's
  // synchronous D1 RPCs on a heavily loaded machine (expectations/rca/calendario-sync-2000-20261130T2330Z.json).
  it("a server that accepts and never answers → timeout after 15 s", { timeout: 120_000 }, async () => {
    const previo = await conPrevio();
    const sockets: Socket[] = [];
    const tcp: TcpServer = createTcpServer((s) => void sockets.push(s));
    await new Promise<void>((r) => tcp.listen(0, "127.0.0.1", r));
    await setUrl(`http://127.0.0.1:${(tcp.address() as AddressInfo).port}/cal.ics`);
    const t0 = Date.now();
    try {
      expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "timeout" });
    } finally {
      for (const s of sockets) s.destroy();
      await new Promise((r) => tcp.close(r));
    }
    expect(Date.now() - t0).toBeGreaterThanOrEqual(14_500);
    await expectFallo(previo, "timeout");
  });

  it("non-2xx → http_<status>; a 3xx without Location → http_<status>", async () => {
    const previo = await conPrevio();
    await setUrl(`${base}/no-existe.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "http_404" });
    await expectFallo(previo, "http_404");
    redirects["/sin-destino.ics"] = { status: 302 };
    await setUrl(`${base}/sin-destino.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "http_302" });
    await expectFallo(previo, "http_302");
  });

  it("a body over 1 MiB → too_large", async () => {
    const previo = await conPrevio();
    servir("enorme.ics", `BEGIN:VCALENDAR\r\nX-PAD:${"a".repeat(SYNC_MAX_BYTES)}\r\nEND:VCALENDAR\r\n`);
    await setUrl(`${base}/enorme.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "too_large" });
    await expectFallo(previo, "too_large");
  });

  it("a stored http://127.0.0.1 URL under the production rule → invalid_url, nothing requested", async () => {
    const previo = await conPrevio();
    recibidas.length = 0;
    expect(await sincronizarAirbnb(env("production"), deps)).toEqual({ resultado: "error", detalle: "invalid_url" });
    expect(recibidas).toEqual([]);
    await expectFallo(previo, "invalid_url");
  });

  it("a failed sync deletes no liberation", async () => {
    const previo = await conPrevio();
    await seedLib("2031-06-10", "2031-06-12");
    await seedLib("2020-01-01", "2020-01-05");
    servir("cal.ics", "esto no es un calendario");
    await sincronizarAirbnb(env(), deps);
    expect(await libs()).toHaveLength(2);
    await expectFallo(previo, "invalid_ical");
  });
});

describe("sincronizarAirbnb: redirects re-validated per hop (≤ 3)", () => {
  it("follows a 302 to a valid local path", async () => {
    servir("cal.ics", ics(DOS));
    redirects["/mover.ics"] = { status: 302, location: "/cal.ics" };
    await setUrl(`${base}/mover.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 2 });
    expect(recibidas.map((r) => r.url)).toEqual(["/mover.ics", "/cal.ics"]);
    for (const r of recibidas) expect(r.headers["user-agent"]).toBe(ICAL_USER_AGENT);
  });

  it("follows 3 chained redirects and refuses a 4th", async () => {
    servir("cal.ics", ics(DOS));
    Object.assign(redirects, {
      "/r1.ics": { status: 302, location: "/r2.ics" },
      "/r2.ics": { status: 301, location: `${base}/r3.ics` },
      "/r3.ics": { status: 307, location: "/cal.ics" },
    });
    await setUrl(`${base}/r1.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 2 });

    redirects["/r3.ics"] = { status: 308, location: "/r4.ics" };
    redirects["/r4.ics"] = { status: 302, location: "/cal.ics" };
    recibidas.length = 0;
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "too_many_redirects" });
    expect(recibidas.map((r) => r.url)).toEqual(["/r1.ics", "/r2.ics", "/r3.ics", "/r4.ics"]);
    expect(await airbnb()).toHaveLength(2);
    expect(await ajustes()).toMatchObject({ sync_ultimo_resultado: "error", sync_ultimo_detalle: "too_many_redirects" });
  });

  it("refuses a redirect to https://example.com/x.ics before requesting it → invalid_url, blocks unchanged", async () => {
    servir("cal.ics", ics(DOS));
    await setUrl(`${base}/cal.ics`);
    await sincronizarAirbnb(env(), deps);
    const previo = await airbnb();
    redirects["/fuera.ics"] = { status: 302, location: "https://example.com/x.ics" };
    await setUrl(`${base}/fuera.ics`);
    recibidas.length = 0;
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "error", detalle: "invalid_url" });
    expect(recibidas.map((r) => r.url)).toEqual(["/fuera.ics"]);
    expect(await airbnb()).toEqual(previo);
    expect(await ajustes()).toMatchObject({ sync_ultimo_resultado: "error", sync_ultimo_detalle: "invalid_url" });
  });
});

describe("sincronizarAirbnb: Airbnb's echo of the export (design D-17)", () => {
  it("does not re-import a not-available event over a liberation in force, imports a reserva over it, purges past liberations", async () => {
    await seedLib("2031-06-10", "2031-06-12");
    await seedLib("2020-01-01", "2020-01-05");
    servir("cal.ics", ics([["2031-06-10", "2031-06-12", NA], ["2031-06-10", "2031-06-12", "Reserved"]]));
    await setUrl(`${base}/cal.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 1 });
    expect(await airbnb()).toEqual([{ llegada: "2031-06-10", salida: "2031-06-12", tipo_airbnb: "reserva" }]);
    expect(await libs()).toEqual([expect.objectContaining({ llegada: "2031-06-10", salida: "2031-06-12" })]);
  });

  it("splits a not-available event around a liberation strictly inside it", async () => {
    await seedLib("2031-06-11", "2031-06-12");
    servir("cal.ics", ics([["2031-06-10", "2031-06-14", NA]]));
    await setUrl(`${base}/cal.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 2 });
    expect(await airbnb()).toEqual([
      { llegada: "2031-06-10", salida: "2031-06-11", tipo_airbnb: "no_disponible" },
      { llegada: "2031-06-12", salida: "2031-06-14", tipo_airbnb: "no_disponible" },
    ]);
  });

  it("a liberation stays while a not-available event overlaps it, ends at the first sync without one, then new events import", async () => {
    await seedLib("2031-06-20", "2031-06-24");
    servir("cal.ics", ics([["2031-06-20", "2031-06-24", NA]]));
    await setUrl(`${base}/cal.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 0 });
    expect(await libs()).toHaveLength(1);

    servir("cal.ics", ics([["2031-06-01", "2031-06-03", "Reserved"]]));
    expect((await sincronizarAirbnb(env(), deps)).resultado).toBe("ok");
    expect(await libs()).toEqual([]);

    servir("cal.ics", ics([["2031-06-21", "2031-06-23", NA]]));
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 1 });
    expect(await airbnb()).toEqual([{ llegada: "2031-06-21", salida: "2031-06-23", tipo_airbnb: "no_disponible" }]);
  });

  it("a liberation older than 48 h ends even with the echo still exported, and the echo is imported", async () => {
    await seedLib("2031-06-20", "2031-06-24", new Date(AHORA.getTime() - 49 * 3_600_000).toISOString());
    servir("cal.ics", ics([["2031-06-20", "2031-06-24", NA]]));
    await setUrl(`${base}/cal.ics`);
    expect(await sincronizarAirbnb(env(), deps)).toEqual({ resultado: "ok", eventos: 1 });
    expect(await libs()).toEqual([]);
    expect(await airbnb()).toEqual([{ llegada: "2031-06-20", salida: "2031-06-24", tipo_airbnb: "no_disponible" }]);
  });
});

describe("escribirSincronizacion: the URL guard on a lost race (design D-4)", () => {
  const A = "https://www.airbnb.mx/calendar/ical/1.ics?s=aaaa";
  const B = "https://www.airbnb.mx/calendar/ical/2.ics?s=bbbb";
  const exito = { resultado: "ok" as const, eventos: [{ llegada: "2031-06-01", salida: "2031-06-05", uid: "x", tipo: "reserva" as const }], terminadas: [] };
  const errorRes = { resultado: "error" as const, detalle: "network" as const };
  const NULOS = { sync_ultima_en: null, sync_ultimo_resultado: null, sync_ultimo_detalle: null, sync_ultimos_eventos: null };

  beforeEach(async () => {
    await setUrl(A);
    await seedBloqueo("airbnb", "2031-07-01", "2031-07-03");
    await seedBloqueo("manual", "2031-07-10", "2031-07-12");
  });

  it("after the URL was cleared, a success result is descartado and leaves no Airbnb row", async () => {
    await ejecutarLote(db, borrarUrlImportacionStatements(db, AHORA));
    expect(await escribirSincronizacion(db, A, exito, AHORA)).toBe("descartado");
    expect(await airbnb()).toEqual([]);
    expect(await ajustes()).toEqual({ ical_import_url: null, ...NULOS });
  });

  it("after the URL was cleared, an error result records nothing", async () => {
    await ejecutarLote(db, borrarUrlImportacionStatements(db, AHORA));
    expect(await escribirSincronizacion(db, A, errorRes, AHORA)).toBe("descartado");
    expect(await ajustes()).toEqual({ ical_import_url: null, ...NULOS });
  });

  it("after A was replaced by B, A's success result changes nothing", async () => {
    await fresh.db.prepare("UPDATE ajustes SET sync_ultima_en = ?, sync_ultimo_resultado = 'ok', sync_ultimos_eventos = 1 WHERE id = 1").bind(T0).run();
    await setUrl(B);
    const antes = { blocks: await airbnb(), ajustes: await ajustes() };
    expect(await escribirSincronizacion(db, A, exito, AHORA)).toBe("descartado");
    expect(await escribirSincronizacion(db, A, errorRes, AHORA)).toBe("descartado");
    expect(await airbnb()).toEqual(antes.blocks);
    expect(await ajustes()).toEqual(antes.ajustes);
  });

  it("with the URL still A, the result is escrito", async () => {
    expect(await escribirSincronizacion(db, A, exito, AHORA)).toBe("escrito");
    expect(await airbnb()).toEqual([{ llegada: "2031-06-01", salida: "2031-06-05", tipo_airbnb: "reserva" }]);
    expect(await ajustes()).toMatchObject({ ical_import_url: A, sync_ultimo_resultado: "ok", sync_ultimos_eventos: 1 });
    expect(await escribirSincronizacion(db, A, errorRes, AHORA)).toBe("escrito");
    expect(await ajustes()).toMatchObject({ sync_ultimo_resultado: "error", sync_ultimo_detalle: "network", sync_ultimos_eventos: 1 });
  });

  it("sincronizarAirbnb maps a lost race to descartado", async () => {
    // A real sync whose URL is replaced between its read and its write: every request still goes to
    // the real local server through the real fetch; once the final hop has answered, the wrapper
    // replaces the stored URL in D1 before the sync writes (a genuine interleaving, no HTTP mock).
    servir("cal.ics", ics(DOS));
    redirects["/lento.ics"] = { status: 302, location: "/cal.ics" };
    await setUrl(`${base}/lento.ics`);
    const swap = fresh.db.prepare("UPDATE ajustes SET ical_import_url = ? WHERE id = 1").bind(B);
    let swapped: Promise<unknown> | null = null;
    const original = deps.fetch;
    const conSwap = {
      ...deps,
      fetch: async (i: RequestInfo | URL, init?: RequestInit) => {
        const r = await original(i, init);
        if (String(i).endsWith("/cal.ics")) swapped ??= swap.run();
        await swapped;
        return r;
      },
    };
    const antes = await airbnb();
    expect(await sincronizarAirbnb(env(), conSwap)).toEqual({ resultado: "descartado" });
    expect(await airbnb()).toEqual(antes);
    expect(await ajustes()).toMatchObject({ ical_import_url: B, sync_ultimo_resultado: null });
  });
});
