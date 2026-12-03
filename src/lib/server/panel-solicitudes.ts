import { getDb } from "@/db/client";
import { updateEstado } from "@/db/solicitudes";
import { isEstado } from "@/lib/validation/panel";
import { guardPanelRequest, type AccessDeps, type AccessEnv } from "./access";
import { json, readBody, sameOrigin } from "./http";
import { SOLICITUD_ID_RE } from "./ids";
import { safeErrorSummary } from "./log";

// POST /panel/solicitudes/[id]/estado core (task 7.2; pipeline pattern of RD-11). Order: Access
// guard (401/403) · same origin (403) · body (413) · estado value (400) · id (404) · DB (503) ·
// UPDATE (404 when no row, 500 on failure) · 200 {id, estado} when the request accepts JSON (the
// client EstadoForm, change ajustes-formularios-fechas D-8), else 303 back to the detail page. The query of the form's
// action URL (the list's estado/origen/page) is carried into the redirect so Volver keeps it.

export type PanelEnv = AccessEnv & Pick<CloudflareEnv, "DB">;

export async function handleEstadoPost(req: Request, id: string, env: PanelEnv, deps: AccessDeps): Promise<Response> {
  const denied = await guardPanelRequest(req, env, deps);
  if (denied) return denied;
  if (req.method !== "POST") return json(405, { error: "method" });
  if (!sameOrigin(req)) return json(403, { error: "origin" });

  const raw = await readBody(req);
  if (raw === null) return json(413, { error: "too_large" });
  const estado = new URLSearchParams(raw).get("estado");
  if (!isEstado(estado)) return json(400, { error: "validation", fields: { estado: "invalid" } });
  if (!SOLICITUD_ID_RE.test(id)) return json(404, { error: "not_found" });
  if (!env.DB) return json(503, { error: "unavailable" });

  let updated: boolean;
  try {
    updated = await updateEstado(getDb(env.DB), id, estado);
  } catch (err) {
    console.error(`panel: estado update failed for ${id}: ${safeErrorSummary(err)}`);
    return json(500, { error: "storage" });
  }
  if (!updated) return json(404, { error: "not_found" });

  // The client EstadoForm (change ajustes-formularios-fechas D-8) asks for JSON through enviarPanel;
  // the no-JS form post keeps the 303 back to the detail. Same headers as `json()`; built here because
  // `ApiSuccess` (http.ts) is a shared union this route does not widen.
  if ((req.headers.get("accept") ?? "").includes("application/json")) {
    return new Response(JSON.stringify({ id, estado }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  }

  const url = new URL(req.url);
  const location = new URL(`/panel/solicitudes/${encodeURIComponent(id)}${url.search}`, url.origin).toString();
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
