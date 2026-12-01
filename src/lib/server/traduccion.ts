import { sql } from "drizzle-orm";
import { actualizarResena, crearResena, setTraduccionManual } from "@/db/resenas";
import { cambios, ejecutarLote, filasDe } from "@/db/bloqueos";
import type { Db } from "@/db/client";
import { RESENA_LIMITS, destinosDe, type EstadoTraduccion, type IdiomaResena, type ResenaInput } from "@/lib/validation/resena";
import type { Idioma } from "@/lib/validation/solicitud";
import { traducir, type AnthropicDeps, type AnthropicEnv } from "./anthropic";
import { safeErrorSummary } from "./log";

// Save-then-translate (design D-9; resenas spec "Translation states and manual edits", "Retranslate
// per language", "Translation failure never blocks the save"). Composes src/db/resenas.ts (step (1):
// the review and its translation states in ONE batch, the visible cap inside the statements) and
// ./anthropic.ts traducir (step (2)). Step (3), escribirTraducciones, is CONDITIONAL: up to 25 s pass
// between (1) and (3), and a manual edit, a newer save of the original or a "Volver a traducir" can
// land meanwhile; each write only matches the row whose state and actualizado_en are still the ones
// read before translating, and only while the review still holds the exact original that was sent.
// A statement that matches 0 rows is a lost race, not an error: the newer state wins.

export type TraduccionEnv = AnthropicEnv;
export type TraduccionDeps = AnthropicDeps;

/** The state of each translation row of one review, keyed by language. */
export type EstadosTraduccion = Partial<Record<Idioma, EstadoTraduccion>>;

/**
 * One result of step (2) for escribirTraducciones: `texto` is the translation (stored as
 * `automatica`) or null when it failed (stored as `pendiente`, text kept). The guard values are the
 * row's state and actualizado_en as read before calling traducir, and the original exactly as sent.
 */
export type ResultadoEscritura = {
  resenaId: number;
  idioma: Idioma;
  texto: string | null;
  estadoLeido: EstadoTraduccion;
  marcaLeida: string;
  originalTraducido: string;
  origenTraducido: IdiomaResena;
};

export type ResultadoGuardar =
  | { resultado: "ok"; id: number; traducciones: EstadosTraduccion }
  | { resultado: "max_visibles" }
  | { resultado: "not_found" };

type FilaLeida = { idioma: Idioma; estado: EstadoTraduccion; actualizado_en: string };
type Original = { texto: string; idioma_original: IdiomaResena };

/** Step (3): the guarded writes, in ONE batch. Returns, per result, whether its row was written. */
export async function escribirTraducciones(db: Db, resultados: readonly ResultadoEscritura[], ahora: Date = new Date()): Promise<boolean[]> {
  const stamp = ahora.toISOString();
  const lote = resultados.map((r) => {
    // A text over the stored-translation cap is not a usable translation (RESENA_LIMITS.traduccion).
    const texto = r.texto !== null && r.texto.length <= RESENA_LIMITS.traduccion ? r.texto : null;
    const set = texto === null ? sql`estado = 'pendiente'` : sql`texto = ${texto}, estado = 'automatica'`;
    return db.run(sql`UPDATE resena_traducciones SET ${set}, actualizado_en = ${stamp}
      WHERE resena_id = ${r.resenaId} AND idioma = ${r.idioma} AND estado = ${r.estadoLeido} AND actualizado_en = ${r.marcaLeida}
        AND EXISTS (SELECT 1 FROM resenas WHERE id = ${r.resenaId} AND texto = ${r.originalTraducido} AND idioma_original = ${r.origenTraducido})`);
  });
  return (await ejecutarLote(db, lote)).map((r) => cambios(r) === 1);
}

/** The review's original and its translation rows, read together in one batch (one snapshot). */
async function leerParaTraducir(db: Db, resenaId: number): Promise<{ original: Original | null; filas: FilaLeida[] }> {
  const [r, t] = await ejecutarLote(db, [
    db.run(sql`SELECT texto, idioma_original FROM resenas WHERE id = ${resenaId}`),
    db.run(sql`SELECT idioma, estado, actualizado_en FROM resena_traducciones WHERE resena_id = ${resenaId} ORDER BY idioma`),
  ]);
  return { original: filasDe<Original>(r)[0] ?? null, filas: filasDe<FilaLeida>(t) };
}

const comoEstados = (filas: readonly { idioma: Idioma; estado: EstadoTraduccion }[]): EstadosTraduccion =>
  Object.fromEntries(filas.map((f) => [f.idioma, f.estado]));

