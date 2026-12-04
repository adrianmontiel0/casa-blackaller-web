import { desc, eq, sql } from "drizzle-orm";
import { newSlug, PROPUESTA_SLUG_RE } from "@/lib/server/ids";
import type { PropuestaData } from "@/lib/validation/propuesta";
import { cambios, ejecutarLote, liberarStatements, type Sentencia } from "./bloqueos";
import type { Db } from "./client";
import { propuestas, type Propuesta } from "./schema";

// Data access for propuestas (RD-24; R07, task 8.1). Amounts are integer centavos. Every write
// stamps actualizado_en; creation also stamps creado_en and draws a fresh nanoid(24) slug.
// A confirmed proposal (task adm-1.3, design D-1) is BOTH flagged and materialised as one `bloqueos`
// row (origen 'propuesta', propuesta_id), maintained in the same batch by every write that changes
// `confirmada` or `fechas`; freeing its nights carries the D-17 release statements (src/db/bloqueos.ts).

export type PropuestaRef = { id: number; slug: string };
export type PropuestaListRow = Pick<Propuesta, "id" | "slug" | "grupo" | "idioma" | "vigente_hasta" | "activa" | "creado_en" | "actualizado_en">;

/**
 * True for a UNIQUE violation on propuestas.slug. Drizzle wraps the D1 error ("Failed query: …")
 * and keeps the driver's "UNIQUE constraint failed: propuestas.slug" in `cause`, so the whole cause
 * chain is inspected.
 */
export function isUniqueSlugViolation(err: unknown): boolean {
  for (let e: unknown = err, depth = 0; e instanceof Error && depth < 5; e = (e as { cause?: unknown }).cause, depth++) {
    if (/UNIQUE constraint failed: propuestas\.slug/i.test(e.message)) return true;
  }
  return false;
}

/** INSERT with a new slug; retries on the (astronomically unlikely) slug collision. */
async function insertWithSlug(db: Db, values: Omit<typeof propuestas.$inferInsert, "slug">): Promise<PropuestaRef> {
  for (let attempt = 0; ; attempt++) {
    const slug = newSlug();
    try {
      const [row] = await db.insert(propuestas).values({ ...values, slug }).returning({ id: propuestas.id, slug: propuestas.slug });
      if (!row) throw new Error("propuestas: insert returned no row");
      return row;
    } catch (err) {
      if (attempt < 2 && isUniqueSlugViolation(err)) continue;
      throw err;
    }
  }
}

const contentOf = (d: PropuestaData) => ({
  idioma: d.idioma,
  grupo: d.grupo,
  fechas: d.fechas,
  personas: d.personas,
  noches: d.noches,
  itinerario: d.itinerario,
  conceptos: d.conceptos,
  total: d.total,
  incluye: d.incluye,
  no_incluye: d.no_incluye,
  vigente_hasta: d.vigente_hasta,
  anticipo_pct: d.anticipo_pct,
  saldo_fecha: d.saldo_fecha,
});

export async function createPropuesta(db: Db, data: PropuestaData, now: Date): Promise<PropuestaRef> {
  const stamp = now.toISOString();
  return insertWithSlug(db, { ...contentOf(data), creado_en: stamp, actualizado_en: stamp, activa: true });
}

/**
 * Replace the content of a proposal; slug and creado_en stay. False when the id does not exist.
 * In the same batch, a confirmed proposal's block follows the new dates (the release of the nights
 * the change frees comes first, design D-17); for an unconfirmed proposal both are no-ops.
 */
export async function updatePropuesta(db: Db, id: number, data: PropuestaData, now: Date): Promise<boolean> {
  const stamp = now.toISOString();
  const { llegada, salida } = data.fechas;
  const [actualizada] = await ejecutarLote(db, [
    db.update(propuestas).set({ ...contentOf(data), actualizado_en: stamp }).where(eq(propuestas.id, id)),
    ...liberarStatements(db, { propuestaId: id }, now, { llegada, salida }),
    db.run(sql`UPDATE bloqueos SET llegada = ${llegada}, salida = ${salida}, actualizado_en = ${stamp} WHERE propuesta_id = ${id}`),
  ]);
  return cambios(actualizada) > 0;
}

/**
 * Copy every content field (activa included) under a new slug. Null when the id does not exist. The
 * copy is never confirmed and has no block: a copied confirmation would double-book (design D-1).
 */
export async function duplicatePropuesta(db: Db, id: number, now: Date): Promise<PropuestaRef | null> {
  const source = await getPropuestaById(db, id);
  if (!source) return null;
  const stamp = now.toISOString();
  return insertWithSlug(db, {
    idioma: source.idioma,
    grupo: source.grupo,
    fechas: source.fechas,
    personas: source.personas,
    noches: source.noches,
    itinerario: source.itinerario,
    conceptos: source.conceptos,
    total: source.total,
    incluye: source.incluye,
    no_incluye: source.no_incluye,
    vigente_hasta: source.vigente_hasta,
    anticipo_pct: source.anticipo_pct,
    saldo_fecha: source.saldo_fecha,
    activa: source.activa,
    confirmada: false,
    creado_en: stamp,
    actualizado_en: stamp,
  });
}

