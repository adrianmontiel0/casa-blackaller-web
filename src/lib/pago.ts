// Pure helpers of the proposal's "forma de pago" section (Run 4 item 8; design D-4 .. D-8). No I/O,
// no drizzle-orm: the page reads D1 and the environment, these decide what the section shows.

import type { Monto } from "@/lib/validation/propuesta";

/** Folio of a proposal (design D-6): "CB-" + its id with at least 4 digits (42 → CB-0042). */
export function folioPropuesta(id: number): string {
  if (!Number.isInteger(id) || id < 1) throw new Error("folioPropuesta: expected a positive integer id");
  return `CB-${String(id).padStart(4, "0")}`;
}

/** The CLABE in readable groups (bank 3 · branch 3 · account 11 · control 1): 002 010 07777777777 1. */
export function gruposClabe(clabe: string): string[] {
  if (!/^\d{18}$/.test(clabe)) return [clabe];
  return [clabe.slice(0, 3), clabe.slice(3, 6), clabe.slice(6, 17), clabe.slice(17)];
}

/** wa.me link to `numero` (digits, country code included) with `texto` prefilled. */
export function urlWhatsapp(numero: string, texto: string): string {
  return `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
}

/** The two secrets the Stripe payment needs (design D-9, D-10). Both present and non-blank → configured. */
export function stripeConfigurado(env: { STRIPE_SECRET_KEY?: string | undefined; STRIPE_WEBHOOK_SECRET?: string | undefined }): boolean {
  return Boolean(env.STRIPE_SECRET_KEY?.trim() && env.STRIPE_WEBHOOK_SECRET?.trim());
}

/**
 * The "Pagar anticipo con tarjeta" button (design D-4, D-5, D-7): only when Stripe is configured,
 * the proposal is still vigente and not confirmada, and there is a anticipo in MXN of at least Stripe's $10 minimum (a USD
 * proposal has no card button: no exchange rate is invented).
 */
/** Stripe's minimum charge in MXN is $10.00 (1000 centavos); below it Checkout refuses the session. */
export const STRIPE_MINIMO_MXN_CENTAVOS = 1000;

export function puedePagarConTarjeta(p: { stripe: boolean; vigente: boolean; confirmada: boolean; anticipo: Monto | null }): boolean {
  return p.stripe && p.vigente && !p.confirmada && p.anticipo !== null && p.anticipo.moneda === "MXN" && p.anticipo.monto >= STRIPE_MINIMO_MXN_CENTAVOS;
}

/** Stored payment data → which parts of the section exist (design D-4). */
export type DatosPagoPublicos = { banco: string | null; beneficiario: string | null; clabe: string | null; whatsapp: string | null };

/** The transfer block needs bank, beneficiary and CLABE together. */
export const hayTransferencia = (d: DatosPagoPublicos): d is DatosPagoPublicos & { banco: string; beneficiario: string; clabe: string } =>
  Boolean(d.banco && d.beneficiario && d.clabe);

/**
 * What the Stripe webhook did with a paid Checkout Session (`pagos_stripe.resultado`, design D-9):
 * confirmed the proposal, found it confirmed already, or kept the payment without confirming because
 * the amount, the currency, the dates or the proposal itself did not match.
 */
export const RESULTADOS_PAGO_STRIPE = ["confirmada", "ya_confirmada", "monto_distinto", "moneda_distinta", "ocupada", "sin_fechas", "sin_propuesta"] as const;
export type ResultadoPagoStripe = (typeof RESULTADOS_PAGO_STRIPE)[number];

/** The `?pago=` notices of the proposal page after Stripe Checkout (design D-10): never a confirmation. */
export const AVISOS_PAGO = ["ok", "cancelado", "error"] as const;
export type AvisoPago = (typeof AVISOS_PAGO)[number];
export const avisoPago = (v: unknown): AvisoPago | null => (typeof v === "string" && (AVISOS_PAGO as readonly string[]).includes(v) ? (v as AvisoPago) : null);
