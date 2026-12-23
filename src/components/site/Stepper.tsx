"use client";

import { useState } from "react";

/**
 * Guest counter `.stepper`: "−"/"+" never leave [min, max] and keep the hidden `huespedes` input
 * in sync (main.js [data-stepper] block). Reservar uses max 10 and "huésped" labels; the
 * experience pages max 24 and "persona" labels (OQ-11, parity). Starts at 2.
 */
export function Stepper({
  min = 1,
  max,
  initial = 2,
  lessLabel,
  moreLabel,
  fontSize,
  labelledBy,
  limitText,
  disabled,
}: {
  min?: number;
  max: number;
  initial?: number;
  /** Accessible names of "−" and "+": guest wording on reservar, person wording on the experiences. */
  lessLabel: string;
  moreLabel: string;
  fontSize: number;
  labelledBy?: string;
  limitText?: string;
  disabled?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const step = (delta: number) => setValue((v) => Math.min(max, Math.max(min, v + delta)));
  return (
    <>
      <div className="stepper" data-stepper data-min={min} data-max={max}>
        <button type="button" disabled={disabled} data-step="-1" aria-label={lessLabel} onClick={() => step(-1)}>
          −
        </button>
        <output className="disp" aria-labelledby={labelledBy} style={{ fontSize, minWidth: "2ch", textAlign: "center" }}>
          {value}
        </output>
        <button type="button" disabled={disabled} data-step="1" aria-label={moreLabel} onClick={() => step(1)}>
          +
        </button>
        <input type="hidden" name="huespedes" value={value} />
      </div>
      {limitText && value === max && <p className="mono" role="status">{limitText}</p>}
    </>
  );
}
