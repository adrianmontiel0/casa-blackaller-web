import { and, asc, eq, sql, type SQL } from "drizzle-orm";
import { urlPublica } from "@/lib/validation/plataformas";
import { contieneFirma, iniciales, type Plataforma, MAX_VISIBLES, destinosDe, type EstadoTraduccion, type IdiomaResena, type ResenaInput } from "@/lib/validation/resena";
import type { Idioma } from "@/lib/validation/solicitud";
import { cambios, ejecutarLote } from "./bloqueos";
import type { Db } from "./client";
import { resena_traducciones, resenas, type Resena } from "./schema";

// Guest reviews and their translations (design D-1, D-7, D-9 step (1), D-10). Reviews are entered
// by hand; nothing here generates a name, a date or a text (P-02). D1 has no interactive
// transactions, so the 10-visible cap is enforced INSIDE the write statements (design D-7 "Visible
// cap (atomic)"), never as count-then-write; `contarVisibles` is only the panel's counter. Every
// multi-statement write is ONE batch through `ejecutarLote` (src/db/bloqueos.ts).

export type TraduccionFila = { idioma: Idioma; texto: string | null; estado: EstadoTraduccion; actualizado_en: string };
export type ResenaConTraducciones = Resena & { traducciones: TraduccionFila[] };

/** Outcome of a write that can hit the visible cap (design D-7: 404 / 400 `max_visibles`). */
export type ResultadoResena = "ok" | "not_found" | "max_visibles";

const enteroBool = (b: boolean) => (b ? 1 : 0);

/** `(SELECT :l1 AS idioma UNION ALL SELECT :l2 …)` — the target languages as a bound row set. */
const idiomasComoFilas = (idiomas: readonly Idioma[]): SQL =>
  sql`(${sql.join(
    idiomas.map((l, i) => (i === 0 ? sql`SELECT ${l} AS idioma` : sql`SELECT ${l}`)),
    sql` UNION ALL `,
  )})`;

/** Every review by `orden`, with its translation rows (the panel list). */
export async function listarResenas(db: Db): Promise<ResenaConTraducciones[]> {
  const [filas, trad] = await Promise.all([
    db.select().from(resenas).orderBy(asc(resenas.orden), asc(resenas.id)),
    db.select().from(resena_traducciones).orderBy(asc(resena_traducciones.idioma)),
  ]);
  return filas.map((r) => ({
    ...r,
    traducciones: trad
      .filter((t) => t.resena_id === r.id)
      .map((t) => ({ idioma: t.idioma, texto: t.texto, estado: t.estado, actualizado_en: t.actualizado_en })),
  }));
}

/** Number of visible reviews: the panel's "N de 10 visibles" counter only, never the guard. */
export async function contarVisibles(db: Db): Promise<number> {
  const rows = await db.select({ n: sql<number>`count(*)` }).from(resenas).where(eq(resenas.visible, true));
  return Number(rows[0]?.n ?? 0);
}

/**
 * Creates a review and a `pendiente` translation row per target language in ONE batch. The review
 * INSERT is conditional (`… WHERE :visible = 0 OR (SELECT COUNT(*) … visible = 1) < 10`) and the
 * translations follow as one INSERT … SELECT keyed by `last_insert_rowid()` AND `changes() = 1`, so a
 * refused create writes nothing at all (design D-7).
 */
export async function crearResena(db: Db, datos: ResenaInput, ahora: Date): Promise<{ resultado: "ok"; id: number } | { resultado: "max_visibles" }> {
  const stamp = ahora.toISOString();
  const visible = enteroBool(datos.visible);
  const [review] = await ejecutarLote(db, [
    db.run(sql`INSERT INTO resenas (plataforma, url, iniciales, nombre, fecha, texto, idioma_original, visible, orden, creado_en, actualizado_en)
      SELECT ${datos.plataforma}, ${datos.url}, ${iniciales(datos.nombre)}, ${iniciales(datos.nombre)}, ${datos.fecha}, ${datos.texto}, ${datos.idioma_original}, ${visible},
        (SELECT COALESCE(MAX(orden), 0) + 1 FROM resenas), ${stamp}, ${stamp}
      WHERE ${visible} = 0 OR (SELECT COUNT(*) FROM resenas WHERE visible = 1) < ${MAX_VISIBLES}`),
    db.run(sql`INSERT INTO resena_traducciones (resena_id, idioma, texto, estado, actualizado_en)
      SELECT r.id, l.idioma, NULL, 'pendiente', ${stamp}
      FROM resenas r, ${idiomasComoFilas(destinosDe(datos.idioma_original))} l
      WHERE r.id = last_insert_rowid() AND changes() = 1`),
  ]);
  if (cambios(review) !== 1) return { resultado: "max_visibles" };
  return { resultado: "ok", id: Number(review?.meta["last_row_id"]) };
}

