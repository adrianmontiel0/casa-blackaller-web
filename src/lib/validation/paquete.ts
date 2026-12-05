import { z } from "zod";
import { AUN_NO_SE, CLAVE_MAX, CLAVE_RE, esClave } from "@/lib/paquetes";
import { IDIOMAS, fieldErrors, type FieldErrors, type Idioma } from "./solicitud";

// Experience packages edited in /panel/paquetes (change paquetes-panel, design D-1, D-2, D-4). Pure and
// free of drizzle-orm (the panel's client form imports the limits and lists). Composes the
// fieldErrors pattern of ./solicitud and the trimmed-text style of ./resena.

/** The two experience worlds, shared with the `paquetes.mundo` CHECK. */
export const MUNDOS = ["agua", "tierra"] as const;
export type Mundo = (typeof MUNDOS)[number];

/** The five text fields of a package; each has one column per site language (`<campo>_<idioma>`). */
export const CAMPOS_PAQUETE = ["nombre", "descripcion", "duracion", "nivel", "incluye"] as const;
export type CampoPaquete = (typeof CAMPOS_PAQUETE)[number];

/** Spanish is required for these two; every other language, and the three details, are optional. */
export const CAMPOS_REQUERIDOS: readonly CampoPaquete[] = ["nombre", "descripcion"];

/** Length caps per field (characters, after trimming); the same for every language. */
export const PAQUETE_LIMITS = { nombre: 80, descripcion: 400, duracion: 60, nivel: 60, incluye: 200 } as const satisfies Record<CampoPaquete, number>;

/** Only `descripcion` may hold line breaks; the others render on one line (title, the details line). */
const MULTILINEA: readonly CampoPaquete[] = ["descripcion"];

// The key format and the shared "not sure yet" option live in the zod-free src/lib/paquetes.ts.
export { AUN_NO_SE, CLAVE_MAX, CLAVE_RE, esClave };

export type ColumnaPaquete = `${CampoPaquete}_${Idioma}`;
export const columna = (campo: CampoPaquete, idioma: Idioma): ColumnaPaquete => `${campo}_${idioma}`;
/** Every text column, in field order then language order (es, en, fr, de). */
export const COLUMNAS_TEXTO: readonly ColumnaPaquete[] = CAMPOS_PAQUETE.flatMap((c) => IDIOMAS.map((l) => columna(c, l)));

export type TextosPaquete = Record<ColumnaPaquete, string | null>;
export type PaqueteInput = TextosPaquete & { mundo: Mundo; activo: boolean };

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : v);
/** C0 controls and DEL; a one-line field also refuses line breaks (they are C0 too). */
const CONTROL_LINEA = /[\u0000-\u001F\u007F]/;
const CONTROL_MULTI = /[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/;

function texto(campo: CampoPaquete, requerido: boolean) {
  const control = MULTILINEA.includes(campo) ? CONTROL_MULTI : CONTROL_LINEA;
  const base = z
    .string({ message: requerido ? "required" : "invalid" })
    .max(PAQUETE_LIMITS[campo], "too_long")
    .refine((s) => !control.test(s), "invalid");
  if (requerido) return z.preprocess(trimmed, base.pipe(z.string().min(1, "required")));
  // Optional: absent, null and "" all store NULL (the public page then falls back to Spanish or hides it).
  return z.preprocess((v) => {
    const t = trimmed(v);
    return t === "" || t === null || t === undefined ? null : t;
  }, base.nullable());
}

const forma = Object.fromEntries(
  CAMPOS_PAQUETE.flatMap((c) => IDIOMAS.map((l) => [columna(c, l), texto(c, l === "es" && CAMPOS_REQUERIDOS.includes(c))])),
) as unknown as Record<ColumnaPaquete, z.ZodTypeAny>;

/** Panel body of a package (`/panel/paquetes/crear` and `/panel/paquetes/[id]`). Unknown keys are ignored. */
export const paqueteSchema = z.object({
  ...forma,
  mundo: z.enum(MUNDOS, { message: "invalid" }),
  activo: z.boolean({ message: "invalid" }),
});

export type PaqueteParse = { ok: true; data: PaqueteInput } | { ok: false; fields: FieldErrors };

const esObjeto = (body: unknown): body is Record<string, unknown> => body !== null && typeof body === "object" && !Array.isArray(body);

export function parsePaquete(body: unknown): PaqueteParse {
  if (!esObjeto(body)) return { ok: false, fields: { form: "invalid" } };
  const parsed = paqueteSchema.safeParse(body);
  if (!parsed.success) return { ok: false, fields: fieldErrors(parsed.error) };
  return { ok: true, data: parsed.data as PaqueteInput };
}

/** Body of `/panel/paquetes/orden`: one world and the full set of its package ids, each once. */
export type OrdenInput = { mundo: Mundo; ids: number[] };

export function parseOrden(body: unknown): OrdenInput | null {
  if (!esObjeto(body)) return null;
  const { mundo, ids } = body as { mundo?: unknown; ids?: unknown };
  if (typeof mundo !== "string" || !(MUNDOS as readonly string[]).includes(mundo)) return null;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 500) return null;
  if (!ids.every((v): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0)) return null;
  if (new Set(ids).size !== ids.length) return null;
  return { mundo: mundo as Mundo, ids };
}

/**
 * The stable key of a new package from its Spanish name: lowercase ASCII slug ("Volcán de las Tres
 * Vírgenes" → "volcan-de-las-tres-virgenes"), at most 60 characters so a collision suffix still fits
 * CLAVE_MAX; "paquete" when nothing survives; never AUN_NO_SE. The key never changes after creation.
 */
export function claveBase(nombre: string): string {
  const slug = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  if (slug === "" || slug === AUN_NO_SE) return "paquete";
  return slug;
}

/**
 * Display rule per text field (design D-4): the page language's text when captured, else the
 * Spanish text, else null (an optional detail that was never captured is not shown at all).
 */
export function textoEn(fila: Partial<TextosPaquete>, campo: CampoPaquete, idioma: Idioma): string | null {
  const propio = fila[columna(campo, idioma)];
  if (typeof propio === "string" && propio.trim() !== "") return propio;
  const es = fila[columna(campo, "es")];
  return typeof es === "string" && es.trim() !== "" ? es : null;
}

/** The world an experience form's `origen` belongs to, or null for the stay forms. */
export function mundoDeOrigen(origen: string): Mundo | null {
  if (origen === "experiencias-agua") return "agua";
  if (origen === "experiencias-tierra") return "tierra";
  return null;
}
