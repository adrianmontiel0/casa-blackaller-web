// @not-prod-safe — writes bloqueos and propuestas in this file's own freshly migrated test-only local D1.
// GET /api/disponibilidad (task adm-2.8; design D-7, D-8, D-17, D-18): the public availability core
// against a REAL local D1 — the {disponible} contract, the own-proposal and echo exclusion through the
// slug, the NULL-safe exclusion, availability-settings nights, the merged-echo release, and errors.
// Nights mode (task fx-1.2, design D-5): `?desde&hasta[&propuesta]` → {ocupadas}, its 400 matrix and
// span cap, and the legacy mode unchanged beside it.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db/client";
import { borrarBloqueoManual } from "@/db/bloqueos";
import { handleDisponibilidad } from "@/lib/server/disponibilidad";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const T0 = "2026-11-01T00:00:00.000Z";
const SLUG = "disponibilidadSlug000001";
let fresh: TestD1;
let propuestaId: number;

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([fresh.db.prepare("DELETE FROM bloqueos"), fresh.db.prepare("DELETE FROM liberaciones"), fresh.db.prepare("DELETE FROM propuestas")]);
  propuestaId = (await fresh.db
    .prepare("INSERT INTO propuestas (slug, idioma, fechas, confirmada, creado_en, actualizado_en) VALUES (?, 'es', ?, 1, ?, ?) RETURNING id")
    .bind(SLUG, JSON.stringify({ llegada: "2031-11-10", salida: "2031-11-14" }), T0, T0)
    .first<{ id: number }>())!.id;
});

const seed = async (origen: string, llegada: string, salida: string, extra: Record<string, unknown> = {}) => {
  const row: Record<string, unknown> = { origen, llegada, salida, creado_en: T0, actualizado_en: T0, ...extra };
  if (origen === "airbnb" && !("tipo_airbnb" in row)) row["tipo_airbnb"] = "no_disponible";
  const keys = Object.keys(row);
  return (await fresh.db
    .prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")}) RETURNING id`)
    .bind(...Object.values(row))
    .first<{ id: number }>())!.id;
};
const propuestaBloque = () => seed("propuesta", "2031-11-10", "2031-11-14", { propuesta_id: propuestaId });
const get = async (qs: string, env: { DB?: D1Database } = { DB: fresh.db }, method = "GET") => {
  const r = await handleDisponibilidad(new Request(`${SITE}/api/disponibilidad?${qs}`, { method }), env);
  return { status: r.status, cache: r.headers.get("cache-control"), body: (await r.json()) as unknown };
};
const disp = async (qs: string) => {
  const r = await get(qs);
  expect(r.status, qs).toBe(200);
  return (r.body as { disponible: boolean }).disponible;
};

