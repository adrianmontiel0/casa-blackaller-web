// @not-prod-safe — POSTs and DELETEs package mutations against this file's own freshly migrated test-only local D1 (and a never-migrated one for the 500 path).
// Change paquetes-panel (design D-1, D-2, D-4): the panel package cores (src/lib/server/panel-paquetes.ts)
// as handler tests on a REAL local D1 (P-07), plus the public read (src/db/paquetes.ts
// paquetesPublicos, src/lib/server/datos-publicos.ts leerPaquetes): only ACTIVE packages, in the
// owner's order, per world, in the page language with the Spanish fallback.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { listarPaquetes, paquetesPublicos } from "@/db/paquetes";
import { getDb } from "@/db/client";
import { leerPaquetes } from "@/lib/server/datos-publicos";
import { handlePaquete, handlePaqueteCrear, handlePaquetesOrden } from "@/lib/server/panel-paquetes";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const deps = {
  fetch: (() => {
    throw new Error("no network call expected (dev bypass)");
  }) as typeof fetch,
};

let fresh: TestD1;
let empty: TestD1;
let dev: { ACCESS_DEV_BYPASS: string; SITE_ENV: string; DB: D1Database };
let prod: { SITE_ENV: string; ACCESS_TEAM_DOMAIN: string; ACCESS_AUD: string; DB: D1Database };
beforeAll(async () => {
  [fresh, empty] = await Promise.all([getFreshMigratedD1(), getUnmigratedD1()]);
  dev = { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development", DB: fresh.db };
  prod = { SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]", DB: fresh.db };
});
afterAll(async () => {
  await Promise.all([fresh?.dispose(), empty?.dispose()]);
});
// Every test starts from the six packages migration 0006 seeded (three per world, all active).
const SEMILLA = { agua: ["bautismo-de-buceo", "pecios-y-arrecife", "mar-abierto"], tierra: ["sierra-de-la-laguna", "pinturas-rupestres", "volcan-tres-virgenes"] };
let semilla: Record<string, unknown>[] = [];
beforeAll(async () => {
  semilla = (await fresh.db.prepare("SELECT * FROM paquetes ORDER BY id").all<Record<string, unknown>>()).results;
  expect(semilla).toHaveLength(6);
});
beforeEach(async () => {
  const cols = Object.keys(semilla[0] ?? {});
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM solicitudes"),
    fresh.db.prepare("DELETE FROM paquete_temporadas"),
    fresh.db.prepare("DELETE FROM paquetes"),
    ...semilla.map((f) => fresh.db.prepare(`INSERT INTO paquetes (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`).bind(...cols.map((c) => f[c]))),
  ]);
});

