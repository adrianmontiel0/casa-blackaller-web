import { z } from "zod";
import { nochesEntre, todayInMazatlan } from "@/lib/fechas";
import { IDIOMAS, isCalendarDate, type ErrorCode, type FieldErrors, type Idioma } from "./solicitud";

// Proposal form payload (RD-28; R07, design data model, task 8.1). The panel form sends amounts in
// PESOS / DOLLARS (what the owner types, up to 2 decimals); storage is integer CENTAVOS. noches is
// derived from the dates. total is prefilled with the sum when every concepto has the same moneda;
// with mixed monedas the owner must enter it. Field errors use dotted paths for rows
// ("conceptos.2.monto", "itinerario.0.titulo").
// Change propuesta-documento-anticipo (design D-1, D-3): the itinerary may have zero days (a present
// day still needs its title, its text is optional); incluye / no incluye are optional (empty → null);
// the deposit is anticipo_pct (1..100, default 50) plus an optional saldo due date (null at 100 %),
// and montosAnticipo is the one amounts rule shared by the panel and the public page.

export const MONEDAS = ["MXN", "USD"] as const;
export type Moneda = (typeof MONEDAS)[number];
export type Monto = { monto: number; moneda: Moneda };
export type Concepto = { concepto: string; monto: number; moneda: Moneda };
export type Dia = { titulo: string; texto: string };

/** Validated proposal content, amounts in centavos: what src/db/propuestas.ts stores. */
export type PropuestaData = {
  idioma: Idioma;
  grupo: string;
  fechas: { llegada: string; salida: string };
  personas: number;
  noches: number;
  itinerario: Dia[];
  conceptos: Concepto[];
  total: Monto;
  /** null when empty. */
  incluye: string | null;
  /** null when empty. */
  no_incluye: string | null;
  vigente_hasta: string;
  /** Deposit percentage, integer 1..100. */
  anticipo_pct: number;
  /** ISO date the saldo is due; always null at 100 %. */
  saldo_fecha: string | null;
};

export const PROPUESTA_LIMITS = { grupo: 200, titulo: 200, texto: 4000, concepto: 200, incluye: 4000, dias: 60, conceptos: 50, personas: 24 } as const;

/** Deposit percentage of a proposal that does not set one (design D-3). */
export const ANTICIPO_PCT_DEFAULT = 50;

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : v);
const text = (max: number) => z.preprocess(trimmed, z.string({ message: "required" }).min(1, "required").max(max, "too_long"));
const date = z.preprocess(trimmed, z.string({ message: "required" }).min(1, "required").refine(isCalendarDate, "invalid"));
/** Optional text: absent / null / "" / whitespace → null. */
const optionalText = (max: number) =>
  z.preprocess((v) => (v === null || v === undefined ? "" : trimmed(v)), z.string({ message: "invalid" }).max(max, "too_long")).transform((v) => (v === "" ? null : v));
/** Optional calendar date: absent / null / "" → null. */
const optionalDate = z.preprocess(
  (v) => (v === undefined || v === null ? null : (trimmed(v) === "" ? null : trimmed(v))),
  z.string({ message: "invalid" }).refine(isCalendarDate, "invalid").nullable(),
);

/** Pesos (number or numeric string, >= 0, at most 2 decimals) → integer centavos. */
export function toCentavos(value: unknown): number | null {
  const s = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  const m = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}
const centavos = z.unknown().transform((v, ctx) => {
  const c = toCentavos(v);
  if (c === null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid" });
    return z.NEVER;
  }
  return c;
});
const moneda = z.enum(MONEDAS, { message: "invalid" });

