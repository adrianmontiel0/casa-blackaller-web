import { z } from "zod";
import { MONTO_LOCALE, NUMERO_LOCALE, type Locale } from "@/i18n/config";
import { fechaLarga, isCalendarDate } from "@/lib/fechas";
import { MONEDAS } from "@/lib/validation/propuesta";

export const estadosTemporada = ["borrador", "proximamente", "por_confirmar", "abierta", "cerrada"] as const;
export const estadosSalida = ["borrador", "disponible", "agotada", "cerrada", "cancelada", "finalizada"] as const;
export const GRUPO_PERSONALIZADO = { min: 6, max: 10 } as const;

export function fechaSalida(fecha: string, idioma: Locale) {
  return fechaLarga(fecha, NUMERO_LOCALE[idioma]);
}

// Preserve the centavos even for amounts near MAX_SAFE_INTEGER, where dividing by 100
// in floating point would round off a cent. Use the project's proposal currency locales.
export function precioSalida(precio: { centavos: number; moneda: (typeof MONEDAS)[number] }, idioma: Locale) {
  const valor = BigInt(precio.centavos);
  const fraccion = String(valor % 100n).padStart(2, "0");
  const formato = new Intl.NumberFormat(MONTO_LOCALE[idioma], {
    style: "currency", currency: precio.moneda, currencyDisplay: "code",
  });
  return formato.formatToParts(valor / 100n).map(p => p.type === "fraction" ? fraccion : p.value).join("");
}

const entero = z.number().int().safe();
const indicador = z.union([z.literal(0), z.literal(1)]).default(0);
const texto = z.string().trim().max(100).default("");
const notas = z.string().trim().max(1000).nullable().default(null);
const fecha = z.string().refine(isCalendarDate);

export const datosTemporada = z.object({
  anio: entero.min(1000).max(9999).nullable().default(null),
  etiqueta: texto,
  estado: z.enum(estadosTemporada).default("borrador"),
  visible: indicador,
  orden: entero.nonnegative().default(0),
  notas,
}).strict().refine(t => t.anio !== null || !["abierta", "por_confirmar"].includes(t.estado), { path: ["anio"] });

export const datosSalida = z.object({
  inicio: fecha,
  fin: fecha,
  referencia: texto,
  estado: z.enum(estadosSalida).default("borrador"),
  visible: indicador,
  capacidad: entero.positive().nullable().default(null),
  plazas: entero.nonnegative().nullable().default(null),
  precioCentavos: entero.nonnegative().nullable().default(null),
  moneda: z.enum(MONEDAS).nullable().default(null),
  modalidad: z.enum(["persona", "grupo"]).nullable().default(null),
  publicarPrecio: indicador,
  notas,
}).strict()
  .refine(s => s.inicio <= s.fin, { path: ["fin"] })
  .refine(s => s.plazas === null || s.capacidad === null || s.plazas <= s.capacidad, { path: ["plazas"] })
  .refine(s => s.precioCentavos === null
    ? s.moneda === null && s.modalidad === null && s.publicarPrecio === 0
    : s.moneda !== null && s.modalidad !== null, { path: ["precioCentavos"] });

export type TemporadaInput = z.input<typeof datosTemporada>;
export type SalidaInput = z.input<typeof datosSalida>;
type EstadoTemporada = (typeof estadosTemporada)[number];
type EstadoSalida = (typeof estadosSalida)[number];
export type EstadoPublico = Exclude<EstadoSalida, "borrador"> | "ultimos_lugares" | "iniciada";

// Inputs are civil dates in America/Mazatlan. Hidden rows never reach a public projection.
// Positive stock can never reopen a closed season, a sold-out departure or a trip already underway.
export function estadoComercial(
  temporada: { estado: EstadoTemporada; visible: number },
  salida: { estado: EstadoSalida; visible: number; inicio: string; fin: string; plazas: number | null },
  hoy: string,
): EstadoPublico | null {
  if (!temporada.visible || temporada.estado === "borrador" || !salida.visible || salida.estado === "borrador") return null;
  if (salida.estado === "cancelada") return "cancelada";
  if (salida.estado === "finalizada" || salida.fin < hoy) return "finalizada";
  if (salida.inicio <= hoy) return "iniciada";
  if (salida.estado === "agotada" || salida.plazas === 0) return "agotada";
  if (temporada.estado !== "abierta" || salida.estado === "cerrada") return "cerrada";
  if (salida.plazas !== null && salida.plazas <= 2) return "ultimos_lugares";
  return "disponible";
}
