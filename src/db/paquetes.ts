import { and, asc, eq, sql } from "drizzle-orm";
import { claveBase, COLUMNAS_TEXTO, textoEn, type Mundo, type PaqueteInput, type TextosPaquete } from "@/lib/validation/paquete";
import type { Idioma } from "@/lib/validation/solicitud";
import { cambios, ejecutarLote } from "./bloqueos";
import type { Db } from "./client";
import { paquetes, type Paquete } from "./schema";

// Experience packages (change paquetes-panel, design D-1, D-2, D-4, D-5). Same write discipline as
// src/db/resenas.ts: D1 has no interactive transactions, so every guard lives INSIDE the write
// statement (never count-then-write) and a multi-statement write is ONE batch through `ejecutarLote`.
// `orden` is the position inside a world; nothing here invents a text (P-02).

export type ResultadoPaquete = "ok" | "not_found";

const enteroBool = (b: boolean) => (b ? 1 : 0);

/** Every package of both worlds, by world then `orden` (the panel list). */
export async function listarPaquetes(db: Db): Promise<Paquete[]> {
  return db.select().from(paquetes).orderBy(asc(paquetes.mundo), asc(paquetes.orden), asc(paquetes.id));
}

/** The column values of a validated body, in COLUMNAS_TEXTO order. */
const textosDe = (datos: PaqueteInput) => COLUMNAS_TEXTO.map((c) => datos[c]);
const listaColumnas = sql.raw(COLUMNAS_TEXTO.map((c) => `\`${c}\``).join(", "));

/**
 * Creates a package at the end of its world. Its key is the slug of the Spanish name; when taken, the
 * first free `<slug>-2`, `<slug>-3`, … is used. The INSERT is guarded by `NOT EXISTS` on the key, so
 * a concurrent create of the same name loses the race without an error and retries the next suffix.
 */
export async function crearPaquete(db: Db, datos: PaqueteInput, ahora: Date): Promise<{ id: number; clave: string }> {
  const base = claveBase(datos.nombre_es ?? "");
  const stamp = ahora.toISOString();
  const usadas = new Set(
    (await db.select({ clave: paquetes.clave }).from(paquetes).where(sql`${paquetes.clave} = ${base} OR ${paquetes.clave} LIKE ${`${base}-%`}`)).map((r) => r.clave),
  );
  for (let n = 1; n < 1000; n++) {
    const clave = n === 1 ? base : `${base}-${n}`;
    if (usadas.has(clave)) continue;
    const [r] = await ejecutarLote(db, [
      db.run(sql`INSERT INTO paquetes (clave, mundo, ${listaColumnas}, activo, orden, creado_en, actualizado_en)
        SELECT ${clave}, ${datos.mundo}, ${sql.join(
          textosDe(datos).map((v) => sql`${v}`),
          sql`, `,
        )}, ${enteroBool(datos.activo)},
          (SELECT COALESCE(MAX(orden), 0) + 1 FROM paquetes WHERE mundo = ${datos.mundo}), ${stamp}, ${stamp}
        WHERE NOT EXISTS (SELECT 1 FROM paquetes WHERE clave = ${clave})`),
    ]);
    if (cambios(r) === 1) return { id: Number(r?.meta["last_row_id"]), clave };
    usadas.add(clave);
  }
  throw new Error("paquetes: no free key");
}

/**
 * Saves every field of a package (an edit, or Ocultar / Mostrar, which send the whole package). The
 * key never changes. Moving it to the other world places it at the end of that world.
 */
