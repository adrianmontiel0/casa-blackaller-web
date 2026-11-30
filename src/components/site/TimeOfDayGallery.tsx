"use client";

import { useState } from "react";
import { PhotoPlaceholder, Section, selectByArrowKeys } from "./Section";

// Colours and photos of the static #galeria (docs/ROUTE_MAP.md §3.4); data-bg/data-fg recolour the
// section. Names, captions, texts, alts and placeholder labels come from the dictionary.
const MOMENTS: Array<{ bg: string; fg: string; photos: [string | null, string | null, string | null] }> = [
  { bg: "#F6F1EB", fg: "#2A2829", photos: ["/assets/img/sillas-amanecer.jpg", "/assets/img/comedor-amanecer.jpg", null] },
  { bg: "#EFE4DA", fg: "#2A2829", photos: ["/assets/img/casa-fachada.jpg", null, null] },
  {
    bg: "#E7D2C3",
    fg: "#2A2829",
    photos: ["/assets/img/terraza-atardecer.jpg", "/assets/img/agave-atardecer.jpg", "/assets/img/escultura-contraluz.jpg"],
  },
  {
    bg: "#3A2F33",
    fg: "#F6F1EB",
    photos: ["/assets/img/comedor-noche.jpg", "/assets/img/busto-noche.jpg", "/assets/img/comedor-anochecer.jpg"],
  },
];

export type GalleryText = {
  tab: string;
  title: string;
  tabsLabel: string;
  /** `alts[i]` is the photo's alt text, or the placeholder label when that slot has no photo yet. */
  moments: Array<{ name: string; caption: string; text: string; alts: string[] }>;
};

const SLOTS = ["a", "b", "c"] as const;

/**
 * #galeria: 4 time-of-day tabs. The selected tab shows its 3 photos and caption and sets the
 * section's `--c` and text colour (the existing 1.4 s colour transition of `.sec`, RD-4).
 */
export function TimeOfDayGallery({ t }: { t: GalleryText }) {
  const [on, setOn] = useState(2);
  const current = MOMENTS[on] ?? MOMENTS[2]!;
  return (
    <Section id="galeria" data-gallery c={current.bg} tab={t.tab} style={{ color: current.fg }}>
      <div className="pad wrap">
        <h2 className="disp h2">{t.title}</h2>
        <div className="tod" role="tablist" aria-label={t.tabsLabel}>
          {MOMENTS.map((m, k) => (
            <button
              key={m.bg}
              type="button"
              className={k === on ? "on" : ""}
              role="tab"
              data-tod={k}
              data-bg={m.bg}
              data-fg={m.fg}
              aria-selected={k === on ? "true" : "false"}
              tabIndex={k === on ? 0 : -1}
              onClick={() => setOn(k)}
              onKeyDown={(e) => selectByArrowKeys(e, k, MOMENTS.length, setOn, "[data-tod]")}
            >
              <span className="m"></span>
              <span className="t">{t.moments[k]?.name}</span>
            </button>
          ))}
        </div>
        {MOMENTS.map((m, k) => (
          <div key={m.bg} data-tod-panel={k} hidden={k !== on} role="tabpanel">
            <p className="mono" style={{ opacity: 0.8, marginBottom: 24 }}>
              {t.moments[k]?.caption}
            </p>
            <div className="gal fade">
              {m.photos.map((photo, s) => (
                <figure key={SLOTS[s]} className={SLOTS[s]} style={{ margin: 0, position: "relative" }}>
                  {photo ? (
                    <img className="photo" src={photo} alt={t.moments[k]?.alts[s]} loading="lazy" />
                  ) : (
                    <PhotoPlaceholder label={t.moments[k]?.alts[s] ?? ""} />
                  )}
                </figure>
              ))}
            </div>
            <p className="small" style={{ marginTop: 28, maxWidth: "36em", opacity: 0.85 }}>
              {t.moments[k]?.text}
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}
