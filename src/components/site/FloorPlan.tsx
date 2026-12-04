"use client";

import { useState } from "react";
import { fmt, pad2 } from "@/i18n/config";
import { Foto, type FotoSlot } from "./Foto";
import { PhotoPlaceholder, selectByArrowKeys } from "./Section";

// Spot positions of the static plan (docs/ROUTE_MAP.md §3.2); titles and texts come from the
// dictionary, the photos from the page (change medios-la-casa: owner photos from R2, resolved on the
// server). The plan itself is illustrative until the client's CAD arrives (P-02).
const SPOTS: Array<{ left: string; top: string }> = [
  { left: "42%", top: "71%" },
  { left: "21%", top: "26%" },
  { left: "40%", top: "32%" },
  { left: "60%", top: "26%" },
  { left: "83%", top: "30%" },
  { left: "73%", top: "72%" },
];

const SIZES = "(min-width: 980px) 30vw, 100vw";

export type FloorPlanText = {
  planNote: string;
  photoPending: string;
  counter: string;
  spots: Array<{ title: string; text: string }>;
};

/** `.plan`: six spot buttons over the plan; the pressed spot's panel shows beside it (RD-4). */
export function FloorPlan({ t, fotos }: { t: FloorPlanText; fotos: Array<FotoSlot | null> }) {
  const [on, setOn] = useState(0);
  const total = pad2(SPOTS.length);
  return (
    <div className="plan">
      <div className="planbox">
        <svg
          viewBox="0 0 800 500"
          fill="none"
          aria-hidden="true"
          stroke="#A98C79"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M90 70 H560 V300 H90 Z" />
          <path d="M240 70 V210 M240 250 V300 M400 70 V140 M400 180 V300 M90 190 H200 M440 190 H560" />
          <path d="M600 90 H730 V230 H600 Z M600 170 H660" />
          <path d="M90 300 V400 Q90 410 100 410 H700 Q710 410 710 400 V300" strokeDasharray="2 6" />
          <path d="M150 335 H520 V378 H150 Z" stroke="#7E9AA2" />
          <path d="M560 335 Q600 330 610 360 Q600 385 560 380 Z" stroke="#7E9AA2" />
          <path d="M60 460 Q300 440 520 452 T760 446" stroke="#7E9AA2" strokeDasharray="1 7" />
        </svg>
        {SPOTS.map((s, k) => (
          <button
            key={s.left + s.top}
            type="button"
            className={k === on ? "spot on" : "spot"}
            data-spot={k}
            style={{ left: s.left, top: s.top }}
            aria-label={`${pad2(k + 1)} ${t.spots[k]?.title ?? ""}`.trim()}
            aria-pressed={k === on ? "true" : "false"}
            tabIndex={k === on ? 0 : -1}
            onClick={() => setOn(k)}
            onKeyDown={(e) => selectByArrowKeys(e, k, SPOTS.length, setOn, "[data-spot]")}
          >
            {pad2(k + 1)}
          </button>
        ))}
        <p className="mono" style={{ position: "absolute", left: 18, bottom: 14, color: "#5D4A50", fontSize: 12 }}>
          {t.planNote}
        </p>
      </div>
      <div>
        {SPOTS.map((s, k) => {
          const foto = fotos[k] ?? null;
          return (
          <div
            key={s.left + s.top}
            data-spot-panel={k}
            hidden={k !== on}
            style={{ display: "flex", flexDirection: "column", gap: 18 }}
          >
            <div style={{ aspectRatio: "4/3" }}>
              {foto ? (
                <Foto foto={foto} sizes={SIZES} />
              ) : (
                <PhotoPlaceholder label={t.photoPending} />
              )}
            </div>
            <p className="mono" style={{ color: "#5D4A50" }}>
              {fmt(t.counter, { n: pad2(k + 1), total })}
            </p>
            <h3 className="disp h3">{t.spots[k]?.title}</h3>
            <p className="small">{t.spots[k]?.text}</p>
          </div>
          );
        })}
      </div>
    </div>
  );
}
