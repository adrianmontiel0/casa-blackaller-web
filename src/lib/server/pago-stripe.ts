import { eq, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { getPropuestaById, getPropuestaBySlug } from "@/db/propuestas";
import { pagos_stripe, type Propuesta } from "@/db/schema";
import { isLocale, type Locale } from "@/i18n/config";
import { folioPropuesta, puedePagarConTarjeta, stripeConfigurado, type ResultadoPagoStripe } from "@/lib/pago";
import { isPropuestaPublic, montosAnticipo } from "@/lib/validation/propuesta";
import { confirmarPropuesta } from "./confirmacion";
import { json, readBody, sameOrigin } from "./http";
import { safeErrorSummary } from "./log";
import { crearSesionCheckout, parametrosCheckout, stripeApiBase, verificarFirmaStripe } from "./stripe";

// Card payment of a proposal's anticipo (Run 4 item 8; change pago-propuesta, design D-9, D-10).
//
// POST /api/propuestas/[slug]/pago — the "Pagar anticipo con tarjeta" form (field `lang`). Order:
//   method (405) · same origin (403) · body size (413) · slug (404) · DB binding (303 ?pago=error)
//   · the button's predicate re-checked here (Stripe configured, vigente, not confirmada, anticipo > 0
//   in MXN; otherwise 303 ?pago=error) · Checkout Session via fetch (failure → 303 ?pago=error)
//   · 303 to the session's url. The amount is computed here from the stored total and anticipo_pct,
//   never read from the request. ?pago=ok only shows a "being processed" notice: it never confirms.
//
// POST /api/stripe/webhook — Stripe's notification. Order: method (405) · secret and DB (503) ·
//   body size (413) · Stripe-Signature (400 `signature`) · JSON (400) · event type (anything but a
//   paid checkout.session.completed → 200, nothing written) · repeated event or session (200 no-op)
//   · amount and currency against the CURRENT anticipo · confirmation through the shared
//   confirmarPropuesta, with the `pagos_stripe` row in the SAME D1 batch. Every outcome that is not a
//   confirmation is still recorded in `pagos_stripe` (resultado) and answered 200, so Stripe stops
//   retrying and the owner keeps the trace; a D1 failure answers 500 and Stripe retries.
// Logs carry the event id, its type, the proposal id and the outcome; never a key, a signature, an
// email or the payload.

export type PagoEnv = Pick<CloudflareEnv, "DB" | "STRIPE_SECRET_KEY" | "STRIPE_WEBHOOK_SECRET" | "STRIPE_API_BASE" | "SITE_ENV">;
export type PagoDeps = { fetch: typeof fetch; now?: () => Date };

/** Webhook body cap: a checkout.session.completed event is a few KiB. */
export const WEBHOOK_MAX_BODY_BYTES = 256 * 1024;

const sinCache = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } as const;

/** 303 See Other: the browser follows with a GET. */
const verOtro = (location: string) => new Response(null, { status: 303, headers: { Location: location, ...sinCache } });

/** The form field `lang` when it is a site language. */
function langDelFormulario(raw: string, tipo: string | null): Locale | null {
  if (!tipo?.toLowerCase().startsWith("application/x-www-form-urlencoded")) return null;
  const lang = new URLSearchParams(raw).get("lang");
  return lang && isLocale(lang) ? lang : null;
}

/** Same Idempotency-Key within one hour for the same proposal, amount, language and edit: a double
 *  submit gets the same session; the next hour (or any edit) gets a fresh one. */
const claveIdempotencia = (p: Propuesta, centavos: number, lang: Locale, ahora: Date) =>
  `cb-pago-${p.id}-${centavos}-${lang}-${Date.parse(p.actualizado_en)}-${Math.floor(ahora.getTime() / 3_600_000)}`;

