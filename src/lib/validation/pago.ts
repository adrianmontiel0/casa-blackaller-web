import type { FieldErrors } from "./solicitud";

// Payment data the owner captures in /panel/ajustes (Run 4 item 8, design D-3): bank name,
// beneficiary, CLABE and the WhatsApp number that receives transfer receipts. Every field may be
// empty (NULL): an empty field hides its part of the proposal's "forma de pago" section (D-4), it is
// never replaced by an invented value. Pure, free of drizzle-orm (the panel form imports it too).
//
//   banco        trimmed text, 1..80 characters, no control characters
//   beneficiario trimmed text, 1..120 characters, no control characters
//   clabe        18 digits (spaces and dashes allowed while typing) with a valid control digit
//   whatsapp     digits only once "+", spaces, dashes, dots and parentheses are dropped; 10..15
//                digits, country code included (wa.me needs the full international number)

export const BANCO_MAX = 80;
export const BENEFICIARIO_MAX = 120;
export const CLABE_LONGITUD = 18;
export const WHATSAPP_MIN = 10;
export const WHATSAPP_MAX = 15;

export type DatosPago = {
  banco: string | null;
  beneficiario: string | null;
  /** 18 digits, no separators. */
  clabe: string | null;
  /** Digits only, country code included. */
  whatsapp: string | null;
};
export type DatosPagoParse = { ok: true; data: DatosPago } | { ok: false; fields: FieldErrors };

/** Field error codes of the shared set: `invalid` (format, or a CLABE whose control digit fails) and `too_long`. */
type Campo<T> = { ok: true; value: T } | { ok: false; code: "invalid" | "too_long" };

const blank = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");
/** Control characters other than tab and line breaks (those are folded into single spaces). */
const CONTROL = new RegExp("[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]");

/** Trimmed single-line text up to `max` characters; NULL when empty. */
export function parseTextoPago(raw: unknown, max: number): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, code: "invalid" };
  if (CONTROL.test(raw)) return { ok: false, code: "invalid" };
  const s = raw.trim().replace(/\s+/g, " ");
  if ([...s].length > max) return { ok: false, code: "too_long" };
  return { ok: true, value: s };
}

/**
 * The CLABE control digit (Banxico): the first 17 digits are weighted 3, 7, 1, 3, 7, 1, …; each
 * product is taken modulo 10, the results are added, and the control digit is
 * (10 − (sum mod 10)) mod 10.
 */
export function digitoControlClabe(primeros17: string): number {
  if (!/^\d{17}$/.test(primeros17)) throw new Error("digitoControlClabe: expected 17 digits");
  const PESOS = [3, 7, 1];
  let suma = 0;
  for (let k = 0; k < 17; k++) suma += (Number(primeros17[k]) * PESOS[k % 3]!) % 10;
  return (10 - (suma % 10)) % 10;
}

/** True for 18 digits whose last digit is the control digit of the first 17. */
export function esClabeValida(clabe: string): boolean {
  return /^\d{18}$/.test(clabe) && digitoControlClabe(clabe.slice(0, 17)) === Number(clabe[17]);
}

/** CLABE typed with optional spaces or dashes → 18 digits; NULL when empty. */
export function parseClabe(raw: unknown): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, code: "invalid" };
  const s = raw.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(s) || s.length !== CLABE_LONGITUD) return { ok: false, code: "invalid" };
  return esClabeValida(s) ? { ok: true, value: s } : { ok: false, code: "invalid" };
}

/** "+52 1 (33) 1234-5678" → "5213312345678"; 10..15 digits; NULL when empty. */
export function parseWhatsapp(raw: unknown): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, code: "invalid" };
  const s = raw.trim().replace(/^\+/, "").replace(/[\s().-]/g, "");
  if (!/^\d+$/.test(s) || s.length < WHATSAPP_MIN || s.length > WHATSAPP_MAX || s.startsWith("0")) return { ok: false, code: "invalid" };
  return { ok: true, value: s };
}

/** Panel body of `POST /panel/ajustes/guardar` {banco, beneficiario, clabe, whatsapp}. */
export function parseDatosPago(body: unknown): DatosPagoParse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { ok: false, fields: { form: "invalid" } };
  const b = body as Record<string, unknown>;
  const banco = parseTextoPago(b["banco"], BANCO_MAX);
  const beneficiario = parseTextoPago(b["beneficiario"], BENEFICIARIO_MAX);
  const clabe = parseClabe(b["clabe"]);
  const whatsapp = parseWhatsapp(b["whatsapp"]);
  const fields: FieldErrors = {};
  if (!banco.ok) fields["banco"] = banco.code;
  if (!beneficiario.ok) fields["beneficiario"] = beneficiario.code;
  if (!clabe.ok) fields["clabe"] = clabe.code;
  if (!whatsapp.ok) fields["whatsapp"] = whatsapp.code;
  if (!banco.ok || !beneficiario.ok || !clabe.ok || !whatsapp.ok) return { ok: false, fields };
  return { ok: true, data: { banco: banco.value, beneficiario: beneficiario.value, clabe: clabe.value, whatsapp: whatsapp.value } };
}
