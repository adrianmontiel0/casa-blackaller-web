import type { Db } from "@/db/client";
import { createPropuesta, duplicatePropuesta, getPropuestaById, setActiva, setConfirmada, updatePropuesta, type PropuestaRef } from "@/db/propuestas";
import type { Exclusiones } from "@/db/bloqueos";
import { PROPUESTA_LIMITS, parsePropuesta } from "@/lib/validation/propuesta";
import type { AccessDeps } from "./access";
import { confirmarPropuesta } from "./confirmacion";
import { choquesDePropuesta } from "./disponibilidad";
import { siteUrlOf } from "./env";
import { json } from "./http";
import { PANEL_MAX_BODY_BYTES, ok, parseId, preamble as panelPreamble, withDb as panelWithDb } from "./panel-http";
import type { PanelEnv } from "./panel-solicitudes";

// Panel proposal mutations (task 8.2; RD-11 pipeline pattern). JSON in, JSON out, for the client
// PropuestaForm and list buttons. Order for each handler: Access guard (401/403) · same origin (403)
// · body size (413) · JSON (400) · validation (400) · id (404) · DB binding (503) · D1 (500 / 404).
//   POST /panel/propuestas/crear           body PropuestaInput  → 200 {id, slug, url}   (RD-48)
//   POST /panel/propuestas/[id]            body PropuestaInput  → 200 {id, slug, url}
//   POST /panel/propuestas/[id]/duplicar   body ignored         → 200 {id, slug, url} (the copy)
//   POST /panel/propuestas/[id]/activa     body {activa: bool}  → 200 {id, activa}
//   POST /panel/propuestas/[id]/confirmada body {confirmada: bool} → 200 {id, confirmada} (adm-2.6)
// `url` is the absolute public page `<NEXT_PUBLIC_SITE_URL>/<idioma>/p/<slug>`.
// Occupied nights (change propuesta-documento-anticipo, design D-5, D-6): create, save, confirm
// (`confirmada: true`) and reactivate (`activa: true`) answer 409 {error:"ocupada", fields, choques}
// and write nothing when a night of the proposal's range is taken by a manual block, an Airbnb event
// or another confirmed proposal. The check runs after validation and the id (a 400 / 404 comes
// first) and before the write; save / confirm / reactivate exclude the proposal's own block and
// Airbnb's echo of it. Unconfirm, deactivate and duplicate are never checked.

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

// The shared helpers live in ./panel-http (design D-7, AD-10). Proposal routes stay POST-only with
// their 512 KiB cap, and keep their log prefix, so their behaviour is unchanged.
const preamble = (req: Request, env: ProposalEnv, deps: ProposalDeps) =>
  panelPreamble(req, env, deps, { metodos: ["POST"], maxBytes: PROPUESTA_MAX_BODY_BYTES });
const withDb = (env: ProposalEnv, op: (db: Db) => Promise<Response>) => panelWithDb(env, op, "panel propuestas");

/** The 409 of an occupied range, or null when every night is free. */
async function ocupada(db: Db, rango: { llegada: string; salida: string }, campo: "llegada" | "fechas", ex: Exclusiones = {}): Promise<Response | null> {
  const choques = await choquesDePropuesta(db, rango, ex);
  if (choques.length === 0) return null;
  return json(409, { error: "ocupada", fields: campo === "llegada" ? { llegada: "ocupada" } : { fechas: "ocupada" }, choques });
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
  return withDb(env, async (db) => {
    const refusal = await ocupada(db, parsed.data.fechas, "llegada");
    if (refusal) return refusal;
    return ok(await refBody(db, env, await createPropuesta(db, parsed.data, new Date())));
  });
}

export async function handlePropuestaUpdate(req: Request, rawId: string, env: ProposalEnv, deps: ProposalDeps): Promise<Response> {
  const pre = await preamble(req, env, deps);
  if (pre instanceof Response) return pre;
  const parsed = parsePropuesta(pre.body);
  if (!parsed.ok) return json(400, { error: "validation", fields: parsed.fields });
  const id = parseId(rawId);
  if (id === null) return json(404, { error: "not_found" });
  return withDb(env, async (db) => {
    const refusal = await ocupada(db, parsed.data.fechas, "llegada", { excluirPropuestaId: id });
    // An unknown id answers its 404, never a 409 (the existence read only runs on a clash).
    if (refusal) return (await getPropuestaById(db, id)) ? refusal : json(404, { error: "not_found" });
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
  return withDb(env, async (db) => {
    if (activa) {
      // Reactivating re-publishes the proposal with its prices: its stored dates must be free.
      const p = await getPropuestaById(db, id);
      if (!p) return json(404, { error: "not_found" });
      // Already active: a repeated activa:true is a no-op and is never refused.
      if (!p.activa && p.fechas) {
        const refusal = await ocupada(db, p.fechas, "fechas", { excluirPropuestaId: id });
        if (refusal) return refusal;
      }
    }
    return (await setActiva(db, id, activa, new Date())) ? ok({ id, activa }) : json(404, { error: "not_found" });
  });
}

/**
 * "Confirmar reserva" / "Quitar confirmación" (task adm-2.6; design D-1, D-7). Idempotent: repeating
 * either value answers 200 with no further change (setConfirmada upserts the one proposal block, and
 * the unconfirm releases the freed nights, D-17). A dateless proposal cannot be confirmed: 400
 * `{fields:{fechas:"required"}}`. Unknown id → 404. Confirming over occupied nights → 409 `ocupada`
 * (design D-5); unconfirming is never checked.
 */
export async function handlePropuestaConfirmada(req: Request, rawId: string, env: ProposalEnv, deps: ProposalDeps): Promise<Response> {
  // A new panel core: the 16 KiB panel cap (design D-7), not the 512 KiB proposal-content cap.
  const pre = await panelPreamble(req, env, deps, { metodos: ["POST"], maxBytes: PANEL_MAX_BODY_BYTES });
  if (pre instanceof Response) return pre;
  const confirmada = (pre.body as { confirmada?: unknown } | null)?.confirmada;
  if (typeof confirmada !== "boolean") return json(400, { error: "validation", fields: { confirmada: "invalid" } });
  const id = parseId(rawId);
  if (id === null) return json(404, { error: "not_found" });
  return withDb(env, async (db) => {
    const now = (deps.now ?? (() => new Date()))();
    if (confirmada) {
      // The shared confirmation write (change pago-propuesta, design D-9): the Stripe webhook runs the
      // same checks and the same batch.
      const c = await confirmarPropuesta(db, id, now);
      if (c.resultado === "not_found") return json(404, { error: "not_found" });
      if (c.resultado === "sin_fechas") return json(400, { error: "validation", fields: { fechas: "required" } });
      if (c.resultado === "ocupada") return json(409, { error: "ocupada", fields: { fechas: "ocupada" }, choques: c.choques });
      return ok({ id, confirmada });
    }
    const r = await setConfirmada(db, id, confirmada, now);
    if (r === "not_found") return json(404, { error: "not_found" });
    if (r === "sin_fechas") return json(400, { error: "validation", fields: { fechas: "required" } });
    return ok({ id, confirmada });
  });
}
