import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers as requestHeaders } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import { json } from "./http";
import { safeErrorSummary } from "./log";

// Cloudflare Access guard for /panel/** (RD-26, OQ-24). Verifies the `Cf-Access-Jwt-Assertion`
// header as an RS256 JWT with WebCrypto against https://<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs
// (fetched through an injected fetch, cached per isolate), checking aud, iss, exp and nbf.
// Missing header → 401; anything invalid → 403; misconfiguration fails closed (403).
// The dev bypass applies only when ACCESS_DEV_BYPASS=1 AND SITE_ENV is exactly "development" (RD-49:
// preview is a deployed environment; unset counts as production). exp/nbf allow 60 s of clock skew.

export const ACCESS_HEADER = "Cf-Access-Jwt-Assertion";

export type AccessEnv = Pick<CloudflareEnv, "ACCESS_TEAM_DOMAIN" | "ACCESS_AUD" | "ACCESS_DEV_BYPASS" | "SITE_ENV">;
export type AccessDeps = { fetch: typeof fetch; now?: () => Date };

export type AccessGranted = { ok: true; /** Access identity, null under the dev bypass. */ email: string | null; bypass: boolean };
export type AccessDenied = { ok: false; status: 401 | 403; reason: string };
export type AccessResult = AccessGranted | AccessDenied;

const deny = (status: 401 | 403, reason: string): AccessDenied => ({ ok: false, status, reason });

/** The only SITE_ENV in which ACCESS_DEV_BYPASS=1 is honoured (RD-49). */
export const BYPASS_SITE_ENV = "development";
/** Tolerated clock skew between Cloudflare Access and this Worker, in seconds. */
export const CLOCK_SKEW_S = 60;

/**
 * Certs cache per isolate, per team domain: refreshed after an hour, or forced by an unknown kid
 * (key rotation) at most once per 5 minutes, so tokens with made-up kids cannot drive a refetch
 * per request.
 */
const CERTS_TTL_MS = 60 * 60 * 1000;
const FORCED_REFETCH_MIN_MS = 5 * 60 * 1000;
const certsCache = new Map<string, { keys: JsonWebKey[]; fetchedAt: number }>();
const lastForcedRefetch = new Map<string, number>();

function b64urlToBytes(segment: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*$/.test(segment)) throw new Error("not base64url");
  const b64 = segment.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(segment.length / 4) * 4, "=");
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const decodeJson = (segment: string): unknown => JSON.parse(new TextDecoder().decode(b64urlToBytes(segment)));
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

async function loadCerts(domain: string, deps: AccessDeps, nowMs: number, force: boolean): Promise<JsonWebKey[] | null> {
  const cached = certsCache.get(domain);
  if (cached && !force && nowMs - cached.fetchedAt < CERTS_TTL_MS) return cached.keys;
  try {
    const res = await deps.fetch(`https://${domain}/cdn-cgi/access/certs`);
    if (!res.ok) return null;
    const body = (await res.json()) as { keys?: unknown };
    if (!Array.isArray(body.keys)) return null;
    const keys = body.keys.filter(isRecord) as JsonWebKey[];
    certsCache.set(domain, { keys, fetchedAt: nowMs });
    return keys;
  } catch {
    return null;
  }
}

/** Verify the Access JWT of a request (pure apart from deps.fetch). */
export async function verifyAccess(headers: Headers, env: AccessEnv, deps: AccessDeps): Promise<AccessResult> {
  if (env.ACCESS_DEV_BYPASS === "1" && env.SITE_ENV === BYPASS_SITE_ENV) return { ok: true, email: null, bypass: true };

  const token = headers.get(ACCESS_HEADER);
  if (!token) return deny(401, "missing");
  const domain = env.ACCESS_TEAM_DOMAIN;
  const audience = env.ACCESS_AUD;
  if (!domain || !audience) return deny(403, "not_configured");

  const parts = token.split(".");
  if (parts.length !== 3) return deny(403, "malformed");
  const [h64, p64, s64] = parts as [string, string, string];
  let header: unknown;
  let payload: unknown;
  let signature: Uint8Array<ArrayBuffer>;
  try {
    header = decodeJson(h64);
    payload = decodeJson(p64);
    signature = b64urlToBytes(s64);
  } catch {
    return deny(403, "malformed");
  }
  if (!isRecord(header) || !isRecord(payload)) return deny(403, "malformed");
  if (header["alg"] !== "RS256" || typeof header["kid"] !== "string") return deny(403, "alg");
  const kid = header["kid"];

  const nowMs = (deps.now ?? (() => new Date()))().getTime();
  let keys = await loadCerts(domain, deps, nowMs, false);
  let jwk = keys?.find((k) => (k as { kid?: unknown }).kid === kid);
  const lastForced = lastForcedRefetch.get(domain);
  if (keys && !jwk && (lastForced === undefined || nowMs - lastForced >= FORCED_REFETCH_MIN_MS)) {
    lastForcedRefetch.set(domain, nowMs);
    keys = await loadCerts(domain, deps, nowMs, true);
    jwk = keys?.find((k) => (k as { kid?: unknown }).kid === kid);
  }
  if (!keys) return deny(403, "certs_unavailable");
  if (!jwk) return deny(403, "unknown_kid");

  let valid = false;
  try {
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, new TextEncoder().encode(`${h64}.${p64}`));
  } catch {
    valid = false;
  }
  if (!valid) return deny(403, "signature");

  const nowS = Math.floor(nowMs / 1000);
  const aud = payload["aud"];
  const audOk = Array.isArray(aud) ? aud.includes(audience) : aud === audience;
  if (!audOk) return deny(403, "aud");
  if (payload["iss"] !== `https://${domain}`) return deny(403, "iss");
  const exp = payload["exp"];
  if (typeof exp !== "number" || exp + CLOCK_SKEW_S <= nowS) return deny(403, "exp");
  const nbf = payload["nbf"];
  if (nbf !== undefined && (typeof nbf !== "number" || nbf - CLOCK_SKEW_S > nowS)) return deny(403, "nbf");

  const email = typeof payload["email"] === "string" ? payload["email"] : null;
  return { ok: true, email, bypass: false };
}

/**
 * Guard for panel route handlers: null when access is granted, otherwise the JSON 401/403 response
 * (no-store, noindex) to return as-is. Call it before reading the body or touching D1.
 */
export async function guardPanelRequest(req: Request, env: AccessEnv, deps: AccessDeps): Promise<Response | null> {
  const result = await verifyAccess(req.headers, env, deps);
  if (result.ok) return null;
  return json(result.status, { error: result.status === 401 ? "unauthorized" : "forbidden" });
}

/**
 * Guard for panel pages and layouts (server components). Returns the granted access, or interrupts
 * rendering with Next's unauthorized() (401) / forbidden() (403) (experimental.authInterrupts).
 */
export async function requirePanelAccess(): Promise<AccessGranted> {
  let env: AccessEnv = {};
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    console.error(`panel: no Cloudflare context: ${safeErrorSummary(err)}`);
  }
  const result = await verifyAccess(await requestHeaders(), env, { fetch: (input, init) => fetch(input, init) });
  if (!result.ok) {
    if (result.status === 401) unauthorized();
    forbidden();
  }
  return result;
}

/** Test hook: forget cached certs. */
export function clearAccessCertsCache(): void {
  certsCache.clear();
  lastForcedRefetch.clear();
}
