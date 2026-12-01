import { getDb, type Db } from "@/db/client";
import { registrarSyncStatement } from "@/db/ajustes";
import { cambios, ejecutarLote, reemplazarAirbnbStatements } from "@/db/bloqueos";
import { ajustes, liberaciones } from "@/db/schema";
import { parseIcal } from "@/lib/calendario/ical";
import { liberacionesVigentes, restarLiberaciones, type EventoAirbnb, type Liberacion } from "@/lib/validation/bloqueo";
import { detalleHttp, icalUrlSchema, type SyncDetalle } from "@/lib/validation/calendario";
import { todayInMazatlan } from "@/lib/validation/propuesta";
import { eq } from "drizzle-orm";
import { safeErrorSummary } from "./log";

// Airbnb iCal sync core (design D-4, D-17; AD-7): "Sincronizar ahora" and the hourly Cron Trigger
// run exactly this. Explicit `env` and `deps.fetch` (no OpenNext request context on the cron path).
// Order: read ajustes + liberaciones (one batch) · no URL → sin_url (nothing recorded) · re-validate
// the stored URL (D-5) · fetch with an explicit User-Agent and Accept, manual redirects re-validated
// per hop (≤ 3), 15 s for the whole chain, 1 MiB body cap · parse · ONLY THEN the liberation lifetime
// rule and subtraction · one URL-guarded batch (escribirSincronizacion). Any failure records only the
// guarded sync_* UPDATE and changes no block. The URL is never logged (its `?s=` part is a secret).

/** Identifiable, browser-compatible client string: Airbnb answers 403/429 to iCal fetches without one. */
export const ICAL_USER_AGENT = "Mozilla/5.0 (compatible; CasaBlackallerCalendario/1.0)";
export const SYNC_TIMEOUT_MS = 15_000;
export const SYNC_MAX_BYTES = 1024 * 1024;
export const SYNC_MAX_REDIRECTS = 3;

export type SyncEnv = { DB: D1Database; SITE_ENV?: string };
export type SyncDeps = { fetch: typeof fetch; now?: () => Date };

export type ResultadoSincronizacion =
  | { resultado: "ok"; eventos: number }
  | { resultado: "error"; detalle: SyncDetalle }
  | { resultado: "sin_url" }
  | { resultado: "descartado" };

/** The writer's input: the events to store (liberations in force already subtracted) and the ids of
 *  the liberations that end now, or the failure to record. */
export type EntradaSincronizacion =
  | { resultado: "ok"; eventos: readonly EventoAirbnb[]; terminadas: readonly number[] }
  | { resultado: "error"; detalle: SyncDetalle };

/**
 * The sync's only write (design D-4 "URL guard"): on success the replacement batch of
 * `reemplazarAirbnbStatements` followed by the `sync_*` UPDATE as its LAST statement; on failure the
 * `sync_*` UPDATE alone. Every statement is guarded by `ical_import_url = urlLeida`, so a sync
 * overtaken by a clear or a replacement of the URL writes nothing: `"descartado"`.
 */
export async function escribirSincronizacion(
  db: Db,
  urlLeida: string,
  resultado: EntradaSincronizacion,
  ahora: Date,
): Promise<"escrito" | "descartado"> {
  const sentencias =
    resultado.resultado === "ok"
      ? [
          ...reemplazarAirbnbStatements(db, resultado.eventos, todayInMazatlan(ahora), urlLeida, resultado.terminadas, ahora),
          registrarSyncStatement(db, urlLeida, { resultado: "ok", eventos: resultado.eventos.length }, ahora),
        ]
      : [registrarSyncStatement(db, urlLeida, resultado, ahora)];
  const r = await ejecutarLote(db, sentencias);
  return cambios(r.at(-1)) === 0 ? "descartado" : "escrito";
}

/**
 * Pure step between the fetch and the write (design D-4/D-17): parse, apply the liberation lifetime
 * rule to the liberations read, subtract those still in force from the not-available events.
 */
export function procesarCalendario(
  texto: string,
  libs: readonly Liberacion[],
  ahora: Date,
): { ok: true; eventos: EventoAirbnb[]; terminadas: number[] } | { ok: false } {
  const parsed = parseIcal(texto);
  if (!parsed.ok) return { ok: false };
  const { vigentes, terminadas } = liberacionesVigentes(libs, parsed.eventos, ahora, todayInMazatlan(ahora));
  return { ok: true, eventos: restarLiberaciones(parsed.eventos, vigentes), terminadas };
}

const permitida = (url: string, siteEnv: string | undefined) => icalUrlSchema(siteEnv).safeParse(url).success;

