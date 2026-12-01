// @not-prod-safe — writes propuestas, bloqueos and liberaciones in this file's own freshly migrated test-only local D1.
// "Confirmar reserva" / "Quitar confirmación" (task adm-2.6; design D-1, D-7): handlePropuestaConfirmada
// with the dev-bypass env against a REAL local D1, plus the .ics inclusion and exclusion through the
// export core.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleCalendarioExport } from "@/lib/server/calendario-export";
import { handlePropuestaConfirmada, type ProposalEnv } from "@/lib/server/panel-propuestas";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const T0 = "2026-11-01T00:00:00.000Z";
const deps = { fetch: (i: RequestInfo | URL, init?: RequestInit) => fetch(i, init) };

let fresh: TestD1;
let conFechas: number;
let sinFechas: number;

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare("DELETE FROM propuestas"),
  ]);
  const ins = (slug: string, fechas: string | null) =>
    fresh.db
      .prepare("INSERT INTO propuestas (slug, idioma, fechas, creado_en, actualizado_en) VALUES (?, 'es', ?, ?, ?) RETURNING id")
      .bind(slug, fechas, T0, T0)
      .first<{ id: number }>();
  conFechas = (await ins("confirmada-con-fechas-001", JSON.stringify({ llegada: "2031-05-01", salida: "2031-05-04" })))!.id;
  sinFechas = (await ins("confirmada-sin-fechas-0001", null))!.id;
});

const dev = (over: Partial<ProposalEnv> = {}): ProposalEnv => ({ ACCESS_DEV_BYPASS: "1", SITE_ENV: "development", DB: fresh.db, ...over });
const req = (method: string, body?: unknown, origin: string | null = SITE) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (origin) headers.set("Origin", origin);
  return new Request(`${SITE}/panel/propuestas/x/confirmada`, { method, headers, ...(body === undefined || method === "GET" ? {} : { body: JSON.stringify(body) }) });
};
const confirmar = async (id: number | string, confirmada: unknown, env = dev()) => {
  const r = await handlePropuestaConfirmada(req("POST", { confirmada }), String(id), env, deps);
  return { status: r.status, body: (await r.json()) as unknown };
};
const bloques = async (id: number) =>
  (await fresh.db.prepare("SELECT origen, llegada, salida FROM bloqueos WHERE propuesta_id = ?").bind(id).all()).results;
const flag = async (id: number) => (await fresh.db.prepare("SELECT confirmada FROM propuestas WHERE id = ?").bind(id).first<{ confirmada: number }>())?.confirmada;
const ics = async () => {
  const token = (await fresh.db.prepare("SELECT ical_export_token AS t FROM ajustes WHERE id = 1").first<{ t: string }>())!.t;
  return (await handleCalendarioExport(`${token}.ics`, { DB: fresh.db })).text();
};