/** Step (2) for some rows: every call in parallel; never throws (traducir does not). */
async function traducirFilas(original: Original, filas: readonly FilaLeida[], resenaId: number, env: TraduccionEnv, deps: TraduccionDeps) {
  const respuestas = await Promise.allSettled(
    filas.map((f) => traducir({ texto: original.texto, origen: original.idioma_original, destino: f.idioma }, env, deps)),
  );
  return filas.map(
    (f, i): ResultadoEscritura => {
      const res = respuestas[i];
      const texto = res?.status === "fulfilled" && res.value.ok ? res.value.texto : null;
      return {
        resenaId,
        idioma: f.idioma,
        texto,
        estadoLeido: f.estado,
        marcaLeida: f.actualizado_en,
        originalTraducido: original.texto,
        origenTraducido: original.idioma_original,
      };
    },
  );
}

/**
 * Steps (2)–(3) after a save: translates every `pendiente` row of the review and writes the
 * successes as `automatica` (failures stay `pendiente`, so nothing is written for them). Returns
 * the states read again after the write. The save is already complete when this runs, so it never
 * throws: a D1 failure at ANY point here (the snapshot read, the write or the re-read) is logged
 * through safeErrorSummary and answered with the states read before translating, or with
 * `respaldo` when even the snapshot read failed — a 500 here would report a saved review as
 * failed and invite a duplicate on retry.
 */
export async function traducirPendientes(
  db: Db,
  resenaId: number,
  env: TraduccionEnv,
  deps: TraduccionDeps,
  respaldo: EstadosTraduccion,
): Promise<EstadosTraduccion> {
  let leidas: EstadosTraduccion | null = null;
  try {
    const { original, filas } = await leerParaTraducir(db, resenaId);
    leidas = comoEstados(filas);
    if (!original) return {};
    const pendientes = filas.filter((f) => f.estado === "pendiente");
    if (pendientes.length === 0) return leidas;
    const exitos = (await traducirFilas(original, pendientes, resenaId, env, deps)).filter((r) => r.texto !== null);
    if (exitos.length > 0) await escribirTraducciones(db, exitos);
    return comoEstados((await leerParaTraducir(db, resenaId)).filas);
  } catch (err) {
    console.error(`traduccion: D1 failure after the save: ${safeErrorSummary(err)}`);
    return leidas ?? respaldo;
  }
}

/**
 * Creates (`id` null) or updates a review, then translates (design D-9). Step (1) is the data
 * layer's single batch with the visible cap inside the statements; the response is the final
 * translation states, read after step (3).
 */
export async function guardarResena(
  db: Db,
  env: TraduccionEnv,
  deps: TraduccionDeps,
  datos: ResenaInput,
  id: number | null,
): Promise<ResultadoGuardar> {
  let resenaId: number;
  if (id === null) {
    const creada = await crearResena(db, datos, new Date());
    if (creada.resultado !== "ok") return creada;
    resenaId = creada.id;
  } else {
    const r = await actualizarResena(db, id, datos, new Date());
    if (r !== "ok") return { resultado: r };
    resenaId = id;
  }
  // If even the post-save read fails: a create's rows are known (every target was just written
  // `pendiente`); an update's states depend on rows it could not read, so none is claimed.
  const respaldo: EstadosTraduccion = id === null ? Object.fromEntries(destinosDe(datos.idioma_original).map((l) => [l, "pendiente"])) : {};
  return { resultado: "ok", id: resenaId, traducciones: await traducirPendientes(db, resenaId, env, deps, respaldo) };
}

/** The owner's own translation: `revisada`, never overwritten automatically. False when no such row. */
export async function guardarTraduccionManual(db: Db, resenaId: number, idioma: Idioma, texto: string): Promise<boolean> {
  return setTraduccionManual(db, resenaId, idioma, texto, new Date());
}

/**
 * "Volver a traducir" for one language, whatever its state: translates the current original and
 * writes `automatica` (or `pendiente` when the call fails), guarded by the row as read when the
 * action starts, so a manual edit or a newer original saved meanwhile wins. Returns the row's state
 * after the write; `not_found` when the review or that translation row does not exist.
 */
export async function retraducir(
  db: Db,
  env: TraduccionEnv,
  deps: TraduccionDeps,
  resenaId: number,
  idioma: Idioma,
): Promise<{ resultado: "ok"; estado: EstadoTraduccion } | { resultado: "not_found" }> {
  const { original, filas } = await leerParaTraducir(db, resenaId);
  const filaLeida = filas.find((f) => f.idioma === idioma);
  if (!original || !filaLeida) return { resultado: "not_found" };
  await escribirTraducciones(db, await traducirFilas(original, [filaLeida], resenaId, env, deps));
  const actual = (await leerParaTraducir(db, resenaId)).filas.find((f) => f.idioma === idioma);
  return actual ? { resultado: "ok", estado: actual.estado } : { resultado: "not_found" };
}