describe("GET /api/disponibilidad", () => {
  it("answers {disponible} only, no-store; the departure day stays free", async () => {
    await seed("manual", "2031-11-10", "2031-11-14", { nota: "Renta WhatsApp – familia López" });
    expect(await get("llegada=2031-11-12&salida=2031-11-16")).toEqual({ status: 200, cache: "no-store", body: { disponible: false } });
    expect(await get("llegada=2031-11-14&salida=2031-11-16")).toEqual({ status: 200, cache: "no-store", body: { disponible: true } });
  });

  it("a confirmed proposal's own block: true with its slug, false without", async () => {
    await propuestaBloque();
    expect(await disp(`llegada=2031-11-10&salida=2031-11-14&propuesta=${SLUG}`)).toBe(true);
    expect(await disp("llegada=2031-11-10&salida=2031-11-14")).toBe(false);
  });

  it("with Airbnb's echo of that block stored: still true with the slug", async () => {
    await propuestaBloque();
    await seed("airbnb", "2031-11-10", "2031-11-14");
    expect(await disp(`llegada=2031-11-10&salida=2031-11-14&propuesta=${SLUG}`)).toBe(true);
    expect(await disp("llegada=2031-11-10&salida=2031-11-14")).toBe(false);
  });

  it("an unknown slug excludes nothing", async () => {
    await propuestaBloque();
    expect(await disp("llegada=2031-11-10&salida=2031-11-14&propuesta=desconocidoDesconocido00")).toBe(false);
  });

  it.each([
    ["a manual block", "manual", {}],
    ["an Airbnb reservation", "airbnb", { tipo_airbnb: "reserva" }],
    ["an Airbnb not-available block outside the proposal's nights", "airbnb", { tipo_airbnb: "no_disponible" }],
  ])("with the slug of a confirmed proposal, %s overlapping the query still gives false", async (_l, origen, extra) => {
    await propuestaBloque();
    await seed(origen, "2031-11-16", "2031-11-20", extra);
    expect(await disp(`llegada=2031-11-15&salida=2031-11-18&propuesta=${SLUG}`)).toBe(false);
    expect(await disp(`llegada=2031-11-12&salida=2031-11-17&propuesta=${SLUG}`)).toBe(false);
  });

  it("an Airbnb reservation over the proposal's own nights still gives false with the slug", async () => {
    await propuestaBloque();
    await seed("airbnb", "2031-11-10", "2031-11-14", { tipo_airbnb: "reserva" });
    expect(await disp(`llegada=2031-11-10&salida=2031-11-14&propuesta=${SLUG}`)).toBe(false);
  });

  it("an imported not-available night with no site block behind it counts as occupied (design D-18)", async () => {
    await seed("airbnb", "2031-11-20", "2031-11-24");
    expect(await disp("llegada=2031-11-21&salida=2031-11-23")).toBe(false);
  });

  it("a merged echo over two adjacent manual blocks: after deleting one, its nights are free and the other's are not", async () => {
    const a = await seed("manual", "2031-11-01", "2031-11-03");
    await seed("manual", "2031-11-03", "2031-11-05");
    await seed("airbnb", "2031-11-01", "2031-11-05");
    expect(await borrarBloqueoManual(getDb(fresh.db), a, new Date("2026-12-01T10:00:00Z"))).toBe("ok");
    expect(await disp("llegada=2031-11-01&salida=2031-11-03")).toBe(true);
    expect(await disp("llegada=2031-11-03&salida=2031-11-05")).toBe(false);
  });

  it("400 on invalid dates or a malformed propuesta slug", async () => {
    const casos: [string, Record<string, string>][] = [
      ["", { llegada: "required", salida: "required" }],
      ["llegada=2031-11-10", { salida: "required" }],
      ["llegada=2031-02-30&salida=2031-03-02", { llegada: "invalid" }],
      ["llegada=10/11/2031&salida=2031-11-12", { llegada: "invalid" }],
      ["llegada=2031-11-10&salida=2031-11-10", { salida: "after_llegada" }],
      ["llegada=2031-11-10&salida=2031-11-08", { salida: "after_llegada" }],
      ["llegada=2031-11-10&salida=2031-11-12&propuesta=a%20b", { propuesta: "invalid" }],
      [`llegada=2031-11-10&salida=2031-11-12&propuesta=${"a".repeat(65)}`, { propuesta: "invalid" }],
      ["llegada=2031-11-10&salida=2031-11-12&propuesta=", { propuesta: "invalid" }],
    ];
    for (const [qs, fields] of casos) {
      expect(await get(qs), qs).toEqual({ status: 400, cache: "no-store", body: { error: "validation", fields } });
    }
  });

  it("405 for other methods, 503 without DB, 500 on a D1 failure", async () => {
    for (const m of ["POST", "PUT", "PATCH", "DELETE"]) {
      expect(await get("llegada=2031-11-10&salida=2031-11-12", { DB: fresh.db }, m), m).toEqual({ status: 405, cache: "no-store", body: { error: "method" } });
    }
    expect((await get("llegada=2031-11-10&salida=2031-11-12", {})).status).toBe(503);
    const vacio = await getUnmigratedD1();
    const lineas: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void lineas.push(a.map(String).join(" ")));
    try {
      expect(await get(`llegada=2031-11-10&salida=2031-11-12&propuesta=${SLUG}`, { DB: vacio.db })).toEqual({
        status: 500,
        cache: "no-store",
        body: { error: "storage" },
      });
    } finally {
      spy.mockRestore();
      await vacio.dispose();
    }
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatch(/^disponibilidad: D1 failure: /);
    expect(lineas[0]).not.toContain(SLUG);
  });
});

