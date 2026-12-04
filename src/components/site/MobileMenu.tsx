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

/**
 * Header menu button, shown only at narrow widths by `.only-m`: a hamburger icon (change
 * header-fijo-contraste-nombres, design D-16, owner D-35 / D-36), three 1.5 px lines 22 px wide in
 * currentColor, no pill or border, 44 x 44 px (header.css). Its accessible name is `ariaLabel`.
 */
export function MenuButton({ ariaLabel, style }: { ariaLabel: string; style?: CSSProperties }) {
  const { setOpen } = useContext(MenuContext);
  return (
    <button type="button" data-menu-open className="only-m" style={style} aria-label={ariaLabel} onClick={() => setOpen(true)}>
      <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true" focusable="false">
        <path d="M0 0.75H22M0 7H22M0 13.25H22" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </button>
  );
}

export type MenuText = {
  nav: Record<"casa" | "galeria" | "experienciasAgua" | "experienciasTierra" | "llegar" | "reservar", string>;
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
  // Escape closes the menu (design D-8); the effect above returns focus to "Menú". Listening only
  // while open, so the key does nothing elsewhere on the page.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);
  const links: Array<[string, string]> = [
    // Change medios-la-casa (D-10): "La casa" opens the /la-casa tour.
    [`${home}/la-casa`, t.nav.casa],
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

export type EstadoHeader = "arriba" | "solido";

/**
 * Header state from the top edge of its slot in the viewport (design D-1, D-2): the `.hdr` rect in
 * `arriba`, the dock rect in `solido` (the same position at the switch). Solid as soon as the header
 * would leave the viewport (top < 0); at or below the viewport top, including iOS negative
 * overscroll, the header stays as it is at the top of the page.
 */
export function estadoHeader(topReferencia: number): EstadoHeader {
  return topReferencia < 0 ? "solido" : "arriba";
}

/**
 * Left / right insets of the fixed bar: the gaps between the viewport (its width without the
 * scrollbar, `documentElement.clientWidth`) and the dock's parent box, so the bar spans exactly what
 * the header spans in flow (the whole width, or the form column on /reservar above 980 px).
 * Rounded to whole pixels and never negative.
 */
export function extensionBarra(left: number, right: number, anchoViewport: number): { izq: number; der: number } {
  return { izq: Math.max(0, Math.round(left)), der: Math.max(0, Math.round(anchoViewport - right)) };
}

/**
 * In-place dock of the public header (design D-1). Server markup is the `arriba` state, where both
 * wrappers are `display: contents` (header.css), so the header renders exactly as before. After
 * hydration one passive scroll listener and a resize listener (coalesced in one animation frame)
 * apply `estadoHeader`: before entering `solido` the header's in-flow height is written to the dock
 * (which keeps its slot) and the height the bar covers to `--hdr-h` on <html> (anchor offset). A ResizeObserver keeps both
 * current and re-measures the bar's extent. The state and sizes are written straight to the dock
 * element in the same frame as the measurement, so the switch never paints a stale frame. Never
 * calls preventDefault and never scrolls (P-05).
 */
export function HeaderDock({ variante, children }: { variante: "hero" | "light" | "minimal"; children: ReactNode }) {
  const dockRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dock = dockRef.current;
    const hdr = dock?.querySelector<HTMLElement>(".hdr");
    if (!dock || !hdr) return;
    const raiz = document.documentElement;
    let estado: EstadoHeader = "arriba";
    let frame = 0;
    const barra = dock.firstElementChild as HTMLElement;
    // The dock keeps the header's exact in-flow height; --hdr-h is what the solid bar covers (the
    // header plus its 1 px bottom line), the anchor offset of header.css.
    const medirAlto = () => {
      const alto = hdr.getBoundingClientRect().height;
      dock.style.height = `${alto}px`;
      raiz.style.setProperty("--hdr-h", `${alto + (parseFloat(getComputedStyle(barra).borderBottomWidth) || 0)}px`);
    };
    const medirExtension = () => {
      const padre = dock.parentElement;
      if (!padre) return;
      const caja = padre.getBoundingClientRect();
      const { izq, der } = extensionBarra(caja.left, caja.right, raiz.clientWidth);
      dock.style.setProperty("--hdr-izq", `${izq}px`);
      dock.style.setProperty("--hdr-der", `${der}px`);
    };
    const actualizar = () => {
      frame = 0;
      const siguiente = estadoHeader((estado === "solido" ? dock : hdr).getBoundingClientRect().top);
      if (siguiente === estado) return;
      if (siguiente === "solido") {
        medirAlto();
        medirExtension();
      }
      estado = siguiente;
      dock.dataset["estado"] = siguiente;
    };
    const programar = () => {
      if (frame === 0) frame = requestAnimationFrame(actualizar);
    };
    const redimensionar = () => {
      medirAlto();
      medirExtension();
      programar();
    };
    medirAlto();
    medirExtension();
    actualizar();
    window.addEventListener("scroll", programar, { passive: true });
    window.addEventListener("resize", redimensionar, { passive: true });
    const observador = new ResizeObserver(redimensionar);
    observador.observe(hdr);
    if (dock.parentElement) observador.observe(dock.parentElement);
    return () => {
      window.removeEventListener("scroll", programar);
      window.removeEventListener("resize", redimensionar);
      observador.disconnect();
      if (frame !== 0) cancelAnimationFrame(frame);
      dock.dataset["estado"] = "arriba";
      raiz.style.removeProperty("--hdr-h");
    };
  }, []);
  return (
    <div ref={dockRef} className="hdr-dock" data-variante={variante} data-estado="arriba">
      <div className="hdr-bar">{children}</div>
    </div>
  );
}
