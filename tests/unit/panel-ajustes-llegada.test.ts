// @not-prod-safe — writes the ajustes "cómo llegar" columns of throw-away test-only local D1 databases (fresh and unmigrated).
// POST /panel/ajustes/llegada core (change como-llegar, design D-4, D-5): guard-first pipeline, 200
// with the saved values, empty fields stored as NULL, every 400 leaves D1 unchanged, only the
// "cómo llegar" column group is written (the payment columns are untouched and vice versa), 503
// without a binding and 500 on a genuine D1 failure that logs no submitted value.
import { readFileSync } from "node:fs";
import path from "node:path";
import { inspect } from "node:util";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleAjustesLlegadaGuardar, handleAjustesPagoGuardar } from "@/lib/server/panel-ajustes";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const deps = { fetch };
const MAPA = "https://www.google.com/maps/place/La+Paz,+B.C.S./@24.1426,-110.3128,15z";

let fresh: TestD1;
const dev = () => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" });
const req = (body: unknown, init: { method?: string; origin?: string | null } = {}) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
  const method = init.method ?? "POST";
  return new Request(`${SITE}/panel/ajustes/llegada`, { method, headers, ...(method === "GET" || body === undefined ? {} : { body: JSON.stringify(body) }) });
};
const fila = async () => fresh.db.prepare("SELECT * FROM ajustes WHERE id = 1").first<Record<string, unknown>>();
const VALIDO = { lap: " 00 min · prueba ", sjd: "", lto: "00 h · prueba", mapa: ` ${MAPA} `, indicaciones: "Texto de prueba\r\nSegunda línea de prueba" };
const GUARDADO = { lap: "00 min · prueba", sjd: null, lto: "00 h · prueba", mapa: MAPA, indicaciones: "Texto de prueba\nSegunda línea de prueba" };
const LIMPIAR =
  "UPDATE ajustes SET traslado_lap = NULL, traslado_sjd = NULL, traslado_lto = NULL, ubicacion_url = NULL, ubicacion_indicaciones = NULL, pago_banco = NULL WHERE id = 1";

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.prepare(LIMPIAR).run();
});

describe("200: saves the cómo llegar columns and answers the saved values", () => {
  it("normalises the values and writes only its column group", async () => {
    await fresh.db.prepare("UPDATE ajustes SET pago_banco = 'Banco de prueba' WHERE id = 1").run();
    const antes = await fila();
    const res = await handleAjustesLlegadaGuardar(req(VALIDO), dev(), deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual(GUARDADO);
    const despues = await fila();
    expect(despues).toMatchObject({
      traslado_lap: GUARDADO.lap,
      traslado_sjd: null,
      traslado_lto: GUARDADO.lto,
      ubicacion_url: MAPA,
      ubicacion_indicaciones: GUARDADO.indicaciones,
    });
    for (const k of ["pago_banco", "airbnb_url", "ical_export_token"]) expect(despues?.[k], k).toBe(antes?.[k]);
  });

  it("saving the payment form never touches the cómo llegar columns", async () => {
    await handleAjustesLlegadaGuardar(req(VALIDO), dev(), deps);
    const res = await handleAjustesPagoGuardar(
      new Request(`${SITE}/panel/ajustes/guardar`, { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE }, body: JSON.stringify({ banco: "", beneficiario: "", clabe: "", whatsapp: "" }) }),
      dev(),
      deps,
    );
    expect(res.status).toBe(200);
    expect(await fila()).toMatchObject({ traslado_lap: GUARDADO.lap, ubicacion_url: MAPA, ubicacion_indicaciones: GUARDADO.indicaciones });
  });

  it("clearing every field stores NULL", async () => {
    await handleAjustesLlegadaGuardar(req(VALIDO), dev(), deps);
    const res = await handleAjustesLlegadaGuardar(req({ lap: "", sjd: " ", lto: "", mapa: "", indicaciones: "" }), dev(), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ lap: null, sjd: null, lto: null, mapa: null, indicaciones: null });
    expect(await fila()).toMatchObject({ traslado_lap: null, traslado_sjd: null, traslado_lto: null, ubicacion_url: null, ubicacion_indicaciones: null });
  });
});

describe("400: validation errors leave D1 unchanged", () => {
  it("refuses a non-Google-Maps link, a too long time and too long directions, all at once", async () => {
    await handleAjustesLlegadaGuardar(req(VALIDO), dev(), deps);
    const antes = await fila();
    const res = await handleAjustesLlegadaGuardar(req({ ...VALIDO, lap: "x".repeat(41), mapa: "https://example.com/maps/x", indicaciones: "x".repeat(601) }), dev(), deps);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "validation", fields: { lap: "too_long", mapa: "invalid", indicaciones: "too_long" } });
    expect(await fila()).toEqual(antes);
  });
  it("refuses a non-object body", async () => {
    const res = await handleAjustesLlegadaGuardar(req([]), dev(), deps);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "validation", fields: { form: "invalid" } });
  });
});

describe("pipeline order and failure statuses", () => {
  it("answers 405 and 403 without writing; Access runs first (401 in production)", async () => {
    const antes = await fila();
    expect((await handleAjustesLlegadaGuardar(req(undefined, { method: "GET" }), dev(), deps)).status).toBe(405);
    expect((await handleAjustesLlegadaGuardar(req(VALIDO, { origin: "https://evil.example" }), dev(), deps)).status).toBe(403);
    const prod = { DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]" };
    expect((await handleAjustesLlegadaGuardar(req(VALIDO), prod, deps)).status).toBe(401);
    expect(await fila()).toEqual(antes);
  });
  it("answers 503 without a DB binding", async () => {
    const res = await handleAjustesLlegadaGuardar(req(VALIDO), { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
    expect(res.status).toBe(503);
  });
  it("answers 500 on a genuine D1 failure and logs no submitted value", async () => {
    const vacia = await getUnmigratedD1();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await handleAjustesLlegadaGuardar(req(VALIDO), { DB: vacia.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
      expect(res.status).toBe(500);
      const linea = spy.mock.calls[0]!.map((a) => (typeof a === "string" ? a : inspect(a))).join(" ");
      expect(linea).toMatch(/^panel ajustes llegada: D1 failure: /);
      expect(linea).not.toContain(MAPA);
      expect(linea).not.toContain("Texto de prueba");
    } finally {
      spy.mockRestore();
      await vacia.dispose();
    }
  });
});

describe("route wrapper src/app/panel/ajustes/llegada/route.ts", () => {
  const src = readFileSync(path.resolve(import.meta.dirname, "../../src/app/panel/ajustes/llegada/route.ts"), "utf8");
  it("exports only POST and delegates to the core, failing closed without a context", () => {
    const exportados = [...src.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g)].map((m) => m[1]);
    expect(exportados.sort()).toEqual(["POST", "dynamic"]);
    expect(src).toMatch(/return handleAjustesLlegadaGuardar\(req, env, deps\)/);
    expect(src).toMatch(/json\(503, \{ error: "unavailable" \}\)/);
  });
});
