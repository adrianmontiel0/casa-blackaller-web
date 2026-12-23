import { getCloudflareContext } from "@opennextjs/cloudflare";
import { sql } from "drizzle-orm";
import { ejecutarLote, filasDe } from "@/db/bloqueos";
import { getDb } from "@/db/client";
import { catalogoComercial, type PaqueteComercial } from "@/db/comercial";
import type { PaquetePublico } from "@/db/paquetes";
import { elegirTexto, type ResenaPublica } from "@/db/resenas";
import { formatCalificacion, type Locale } from "@/i18n/config";
import { urlPublica } from "@/lib/validation/plataformas";
import { parseTraslado, type Traslados } from "@/lib/validation/llegada";
import type { Mundo } from "@/lib/validation/paquete";
import type { EstadoTraduccion, IdiomaResena, Plataforma } from "@/lib/validation/resena";
import { safeErrorSummary } from "./log";

// Public home data. Never include private location, calendar or payment details.
export type { PaquetePublico, ResenaPublica };

export type AirbnbPublico = {
  /** Stored hundredths (498), or null. */
  calificacion: number | null;
  /** The rating formatted for the page language (`4,98` es/fr/de, `4.98` en), or null. */
  calificacionTexto: string | null;
  /** Review count, or null. */
  resenas: number | null;
  /** The listing URL (https, Airbnb host), or null when unavailable. */
  url: string | null;
  resenasUrl: string | null;
  superanfitrion: boolean;
  luxe: boolean;
};

export type DatosPublicos = { resenas: ResenaPublica[]; airbnb: AirbnbPublico; vrbo: Omit<AirbnbPublico, "superanfitrion" | "luxe">; traslados: Traslados };

/** No publishable reviews or platform data. */
export const VACIO: DatosPublicos = Object.freeze({
  resenas: Object.freeze([]) as unknown as ResenaPublica[],
  vrbo: Object.freeze({ resenasUrl: null, calificacion: null, calificacionTexto: null, resenas: null, url: null }),
  airbnb: Object.freeze({ resenasUrl: null, calificacion: null, calificacionTexto: null, resenas: null, url: null, superanfitrion: false, luxe: false }),
  traslados: Object.freeze({ lap: null, sjd: null, lto: null }),
}) as DatosPublicos;

type FilaAjustes = {
  airbnb_calificacion: number | null;
  airbnb_resenas: number | null;
  airbnb_url: string | null;
  airbnb_resenas_url: string | null;
  vrbo_url: string | null;
  vrbo_resenas_url: string | null;
  vrbo_calificacion: number | null;
  vrbo_resenas: number | null;
  sello_superanfitrion: number;
  sello_luxe: number;
  traslado_lap: string | null;
  traslado_sjd: string | null;
  traslado_lto: string | null;
};
type FilaResena = {
  id: number;
  nombre: string;
  plataforma: Plataforma | null;
  iniciales: string | null;
  url: string | null;
  fecha: string;
  texto: string;
  idioma_original: IdiomaResena;
  t_texto: string | null;
  t_estado: EstadoTraduccion | null;
};

function plataformasDe(fila: FilaAjustes | undefined, lang: Locale) {
  if (!fila) return { airbnb: VACIO.airbnb, vrbo: VACIO.vrbo };
  const datos = (p: Plataforma) => {
    const calificacion = fila[`${p}_calificacion`];
    return {
      calificacion,
      calificacionTexto: calificacion === null ? null : formatCalificacion(lang, calificacion),
      resenas: fila[`${p}_resenas`],
      url: urlPublica(p, fila[`${p}_url`]),
      resenasUrl: urlPublica(p, fila[`${p}_resenas_url`]),
    };
  };
  return {
    airbnb: { ...datos("airbnb"), superanfitrion: fila.sello_superanfitrion === 1, luxe: fila.sello_luxe === 1 },
    vrbo: datos("vrbo"),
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
      db.run(sql`SELECT airbnb_calificacion, airbnb_resenas, airbnb_url, airbnb_resenas_url,
        vrbo_calificacion, vrbo_resenas, vrbo_url, vrbo_resenas_url, sello_superanfitrion, sello_luxe, traslado_lap, traslado_sjd, traslado_lto FROM ajustes WHERE id = 1`),
      db.run(sql`SELECT r.id, r.nombre, r.iniciales, r.plataforma, r.url, r.fecha, r.texto, r.idioma_original, t.texto AS t_texto, t.estado AS t_estado
        FROM resenas r
        LEFT JOIN resena_traducciones t ON t.resena_id = r.id AND t.idioma = ${lang}
        WHERE r.visible = 1 AND r.plataforma IS NOT NULL
        ORDER BY r.orden, r.id`),
    ]);
    return {
      resenas: filasDe<FilaResena>(resenas).map((r) => elegirTexto(r, r.t_estado === null ? null : { texto: r.t_texto, estado: r.t_estado }, lang)).filter((r) => r !== null),
      ...plataformasDe(filasDe<FilaAjustes>(ajustes)[0], lang),
      traslados: trasladosDe(filasDe<FilaAjustes>(ajustes)[0]),
    };
  } catch (err) {
    // A D1 failure must not break a public page: hide unavailable data and log only the summary.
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
export async function leerPaquetes(d1: D1Database, mundo: Mundo, lang: Locale): Promise<PaqueteComercial[]> {
  try {
    return await catalogoComercial(getDb(d1), mundo, lang);
  } catch (err) {
    console.error(`datos-publicos: paquetes read failed: ${safeErrorSummary(err)}`);
    return [];
  }
}

export async function cargarPaquetes(mundo: Mundo, lang: Locale): Promise<PaqueteComercial[]> {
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
