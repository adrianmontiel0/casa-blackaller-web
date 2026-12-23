import { AIRBNB_DOMINIOS } from "./calendario";

export const URL_PUBLICA_MAX = 2048;

// Reuse the regional Airbnb domains without allowing calendar or admin subdomains.
// VRBO serves localized listings under vrbo.com, e.g. /es-mx/propiedad/p…vb.
const DOMINIOS = { airbnb: AIRBNB_DOMINIOS, vrbo: ["vrbo.com"] } as const;
const RUTAS = {
  airbnb: /^\/rooms\/\d+(?:\/reviews(?:\/\d+)?)?\/?$/,
  vrbo: /^\/(?:[a-z]{2}-[a-z]{2}\/(?:propiedad\/|location\/|cottage-rental\/)?)?p?\d+(?:vb|ha|a)?(?:\/reviews(?:\/\d+)?)?\/?$/,
};

/** Fail closed on read and write. Only listing paths and public review selectors may leave D1. */
export function urlPublica(plataforma: "airbnb" | "vrbo", raw: unknown): string | null {
  if (typeof raw !== "string" || (plataforma !== "airbnb" && plataforma !== "vrbo")) return null;
  const texto = raw.trim();
  if (texto.length > URL_PUBLICA_MAX || !/^https:\/\/[a-z0-9.-]+\//i.test(texto) || /[\s\\%]|\.\./.test(texto)) return null;
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = plataforma === "airbnb" ? url.hostname.replace(/^(?:www|es|fr|en|de|hi)\./, "") : url.hostname.replace(/^www\./, "");
  if (!DOMINIOS[plataforma].some((d) => host === d)) return null;
  if (!RUTAS[plataforma].test(url.pathname) || !/^(?:#reviews?|#review-\d+)?$/i.test(url.hash)) return null;
  for (const [key, value] of url.searchParams) {
    if (url.searchParams.getAll(key).length !== 1) return null;
    if (key === "modal" && value === "REVIEWS") continue;
    if ((key === "reviewId" || key === "review_id") && /^\d+$/.test(value)) continue;
    return null;
  }
  return url.href;
}
