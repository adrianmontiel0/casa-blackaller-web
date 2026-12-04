import type { CSSProperties } from "react";
import { altoDe, srcRespaldo, srcsetDe, type FotoDatos } from "@/lib/medios/claves";

/** A photo still served from public/assets/img (slots the change keeps as they are). */
export type FotoEstatica = { src: string; alt: string };
export type FotoSlot = FotoDatos | FotoEstatica;

export const esEstatica = (f: FotoSlot): f is FotoEstatica => "src" in f;

/**
 * Change medios-la-casa (design D-1): one owner photo from R2 as <picture> — AVIF and WebP sources and
 * a JPG <img> with srcset/sizes, width/height (the box ratio is known before decode: no CLS), lazy
 * unless `prioridad` (the hero: eager, fetchpriority=high; its preload is in the page). The <picture>
 * is `display: contents` (src/styles/medios.css), so the <img> keeps the exact place and classes the
 * plain <img> had (`.photo`, `.bg`). A `FotoEstatica` renders the plain <img> it always was.
 * No hooks: renders in server components and inside client islands.
 */
export function Foto({
  foto,
  sizes,
  className = "photo",
  prioridad = false,
  style,
}: {
  foto: FotoSlot;
  /** `sizes` of the slot, e.g. "(min-width: 980px) 50vw, 100vw". */
  sizes: string;
  className?: string;
  prioridad?: boolean;
  style?: CSSProperties;
}) {
  if (esEstatica(foto)) {
    return <img className={className} src={foto.src} alt={foto.alt} loading={prioridad ? "eager" : "lazy"} style={style} />;
  }
  const ancho = Math.min(1200, foto.anchos[foto.anchos.length - 1] ?? foto.w);
  const estilo = foto.foco ? { objectPosition: foto.foco, ...style } : style;
  return (
    <picture className="foto" data-foto={foto.id}>
      <source type="image/avif" srcSet={srcsetDe(foto, "avif")} sizes={sizes} />
      <source type="image/webp" srcSet={srcsetDe(foto, "webp")} sizes={sizes} />
      <img
        className={className}
        src={srcRespaldo(foto)}
        srcSet={srcsetDe(foto, "jpg")}
        sizes={sizes}
        width={ancho}
        height={altoDe(foto.w, foto.h, ancho)}
        alt={foto.alt}
        loading={prioridad ? "eager" : "lazy"}
        decoding={prioridad ? "sync" : "async"}
        fetchPriority={prioridad ? "high" : undefined}
        style={estilo}
      />
    </picture>
  );
}
