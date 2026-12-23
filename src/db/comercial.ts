import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { datosSalida, datosTemporada, estadoComercial, type EstadoPublico, type SalidaInput, type TemporadaInput } from "@/lib/comercial";
import { todayInMazatlan } from "@/lib/fechas";
import type { Mundo } from "@/lib/validation/paquete";
import type { Moneda } from "@/lib/validation/propuesta";
import type { Idioma } from "@/lib/validation/solicitud";
import type { Db } from "./client";
import { paquetePublico, type PaquetePublico } from "./paquetes";
import { paquetes as p, paqueteSalidas as s, paqueteTemporadas as t } from "./schema";

export type Temporada = typeof t.$inferSelect;
export type Salida = typeof s.$inferSelect;
const identificador = z.number().int().positive().safe();

// Administrative reads include hidden rows, dates in the past and private money.
export async function obtenerTemporada(db: Db, id: number) {
  return (await db.select().from(t).where(eq(t.id, id)).get()) ?? null;
}

export async function obtenerSalida(db: Db, id: number) {
  return (await db.select().from(s).where(eq(s.id, id)).get()) ?? null;
}

export function listarTemporadas(db: Db, paqueteId: number) {
  return db.select().from(t).where(eq(t.paqueteId, paqueteId)).orderBy(t.orden, t.anio, t.id).all();
}

export function listarSalidas(db: Db, temporadaId: number) {
  return db.select().from(s).where(eq(s.temporadaId, temporadaId)).orderBy(s.inicio, s.id).all();
}

export function crearTemporada(db: Db, paqueteId: number, datos: TemporadaInput, ahora: Date) {
  const sello = ahora.toISOString();
  return db.insert(t).values({
    paqueteId: identificador.parse(paqueteId), ...datosTemporada.parse(datos), creadoEn: sello, actualizadoEn: sello,
  }).returning().get();
}

export function crearSalida(db: Db, temporadaId: number, datos: SalidaInput, ahora: Date) {
  const sello = ahora.toISOString();
  return db.insert(s).values({
    temporadaId: identificador.parse(temporadaId), ...datosSalida.parse(datos), creadoEn: sello, actualizadoEn: sello,
  }).returning().get();
}

// Validate the merged record but write only explicitly supplied fields. D1 constraints
// and triggers recheck the combined values at write time, including the season's year.
function parche<T extends object>(valores: T, cambios: Partial<T>): Partial<T> {
  const resultado: Partial<T> = {};
  for (const key of Object.keys(cambios) as (keyof T)[]) {
    if (cambios[key] !== undefined) resultado[key] = valores[key];
  }
  return resultado;
}

export async function editarTemporada(db: Db, id: number, cambios: TemporadaInput, ahora: Date) {
  const fila = await obtenerTemporada(db, id);
  if (!fila) return null;
  const { anio, etiqueta, estado, visible, orden, notas } = fila;
  const datos = datosTemporada.parse({ anio, etiqueta, estado, visible, orden, notas, ...cambios });
  return (await db.update(t).set({ ...parche(datos, cambios), actualizadoEn: ahora.toISOString() })
    .where(eq(t.id, id)).returning().get()) ?? null;
}

export function archivarTemporada(db: Db, id: number, ahora: Date) {
  return editarTemporada(db, id, { estado: "cerrada", visible: 0 }, ahora);
}

export async function editarSalida(db: Db, id: number, cambios: Partial<SalidaInput>, ahora: Date) {
  const fila = await obtenerSalida(db, id);
  if (!fila) return null;
  const { inicio, fin, referencia, estado, visible, capacidad, plazas, precioCentavos, moneda, modalidad, publicarPrecio, notas } = fila;
  const datos = datosSalida.parse({
    inicio, fin, referencia, estado, visible, capacidad, plazas, precioCentavos, moneda, modalidad, publicarPrecio, notas, ...cambios,
  });
  return (await db.update(s).set({ ...parche(datos, cambios), actualizadoEn: ahora.toISOString() })
    .where(eq(s.id, id)).returning().get()) ?? null;
}

