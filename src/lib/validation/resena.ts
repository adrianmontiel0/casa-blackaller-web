import { z } from "zod";
import { IDIOMAS, fieldErrors, type FieldErrors, type Idioma } from "./solicitud";

// Guest reviews entered by hand in the panel (design D-1, D-7, D-9; resenas spec). Pure, free of
// drizzle-orm. Composes the fieldErrors pattern of ./solicitud.

/**
 * Original languages of a review, shared with the `resenas.idioma_original` CHECK. A NEW list, never
 * a widened IDIOMAS: adding `otro` to IDIOMAS would widen the solicitudes / propuestas CHECKs too.
 */
export const IDIOMAS_RESENA = [...IDIOMAS, "otro"] as const;
export type IdiomaResena = (typeof IDIOMAS_RESENA)[number];

/** Translation states, shared with the `resena_traducciones.estado` CHECK (design D-1, D-9). */
export const ESTADOS_TRADUCCION = ["automatica", "revisada", "pendiente", "desactualizada"] as const;
export type EstadoTraduccion = (typeof ESTADOS_TRADUCCION)[number];

/** Visible-review cap (design D-7 "Visible cap (atomic)"). */
export const MAX_VISIBLES = 10;

/**
 * nombre 1–60 and texto 1–2000 (resenas spec). A translation may run longer than its original
 * (German and French expand), so a stored or edited translation is allowed twice the original's cap.
 */
export const RESENA_LIMITS = { nombre: 60, texto: 2000, traduccion: 4000 } as const;

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : v);
const text = (max: number) => z.preprocess(trimmed, z.string({ message: "required" }).min(1, "required").max(max, "too_long"));

const FECHA_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Panel body of a review (design D-7 `panel/resenas/crear` and `panel/resenas/[id]`). */
export const resenaSchema = z.object({
  nombre: text(RESENA_LIMITS.nombre),
  /** Month and year of the stay, `YYYY-MM`. */
  fecha: z.preprocess(trimmed, z.string({ message: "required" }).min(1, "required").regex(FECHA_RE, "invalid")),
  texto: text(RESENA_LIMITS.texto),
  idioma_original: z.enum(IDIOMAS_RESENA, { message: "invalid" }),
  visible: z.boolean({ message: "invalid" }),
});

export type ResenaInput = { nombre: string; fecha: string; texto: string; idioma_original: IdiomaResena; visible: boolean };
export type ResenaParse = { ok: true; data: ResenaInput } | { ok: false; fields: FieldErrors };

const esObjeto = (body: unknown): body is Record<string, unknown> => body !== null && typeof body === "object" && !Array.isArray(body);

export function parseResena(body: unknown): ResenaParse {
  if (!esObjeto(body)) return { ok: false, fields: { form: "invalid" } };
  const parsed = resenaSchema.safeParse(body);
  if (!parsed.success) return { ok: false, fields: fieldErrors(parsed.error) };
  return { ok: true, data: parsed.data };
}

/** Body of a manual translation edit (design D-7 `panel/resenas/[id]/traducciones/[idioma]`). */
export const traduccionTextoSchema = z.object({ texto: text(RESENA_LIMITS.traduccion) });

export type TraduccionTextoParse = { ok: true; data: { texto: string } } | { ok: false; fields: FieldErrors };

export function parseTraduccionTexto(body: unknown): TraduccionTextoParse {
  if (!esObjeto(body)) return { ok: false, fields: { form: "invalid" } };
  const parsed = traduccionTextoSchema.safeParse(body);
  if (!parsed.success) return { ok: false, fields: fieldErrors(parsed.error) };
  return { ok: true, data: parsed.data };
}

/** The site languages a review is translated into: all but the original, all four for `otro`. */
export const destinosDe = (original: IdiomaResena): Idioma[] => IDIOMAS.filter((l) => l !== original);
