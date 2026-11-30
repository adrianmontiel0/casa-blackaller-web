// HTTP helpers of the public write endpoint (RD-11: extends `json`, `sameOrigin` and
// `MAX_BODY_BYTES` of T/src/lib/server/reservations.ts). Every response is no-store and noindex.
import type { FieldErrors } from "@/lib/validation/solicitud";

export const MAX_BODY_BYTES = 16 * 1024;

export type ApiSuccess = { id: string };
export type ApiError =
  | { error: "validation"; fields: FieldErrors }
  | { error: "method" | "origin" | "too_large" | "invalid_json" | "unavailable" | "turnstile" | "storage" | "unauthorized" | "forbidden" | "not_found" };

export function json(status: number, body: ApiSuccess | ApiError): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

/**
 * Browsers always send Origin on a fetch POST; it must name this host. A missing Origin (or the
 * opaque "null") is refused: the endpoint has no non-browser callers.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}

/**
 * The body as text, or null when it is larger than `maxBytes` (declared or actual). The default is
 * the 16 KiB of the public inquiry and the panel estado form; the proposal routes pass their own.
 */
export async function readBody(req: Request, maxBytes: number = MAX_BODY_BYTES): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes) return null;
  const raw = await req.text();
  return new TextEncoder().encode(raw).length > maxBytes ? null : raw;
}
