import Link from "next/link";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PropuestaForm } from "@/components/panel/PropuestaForm";
import { Section } from "@/components/site/Section";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";

export const dynamic = "force-dynamic";

/** /panel/propuestas/nueva (R07-1). */
export default async function NuevaPropuestaPage() {
  await requirePanelAccess();
  const t = panel.propuestas.form;
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="propuestas" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <Link className="lnk" href="/panel/propuestas" style={{ alignSelf: "flex-start" }}>
          {t.volver}
        </Link>
        <h1 className="disp h2">{t.nueva}</h1>
        <PropuestaForm />
      </div>
    </Section>
  );
}
