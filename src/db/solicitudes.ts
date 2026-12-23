import { and, count, desc, eq, sql, type SQL } from "drizzle-orm";
import { todayInMazatlan } from "@/lib/fechas";
import { mundoDeOrigen } from "@/lib/validation/paquete";
import { SOLICITUD_ID_RE } from "@/lib/server/ids";
import type { Db } from "./client";
import { paquetes, paqueteSalidas, paqueteTemporadas, solicitudes, type Estado, type NewSolicitud, type Origen, type Solicitud, type Idioma } from "./schema";

// Data access for solicitudes (RD-24). Intake writes (group 5), the gracias postcard read (6.4) and
// the panel queries (7.2).

export async function insertSolicitud(db: Db, row: NewSolicitud): Promise<boolean> {
  if (row.salidaId != null) {
    // Recheck eligibility in the INSERT itself. A panel edit may have followed the public lookup.
    const hoy = todayInMazatlan(new Date(row.creado_en));
    const resultado = await db.run(sql`INSERT INTO solicitudes
      (id, creado_en, origen, idioma, nombre, correo, telefono, llegada, salida, huespedes,
       paquete, salida_id, propuesta_slug, mensaje, estado, correo_error)
      SELECT ${row.id}, ${row.creado_en}, ${row.origen}, ${row.idioma}, ${row.nombre}, ${row.correo},
        ${row.telefono ?? null}, ${row.llegada}, ${row.salida}, ${row.huespedes ?? null}, p.clave, s.id,
        ${row.propuesta_slug ?? null}, ${row.mensaje ?? null}, ${row.estado ?? "nueva"}, ${row.correo_error ?? null}
      FROM paquete_salidas s
      JOIN paquete_temporadas t ON t.id = s.temporada_id
      JOIN paquetes p ON p.id = t.paquete_id
      WHERE p.activo = 1 AND p.clave = ${row.paquete ?? null} AND p.mundo = ${mundoDeOrigen(row.origen)}
        AND t.visible = 1 AND t.estado = 'abierta'
        AND s.id = ${row.salidaId} AND s.visible = 1 AND s.estado = 'disponible'
        AND s.inicio > ${hoy} AND s.inicio = ${row.llegada} AND s.fin = ${row.salida}
        AND ${row.huespedes ?? null} > 0 AND (s.plazas IS NULL OR s.plazas >= ${row.huespedes ?? null})`);
    return resultado.meta.changes === 1;
  }
  await db.insert(solicitudes).values(row);
  return true;
}

export async function setCorreoError(db: Db, id: string, correoError: string): Promise<void> {
  await db.update(solicitudes).set({ correo_error: correoError }).where(eq(solicitudes.id, id));
}

/** What the gracias postcard shows (OQ-2 keeps correo/teléfono; OQ-18 postmark from creado_en). */
export type Postcard = {
  experiencia?: string;
  nombre: string;
  correo: string;
  telefono: string | null;
  llegada: string;
  salida: string;
  huespedes: number | null;
  /** ISO-8601 UTC. */
  creado_en: string;
};

/**
 * The postcard of a solicitud, or null for an unknown id. A malformed id (not 21 URL-safe chars,
 * e.g. the honeypot's or a hand-edited URL) returns null without querying; never throws for input.
 */
export async function getPostcardById(db: Db, id: string, lang: Idioma = "es"): Promise<Postcard | null> {
  if (!SOLICITUD_ID_RE.test(id)) return null;
  const rows = await db
    .select({
      nombre: solicitudes.nombre,
      correo: solicitudes.correo,
      telefono: solicitudes.telefono,
      llegada: solicitudes.llegada,
      salida: solicitudes.salida,
      huespedes: solicitudes.huespedes,
      creado_en: solicitudes.creado_en,
      actividad: sql<string | null>`coalesce(${paquetes[`nombre_${lang}`]}, ${paquetes.nombre_es})`,
      etiqueta: paqueteTemporadas.etiqueta,
      anio: paqueteTemporadas.anio,
    })
    .from(solicitudes)
    .leftJoin(paqueteSalidas, eq(paqueteSalidas.id, solicitudes.salidaId))
    .leftJoin(paqueteTemporadas, eq(paqueteTemporadas.id, paqueteSalidas.temporadaId))
    .leftJoin(paquetes, eq(paquetes.id, paqueteTemporadas.paqueteId))
    .where(eq(solicitudes.id, id))
    .limit(1);
  if (!rows[0]) return null;
  const { actividad, etiqueta, anio, ...contacto } = rows[0];
  return actividad ? { ...contacto, experiencia: [actividad, etiqueta, anio].filter(Boolean).join(" · ") } : contacto;
}

