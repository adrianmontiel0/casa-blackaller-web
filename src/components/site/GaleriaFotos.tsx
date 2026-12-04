"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type TouchEvent } from "react";
import { fmt } from "@/i18n/config";
import type { FotoDatos } from "@/lib/medios/claves";
import { mosaico } from "@/lib/medios/mosaico";
import { Foto } from "./Foto";
import { ArrowNext, ArrowPrev } from "./ReviewsCarousel";

export type GaleriaTexto = {
  /** Dialog name, e.g. "Fotos de {seccion}". */
  dialogo: string;
  cerrar: string;
  anterior: string;
  siguiente: string;
  /** "{n} / {total}". */
  contador: string;
  /** Thumbnail button name, e.g. "Ampliar foto {n} de {total}: {alt}". */
  ampliar: string;
};

/** Smallest horizontal travel (px) that counts as a swipe in the lightbox. */
const SWIPE = 48;

/**
 * Change medios-la-casa (design D-4, D-5): the photos of one section as buttons — a mosaic of rows
 * (/la-casa: every photo whole, rows of one height) or a horizontal strip (Tierra) — and the lightbox
 * that pages through exactly those photos. The lightbox is a native modal <dialog> (showModal: the
 * page behind is inert, Escape closes it) with its own Tab / Shift+Tab cycle, so focus stays inside; ArrowLeft / ArrowRight and a swipe
 * move between photos, wrapping; the counter is announced; the alt text is the caption. Closing
 * returns focus to the thumbnail that opened it. Only the open photo is fetched (lazy grid, one
 * <Foto> in the dialog).
 */
export function GaleriaFotos({
  fotos,
  seccion,
  t,
  variante = "mosaico",
  prioridadPrimera = false,
}: {
  fotos: FotoDatos[];
  /** Section title: names the dialog and the strip region. */
  seccion: string;
  t: GaleriaTexto;
  variante?: "mosaico" | "tira";
  /** The page's first photo (/la-casa): eager and high priority, everything else lazy. */
  prioridadPrimera?: boolean;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const cerrarBoton = useRef<HTMLButtonElement>(null);
  const origen = useRef<HTMLElement | null>(null);
  const toque = useRef<number | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const total = fotos.length;

  const abrir = (indice: number, boton: HTMLElement) => {
    origen.current = boton;
    setAbierta(indice);
  };
  const mover = useCallback((paso: number) => setAbierta((i) => (i === null ? i : (i + paso + total) % total)), [total]);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierta !== null && !d.open) {
      d.showModal();
      cerrarBoton.current?.focus();
    }
  }, [abierta]);

  // Native close (Escape, the Cerrar button, form method=dialog): state back to closed, focus back.
  const alCerrar = () => {
    setAbierta(null);
    origen.current?.focus({ preventScroll: true });
  };
  const teclas = (e: KeyboardEvent<HTMLDialogElement>) => {
    // Focus trap: Tab and Shift+Tab cycle through the dialog's own controls (showModal keeps the
    // page inert but would let focus leave for the browser's toolbar).
    if (e.key === "Tab") {
      const controles = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button"));
      const primero = controles[0];
      const ultimo = controles[controles.length - 1];
      if (!primero || !ultimo) return;
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      mover(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      mover(-1);
    }
  };
  const inicioToque = (e: TouchEvent) => {
    toque.current = e.changedTouches[0]?.clientX ?? null;
  };
  const finToque = (e: TouchEvent) => {
    const x0 = toque.current;
    const x1 = e.changedTouches[0]?.clientX;
    toque.current = null;
    if (x0 === null || x1 === undefined || Math.abs(x1 - x0) < SWIPE) return;
    mover(x1 < x0 ? 1 : -1);
  };

  const boton = (f: FotoDatos, indice: number, sizes: string, style?: CSSProperties) => (
    <button
      key={f.id}
      type="button"
      className="gf-celda"
      data-indice={indice}
      aria-haspopup="dialog"
      aria-label={fmt(t.ampliar, { n: indice + 1, total, alt: f.alt })}
      style={style}
      onClick={(e) => abrir(indice, e.currentTarget)}
    >
      <Foto foto={f} sizes={sizes} prioridad={prioridadPrimera && indice === 0} />
    </button>
  );

  const actual = abierta === null ? null : fotos[abierta];
  return (
    <>
      {variante === "mosaico" ? (
        <div className="gf-mosaico" data-galeria={seccion}>
          {mosaico(fotos).map((fila) => (
            <div key={fila[0]?.foto.id} className={`gf-fila gf-n${fila.length}`}>
              {fila.map((c) => boton(c.foto, c.indice, c.sizes, { flexGrow: c.ratio, aspectRatio: `${c.foto.w} / ${c.foto.h}` }))}
            </div>
          ))}
        </div>
      ) : (
        <div className="gf-tira" role="region" aria-label={seccion} tabIndex={0} data-galeria={seccion}>
          {fotos.map((f, k) => boton(f, k, "(min-width: 980px) 30vw, 80vw", { aspectRatio: `${f.w} / ${f.h}` }))}
        </div>
      )}
      <dialog
        ref={dialogo}
        className="gf-lb"
        aria-label={fmt(t.dialogo, { seccion })}
        onClose={alCerrar}
        onKeyDown={teclas}
        onTouchStart={inicioToque}
        onTouchEnd={finToque}
      >
        {actual ? (
          <>
            <div className="gf-lb-barra">
              <p className="mono" aria-live="polite" data-contador="">
                {fmt(t.contador, { n: (abierta ?? 0) + 1, total })}
              </p>
              <button ref={cerrarBoton} type="button" className="btn btn-line" onClick={() => dialogo.current?.close()}>
                {t.cerrar}
              </button>
            </div>
            <figure className="gf-lb-figura">
              <Foto key={actual.id} foto={actual} sizes="100vw" className="gf-lb-img" prioridad />
              <figcaption className="small">{actual.alt}</figcaption>
            </figure>
            {total > 1 ? (
              <div className="gf-lb-flechas">
                <button type="button" aria-label={t.anterior} data-lb-anterior="" onClick={() => mover(-1)}>
                  <ArrowPrev />
                </button>
                <button type="button" aria-label={t.siguiente} data-lb-siguiente="" onClick={() => mover(1)}>
                  <ArrowNext />
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </dialog>
    </>
  );
}
