import { actualizarPaquete, borrarPaquete, crearPaquete, reordenarPaquetes } from "@/db/paquetes";
import { parseOrden, parsePaquete } from "@/lib/validation/paquete";
import type { AccessDeps } from "./access";
import { json } from "./http";
import { PANEL_MAX_BODY_BYTES, ok, parseId, preamble, withDb, type PanelMetodo } from "./panel-http";
import type { PanelEnv } from "./panel-solicitudes";

// Panel package cores (change paquetes-panel, design D-2; same shape as ./panel-resenas.ts). JSON in,
// JSON out, for the client PaquetesManager. Every core: Access guard (401/403) · method allow-list
// (405) · same origin (403) · 16 KiB body cap (413) · JSON (400) · validation (400) · id (404) ·
// DB binding (503) · D1 (500).
//   POST   /panel/paquetes/crear  PaqueteInput  → 200 {id, clave}
//   POST   /panel/paquetes/[id]   PaqueteInput  → 200 {id}          (edit; Ocultar / Mostrar send the whole package)
//   DELETE /panel/paquetes/[id]   none          → 200 {id}
//   POST   /panel/paquetes/orden  {mundo, ids}  → 200 {ok:true}     (the full id set of that world)

export type PaquetesEnv = PanelEnv;
export type PaquetesDeps = AccessDeps;

const panelPreamble = (req: Request, env: PaquetesEnv, deps: PaquetesDeps, metodos: readonly PanelMetodo[]) =>
  preamble(req, env, deps, { metodos, maxBytes: PANEL_MAX_BODY_BYTES });
const conDb = (env: PaquetesEnv, op: Parameters<typeof withDb>[1]) => withDb(env, op, "panel paquetes");
const ahora = (deps: PaquetesDeps) => (deps.now ?? (() => new Date()))();

const noEncontrado = () => json(404, { error: "not_found" });

export async function handlePaqueteCrear(req: Request, env: PaquetesEnv, deps: PaquetesDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST"]);
  if (pre instanceof Response) return pre;
  const parsed = parsePaquete(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  return conDb(env, async (db) => ok(await crearPaquete(db, parsed.data, ahora(deps))));
}

/** POST edits (including Ocultar / Mostrar); DELETE removes the package. */
export async function handlePaquete(req: Request, rawId: string, env: PaquetesEnv, deps: PaquetesDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST", "DELETE"]);
  if (pre instanceof Response) return pre;
  if (req.method === "DELETE") {
    const id = parseId(rawId);
    if (id === null) return noEncontrado();
    return conDb(env, async (db) => {
      const result = await borrarPaquete(db, id);
      if (result === "in_use") return json(409, { error: result });
      return result === "ok" ? ok({ id }) : noEncontrado();
    });
  }
  const parsed = parsePaquete(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  const id = parseId(rawId);
  if (id === null) return noEncontrado();
  return conDb(env, async (db) => ((await actualizarPaquete(db, id, parsed.data, ahora(deps))) === "ok" ? ok({ id }) : noEncontrado()));
}

export async function handlePaquetesOrden(req: Request, env: PaquetesEnv, deps: PaquetesDeps): Promise<Response> {
  const pre = await panelPreamble(req, env, deps, ["POST"]);
  if (pre instanceof Response) return pre;
  const invalido = () => json(400, { error: "validation", fields: { ids: "invalid" } });
  const orden = parseOrden(pre.body);
  if (orden === null) return invalido();
  return conDb(env, async (db) => ((await reordenarPaquetes(db, orden.mundo, orden.ids, ahora(deps))) ? ok({ ok: true }) : invalido()));
}
