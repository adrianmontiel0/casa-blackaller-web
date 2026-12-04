import { getCloudflareContext } from "@opennextjs/cloudflare";
import { DatosPagoForm } from "@/components/panel/DatosPagoForm";
import { LlegadaForm } from "@/components/panel/LlegadaForm";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { getAjustes } from "@/db/ajustes";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { valoresLlegada, valoresPago } from "@/lib/server/panel-ajustes";

export const dynamic = "force-dynamic";

/**
 * /panel/ajustes (Run 4 item 8, design D-2, D-3): the payment data the proposals' "forma de pago"
 * shows, and (change como-llegar, design D-4, D-5) the "cómo llegar" data: airport transfer times for
 * the home and the house's exact location for confirmed proposals. Two forms, two routes, two column
 * groups: saving one never rewrites the other.
 */
export default async function AjustesPage() {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const fila = await getAjustes(db);
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="ajustes" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h1 className="disp h2">{panel.ajustes.pagina}</h1>
        </div>
        <section aria-labelledby="ajustes-pago" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <h2 id="ajustes-pago" className="disp h3">
            {panel.ajustes.titulo}
          </h2>
          <p className="mono" style={{ color: "#5D4A50", maxWidth: "60em" }}>
            {panel.ajustes.intro}
          </p>
          <DatosPagoForm guardados={valoresPago(fila)} />
        </section>
        <section
          aria-labelledby="ajustes-llegada"
          style={{ display: "flex", flexDirection: "column", gap: 24, paddingTop: 36, borderTop: "1px solid rgba(42,40,41,.18)" }}
        >
          <h2 id="ajustes-llegada" className="disp h3">
            {panel.llegada.titulo}
          </h2>
          <p className="mono" style={{ color: "#5D4A50", maxWidth: "60em" }}>
            {panel.llegada.intro}
          </p>
          <LlegadaForm guardados={valoresLlegada(fila)} />
        </section>
      </div>
    </Section>
  );
}
