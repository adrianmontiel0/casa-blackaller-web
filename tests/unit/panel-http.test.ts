// @not-prod-safe — drives the panel helpers against throw-away test-only local D1 databases (fresh and unmigrated).
// Shared panel route helpers (task adm-1.5; design D-7, AD-10, AD-16): the guard-first preamble with
// a per-route method allow-list and body cap, withDb / ok, the widened shared response types, and the
// export-token generator.
import { inspect } from "node:util";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, expectTypeOf, it, vi } from "vitest";
import { json, type ApiError, type ApiSuccess } from "@/lib/server/http";
import { newExportToken } from "@/lib/server/ids";
import { PANEL_MAX_BODY_BYTES, ok, parseId, preamble, withDb } from "@/lib/server/panel-http";
import { PROPUESTA_MAX_BODY_BYTES, handlePropuestaActiva, handlePropuestaCreate } from "@/lib/server/panel-propuestas";
import { ERROR_CODES, type FieldErrors } from "@/lib/validation/solicitud";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const dev = { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" };
const prod = { ACCESS_DEV_BYPASS: "1", SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]" };
const deps = { fetch };

const req = (method: string, body?: string, init: { origin?: string | null } = {}) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
  return new Request(`${SITE}/panel/x`, { method, headers, ...(body === undefined ? {} : { body }) });
};
const status = (r: unknown) => (r instanceof Response ? r.status : 0);
/** A JSON string body of exactly `bytes` bytes. */
const jsonOf = (bytes: number) => JSON.stringify({ a: "x".repeat(bytes - 8) });

const sqlNoTable = sql`SELECT * FROM bloqueos`;
const sqlAjustes = sql`SELECT id FROM ajustes`;

let fresh: TestD1;
beforeAll(async () => {
  fresh = await getFreshMigratedD1();
});
afterAll(async () => {
  await fresh?.dispose();
});

describe("preamble: guard -> method allow-list -> origin -> body cap -> JSON (design D-7)", () => {
  const post = { metodos: ["POST"] as const, maxBytes: PANEL_MAX_BODY_BYTES };
  const both = { metodos: ["POST", "DELETE"] as const, maxBytes: PANEL_MAX_BODY_BYTES };

  it("answers 405 for every method outside the allow-list", async () => {
    for (const m of ["GET", "PUT", "PATCH", "DELETE"]) {
      const r = await preamble(req(m, m === "GET" ? undefined : "{}"), dev, deps, post);
      expect(status(r), m).toBe(405);
      expect(await (r as Response).json()).toEqual({ error: "method" });
    }
    expect(status(await preamble(req("GET"), dev, deps, both))).toBe(405);
  });

  it("lets an allowed bodiless DELETE through as an empty body", async () => {
    expect(await preamble(req("DELETE"), dev, deps, both)).toEqual({ body: {} });
    expect(await preamble(req("DELETE", ""), dev, deps, both)).toEqual({ body: {} });
    expect(await preamble(req("POST", '{"a":1}'), dev, deps, both)).toEqual({ body: { a: 1 } });
  });

  it("applies same origin and JSON parsing to DELETE as to POST", async () => {
    const bad = await preamble(req("DELETE", "{x"), dev, deps, both);
    expect(status(bad)).toBe(400);
    expect(await (bad as Response).json()).toEqual({ error: "invalid_json" });
    const cross = await preamble(req("DELETE", undefined, { origin: null }), dev, deps, both);
    expect(status(cross)).toBe(403);
    expect(await (cross as Response).json()).toEqual({ error: "origin" });
    expect(status(await preamble(req("POST", "{}", { origin: "https://evil.example" }), dev, deps, post))).toBe(403);
  });

  it("caps the body at 16 KiB for the new cores", async () => {
    expect(PANEL_MAX_BODY_BYTES).toBe(16 * 1024);
    const at = jsonOf(PANEL_MAX_BODY_BYTES);
    expect(new TextEncoder().encode(at).length).toBe(PANEL_MAX_BODY_BYTES);
    expect(await preamble(req("POST", at), dev, deps, post)).toHaveProperty("body");
    const over = await preamble(req("POST", jsonOf(PANEL_MAX_BODY_BYTES + 1)), dev, deps, post);
    expect(status(over)).toBe(413);
    expect(await (over as Response).json()).toEqual({ error: "too_large" });
  });

  it("caps the body at 512 KiB for the proposal callers", async () => {
    const p512 = { metodos: ["POST"] as const, maxBytes: PROPUESTA_MAX_BODY_BYTES };
    expect(await preamble(req("POST", jsonOf(PROPUESTA_MAX_BODY_BYTES)), dev, deps, p512)).toHaveProperty("body");
    expect(status(await preamble(req("POST", jsonOf(PROPUESTA_MAX_BODY_BYTES + 1)), dev, deps, p512))).toBe(413);
  });

  it("runs the Access guard before the method check", async () => {
    expect(status(await preamble(req("GET"), prod, deps, post))).toBe(401);
    expect(status(await preamble(req("DELETE"), prod, deps, post))).toBe(401);
  });
});

