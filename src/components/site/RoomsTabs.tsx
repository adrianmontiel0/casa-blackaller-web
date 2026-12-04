"use client";

import { useState } from "react";
import { fmt, pad2 } from "@/i18n/config";
import type { FotoDatos } from "@/lib/medios/claves";
import { Foto } from "./Foto";
import { ArrowNext, ArrowPrev } from "./ReviewsCarousel";
import { selectByArrowKeys } from "./Section";

// Change medios-la-casa (Lead scope update): the four bedrooms of the owner's Airbnb listing, each
// with its own photos and bathroom (src/lib/medios/la-casa.ts, the same photos as /la-casa). A room
// shows as many photos as it has; with one photo there is no carousel control.
const SIZES = "(min-width: 980px) 58vw, 100vw";

export type RoomsText = {
  title: string;
  listLabel: string;
  names: string[];
  /** Beds of each room (listing), under its name in the tab. */
  camas: string[];
  dotsLabel: string;
  dot: string;
  prev: string;
  next: string;
  description: string;
  capacity: string;
  /** Amenities of each room (listing). */
  features: string[];
};

/** One room's carousel with dots and wrapping prev/next; each room keeps its own position. */
function RoomCarousel({ fotos, t }: { fotos: FotoDatos[]; t: RoomsText }) {
  const [i, setI] = useState(0);
  const total = fotos.length;
  const go = (n: number) => setI((n + total) % total);
  return (
    <div data-carousel style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {fotos.map((f, k) => (
        <div key={f.id} className="rstage" data-slide={k} hidden={k !== i}>
          <Foto foto={f} sizes={SIZES} />
        </div>
      ))}
      {total > 1 ? (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 20 }}>
          <div className="dots" role="group" aria-label={t.dotsLabel}>
            {fotos.map((f, k) => (
              <button
                key={f.id}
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
      ) : null}
    </div>
  );
}

/** #habitaciones: one tab per bedroom (role=tab, aria-selected), each selecting its panel (RD-4). */
export function RoomsTabs({ t, fotos }: { t: RoomsText; fotos: FotoDatos[][] }) {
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
              <span>
                <span className="disp h3" style={{ fontSize: 22 }}>
                  {room}
                </span>
                <span className="mono camas">{t.camas[k]}</span>
              </span>
              <span className="mono">{pad2(k + 1)}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        {t.names.map((room, k) => (
          <div key={k} data-room-panel={k} hidden={k !== on} role="tabpanel" aria-label={room}>
            <RoomCarousel fotos={fotos[k] ?? []} t={t} />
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
                  {t.features[k]}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