export async function handlePagoCheckout(req: Request, rawSlug: string, env: PagoEnv, deps: PagoDeps): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "method" });
  if (!sameOrigin(req)) return json(403, { error: "origin" });
  const raw = await readBody(req);
  if (raw === null) return json(413, { error: "too_large" });
  let slug: string;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    return json(404, { error: "not_found" });
  }
  const origen = new URL(req.url).origin;
  const langForm = langDelFormulario(raw, req.headers.get("content-type"));
  const pagina = (lang: Locale) => `${origen}/${lang}/p/${encodeURIComponent(slug)}`;
  if (!env.DB) {
    console.error("pago: no DB binding");
    return verOtro(`${pagina(langForm ?? "es")}?pago=error`);
  }
  let p: Propuesta | null;
  try {
    p = await getPropuestaBySlug(getDb(env.DB), slug);
  } catch (err) {
    console.error(`pago: D1 failure: ${safeErrorSummary(err)}`);
    return verOtro(`${pagina(langForm ?? "es")}?pago=error`);
  }
  if (!p) return json(404, { error: "not_found" });
  const lang: Locale = langForm ?? (isLocale(p.idioma) ? p.idioma : "es");
  const error = () => verOtro(`${pagina(lang)}?pago=error`);

  const ahora = (deps.now ?? (() => new Date()))();
  const anticipo = p.total ? montosAnticipo(p.total, p.anticipo_pct).anticipo : null;
  const stripe = stripeConfigurado(env);
  if (!puedePagarConTarjeta({ stripe, vigente: isPropuestaPublic(p, ahora), confirmada: p.confirmada, anticipo }) || !anticipo) {
    console.warn(`pago: propuesta ${p.id} refused (stripe ${stripe ? "on" : "off"}, not payable by card)`);
    return error();
  }
  const folio = folioPropuesta(p.id);
  const params = parametrosCheckout({ propuestaId: p.id, folio, centavos: anticipo.monto, lang, pagina: pagina(lang) });
  const sesion = await crearSesionCheckout(deps.fetch, stripeApiBase(env), env.STRIPE_SECRET_KEY!.trim(), params, claveIdempotencia(p, anticipo.monto, lang, ahora));
  if (!sesion.ok) {
    console.error(`pago: propuesta ${p.id} Checkout Session failed: status ${sesion.status} ${sesion.detalle}`);
    return error();
  }
  console.log(`pago: propuesta ${p.id} Checkout Session ${sesion.id} created`);
  return verOtro(sesion.url);
}

/** The fields of a checkout.session.completed event the webhook reads. */
type Sesion = {
  id?: unknown;
  payment_status?: unknown;
  amount_total?: unknown;
  currency?: unknown;
  metadata?: { propuesta_id?: unknown } | null;
};
type Evento = { id?: unknown; type?: unknown; data?: { object?: Sesion } };

/** A UNIQUE / PRIMARY KEY violation on pagos_stripe anywhere in the cause chain (concurrent delivery). */
export function isPagoRepetido(err: unknown): boolean {
  for (let e: unknown = err, depth = 0; e instanceof Error && depth < 5; e = (e as { cause?: unknown }).cause, depth++) {
    if (/UNIQUE constraint failed: pagos_stripe\./i.test(e.message)) return true;
  }
  return false;
}

const recibido = () => json(200, { recibido: true });

