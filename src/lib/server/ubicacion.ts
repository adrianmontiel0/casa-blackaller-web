import { sql } from "drizzle-orm";
import { filasDe } from "@/db/bloqueos";
import type { Db } from "@/db/client";
import { parseIndicaciones, parseMapa } from "@/lib/validation/llegada";
import { isPropuestaPublic } from "@/lib/validation/propuesta";

// The house's exact location (change como-llegar, design D-5, D-6): the Google Maps link and the
// access directions captured in /panel/ajustes. PRIVATE: this module is its only public reader, and
// it reads the two columns ONLY for a proposal that is confirmada AND still public (active, within
// its vigencia). For any other proposal it answers null without touching D1, so the page never holds
// the values and neither its HTML nor its RSC payload can carry them. The home and every other
// public loader (./datos-publicos.ts) never select these columns.

export type UbicacionPrivada = {
  /** https Google Maps link, re-checked on read (null when missing or not a valid link). */
  mapa: string | null;
  /** Access directions with their line breaks, or null. */
  indicaciones: string | null;
};

type PropuestaVisible = { confirmada: boolean; activa: boolean; vigente_hasta: string | null };

/** Only a confirmada proposal that is still public may show the exact location. */
export function puedeVerUbicacion(p: PropuestaVisible, ahora: Date): boolean {
  return p.confirmada === true && isPropuestaPublic(p, ahora);
}

type Fila = { ubicacion_url: string | null; ubicacion_indicaciones: string | null };

/**
 * The location block of a proposal page, or null (not confirmada / not public / nothing captured).
 * The guard runs BEFORE the read.
 */
export async function ubicacionDePropuesta(db: Db, propuesta: PropuestaVisible, ahora: Date): Promise<UbicacionPrivada | null> {
  if (!puedeVerUbicacion(propuesta, ahora)) return null;
  const fila = filasDe<Fila>(await db.run(sql`SELECT ubicacion_url, ubicacion_indicaciones FROM ajustes WHERE id = 1`))[0];
  if (!fila) return null;
  const mapa = parseMapa(fila.ubicacion_url);
  const indicaciones = parseIndicaciones(fila.ubicacion_indicaciones);
  const valor = { mapa: mapa.ok ? mapa.value : null, indicaciones: indicaciones.ok ? indicaciones.value : null };
  return valor.mapa === null && valor.indicaciones === null ? null : valor;
}
