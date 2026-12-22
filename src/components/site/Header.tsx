import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { HeaderDock, MenuButton } from "./MobileMenu";

/**
 * `.hdr` in its three static variants (docs/ROUTE_MAP.md §2.2):
 * - `hero`: over the home photo, ivory text, white isotipo, sand Reservar.
 * - `light`: ink text, horizontal logo, ink Reservar (agua, tierra, reservar, gracias).
 * - `minimal`: logo and the private-proposal chip only (no nav, no Reservar CTA).
 * `activeExperiencias` underlines the Experiencias link on the experience pages; `activeCasa`
 * underlines "La casa" on /la-casa. Every nav link goes to a section of the home (change
 * navegacion-home, design D-2): #casa, #experiencias, #llegar; the Reservar button keeps opening the
 * /reservar page (design D-3).
 * Every variant sits in a `HeaderDock` (change header-fijo-contraste-nombres, design D-1): exactly
 * today's header at the top of the page, a fixed solid bar once it would scroll out of view. The text
 * colours of each variant and state live in src/styles/header.css.
 */
export function Header({
  lang,
  t,
  variant,
  activeExperiencias = false,
  activeCasa = false,
}: {
  lang: Locale;
  t: Dictionary["chrome"];
  variant: "hero" | "light" | "minimal";
  activeExperiencias?: boolean;
  activeCasa?: boolean;
}) {
  const home = `/${lang}`;
  const logo = (
    <img className="marca-oscura" src="/assets/img/logo-horizontal.png" alt={t.logoAlt} style={{ width: 188, height: "auto" }} />
  );

  if (variant === "minimal") {
    return (
      <HeaderDock variante="minimal">
        <header className="hdr pad wrap">
          <a href={home} aria-label={t.homeLabel}>
            {logo}
          </a>
          <span className="mono chip" style={{ color: "#5D4A50" }}>
            {t.privateChip}
          </span>
        </header>
      </HeaderDock>
    );
  }

  const hero = variant === "hero";
  return (
    <HeaderDock variante={variant}>
      <header className="hdr pad wrap">
        {/* Change navegacion-home (design D-2): the nav goes to the home's sections: a bare #<section>
            on the home (the hero variant), so it scrolls in the same document whether the home was
            opened as /<lang> or /<lang>/, and /<lang>#<section> from any other page; each section offers the
            entry to its dedicated page. On /la-casa and the experience pages the link of the section
            they belong to stays underlined, marked aria-current="true" (it is not the current page). */}
        <nav className="links" aria-label={t.mainNav}>
          {(
            [
              ["casa", t.nav.casa, activeCasa],
              ["experiencias", t.nav.experiencias, activeExperiencias],
              ["llegar", t.nav.llegar, false],
            ] as const
          ).map(([ancla, texto, activo]) => (
            <a
              key={ancla}
              href={hero ? `#${ancla}` : `${home}#${ancla}`}
              aria-current={activo ? "true" : undefined}
              style={activo ? { borderBottom: "1px solid currentColor", paddingBottom: 6 } : undefined}
            >
              {texto}
            </a>
          ))}
        </nav>
        <MenuButton ariaLabel={t.menuOpen} />
        <a href={home} aria-label={t.homeLabel} style={{ display: "flex", justifyContent: "center", ...(hero ? { position: "relative" } : {}) }}>
          {hero ? (
            <>
              <img src="/assets/img/isotipo-blanco.png" alt={t.logoAlt} data-iso="blanco" style={{ width: 44, height: "auto" }} />
              {/* The existing dark twin (same 600x581 file size, same 44 px), stacked on the white one by
                  header.css and shown only in the solid bar (design D-4). */}
              <img className="marca-oscura" src="/assets/img/isotipo.png" alt="" aria-hidden="true" data-iso="oscuro" loading="lazy" style={{ width: 44, height: "auto" }} />
            </>
          ) : (
            logo
          )}
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <LanguageSwitcher lang={lang} groupLabel={t.langGroup} names={t.langNames} extraClass="hide-m" />
          <a
            className={hero ? "btn btn-sand" : "btn btn-ink"}
            href={`${home}/reservar`}
            style={{ minHeight: 44, padding: "0 22px" }}
          >
            {t.nav.reservar}
          </a>
        </div>
      </header>
    </HeaderDock>
  );
}
