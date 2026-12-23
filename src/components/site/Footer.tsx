import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionary";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Section } from "./Section";

/**
 * Site footer (docs/ROUTE_MAP.md §2.3). `c` is the page's footer colour: home and reservar
 * #3A2F33, agua #1B2E33, tierra #3A2A22, propuesta #22393F. Contact lines stay [placeholders]
 * until the client supplies them (P-02); "aviso de privacidad" opens the R03 notice in the page language.
 */
export function Footer({ lang, dict, c, contactoReserva = false }: { contactoReserva?: boolean; lang: Locale; dict: Dictionary; c: string }) {
  const t = dict.footer;
  return (
    <Section
      as="footer"
      c={c}
      tab={t.tab}
      style={{ color: "#F6F1EB", paddingTop: "clamp(80px,8cqw,120px)", paddingBottom: 48 }}
    >
      <div
        className="pad wrap"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 48,
          alignItems: "start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <img src="/assets/img/logo-vertical-blanco.png" alt={dict.chrome.logoAlt} style={{ width: 190, height: "auto" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p className="mono" style={{ opacity: 0.7 }}>
            {t.ubicacion}
          </p>
          <p className="small">
            {t.address1}
            <br />
            {t.address2}
          </p>
          <p className="small" style={{ opacity: 0.75 }}>
            {t.frente}
          </p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p className="mono" style={{ opacity: 0.7 }}>
            {t.contacto}
          </p>
          {contactoReserva ? (
            <a className="small" href="#solicitud-estancia" style={{ minHeight: 44 }}>{dict.form.labelReserva}</a>
          ) : (
            <>
              <p className="small">{t.correo}</p>
              <p className="small">{t.whatsapp}</p>
              <p className="small">{t.instagram}</p>
            </>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p className="mono" style={{ opacity: 0.7 }}>
            {t.idioma}
          </p>
          <LanguageSwitcher
            lang={lang}
            groupLabel={dict.chrome.langGroup}
            names={dict.chrome.langNames}
            variant="long"
            style={{ marginLeft: -6 }}
          />
        </div>
      </div>
      <div
        className="pad wrap"
        style={{
          marginTop: 72,
          paddingTop: 24,
          borderTop: "1px solid rgba(246,241,235,.18)",
          display: "flex",
          flexWrap: "wrap",
          gap: "16px 32px",
          justifyContent: "space-between",
        }}
      >
        <p className="mono" style={{ opacity: 0.7 }}>
          {t.copyright}
        </p>
        <a className="mono" href={`/${lang}/aviso-de-privacidad`} style={{ opacity: 0.85 }}>
          {t.privacy}
        </a>
      </div>
    </Section>
  );
}