describe("propuestas cores keep POST-only behaviour after the move", () => {
  it("answers 405 to DELETE and writes nothing", async () => {
    const count = async () => (await fresh.db.prepare("SELECT COUNT(*) AS n FROM propuestas").first<{ n: number }>())?.n;
    const before = await count();
    const env = { ...dev, DB: fresh.db, NEXT_PUBLIC_SITE_URL: SITE };
    const a = await handlePropuestaActiva(req("DELETE", '{"activa":false}'), "1", env, deps);
    expect(a.status).toBe(405);
    expect(await a.json()).toEqual({ error: "method" });
    expect((await handlePropuestaCreate(req("DELETE"), env, deps)).status).toBe(405);
    expect(await count()).toBe(before);
  });
});

describe("withDb, ok and parseId", () => {
  it("answers 503 without a DB binding", async () => {
    const r = await withDb({}, async () => ok({}), "panel prueba");
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: "unavailable" });
  });

  it("answers 500 and logs one sanitised line on a real D1 failure", async () => {
    const empty = await getUnmigratedD1();
    const lines: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void lines.push(a.map((x) => (typeof x === "string" ? x : inspect(x))).join(" ")));
    try {
      const r = await withDb({ DB: empty.db }, async (db) => ok({ n: (await db.run(sqlNoTable)).success }), "panel prueba");
      expect(r.status).toBe(500);
      expect(await r.json()).toEqual({ error: "storage" });
    } finally {
      spy.mockRestore();
      await empty.dispose();
    }
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^panel prueba: D1 failure: .*no such table/i);
  });

  it("runs the operation on a migrated D1 and answers through ok()", async () => {
    const r = await withDb({ DB: fresh.db }, async (db) => ok({ filas: (await db.all<{ id: number }>(sqlAjustes)).length }), "panel prueba");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("x-robots-tag")).toBe("noindex");
    expect(await r.json()).toEqual({ filas: 1 });
  });

  it("parses a positive integer id or null", () => {
    expect(parseId("12")).toBe(12);
    for (const bad of ["0", "-1", "abc", "1.5", "01", "", "12345678901234567"]) expect(parseId(bad), bad).toBeNull();
  });
});

describe("shared response types (design D-7 'Shared response types', AD-15)", () => {
  it("type-checks every new body through json() and round-trips it", async () => {
    const bodies: [number, ApiSuccess | ApiError][] = [
      [409, { error: "read_only" }],
      [409, { error: "no_url" }],
      [409, { error: "sync_superseded" }],
      [502, { error: "sync_failed", detalle: "http_403" }],
      [502, { error: "sync_failed", detalle: "invalid_url" }],
      [200, { disponible: true }],
      [200, { disponible: false }],
      [200, { id: "abc" }],
      [400, { error: "validation", fields: { llegada: "no_disponible" } }],
      [400, { error: "validation", fields: { visible: "max_visibles" } }],
    ];
    for (const [s, body] of bodies) {
      const r = json(s, body);
      expect(r.status).toBe(s);
      expect(await r.json()).toEqual(body);
    }
    expectTypeOf<{ disponible: boolean }>().toMatchTypeOf<ApiSuccess>();
    expectTypeOf<{ error: "sync_failed"; detalle: "timeout" }>().toMatchTypeOf<ApiError>();
    const fields: FieldErrors = { llegada: "no_disponible", visible: "max_visibles" };
    expect(Object.keys(fields)).toHaveLength(2);
    // @ts-expect-error -- an error string outside the union does not type-check
    json(400, { error: "inventado" });
    // @ts-expect-error -- `no_url` is not a SyncDetalle (it is the core's `sin_url` result, design D-4)
    json(502, { error: "sync_failed", detalle: "no_url" });
  });

  it("adds no_disponible and max_visibles to ERROR_CODES", () => {
    expect(ERROR_CODES).toEqual(expect.arrayContaining(["no_disponible", "max_visibles"]));
  });
});

describe("newExportToken (design D-6, AD-16)", () => {
  it("draws 32 URL-safe characters, never repeating", () => {
    const tokens = Array.from({ length: 50 }, () => newExportToken());
    for (const t of tokens) expect(t).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(new Set(tokens).size).toBe(50);
  });
});
