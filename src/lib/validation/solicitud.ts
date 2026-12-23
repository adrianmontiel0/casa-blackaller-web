import { z } from "zod";
import { LOCALES } from "@/i18n/config";
import { esClave } from "@/lib/paquetes";
import { isCalendarDate } from "@/lib/fechas";
import { LIMITS } from "./limites";

// Inquiry payload (RD-28: zod composed with the fieldErrors pattern of
// T/src/lib/booking/schema.ts). Limits: OQ-22. huéspedes: OQ-11. paquete keys: OQ-10 — here only
// their FORMAT (a slug, src/lib/paquetes.ts); that the key names a package of the form's world in D1
// is checked by the handler (change paquetes-panel, design D-5).
// turnstileToken / sitio_web: OQ-12. Shared by the API handler and the forms (group 6).

// Closed lists shared with the D1 CHECK constraints (src/db/schema.ts). Kept here, free of
// drizzle-orm, so the forms can import this module without shipping the ORM to the browser.
export const ORIGENES = ["inicio", "reservar", "experiencias-agua", "experiencias-tierra", "propuesta"] as const;
export const IDIOMAS = LOCALES;
export const ESTADOS = ["nueva", "respondida", "confirmada", "descartada"] as const;
export type Origen = (typeof ORIGENES)[number];
export type Idioma = (typeof IDIOMAS)[number];
export type Estado = (typeof ESTADOS)[number];

// Limits live in ./limites (zod-free, so the public form can import them without shipping zod).
export { LIMITS };

/** Origins whose huéspedes is the size of an experience group, not of a stay. */
export const ORIGENES_EXPERIENCIA: readonly Origen[] = ["experiencias-agua", "experiencias-tierra"];

/**
 * Closed set of field error codes; the forms map each code to a localized message. `no_disponible`
 * (occupied dates, design D-8) has a public dictionary key; `max_visibles` (11th visible review,
 * design D-7) is panel-only copy in panel.json.
 */
export const ERROR_CODES = ["required", "invalid", "too_long", "out_of_range", "after_llegada", "unknown", "no_disponible", "max_visibles", "capacity"] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
export type FieldErrors = Record<string, ErrorCode>;

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : v);
/** "" and null become undefined, so optional fields store NULL. */
const blankToUndefined = (v: unknown) => {
  const t = trimmed(v);
  return t === "" || t === null ? undefined : t;
};

const requiredText = (max: number) =>
  z.preprocess(trimmed, z.string({ message: "required" }).min(1, "required").max(max, "too_long"));
const optionalText = (max: number) =>
  z.preprocess(blankToUndefined, z.string({ message: "invalid" }).max(max, "too_long").optional());

/** Moved to src/lib/fechas.ts (design D-3); re-exported so no import site changes. */
export { isCalendarDate };
const isoDate = z.preprocess(
  trimmed,
  z.string({ message: "required" }).min(1, "required").refine(isCalendarDate, "invalid"),
);

const huespedes = z.preprocess(
  (v) => {
    const t = blankToUndefined(v);
    return typeof t === "string" && /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : t;
  },
  z
    .number({ message: "invalid" })
    .int("invalid")
    .min(LIMITS.huespedesMin, "out_of_range")
    .max(LIMITS.huespedesMax, "out_of_range")
    .optional(),
);

export const solicitudSchema = z
  .object({
    nombre: requiredText(LIMITS.nombre),
    correo: z.preprocess(
      trimmed,
      z.string({ message: "required" }).min(1, "required").max(LIMITS.correo, "too_long").email("invalid"),
    ),
    telefono: optionalText(LIMITS.telefono),
    llegada: isoDate.optional(),
    salida: isoDate.optional(),
    huespedes,
    origen: z.enum(ORIGENES, { message: "invalid" }),
    idioma: z.enum(IDIOMAS, { message: "invalid" }),
    /** Stable package key or "aun-no-se"; existence in D1 is checked by the handler (step 9a). */
    paquete: z.preprocess(blankToUndefined, z.string({ message: "unknown" }).refine(esClave, "unknown").optional()),
    /** Scheduled excursion. Independent of salida (the lodging checkout date). */
    salida_id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullish(),
    /** Existence in propuestas is checked by the handler (pipeline step 9). */
    propuesta_slug: optionalText(64),
    mensaje: optionalText(LIMITS.mensaje),
    turnstileToken: z.string({ message: "invalid" }).max(4096, "too_long").default(""),
    /** Honeypot (OQ-12): any non-empty value means a bot. */
    sitio_web: z.string({ message: "invalid" }).max(4096, "too_long").default(""),
  })
  .superRefine((v, ctx) => {
    if (v.salida_id != null) {
      if (!ORIGENES_EXPERIENCIA.includes(v.origen) || !v.paquete || v.propuesta_slug) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["salida_id"], message: "unknown" });
      }
      if (v.huespedes === undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["huespedes"], message: "required" });
      return; // The server resolves the inclusive activity interval, even for one day.
    }
    for (const field of ["llegada", "salida"] as const) {
      if (!v[field]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: "required" });
    }
    // ISO dates compare correctly as strings. The error belongs to salida (R05-2).
    if (v.llegada && v.salida && v.salida <= v.llegada) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["salida"], message: "after_llegada" });
    // A stay is for at most 10 guests; experience groups keep the 24 of the field itself.
    if (v.huespedes !== undefined && v.huespedes > LIMITS.huespedesMaxEstancia && !ORIGENES_EXPERIENCIA.includes(v.origen)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["huespedes"], message: "out_of_range" });
    }
  });

export type SolicitudInput = {
  nombre: string;
  correo: string;
  telefono: string | null;
  llegada: string;
  salida: string;
  huespedes: number | null;
  origen: Origen;
  idioma: Idioma;
  /** Stable package key (src/lib/paquetes.ts format) or null. */
  paquete: string | null;
  salida_id?: number;
  propuesta_slug: string | null;
  mensaje: string | null;
  turnstileToken: string;
  sitio_web: string;
};

const codeOf = (issue: z.ZodIssue): ErrorCode =>
  (ERROR_CODES as readonly string[]).includes(issue.message) ? (issue.message as ErrorCode) : "invalid";

/** First code per field, keyed by field name (pattern T fieldErrors). */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!(key in out)) out[key] = codeOf(issue);
  }
  return out;
}

type ParsedInquiry = Omit<SolicitudInput, "llegada" | "salida" | "salida_id"> &
  ({ salida_id: number } | { salida_id?: undefined; llegada: string; salida: string });
export type ParseResult = { ok: true; data: ParsedInquiry } | { ok: false; fields: FieldErrors };

export function parseSolicitud(body: unknown): ParseResult {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { ok: false, fields: { form: "invalid" } };
  const parsed = solicitudSchema.safeParse(body);
  if (!parsed.success) return { ok: false, fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  return {
    ok: true,
    data: {
      nombre: d.nombre,
      correo: d.correo,
      telefono: d.telefono ?? null,
      huespedes: d.huespedes ?? null,
      origen: d.origen,
      idioma: d.idioma,
      paquete: d.paquete ?? null,
      // Do not pass client dates to storage or email when a departure is selected.
      ...(d.salida_id == null ? { llegada: d.llegada!, salida: d.salida! } : { salida_id: d.salida_id }),
      propuesta_slug: d.propuesta_slug ?? null,
      mensaje: d.mensaje ?? null,
      turnstileToken: d.turnstileToken,
      sitio_web: d.sitio_web,
    },
  };
}
