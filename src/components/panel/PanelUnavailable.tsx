import { Section } from "@/components/site/Section";
import t from "@/i18n/panel.json";

/** Shown when the Worker has no D1 binding (panelDb returned null). No panel data, no error details. */
export function PanelUnavailable() {
  return (
    <Section c="#F6F1EB" style={{ minHeight: "100vh" }}>
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 18 }} data-panel-unavailable="">
        <p className="mono" style={{ color: "#5D4A50" }}>
          {t.nav.kicker}
        </p>
        <h1 className="disp h2">{t.unavailable.title}</h1>
        <p className="lead">{t.unavailable.text}</p>
      </div>
    </Section>
  );
}