/** The guard every statement of an update/show batch carries (design D-7). */
const guardaVisible = (id: number, visible: number) =>
  sql`EXISTS (SELECT 1 FROM resenas WHERE id = ${id} AND (${visible} = 0 OR visible = 1 OR (SELECT COUNT(*) FROM resenas WHERE visible = 1) < ${MAX_VISIBLES}))`;

async function existe(db: Db, id: number): Promise<boolean> {
  if (!Number.isSafeInteger(id) || id < 1) return false;
  return (await db.select({ id: resenas.id }).from(resenas).where(eq(resenas.id, id)).limit(1)).length > 0;
}

/**
 * Saves a review and its translation states in ONE batch (design D-9 step (1)): rows for languages
 * that are no longer targets are deleted; when the original (text or language) changes,
 * `revisada`/`desactualizada` rows become `desactualizada` (text kept) and the others `pendiente`; new
 * targets are added as `pendiente`; the review UPDATE is LAST. Every statement carries the same
 * visible-cap guard, so a refused show changes nothing. 0 rows on the review → `not_found` or
 * `max_visibles` (re-read by id).
 */
export async function actualizarResena(db: Db, id: number, datos: ResenaInput, ahora: Date): Promise<ResultadoResena> {
  const stamp = ahora.toISOString();
  const visible = enteroBool(datos.visible);
  const destinos = destinosDe(datos.idioma_original);
  const guarda = guardaVisible(id, visible);
  const resultados = await ejecutarLote(db, [
    db.run(sql`DELETE FROM resena_traducciones WHERE resena_id = ${id}
      AND idioma NOT IN (${sql.join(destinos.map((l) => sql`${l}`), sql`, `)}) AND ${guarda}`),
    db.run(sql`UPDATE resena_traducciones
      SET estado = CASE WHEN estado IN ('revisada', 'desactualizada') THEN 'desactualizada' ELSE 'pendiente' END,
        actualizado_en = ${stamp}
      WHERE resena_id = ${id} AND ${guarda}
        AND EXISTS (SELECT 1 FROM resenas WHERE id = ${id} AND (texto <> ${datos.texto} OR idioma_original <> ${datos.idioma_original}))`),
    db.run(sql`INSERT INTO resena_traducciones (resena_id, idioma, texto, estado, actualizado_en)
      SELECT ${id}, l.idioma, NULL, 'pendiente', ${stamp} FROM ${idiomasComoFilas(destinos)} l WHERE ${guarda}
      ON CONFLICT (resena_id, idioma) DO NOTHING`),
    db.run(sql`UPDATE resenas SET plataforma = ${datos.plataforma}, url = ${datos.url},
        nombre = CASE WHEN nombre = iniciales THEN ${iniciales(datos.nombre)} ELSE nombre END,
        iniciales = ${iniciales(datos.nombre)}, fecha = ${datos.fecha}, texto = ${datos.texto},
        idioma_original = ${datos.idioma_original}, visible = ${visible}, actualizado_en = ${stamp}
      WHERE id = ${id} AND (${visible} = 0 OR visible = 1 OR (SELECT COUNT(*) FROM resenas WHERE visible = 1) < ${MAX_VISIBLES})`),
  ]);
  if (cambios(resultados.at(-1)) === 1) return "ok";
  return (await existe(db, id)) ? "max_visibles" : "not_found";
}

/** Hides or shows one review ("Ocultar" / "Mostrar"), with the same in-statement cap. */
export async function setVisible(db: Db, id: number, visible: boolean, ahora: Date): Promise<ResultadoResena> {
  const v = enteroBool(visible);
  const [r] = await ejecutarLote(db, [
    db.run(sql`UPDATE resenas SET visible = ${v}, actualizado_en = ${ahora.toISOString()}
      WHERE id = ${id} AND (${v} = 0 OR visible = 1 OR (SELECT COUNT(*) FROM resenas WHERE visible = 1) < ${MAX_VISIBLES})`),
  ]);
  if (cambios(r) === 1) return "ok";
  return (await existe(db, id)) ? "max_visibles" : "not_found";
}

/** Deletes a review and all its translations in ONE batch. False when the id does not exist. */
export async function borrarResena(db: Db, id: number): Promise<boolean> {
  const resultados = await ejecutarLote(db, [
    db.delete(resena_traducciones).where(eq(resena_traducciones.resena_id, id)),
    db.delete(resenas).where(eq(resenas.id, id)),
  ]);
  return cambios(resultados.at(-1)) === 1;
}

/**
 * Stores the order of the FULL set of review ids (design D-7 `panel/resenas/orden`): position i gets
 * `orden = i + 1`. False (nothing written) unless `ids` is exactly the stored set, without repeats;
 * each UPDATE is also guarded by the stored count, so a review created meanwhile voids the batch.
 */