describe("POST /panel/propuestas/[id]/confirmada", () => {
  it("confirm materialises one proposal block, exported in the .ics; unconfirm removes it", async () => {
    expect(await confirmar(conFechas, true)).toEqual({ status: 200, body: { id: conFechas, confirmada: true } });
    expect(await flag(conFechas)).toBe(1);
    expect(await bloques(conFechas)).toEqual([{ origen: "propuesta", llegada: "2031-05-01", salida: "2031-05-04" }]);
    expect(await ics()).toContain("DTSTART;VALUE=DATE:20310501\r\nDTEND;VALUE=DATE:20310504\r\n");

    expect(await confirmar(conFechas, false)).toEqual({ status: 200, body: { id: conFechas, confirmada: false } });
    expect(await flag(conFechas)).toBe(0);
    expect(await bloques(conFechas)).toEqual([]);
    expect(await ics()).not.toContain("20310501");
  });

  it("confirming twice (sequential and concurrent) is 200 each time with exactly one block", async () => {
    expect(await confirmar(conFechas, true)).toEqual({ status: 200, body: { id: conFechas, confirmada: true } });
    expect(await confirmar(conFechas, true)).toEqual({ status: 200, body: { id: conFechas, confirmada: true } });
    const dobles = await Promise.all([confirmar(conFechas, true), confirmar(conFechas, true)]);
    for (const d of dobles) expect(d).toEqual({ status: 200, body: { id: conFechas, confirmada: true } });
    expect(await bloques(conFechas)).toHaveLength(1);
  });

  it("unconfirming twice is 200 each time", async () => {
    await confirmar(conFechas, true);
    expect(await confirmar(conFechas, false)).toEqual({ status: 200, body: { id: conFechas, confirmada: false } });
    expect(await confirmar(conFechas, false)).toEqual({ status: 200, body: { id: conFechas, confirmada: false } });
    expect(await bloques(conFechas)).toEqual([]);
  });

  it("unconfirming removes Airbnb's echo of the proposal and records the freed nights", async () => {
    await confirmar(conFechas, true);
    await fresh.db
      .prepare("INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-05-01', '2031-05-04', 'no_disponible', ?, ?)")
      .bind(T0, T0)
      .run();
    await confirmar(conFechas, false);
    expect((await fresh.db.prepare("SELECT COUNT(*) AS n FROM bloqueos").first<{ n: number }>())?.n).toBe(0);
    expect((await fresh.db.prepare("SELECT llegada, salida FROM liberaciones").all()).results).toEqual([{ llegada: "2031-05-01", salida: "2031-05-04" }]);
  });

  it("a dateless proposal → 400 fechas required, nothing changes", async () => {
    for (const v of [true, false]) {
      expect(await confirmar(sinFechas, v)).toEqual({ status: 400, body: { error: "validation", fields: { fechas: "required" } } });
    }
    expect(await flag(sinFechas)).toBe(0);
    expect((await fresh.db.prepare("SELECT COUNT(*) AS n FROM bloqueos").first<{ n: number }>())?.n).toBe(0);
  });

  it("404 for an unknown or malformed id; 400 for a non-boolean confirmada", async () => {
    expect(await confirmar(999999, true)).toEqual({ status: 404, body: { error: "not_found" } });
    expect(await confirmar("abc", true)).toEqual({ status: 404, body: { error: "not_found" } });
    for (const v of ["si", 1, null, undefined]) {
      expect(await confirmar(conFechas, v)).toEqual({ status: 400, body: { error: "validation", fields: { confirmada: "invalid" } } });
    }
    expect(await flag(conFechas)).toBe(0);
  });

  it("caps the body at the 16 KiB panel limit (PANEL_MAX_BODY_BYTES, design D-7), not the 512 KiB proposal cap", async () => {
    const headers = new Headers({ "Content-Type": "application/json", Origin: SITE });
    const cuerpo = (bytes: number) => JSON.stringify({ confirmada: true, relleno: "x".repeat(bytes - 32) }).padEnd(bytes, " ");
    const at = cuerpo(16 * 1024);
    expect(new TextEncoder().encode(at).length).toBe(16 * 1024);
    const ok = await handlePropuestaConfirmada(new Request(`${SITE}/panel/propuestas/x/confirmada`, { method: "POST", headers, body: at }), String(conFechas), dev(), deps);
    expect(ok.status).toBe(200);
    await confirmar(conFechas, false);
    const over = await handlePropuestaConfirmada(
      new Request(`${SITE}/panel/propuestas/x/confirmada`, { method: "POST", headers, body: cuerpo(16 * 1024 + 1) }),
      String(conFechas),
      dev(),
      deps,
    );
    expect(over.status).toBe(413);
    expect(await over.json()).toEqual({ error: "too_large" });
    expect(await flag(conFechas)).toBe(0);
    expect(await bloques(conFechas)).toEqual([]);
  });

  it("guard first: 401 without Access, 405, 403 cross origin, 503 without DB, 500 on a D1 failure", async () => {
    const prod = dev({ SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]" });
    const st = async (r: Promise<Response>) => (await r).status;
    expect(await st(handlePropuestaConfirmada(req("POST", { confirmada: true }), String(conFechas), prod, deps))).toBe(401);
    for (const m of ["GET", "DELETE", "PUT"]) expect(await st(handlePropuestaConfirmada(req(m, {}), String(conFechas), dev(), deps)), m).toBe(405);
    expect(await st(handlePropuestaConfirmada(req("POST", { confirmada: true }, "https://evil.example"), String(conFechas), dev(), deps))).toBe(403);
    expect(await confirmar(conFechas, true, dev({ DB: undefined }))).toEqual({ status: 503, body: { error: "unavailable" } });
    const vacio = await getUnmigratedD1();
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect(await confirmar(conFechas, true, dev({ DB: vacio.db }))).toEqual({ status: 500, body: { error: "storage" } });
    } finally {
      spy.mockRestore();
      await vacio.dispose();
    }
    expect(await flag(conFechas)).toBe(0);
  });
});
