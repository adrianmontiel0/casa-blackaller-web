import { inArray } from "drizzle-orm";
import { bloqueosEntre, hayEmpalme, type Exclusiones } from "@/db/bloqueos";
import type { Db } from "@/db/client";
import { propuestaIdPorSlug } from "@/db/propuestas";
import { propuestas } from "@/db/schema";
import { isCalendarDate, nochesEntre } from "@/lib/fechas";
import { aFilaOcupacion, choquesDeNoches, nochesOcupadas, type Choque, type Rango } from "@/lib/validation/bloqueo";
import type { FieldErrors } from "@/lib/validation/solicitud";
import { json } from "./http";
import { withDb } from "./panel-http";

// GET /api/disponibilidad?llegada=YYYY-MM-DD&salida=YYYY-MM-DD[&propuesta=<slug>] (task adm-2.8;
// design D-8, AD-15): the public form's pre-check. Answers ONLY {disponible} (no ranges, notes or
// names) through http.ts `json` (no-store, noindex). Same rule as the inquiry's server step: any block
// of any origin counts (D-18: Airbnb not-available nights too); with `propuesta` the slug resolves to
// the proposal id and that proposal's own block AND Airbnb's echo of it are excluded (D-7, NULL-safe);
// an unknown slug excludes nothing. 400 on invalid dates or a malformed slug; other methods 405.
//
// Nights mode (change ajustes-formularios-fechas, design D-5): the presence of `desde` selects
// `?desde=YYYY-MM-DD&hasta=YYYY-MM-DD[&propuesta=<slug>]` → `{ocupadas: string[]}`, the sorted occupied
// nights of [desde, hasta) and nothing else (no origin, note, name or range), for the public picker's
// struck nights. Same exclusions through the slug; `hasta <= desde` → hasta `after_llegada`, a span
// over MAX_NOCHES nights → hasta `out_of_range`. Without `desde` the {disponible} mode is unchanged.

/** A slug as the inquiry carries it (`propuesta_slug`, at most 64 characters), URL-safe characters. */
const SLUG_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Longest window the nights mode answers (design D-5). */
export const MAX_NOCHES = 400;

/**
 * The clashes of a proposal's range [llegada, salida) with the occupancy model (change
 * propuesta-documento-anticipo, design D-5): bloqueosEntre → aFilaOcupacion → choquesDeNoches, the
 * same rule and exclusions as nochesOcupadas / hayEmpalme (non-empty exactly when hayEmpalme is
 * true, unit-tested), then one SELECT names each confirmed proposal (id, grupo). Used by the proposal
 * writes in ./panel-propuestas (excluirPropuestaId = the proposal itself on save / confirm /
 * reactivate, so its own block and Airbnb's echo of it never clash).
 */
export async function choquesDePropuesta(db: Db, rango: Rango, exclusiones: Exclusiones = {}): Promise<Choque[]> {
  const filas = (await bloqueosEntre(db, rango.llegada, rango.salida)).map(aFilaOcupacion);
  const choques = choquesDeNoches(filas, rango.llegada, rango.salida, exclusiones);
  const ids = [...new Set(choques.flatMap((c) => (c.propuestaId === null ? [] : [c.propuestaId])))];
  const grupos = new Map<number, string | null>();
  if (ids.length > 0) {
    for (const p of await db.select({ id: propuestas.id, grupo: propuestas.grupo }).from(propuestas).where(inArray(propuestas.id, ids))) grupos.set(p.id, p.grupo);
  }
  return choques.map(({ propuestaId, ...c }) => ({ ...c, propuesta: propuestaId === null ? null : { id: propuestaId, grupo: grupos.get(propuestaId) ?? null } }));
}

async function nochesMode(q: URLSearchParams, env: Pick<CloudflareEnv, "DB">): Promise<Response> {
  const desde = q.get("desde") ?? "";
  const hasta = q.get("hasta") ?? "";
  const propuesta = q.get("propuesta");
  const fields: FieldErrors = {};
  if (desde === "") fields["desde"] = "required";
  else if (!isCalendarDate(desde)) fields["desde"] = "invalid";
  if (hasta === "") fields["hasta"] = "required";
  else if (!isCalendarDate(hasta)) fields["hasta"] = "invalid";
  else if (fields["desde"] === undefined) {
    if (hasta <= desde) fields["hasta"] = "after_llegada";
    else if (nochesEntre(desde, hasta) > MAX_NOCHES) fields["hasta"] = "out_of_range";
  }
  if (propuesta !== null && !SLUG_RE.test(propuesta)) fields["propuesta"] = "invalid";
  if (Object.keys(fields).length > 0) return json(400, { error: "validation", fields });

  return withDb(
    env,
    async (db) => {
      const excluirPropuestaId = propuesta === null ? null : await propuestaIdPorSlug(db, propuesta);
      const filas = (await bloqueosEntre(db, desde, hasta)).map(aFilaOcupacion);
      const ocupadas = nochesOcupadas(filas, desde, hasta, excluirPropuestaId === null ? {} : { excluirPropuestaId });
      return json(200, { ocupadas });
    },
    "disponibilidad",
  );
}

export async function handleDisponibilidad(req: Request, env: Pick<CloudflareEnv, "DB">): Promise<Response> {
  if (req.method !== "GET") return json(405, { error: "method" });
  const q = new URL(req.url).searchParams;
  if (q.has("desde")) return nochesMode(q, env);
  const llegada = q.get("llegada") ?? "";
  const salida = q.get("salida") ?? "";
  const propuesta = q.get("propuesta");
  const fields: FieldErrors = {};
  if (llegada === "") fields["llegada"] = "required";
  else if (!isCalendarDate(llegada)) fields["llegada"] = "invalid";
  if (salida === "") fields["salida"] = "required";
  else if (!isCalendarDate(salida)) fields["salida"] = "invalid";
  else if (fields["llegada"] === undefined && salida <= llegada) fields["salida"] = "after_llegada";
  if (propuesta !== null && !SLUG_RE.test(propuesta)) fields["propuesta"] = "invalid";
  if (Object.keys(fields).length > 0) return json(400, { error: "validation", fields });

  return withDb(
    env,
    async (db) => {
      const excluirPropuestaId = propuesta === null ? null : await propuestaIdPorSlug(db, propuesta);
      const ocupado = await hayEmpalme(db, llegada, salida, excluirPropuestaId === null ? {} : { excluirPropuestaId });
      return json(200, { disponible: !ocupado });
    },
    "disponibilidad",
  );
}