export async function actualizarPaquete(db: Db, id: number, datos: PaqueteInput, ahora: Date): Promise<ResultadoPaquete> {
  const asignaciones = sql.join(
    COLUMNAS_TEXTO.map((c) => sql`${sql.raw(`\`${c}\``)} = ${datos[c]}`),
    sql`, `,
  );
  const [r] = await ejecutarLote(db, [
    db.run(sql`UPDATE paquetes SET ${asignaciones}, activo = ${enteroBool(datos.activo)},
        orden = CASE WHEN mundo = ${datos.mundo} THEN orden
          ELSE (SELECT COALESCE(MAX(p.orden), 0) + 1 FROM paquetes p WHERE p.mundo = ${datos.mundo}) END,
        mundo = ${datos.mundo}, actualizado_en = ${ahora.toISOString()}
      WHERE id = ${id}`),
  ]);
  return cambios(r) === 1 ? "ok" : "not_found";
}

/** The write itself guards both the stable historical key and the commercial hierarchy. */
export async function borrarPaquete(db: Db, id: number): Promise<ResultadoPaquete | "in_use"> {
  const [r] = await ejecutarLote(db, [
    db.run(sql`DELETE FROM paquetes WHERE id = ${id}
      AND NOT EXISTS (SELECT 1 FROM solicitudes s WHERE s.paquete = paquetes.clave)
      AND NOT EXISTS (SELECT 1 FROM paquete_temporadas t WHERE t.paquete_id = paquetes.id)`),
  ]);
  if (cambios(r) === 1) return "ok";
  const [actual] = await db.select({ id: paquetes.id }).from(paquetes).where(eq(paquetes.id, id));
  return actual ? "in_use" : "not_found";
}

/**
 * Stores the order of the FULL set of one world's package ids: position i gets `orden = i + 1`.
 * False (nothing written) unless `ids` is exactly that world's stored set; each UPDATE is also
 * guarded by the world's stored count, so a package created or moved meanwhile voids the batch.
 */
export async function reordenarPaquetes(db: Db, mundo: Mundo, ids: readonly number[], ahora: Date): Promise<boolean> {
  const actuales = (await db.select({ id: paquetes.id }).from(paquetes).where(eq(paquetes.mundo, mundo))).map((r) => r.id);
  const pedidos = new Set(ids);
  if (ids.length === 0 || pedidos.size !== ids.length || ids.length !== actuales.length || !actuales.every((id) => pedidos.has(id))) return false;
  const stamp = ahora.toISOString();
  const resultados = await ejecutarLote(
    db,
    ids.map((id, i) =>
      db.run(sql`UPDATE paquetes SET orden = ${i + 1}, actualizado_en = ${stamp}
        WHERE id = ${id} AND mundo = ${mundo} AND (SELECT COUNT(*) FROM paquetes WHERE mundo = ${mundo}) = ${ids.length}`),
    ),
  );
  return resultados.every((r) => cambios(r) === 1);
}

/** A package as an experience page shows it, in the page language (design D-4). */
export type PaquetePublico = {
  /** The stable key: the paquete select's option value. */
  clave: string;
  nombre: string;
  descripcion: string;
  /** The optional details actually captured (page language, else Spanish), in the order duración · nivel · incluye. */
  detalles: string[];
};

/** Pure display rule: every text in `lang` with the Spanish fallback; details never captured are dropped. */
export function paquetePublico(fila: Pick<Paquete, "clave"> & Partial<TextosPaquete>, lang: Idioma): PaquetePublico {
  return {
    clave: fila.clave,
    nombre: textoEn(fila, "nombre", lang) ?? "",
    descripcion: textoEn(fila, "descripcion", lang) ?? "",
    detalles: (["duracion", "nivel", "incluye"] as const).map((c) => textoEn(fila, c, lang)).filter((v): v is string => v !== null),
  };
}

/** The ACTIVE packages of one world by `orden`, in `lang` (the experience pages). */
export async function paquetesPublicos(db: Db, mundo: Mundo, lang: Idioma): Promise<PaquetePublico[]> {
  const filas = await db
    .select()
    .from(paquetes)
    .where(and(eq(paquetes.mundo, mundo), eq(paquetes.activo, true)))
    .orderBy(asc(paquetes.orden), asc(paquetes.id));
  return filas.map((f) => paquetePublico(f, lang));
}

/** One package by key (the inquiry's server-side check and the email label), or null. */
export async function paquetePorClave(db: Db, clave: string): Promise<Paquete | null> {
  const rows = await db.select().from(paquetes).where(eq(paquetes.clave, clave)).limit(1);
  return rows[0] ?? null;
}
