// Change medios-la-casa (design D-1, D-2): derivative keys and URLs of the owner's photos and video.
// Pure and client-safe (no manifest import): the <Foto> component, the media route, the generator and
// the R2 upload scripts all build keys with these functions, so a key can never drift between them.
//
// R2 key:  media/<id>/<width>.<avif|webp|jpg>   (video: media/<id>/<height>.<mp4|webm>)
// URL:     /media/<id>/<width>.<ext>            (src/app/media/[...key]/route.ts reads env.MEDIA)

/** Widths generated for every photo, capped at the photo's own oriented width. */
export const ANCHOS = [480, 800, 1200, 1800, 2400] as const;

export const FORMATOS_FOTO = ["avif", "webp", "jpg"] as const;
export type FormatoFoto = (typeof FORMATOS_FOTO)[number];
export const FORMATOS_VIDEO = ["mp4", "webm"] as const;
export type FormatoVideo = (typeof FORMATOS_VIDEO)[number];

/** Content-Type of each derivative extension (route and upload script). */
export const TIPOS: Record<FormatoFoto | FormatoVideo, string> = {
  avif: "image/avif",
  webp: "image/webp",
  jpg: "image/jpeg",
  mp4: "video/mp4",
  webm: "video/webm",
};

/** Derivatives never change under a key (a new crop or source gets a new id): cache for a year. */
export const CACHE_INMUTABLE = "public, max-age=31536000, immutable";

/** A photo ready to render: id, oriented size of the original, its widths and the alt in one language. */
export type FotoDatos = {
  id: string;
  w: number;
  h: number;
  anchos: number[];
  alt: string;
  /** CSS object-position for crops (e.g. "50% 40%"); centre when absent. */
  foco?: string;
};

const ID = /^[a-z0-9][a-z0-9-]{1,62}$/;

/** True for a manifest id usable inside a key and a URL path segment. */
export function esIdValido(id: string): boolean {
  return ID.test(id);
}

/** Widths for a photo whose oriented original is `ancho` px wide (never upscaled; at least one). */
export function anchosDe(ancho: number): number[] {
  const anchos = ANCHOS.filter((a) => a <= ancho);
  return anchos.length > 0 ? [...anchos] : [ancho];
}

/** Height of a derivative of width `ancho` for a `w`×`h` original, rounded as sharp rounds it. */
export function altoDe(w: number, h: number, ancho: number): number {
  return Math.round((h * ancho) / w);
}

export function claveFoto(id: string, ancho: number, formato: FormatoFoto): string {
  if (!esIdValido(id)) throw new Error(`id de medio no válido: ${id}`);
  return `media/${id}/${ancho}.${formato}`;
}

export function claveVideo(id: string, alto: number, formato: FormatoVideo): string {
  if (!esIdValido(id)) throw new Error(`id de medio no válido: ${id}`);
  return `media/${id}/${alto}.${formato}`;
}

/** Public URL of a key: the media route serves `/<key>`. */
export function urlMedio(clave: string): string {
  return `/${clave}`;
}

/** `srcset` of one format: every width of the photo, smallest first. */
export function srcsetDe(foto: Pick<FotoDatos, "id" | "anchos">, formato: FormatoFoto): string {
  return foto.anchos.map((a) => `${urlMedio(claveFoto(foto.id, a, formato))} ${a}w`).join(", ");
}

/** Fallback `src` (JPG): the largest width up to 1200 px, else the smallest. */
export function srcRespaldo(foto: Pick<FotoDatos, "id" | "anchos">): string {
  const hasta1200 = foto.anchos.filter((a) => a <= 1200);
  const ancho = hasta1200.length > 0 ? Math.max(...hasta1200) : Math.min(...foto.anchos);
  return urlMedio(claveFoto(foto.id, ancho, "jpg"));
}

/**
 * Validates a requested key (route): `media/<id>/<n>.<ext>` with a known extension and a positive
 * integer size. Anything else (traversal, other prefixes, unknown types) is rejected before R2.
 */
export function analizarClave(clave: string): { id: string; tamano: number; formato: FormatoFoto | FormatoVideo } | null {
  const m = /^media\/([a-z0-9][a-z0-9-]{1,62})\/([1-9][0-9]{1,4})\.(avif|webp|jpg|mp4|webm)$/.exec(clave);
  if (!m) return null;
  return { id: m[1]!, tamano: Number(m[2]), formato: m[3] as FormatoFoto | FormatoVideo };
}
