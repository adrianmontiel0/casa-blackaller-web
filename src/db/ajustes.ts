import { and, eq } from "drizzle-orm";
import type { AirbnbInput } from "@/lib/validation/airbnb";
import type { SyncDetalle } from "@/lib/validation/calendario";
import type { DatosLlegada } from "@/lib/validation/llegada";
import type { DatosPago } from "@/lib/validation/pago";
import { cambios, ejecutarLote, type Sentencia } from "./bloqueos";
import type { Db } from "./client";
import { ajustes, bloqueos, type Ajustes } from "./schema";

// The settings singleton (design D-1): row id = 1, seeded by migration 0001 with a random export
// token. Every setter writes ONLY its own column group (import URL; export token; sync_*; Airbnb
// columns; payment columns; "cómo llegar" columns) plus actualizado_en, never a whole-row rewrite, so writers of disjoint groups cannot
// clobber each other (relied on by the test isolation of design D-15).

const UNO = eq(ajustes.id, 1);

/** The singleton row. Throws if it is missing (migration 0001 always seeds it). */
export async function getAjustes(db: Db): Promise<Ajustes> {
  const rows = await db.select().from(ajustes).where(UNO).limit(1);
  const row = rows[0];
  if (!row) throw new Error("ajustes: singleton row missing (migration 0001 not applied?)");
  return row;
}

/** Stores a (validated, non-empty) import URL. The current Airbnb blocks stay until the next sync. */
export async function setUrlImportacion(db: Db, url: string, ahora: Date): Promise<void> {
  await db.update(ajustes).set({ ical_import_url: url, actualizado_en: ahora.toISOString() }).where(UNO);
}

/**
 * Clearing the import URL (design D-7 importar, D-17 item 5): ONE batch nulls the URL and every
 * `sync_*` column and deletes every `origen='airbnb'` block, because with no URL nothing would ever
 * refresh or release them. Manual and proposal blocks and the Airbnb columns are untouched.
 */
export function borrarUrlImportacionStatements(db: Db, ahora: Date): Sentencia[] {
  return [
    db
      .update(ajustes)
      .set({
        ical_import_url: null,
        sync_ultima_en: null,
        sync_ultimo_resultado: null,
        sync_ultimo_detalle: null,
        sync_ultimos_eventos: null,
        actualizado_en: ahora.toISOString(),
      })
      .where(UNO),
    db.delete(bloqueos).where(eq(bloqueos.origen, "airbnb")),
  ];
}

export async function borrarUrlImportacion(db: Db, ahora: Date): Promise<void> {
  await ejecutarLote(db, borrarUrlImportacionStatements(db, ahora));
}

/** Replaces the export token (regeneration: `newExportToken()`, design D-6). */
export async function setTokenExportacion(db: Db, token: string, ahora: Date): Promise<void> {
  await db.update(ajustes).set({ ical_export_token: token, actualizado_en: ahora.toISOString() }).where(UNO);
}

/** What a finished sync records (design D-4). */
export type ResultadoSync = { resultado: "ok"; eventos: number } | { resultado: "error"; detalle: SyncDetalle };

/**
 * The `sync_*` write of a sync, guarded by the URL it read (design D-4 "URL guard"):
 * `UPDATE ajustes SET sync_* … WHERE id = 1 AND ical_import_url = :url_leida`. On success it is the
 * LAST statement of the replacement batch; on failure it is written alone. 0 rows changed means the
 * URL was cleared or replaced meanwhile (a lost race: nothing is recorded).
 */
export function registrarSyncStatement(db: Db, urlLeida: string, resultado: ResultadoSync, ahora: Date): Sentencia {
  const stamp = ahora.toISOString();
  const valores =
    resultado.resultado === "ok"
      ? { sync_ultima_en: stamp, sync_ultimo_resultado: "ok" as const, sync_ultimo_detalle: null, sync_ultimos_eventos: resultado.eventos }
      : { sync_ultima_en: stamp, sync_ultimo_resultado: "error" as const, sync_ultimo_detalle: resultado.detalle };
  return db
    .update(ajustes)
    .set({ ...valores, actualizado_en: stamp })
    .where(and(UNO, eq(ajustes.ical_import_url, urlLeida)));
}

/** Runs the guarded sync-result write alone; true when it was recorded. */
export async function registrarSync(db: Db, urlLeida: string, resultado: ResultadoSync, ahora: Date): Promise<boolean> {
  const [r] = await ejecutarLote(db, [registrarSyncStatement(db, urlLeida, resultado, ahora)]);
  return cambios(r) === 1;
}

/** Public platform metadata. Drizzle skips undefined keys from older Airbnb-only clients. */
export async function setAirbnb(db: Db, datos: AirbnbInput, ahora: Date): Promise<void> {
  await db
    .update(ajustes)
    .set({
      airbnb_calificacion: datos.calificacion,
      airbnb_resenas: datos.resenas,
      airbnb_url: datos.url,
      airbnb_resenas_url: datos.resenasUrl,
      vrbo_calificacion: datos.vrboCalificacion,
      vrbo_resenas: datos.vrboResenas,
      vrbo_url: datos.vrboUrl,
      vrbo_resenas_url: datos.vrboResenasUrl,
      sello_superanfitrion: datos.superanfitrion,
      sello_luxe: datos.luxe,
      actualizado_en: ahora.toISOString(),
    })
    .where(UNO);
}

/** The payment columns (Run 4 item 8, design D-3); empty values are NULL (that part of the proposal's section is hidden). */
export async function setDatosPago(db: Db, datos: DatosPago, ahora: Date): Promise<void> {
  await db
    .update(ajustes)
    .set({
      pago_banco: datos.banco,
      pago_beneficiario: datos.beneficiario,
      pago_clabe: datos.clabe,
      pago_whatsapp: datos.whatsapp,
      actualizado_en: ahora.toISOString(),
    })
    .where(UNO);
}

/**
 * The "cómo llegar" columns (change como-llegar, design D-4, D-5): the three transfer times and the
 * house's private location (Google Maps link + access directions); empty values are NULL.
 */
export async function setDatosLlegada(db: Db, datos: DatosLlegada, ahora: Date): Promise<void> {
  await db
    .update(ajustes)
    .set({
      traslado_lap: datos.lap,
      traslado_sjd: datos.sjd,
      traslado_lto: datos.lto,
      ubicacion_url: datos.mapa,
      ubicacion_indicaciones: datos.indicaciones,
      actualizado_en: ahora.toISOString(),
    })
    .where(UNO);
}
