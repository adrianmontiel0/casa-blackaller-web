import { getDb, type Db } from "@/db/client";
import { createPropuesta, duplicatePropuesta, getPropuestaById, setActiva, updatePropuesta, type PropuestaRef } from "@/db/propuestas";
import { PROPUESTA_LIMITS, parsePropuesta } from "@/lib/validation/propuesta";
import { guardPanelRequest, type AccessDeps } from "./access";
import { siteUrlOf } from "./env";
import { json, readBody, sameOrigin } from "./http";
import type { PanelEnv } from "./panel-solicitudes";
import { safeErrorSummary } from "./log";

// Panel proposal mutations (task 8.2; RD-11 pipeline pattern). JSON in, JSON out, for the client
// PropuestaForm and list buttons. Order for each handler: Access guard (401/403) · same origin (403)
// · body size (413) · JSON (400) · validation (400) · id (404) · DB binding (503) · D1 (500 / 404).
//   POST /panel/propuestas/crear           body PropuestaInput  → 200 {id, slug, url}   (RD-48)
//   POST /panel/propuestas/[id]            body PropuestaInput  → 200 {id, slug, url}
//   POST /panel/propuestas/[id]/duplicar   body ignored         → 200 {id, slug, url} (the copy)
//   POST /panel/propuestas/[id]/activa     body {activa: bool}  → 200 {id, activa}
// `url` is the absolute public page `<NEXT_PUBLIC_SITE_URL>/<idioma>/p/<slug>`.

/**
 * Body cap of the proposal routes (8.2 round 2). PROPUESTA_LIMITS allows about 270 000 characters
 * of content (60 days x 4 200, 50 conceptos, incluye / no incluye, grupo), plus JSON overhead and
 * multi-byte UTF-8: 512 KiB covers a maximal valid proposal. The 16 KiB inquiry cap stays for
 * /api/solicitud and the estado form.
 */
const MAX_CONTENT_CHARS =
  PROPUESTA_LIMITS.dias * (PROPUESTA_LIMITS.titulo + PROPUESTA_LIMITS.texto) +
  PROPUESTA_LIMITS.conceptos * (PROPUESTA_LIMITS.concepto + 40) +
  2 * PROPUESTA_LIMITS.incluye +
  PROPUESTA_LIMITS.grupo;
export const PROPUESTA_MAX_BODY_BYTES = 512 * 1024;
if (MAX_CONTENT_CHARS > PROPUESTA_MAX_BODY_BYTES) throw new Error("PROPUESTA_MAX_BODY_BYTES is below the content limits");

export type ProposalEnv = PanelEnv & Pick<CloudflareEnv, "NEXT_PUBLIC_SITE_URL">;
export type ProposalDeps = AccessDeps;

type Ok = Record<string, unknown>;
const ok = (body: Ok) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });

/** Steps shared by every mutation up to the parsed JSON body (or the error response). */
async function preamble(req: Request, env: ProposalEnv, deps: ProposalDeps): Promise<{ body: unknown } | Response> {
  const denied = await guardPanelRequest(req, env, deps);
  if (denied) return denied;
  if (req.method !== "POST") return json(405, { error: "method" });
  if (!sameOrigin(req)) return json(403, { error: "origin" });
  const raw = await readBody(req, PROPUESTA_MAX_BODY_BYTES);
  if (raw === null) return json(413, { error: "too_large" });
  if (raw.trim() === "") return { body: {} };
  try {
    return { body: JSON.parse(raw) as unknown };
  } catch {
    return json(400, { error: "invalid_json" });
  }
}

const parseId = (raw: string) => (/^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : null);

async function withDb(env: ProposalEnv, op: (db: Db) => Promise<Response>): Promise<Response> {
  if (!env.DB) return json(503, { error: "unavailable" });
  try {
    return await op(getDb(env.DB));
  } catch (err) {
    console.error(`panel propuestas: D1 failure: ${safeErrorSummary(err)}`);
    return json(500, { error: "storage" });
  }
}

async function refBody(db: Db, env: ProposalEnv, ref: PropuestaRef): Promise<Ok> {
  const p = await getPropuestaById(db, ref.id);
  return { id: ref.id, slug: ref.slug, url: `${siteUrlOf(env)}/${p?.idioma ?? "es"}/p/${ref.slug}` };
}

export async function handlePropuestaCreate(req: Request, env: ProposalEnv, deps: ProposalDeps): Promise<Response> {
  const pre = await preamble(req, env, deps);
  if (pre instanceof Response) return pre;
  const parsed = parsePropuesta(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  return withDb(env, async (db) => ok(await refBody(db, env, await createPropuesta(db, parsed.data, new Date()))));
}

export async function handlePropuestaUpdate(req: Request, rawId: string, env: ProposalEnv, deps: ProposalDeps): Promise<Response> {
  const pre = await preamble(req, env, deps);
  if (pre instanceof Response) return pre;
  const parsed = parsePropuesta(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  const id = parseId(rawId);
  if (id === null) return json(404, { error: "not_found" });
  return withDb(env, async (db) => {
    if (!(await updatePropuesta(db, id, parsed.data, new Date()))) return json(404, { error: "not_found" });
    const p = await getPropuestaById(db, id);
    return ok(await refBody(db, env, { id, slug: p?.slug ?? "" }));
  });
}

export async function handlePropuestaDuplicate(req: Request, rawId: string, env: ProposalEnv, deps: ProposalDeps): Promise<Response> {
  const pre = await preamble(req, env, deps);
  if (pre instanceof Response) return pre;
  const id = parseId(rawId);
  if (id === null) return json(404, { error: "not_found" });
  return withDb(env, async (db) => {
    const copy = await duplicatePropuesta(db, id, new Date());
    return copy ? ok(await refBody(db, env, copy)) : json(404, { error: "not_found" });
  });
}

export async function handlePropuestaActiva(req: Request, rawId: string, env: ProposalEnv, deps: ProposalDeps): Promise<Response> {
  const pre = await preamble(req, env, deps);
  if (pre instanceof Response) return pre;
  const activa = (pre.body as { activa?: unknown } | null)?.activa;
  if (typeof activa !== "boolean") return json(400, { error: "validation", fields: { activa: "invalid" } });
  const id = parseId(rawId);
  if (id === null) return json(404, { error: "not_found" });
  return withDb(env, async (db) =>
    (await setActiva(db, id, activa, new Date())) ? ok({ id, activa }) : json(404, { error: "not_found" }),
  );
}