export async function setActiva(db: Db, id: number, activa: boolean, now: Date): Promise<boolean> {
  const rows = await db
    .update(propuestas)
    .set({ activa, actualizado_en: now.toISOString() })
    .where(eq(propuestas.id, id))
    .returning({ id: propuestas.id });
  return rows.length > 0;
}

/**
 * Confirm or unconfirm a proposal (design D-1), IDEMPOTENT: repeating either value answers "ok" with
 * no further change. The id is read first: unknown → "not_found"; NULL `fechas` → "sin_fechas" with
 * nothing written. Confirm is ONE batch: the flag (`… WHERE id AND fechas IS NOT NULL`) and an upsert
 * of the block (`INSERT … SELECT … ON CONFLICT(propuesta_id) DO UPDATE`), so a double click re-asserts
 * the same row. Unconfirm is the flag, the D-17 release of the block's range, then the block DELETE.
 *
 * Sets `confirmada` and keeps the proposal's one `bloqueos` row in step, in ONE batch. `extra`
 * statements (confirm only) run at the end of the same batch: the Stripe webhook passes its
 * `pagos_stripe` insert, so a payment row exists iff its confirmation was written (design D-9).
 */
export async function setConfirmada(
  db: Db,
  id: number,
  confirmada: boolean,
  now: Date,
  extra: readonly Sentencia[] = [],
): Promise<"ok" | "not_found" | "sin_fechas"> {
  if (!Number.isSafeInteger(id) || id < 1) return "not_found";
  const rows = await db.select({ fechas: propuestas.fechas }).from(propuestas).where(eq(propuestas.id, id)).limit(1);
  const row = rows[0];
  if (!row) return "not_found";
  if (row.fechas === null) return "sin_fechas";
  const stamp = now.toISOString();
  if (confirmada) {
    await ejecutarLote(db, [
      db.run(sql`UPDATE propuestas SET confirmada = 1, actualizado_en = ${stamp} WHERE id = ${id} AND fechas IS NOT NULL`),
      db.run(sql`INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en)
        SELECT 'propuesta', json_extract(fechas, '$.llegada'), json_extract(fechas, '$.salida'), id, ${stamp}, ${stamp}
        FROM propuestas WHERE id = ${id} AND fechas IS NOT NULL
        ON CONFLICT(propuesta_id) DO UPDATE SET llegada = excluded.llegada, salida = excluded.salida, actualizado_en = excluded.actualizado_en`),
      ...extra,
    ]);
  } else {
    await ejecutarLote(db, [
      db.run(sql`UPDATE propuestas SET confirmada = 0, actualizado_en = ${stamp} WHERE id = ${id}`),
      ...liberarStatements(db, { propuestaId: id }, now),
      db.run(sql`DELETE FROM bloqueos WHERE propuesta_id = ${id}`),
    ]);
  }
  return "ok";
}

export async function getPropuestaById(db: Db, id: number): Promise<Propuesta | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const rows = await db.select().from(propuestas).where(eq(propuestas.id, id)).limit(1);
  return rows[0] ?? null;
}

/** The public page's lookup. A malformed slug returns null without querying. */
export async function getPropuestaBySlug(db: Db, slug: string): Promise<Propuesta | null> {
  if (!PROPUESTA_SLUG_RE.test(slug)) return null;
  const rows = await db.select().from(propuestas).where(eq(propuestas.slug, slug)).limit(1);
  return rows[0] ?? null;
}

/** The panel list, most recently updated first. */
export async function listPropuestas(db: Db): Promise<PropuestaListRow[]> {
  return db
    .select({
      id: propuestas.id,
      slug: propuestas.slug,
      grupo: propuestas.grupo,
      idioma: propuestas.idioma,
      vigente_hasta: propuestas.vigente_hasta,
      activa: propuestas.activa,
      creado_en: propuestas.creado_en,
      actualizado_en: propuestas.actualizado_en,
    })
    .from(propuestas)
    .orderBy(desc(propuestas.actualizado_en), desc(propuestas.id));
}

/**
 * The id behind a slug (one indexed select on the UNIQUE slug), or null (design D-8): the inquiry
 * handler's step 9 and the availability endpoint pass it as `excluirPropuestaId`.
 */
export async function propuestaIdPorSlug(db: Db, slug: string): Promise<number | null> {
  const rows = await db.select({ id: propuestas.id }).from(propuestas).where(eq(propuestas.slug, slug)).limit(1);
  return rows[0]?.id ?? null;
}

/** The inquiry handler's propuesta_slug check (OQ-22); a thin wrapper kept for its callers. */
export async function propuestaSlugExists(db: Db, slug: string): Promise<boolean> {
  return (await propuestaIdPorSlug(db, slug)) !== null;
}