export type SalidaPublica = {
  id: number;
  temporadaId: number;
  clave: string;
  mundo: Mundo;
  inicio: string;
  fin: string;
  estado: EstadoPublico;
  admiteSolicitudes: boolean;
  plazas: number | null;
  notas: string | null;
  precio?: { centavos: number; moneda: Moneda; modalidad: "persona" | "grupo" };
};
export type TemporadaPublica = Pick<Temporada, "id" | "anio" | "etiqueta" | "notas"> & {
  estado: Exclude<Temporada["estado"], "borrador">;
  salidas: SalidaPublica[];
};
export type PaqueteComercial = PaquetePublico & {
  mundo: Mundo;
  temporadas: TemporadaPublica[];
  proximaSalidaId: number | null;
};

// Explicit projection shared by the catalogue and the server lookup. Never spread a DB row.
function proyectarSalida(clave: string, mundo: Mundo, temporada: Temporada, salida: Salida, hoy: string): SalidaPublica | null {
  const estado = estadoComercial(temporada, salida, hoy);
  if (!estado) return null;
  const { id, temporadaId, inicio, fin, plazas, notas, publicarPrecio, precioCentavos, moneda, modalidad } = salida;
  const admiteSolicitudes = estado === "disponible" || estado === "ultimos_lugares";
  return {
    id, temporadaId, clave, mundo, inicio, fin, estado, admiteSolicitudes, notas,
    plazas: admiteSolicitudes || plazas === 0 ? plazas : null,
    ...(publicarPrecio === 1 && precioCentavos !== null && moneda && modalidad
      ? { precio: { centavos: precioCentavos, moneda, modalidad } } : {}),
  };
}

export async function salidaPublica(db: Db, id: number, hoy = todayInMazatlan(new Date())) {
  const fila = await db.select({ clave: p.clave, mundo: p.mundo, temporada: t, salida: s })
    .from(s).innerJoin(t, eq(t.id, s.temporadaId)).innerJoin(p, eq(p.id, t.paqueteId))
    .where(and(eq(s.id, id), eq(p.activo, true))).get();
  return fila ? proyectarSalida(fila.clave, fila.mundo, fila.temporada, fila.salida, hoy) : null;
}

export function proximasSalidas(catalogo: readonly PaqueteComercial[]): SalidaPublica[] {
  return catalogo.flatMap(paquete => paquete.temporadas.flatMap(temporada => temporada.salidas))
    .filter(salida => salida.admiteSolicitudes)
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.id - b.id);
}

// One ordered LEFT JOIN preserves both the legacy packages and the seasons without dates.
// Each parent occupies a contiguous range, so folding does not depend on the number of children.
export async function catalogoComercial(db: Db, mundo: Mundo, lang: Idioma, hoy = todayInMazatlan(new Date())): Promise<PaqueteComercial[]> {
  const filas = await db.select({ paquete: p, temporada: t, salida: s }).from(p)
    .leftJoin(t, and(eq(t.paqueteId, p.id), eq(t.visible, 1), ne(t.estado, "borrador")))
    .leftJoin(s, and(eq(s.temporadaId, t.id), eq(s.visible, 1), ne(s.estado, "borrador")))
    .where(and(eq(p.mundo, mundo), eq(p.activo, true)))
    .orderBy(p.orden, p.id, t.orden, t.anio, t.id, s.inicio, s.id);
  const catalogo: PaqueteComercial[] = [];
  for (const { paquete, temporada, salida } of filas) {
    let ficha = catalogo.at(-1);
    if (ficha?.clave !== paquete.clave) {
      ficha = { ...paquetePublico(paquete, lang), mundo, temporadas: [], proximaSalidaId: null };
      catalogo.push(ficha);
    }
    if (!temporada || temporada.estado === "borrador") continue;
    let periodo = ficha.temporadas.at(-1);
    if (periodo?.id !== temporada.id) {
      const { id, anio, etiqueta, notas, estado } = temporada;
      periodo = { id, anio, etiqueta, notas, estado, salidas: [] };
      ficha.temporadas.push(periodo);
    }
    if (salida) {
      const detalle = proyectarSalida(paquete.clave, mundo, temporada, salida, hoy);
      if (detalle) periodo.salidas.push(detalle);
    }
  }
  for (const ficha of catalogo) ficha.proximaSalidaId = proximasSalidas([ficha])[0]?.id ?? null;
  return catalogo;
}
