import type { FieldErrors } from "./solicitud";

// "Cómo llegar" data the owner captures in /panel/ajustes (change como-llegar, design D-4, D-5).
// Every field may be empty (NULL): an empty time leaves its airport without a time on the home (never
// a placeholder); an empty link or empty directions leave that part out of a confirmed proposal.
// Pure, free of drizzle-orm (the panel form imports it too). Same field-code set as the other panel
// forms: `invalid` and `too_long`.
//
//   lap · sjd · lto  transfer time from La Paz / Los Cabos / Loreto airport: trimmed single-line
//                    text, 1..TRASLADO_MAX characters, no control characters ("25 min")
//   mapa             the house's Google Maps link: https, no credentials or port, at most MAPA_MAX
//                    characters, host google.com / www.google.com with a /maps path, maps.app.goo.gl,
//                    or goo.gl with a /maps path
//   indicaciones     access directions: multiline text (line breaks kept, CRLF → LF), at most
//                    INDICACIONES_MAX characters, no control characters other than line breaks / tabs

export const TRASLADO_MAX = 40;
export const MAPA_MAX = 500;
export const INDICACIONES_MAX = 600;

export const AEROPUERTOS = ["lap", "sjd", "lto"] as const;
export type Aeropuerto = (typeof AEROPUERTOS)[number];

export type Traslados = Record<Aeropuerto, string | null>;
export type DatosLlegada = Traslados & { mapa: string | null; indicaciones: string | null };
export type DatosLlegadaParse = { ok: true; data: DatosLlegada } | { ok: false; fields: FieldErrors };

type Campo<T> = { ok: true; value: T } | { ok: false; code: "invalid" | "too_long" };

const blank = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");
/** Control characters other than tab and line breaks. */
const CONTROL = new RegExp("[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f]");
const largo = (s: string) => [...s].length;

/** A transfer time: trimmed single-line text (inner whitespace folded); NULL when empty. */
export function parseTraslado(raw: unknown): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  if (typeof raw !== "string" || CONTROL.test(raw) || /[\r\n]/.test(raw.trim())) return { ok: false, code: "invalid" };
  const s = raw.trim().replace(/\s+/g, " ");
  return largo(s) > TRASLADO_MAX ? { ok: false, code: "too_long" } : { ok: true, value: s };
}

/** True for an https Google Maps link of the accepted hosts (no credentials, no port). */
export function esUrlGoogleMaps(s: string): boolean {
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  const ruta = url.pathname;
  const enMaps = ruta === "/maps" || ruta.startsWith("/maps/");
  if (host === "google.com" || host === "www.google.com") return enMaps;
  if (host === "maps.app.goo.gl") return ruta.length > 1;
  if (host === "goo.gl") return ruta.startsWith("/maps/") && ruta.length > "/maps/".length;
  return false;
}

/** The house's Google Maps link; NULL when empty. */
export function parseMapa(raw: unknown): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, code: "invalid" };
  const s = raw.trim();
  if (s.length > MAPA_MAX) return { ok: false, code: "too_long" };
  return /\s/.test(s) || !esUrlGoogleMaps(s) ? { ok: false, code: "invalid" } : { ok: true, value: s };
}

/** Access directions: line breaks kept (CRLF → LF, trailing spaces of each line dropped); NULL when empty. */
export function parseIndicaciones(raw: unknown): Campo<string | null> {
  if (blank(raw)) return { ok: true, value: null };
  if (typeof raw !== "string" || CONTROL.test(raw)) return { ok: false, code: "invalid" };
  const s = raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return largo(s) > INDICACIONES_MAX ? { ok: false, code: "too_long" } : { ok: true, value: s };
}

/** Panel body of `POST /panel/ajustes/llegada` {lap, sjd, lto, mapa, indicaciones}. */
export function parseDatosLlegada(body: unknown): DatosLlegadaParse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { ok: false, fields: { form: "invalid" } };
  const b = body as Record<string, unknown>;
  const fields: FieldErrors = {};
  const traslados: Partial<Traslados> = {};
  for (const k of AEROPUERTOS) {
    const r = parseTraslado(b[k]);
    if (r.ok) traslados[k] = r.value;
    else fields[k] = r.code;
  }
  const mapa = parseMapa(b["mapa"]);
  if (!mapa.ok) fields["mapa"] = mapa.code;
  const indicaciones = parseIndicaciones(b["indicaciones"]);
  if (!indicaciones.ok) fields["indicaciones"] = indicaciones.code;
  if (!mapa.ok || !indicaciones.ok || Object.keys(fields).length > 0) return { ok: false, fields };
  return {
    ok: true,
    data: { lap: traslados.lap ?? null, sjd: traslados.sjd ?? null, lto: traslados.lto ?? null, mapa: mapa.value, indicaciones: indicaciones.value },
  };
}