export async function reordenar(db: Db, ids: readonly number[], ahora: Date): Promise<boolean> {
  const actuales = (await db.select({ id: resenas.id }).from(resenas)).map((r) => r.id);
  const pedidos = new Set(ids);
  if (ids.length === 0 || pedidos.size !== ids.length || ids.length !== actuales.length || !actuales.every((id) => pedidos.has(id))) return false;
  const stamp = ahora.toISOString();
  const resultados = await ejecutarLote(
    db,
    ids.map((id, i) =>
      db.run(sql`UPDATE resenas SET orden = ${i + 1}, actualizado_en = ${stamp}
        WHERE id = ${id} AND (SELECT COUNT(*) FROM resenas) = ${ids.length}`),
    ),
  );
  return resultados.every((r) => cambios(r) === 1);
}

/** One translation row, or null. */
export async function getTraduccion(db: Db, resenaId: number, idioma: Idioma): Promise<TraduccionFila | null> {
  const rows = await db
    .select({ idioma: resena_traducciones.idioma, texto: resena_traducciones.texto, estado: resena_traducciones.estado, actualizado_en: resena_traducciones.actualizado_en })
    .from(resena_traducciones)
    .where(and(eq(resena_traducciones.resena_id, resenaId), eq(resena_traducciones.idioma, idioma)))
    .limit(1);
  return rows[0] ?? null;
}

/** The owner's own translation text: state `revisada`, never overwritten automatically (D-9). */
export async function setTraduccionManual(db: Db, resenaId: number, idioma: Idioma, texto: string, ahora: Date): Promise<boolean> {
  const [r] = await ejecutarLote(db, [
    db
      .update(resena_traducciones)
      .set({ texto, estado: "revisada", actualizado_en: ahora.toISOString() })
      .where(and(eq(resena_traducciones.resena_id, resenaId), eq(resena_traducciones.idioma, idioma))),
  ]);
  return cambios(r) === 1;
}

/** A review as the public pages show it (design D-10). */
export type ResenaPublica = {
  id: number;
  nombre: string;
  plataforma: Plataforma;
  url: string | null;
  fecha: string;
  texto: string;
  /** Language of `texto`: the page language for a translation, `idioma_original` for an original. */
  idioma: IdiomaResena;
  /** Set when `texto` is a translation: the original language (`home.reviews.traducidoDe.<x>`). */
  traducidoDe: IdiomaResena | null;
};

/**
 * Display rule (design D-10): page language = original → original, no note; translation missing,
 * `pendiente` or without text → original, no note; otherwise the translation plus the note.
 */
export function elegirTexto(
  r: { id: number; nombre: string; iniciales: string | null; plataforma: Plataforma | null; url: string | null; fecha: string; texto: string; idioma_original: IdiomaResena },
  traduccion: { texto: string | null; estado: EstadoTraduccion } | null,
  lang: Idioma,
): ResenaPublica | null {
  if (r.plataforma !== "airbnb" && r.plataforma !== "vrbo") return null;
  const nombre = iniciales(r.iniciales ?? r.nombre);
  if (!nombre) return null;
  // Withhold a signed legacy review rather than editing the guest's original wording.
  const usaTraduccion = r.idioma_original !== lang && traduccion && traduccion.estado !== "pendiente" && traduccion.texto !== null;
  const texto = usaTraduccion ? traduccion.texto! : r.texto;
  if (contieneFirma(r.nombre, texto)) return null;
  const base = { id: r.id, nombre, plataforma: r.plataforma, url: urlPublica(r.plataforma, r.url), fecha: r.fecha };
  if (!usaTraduccion) {
    return { ...base, texto: r.texto, idioma: r.idioma_original, traducidoDe: null };
  }
  return { ...base, texto, idioma: lang, traducidoDe: r.idioma_original };
}

/** Visible reviews by `orden`, each with the text chosen for `lang`. */
export async function resenasPublicas(db: Db, lang: Idioma): Promise<ResenaPublica[]> {
  const rows = await db
    .select({
      id: resenas.id,
      nombre: resenas.nombre,
      iniciales: resenas.iniciales,
      plataforma: resenas.plataforma,
      url: resenas.url,
      fecha: resenas.fecha,
      texto: resenas.texto,
      idioma_original: resenas.idioma_original,
      tTexto: resena_traducciones.texto,
      tEstado: resena_traducciones.estado,
    })
    .from(resenas)
    .leftJoin(resena_traducciones, and(eq(resena_traducciones.resena_id, resenas.id), eq(resena_traducciones.idioma, lang)))
    .where(eq(resenas.visible, true))
    .orderBy(asc(resenas.orden), asc(resenas.id));
  return rows.map((r) => elegirTexto(r, r.tEstado === null ? null : { texto: r.tTexto, estado: r.tEstado }, lang)).filter((r) => r !== null);
}

