import { getDb, type Db } from "@/db/client";
import { guardPanelRequest, type AccessDeps, type AccessEnv } from "./access";
import { json, readBody, sameOrigin } from "./http";
import { safeErrorSummary } from "./log";

// Shared steps of every panel JSON mutation core (design D-7, AD-10): moved out of
// panel-propuestas.ts so the proposal, calendar, review and Airbnb cores share ONE guard-first order:
//   Access guard (401/403) · method allow-list (405) · same origin (403, DELETE too) · body cap (413)
//   · JSON (400 invalid_json) — then each core: validation (400) · id (404) · DB binding (503) · D1 (500).
// The proposal callers pass ["POST"] and their 512 KiB cap, so their behaviour is unchanged.

/** Body cap of the new panel cores (calendar, reviews, Airbnb). */
export const PANEL_MAX_BODY_BYTES = 16 * 1024;

export type PanelMetodo = "POST" | "DELETE";
export type PreambleOpciones = { metodos: readonly PanelMetodo[]; maxBytes: number };

/**
 * Steps shared by every mutation up to the parsed JSON body (or the error response). An empty body
 * (a bodiless DELETE included) is `{ body: {} }`, which DELETE cores ignore.
 */
export async function preamble(
  req: Request,
  env: AccessEnv,
  deps: AccessDeps,
  { metodos, maxBytes }: PreambleOpciones,
): Promise<{ body: unknown } | Response> {
  const denied = await guardPanelRequest(req, env, deps);
  if (denied) return denied;
  if (!(metodos as readonly string[]).includes(req.method)) return json(405, { error: "method" });
  if (!sameOrigin(req)) return json(403, { error: "origin" });
  const raw = await readBody(req, maxBytes);
  if (raw === null) return json(413, { error: "too_large" });
  if (raw.trim() === "") return { body: {} };
  try {
    return { body: JSON.parse(raw) as unknown };
  } catch {
    return json(400, { error: "invalid_json" });
  }
}

/** A panel success body: 200 JSON, no-store, noindex. */
export const ok = (body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });

/** A route id segment: a positive integer without leading zeros (at most 16 digits), else null. */
export const parseId = (raw: string): number | null => (/^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : null);

/**
 * Runs `op` on the Drizzle client: 503 `unavailable` without a DB binding, 500 `storage` on any D1
 * failure, logged as `<contexto>: D1 failure: <safeErrorSummary>` (never a submitted value, RD-53).
 */
export async function withDb(
  env: Pick<CloudflareEnv, "DB">,
  op: (db: Db) => Promise<Response>,
  contexto = "panel",
): Promise<Response> {
  if (!env.DB) return json(503, { error: "unavailable" });
  try {
    return await op(getDb(env.DB));
  } catch (err) {
    console.error(`${contexto}: D1 failure: ${safeErrorSummary(err)}`);
    return json(500, { error: "storage" });
  }
}
