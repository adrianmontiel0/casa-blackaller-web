// @not-prod-safe — writes and deletes resenas and resena_traducciones in this file's own freshly migrated test-only local D1.
// Reviews data layer (task adm-1.2, src/db/resenas.ts; design D-1, D-7 "Visible cap (atomic)", D-9
// step (1), D-10) against a REAL local D1 (P-07).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb, type Db } from "@/db/client";
import {
  actualizarResena,
  borrarResena,
  contarVisibles,
  crearResena,
  getTraduccion,
  listarResenas,
  reordenar,
  resenasPublicas,
  setTraduccionManual,
  setVisible,
} from "@/db/resenas";
import type { ResenaInput } from "@/lib/validation/resena";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

let fresh: TestD1;
let db: Db;
beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  db = getDb(fresh.db);
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([fresh.db.prepare("DELETE FROM resena_traducciones"), fresh.db.prepare("DELETE FROM resenas")]);
});

const AHORA = new Date("2026-12-01T10:00:00.000Z");
const LUEGO = new Date("2026-12-01T11:00:00.000Z");
const emily: ResenaInput = { plataforma: "airbnb", url: null, nombre: "Emily", fecha: "2026-10", texto: "A quiet, beautiful house by the sea.", idioma_original: "en", visible: true };

const traducciones = async (id: number) =>
  (
    await fresh.db
      .prepare("SELECT idioma, texto, estado, actualizado_en FROM resena_traducciones WHERE resena_id = ? ORDER BY idioma")
      .bind(id)
      .all<{ idioma: string; texto: string | null; estado: string; actualizado_en: string }>()
  ).results;
const total = async (table: string) => (await fresh.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>())?.n;
async function crearOk(datos: ResenaInput, ahora = AHORA): Promise<number> {
  const r = await crearResena(db, datos, ahora);
  if (r.resultado !== "ok") throw new Error(`crearResena: ${r.resultado}`);
  return r.id;
}
const visibles = async (n: number) => {
  const ids: number[] = [];
  for (let i = 0; i < n; i++) ids.push(await crearOk({ ...emily, nombre: `V${i}` }));
  return ids;
};

describe("crearResena", () => {
  it("stores the review last in order with a pendiente row per target language", async () => {
    const primera = await crearOk({ ...emily, nombre: "Primera", idioma_original: "es" });
    const id = await crearOk(emily);
    const filas = await listarResenas(db);
    expect(filas.map((r) => r.id)).toEqual([primera, id]);
    expect(filas[1]).toMatchObject({ nombre: "E.", fecha: "2026-10", texto: emily.texto, idioma_original: "en", visible: true, creado_en: AHORA.toISOString() });
    expect(filas[1]!.orden).toBeGreaterThan(filas[0]!.orden);
    expect(await traducciones(id)).toEqual(
      ["de", "es", "fr"].map((idioma) => ({ idioma, texto: null, estado: "pendiente", actualizado_en: AHORA.toISOString() })),
    );
    expect(filas[1]!.traducciones.map((t) => t.idioma).sort()).toEqual(["de", "es", "fr"]);
    const otro = await crearOk({ ...emily, idioma_original: "otro" });
    expect((await traducciones(otro)).map((t) => t.idioma)).toEqual(["de", "en", "es", "fr"]);
  });

  it("refuses an 11th visible review atomically, writing nothing; a hidden one is still created", async () => {
    await visibles(10);
    const antes = [await total("resenas"), await total("resena_traducciones")];
    expect(await crearResena(db, emily, AHORA)).toEqual({ resultado: "max_visibles" });
    expect([await total("resenas"), await total("resena_traducciones")]).toEqual(antes);
    expect(await contarVisibles(db)).toBe(10);
    const oculta = await crearOk({ ...emily, visible: false });
    expect((await traducciones(oculta)).length).toBe(3);
  });

  it("two concurrent visible creates at 9 visible: exactly one succeeds", async () => {
    await visibles(9);
    const res = await Promise.all([crearResena(db, { ...emily, nombre: "A" }, AHORA), crearResena(db, { ...emily, nombre: "B" }, AHORA)]);
    expect(res.map((r) => r.resultado).sort()).toEqual(["max_visibles", "ok"]);
    expect(await contarVisibles(db)).toBe(10);
    expect(await total("resena_traducciones")).toBe(30);
  });
});

