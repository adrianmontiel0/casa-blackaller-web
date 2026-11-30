import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MenuButton } from "./MobileMenu";

/**
 * `.hdr` in its three static variants (docs/ROUTE_MAP.md §2.2):
 * - `hero`: over the home video, ivory text, white isotipo, sand Reservar.
 * - `light`: ink text, horizontal logo, ink Reservar (agua, tierra, reservar, gracias).
 * - `minimal`: logo and the private-proposal chip only (no nav, no Reservar CTA).
 * `activeExperiencias` underlines the Experiencias link as on the experience pages (its target is
 * the agua page on both, as in the static site).
 */
export function Header({
  lang,
  t,
  variant,
  activeExperiencias = false,
}: {
  lang: Locale;
  t: Dictionary["chrome"];
  variant: "hero" | "light" | "minimal";
  activeExperiencias?: boolean;
}) {
  const home = `/${lang}`;
  const logo = (
    <img src="/assets/img/logo-horizontal.png" alt={t.logoAlt} style={{ width: 188, height: "auto" }} />
  );

  if (variant === "minimal") {
    return (
      <header className="hdr pad wrap" style={{ color: "#2A2829" }}>
        <a href={home} aria-label={t.homeLabel}>
          {logo}
        </a>
        <span className="mono chip" style={{ color: "#5D4A50" }}>
          {t.privateChip}
        </span>
      </header>
    );
  }

  const hero = variant === "hero";
  const ink = hero ? "#F6F1EB" : "#2A2829";
  return (
    <header className="hdr pad wrap" style={{ color: ink }}>
      <nav className="links" aria-label={t.mainNav}>
        <a href={`${home}#casa`}>{t.nav.casa}</a>
        <a href={`${home}#habitaciones`}>{t.nav.habitaciones}</a>
        <a
          href={`${home}/experiencias/agua`}
          style={activeExperiencias ? { borderBottom: "1px solid currentColor", paddingBottom: 6 } : undefined}
        >
          {t.nav.experiencias}
        </a>
        <a href={`${home}#llegar`}>{t.nav.llegar}</a>
      </nav>
      <MenuButton label={t.menu} ariaLabel={t.menuOpen} style={{ minHeight: 44, padding: "0 18px", color: ink }} />
      <a href={home} aria-label={t.homeLabel} style={{ display: "flex", justifyContent: "center" }}>
        {hero ? (
          <img src="/assets/img/isotipo-blanco.png" alt={t.logoAlt} style={{ width: 44, height: "auto" }} />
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
  );
}
