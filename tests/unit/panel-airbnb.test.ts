// @not-prod-safe — writes the ajustes Airbnb columns of throw-away test-only local D1 databases (fresh and unmigrated).
// POST /panel/airbnb/guardar core (task adm-4.1; airbnb-sellos spec "Airbnb data form in the panel";
// design D-5, D-7, D-12): guard-first pipeline, 200 with the saved values, every 400 leaves D1
// unchanged, 503 without a binding and 500 on a genuine D1 failure.
import { readFileSync } from "node:fs";
import path from "node:path";
import { inspect } from "node:util";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { urlPublica } from "@/lib/validation/plataformas";
import { getAjustes } from "@/db/ajustes";
import { getDb, type Db } from "@/db/client";
import { handleAirbnbGuardar, valoresAirbnb } from "@/lib/server/panel-airbnb";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const deps = { fetch };
const URL_MX = "https://www.airbnb.mx/rooms/123456";

let fresh: TestD1;
let db: Db;
const dev = () => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" });

const req = (body: unknown, init: { method?: string; origin?: string | null; raw?: boolean } = {}) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
  const method = init.method ?? "POST";
  const payload = body === undefined ? undefined : init.raw ? String(body) : JSON.stringify(body);
  return new Request(`${SITE}/panel/airbnb/guardar`, { method, headers, ...(payload === undefined || method === "GET" ? {} : { body: payload }) });
};
const fila = async () => fresh.db.prepare("SELECT * FROM ajustes WHERE id = 1").first<Record<string, unknown>>();
const VACIOS = { resenasUrl: null, vrboCalificacion: null, vrboResenas: null, vrboUrl: null, vrboResenasUrl: null };
const VALIDO = { calificacion: "4.98", resenas: 132, url: URL_MX, superanfitrion: true, luxe: true };

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  db = getDb(fresh.db);
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  // Design D-15 rule (2): whole-database state reset in one batch.
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare("DELETE FROM resena_traducciones"),
    fresh.db.prepare("DELETE FROM resenas"),
    fresh.db.prepare(
      "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL, airbnb_calificacion = NULL, airbnb_resenas = NULL, airbnb_url = NULL, airbnb_resenas_url = NULL, vrbo_calificacion = NULL, vrbo_resenas = NULL, vrbo_url = NULL, vrbo_resenas_url = NULL, sello_superanfitrion = 0, sello_luxe = 0 WHERE id = 1",
    ),
  ]);
});