const schema = z
  .object({
    grupo: text(PROPUESTA_LIMITS.grupo),
    idioma: z.enum(IDIOMAS, { message: "invalid" }),
    llegada: date,
    salida: date,
    // Same range as the solicitud's huéspedes (1–24, OQ-11): confirming the proposal prefills it.
    // Empty / absent → "required"; a fraction or non-number ("1.5", "abc") → "invalid".
    personas: z.preprocess(
      (v) => (v === null ? undefined : typeof v === "string" ? (v.trim() === "" ? undefined : Number(v.trim())) : v),
      z
        .number({ required_error: "required", invalid_type_error: "invalid" })
        .int("invalid")
        .min(1, "out_of_range")
        .max(PROPUESTA_LIMITS.personas, "out_of_range"),
    ),
    vigente_hasta: date,
    incluye: optionalText(PROPUESTA_LIMITS.incluye),
    no_incluye: optionalText(PROPUESTA_LIMITS.incluye),
    // Zero days allowed (item 4): absent / null → []. A present day still needs its title.
    itinerario: z.preprocess(
      (v) => (v === undefined || v === null ? [] : v),
      z
        .array(
          z.object({
            titulo: text(PROPUESTA_LIMITS.titulo),
            texto: z.preprocess((v) => (v === undefined || v === null ? "" : trimmed(v)), z.string({ message: "invalid" }).max(PROPUESTA_LIMITS.texto, "too_long")),
          }),
          { message: "invalid" },
        )
        .max(PROPUESTA_LIMITS.dias, "too_long"),
    ),
    // Same shape as personas: a number or numeric string; absent / null / "" → the 50 % default.
    anticipo_pct: z.preprocess(
      (v) => (v === undefined || v === null ? ANTICIPO_PCT_DEFAULT : typeof v === "string" ? (v.trim() === "" ? ANTICIPO_PCT_DEFAULT : Number(v.trim())) : v),
      z.number({ invalid_type_error: "invalid" }).int("invalid").min(1, "out_of_range").max(100, "out_of_range"),
    ),
    saldo_fecha: optionalDate,
    conceptos: z
      .array(z.object({ concepto: text(PROPUESTA_LIMITS.concepto), monto: centavos, moneda }), { message: "required" })
      .min(1, "required")
      .max(PROPUESTA_LIMITS.conceptos, "too_long"),
    total: z.object({ monto: centavos, moneda }).optional().nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.salida <= v.llegada) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["salida"], message: "after_llegada" });
    if (!v.total && !sumConceptos(v.conceptos)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["total"], message: "required" });
  });

/** Sum of the conceptos when they share one moneda; null when they are empty or mixed. */
export function sumConceptos(conceptos: readonly { monto: number; moneda: Moneda }[]): Monto | null {
  const first = conceptos[0];
  if (!first || conceptos.some((c) => c.moneda !== first.moneda)) return null;
  return { monto: conceptos.reduce((acc, c) => acc + c.monto, 0), moneda: first.moneda };
}

/**
 * The deposit to pay now and the remaining saldo of a total (design D-3), in integer centavos:
 * anticipo rounded half up, saldo = total − anticipo (the two always add up to the total), same
 * moneda. The one rule behind the panel's live line and the public document.
 */
export function montosAnticipo(total: Monto, pct: number): { anticipo: Monto; saldo: Monto } {
  const anticipo = Math.floor((total.monto * pct + 50) / 100);
  return { anticipo: { monto: anticipo, moneda: total.moneda }, saldo: { monto: total.monto - anticipo, moneda: total.moneda } };
}

/** nochesEntre and todayInMazatlan moved to src/lib/fechas.ts (design D-3); re-exported here. */
export { nochesEntre, todayInMazatlan };

const CODES: readonly string[] = ["required", "invalid", "too_long", "out_of_range", "after_llegada", "unknown"];
function dottedErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "form";
    if (!(key in out)) out[key] = (CODES.includes(issue.message) ? issue.message : "invalid") as ErrorCode;
  }
  return out;
}

export type PropuestaParse = { ok: true; data: PropuestaData } | { ok: false; fields: FieldErrors };

export function parsePropuesta(body: unknown): PropuestaParse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { ok: false, fields: { form: "invalid" } };
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { ok: false, fields: dottedErrors(parsed.error) };
  const v = parsed.data;
  return {
    ok: true,
    data: {
      idioma: v.idioma,
      grupo: v.grupo,
      fechas: { llegada: v.llegada, salida: v.salida },
      personas: v.personas,
      noches: nochesEntre(v.llegada, v.salida),
      itinerario: v.itinerario,
      conceptos: v.conceptos,
      total: v.total ?? (sumConceptos(v.conceptos) as Monto),
      incluye: v.incluye,
      no_incluye: v.no_incluye,
      vigente_hasta: v.vigente_hasta,
      anticipo_pct: v.anticipo_pct,
      // At 100 % there is no saldo, so no due date (design D-3).
      saldo_fecha: v.anticipo_pct === 100 ? null : v.saldo_fecha,
    },
  };
}

/**
 * Whether the public page may show the proposal with its prices: active and not expired
 * (vigente_hasta is the last valid day, compared in America/Mazatlan). Otherwise the page shows the
 * friendly message without any amount (R07-3).
 */
export function isPropuestaPublic(p: { activa: boolean; vigente_hasta: string | null }, now: Date): boolean {
  return p.activa && (p.vigente_hasta === null || p.vigente_hasta >= todayInMazatlan(now));
}
