"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { LanguageSwitcher } from "./LanguageSwitcher";

type MenuState = { open: boolean; setOpen: (open: boolean) => void };
const MenuContext = createContext<MenuState>({ open: false, setOpen: () => {} });

/** Holds the open state shared by the header "Menú" button and the full-screen menu. */
export function MenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // The only scroll lock on the site (P-05): page scroll is locked while the menu is open.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);
  return <MenuContext.Provider value={{ open, setOpen }}>{children}</MenuContext.Provider>;
}

/** Header "Menú" button, shown only at narrow widths by `.only-m`. */
export function MenuButton({ label, ariaLabel, style }: { label: string; ariaLabel: string; style?: CSSProperties }) {
  const { setOpen } = useContext(MenuContext);
  return (
    <button
      type="button"
      data-menu-open
      className="only-m btn btn-line"
      style={style}
      aria-label={ariaLabel}
      onClick={() => setOpen(true)}
    >
      {label}
    </button>
  );
}

export type MenuText = {
  nav: Record<"casa" | "habitaciones" | "galeria" | "experienciasAgua" | "experienciasTierra" | "llegar" | "reservar", string>;
  menuDialog: string;
  close: string;
  langGroup: string;
  langNames: Record<Locale, string>;
};

/** Full-screen menu `.mnav`; "Cerrar" and every link close it. Links keep the current language. */
export function MobileMenu({ lang, t }: { lang: Locale; t: MenuText }) {
  const { open, setOpen } = useContext(MenuContext);
  const close = () => setOpen(false);
  const home = `/${lang}`;
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  // Dialog focus: into the dialog when it opens, back to the "Menú" trigger when it closes. No
  // scrolling, so a #anchor link that closed the menu keeps its scroll position.
  useEffect(() => {
    if (open) closeButton.current?.focus({ preventScroll: true });
    else if (wasOpen.current) document.querySelector<HTMLElement>("[data-menu-open]")?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);
  const links: Array<[string, string]> = [
    [`${home}#casa`, t.nav.casa],
    [`${home}#habitaciones`, t.nav.habitaciones],
    [`${home}#galeria`, t.nav.galeria],
    [`${home}/experiencias/agua`, t.nav.experienciasAgua],
    [`${home}/experiencias/tierra`, t.nav.experienciasTierra],
    [`${home}#llegar`, t.nav.llegar],
    [`${home}/reservar`, t.nav.reservar],
  ];
  return (
    <div className="mnav" data-menu hidden={!open} role="dialog" aria-label={t.menuDialog}>
      <button ref={closeButton} type="button" className="btn btn-line close" data-menu-close onClick={close}>
        {t.close}
      </button>
      {links.map(([href, label]) => (
        <a key={href} href={href} onClick={close}>
          {label}
        </a>
      ))}
      <LanguageSwitcher lang={lang} groupLabel={t.langGroup} names={t.langNames} style={{ marginTop: 20 }} />
    </div>
  );
}
