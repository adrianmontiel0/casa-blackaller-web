// @not-prod-safe — writes the ajustes payment columns of throw-away test-only local D1 databases (fresh and unmigrated).
// POST /panel/ajustes/guardar core (Run 4 item 8, design D-2, D-3): guard-first pipeline, 200 with
// the saved values, empty fields stored as NULL, every 400 leaves D1 unchanged, only the payment
// column group is written, 503 without a binding and 500 on a genuine D1 failure.
import { readFileSync } from "node:fs";
import path from "node:path";
import { inspect } from "node:util";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getAjustes } from "@/db/ajustes";
import { getDb, type Db } from "@/db/client";
import { handleAjustesPagoGuardar, valoresPago } from "@/lib/server/panel-ajustes";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const deps = { fetch };
const CLABE = "012345678901234568";

let fresh: TestD1;
let db: Db;
const dev = () => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" });

const req = (body: unknown, init: { method?: string; origin?: string | null; raw?: boolean } = {}) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
  const method = init.method ?? "POST";
  const payload = body === undefined ? undefined : init.raw ? String(body) : JSON.stringify(body);
  return new Request(`${SITE}/panel/ajustes/guardar`, { method, headers, ...(payload === undefined || method === "GET" ? {} : { body: payload }) });
};
const fila = async () => fresh.db.prepare("SELECT * FROM ajustes WHERE id = 1").first<Record<string, unknown>>();
const VALIDO = { banco: "Banco de prueba", beneficiario: "Beneficiario de prueba", clabe: "012 345 67890123456 8", whatsapp: "+52 33 1234 5678" };
const GUARDADO = { banco: "Banco de prueba", beneficiario: "Beneficiario de prueba", clabe: CLABE, whatsapp: "523312345678" };

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  db = getDb(fresh.db);
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db
    .prepare("UPDATE ajustes SET pago_banco = NULL, pago_beneficiario = NULL, pago_clabe = NULL, pago_whatsapp = NULL, airbnb_url = NULL WHERE id = 1")
    .run();
});

describe("200: saves the payment columns and answers the saved values", () => {
  it("normalises the CLABE and the number and writes only its column group", async () => {
    await fresh.db.prepare("UPDATE ajustes SET airbnb_url = ? WHERE id = 1").bind("https://www.airbnb.mx/rooms/1").run();
    const antes = await fila();
    const res = await handleAjustesPagoGuardar(req(VALIDO), dev(), deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual(GUARDADO);
    const despues = await fila();
    expect(despues).toMatchObject({ pago_banco: GUARDADO.banco, pago_beneficiario: GUARDADO.beneficiario, pago_clabe: CLABE, pago_whatsapp: "523312345678" });
    expect(despues?.["airbnb_url"]).toBe(antes?.["airbnb_url"]);
    expect(despues?.["ical_export_token"]).toBe(antes?.["ical_export_token"]);
    expect(valoresPago(await getAjustes(db))).toEqual(GUARDADO);
  });

  it("clearing every field stores NULL (the section disappears from proposals)", async () => {
    await handleAjustesPagoGuardar(req(VALIDO), dev(), deps);
    const res = await handleAjustesPagoGuardar(req({ banco: "", beneficiario: " ", clabe: "", whatsapp: "" }), dev(), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ banco: null, beneficiario: null, clabe: null, whatsapp: null });
    expect(await fila()).toMatchObject({ pago_banco: null, pago_beneficiario: null, pago_clabe: null, pago_whatsapp: null });
  });
});

describe("400: validation errors leave D1 unchanged", () => {
  const rechaza = async (body: unknown, fields: Record<string, string>) => {
    await handleAjustesPagoGuardar(req(VALIDO), dev(), deps);
    const antes = await fila();
    const res = await handleAjustesPagoGuardar(req(body), dev(), deps);
    expect(res.status, JSON.stringify(body)).toBe(400);
    expect(await res.json(), JSON.stringify(body)).toEqual({ error: "validation", fields });
    expect(await fila(), JSON.stringify(body)).toEqual(antes);
  };

  it("rejects a CLABE with a wrong length or control digit", async () => {
    await rechaza({ ...VALIDO, clabe: "12345" }, { clabe: "invalid" });
    await rechaza({ ...VALIDO, clabe: "012345678901234567" }, { clabe: "invalid" });
  });
  it("rejects a short, long or lettered WhatsApp number", async () => {
    for (const whatsapp of ["123456789", "1234567890123456", "52 33 abc"]) await rechaza({ ...VALIDO, whatsapp }, { whatsapp: "invalid" });
  });
  it("reports every invalid field at once and refuses a non-object body", async () => {
    await rechaza({ banco: "x".repeat(81), beneficiario: "y".repeat(121), clabe: "1", whatsapp: "1" }, { banco: "too_long", beneficiario: "too_long", clabe: "invalid", whatsapp: "invalid" });
    await rechaza([], { form: "invalid" });
  });
});

describe("pipeline order and failure statuses", () => {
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
      const res = await handleAjustesPagoGuardar(r, dev(), deps);
      expect(res.status, `${r.method} ${status}`).toBe(status);
      expect(await res.json()).toEqual(body);
    }
    expect(await fila()).toEqual(antes);
  });

  it("runs the Access guard first: 401 in production without a JWT", async () => {
    const antes = await fila();
    const prod = { DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]" };
    const res = await handleAjustesPagoGuardar(req(VALIDO), prod, deps);
    expect(res.status).toBe(401);
    expect(await fila()).toEqual(antes);
  });

  it("answers 503 without a DB binding", async () => {
    const res = await handleAjustesPagoGuardar(req(VALIDO), { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "unavailable" });
  });

  it("answers 500 on a genuine D1 failure and logs no submitted value", async () => {
    const vacia = await getUnmigratedD1();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const res = await handleAjustesPagoGuardar(req(VALIDO), { DB: vacia.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "storage" });
      const linea = spy.mock.calls[0]!.map((a) => (typeof a === "string" ? a : inspect(a))).join(" ");
      expect(linea).toMatch(/^panel ajustes: D1 failure: .*no such table/);
      expect(linea).not.toContain(CLABE);
      expect(linea).not.toContain("Banco de prueba");
    } finally {
      spy.mockRestore();
      await vacia.dispose();
    }
  });
});

describe("route wrapper src/app/panel/ajustes/guardar/route.ts", () => {
  const src = readFileSync(path.resolve(import.meta.dirname, "../../src/app/panel/ajustes/guardar/route.ts"), "utf8");
  it("exports only POST and delegates to the core, failing closed without a context", () => {
    const exportados = [...src.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(\w+)/g)].map((m) => m[1]);
    expect(exportados.sort()).toEqual(["POST", "dynamic"]);
    expect(src).toMatch(/return handleAjustesPagoGuardar\(req, env, deps\)/);
    expect(src).toMatch(/json\(503, \{ error: "unavailable" \}\)/);
  });
});
