// Change medios-la-casa (design D-1): the committed manifest resolved for rendering. Server-side by
// convention (pages and server components): client islands receive resolved `FotoDatos` as props,
// so the manifest with its four alt languages never ships to the browser.
import type { Locale } from "@/i18n/config";
import { anchosDe, claveVideo, type FotoDatos } from "./claves";
import manifiesto from "./manifest.json";

export type EntradaFoto = {
  id: string;
  src: string;
  w: number;
  h: number;
  o: "h" | "v";
  alt: Record<Locale, string>;
  foco?: string;
  /** Video poster: second of the source video the frame is taken from. */
  cuadro?: number;
  /** Official Airbnb space label (photos of the owner's Airbnb tour, Airbnb-recorrido/). */
  espacio?: string;
};

export type EntradaVideo = { id: string; src: string; inicio: number; duracion: number; alto: number; poster: string };

export type Manifiesto = {
  anchos: number[];
  excluidas: string[];
  excluidasRecorrido: Array<{ archivo: string; motivo: string }>;
  fotos: EntradaFoto[];
  videos: EntradaVideo[];
};

export const MANIFIESTO = manifiesto as unknown as Manifiesto;

const POR_ID = new Map(MANIFIESTO.fotos.map((f) => [f.id, f]));

/** The manifest entry of a photo id; throws for an unknown id (a typo must fail the build, not 404). */
export function entradaFoto(id: string): EntradaFoto {
  const f = POR_ID.get(id);
  if (!f) throw new Error(`foto sin entrada en el manifiesto: ${id}`);
  return f;
}

/** A photo resolved in one language. */
export function foto(id: string, lang: Locale): FotoDatos {
  const f = entradaFoto(id);
  return { id: f.id, w: f.w, h: f.h, anchos: anchosDe(f.w), alt: f.alt[lang], ...(f.foco ? { foco: f.foco } : {}) };
}

export type VideoDatos = { mp4: string; webm: string; poster: FotoDatos };

/** A looping video: its two encodings and the poster photo in one language. */
export function video(id: string, lang: Locale): VideoDatos {
  const v = MANIFIESTO.videos.find((x) => x.id === id);
  if (!v) throw new Error(`video sin entrada en el manifiesto: ${id}`);
  return { mp4: `/${claveVideo(v.id, v.alto, "mp4")}`, webm: `/${claveVideo(v.id, v.alto, "webm")}`, poster: foto(v.poster, lang) };
}
