import type { FieldErrors } from "./solicitud";
import { esHostAirbnb } from "./calendario";

// Airbnb data captured by hand in the panel (design D-12; airbnb-sellos spec): rating 0–5 with at
// most 2 decimals (`4.98` or `4,98`), stored as integer hundredths 0..500 so no float is stored;
// review count, an integer >= 0; the public listing URL (https, host under the same allow-list as
// the iCal import URL, `esHostAirbnb`); and the two badge switches. Empty rating, count or URL is
// NULL. Pure, free of drizzle-orm.

export const AIRBNB_URL_MAX = 2048;
export const CALIFICACION_MAX_CENTESIMAS = 500;

export type AirbnbInput = {
  /** Hundredths: 4.98 is 498. */
  calificacion: number | null;
  resenas: number | null;
  url: string | null;
  superanfitrion: boolean;
  luxe: boolean;
};
export type AirbnbParse = { ok: true; data: AirbnbInput } | { ok: false; fields: FieldErrors };

const blank = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

type Campo<T> = { ok: true; value: T } | { ok: false; code: "invalid" | "out_of_range" };

/** `4.98`, `4,98` or the number 4.98 → 498; NULL when empty. */
export function parseCalificacion(raw: unknown): Campo<number | null> {
  if (blank(raw)) return { ok: true, value: null };
  const s = typeof raw === "number" ? (Number.isFinite(raw) ? String(raw) : "") : typeof raw === "string" ? raw.trim().replace(",", ".") : "";
  const m = /^(-?)(\d{1,6})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return { ok: false, code: "invalid" };
  const centesimas = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  if (m[1] === "-" && centesimas > 0) return { ok: false, code: "out_of_range" };
  if (centesimas > CALIFICACION_MAX_CENTESIMAS) return { ok: false, code: "out_of_range" };
  return { ok: true, value: centesimas };
}

/** Whole count >= 0; NULL when empty. */
export function parseNumeroResenas(raw: unknown): Campo<number | null> {
  if (blank(raw)) return { ok: true, value: null };
  const s = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
  if (!/^\d{1,9}$/.test(s)) return { ok: false, code: "invalid" };
  return { ok: true, value: Number(s) };
}

/** https URL on an Airbnb host; NULL when empty. */
export function parseUrlAnuncio(raw: unknown): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, code: "invalid" };
  const s = raw.trim();
  if (s.length > AIRBNB_URL_MAX) return { ok: false, code: "invalid" };
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return { ok: false, code: "invalid" };
  }
  return url.protocol === "https:" && esHostAirbnb(url.hostname) ? { ok: true, value: s } : { ok: false, code: "invalid" };
}

/** Panel body of `POST /panel/airbnb/guardar` (design D-7). */
export function parseAirbnb(body: unknown): AirbnbParse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { ok: false, fields: { form: "invalid" } };
  const b = body as Record<string, unknown>;
  const fields: FieldErrors = {};
  const calificacion = parseCalificacion(b["calificacion"]);
  if (!calificacion.ok) fields["calificacion"] = calificacion.code;
  const resenas = parseNumeroResenas(b["resenas"]);
  if (!resenas.ok) fields["resenas"] = resenas.code;
  const url = parseUrlAnuncio(b["url"]);
  if (!url.ok) fields["url"] = url.code;
  for (const sw of ["superanfitrion", "luxe"] as const) if (typeof b[sw] !== "boolean") fields[sw] = "invalid";
  if (!calificacion.ok || !resenas.ok || !url.ok || Object.keys(fields).length > 0) return { ok: false, fields };
  return {
    ok: true,
    data: {
      calificacion: calificacion.value,
      resenas: resenas.value,
      url: url.value,
      superanfitrion: b["superanfitrion"] === true,
      luxe: b["luxe"] === true,
    },
  };
}
