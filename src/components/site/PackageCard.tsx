"use client";

import { useState, type CSSProperties } from "react";
import { fmt, pad2 } from "@/i18n/config";
import { Foto, type FotoSlot } from "./Foto";
import { PhotoPlaceholder } from "./Section";

export type Package = {
  /** Stable package key (OQ-10): the option value of the paquete select. */
  value: string;
  title: string;
  text: string;
  photo?: FotoSlot;
};

/**
 * Experience `.pk` grid. "Solicitar información" on a card preselects its package in the form,
 * outlines the card (`.on`) and scrolls to #solicitar (smooth unless reduced motion; main.js
 * [data-pick-pkg] block). The second card starts selected, as in the static page.
 */
export function PackageCards({
  packages,
  cardColor,
  t,
}: {
  packages: Package[];
  cardColor: string;
  t: { packageNumber: string; packageDetails: string; cta: string; photoPending: string };
}) {
  const [on, setOn] = useState(1);
  const pick = (k: number, value: string) => {
    setOn(k);
    const select = document.querySelector<HTMLSelectElement>('select[name="paquete"]');
    if (select) select.value = value;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("solicitar")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <div className="pk">
      {packages.map((p, k) => (
        <article
          key={p.value}
          className={k === on ? "card on" : "card"}
          data-pkg={k}
          style={{ "--k": cardColor } as CSSProperties}
        >
          <div className="img">
            {p.photo ? (
              <Foto foto={p.photo} sizes="(min-width: 980px) 30vw, 100vw" />
            ) : (
              <PhotoPlaceholder
                label={t.photoPending}
                iso="/assets/img/isotipo-blanco.png"
                style={{ backgroundColor: "rgba(246,241,235,.14)", color: "#F6F1EB" }}
              />
            )}
          </div>
          <p className="mono" style={{ opacity: 0.75 }}>
            {fmt(t.packageNumber, { nn: pad2(k + 1) })}
          </p>
          <h3 className="disp h3">{p.title}</h3>
          <p className="small" style={{ opacity: 0.9 }}>
            {p.text}
          </p>
          <p className="mono" style={{ opacity: 0.75 }}>
            {t.packageDetails}
          </p>
          <button
            type="button"
            className="btn btn-line"
            style={{ alignSelf: "flex-start", color: "#F6F1EB" }}
            data-pick-pkg={p.value}
            onClick={() => pick(k, p.value)}
          >
            {t.cta}
          </button>
        </article>
      ))}
    </div>
  );
}
