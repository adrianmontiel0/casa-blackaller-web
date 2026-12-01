import { borrarResena, reordenar } from "@/db/resenas";
import { parseResena, parseTraduccionTexto } from "@/lib/validation/resena";
import { IDIOMAS, type Idioma } from "@/lib/validation/solicitud";
import type { AccessDeps } from "./access";
import { json } from "./http";
import { PANEL_MAX_BODY_BYTES, ok, parseId, preamble, withDb, type PanelMetodo } from "./panel-http";
import type { PanelEnv } from "./panel-solicitudes";
import { guardarResena, guardarTraduccionManual, retraducir, type ResultadoGuardar, type TraduccionEnv } from "./traduccion";

// Panel review cores (design D-7 route table, "Visible cap (atomic)"; D-9). JSON in, JSON out, for
// the client ResenasManager. Every core: Access guard (401/403) · method allow-list (405) · same
// origin (403) · 16 KiB body cap (413) · JSON (400) · validation (400) · id (404) · DB (503) · D1 (500).
//   POST   /panel/resenas/crear                                 ResenaInput → 200 {id, traducciones}
//   POST   /panel/resenas/[id]                                  ResenaInput → 200 {id, traducciones}
//   DELETE /panel/resenas/[id]                                  none        → 200 {id}
//   POST   /panel/resenas/orden                                 {ids}       → 200 {ok:true}
//   POST   /panel/resenas/[id]/traducciones/[idioma]            {texto}     → 200 {idioma, estado:"revisada"}
//   POST   /panel/resenas/[id]/traducciones/[idioma]/retraducir none        → 200 {idioma, estado}
// `traducciones` maps each target language to its state AFTER the translation step (design D-9:
// the save is complete first; without ANTHROPIC_API_KEY or on any API failure the rows stay
// `pendiente`). The 10-visible cap is decided by the conditional writes of src/db/resenas.ts, never
// by counting first: a refused create or show is 400 {error:"validation", fields:{visible:"max_visibles"}}.

export type ResenasEnv = PanelEnv & TraduccionEnv;
export type ResenasDeps = AccessDeps;

const panelPreamble = (req: Request, env: ResenasEnv, deps: ResenasDeps, metodos: readonly PanelMetodo[]) =>
  preamble(req, env, deps, { metodos, maxBytes: PANEL_MAX_BODY_BYTES });
const conDb = (env: ResenasEnv, op: Parameters<typeof withDb>[1]) => withDb(env, op, "panel resenas");

const noEncontrada = () => json(404, { error: "not_found" });
const maxVisibles = () => json(400, { error: "validation", fields: { visible: "max_visibles" } });

/** A route language segment: one of the site languages (es, en, fr, de), else null. */
const parseIdioma = (raw: string): Idioma | null => ((IDIOMAS as readonly string[]).includes(raw) ? (raw as Idioma) : null);

const respuestaGuardar = (r: ResultadoGuardar) => {
  if (r.resultado === "max_visibles") return maxVisibles();
  if (r.resultado === "not_found") return noEncontrada();
  return ok({ id: r.id, traducciones: r.traducciones });
};

export async function handleResenaCrear(req: Request, env: ResenasEnv, deps: ResenasDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST"]);
  if (pre instanceof Response) return pre;
  const parsed = parseResena(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  return conDb(env, async (db) => respuestaGuardar(await guardarResena(db, env, deps, parsed.data, null)));
}

/** POST edits (including Ocultar / Mostrar, which send the whole review); DELETE removes it with its translations. */
export async function handleResena(req: Request, rawId: string, env: ResenasEnv, deps: ResenasDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST", "DELETE"]);
  if (pre instanceof Response) return pre;
  if (req.method === "DELETE") {
    const id = parseId(rawId);
    if (id === null) return noEncontrada();
    return conDb(env, async (db) => ((await borrarResena(db, id)) ? ok({ id }) : noEncontrada()));
  }
  const parsed = parseResena(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  const id = parseId(rawId);
  if (id === null) return noEncontrada();
  return conDb(env, async (db) => respuestaGuardar(await guardarResena(db, env, deps, parsed.data, id)));
}

/** `{ids}` must be the full set of review ids, each once, as positive integers. */
const idsDe = (body: unknown): number[] | null => {
  const ids = body !== null && typeof body === "object" && !Array.isArray(body) ? (body as { ids?: unknown }).ids : undefined;
  if (!Array.isArray(ids) || ids.length === 0) return null;
  return ids.every((v): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0) ? ids : null;
};

export async function handleResenasOrden(req: Request, env: ResenasEnv, deps: ResenasDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST"]);
  if (pre instanceof Response) return pre;
  const invalido = () => json(400, { error: "validation", fields: { ids: "invalid" } });
  const ids = idsDe(pre.body);
  if (ids === null) return invalido();
  return conDb(env, async (db) => ((await reordenar(db, ids, new Date())) ? ok({ ok: true }) : invalido()));
}

/** The owner's own translation for one language (state `revisada`). */
export async function handleTraduccion(req: Request, rawId: string, rawIdioma: string, env: ResenasEnv, deps: ResenasDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST"]);
  if (pre instanceof Response) return pre;
  const parsed = parseTraduccionTexto(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  const id = parseId(rawId);
  const idioma = parseIdioma(rawIdioma);
  if (id === null || idioma === null) return noEncontrada();
  return conDb(env, async (db) =>
    (await guardarTraduccionManual(db, id, idioma, parsed.data.texto)) ? ok({ idioma, estado: "revisada" }) : noEncontrada(),
  );
}

/** "Volver a traducir" for one language; answers the row's state after the attempt. */
export async function handleRetraducir(req: Request, rawId: string, rawIdioma: string, env: ResenasEnv, deps: ResenasDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST"]);
  if (pre instanceof Response) return pre;
  const id = parseId(rawId);
  const idioma = parseIdioma(rawIdioma);
  if (id === null || idioma === null) return noEncontrada();
  return conDb(env, async (db) => {
    const r = await retraducir(db, env, deps, id, idioma);
    return r.resultado === "ok" ? ok({ idioma, estado: r.estado }) : noEncontrada();
  });
}
