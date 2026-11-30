import { Section } from "@/components/site/Section";
import t from "@/i18n/panel.json";

/** unauthorized() from the Access guard (R06: 401, no Cf-Access-Jwt-Assertion). No panel data. */
export default function PanelUnauthorized() {
  return (
    <Section c="#F6F1EB" style={{ minHeight: "100vh" }}>
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <p className="mono" style={{ color: "#5D4A50" }}>
          {t.nav.kicker}
        </p>
        <h1 className="disp h2">{t.denied.unauthorizedTitle}</h1>
        <p className="lead">{t.denied.unauthorizedText}</p>
      </div>
    </Section>
  );
}
