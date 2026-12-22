"use client";

import { usePathname } from "next/navigation";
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

/** Whether `pathname` is the home of `lang` (/<lang> or /<lang>/). */
export function enInicio(pathname: string | null, lang: Locale): boolean {
  return pathname === `/${lang}` || pathname === `/${lang}/`;
}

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
  // Change navegacion-home (design D-2): every menu link goes to its section of the home. On the home
  // itself (opened as /<lang> or /<lang>/) the href is the bare #<section>, so the browser scrolls in
  // the same document (smoothly, per navegacion.css); from any other page it is /<lang>#<section>.
  // The dedicated pages are entered from their section on the home.
  const base = enInicio(usePathname(), lang) ? "" : home;
  const links: Array<[string, string]> = [
    [`${base}#casa`, t.nav.casa],
    [`${base}#galeria`, t.nav.galeria],
    [`${base}#agua`, t.nav.experienciasAgua],
    [`${base}#tierra`, t.nav.experienciasTierra],
    [`${base}#llegar`, t.nav.llegar],
    [`${base}#reservar`, t.nav.reservar],
  ];
  return (
    <div className="mnav" data-menu hidden={!open} role="dialog" aria-label={t.menuDialog}>
      <img className="marca-oscura" src="/assets/img/isotipo.png" alt="" aria-hidden="true" loading="lazy" />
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

export type EstadoHeader = "arriba" | "sobre-foto" | "solido";

/**
 * Header state from the top edge of its slot in the viewport (design D-1, D-2), amended by change
 * navegacion-home (design D-5, the owner's "alternative 3"): the `.hdr` rect in `arriba`, the dock
 * rect once fixed (the same position at the switch). At or below the viewport top, including iOS
 * negative overscroll, the header stays as it is at the top of the page (`arriba`). Once it would
 * leave the viewport it is fixed; on the home (`finFoto` = the hero's bottom edge in the viewport,
 * `altoBarra` = the height the bar covers) it stays transparent over the photo (`sobre-foto`) while
 * any of the hero is still behind the bar, and turns ivory (`solido`) only once the hero has passed
 * it, when what is behind the bar is already the ivory page. Without a hero it is `solido` at once.
 */
export function estadoHeader(topReferencia: number, finFoto?: number | null, altoBarra = 0): EstadoHeader {
  if (topReferencia >= 0) return "arriba";
  if (finFoto !== undefined && finFoto !== null && finFoto > altoBarra) return "sobre-foto";
  return "solido";
}

/**
 * Opacity of a piece of the hero's own content (logo, heading, tagline, button, "desliza") while the
 * transparent bar is over the photo (change navegacion-home, design D-13): 1 while its top edge is at
 * least `tramo` px below the bar's bottom edge `cubre`, fading linearly to 0 as it reaches it, so the
 * hero's ivory text never sits under the header's ivory text. Rounded to 2 decimals.
 */
export function opacidadBajoBarra(top: number, cubre: number, tramo = 64): number {
  const o = Math.min(1, Math.max(0, (top - cubre) / tramo));
  return Math.round(o * 100) / 100;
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
 * apply `estadoHeader`: before the header leaves `arriba` (to `sobre-foto` on the home, `solido`
 * elsewhere) its in-flow height is written to the dock (which keeps its slot) and the height the bar
 * covers to `--hdr-h` on <html> (anchor offset). A ResizeObserver keeps both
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
    let cubre = 0;
    const medirAlto = () => {
      const alto = hdr.getBoundingClientRect().height;
      cubre = alto + (parseFloat(getComputedStyle(barra).borderBottomWidth) || 0);
      dock.style.height = `${alto}px`;
      raiz.style.setProperty("--hdr-h", `${cubre}px`);
    };
    const medirExtension = () => {
      const padre = dock.parentElement;
      if (!padre) return;
      const caja = padre.getBoundingClientRect();
      const { izq, der } = extensionBarra(caja.left, caja.right, raiz.clientWidth);
      dock.style.setProperty("--hdr-izq", `${izq}px`);
      dock.style.setProperty("--hdr-der", `${der}px`);
    };
    // The photo the hero header sits on (the home's .hero); null on every other page.
    const foto = variante === "hero" ? dock.closest<HTMLElement>(".hero") : null;
    // The hero's own content, faded as it slides under the transparent bar (design D-13).
    const contenido = foto ? Array.from(foto.querySelectorAll<HTMLElement>(":scope > .mid > *, :scope > .bot > *")) : [];
    const desvanecer = () => {
      for (const el of contenido) {
        const o = estado === "arriba" ? 1 : opacidadBajoBarra(el.getBoundingClientRect().top, cubre);
        el.style.opacity = o < 1 ? String(o) : "";
      }
    };
    let pasoMarca = false;
    const actualizar = () => {
      frame = 0;
      const top = (estado === "arriba" ? hdr : dock).getBoundingClientRect().top;
      const finFoto = foto?.getBoundingClientRect().bottom ?? null;
      const siguiente = estadoHeader(top, finFoto, cubre);
      if (siguiente !== estado) {
        if (estado === "arriba") {
          medirAlto();
          medirExtension();
        }
        estado = siguiente;
        dock.dataset["estado"] = siguiente;
      }
      // A fast scroll can already put the light section under the mark
      // before the bar has faded in. Finish only the two logo transitions.
      const fuera = finFoto !== null && finFoto <= cubre / 2;
      if (fuera && !pasoMarca) {
        for (const iso of hdr.querySelectorAll("[data-iso]")) {
          for (const anim of iso.getAnimations()) {
            if (anim instanceof CSSTransition && anim.transitionProperty === "opacity") anim.cancel();
          }
        }
      }
      pasoMarca = fuera;
      desvanecer();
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
      for (const el of contenido) el.style.opacity = "";
      raiz.style.removeProperty("--hdr-h");
    };
  }, [variante]);
  return (
    <div ref={dockRef} className="hdr-dock" data-variante={variante} data-estado="arriba">
      <div className="hdr-bar">{children}</div>
    </div>
  );
}
