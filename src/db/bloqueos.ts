import { and, asc, eq, gt, inArray, lt, sql, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { BloqueoInput, EventoAirbnb, Rango } from "@/lib/validation/bloqueo";
import type { Db } from "./client";
import { bloqueos, liberaciones, type Bloqueo, type LiberacionRow } from "./schema";

// The single occupancy model (design D-1, D-2): manual blocks, imported Airbnb events and confirmed
// proposals, each covering the nights [llegada, salida) compared as ISO text. Every reader of occupied
// nights (panel grid, .ics export, public form check, availability endpoint) goes through here.
// D1 has no interactive transactions: multi-statement writes are ONE db.batch (statements run in
// order inside one transaction), so release statements read the block before the statement that
// moves or deletes it (design D-17), and the sync replacement is guarded by the URL it read (D-4).

/** One statement of a batch: a drizzle query builder or a `db.run(sql\`…\`)`. */
export type Sentencia = BatchItem<"sqlite">;

type ConSql = { toSQL(): { sql: string; params: unknown[] } };
type ConQuery = { getQuery(): { sql: string; params: unknown[] } };

/**
 * Runs the statements as ONE D1 batch (one transaction, statements in order) and returns the raw D1
 * results (`results` rows as objects, `meta.changes`, `meta.last_row_id`); nothing for an empty list.
 * ALWAYS batch these modules' statements through here, never `db.batch`: drizzle-orm 0.45's D1
 * `batch` binds parameters through `preparedQuery.stmt`, which a `db.run(sql…)` item does not have
 * (TypeError "reading 'bind'"), so each item is rendered (`toSQL()` / `getQuery()`) and prepared on
 * the D1 binding the Drizzle client wraps.
 */
export async function ejecutarLote(db: Db, sentencias: readonly Sentencia[]): Promise<D1Result[]> {
  if (sentencias.length === 0) return [];
  const cliente = (db as unknown as { $client?: D1Database }).$client;
  if (!cliente) throw new Error("bloqueos: the Drizzle client carries no D1 binding");
  const preparadas = sentencias.map((s) => {
    const q = "toSQL" in s ? (s as unknown as ConSql).toSQL() : (s as unknown as ConQuery).getQuery();
    return cliente.prepare(q.sql).bind(...q.params);
  });
  return cliente.batch(preparadas);
}

/** Rows changed by one batch statement (D1 `meta.changes`). */
export const cambios = (resultado: D1Result | undefined): number => Number(resultado?.meta["changes"] ?? 0);

/** Rows returned by one batch statement (a SELECT or a RETURNING). */
export const filasDe = <T = Record<string, unknown>>(resultado: D1Result | undefined): T[] => (resultado?.results ?? []) as T[];

/** Exclusions of the overlap check, each by id (design D-7). */
export type Exclusiones = { excluirPropuestaId?: number; excluirBloqueoId?: number };

/**
 * The overlap predicate of design D-7 over `bloqueos` for the range [llegada, salida):
 * - `excluirBloqueoId` → `id <> :id`;
 * - `excluirPropuestaId` → `(propuesta_id IS NULL OR propuesta_id <> :id)` — NULL-safe, never a bare
 *   inequality, which would drop every manual and Airbnb block;
 * - with any exclusion, the echo exclusion: an `airbnb`/`no_disponible` row does not count when the
 *   part of it inside the queried range lies inside the excluded block's STORED range.
 */
function predicadoEmpalme(llegada: string, salida: string, ex: Exclusiones): SQL {
  const partes: SQL[] = [sql`bloqueos.llegada < ${salida} AND bloqueos.salida > ${llegada}`];
  const excluido: SQL[] = [];
  if (ex.excluirBloqueoId !== undefined) {
    partes.push(sql`bloqueos.id <> ${ex.excluirBloqueoId}`);
    excluido.push(sql`s.id = ${ex.excluirBloqueoId}`);
  }
  if (ex.excluirPropuestaId !== undefined) {
    partes.push(sql`(bloqueos.propuesta_id IS NULL OR bloqueos.propuesta_id <> ${ex.excluirPropuestaId})`);
    excluido.push(sql`s.propuesta_id = ${ex.excluirPropuestaId}`);
  }
  if (excluido.length > 0) {
    partes.push(sql`NOT (bloqueos.origen = 'airbnb' AND bloqueos.tipo_airbnb = 'no_disponible' AND EXISTS (
      SELECT 1 FROM bloqueos s WHERE (${sql.join(excluido, sql` OR `)})
        AND s.llegada <= max(bloqueos.llegada, ${llegada}) AND s.salida >= min(bloqueos.salida, ${salida})))`);
  }
  return sql.join(partes, sql` AND `);
}

/**
 * The overlap query builder (design D-7). `hayEmpalme` awaits it on its own; the edit and create
 * writes place it FIRST in their db.batch so it reads the state before the write.
 */
export function empalmeQuery(db: Db, llegada: string, salida: string, exclusiones: Exclusiones = {}) {
  return db.select({ id: bloqueos.id }).from(bloqueos).where(predicadoEmpalme(llegada, salida, exclusiones)).limit(1);
}

/** True when any counted block shares a night with [llegada, salida). */
export async function hayEmpalme(db: Db, llegada: string, salida: string, exclusiones: Exclusiones = {}): Promise<boolean> {
  return (await empalmeQuery(db, llegada, salida, exclusiones)).length > 0;
}

/** Which block a release is for: a manual block by id, or a confirmed proposal's block. */
export type ObjetivoLiberacion = { bloqueoId: number } | { propuestaId: number };

/**
 * Statements that release the nights a write frees (design D-17 item 2), to be placed in the same
 * db.batch BEFORE the statement that deletes or moves the block. With `s` the stored block:
 * - no `nuevo` (delete / unconfirm): the freed part is the whole stored range;
 * - `nuevo` (range change): the left part [s.llegada, min(s.salida, nueva_llegada)) when
 *   s.llegada < nueva_llegada, and the right part [max(s.llegada, nueva_salida), s.salida) when
 *   s.salida > nueva_salida. An extension or a note-only edit frees nothing (every statement no-op).
 * Per freed part p: (i) record it in `liberaciones`; (ii)/(iii) keep the left / right remainder of
 * every `airbnb`/`no_disponible` row overlapping p (uid, tipo_airbnb and timestamps kept); (iv)
 * delete those overlapping rows. Airbnb `reserva` rows are never touched.
 */
export function liberarStatements(db: Db, objetivo: ObjetivoLiberacion, ahora: Date, nuevo?: Rango): Sentencia[] {
  const stamp = ahora.toISOString();
  const esS = "bloqueoId" in objetivo ? sql`s.id = ${objetivo.bloqueoId}` : sql`s.propuesta_id = ${objetivo.propuestaId}`;
  const partes: { ll: SQL; sa: SQL; presente: SQL }[] = nuevo
    ? [
        { ll: sql`s.llegada`, sa: sql`min(s.salida, ${nuevo.llegada})`, presente: sql`s.llegada < ${nuevo.llegada}` },
        { ll: sql`max(s.llegada, ${nuevo.salida})`, sa: sql`s.salida`, presente: sql`s.salida > ${nuevo.salida}` },
      ]
    : [{ ll: sql`s.llegada`, sa: sql`s.salida`, presente: sql`1 = 1` }];
  const out: Sentencia[] = [];
  for (const p of partes) {
    out.push(
      db.run(sql`INSERT INTO liberaciones (llegada, salida, creado_en)
        SELECT ${p.ll}, ${p.sa}, ${stamp} FROM bloqueos s WHERE ${esS} AND ${p.presente}`),
      db.run(sql`INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en)
        SELECT 'airbnb', b.llegada, ${p.ll}, b.uid, b.tipo_airbnb, b.creado_en, b.actualizado_en
        FROM bloqueos b, bloqueos s
        WHERE ${esS} AND ${p.presente} AND b.origen = 'airbnb' AND b.tipo_airbnb = 'no_disponible'
          AND b.llegada < ${p.sa} AND b.salida > ${p.ll} AND b.llegada < ${p.ll}`),
      db.run(sql`INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en)
        SELECT 'airbnb', ${p.sa}, b.salida, b.uid, b.tipo_airbnb, b.creado_en, b.actualizado_en
        FROM bloqueos b, bloqueos s
        WHERE ${esS} AND ${p.presente} AND b.origen = 'airbnb' AND b.tipo_airbnb = 'no_disponible'
          AND b.llegada < ${p.sa} AND b.salida > ${p.ll} AND b.salida > ${p.sa}`),
      db.run(sql`DELETE FROM bloqueos WHERE origen = 'airbnb' AND tipo_airbnb = 'no_disponible' AND EXISTS (
        SELECT 1 FROM bloqueos s WHERE ${esS} AND ${p.presente}
          AND bloqueos.llegada < ${p.sa} AND bloqueos.salida > ${p.ll})`),
    );
  }
  return out;
}

/** Creates a manual block; `empalme` is computed on the state BEFORE the insert (no exclusion). */
export async function crearBloqueo(db: Db, datos: BloqueoInput, ahora: Date): Promise<{ id: number; empalme: boolean }> {
  const stamp = ahora.toISOString();
  const [solape, insertado] = await db.batch([
    empalmeQuery(db, datos.llegada, datos.salida),
    db
      .insert(bloqueos)
      .values({ origen: "manual", llegada: datos.llegada, salida: datos.salida, nota: datos.nota, creado_en: stamp, actualizado_en: stamp })
      .returning({ id: bloqueos.id }),
  ]);
  const id = insertado[0]?.id;
  if (id === undefined) throw new Error("bloqueos: insert returned no row");
  return { id, empalme: solape.length > 0 };
}

async function origenDe(db: Db, id: number): Promise<Bloqueo["origen"] | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const rows = await db.select({ origen: bloqueos.origen }).from(bloqueos).where(eq(bloqueos.id, id)).limit(1);
  return rows[0]?.origen ?? null;
}

