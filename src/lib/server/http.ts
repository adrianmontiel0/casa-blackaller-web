// HTTP helpers of the public write endpoint (RD-11: extends `json`, `sameOrigin` and
// `MAX_BODY_BYTES` of T/src/lib/server/reservations.ts). Every response is no-store and noindex.
import type { Choque } from "@/lib/validation/bloqueo";
import type { SyncDetalle } from "@/lib/validation/calendario";
import type { FieldErrors } from "@/lib/validation/solicitud";

export const MAX_BODY_BYTES = 16 * 1024;

/**
 * `{ id }` of a created inquiry; `{ disponible }` of GET /api/disponibilidad (design D-8, AD-15) and
 * `{ ocupadas }` of its nights mode (`?desde&hasta`, change ajustes-formularios-fechas design D-5).
 */
export type ApiSuccess =
  | { id: string }
  | { disponible: boolean }
  | { ocupadas: string[] }
  /** 200 of POST /api/stripe/webhook (change pago-propuesta, design D-9): Stripe stops retrying. */
  | { recibido: true };
/**
 * Every error body. `read_only`, `no_url`, `sync_superseded` and `sync_failed` are the calendar
 * cores' (design D-7 "Shared response types"; owned by task 1.5 so no later task edits this union).
 */
export type ApiError =
  | { error: "validation"; fields: FieldErrors }
  | { error: "sync_failed"; detalle: SyncDetalle }
  /**
   * 409 of the proposal writes on occupied nights (change propuesta-documento-anticipo, design D-6):
   * the field is `llegada` for create / save and `fechas` for confirm / reactivate.
   */
  | { error: "ocupada"; fields: { llegada: "ocupada" } | { fechas: "ocupada" }; choques: Choque[] }
  | {
      error:
        | "method"
        | "origin"
        | "too_large"
        | "invalid_json"
        | "unavailable"
        | "turnstile"
        | "storage"
        | "unauthorized"
        | "forbidden"
        | "not_found"
        | "in_use"
        | "read_only"
        | "no_url"
        | "sync_superseded"
        /** 400 of POST /api/stripe/webhook: missing, malformed, stale or wrong Stripe-Signature. */
        | "signature";
    };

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
