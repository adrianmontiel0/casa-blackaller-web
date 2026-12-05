import { getCloudflareContext } from "@opennextjs/cloudflare";
import { sql } from "drizzle-orm";
import { ejecutarLote, filasDe } from "@/db/bloqueos";
import { getDb } from "@/db/client";
import { paquetesPublicos, type PaquetePublico } from "@/db/paquetes";
import { elegirTexto, type ResenaPublica } from "@/db/resenas";
import { formatCalificacion, type Locale } from "@/i18n/config";
import { parseUrlAnuncio } from "@/lib/validation/airbnb";
import { parseTraslado, type Traslados } from "@/lib/validation/llegada";
import type { Mundo } from "@/lib/validation/paquete";
import type { EstadoTraduccion, IdiomaResena } from "@/lib/validation/resena";
import { safeErrorSummary } from "./log";

// Public data of the home and /reservar (task adm-4.3; design D-10, D-12, AD-19): the visible
// reviews with the text chosen for the page language, and the Airbnb rating, count, listing URL and
// badge switches. Same fail-soft shape as the gracias page (gracias/page.tsx:28-44), split in two:
//   leerDatosPublicos(d1, lang) — the core: ONE batch of two reads, any throw → VACIO plus one log
//     line carrying only safeErrorSummary (never the error object, RD-53);
//   cargarDatosPublicos(lang)  — the page entry: no OpenNext context, a throw or no DB → VACIO.
// Change como-llegar (design D-4, D-6): also the three airport transfer times of "cómo llegar". The
// house's exact location (ubicacion_* columns) is NEVER selected here: it is private to confirmed
// proposals (./ubicacion.ts), so no public page can carry it, not even in its RSC payload.
// Nothing is invented (P-02): a value that is not stored is null / off, and the pages then render
// today's [placeholder] text exactly as before.

export type { PaquetePublico, ResenaPublica };

export type AirbnbPublico = {
  /** Stored hundredths (498), or null. */
  calificacion: number | null;
  /** The rating formatted for the page language (`4,98` es/fr/de, `4.98` en), or null. */
  calificacionTexto: string | null;
  /** Review count, or null. */
  resenas: number | null;
  /** The listing URL (https, Airbnb host), or null: links then stay `#airbnb`. */
  url: string | null;
  superanfitrion: boolean;
  luxe: boolean;
};

export type DatosPublicos = { resenas: ResenaPublica[]; airbnb: AirbnbPublico; traslados: Traslados };

/** No reviews, every Airbnb value null, both switches off: renders exactly today's placeholders. */
export const VACIO: DatosPublicos = Object.freeze({
  resenas: Object.freeze([]) as unknown as ResenaPublica[],
  airbnb: Object.freeze({ calificacion: null, calificacionTexto: null, resenas: null, url: null, superanfitrion: false, luxe: false }),
  traslados: Object.freeze({ lap: null, sjd: null, lto: null }),
}) as DatosPublicos;

type FilaAjustes = {
  airbnb_calificacion: number | null;
  airbnb_resenas: number | null;
  airbnb_url: string | null;
  sello_superanfitrion: number;
  sello_luxe: number;
  traslado_lap: string | null;
  traslado_sjd: string | null;
  traslado_lto: string | null;
};
type FilaResena = {
  id: number;
  nombre: string;
  fecha: string;
  texto: string;
  idioma_original: IdiomaResena;
  t_texto: string | null;
  t_estado: EstadoTraduccion | null;
};

function airbnbDe(fila: FilaAjustes | undefined, lang: Locale): AirbnbPublico {
  if (!fila) return VACIO.airbnb;
  const url = parseUrlAnuncio(fila.airbnb_url);
  return {
    calificacion: fila.airbnb_calificacion,
    calificacionTexto: fila.airbnb_calificacion === null ? null : formatCalificacion(lang, fila.airbnb_calificacion),
    resenas: fila.airbnb_resenas,
    // Re-checked on read: only an https Airbnb URL ever becomes a public href, even if a row was
    // written outside the panel's validation.
    url: url.ok ? url.value : null,
    superanfitrion: fila.sello_superanfitrion === 1,
    luxe: fila.sello_luxe === 1,
  };
}

/** Transfer times re-checked on read (a row written outside the panel never shows an invalid value). */
function trasladosDe(fila: FilaAjustes | undefined): Traslados {
  if (!fila) return VACIO.traslados;
  const leer = (v: string | null) => {
    const r = parseTraslado(v);
    return r.ok ? r.value : null;
  };
  return { lap: leer(fila.traslado_lap), sjd: leer(fila.traslado_sjd), lto: leer(fila.traslado_lto) };
}

/** The core: the `ajustes` row and the visible reviews (by `orden`) in one D1 batch. */
export async function leerDatosPublicos(d1: D1Database, lang: Locale): Promise<DatosPublicos> {
  try {
    const db = getDb(d1);
    const [ajustes, resenas] = await ejecutarLote(db, [
      db.run(sql`SELECT airbnb_calificacion, airbnb_resenas, airbnb_url, sello_superanfitrion, sello_luxe, traslado_lap, traslado_sjd, traslado_lto FROM ajustes WHERE id = 1`),
      db.run(sql`SELECT r.id, r.nombre, r.fecha, r.texto, r.idioma_original, t.texto AS t_texto, t.estado AS t_estado
        FROM resenas r
        LEFT JOIN resena_traducciones t ON t.resena_id = r.id AND t.idioma = ${lang}
        WHERE r.visible = 1
        ORDER BY r.orden, r.id`),
    ]);
    return {
      resenas: filasDe<FilaResena>(resenas).map((r) => elegirTexto(r, r.t_estado === null ? null : { texto: r.t_texto, estado: r.t_estado }, lang)),
      airbnb: airbnbDe(filasDe<FilaAjustes>(ajustes)[0], lang),
      traslados: trasladosDe(filasDe<FilaAjustes>(ajustes)[0]),
    };
  } catch (err) {
    // A D1 failure must not break a public page: show the placeholders and log only the summary.
    console.error(`datos-publicos: read failed: ${safeErrorSummary(err)}`);
    return VACIO;
  }
}

/** The page entry (home, reservar): resolves the binding like gracias, then reads. */
export async function cargarDatosPublicos(lang: Locale): Promise<DatosPublicos> {
  let d1: D1Database;
  try {
    const { env } = await getCloudflareContext({ async: true });
    if (!env.DB) return VACIO;
    d1 = env.DB;
  } catch {
    return VACIO;
  }
  return leerDatosPublicos(d1, lang);
}

/**
 * The active packages of one experience world, by `orden`, in the page language with the Spanish
 * fallback (change paquetes-panel, design D-4). Fail-soft like the loaders above: no OpenNext
 * context, no DB binding or a D1 failure → [] (one log line, summary only), and the page then hides
 * its Paquetes section rather than show packages the owner may have deleted.
 */
export async function leerPaquetes(d1: D1Database, mundo: Mundo, lang: Locale): Promise<PaquetePublico[]> {
  try {
    return await paquetesPublicos(getDb(d1), mundo, lang);
  } catch (err) {
    console.error(`datos-publicos: paquetes read failed: ${safeErrorSummary(err)}`);
    return [];
  }
}

export async function cargarPaquetes(mundo: Mundo, lang: Locale): Promise<PaquetePublico[]> {
  let d1: D1Database;
  try {
    const { env } = await getCloudflareContext({ async: true });
    if (!env.DB) return [];
    d1 = env.DB;
  } catch {
    return [];
  }
  return leerPaquetes(d1, mundo, lang);
}