export type ResultadoEdicion = { resultado: "ok"; empalme: boolean } | { resultado: "not_found" } | { resultado: "read_only" };

/**
 * Edits a manual block (range and note) in ONE db.batch: the overlap query for the NEW range with
 * `excluirBloqueoId` first (it reads the previous range, the one Airbnb echoed), then the release of
 * the nights the edit frees, then the UPDATE. Airbnb and proposal blocks are `read_only`.
 */
export async function actualizarBloqueoManual(db: Db, id: number, datos: BloqueoInput, ahora: Date): Promise<ResultadoEdicion> {
  const origen = await origenDe(db, id);
  if (origen === null) return { resultado: "not_found" };
  if (origen !== "manual") return { resultado: "read_only" };
  const nuevo = { llegada: datos.llegada, salida: datos.salida };
  const resultados = await ejecutarLote(db, [
    empalmeQuery(db, datos.llegada, datos.salida, { excluirBloqueoId: id }),
    ...liberarStatements(db, { bloqueoId: id }, ahora, nuevo),
    db.run(sql`UPDATE bloqueos SET llegada = ${datos.llegada}, salida = ${datos.salida}, nota = ${datos.nota},
      actualizado_en = ${ahora.toISOString()} WHERE id = ${id} AND origen = 'manual'`),
  ]);
  if (cambios(resultados.at(-1)) === 0) return { resultado: "not_found" };
  return { resultado: "ok", empalme: filasDe(resultados[0]).length > 0 };
}

