import { getCloudflareContext } from "@opennextjs/cloudflare";
import { AirbnbForm } from "@/components/panel/AirbnbForm";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { getAjustes } from "@/db/ajustes";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { valoresAirbnb } from "@/lib/server/panel-airbnb";

export const dynamic = "force-dynamic";

/** /panel/airbnb (R11, design D-12, D-13): the Airbnb rating, review count, listing URL and badges. */
export default async function AirbnbPage() {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const guardados = valoresAirbnb(await getAjustes(db));
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="airbnb" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h1 className="disp h2">{panel.airbnb.titulo}</h1>
          <p className="mono" style={{ color: "#5D4A50", maxWidth: "60em" }}>
            {panel.airbnb.intro}
          </p>
        </div>
        <AirbnbForm guardados={guardados} />
      </div>
    </Section>
  );
}
