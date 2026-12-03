"use client";

import { useCallback, useLayoutEffect, useRef, type InputEvent, type Ref, type TextareaHTMLAttributes } from "react";
import { propsCampo } from "./ErroresFormulario";

// The one textarea of the app (change ajustes-formularios-fechas, design D-11, RD-F5): about three
// lines at rest (`rows={3}`; src/styles/forms.css keeps today's 96 px minimum), grows with its content
// up to `maxFilas` lines (default 12 = the 309 px max-height of forms.css), then keeps that height and
// scrolls (`data-al-maximo`). The height is recomputed on mount, on every input and whenever a
// controlled `value` changes, so a stored long text opens at its content height and deleting shrinks
// it; a width change (shown after being hidden, a resized viewport) recomputes it too. Native props
// pass through; `error` / `describedBy` merge the shared ARIA wiring (`propsCampo`).

export type AreaTextoProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "rows"> & {
  id: string;
  /** Lines before the box stops growing and scrolls. */
  maxFilas?: number;
  /** The field's error message (null / empty when valid): aria-invalid + aria-describedby `<id>-error`. */
  error?: string | null;
  /** Other description ids kept in aria-describedby. */
  describedBy?: string;
  ref?: Ref<HTMLTextAreaElement>;
};

const px = (v: string) => Number.parseFloat(v) || 0;

/** Sets the height to the content's (border-box), capped at `maxFilas` lines; marks the capped state. */
function ajustar(el: HTMLTextAreaElement, maxFilas: number) {
  // Not displayed (a closed <details>, a hidden panel): nothing to measure; the width watcher
  // below recomputes once it is shown.
  if (el.getClientRects().length === 0) return;
  const cs = getComputedStyle(el);
  const lineHeight = px(cs.lineHeight) || px(cs.fontSize) * 1.4;
  const marco = px(cs.paddingTop) + px(cs.paddingBottom) + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
  const tope = Math.min(lineHeight * maxFilas + marco, px(cs.maxHeight) || Number.POSITIVE_INFINITY);
  el.style.height = "auto";
  const contenido = el.scrollHeight + px(cs.borderTopWidth) + px(cs.borderBottomWidth);
  const alMaximo = contenido > tope + 0.5;
  el.style.height = `${alMaximo ? tope : contenido}px`;
  el.toggleAttribute("data-al-maximo", alMaximo);
}

export function AreaTexto({ maxFilas = 12, error, describedBy, ref, onInput, value, ...rest }: AreaTextoProps) {
  const propio = useRef<HTMLTextAreaElement | null>(null);

  const conectar = useCallback(
    (el: HTMLTextAreaElement | null) => {
      propio.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  // Mount and every controlled value change (also an edit form opening with a stored long text).
  useLayoutEffect(() => {
    if (propio.current) ajustar(propio.current, maxFilas);
  }, [value, maxFilas]);

  // A width change (shown after being hidden, a viewport change) re-wraps the text: recompute.
  useLayoutEffect(() => {
    const el = propio.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let ancho = el.clientWidth;
    const observador = new ResizeObserver(() => {
      if (el.clientWidth === ancho) return;
      ancho = el.clientWidth;
      ajustar(el, maxFilas);
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, [maxFilas]);

  const alEscribir = (e: InputEvent<HTMLTextAreaElement>) => {
    ajustar(e.currentTarget, maxFilas);
    onInput?.(e);
  };

  return (
    <textarea
      {...rest}
      {...(value !== undefined ? { value } : {})}
      {...propsCampo(rest.id, error, describedBy ?? rest["aria-describedby"])}
      ref={conectar}
      rows={3}
      data-area-texto=""
      onInput={alEscribir}
    />
  );
}
