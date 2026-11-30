"use client";

import { useState } from "react";
import { fmt, pad2 } from "@/i18n/config";
import { ArrowNext, ArrowPrev } from "./ReviewsCarousel";
import { PhotoPlaceholder, selectByArrowKeys } from "./Section";

// Room names, photos and details stay [placeholders] until the client supplies them (P-02).
const PHOTOS = 3;

export type RoomsText = {
  title: string;
  listLabel: string;
  names: string[];
  photo: string;
  dotsLabel: string;
  dot: string;
  prev: string;
  next: string;
  description: string;
  capacity: string;
  features: string;
};

/** One room's 3-photo carousel with dots and wrapping prev/next; each room keeps its own position. */
function RoomCarousel({ room, t }: { room: string; t: RoomsText }) {
  const [i, setI] = useState(0);
  const go = (n: number) => setI((n + PHOTOS) % PHOTOS);
  return (
    <div data-carousel style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {Array.from({ length: PHOTOS }, (_, k) => (
        <div key={k} className="rstage" data-slide={k} hidden={k !== i}>
          <PhotoPlaceholder label={fmt(t.photo, { room, n: k + 1, total: PHOTOS })} />
        </div>
      ))}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
        <div className="dots" role="group" aria-label={t.dotsLabel}>
          {Array.from({ length: PHOTOS }, (_, k) => (
            <button
              key={k}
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

/** #habitaciones: 4 tabs (role=tab, aria-selected), each selecting its panel (RD-4). */
export function RoomsTabs({ t }: { t: RoomsText }) {
  const [on, setOn] = useState(0);
  return (
    <div className="pad wrap rooms">
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <h2 className="disp h2">{t.title}</h2>
        <div className="rlist" role="tablist" aria-label={t.listLabel}>
          {t.names.map((room, k) => (
            <button
              key={k}
              type="button"
              className={k === on ? "on" : ""}
              role="tab"
              data-room={k}
              aria-selected={k === on ? "true" : "false"}
              tabIndex={k === on ? 0 : -1}
              onClick={() => setOn(k)}
              onKeyDown={(e) => selectByArrowKeys(e, k, t.names.length, setOn, "[data-room]")}
            >
              <span className="disp h3" style={{ fontSize: 22 }}>
                {room}
              </span>
              <span className="mono">{pad2(k + 1)}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        {t.names.map((room, k) => (
          <div key={k} data-room-panel={k} hidden={k !== on} role="tabpanel">
            <RoomCarousel room={room} t={t} />
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "24px 48px",
                marginTop: 28,
              }}
            >
              <p className="small">{t.description}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <p className="mono" style={{ color: "#5D4A50" }}>
                  {t.capacity}
                </p>
                <p className="mono" style={{ color: "#5D4A50" }}>
                  {t.features}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
