"use client";

import { useState } from "react";
import { fmt, pad2 } from "@/i18n/config";

export function ArrowPrev() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M11 3.5 5.5 9l5.5 5.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowNext() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M7 3.5 12.5 9 7 14.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Home reviews (#huespedes): reviews shown one at a time, wrapping prev/next, one dot each, counter
 * "reseña NN de N" (replaces the main.js [data-carousel] block, RD-4). With no `resenas` (or an
 * empty list) it renders exactly the 10 [placeholder] slides of the static site (P-02, parity);
 * otherwise one slide per visible review from D1, in the order the server gave (design D-11).
 */
export type ReviewsText = { quote: string; caption: string; cita: string; dotsLabel: string; dot: string; prev: string; next: string };

/** One visible review as the page prepared it (design D-10/D-11): the text to show and its language,
 * the "traducido del …" note when it is a translation, and the localized caption. */
export type ResenaCarrusel = { texto: string; idioma: "es" | "en" | "fr" | "de" | "otro"; nota: string | null; pie: string };

const QUOTE = { margin: 0, fontSize: "clamp(26px, 2.8cqw, 40px)", lineHeight: 1.32, maxWidth: "22em" } as const;
const SLIDE = { margin: 0, display: "flex", flexDirection: "column", gap: 36 } as const;

export function ReviewsCarousel({ t, resenas, lang }: { t: ReviewsText; resenas?: readonly ResenaCarrusel[]; lang?: string }) {
  const reales = resenas && resenas.length > 0 ? resenas : null;
  const total = reales ? reales.length : 10;
  const [i, setI] = useState(0);
  const go = (n: number) => setI((n + total) % total);
  const reviews = Array.from({ length: total }, (_, k) => pad2(k + 1));
  return (
    <div data-carousel style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      {reales
        ? reales.map((r, k) => {
            // WCAG 3.1.2: text in another known language is marked; `otro` has no code to give.
            const cita = (
              <blockquote className="disp" lang={r.idioma !== lang && r.idioma !== "otro" ? r.idioma : undefined} style={QUOTE}>
                {fmt(t.cita, { texto: r.texto })}
              </blockquote>
            );
            return (
              <figure key={reviews[k]} className="slide" data-slide={k} hidden={k !== i} style={SLIDE}>
                {r.nota ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {cita}
                    <p className="mono" data-traducido="" style={{ fontSize: 12, opacity: 0.7 }}>
                      {r.nota}
                    </p>
                  </div>
                ) : (
                  cita
                )}
                <figcaption className="mono">{r.pie}</figcaption>
              </figure>
            );
          })
        : reviews.map((nn, k) => (
            <figure key={nn} className="slide" data-slide={k} hidden={k !== i} style={SLIDE}>
              <blockquote className="disp" style={QUOTE}>
                {fmt(t.quote, { nn })}
              </blockquote>
              <figcaption className="mono">{fmt(t.caption, { nn, total })}</figcaption>
            </figure>
          ))}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: 24,
          paddingTop: 24,
          borderTop: "1px solid rgba(42,40,41,.18)",
        }}
      >
        <div className="dots" role="group" aria-label={t.dotsLabel}>
          {reviews.map((nn, k) => (
            <button
              key={nn}
              type="button"
              className={k === i ? "on" : ""}
              data-dot={k}
              aria-label={fmt(t.dot, { n: k + 1 })}
              aria-current={k === i ? "true" : "false"}
              onClick={() => go(k)}
            ></button>
          ))}
        </div>
        <div className="arrows">
          <button type="button" data-prev aria-label={t.prev} onClick={() => go(i - 1)}>
            <ArrowPrev />
          </button>
          <button type="button" data-next aria-label={t.next} onClick={() => go(i + 1)}>
            <ArrowNext />
          </button>
        </div>
      </div>
    </div>
  );
}