describe("200: saves the Airbnb columns and answers the saved values", () => {
  it("stores 4.98 as 498 hundredths with the count, URL and both switches", async () => {
    await fresh.db.prepare("UPDATE ajustes SET ical_import_url = ? WHERE id = 1").bind("https://www.airbnb.com/calendar/ical/1.ics?s=x").run();
    const antes = await fila();
    const res = await handleAirbnbGuardar(req(VALIDO), dev(), deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ...VACIOS, calificacion: "4.98", resenas: 132, url: URL_MX, superanfitrion: true, luxe: true });
    const despues = await fila();
    expect(despues).toMatchObject({ airbnb_calificacion: 498, airbnb_resenas: 132, airbnb_url: URL_MX, sello_superanfitrion: 1, sello_luxe: 1 });
    // Only the Airbnb column group (plus actualizado_en) is written.
    expect(despues?.["ical_import_url"]).toBe(antes?.["ical_import_url"]);
    expect(despues?.["ical_export_token"]).toBe(antes?.["ical_export_token"]);
    expect(despues?.["actualizado_en"]).not.toBe(antes?.["actualizado_en"]);
    // The panel page's initial values are the same shape as the response.
    expect(valoresAirbnb(await getAjustes(db))).toEqual({ ...VACIOS, calificacion: "4.98", resenas: 132, url: URL_MX, superanfitrion: true, luxe: true });
  });

  it("keeps VRBO and Airbnb independent, including on legacy writes and intentional clears", async () => {
    const campos = {
      resenasUrl: URL_MX + "?modal=REVIEWS",
      vrboCalificacion: "9,75", vrboResenas: 31,
      vrboUrl: "https://www.vrbo.com/es-mx/propiedad/p123vb",
      vrboResenasUrl: "https://www.vrbo.com/123#reviews",
    };
    const res = await handleAirbnbGuardar(req({ ...VALIDO, ...campos }), dev(), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ...VALIDO, ...campos, vrboCalificacion: "9.75" });
    await handleAirbnbGuardar(req({ ...VALIDO, calificacion: "4.5" }), dev(), deps);
    expect(await fila()).toMatchObject({
      airbnb_calificacion: 450, airbnb_resenas_url: campos.resenasUrl, vrbo_calificacion: 975,
      vrbo_resenas: 31, vrbo_url: campos.vrboUrl, vrbo_resenas_url: campos.vrboResenasUrl,
    });
    const cleared = await handleAirbnbGuardar(req({ ...VALIDO, ...VACIOS }), dev(), deps);
    expect(await cleared.json()).toEqual({ ...VALIDO, ...VACIOS });
  });

  it("only allows direct public destinations on the selected platform", () => {
    for (const url of ["https://vrbo.com/12345", "https://www.vrbo.com/fr-ca/location/p123vb", "https://vrbo.com/en-ca/cottage-rental/p123ha#reviews"]) {
      expect(urlPublica("vrbo", url)).toBe(url);
      expect(urlPublica("airbnb", url)).toBeNull();
    }
    expect(urlPublica("airbnb", URL_MX + "?reviewId=12")).toBe(URL_MX + "?reviewId=12");
    for (const url of [
      "http://vrbo.com/123", "https://vrbo.com.evil.com/123", "https://owner.vrbo.com/123",
      "https://name:secret@vrbo.com/123", "https://vrbo.com:8443/123", "https://vrbo.com/admin",
      "https://vrbo.com/123?token=secret", "https://vrbo.com/123#private", URL_MX,
    ]) expect(urlPublica("vrbo", url)).toBeNull();
    for (const url of [
      URL_MX + "?access_token=private", URL_MX + "?modal=REVIEWS&token=a", URL_MX + "?review_id=1&review_id=2",
      "https://airbnb.com/calendar/ical/123.ics?s=secret", "https://admin.airbnb.com/rooms/1",
      "https://airbnb.com/hosting/listings/1", "https://name@airbnb.com/rooms/1",
    ]) expect(urlPublica("airbnb", url)).toBeNull();
  });

  it("accepts a decimal comma, a JSON number and whole values", async () => {
    const casos: [unknown, number, string][] = [
      ["4,98", 498, "4.98"],
      [4.98, 498, "4.98"],
      ["5", 500, "5.00"],
      ["0", 0, "0.00"],
      ["4.7", 470, "4.70"],
    ];
    for (const [entrada, guardado, mostrado] of casos) {
      const res = await handleAirbnbGuardar(req({ ...VALIDO, calificacion: entrada }), dev(), deps);
      expect(res.status, String(entrada)).toBe(200);
      expect((await res.json()).calificacion, String(entrada)).toBe(mostrado);
      expect((await fila())?.["airbnb_calificacion"], String(entrada)).toBe(guardado);
    }
  });

  it("accepts a listing URL from another Airbnb country site", async () => {
    const url = "https://www.airbnb.com.br/rooms/123456";
    const res = await handleAirbnbGuardar(req({ ...VALIDO, url }), dev(), deps);
    expect(res.status).toBe(200);
    expect((await res.json()).url).toBe(url);
    expect((await fila())?.["airbnb_url"]).toBe(url);
  });

  it("stores NULL for empty rating, count and URL, and the switches as given", async () => {
    await handleAirbnbGuardar(req(VALIDO), dev(), deps);
    const res = await handleAirbnbGuardar(req({ calificacion: "", resenas: "", url: "  ", superanfitrion: false, luxe: true }), dev(), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ...VACIOS, calificacion: null, resenas: null, url: null, superanfitrion: false, luxe: true });
    expect(await fila()).toMatchObject({ airbnb_calificacion: null, airbnb_resenas: null, airbnb_url: null, sello_superanfitrion: 0, sello_luxe: 1 });
  });
});

