import type { FieldErrors } from "./solicitud";
import { URL_PUBLICA_MAX, urlPublica } from "./plataformas";

// Preserve the existing Airbnb contract. Absent CB-03 fields leave stored settings untouched.
export const AIRBNB_URL_MAX = URL_PUBLICA_MAX;
export const CALIFICACION_MAX_CENTESIMAS = 500;

export type AirbnbInput = {
  /** Hundredths: 4.98 is 498. */
  calificacion: number | null;
  resenas: number | null;
  url: string | null;
  resenasUrl?: string | null;
  vrboCalificacion?: number | null;
  vrboResenas?: number | null;
  vrboUrl?: string | null;
  vrboResenasUrl?: string | null;
  superanfitrion: boolean;
  luxe: boolean;
};
export type AirbnbParse = { ok: true; data: AirbnbInput } | { ok: false; fields: FieldErrors };

const blank = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

type Campo<T> = { ok: true; value: T } | { ok: false; code: "invalid" | "out_of_range" };

/** `4.98`, `4,98` or the number 4.98 → 498; NULL when empty. */
export function parseCalificacion(raw: unknown, max = CALIFICACION_MAX_CENTESIMAS): Campo<number | null> {
  if (blank(raw)) return { ok: true, value: null };
  const s = typeof raw === "number" ? (Number.isFinite(raw) ? String(raw) : "") : typeof raw === "string" ? raw.trim().replace(",", ".") : "";
  const m = /^(-?)(\d{1,6})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return { ok: false, code: "invalid" };
  const centesimas = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
  if (m[1] === "-" && centesimas > 0) return { ok: false, code: "out_of_range" };
  if (centesimas > max) return { ok: false, code: "out_of_range" };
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
export function parseUrlAnuncio(raw: unknown, plataforma: "airbnb" | "vrbo" = "airbnb"): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  const value = urlPublica(plataforma, raw);
  return value ? { ok: true, value } : { ok: false, code: "invalid" };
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
  const resenasUrl = parseUrlAnuncio(b.resenasUrl);
  const vrboCalificacion = parseCalificacion(b.vrboCalificacion, 1000);
  const vrboResenas = parseNumeroResenas(b.vrboResenas);
  const vrboUrl = parseUrlAnuncio(b.vrboUrl, "vrbo");
  const vrboResenasUrl = parseUrlAnuncio(b.vrboResenasUrl, "vrbo");
  for (const [key, campo] of Object.entries({ resenasUrl, vrboCalificacion, vrboResenas, vrboUrl, vrboResenasUrl })) {
    if (!campo.ok) fields[key] = campo.code;
  }
  for (const sw of ["superanfitrion", "luxe"] as const) if (typeof b[sw] !== "boolean") fields[sw] = "invalid";
  if (!calificacion.ok || !resenas.ok || !url.ok || !resenasUrl.ok || !vrboCalificacion.ok || !vrboResenas.ok || !vrboUrl.ok || !vrboResenasUrl.ok || Object.keys(fields).length > 0) return { ok: false, fields };
  return {
    ok: true,
    data: {
      calificacion: calificacion.value,
      resenas: resenas.value,
      url: url.value,
      resenasUrl: "resenasUrl" in b ? resenasUrl.value : undefined,
      vrboCalificacion: "vrboCalificacion" in b ? vrboCalificacion.value : undefined,
      vrboResenas: "vrboResenas" in b ? vrboResenas.value : undefined,
      vrboUrl: "vrboUrl" in b ? vrboUrl.value : undefined,
      vrboResenasUrl: "vrboResenasUrl" in b ? vrboResenasUrl.value : undefined,
      superanfitrion: b["superanfitrion"] === true,
      luxe: b["luxe"] === true,
    },
  };
}