type Descarga = { ok: true; texto: string } | { ok: false; detalle: SyncDetalle };

const esTimeout = (err: unknown, signal: AbortSignal) =>
  signal.aborted || (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError"));

/** Reads the body as UTF-8 text, refusing more than SYNC_MAX_BYTES (declared or actual). */
async function leerCuerpo(res: Response): Promise<string | null> {
  if (Number(res.headers.get("content-length") ?? 0) > SYNC_MAX_BYTES) {
    await res.body?.cancel().catch(() => undefined);
    return null;
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > SYNC_MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    trozos.push(value);
  }
  const todo = new Uint8Array(total);
  let off = 0;
  for (const t of trozos) {
    todo.set(t, off);
    off += t.byteLength;
  }
  return new TextDecoder("utf-8").decode(todo);
}

/** GET with manual redirects, each target re-validated with the D-5 rule before it is requested. */
async function descargar(urlInicial: string, siteEnv: string | undefined, deps: SyncDeps): Promise<Descarga> {
  const signal = AbortSignal.timeout(SYNC_TIMEOUT_MS);
  const headers = { "User-Agent": ICAL_USER_AGENT, Accept: "text/calendar, */*" };
  let url = urlInicial;
  for (let saltos = 0; ; saltos++) {
    let res: Response;
    try {
      res = await deps.fetch(url, { headers, signal, redirect: "manual" });
    } catch (err) {
      const detalle = esTimeout(err, signal) ? "timeout" : "network";
      console.error(`calendario-sync: fetch failed (${detalle}): ${safeErrorSummary(err)}`);
      return { ok: false, detalle };
    }
    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => undefined);
      const location = res.headers.get("location");
      if (!location) return { ok: false, detalle: detalleHttp(res.status) };
      if (saltos >= SYNC_MAX_REDIRECTS) return { ok: false, detalle: "too_many_redirects" };
      let siguiente: string;
      try {
        siguiente = new URL(location, url).toString();
      } catch {
        return { ok: false, detalle: "invalid_url" };
      }
      if (!permitida(siguiente, siteEnv)) return { ok: false, detalle: "invalid_url" };
      url = siguiente;
      continue;
    }
    if (res.status < 200 || res.status > 299) {
      await res.body?.cancel().catch(() => undefined);
      return { ok: false, detalle: detalleHttp(res.status) };
    }
    try {
      const texto = await leerCuerpo(res);
      return texto === null ? { ok: false, detalle: "too_large" } : { ok: true, texto };
    } catch (err) {
      const detalle = esTimeout(err, signal) ? "timeout" : "network";
      console.error(`calendario-sync: body read failed (${detalle}): ${safeErrorSummary(err)}`);
      return { ok: false, detalle };
    }
  }
}

/**
 * Syncs the stored Airbnb iCal URL into the `origen='airbnb'` blocks (design D-4). Returns `sin_url`
 * (nothing stored, nothing recorded), `descartado` (the URL changed while fetching: nothing written),
 * the recorded `error` with its detail, or `ok` with the number of blocks stored. D1 errors propagate.
 */
export async function sincronizarAirbnb(env: SyncEnv, deps: SyncDeps): Promise<ResultadoSincronizacion> {
  const db = getDb(env.DB);
  const ahora = (deps.now ?? (() => new Date()))();
  const [filas, libs] = await db.batch([
    db.select({ url: ajustes.ical_import_url }).from(ajustes).where(eq(ajustes.id, 1)).limit(1),
    db.select().from(liberaciones),
  ]);
  const urlLeida = filas[0]?.url ?? null;
  if (urlLeida === null || urlLeida === "") return { resultado: "sin_url" };

  const fallo = async (detalle: SyncDetalle): Promise<ResultadoSincronizacion> =>
    (await escribirSincronizacion(db, urlLeida, { resultado: "error", detalle }, ahora)) === "descartado"
      ? { resultado: "descartado" }
      : { resultado: "error", detalle };

  if (!permitida(urlLeida, env.SITE_ENV)) return fallo("invalid_url");
  const descarga = await descargar(urlLeida, env.SITE_ENV, deps);
  if (!descarga.ok) return fallo(descarga.detalle);
  const procesado = procesarCalendario(descarga.texto, libs, ahora);
  if (!procesado.ok) return fallo("invalid_ical");
  const escrito = await escribirSincronizacion(db, urlLeida, { resultado: "ok", eventos: procesado.eventos, terminadas: procesado.terminadas }, ahora);
  return escrito === "descartado" ? { resultado: "descartado" } : { resultado: "ok", eventos: procesado.eventos.length };
}