describe("400: validation errors leave D1 unchanged", () => {
  const rechaza = async (body: unknown, fields: Record<string, string>) => {
    await handleAirbnbGuardar(req({ ...VALIDO, resenas: 7, superanfitrion: false }), dev(), deps);
    const antes = await fila();
    const res = await handleAirbnbGuardar(req(body), dev(), deps);
    expect(res.status, JSON.stringify(body)).toBe(400);
    expect(await res.json(), JSON.stringify(body)).toEqual({ error: "validation", fields });
    expect(await fila(), JSON.stringify(body)).toEqual(antes);
  };

  it("reports all invalid VRBO inputs without touching Airbnb", async () => {
    await rechaza(
      { ...VALIDO, vrboCalificacion: "10.01", vrboResenas: -1, vrboUrl: URL_MX, vrboResenasUrl: "https://vrbo.com/1?key=secret" },
      { vrboCalificacion: "out_of_range", vrboResenas: "invalid", vrboUrl: "invalid", vrboResenasUrl: "invalid" },
    );
  });

  it("rejects a rating above 5 as out_of_range", async () => {
    await rechaza({ ...VALIDO, calificacion: "5.3" }, { calificacion: "out_of_range" });
    await rechaza({ ...VALIDO, calificacion: "5,01" }, { calificacion: "out_of_range" });
  });

  it("rejects non-Airbnb and plain-http listing URLs", async () => {
    for (const url of ["https://example.com/rooms/1", "https://airbnb.ab.io/rooms/1", "http://www.airbnb.mx/rooms/1", "https://www.airbnb.com@example.com/rooms/1", "no es url"]) {
      await rechaza({ ...VALIDO, url }, { url: "invalid" });
    }
  });

  it("reports every invalid field at once (R11-3 payload)", async () => {
    await rechaza({ calificacion: "5.3", resenas: 10, url: "https://example.com/rooms/1", superanfitrion: false, luxe: false }, { calificacion: "out_of_range", url: "invalid" });
  });

  it("rejects a malformed rating, count or switch and a non-object body", async () => {
    await rechaza({ ...VALIDO, calificacion: "abc" }, { calificacion: "invalid" });
    await rechaza({ ...VALIDO, calificacion: "4.985" }, { calificacion: "invalid" });
    await rechaza({ ...VALIDO, resenas: -1 }, { resenas: "invalid" });
    await rechaza({ ...VALIDO, resenas: "1.5" }, { resenas: "invalid" });
    await rechaza({ ...VALIDO, superanfitrion: "yes" }, { superanfitrion: "invalid" });
    await rechaza({ ...VALIDO, luxe: undefined }, { luxe: "invalid" });
    await rechaza([], { form: "invalid" });
  });
});

describe("pipeline order and failure statuses (design D-7)", () => {
  it("answers 405, 403, 413 and 400 invalid_json without writing", async () => {
    const antes = await fila();
    const casos: [Request, number, unknown][] = [
      [req(undefined, { method: "GET" }), 405, { error: "method" }],
      [req(VALIDO, { method: "DELETE" }), 405, { error: "method" }],
      [req(VALIDO, { origin: null }), 403, { error: "origin" }],
      [req(VALIDO, { origin: "https://evil.example" }), 403, { error: "origin" }],
      [req({ ...VALIDO, relleno: "x".repeat(16 * 1024) }), 413, { error: "too_large" }],
      [req("{x", { raw: true }), 400, { error: "invalid_json" }],
    ];
    for (const [r, status, body] of casos) {
      const res = await handleAirbnbGuardar(r, dev(), deps);
      expect(res.status, `${r.method} ${status}`).toBe(status);
      expect(await res.json()).toEqual(body);
    }
    expect(await fila()).toEqual(antes);
  });

  it("runs the Access guard first: 401 in production without a JWT", async () => {
    const antes = await fila();
    const prod = { DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]" };
    const res = await handleAirbnbGuardar(req(VALIDO, { method: "GET" }), prod, deps);
    expect(res.status).toBe(401);
    expect(await fila()).toEqual(antes);
  });

  it("answers 503 without a DB binding", async () => {
    const res = await handleAirbnbGuardar(req(VALIDO), { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "unavailable" });
  });

  it("answers 500 on a genuine D1 failure and logs only the sanitised summary", async () => {
    const vacia = await getUnmigratedD1();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await handleAirbnbGuardar(req(VALIDO), { DB: vacia.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "storage" });
      expect(spy).toHaveBeenCalledTimes(1);
      const linea = spy.mock.calls[0]!.map((a) => (typeof a === "string" ? a : inspect(a))).join(" ");
      expect(linea).toMatch(/^panel airbnb: D1 failure: .*no such table/);
      expect(linea).not.toContain(URL_MX);
      expect(linea).not.toContain("498");
      expect(spy.mock.calls[0]!.every((a) => typeof a === "string")).toBe(true);
    } finally {
      spy.mockRestore();
      await vacia.dispose();
    }
  });
});

describe("route wrapper src/app/panel/airbnb/guardar/route.ts", () => {
  const src = readFileSync(path.resolve(import.meta.dirname, "../../src/app/panel/airbnb/guardar/route.ts"), "utf8");
  it("exports only POST and delegates to the core, failing closed without a context", () => {
    const exportados = [...src.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g)].map((m) => m[1]);
    expect(exportados.sort()).toEqual(["POST", "dynamic"]);
    expect(src).toContain('export const dynamic = "force-dynamic"');
    expect(src).toMatch(/return handleAirbnbGuardar\(req, env, deps\)/);
    expect(src).toMatch(/json\(503, \{ error: "unavailable" \}\)/);
  });
});