export async function handleStripeWebhook(req: Request, env: PagoEnv, deps: Pick<PagoDeps, "now">): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "method" });
  const secret = env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !env.DB) {
    console.error(`stripe webhook: unavailable (${secret ? "" : "no webhook secret"}${!secret && !env.DB ? ", " : ""}${env.DB ? "" : "no DB binding"})`);
    return json(503, { error: "unavailable" });
  }
  const raw = await readBody(req, WEBHOOK_MAX_BODY_BYTES);
  if (raw === null) return json(413, { error: "too_large" });
  const ahora = (deps.now ?? (() => new Date()))();
  if (!(await verificarFirmaStripe(raw, req.headers.get("stripe-signature"), secret, Math.floor(ahora.getTime() / 1000)))) {
    console.warn("stripe webhook: signature refused");
    return json(400, { error: "signature" });
  }
  let evento: Evento;
  try {
    evento = JSON.parse(raw) as Evento;
  } catch {
    return json(400, { error: "invalid_json" });
  }
  const eventId = typeof evento.id === "string" ? evento.id : "";
  const tipo = typeof evento.type === "string" ? evento.type : "";
  const s = evento.data?.object;
  if (tipo !== "checkout.session.completed" || !eventId || !s) {
    console.log(`stripe webhook: ${eventId || "?"} ${tipo || "?"} ignored`);
    return recibido();
  }
  if (s.payment_status !== "paid") {
    console.log(`stripe webhook: ${eventId} session not paid (${typeof s.payment_status === "string" ? s.payment_status : "?"}), nothing written`);
    return recibido();
  }
  const sessionId = typeof s.id === "string" ? s.id : "";
  const propuestaId = Number(typeof s.metadata?.propuesta_id === "string" ? s.metadata.propuesta_id : NaN);
  const monto = typeof s.amount_total === "number" && Number.isSafeInteger(s.amount_total) ? s.amount_total : null;
  const moneda = typeof s.currency === "string" ? s.currency.toUpperCase() : "";
  if (!sessionId || !Number.isSafeInteger(propuestaId) || propuestaId < 1 || monto === null || !moneda) {
    // Not a session this site created (no proposal metadata): nothing to confirm or record.
    console.warn(`stripe webhook: ${eventId} paid session without proposal metadata, ignored`);
    return recibido();
  }

  const db = getDb(env.DB);
  try {
    const previo = await db
      .select({ event_id: pagos_stripe.event_id })
      .from(pagos_stripe)
      .where(or(eq(pagos_stripe.event_id, eventId), eq(pagos_stripe.session_id, sessionId)))
      .limit(1);
    if (previo.length > 0) {
      console.log(`stripe webhook: ${eventId} repeated (propuesta ${propuestaId}), no-op`);
      return recibido();
    }
    const fila = (resultado: ResultadoPagoStripe) =>
      db.insert(pagos_stripe).values({ event_id: eventId, session_id: sessionId, propuesta_id: propuestaId, monto, moneda, resultado, creado_en: ahora.toISOString() });
    const registrar = async (resultado: ResultadoPagoStripe) => {
      await fila(resultado);
      console.warn(`stripe webhook: ${eventId} propuesta ${propuestaId} paid but NOT confirmed: ${resultado}`);
      return recibido();
    };

    const p = await getPropuestaById(db, propuestaId);
    if (!p) return await registrar("sin_propuesta");
    if (moneda !== "MXN" || p.total?.moneda !== "MXN") return await registrar("moneda_distinta");
    if (monto !== montosAnticipo(p.total, p.anticipo_pct).anticipo.monto) return await registrar("monto_distinto");
    if (p.confirmada) {
      await fila("ya_confirmada");
      console.log(`stripe webhook: ${eventId} propuesta ${propuestaId} already confirmada, payment recorded`);
      return recibido();
    }
    const c = await confirmarPropuesta(db, propuestaId, ahora, [fila("confirmada")]);
    if (c.resultado === "ok") {
      console.log(`stripe webhook: ${eventId} propuesta ${propuestaId} confirmada`);
      return recibido();
    }
    // The panel's confirm answers 409 / 400 / 404 here and writes nothing: the webhook does the same
    // to the proposal and keeps the payment for the owner to resolve by hand.
    return await registrar(c.resultado === "not_found" ? "sin_propuesta" : c.resultado);
  } catch (err) {
    if (isPagoRepetido(err)) {
      console.log(`stripe webhook: ${eventId} repeated concurrently (propuesta ${propuestaId}), no-op`);
      return recibido();
    }
    console.error(`stripe webhook: ${eventId} D1 failure: ${safeErrorSummary(err)}`);
    return json(500, { error: "storage" });
  }
}
