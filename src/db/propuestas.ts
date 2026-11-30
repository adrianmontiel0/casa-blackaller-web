import { desc, eq } from "drizzle-orm";
import { newSlug, PROPUESTA_SLUG_RE } from "@/lib/server/ids";
import type { PropuestaData } from "@/lib/validation/propuesta";
import type { Db } from "./client";
import { propuestas, type Propuesta } from "./schema";

// Data access for propuestas (RD-24; R07, task 8.1). Amounts are integer centavos. Every write
// stamps actualizado_en; creation also stamps creado_en and draws a fresh nanoid(24) slug.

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
});

export async function createPropuesta(db: Db, data: PropuestaData, now: Date): Promise<PropuestaRef> {
  const stamp = now.toISOString();
  return insertWithSlug(db, { ...contentOf(data), creado_en: stamp, actualizado_en: stamp, activa: true });
}

/** Replace the content of a proposal; slug and creado_en stay. False when the id does not exist. */
export async function updatePropuesta(db: Db, id: number, data: PropuestaData, now: Date): Promise<boolean> {
  const rows = await db
    .update(propuestas)
    .set({ ...contentOf(data), actualizado_en: now.toISOString() })
    .where(eq(propuestas.id, id))
    .returning({ id: propuestas.id });
  return rows.length > 0;
}

/** Copy every field (activa included) under a new slug. Null when the id does not exist. */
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
    activa: source.activa,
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

/** The inquiry handler's propuesta_slug check (OQ-22). */
export async function propuestaSlugExists(db: Db, slug: string): Promise<boolean> {
  const rows = await db.select({ id: propuestas.id }).from(propuestas).where(eq(propuestas.slug, slug)).limit(1);
  return rows.length > 0;
}