/** Rows per panel page (R06). */
export const PAGE_SIZE = 25;

export type ListFilters = { estado?: Estado | null; origen?: Origen | null; page?: number };
export type SolicitudListRow = Pick<Solicitud, "id" | "creado_en" | "nombre" | "origen" | "idioma" | "llegada" | "salida" | "estado"> & {
  expedicion?: string;
};
export type SolicitudList = {
  rows: SolicitudListRow[];
  total: number;
  /** The page actually served: the requested one clamped to [1, pageCount]. */
  page: number;
  pageSize: number;
  /** At least 1, so an empty result is "page 1 of 1". */
  pageCount: number;
};

/** The panel list (R06): optional estado/origen filters, newest first by creado_en, 25 per page. */
export async function listSolicitudes(db: Db, filters: ListFilters): Promise<SolicitudList> {
  const conditions: SQL[] = [];
  if (filters.estado) conditions.push(eq(solicitudes.estado, filters.estado));
  if (filters.origen) conditions.push(eq(solicitudes.origen, filters.origen));
  const where = conditions.length ? and(...conditions) : undefined;

  const [counted] = await db.select({ n: count() }).from(solicitudes).where(where);
  const total = counted?.n ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const requested = Number.isInteger(filters.page) ? (filters.page as number) : 1;
  const page = Math.min(Math.max(1, requested), pageCount);

  const rows = await db
    .select({
      id: solicitudes.id,
      creado_en: solicitudes.creado_en,
      nombre: solicitudes.nombre,
      origen: solicitudes.origen,
      idioma: solicitudes.idioma,
      llegada: solicitudes.llegada,
      salida: solicitudes.salida,
      estado: solicitudes.estado,
      actividad: paquetes.nombre_es,
      etiqueta: paqueteTemporadas.etiqueta,
      anio: paqueteTemporadas.anio,
    })
    .from(solicitudes)
    .leftJoin(paqueteSalidas, eq(paqueteSalidas.id, solicitudes.salidaId))
    .leftJoin(paqueteTemporadas, eq(paqueteTemporadas.id, paqueteSalidas.temporadaId))
    .leftJoin(paquetes, eq(paquetes.id, paqueteTemporadas.paqueteId))
    .where(where)
    .orderBy(desc(solicitudes.creado_en), desc(solicitudes.id))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  const lista = rows.map(({ actividad, etiqueta, anio, ...row }) =>
    actividad ? { ...row, expedicion: [actividad, etiqueta, anio].filter(Boolean).join(" · ") } : row);
  return { rows: lista, total, page, pageSize: PAGE_SIZE, pageCount };
}

/** Every stored column of one solicitud (panel detail), or null for an unknown/malformed id. */
export async function getSolicitud(db: Db, id: string): Promise<Solicitud | null> {
  if (!SOLICITUD_ID_RE.test(id)) return null;
  const rows = await db.select().from(solicitudes).where(eq(solicitudes.id, id)).limit(1);
  return rows[0] ?? null;
}

/** Set the estado of a solicitud. False when no row has that id. */
export async function updateEstado(db: Db, id: string, estado: Estado): Promise<boolean> {
  if (!SOLICITUD_ID_RE.test(id)) return false;
  const updated = await db.update(solicitudes).set({ estado }).where(eq(solicitudes.id, id)).returning({ id: solicitudes.id });
  return updated.length > 0;
}