describe("actualizarResena / setVisible (visible cap inside the statements)", () => {
  it("refuses showing an 11th review, but edits an already visible review at 10", async () => {
    const ids = await visibles(10);
    const oculta = await crearOk({ ...emily, nombre: "Oculta", visible: false });
    expect(await actualizarResena(db, oculta, { ...emily, nombre: "Oculta", visible: true }, LUEGO)).toBe("max_visibles");
    expect(await setVisible(db, oculta, true, LUEGO)).toBe("max_visibles");
    expect((await listarResenas(db)).find((r) => r.id === oculta)).toMatchObject({ visible: false, actualizado_en: AHORA.toISOString() });
    expect(await actualizarResena(db, ids[0]!, { ...emily, nombre: "Editada" }, LUEGO)).toBe("ok");
    expect((await listarResenas(db)).find((r) => r.id === ids[0])).toMatchObject({ nombre: "E.", visible: true, actualizado_en: LUEGO.toISOString() });
    expect(await setVisible(db, ids[1]!, false, LUEGO)).toBe("ok");
    expect(await setVisible(db, oculta, true, LUEGO)).toBe("ok");
    expect(await contarVisibles(db)).toBe(10);
  });

  it("answers not_found for an unknown id", async () => {
    expect(await actualizarResena(db, 999999, emily, LUEGO)).toBe("not_found");
    expect(await setVisible(db, 999999, false, LUEGO)).toBe("not_found");
  });

  it("an original change marks revisada as desactualizada (text kept) and the rest pendiente", async () => {
    const id = await crearOk(emily);
    await fresh.db.batch([
      fresh.db.prepare("UPDATE resena_traducciones SET texto = 'Une maison', estado = 'revisada' WHERE resena_id = ? AND idioma = 'fr'").bind(id),
      fresh.db.prepare("UPDATE resena_traducciones SET texto = 'Ein Haus', estado = 'automatica' WHERE resena_id = ? AND idioma = 'de'").bind(id),
    ]);
    // Same original: states unchanged.
    expect(await actualizarResena(db, id, { ...emily, nombre: "Emily R." }, LUEGO)).toBe("ok");
    expect((await traducciones(id)).map((t) => `${t.idioma}:${t.estado}`)).toEqual(["de:automatica", "es:pendiente", "fr:revisada"]);
    // New original text.
    expect(await actualizarResena(db, id, { ...emily, texto: "A quiet house." }, LUEGO)).toBe("ok");
    expect(await traducciones(id)).toEqual([
      { idioma: "de", texto: "Ein Haus", estado: "pendiente", actualizado_en: LUEGO.toISOString() },
      { idioma: "es", texto: null, estado: "pendiente", actualizado_en: LUEGO.toISOString() },
      { idioma: "fr", texto: "Une maison", estado: "desactualizada", actualizado_en: LUEGO.toISOString() },
    ]);
  });

  it("a language change deletes the row of the new original and adds the old one as pendiente", async () => {
    const id = await crearOk(emily);
    expect(await actualizarResena(db, id, { ...emily, idioma_original: "es", texto: "Una casa tranquila." }, LUEGO)).toBe("ok");
    expect((await traducciones(id)).map((t) => `${t.idioma}:${t.estado}`)).toEqual(["de:pendiente", "en:pendiente", "fr:pendiente"]);
  });
});

