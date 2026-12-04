"use client";

import { useState } from "react";
import { Foto, type FotoSlot } from "./Foto";
import { PhotoPlaceholder, Section, selectByArrowKeys } from "./Section";

// Colours of the static #galeria (docs/ROUTE_MAP.md §3.4); data-bg/data-fg recolour the section.
// Names, captions, texts and placeholder labels come from the dictionary; the photos (three per
// moment, owner photos from R2 or the kept static files) come from the page (change medios-la-casa).
const MOMENTS: Array<{ bg: string; fg: string }> = [
  { bg: "#F6F1EB", fg: "#2A2829" },
  { bg: "#EFE4DA", fg: "#2A2829" },
  { bg: "#E7D2C3", fg: "#2A2829" },
  { bg: "#3A2F33", fg: "#F6F1EB" },
];

/** `sizes` of the slots: a is the tall 7/12 column, b and c the 5/12 column (one column on phones). */
const SIZES = { a: "(min-width: 980px) 55vw, 100vw", b: "(min-width: 980px) 40vw, 100vw", c: "(min-width: 980px) 40vw, 100vw" } as const;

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
export function TimeOfDayGallery({ t, fotos }: { t: GalleryText; fotos: Array<Array<FotoSlot | null>> }) {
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
              {SLOTS.map((slot, s) => {
                const photo = fotos[k]?.[s] ?? null;
                return (
                <figure key={slot} className={slot} style={{ margin: 0, position: "relative" }}>
                  {photo ? (
                    <Foto foto={photo} sizes={SIZES[slot]} />
                  ) : (
                    <PhotoPlaceholder label={t.moments[k]?.alts[s] ?? ""} />
                  )}
                </figure>
                );
              })}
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