/** Deletes a manual block, releasing its whole range in the same db.batch. Refuses other origins. */
export async function borrarBloqueoManual(db: Db, id: number, ahora: Date): Promise<"ok" | "not_found" | "read_only"> {
  const origen = await origenDe(db, id);
  if (origen === null) return "not_found";
  if (origen !== "manual") return "read_only";
  const resultados = await ejecutarLote(db, [
    ...liberarStatements(db, { bloqueoId: id }, ahora),
    db.run(sql`DELETE FROM bloqueos WHERE id = ${id} AND origen = 'manual'`),
  ]);
  return cambios(resultados.at(-1)) === 0 ? "not_found" : "ok";
}

const solapa = (desde: string, hasta: string) => and(lt(bloqueos.llegada, hasta), gt(bloqueos.salida, desde));

/** Every block of any origin overlapping [desde, hasta), by llegada (the panel grid's read). */
export async function bloqueosEntre(db: Db, desde: string, hasta: string): Promise<Bloqueo[]> {
  return db.select().from(bloqueos).where(solapa(desde, hasta)).orderBy(asc(bloqueos.llegada), asc(bloqueos.id));
}

/** Only the manual blocks overlapping [desde, hasta) (the panel list of the displayed months, D-13). */
export async function listarManuales(db: Db, desde: string, hasta: string): Promise<Bloqueo[]> {
  return db
    .select()
    .from(bloqueos)
    .where(and(eq(bloqueos.origen, "manual"), solapa(desde, hasta)))
    .orderBy(asc(bloqueos.llegada), asc(bloqueos.id));
}

/** Every stored liberation (read by the sync, design D-4 / D-17). */
export async function listarLiberaciones(db: Db): Promise<LiberacionRow[]> {
  return db.select().from(liberaciones).orderBy(asc(liberaciones.llegada), asc(liberaciones.id));
}

/** The blocks the `.ics` export publishes: manual and proposal, never Airbnb (no echo, R09). */
export async function exportables(db: Db): Promise<Bloqueo[]> {
  return db
    .select()
    .from(bloqueos)
    .where(inArray(bloqueos.origen, ["manual", "propuesta"]))
    .orderBy(asc(bloqueos.llegada), asc(bloqueos.id));
}

/**
 * The success batch of a sync, minus its final `ajustes` UPDATE (design D-4): delete every Airbnb
 * block, insert one per event (with `tipo_airbnb`), purge liberations with `salida <= hoy`, and delete
 * the liberations that end now. EVERY statement carries the URL guard
 * `EXISTS (SELECT 1 FROM ajustes WHERE id = 1 AND ical_import_url = :url_leida)`, so a sync overtaken
 * by a clear or a replacement of the URL writes nothing. Each INSERT binds 7 parameters.
 */
export function reemplazarAirbnbStatements(
  db: Db,
  eventos: readonly EventoAirbnb[],
  hoy: string,
  urlLeida: string,
  liberacionesTerminadas: readonly number[],
  ahora: Date,
): Sentencia[] {
  const stamp = ahora.toISOString();
  const guarda = sql`EXISTS (SELECT 1 FROM ajustes WHERE id = 1 AND ical_import_url = ${urlLeida})`;
  return [
    db.run(sql`DELETE FROM bloqueos WHERE origen = 'airbnb' AND ${guarda}`),
    ...eventos.map((ev) =>
      db.run(sql`INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en)
        SELECT 'airbnb', ${ev.llegada}, ${ev.salida}, ${ev.uid}, ${ev.tipo}, ${stamp}, ${stamp} WHERE ${guarda}`),
    ),
    db.run(sql`DELETE FROM liberaciones WHERE salida <= ${hoy} AND ${guarda}`),
    ...liberacionesTerminadas.map((id) => db.run(sql`DELETE FROM liberaciones WHERE id = ${id} AND ${guarda}`)),
  ];
}
