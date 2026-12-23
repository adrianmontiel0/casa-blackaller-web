"use client";

import { useRef, useState } from "react";
import { fmt } from "@/i18n/config";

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

type ReviewsText = { cita: string; dotsLabel: string; dot: string; prev: string; next: string };

export type ResenaCarrusel = {
  id: number;
  texto: string;
  idioma: "es" | "en" | "fr" | "de" | "otro";
  nota: string | null;
  pie: string;
  origen: { href: string; label: string } | null;
};

export function ReviewsCarousel({ t, resenas, lang }: { t: ReviewsText; resenas: readonly ResenaCarrusel[]; lang: string }) {
  const [i, setI] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const total = resenas.length;
  if (!total) return null;
  const active = i % total;
  const go = (n: number) => setI((n + total) % total);

  return (
    <div
      data-carousel
      role="group"
      aria-label={t.dotsLabel}
      onKeyDown={(event) => {
        if (total < 2 || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const next = (active + (event.key === "ArrowRight" ? 1 : -1) + total) % total;
        if ((event.target as HTMLElement).closest("[data-origen], [data-dot], blockquote")) {
          event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-dot]")[next]?.focus({ preventScroll: true });
        }
        go(next);
      }}
      onTouchStart={({ touches }) => {
        const touch = touches[0];
        start.current = touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={({ changedTouches }) => {
        const touch = changedTouches[0];
        if (!start.current || !touch || total < 2) return;
        const dx = touch.clientX - start.current.x;
        const dy = touch.clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) go(active + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="review-slides" aria-live="polite" aria-atomic="true">
        {resenas.map((r, k) => (
          <figure key={r.id} className="slide" data-slide={k} inert={k !== active} aria-hidden={k !== active}>
            <blockquote className="disp" lang={r.idioma !== lang && r.idioma !== "otro" ? r.idioma : undefined} tabIndex={0}>
              {fmt(t.cita, { texto: r.texto })}
            </blockquote>
            {r.nota && <p className="mono" data-traducido="">{r.nota}</p>}
            <figcaption className="mono">{r.pie}</figcaption>
            {r.origen && <a className="lnk" data-origen href={r.origen.href} target="_blank" rel="noopener noreferrer">{r.origen.label}</a>}
          </figure>
        ))}
      </div>
      {total > 1 && (
        <div className="review-controls">
          <div className="dots" role="group" aria-label={t.dotsLabel}>
            {resenas.map((r, k) => (
              <button
                key={r.id}
                type="button"
                className={k === active ? "on" : ""}
                data-dot={k}
                aria-label={fmt(t.dot, { n: k + 1 })}
                aria-current={k === active}
                onClick={() => go(k)}
              />
            ))}
          </div>
          <div className="arrows">
            <button type="button" data-prev aria-label={t.prev} onClick={() => go(active - 1)}>
              <ArrowPrev />
            </button>
            <button type="button" data-next aria-label={t.next} onClick={() => go(active + 1)}>
              <ArrowNext />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