const req = (method: string, path: string, body?: unknown, origin = SITE) =>
  new Request(`${SITE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: origin },
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });

it("protects packages referenced by a season or a historical request", async () => {
  const id = await idDe("mar-abierto");
  const remove = () => handlePaquete(req("DELETE", `/panel/paquetes/${id}`), String(id), dev, deps);
  await fresh.db.prepare("INSERT INTO paquete_temporadas (paquete_id, creado_en, actualizado_en) VALUES (?, datetime('now'), datetime('now'))").bind(id).run();
  expect((await remove()).status).toBe(409);
  await fresh.db.prepare("DELETE FROM paquete_temporadas WHERE paquete_id = ?").bind(id).run();
  await fresh.db.prepare(`INSERT INTO solicitudes (id, creado_en, origen, idioma, nombre, correo, llegada, salida, paquete, estado)
    VALUES ('cb05aaaaaaaaaaaaaaaaa', datetime('now'), 'experiencias-agua', 'es', 'Prueba', 'p@example.com', '2027-01-10', '2027-01-12', 'mar-abierto', 'nueva')`).run();
  const conflict = await remove();
  expect(conflict.status).toBe(409);
  expect(await conflict.json()).toEqual({ error: "in_use" });
  expect(await idDe("mar-abierto")).toBe(id);
});

const nuevo = (over: Record<string, unknown> = {}) => ({
  mundo: "agua",
  activo: true,
  nombre_es: "Buceo nocturno",
  descripcion_es: "Una inmersión al caer la noche.",
  duracion_es: "tres horas",
  nivel_es: "intermedio",
  incluye_es: "equipo y linterna",
  nombre_en: "Night dive",
  ...over,
});
const filas = async () => (await fresh.db.prepare("SELECT * FROM paquetes ORDER BY mundo, orden, id").all<Record<string, unknown>>()).results;
const claves = async (mundo: string) =>
  (await fresh.db.prepare("SELECT clave FROM paquetes WHERE mundo = ? ORDER BY orden, id").bind(mundo).all<{ clave: string }>()).results.map((r) => r.clave);
const idDe = async (clave: string) => Number((await fresh.db.prepare("SELECT id FROM paquetes WHERE clave = ?").bind(clave).first<{ id: number }>())?.id);
const crear = async (datos: Record<string, unknown> = nuevo()) => {
  const r = await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", datos), dev, deps);
  expect(r.status).toBe(200);
  return (await r.json()) as { id: number; clave: string };
};

describe("guard first: 401 without Access, 405 outside each allow-list, 403 cross-origin, 413 over 16 KiB", () => {
  it("answers 401 on every core and method without a JWT outside the dev bypass, writing nothing", async () => {
    const antes = await filas();
    const id = await idDe("mar-abierto");
    for (const r of [
      await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", nuevo()), prod, deps),
      await handlePaquete(req("POST", `/panel/paquetes/${id}`, nuevo()), String(id), prod, deps),
      await handlePaquete(req("DELETE", `/panel/paquetes/${id}`), String(id), prod, deps),
      await handlePaquetesOrden(req("POST", "/panel/paquetes/orden", { mundo: "agua", ids: [id] }), prod, deps),
    ]) {
      expect(r.status).toBe(401);
      expect(await r.json()).toEqual({ error: "unauthorized" });
    }
    expect(await filas()).toEqual(antes);
  });

  it("answers 405 outside the allow-lists, 403 for a foreign Origin (DELETE too) and 413 for a large body", async () => {
    const id = await idDe("mar-abierto");
    expect((await handlePaqueteCrear(req("DELETE", "/panel/paquetes/crear"), dev, deps)).status).toBe(405);
    expect((await handlePaquetesOrden(req("DELETE", "/panel/paquetes/orden"), dev, deps)).status).toBe(405);
    expect((await handlePaquete(req("PUT", `/panel/paquetes/${id}`, nuevo()), String(id), dev, deps)).status).toBe(405);
    const ajeno = "https://example.com";
    expect(await (await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", nuevo(), ajeno), dev, deps)).json()).toEqual({ error: "origin" });
    expect((await handlePaquete(req("DELETE", `/panel/paquetes/${id}`, undefined, ajeno), String(id), dev, deps)).status).toBe(403);
    expect((await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", nuevo({ descripcion_es: "x".repeat(17 * 1024) })), dev, deps)).status).toBe(413);
    expect((await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", "{no json"), dev, deps)).status).toBe(400);
    expect(await filas()).toHaveLength(6);
  });

  it("answers 503 without a DB binding and 500 storage on a real D1 failure", async () => {
    const sinDb = { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" };
    expect(await (await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", nuevo()), sinDb, deps)).json()).toEqual({ error: "unavailable" });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const roto = { ...dev, DB: empty.db };
    const r = await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", nuevo()), roto, deps);
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({ error: "storage" });
    expect(String(error.mock.calls[0]?.[0])).toMatch(/^panel paquetes: D1 failure: /);
    expect(String(error.mock.calls[0]?.[0])).not.toContain("Buceo nocturno");
    error.mockRestore();
  });
});

describe("create", () => {
  it("stores every field, derives the key from the Spanish name and appends at the end of its world", async () => {
    const r = await crear();
    expect(r.clave).toBe("buceo-nocturno");
    expect(await claves("agua")).toEqual([...SEMILLA.agua, "buceo-nocturno"]);
    const fila = (await filas()).find((f) => f["clave"] === "buceo-nocturno");
    expect(fila).toMatchObject({
      id: r.id,
      mundo: "agua",
      activo: 1,
      orden: 4,
      nombre_es: "Buceo nocturno",
      nombre_en: "Night dive",
      nombre_fr: null,
      descripcion_en: null,
      duracion_es: "tres horas",
      nivel_es: "intermedio",
      incluye_es: "equipo y linterna",
    });
  });

  it("gives a repeated name the next free suffix; the key never collides with an existing one", async () => {
    expect((await crear()).clave).toBe("buceo-nocturno");
    expect((await crear()).clave).toBe("buceo-nocturno-2");
    expect((await crear({ ...nuevo(), mundo: "tierra" })).clave).toBe("buceo-nocturno-3");
    expect((await crear({ ...nuevo(), nombre_es: "Mar abierto" })).clave).toBe("mar-abierto-2");
  });

  it("refuses an invalid body with field codes and writes nothing", async () => {
    const r = await handlePaqueteCrear(req("POST", "/panel/paquetes/crear", { mundo: "aire", activo: true, nombre_es: "", descripcion_es: "x", nivel_fr: "n".repeat(61) }), dev, deps);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "validation", fields: { nombre_es: "required", nivel_fr: "too_long", mundo: "invalid" } });
    expect(await filas()).toHaveLength(6);
  });
});

describe("edit, hide / show, move, delete", () => {
  it("edits every text but keeps the key; clearing an optional text stores NULL", async () => {
    const { id } = await crear();
    const r = await handlePaquete(req("POST", `/panel/paquetes/${id}`, nuevo({ nombre_es: "Buceo de noche", duracion_es: "", nombre_de: "Nachttauchen" })), String(id), dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ id });
    const fila = (await filas()).find((f) => f["id"] === id);
    expect(fila).toMatchObject({ clave: "buceo-nocturno", nombre_es: "Buceo de noche", duracion_es: null, nombre_de: "Nachttauchen", orden: 4 });
  });

  it("Ocultar keeps the package in the panel list and out of the public list; Mostrar brings it back in place", async () => {
    const id = await idDe("pecios-y-arrecife");
    const db = getDb(fresh.db);
    const base = (await listarPaquetes(db)).find((p) => p.id === id)!;
    const cuerpo = { ...base, activo: false };
    expect((await handlePaquete(req("POST", `/panel/paquetes/${id}`, cuerpo), String(id), dev, deps)).status).toBe(200);
    expect((await paquetesPublicos(db, "agua", "es")).map((p) => p.clave)).toEqual(["bautismo-de-buceo", "mar-abierto"]);
    expect((await listarPaquetes(db)).filter((p) => p.mundo === "agua").map((p) => [p.clave, p.activo])).toEqual([
      ["bautismo-de-buceo", true],
      ["pecios-y-arrecife", false],
      ["mar-abierto", true],
    ]);
    expect((await handlePaquete(req("POST", `/panel/paquetes/${id}`, { ...cuerpo, activo: true }), String(id), dev, deps)).status).toBe(200);
    expect((await paquetesPublicos(db, "agua", "es")).map((p) => p.clave)).toEqual(SEMILLA.agua);
  });

  it("moving a package to the other world places it at the end of that world", async () => {
    const id = await idDe("bautismo-de-buceo");
    const fila = (await listarPaquetes(getDb(fresh.db))).find((p) => p.id === id)!;
    expect((await handlePaquete(req("POST", `/panel/paquetes/${id}`, { ...fila, mundo: "tierra" }), String(id), dev, deps)).status).toBe(200);
    expect(await claves("tierra")).toEqual([...SEMILLA.tierra, "bautismo-de-buceo"]);
    expect(await claves("agua")).toEqual(["pecios-y-arrecife", "mar-abierto"]);
  });

  it("deletes a package; a second delete, an unknown id and a malformed id are 404 and write nothing", async () => {
    const id = await idDe("mar-abierto");
    const r = await handlePaquete(req("DELETE", `/panel/paquetes/${id}`), String(id), dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ id });
    expect(await claves("agua")).toEqual(["bautismo-de-buceo", "pecios-y-arrecife"]);
    for (const raw of [String(id), "999999", "01", "abc"]) {
      const d = await handlePaquete(req("DELETE", `/panel/paquetes/${raw}`), raw, dev, deps);
      expect(d.status, raw).toBe(404);
      expect(await d.json()).toEqual({ error: "not_found" });
    }
    expect((await handlePaquete(req("POST", "/panel/paquetes/999999", nuevo()), "999999", dev, deps)).status).toBe(404);
    expect(await filas()).toHaveLength(5);
  });
});

describe("reorder", () => {
  it("stores the new order of one world and leaves the other untouched", async () => {
    const ids = await Promise.all(["mar-abierto", "bautismo-de-buceo", "pecios-y-arrecife"].map(idDe));
    const r = await handlePaquetesOrden(req("POST", "/panel/paquetes/orden", { mundo: "agua", ids }), dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(await claves("agua")).toEqual(["mar-abierto", "bautismo-de-buceo", "pecios-y-arrecife"]);
    expect(await claves("tierra")).toEqual(SEMILLA.tierra);
    expect((await paquetesPublicos(getDb(fresh.db), "agua", "es")).map((p) => p.clave)).toEqual(["mar-abierto", "bautismo-de-buceo", "pecios-y-arrecife"]);
  });

  it("refuses a partial set, another world's id, a repeat or a malformed body, writing nothing", async () => {
    const agua = await Promise.all(SEMILLA.agua.map(idDe));
    const tierra = await idDe("pinturas-rupestres");
    for (const body of [
      { mundo: "agua", ids: agua.slice(0, 2) },
      { mundo: "agua", ids: [agua[0], agua[1], tierra] },
      { mundo: "agua", ids: [agua[0], agua[0], agua[1]] },
      { mundo: "tierra", ids: agua },
      { ids: agua },
    ]) {
      const r = await handlePaquetesOrden(req("POST", "/panel/paquetes/orden", body), dev, deps);
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect(await r.json()).toEqual({ error: "validation", fields: { ids: "invalid" } });
    }
    expect(await claves("agua")).toEqual(SEMILLA.agua);
  });
});

describe("public read (design D-4)", () => {
  it("lists only active packages of the world, in order, localized with the Spanish fallback and only captured details", async () => {
    // beforeEach restores packages alone. Exercise the same public announcement as migration 0008.
    await fresh.db.prepare(`INSERT INTO paquete_temporadas (paquete_id, anio, estado, visible, creado_en, actualizado_en)
      SELECT id, 2027, 'por_confirmar', 1, datetime('now'), datetime('now') FROM paquetes WHERE clave='pinturas-rupestres'`).run();
    await crear(nuevo({ mundo: "tierra", nombre_es: "Cañón prueba", nombre_en: "", duracion_en: "three hours" }));
    const oculto = await crear(nuevo({ mundo: "tierra", nombre_es: "Oculto prueba", activo: false }));
    const en = await leerPaquetes(fresh.db, "tierra", "en");
    expect(en.map((p) => p.clave)).toEqual([...SEMILLA.tierra, "canon-prueba"]);
    expect(en.some((p) => p.clave === oculto.clave)).toBe(false);
    expect(en[1]).toEqual({ clave: "pinturas-rupestres", nombre: "Cave paintings", descripcion: "The murals of the Sierra de San Francisco, a World Heritage Site.", detalles: [],
      mundo: "tierra", temporadas: [expect.objectContaining({ anio: 2027, estado: "por_confirmar", salidas: [] })], proximaSalidaId: null });
    expect(en[3]).toEqual({ clave: "canon-prueba", nombre: "Cañón prueba", descripcion: "Una inmersión al caer la noche.", detalles: ["three hours", "intermedio", "equipo y linterna"],
      mundo: "tierra", temporadas: [], proximaSalidaId: null });
    expect((await leerPaquetes(fresh.db, "agua", "fr")).map((p) => p.nombre)).toEqual(["Baptême de plongée", "Épaves et récif", "Pleine mer"]);
  });

  it("a world with every package hidden or deleted reads as empty (the page hides its Paquetes section)", async () => {
    await fresh.db.prepare("UPDATE paquetes SET activo = 0 WHERE mundo = 'agua'").run();
    expect(await leerPaquetes(fresh.db, "agua", "es")).toEqual([]);
    expect(await leerPaquetes(fresh.db, "tierra", "es")).toHaveLength(3);
  });

  it("fails soft on a real D1 failure: [] and one summary log line", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await leerPaquetes(empty.db, "agua", "es")).toEqual([]);
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0]?.[0])).toMatch(/^datos-publicos: paquetes read failed: /);
    error.mockRestore();
  });
});
