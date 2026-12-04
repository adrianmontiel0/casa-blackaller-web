// Stripe over plain fetch and Web Crypto (change pago-propuesta, design D-9, D-10; pattern of
// turnstile.ts / anthropic.ts: no Node SDK in the Worker). Two pieces:
//   - crearSesionCheckout: POST /v1/checkout/sessions, form-encoded, Bearer STRIPE_SECRET_KEY, with an
//     Idempotency-Key, and the body built by parametrosCheckout (pure, unit-tested).
//   - verificarFirmaStripe: the `Stripe-Signature` check of the webhook (t=…, v1=…): HMAC-SHA256 of
//     "<t>.<raw body>" keyed with STRIPE_WEBHOOK_SECRET, compared in constant time against every v1,
//     with a 300 s tolerance on the timestamp.
// Nothing here logs: the callers log only status codes and Stripe's error type / code, never a key,
// a signature or a payload.

import type { Locale } from "@/i18n/config";

export const STRIPE_API_DEFAULT = "https://api.stripe.com";
/** Seconds a signed webhook stays acceptable (Stripe's own default). */
export const TOLERANCIA_FIRMA_S = 300;

/**
 * Base URL of the Stripe API. STRIPE_API_BASE (a local stand-in for the Playwright suite) is honoured
 * ONLY with SITE_ENV=development; preview and production always talk to api.stripe.com.
 */
export function stripeApiBase(env: { STRIPE_API_BASE?: string | undefined; SITE_ENV?: string | undefined }): string {
  const base = env.STRIPE_API_BASE?.trim();
  if (env.SITE_ENV === "development" && base && /^https?:\/\//.test(base)) return base.replace(/\/+$/, "");
  return STRIPE_API_DEFAULT;
}

export type DatosCheckout = {
  propuestaId: number;
  folio: string;
  /** Anticipo in integer centavos of MXN, computed on the server. */
  centavos: number;
  /** Route language: Checkout's locale and the page Stripe returns to. */
  lang: Locale;
  /** Absolute page of the proposal, `<origin>/<lang>/p/<slug>` (no query). */
  pagina: string;
};

/** Checkout's `locale` for each site language. */
const LOCALE_CHECKOUT: Record<Locale, string> = { es: "es", en: "en", fr: "fr", de: "de" };

/**
 * The form body of the Checkout Session (design D-10): one card-only MXN line "Anticipo propuesta
 * <folio>" for the anticipo, the proposal id and folio as metadata and client_reference_id, and the
 * return URLs ?pago=ok / ?pago=cancelado on the same proposal page.
 */
export function parametrosCheckout(d: DatosCheckout): URLSearchParams {
  if (!Number.isSafeInteger(d.centavos) || d.centavos < 1) throw new Error("parametrosCheckout: expected a positive integer amount");
  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("payment_method_types[0]", "card");
  p.set("line_items[0][quantity]", "1");
  p.set("line_items[0][price_data][currency]", "mxn");
  p.set("line_items[0][price_data][unit_amount]", String(d.centavos));
  p.set("line_items[0][price_data][product_data][name]", `Anticipo propuesta ${d.folio}`);
  p.set("metadata[propuesta_id]", String(d.propuestaId));
  p.set("metadata[folio]", d.folio);
  p.set("client_reference_id", String(d.propuestaId));
  p.set("locale", LOCALE_CHECKOUT[d.lang]);
  p.set("success_url", `${d.pagina}?pago=ok`);
  p.set("cancel_url", `${d.pagina}?pago=cancelado`);
  return p;
}

export type SesionCheckout = { ok: true; id: string; url: string } | { ok: false; status: number; detalle: string };

/** Creates the session; any failure (network, non-2xx, a body without an https url) is `ok: false`. */
export async function crearSesionCheckout(
  fetchFn: typeof fetch,
  base: string,
  secretKey: string,
  params: URLSearchParams,
  idempotencyKey: string,
): Promise<SesionCheckout> {
  let res: Response;
  try {
    res = await fetchFn(`${base}/v1/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": idempotencyKey,
      },
      body: params.toString(),
    });
  } catch (err) {
    return { ok: false, status: 0, detalle: err instanceof Error ? err.name : "network" };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const b = (body ?? {}) as { id?: unknown; url?: unknown; error?: { type?: unknown; code?: unknown } };
  if (!res.ok) {
    // Only Stripe's error type and code: its message can echo request values.
    const tipo = typeof b.error?.type === "string" ? b.error.type : "unknown";
    const codigo = typeof b.error?.code === "string" ? b.error.code : "";
    return { ok: false, status: res.status, detalle: codigo ? `${tipo}/${codigo}` : tipo };
  }
  if (typeof b.id !== "string" || typeof b.url !== "string" || !b.url.startsWith("https://checkout.stripe.com/")) {
    return { ok: false, status: res.status, detalle: "respuesta_sin_url" };
  }
  return { ok: true, id: b.id, url: b.url };
}

const HEX = /^[0-9a-f]{64}$/;

/** Constant-time comparison of two equal-length lowercase hex strings. */
function igualesTiempoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let k = 0; k < a.length; k++) diff |= a.charCodeAt(k) ^ b.charCodeAt(k);
  return diff === 0;
}

async function hmacHex(secret: string, mensaje: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(mensaje)));
  return Array.from(firma, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** `t=…,v1=…,v1=…,v0=…` → the timestamp and every v1 signature (other schemes are ignored). */
export function leerEncabezadoFirma(header: string): { t: number; v1: string[] } | null {
  let t: number | null = null;
  const v1: string[] = [];
  for (const parte of header.split(",")) {
    const i = parte.indexOf("=");
    if (i < 1) continue;
    const k = parte.slice(0, i).trim();
    const v = parte.slice(i + 1).trim();
    if (k === "t" && /^\d{1,12}$/.test(v)) t = Number(v);
    else if (k === "v1") v1.push(v.toLowerCase());
  }
  return t === null || v1.length === 0 ? null : { t, v1 };
}

/**
 * True when `header` (the Stripe-Signature value) signs `payload` (the raw body, unparsed) with
 * `secret`, and its timestamp is within `tolerancia` seconds of `ahoraS` (either side). Any v1 may
 * match (Stripe sends several while a secret is being rolled).
 */
export async function verificarFirmaStripe(
  payload: string,
  header: string | null,
  secret: string,
  ahoraS: number,
  tolerancia = TOLERANCIA_FIRMA_S,
): Promise<boolean> {
  if (!header || !secret) return false;
  const leido = leerEncabezadoFirma(header);
  if (!leido) return false;
  if (Math.abs(ahoraS - leido.t) > tolerancia) return false;
  const esperada = await hmacHex(secret, `${leido.t}.${payload}`);
  let valida = false;
  // Every candidate is compared (no early exit), each in constant time.
  for (const v of leido.v1) if (HEX.test(v) && igualesTiempoConstante(v, esperada)) valida = true;
  return valida;
}

/** The Stripe-Signature header for `payload` at `t` (test helper of the suites; same HMAC as above). */
export async function firmarStripe(payload: string, secret: string, t: number): Promise<string> {
  return `t=${t},v1=${await hmacHex(secret, `${t}.${payload}`)}`;
}
