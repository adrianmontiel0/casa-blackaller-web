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
 * Home reviews (#huespedes): 10 reviews shown one at a time, wrapping prev/next, 10 dots, counter
 * "reseña NN de 10" (replaces the main.js [data-carousel] block, RD-4). The texts stay
 * [placeholders] until the client supplies the real Airbnb reviews (P-02).
 */
export type ReviewsText = { quote: string; caption: string; dotsLabel: string; dot: string; prev: string; next: string };

export function ReviewsCarousel({ t }: { t: ReviewsText }) {
  const total = 10;
  const [i, setI] = useState(0);
  const go = (n: number) => setI((n + total) % total);
  const reviews = Array.from({ length: total }, (_, k) => pad2(k + 1));
  return (
    <div data-carousel style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      {reviews.map((nn, k) => (
        <figure
          key={nn}
          className="slide"
          data-slide={k}
          hidden={k !== i}
          style={{ margin: 0, display: "flex", flexDirection: "column", gap: 36 }}
        >
          <blockquote
            className="disp"
            style={{ margin: 0, fontSize: "clamp(26px, 2.8cqw, 40px)", lineHeight: 1.32, maxWidth: "22em" }}
          >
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
