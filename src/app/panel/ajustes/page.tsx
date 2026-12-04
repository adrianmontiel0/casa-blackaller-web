import { getCloudflareContext } from "@opennextjs/cloudflare";
import { DatosPagoForm } from "@/components/panel/DatosPagoForm";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { getAjustes } from "@/db/ajustes";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { valoresPago } from "@/lib/server/panel-ajustes";

export const dynamic = "force-dynamic";

/** /panel/ajustes (Run 4 item 8, design D-2, D-3): the payment data the proposals' "forma de pago" shows. */
export default async function AjustesPage() {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const guardados = valoresPago(await getAjustes(db));
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="ajustes" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h1 className="disp h2">{panel.ajustes.titulo}</h1>
          <p className="mono" style={{ color: "#5D4A50", maxWidth: "60em" }}>
            {panel.ajustes.intro}
          </p>
        </div>
        <DatosPagoForm guardados={guardados} />
      </div>
    </Section>
  );
}
