"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Whether "Volver arriba" shows: once the bottom edge of the page's first block (the home hero) has
 * gone above the viewport top, or, on a page without one, once the page has scrolled one viewport
 * height. Pure, so the threshold is unit-tested (change navegacion-home, design D-4).
 */
export function mostrarVolver(finUmbral: number | null, scrollY: number, altoViewport: number): boolean {
  if (finUmbral !== null) return finUmbral < 0;
  return scrollY > altoViewport;
}

/**
 * "Volver arriba" (change navegacion-home, design D-4): a small fixed button, bottom right inside the
 * safe-area insets, in the site's style (ivory, a 1 px ink line, an arrow drawn in currentColor; no
 * shadow, gradient or blur). Hidden (and out of the tab order) until the reader has scrolled past the
 * hero (`umbral`, a selector) or one viewport height. A click scrolls to the top (smoothly, or at once
 * under prefers-reduced-motion) and moves focus to the page's header, so the next Tab is its first
 * link. One passive scroll listener, coalesced in an animation frame; never calls preventDefault.
 */
export function VolverArriba({ etiqueta, umbral }: { etiqueta: string; umbral?: string }) {
  const [visible, setVisible] = useState(false);
  const frame = useRef(0);

  useEffect(() => {
    const medir = () => {
      frame.current = 0;
      const el = umbral ? document.querySelector(umbral) : null;
      setVisible(mostrarVolver(el ? el.getBoundingClientRect().bottom : null, window.scrollY, window.innerHeight));
    };
    const programar = () => {
      if (frame.current === 0) frame.current = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", programar, { passive: true });
    window.addEventListener("resize", programar, { passive: true });
    return () => {
      window.removeEventListener("scroll", programar);
      window.removeEventListener("resize", programar);
      if (frame.current !== 0) cancelAnimationFrame(frame.current);
    };
  }, [umbral]);

  const subir = () => {
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reducido ? "instant" : "smooth" });
    // Focus the top of the page without interrupting the scroll: the header (made focusable for this
    // only), so keyboard users continue from its first link.
    const destino = document.querySelector<HTMLElement>("header.hdr") ?? document.body;
    if (!destino.hasAttribute("tabindex")) destino.setAttribute("tabindex", "-1");
    destino.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      className="volver-arriba"
      data-volver-arriba=""
      data-visible={visible ? "si" : "no"}
      aria-label={etiqueta}
      title={etiqueta}
      aria-hidden={visible ? undefined : true}
      tabIndex={visible ? 0 : -1}
      onClick={subir}
    >
      <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true" focusable="false">
        <path d="M8 17V1.5M1.5 8L8 1.5L14.5 8" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </button>
  );
}