describe("GET /api/disponibilidad nights mode (?desde&hasta)", () => {
  const ocupadas = async (qs: string) => {
    const r = await get(qs);
    expect(r.status, qs).toBe(200);
    expect(r.cache).toBe("no-store");
    return r.body;
  };

  it("answers {ocupadas} only: the sorted occupied nights of [desde, hasta), nothing else", async () => {
    await seed("manual", "2031-11-10", "2031-11-14", { nota: "Renta WhatsApp – familia López" });
    await seed("airbnb", "2031-11-26", "2031-11-29");
    await seed("airbnb", "2031-11-01", "2031-11-03", { tipo_airbnb: "reserva" });
    expect(await ocupadas("desde=2031-11-01&hasta=2031-12-01")).toEqual({
      ocupadas: ["2031-11-01", "2031-11-02", "2031-11-10", "2031-11-11", "2031-11-12", "2031-11-13", "2031-11-26", "2031-11-27", "2031-11-28"],
    });
    expect(await ocupadas("desde=2031-11-11&hasta=2031-11-27")).toEqual({ ocupadas: ["2031-11-11", "2031-11-12", "2031-11-13", "2031-11-26"] });
    expect(await ocupadas("desde=2031-12-01&hasta=2031-12-31")).toEqual({ ocupadas: [] });
  });

  it("with the slug of a confirmed proposal its block and Airbnb's echo are not occupied; other blocks are", async () => {
    await propuestaBloque();
    await seed("airbnb", "2031-11-10", "2031-11-14");
    await seed("manual", "2031-11-16", "2031-11-18");
    expect(await ocupadas(`desde=2031-11-01&hasta=2031-12-01&propuesta=${SLUG}`)).toEqual({ ocupadas: ["2031-11-16", "2031-11-17"] });
    expect(await ocupadas("desde=2031-11-01&hasta=2031-12-01")).toEqual({
      ocupadas: ["2031-11-10", "2031-11-11", "2031-11-12", "2031-11-13", "2031-11-16", "2031-11-17"],
    });
    expect(await ocupadas("desde=2031-11-01&hasta=2031-12-01&propuesta=desconocidoDesconocido00")).toEqual({
      ocupadas: ["2031-11-10", "2031-11-11", "2031-11-12", "2031-11-13", "2031-11-16", "2031-11-17"],
    });
  });

  it("a span of 400 days is accepted, 401 is not", async () => {
    expect((await get("desde=2031-11-01&hasta=2032-12-05")).status).toBe(200); // 400 nights
    expect(await get("desde=2031-11-01&hasta=2032-12-06")).toEqual({ status: 400, cache: "no-store", body: { error: "validation", fields: { hasta: "out_of_range" } } });
  });

  it("400 matrix", async () => {
    const casos: [string, Record<string, string>][] = [
      ["desde=", { desde: "required", hasta: "required" }],
      ["desde=2031-11-01", { hasta: "required" }],
      ["desde=&hasta=2031-12-01", { desde: "required" }],
      ["desde=2031-11-31&hasta=2031-12-01", { desde: "invalid" }],
      ["desde=2031-11-01&hasta=01/12/2031", { hasta: "invalid" }],
      ["desde=2031-11-05&hasta=2031-11-05", { hasta: "after_llegada" }],
      ["desde=2031-11-05&hasta=2031-11-01", { hasta: "after_llegada" }],
      ["desde=2031-11-01&hasta=2033-01-01", { hasta: "out_of_range" }],
      ["desde=2031-11-01&hasta=2031-12-01&propuesta=a%20b", { propuesta: "invalid" }],
      ["desde=2031-11-01&hasta=2031-12-01&propuesta=", { propuesta: "invalid" }],
      ["desde=2031-11-31&hasta=2031-12-01&propuesta=a%20b", { desde: "invalid", propuesta: "invalid" }],
    ];
    for (const [qs, fields] of casos) {
      expect(await get(qs), qs).toEqual({ status: 400, cache: "no-store", body: { error: "validation", fields } });
    }
  });

  it("the legacy mode is unchanged when desde is absent, even with hasta present", async () => {
    await seed("manual", "2031-11-10", "2031-11-14");
    expect(await get("llegada=2031-11-11&salida=2031-11-12")).toEqual({ status: 200, cache: "no-store", body: { disponible: false } });
    expect(await get("hasta=2031-12-01")).toEqual({ status: 400, cache: "no-store", body: { error: "validation", fields: { llegada: "required", salida: "required" } } });
  });

  it("405 for other methods, 503 without DB, 500 on a D1 failure", async () => {
    expect(await get("desde=2031-11-01&hasta=2031-12-01", { DB: fresh.db }, "POST")).toEqual({ status: 405, cache: "no-store", body: { error: "method" } });
    expect((await get("desde=2031-11-01&hasta=2031-12-01", {})).status).toBe(503);
    const vacio = await getUnmigratedD1();
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect((await get("desde=2031-11-01&hasta=2031-12-01", { DB: vacio.db })).body).toEqual({ error: "storage" });
    } finally {
      spy.mockRestore();
      await vacio.dispose();
    }
  });
});
