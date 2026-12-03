import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { PropuestaForm } from "@/components/panel/PropuestaForm";
import { Section } from "@/components/site/Section";
import { bloqueosEntre } from "@/db/bloqueos";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { mesMas, todayInMazatlan } from "@/lib/fechas";
import { aFilaOcupacion } from "@/lib/validation/bloqueo";

export const dynamic = "force-dynamic";

/**
 * /panel/propuestas/nueva (R07-1). The date picker strikes the occupied nights (change
 * ajustes-formularios-fechas D-5, RD-F9): every block from the first day of the month 12 months back
 * on, read here and passed as rows without notes.
 */
export default async function NuevaPropuestaPage() {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const filas = (await bloqueosEntre(db, `${mesMas(todayInMazatlan(new Date()).slice(0, 7), -12)}-01`, "9999-12-31")).map(aFilaOcupacion);
  const t = panel.propuestas.form;
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="propuestas" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <Link className="lnk" href="/panel/propuestas" style={{ alignSelf: "flex-start" }}>
          {t.volver}
        </Link>
        <h1 className="disp h2">{t.nueva}</h1>
        <PropuestaForm filas={filas} />
      </div>
    </Section>
  );
}
