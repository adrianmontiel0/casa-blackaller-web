// @not-prod-safe — seeds reviews, translations and the ajustes Airbnb columns of throw-away test-only local D1 databases (fresh and unmigrated).
// Public data of the home and reservar (task adm-4.3; design D-10, D-12, AD-19): the core
// leerDatosPublicos(d1, lang) on a real local D1 — empty → VACIO, the per-review display rule and
// the language of the shown text, the Airbnb values with the locale-formatted rating — and the
// fail-soft path on a never-migrated D1 (VACIO plus one sanitised log line). The context wrapper
// cargarDatosPublicos(lang) is exercised by the :8787 public e2e (tasks 6.3, 6.6, 6.7), not here.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { VACIO, leerDatosPublicos } from "@/lib/server/datos-publicos";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const T = "2026-11-30T12:00:00.000Z";
const URL_MX = "https://www.airbnb.mx/rooms/123456";
let fresh: TestD1;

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
    fresh.db.prepare("DELETE FROM resena_traducciones"),
    fresh.db.prepare("DELETE FROM resenas"),
    fresh.db.prepare(
      "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL, airbnb_calificacion = NULL, airbnb_resenas = NULL, airbnb_url = NULL, sello_superanfitrion = 0, sello_luxe = 0, traslado_lap = NULL, traslado_sjd = NULL, traslado_lto = NULL WHERE id = 1",
    ),
  ]);
});

