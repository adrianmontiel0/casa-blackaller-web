import type { Db } from "@/db/client";
import { borrarUrlImportacionStatements, setTokenExportacion, setUrlImportacion } from "@/db/ajustes";
import { actualizarBloqueoManual, borrarBloqueoManual, crearBloqueo, ejecutarLote } from "@/db/bloqueos";
import { parseBloqueo } from "@/lib/validation/bloqueo";
import { enmascararUrl, icalUrlSchema } from "@/lib/validation/calendario";
import type { AccessDeps } from "./access";
import { sincronizarAirbnb } from "./calendario-sync";
import { siteUrlOf } from "./env";
import { json } from "./http";
import { newExportToken } from "./ids";
import { PANEL_MAX_BODY_BYTES, ok, parseId, preamble, withDb as panelWithDb, type PanelMetodo } from "./panel-http";
import type { PanelEnv } from "./panel-solicitudes";

// Panel calendar mutations (task adm-2.4; design D-7 table, D-4, D-5, D-6, D-17; AD-11 composing
// panel-http.ts). JSON in, JSON out, for BloqueosManager / CalendarioAirbnb. Every core:
//   Access guard (401/403) · method allow-list (405) · same origin (403) · 16 KiB body (413) · JSON
//   (400) · validation (400) · id (404) · DB binding (503) · D1 (500).
//   POST   /panel/calendario/bloqueos        {llegada, salida, nota?} → 200 {id, empalme}
//   POST   /panel/calendario/bloqueos/[id]   {llegada, salida, nota?} → 200 {id, empalme} | 404 | 409 read_only
//   DELETE /panel/calendario/bloqueos/[id]                            → 200 {id}          | 404 | 409 read_only
//   POST   /panel/calendario/importar        {url} ("" clears)        → 200 {mascara}     | 400 {fields:{url:"invalid"}}
//   POST   /panel/calendario/sincronizar                              → 200 {resultado:"ok", eventos, en}
//                                           | 409 no_url | 409 sync_superseded | 502 {error:"sync_failed", detalle}
//   POST   /panel/calendario/token                                    → 200 {url}
// The full import URL never leaves the server after saving: the reply carries only the mask (D-5).

export type CalendarioEnv = PanelEnv & Pick<CloudflareEnv, "NEXT_PUBLIC_SITE_URL">;
export type CalendarioDeps = AccessDeps;

const SOLO_POST: readonly PanelMetodo[] = ["POST"];
const POST_DELETE: readonly PanelMetodo[] = ["POST", "DELETE"];
const pre = (req: Request, env: CalendarioEnv, deps: CalendarioDeps, metodos: readonly PanelMetodo[]) =>
  preamble(req, env, deps, { metodos, maxBytes: PANEL_MAX_BODY_BYTES });
const withDb = (env: CalendarioEnv, op: (db: Db) => Promise<Response>) => panelWithDb(env, op, "panel calendario");
const ahoraDe = (deps: CalendarioDeps) => (deps.now ?? (() => new Date()))();

/** Creates a manual block; `empalme` reports an overlap with any other block (no exclusion). */
export async function handleBloqueoCrear(req: Request, env: CalendarioEnv, deps: CalendarioDeps): Promise<Response> {
  const p = await pre(req, env, deps, SOLO_POST);
  if (p instanceof Response) return p;
  const parsed = parseBloqueo(p.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  return withDb(env, async (db) => ok(await crearBloqueo(db, parsed.data, ahoraDe(deps))));
}

/**
 * Edits (POST) or deletes (DELETE) a manual block. The edit's `empalme` is computed for the NEW range
 * excluding the block itself and Airbnb's echo of it (D-7); a range change and a delete release the
 * freed nights in the same batch (D-17). Airbnb and proposal blocks are 409 `read_only`.
 */
export async function handleBloqueo(req: Request, rawId: string, env: CalendarioEnv, deps: CalendarioDeps): Promise<Response> {
  const p = await pre(req, env, deps, POST_DELETE);
  if (p instanceof Response) return p;
  if (req.method === "DELETE") {
    const id = parseId(rawId);
    if (id === null) return json(404, { error: "not_found" });
    return withDb(env, async (db) => {
      const r = await borrarBloqueoManual(db, id, ahoraDe(deps));
      if (r === "not_found") return json(404, { error: "not_found" });
      if (r === "read_only") return json(409, { error: "read_only" });
      return ok({ id });
    });
  }
  const parsed = parseBloqueo(p.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  const id = parseId(rawId);
  if (id === null) return json(404, { error: "not_found" });
  return withDb(env, async (db) => {
    const r = await actualizarBloqueoManual(db, id, parsed.data, ahoraDe(deps));
    if (r.resultado === "not_found") return json(404, { error: "not_found" });
    if (r.resultado === "read_only") return json(409, { error: "read_only" });
    return ok({ id, empalme: r.empalme });
  });
}

/**
 * Saves the Airbnb iCal import URL (D-5 rule of this SITE_ENV) and answers only its mask. `""` clears
 * it: one batch nulls the URL and every `sync_*` column and deletes every Airbnb block (D-7, D-17).
 */
export async function handleImportar(req: Request, env: CalendarioEnv, deps: CalendarioDeps): Promise<Response> {
  const p = await pre(req, env, deps, SOLO_POST);
  if (p instanceof Response) return p;
  const raw = (p.body as { url?: unknown } | null)?.url;
  const invalida = () => json(400, { error: "validation", fields: { url: "invalid" } });
  if (typeof raw !== "string") return invalida();
  if (raw.trim() === "") {
    return withDb(env, async (db) => {
      await ejecutarLote(db, borrarUrlImportacionStatements(db, ahoraDe(deps)));
      return ok({ mascara: null });
    });
  }
  const parsed = icalUrlSchema(env.SITE_ENV).safeParse(raw);
  if (!parsed.success) return invalida();
  const url = parsed.data;
  return withDb(env, async (db) => {
    await setUrlImportacion(db, url, ahoraDe(deps));
    return ok({ mascara: enmascararUrl(url) });
  });
}

/** "Sincronizar ahora": runs the same sync as the hourly cron (D-4) and maps its result (D-7). */
export async function handleSincronizar(req: Request, env: CalendarioEnv, deps: CalendarioDeps): Promise<Response> {
  const p = await pre(req, env, deps, SOLO_POST);
  if (p instanceof Response) return p;
  const db1 = env.DB;
  return withDb(env, async () => {
    if (!db1) return json(503, { error: "unavailable" });
    const ahora = ahoraDe(deps);
    const r = await sincronizarAirbnb({ DB: db1, SITE_ENV: env.SITE_ENV }, { fetch: deps.fetch, now: () => ahora });
    switch (r.resultado) {
      case "ok":
        return ok({ resultado: "ok", eventos: r.eventos, en: ahora.toISOString() });
      case "sin_url":
        return json(409, { error: "no_url" });
      case "descartado":
        return json(409, { error: "sync_superseded" });
      case "error":
        return json(502, { error: "sync_failed", detalle: r.detalle });
    }
  });
}

/** "Regenerar enlace": a new export token; the previous `.ics` URL answers 404 from now on (D-6). */
export async function handleToken(req: Request, env: CalendarioEnv, deps: CalendarioDeps): Promise<Response> {
  const p = await pre(req, env, deps, SOLO_POST);
  if (p instanceof Response) return p;
  return withDb(env, async (db) => {
    const token = newExportToken();
    await setTokenExportacion(db, token, ahoraDe(deps));
    return ok({ url: `${siteUrlOf(env)}/calendario/${token}.ics` });
  });
}
