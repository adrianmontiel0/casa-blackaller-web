// Locale configuration (RD-21): four prefixed locales, Spanish by default (R02). Slugs are not
// translated (OQ-23). Pure module: safe for server components, client components and middleware.
import { DEFAULT_LOCALE, LOCALES, type Locale } from "./negotiate";

export { DEFAULT_LOCALE, LOCALES, type Locale };

export const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

/** Replace `{name}` interpolations; `[placeholder]` tokens are plain text and stay untouched. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{([a-z]+)\}/gi, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Number and date locale of each site language (design D-12, AD-23). Not the private `es-MX`
 * `INTL` of the proposal page, which prints `4.98` on `/es/`.
 */
export const NUMERO_LOCALE: Record<Locale, string> = { es: "es-ES", en: "en-US", fr: "fr-FR", de: "de-DE" };

/** The Airbnb rating stored as hundredths (498), with exactly two decimals: `4,98` / `4.98`. */
export function formatCalificacion(lang: Locale, centesimas: number): string {
  return new Intl.NumberFormat(NUMERO_LOCALE[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(centesimas / 100);
}

/**
 * A review month `YYYY-MM` as the localized month and year ("octubre de 2026", "October 2026"),
 * formatted in UTC from a UTC date so no time zone can shift it (design D-11). A malformed value
 * is returned unchanged rather than turned into an invented date.
 */
export function formatMesAnio(lang: Locale, mes: string): string {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mes);
  if (!m) return mes;
  const fecha = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return new Intl.DateTimeFormat(NUMERO_LOCALE[lang], { month: "long", year: "numeric", timeZone: "UTC" }).format(fecha);
}

/** Query keys that identify the page's content and carry no personal data (R02-2). */
const KEPT_QUERY_KEYS = ["id", "propuesta"] as const;

/**
 * Same page in another language (R02-2): swaps the locale segment and keeps only the gracias `id`
 * and the Confirmar form's `propuesta` slug (R07-2), so the prefilled form stays tied to its
 * proposal. Every other query key, such as personal form fields, is never carried along.
 * The language root is `/<lang>/`.
 */
export function switchLocaleHref(pathname: string, search: string, target: Locale): string {
  const rest = pathname.replace(/^\/[^/]+/, "").replace(/^\/$/, "");
  const source = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of KEPT_QUERY_KEYS) {
    const value = source.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString() ? `?${kept.toString()}` : "";
  return `/${target}${rest || "/"}${query}`;
}
