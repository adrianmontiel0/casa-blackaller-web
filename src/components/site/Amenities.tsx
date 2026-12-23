"use client";

import { useId, useRef } from "react";
import type { Dictionary } from "@/i18n/dictionary";

type AmenitiesText = Dictionary["home"]["casa"]["amenities"];
type Highlight = keyof AmenitiesText["highlights"];

// A highlight belongs to one private group. The residential courts stay separate.
const groups = {
  outdoors: ["pool", "jacuzzi", "diving", "terraces"],
  rooms: [],
  kitchen: ["kitchen"],
  activity: ["gym"],
  living: [],
  laundry: [],
} as const satisfies Record<keyof AmenitiesText["groups"], readonly Highlight[]>;

const groupKeys = Object.keys(groups) as (keyof typeof groups)[];

export function Amenities({ t }: { t: AmenitiesText }) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const inventory = useRef<HTMLDivElement>(null);

  return (
    <div data-amenities="">
      <ul className="amenities-summary mono">
        {groupKeys.flatMap((group) => groups[group].map((key) => (
          <li key={key} data-highlight={key}>{t.highlights[key]}</li>
        )))}
      </ul>
      <button
        type="button"
        className="lnk"
        ref={trigger}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          close.current?.focus();
          if (inventory.current) inventory.current.scrollTop = 0;
        }}
      >
        {t.open}
      </button>
      <dialog
        className="amenities-dialog grain"
        ref={dialog}
        aria-labelledby={title}
        onClose={() => trigger.current?.focus({ preventScroll: true })}
        onKeyDown={(event) => {
          // The two tab stops are the close button and the scrollable inventory.
          if (event.key !== "Tab") return;
          event.preventDefault();
          (event.target === close.current ? inventory : close).current?.focus();
        }}
      >
        <header>
          <h3 className="disp" id={title}>{t.title}</h3>
          <button type="button" className="lnk" ref={close} onClick={() => dialog.current?.close()}>
            {t.close}
          </button>
        </header>
        <div role="region" aria-labelledby={title} tabIndex={0} ref={inventory}>
          {groupKeys.map((group) => (
            <section data-group={group} key={group}>
              <h4 className="disp h3">{t.groups[group]}</h4>
              <ul>
                {groups[group].map((key) => <li key={key}>{t.highlights[key]}</li>)}
                {t.items[group].map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          ))}
          <section data-group="shared">
            <h4 className="disp h3">{t.shared}</h4>
            <ul><li>{t.tennis}</li></ul>
          </section>
        </div>
      </dialog>
    </div>
  );
}