describe("borrarResena, reordenar, translations", () => {
  it("deletes a review with all its translations in one write", async () => {
    const a = await crearOk(emily);
    const b = await crearOk({ ...emily, nombre: "Otra" });
    expect(await borrarResena(db, a)).toBe(true);
    expect(await traducciones(a)).toEqual([]);
    expect((await listarResenas(db)).map((r) => r.id)).toEqual([b]);
    expect(await borrarResena(db, a)).toBe(false);
  });

  it("reorders only with the full set of ids", async () => {
    const [a, b, c] = [await crearOk(emily), await crearOk(emily), await crearOk(emily)] as [number, number, number];
    expect(await reordenar(db, [c, a, b], LUEGO)).toBe(true);
    expect((await listarResenas(db)).map((r) => r.id)).toEqual([c, a, b]);
    for (const malo of [[a, b], [a, b, c, 999999], [a, a, b], []]) {
      expect(await reordenar(db, malo, LUEGO), JSON.stringify(malo)).toBe(false);
    }
    expect((await listarResenas(db)).map((r) => r.id)).toEqual([c, a, b]);
  });

  it("a manual translation becomes revisada; unknown rows are refused", async () => {
    const id = await crearOk(emily);
    expect(await setTraduccionManual(db, id, "fr", "Une maison tranquille.", LUEGO)).toBe(true);
    expect(await getTraduccion(db, id, "fr")).toEqual({ idioma: "fr", texto: "Une maison tranquille.", estado: "revisada", actualizado_en: LUEGO.toISOString() });
    expect(await setTraduccionManual(db, id, "en", "x", LUEGO)).toBe(false);
    expect(await setTraduccionManual(db, 999999, "fr", "x", LUEGO)).toBe(false);
    expect(await getTraduccion(db, id, "en")).toBeNull();
  });
});

describe("resenasPublicas (design D-10 display rule)", () => {
  it("returns visible reviews by order with the chosen text, its language and the translated-from note", async () => {
    const enOriginal = await crearOk(emily);
    const esOriginal = await crearOk({ ...emily, nombre: "Lucía", texto: "Una casa preciosa.", idioma_original: "es" });
    const otro = await crearOk({ ...emily, nombre: "Ana", texto: "Uma casa linda.", idioma_original: "otro" });
    await crearOk({ ...emily, nombre: "Oculta", visible: false });
    await fresh.db.batch([
      fresh.db.prepare("UPDATE resena_traducciones SET texto = 'Una casa tranquila.', estado = 'automatica' WHERE resena_id = ? AND idioma = 'es'").bind(enOriginal),
      fresh.db.prepare("UPDATE resena_traducciones SET texto = 'Une maison.', estado = 'desactualizada' WHERE resena_id = ? AND idioma = 'fr'").bind(enOriginal),
      fresh.db.prepare("UPDATE resena_traducciones SET texto = 'Una casa linda.', estado = 'revisada' WHERE resena_id = ? AND idioma = 'es'").bind(otro),
    ]);
    expect(await resenasPublicas(db, "es")).toEqual([
      { id: enOriginal, plataforma: "airbnb", url: null, nombre: "E.", fecha: "2026-10", texto: "Una casa tranquila.", idioma: "es", traducidoDe: "en" },
      { id: esOriginal, plataforma: "airbnb", url: null, nombre: "L.", fecha: "2026-10", texto: "Una casa preciosa.", idioma: "es", traducidoDe: null },
      { id: otro, plataforma: "airbnb", url: null, nombre: "A.", fecha: "2026-10", texto: "Una casa linda.", idioma: "es", traducidoDe: "otro" },
    ]);
    const en = await resenasPublicas(db, "en");
    expect(en.map((r) => [r.texto, r.idioma, r.traducidoDe])).toEqual([
      [emily.texto, "en", null],
      ["Una casa preciosa.", "es", null], // en translation pendiente -> original
      ["Uma casa linda.", "otro", null],
    ]);
    expect((await resenasPublicas(db, "fr"))[0]).toMatchObject({ texto: "Une maison.", idioma: "fr", traducidoDe: "en" });
  });
});