const resena = (id: number, nombre: string, fecha: string, texto: string, idioma: string, visible: number, orden: number) =>
  fresh.db
    .prepare("INSERT INTO resenas (plataforma, id, nombre, fecha, texto, idioma_original, visible, orden, creado_en, actualizado_en) VALUES ('airbnb', ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, nombre, fecha, texto, idioma, visible, orden, T, T);
const traduccion = (id: number, idioma: string, texto: string | null, estado: string) =>
  fresh.db.prepare("INSERT INTO resena_traducciones (resena_id, idioma, texto, estado, actualizado_en) VALUES (?, ?, ?, ?, ?)").bind(id, idioma, texto, estado, T);

describe("empty database", () => {
  it("is VACIO in every language (no simulated reviews)", async () => {
    expect(VACIO).toEqual({
      resenas: [],
      vrbo: { resenasUrl: null, calificacion: null, calificacionTexto: null, resenas: null, url: null },
      airbnb: { resenasUrl: null, calificacion: null, calificacionTexto: null, resenas: null, url: null, superanfitrion: false, luxe: false },
      traslados: { lap: null, sjd: null, lto: null },
    });
    for (const lang of ["es", "en", "fr", "de"] as const) expect(await leerDatosPublicos(fresh.db, lang), lang).toEqual(VACIO);
  });
});

describe("Airbnb values", () => {
  it("returns the stored hundredths, the rating formatted for the page language, count, URL and switches", async () => {
    await fresh.db
      .prepare("UPDATE ajustes SET airbnb_calificacion = 498, airbnb_resenas = 132, airbnb_url = ?, sello_superanfitrion = 1, sello_luxe = 0 WHERE id = 1")
      .bind(URL_MX)
      .run();
    for (const lang of ["es", "fr", "de"] as const) {
      expect((await leerDatosPublicos(fresh.db, lang)).airbnb, lang).toEqual({
        calificacion: 498,
        calificacionTexto: "4,98",
        resenas: 132,
        url: URL_MX,
        resenasUrl: null,
        superanfitrion: true,
        luxe: false,
      });
    }
    expect((await leerDatosPublicos(fresh.db, "en")).airbnb).toMatchObject({ calificacion: 498, calificacionTexto: "4.98", luxe: false });
  });

  it("never hands a non-Airbnb or non-https stored URL to a public link", async () => {
    for (const malo of ["javascript:alert(1)", "https://example.com/x", "http://www.airbnb.mx/rooms/1"]) {
      await fresh.db.prepare("UPDATE ajustes SET airbnb_url = ?, sello_luxe = 1 WHERE id = 1").bind(malo).run();
      const { airbnb } = await leerDatosPublicos(fresh.db, "es");
      expect(airbnb.url, malo).toBeNull();
      expect(airbnb.luxe).toBe(true);
    }
  });
});

describe("visible reviews and the display rule (design D-10)", () => {
  beforeEach(async () => {
    await fresh.db.batch([
      resena(11, "Emily", "2026-10", "A quiet, beautiful house by the sea.", "en", 1, 2),
      resena(12, "Lucía", "2026-09", "Una casa preciosa.", "es", 1, 1),
      resena(13, "Ana", "2026-08", "Texto original en otra lengua.", "otro", 1, 3),
      resena(14, "Oculta", "2026-07", "No debe salir.", "es", 0, 4),
      traduccion(11, "es", "Una casa tranquila y hermosa junto al mar.", "automatica"),
      traduccion(11, "fr", null, "pendiente"),
      traduccion(11, "de", "Ein ruhiges, schönes Haus am Meer.", "revisada"),
      traduccion(12, "en", "A lovely house.", "desactualizada"),
      traduccion(12, "fr", null, "automatica"),
      traduccion(13, "en", "Original text in another language.", "automatica"),
      traduccion(13, "es", null, "pendiente"),
      traduccion(14, "en", "Must not show.", "automatica"),
    ]);
  });

  const emily = { id: 11, plataforma: "airbnb", url: null, nombre: "E.", fecha: "2026-10" };
  const lucia = { id: 12, plataforma: "airbnb", url: null, nombre: "L.", fecha: "2026-09" };
  const ana = { id: 13, plataforma: "airbnb", url: null, nombre: "A.", fecha: "2026-08" };

  it("es: same-language original, a translation with its source language, a pending one as original", async () => {
    expect((await leerDatosPublicos(fresh.db, "es")).resenas).toEqual([
      { ...lucia, texto: "Una casa preciosa.", idioma: "es", traducidoDe: null },
      { ...emily, texto: "Una casa tranquila y hermosa junto al mar.", idioma: "es", traducidoDe: "en" },
      { ...ana, texto: "Texto original en otra lengua.", idioma: "otro", traducidoDe: null },
    ]);
  });

  it("en: original without note; an outdated translation is still a translation; 'otro' as source", async () => {
    expect((await leerDatosPublicos(fresh.db, "en")).resenas).toEqual([
      { ...lucia, texto: "A lovely house.", idioma: "en", traducidoDe: "es" },
      { ...emily, texto: "A quiet, beautiful house by the sea.", idioma: "en", traducidoDe: null },
      { ...ana, texto: "Original text in another language.", idioma: "en", traducidoDe: "otro" },
    ]);
  });

  it("fr: pending, text-less and missing translations fall back to the original in its own language", async () => {
    expect((await leerDatosPublicos(fresh.db, "fr")).resenas).toEqual([
      { ...lucia, texto: "Una casa preciosa.", idioma: "es", traducidoDe: null },
      { ...emily, texto: "A quiet, beautiful house by the sea.", idioma: "en", traducidoDe: null },
      { ...ana, texto: "Texto original en otra lengua.", idioma: "otro", traducidoDe: null },
    ]);
  });

  it("de: the owner's revised translation is shown with its source language", async () => {
    const { resenas } = await leerDatosPublicos(fresh.db, "de");
    expect(resenas.map((r) => r.id)).toEqual([12, 11, 13]);
    expect(resenas[1]).toEqual({ ...emily, texto: "Ein ruhiges, schönes Haus am Meer.", idioma: "de", traducidoDe: "en" });
  });

  it("never shows a hidden review and keeps the Airbnb values empty when unset", async () => {
    const datos = await leerDatosPublicos(fresh.db, "en");
    expect(datos.resenas.some((r) => r.id === 14)).toBe(false);
    expect(datos.airbnb).toEqual(VACIO.airbnb);
  });
});

describe("fail-soft on a D1 failure", () => {
  it("returns VACIO and logs one sanitised 'datos-publicos:' line, never the error object", async () => {
    const vacia = await getUnmigratedD1();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await leerDatosPublicos(vacia.db, "es")).toEqual(VACIO);
      expect(spy).toHaveBeenCalledTimes(1);
      const args = spy.mock.calls[0]!;
      expect(args).toHaveLength(1);
      expect(typeof args[0]).toBe("string");
      expect(args[0]).toMatch(/^datos-publicos: read failed: .*no such table/);
    } finally {
      spy.mockRestore();
      await vacia.dispose();
    }
  });
});
