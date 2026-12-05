import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { PaquetesManager } from "@/components/panel/PaquetesManager";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { listarPaquetes } from "@/db/paquetes";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { COLUMNAS_TEXTO, type ColumnaPaquete } from "@/lib/validation/paquete";

export const dynamic = "force-dynamic";

/**
 * /panel/paquetes (change paquetes-panel, design D-2): the packages of Agua and Tierra in their public
 * order, hidden ones included, with the package manager. The owner types every text (P-02).
 */
export default async function PaquetesPage() {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const paquetes = await listarPaquetes(db);
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="paquetes" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <h1 className="disp h2">{panel.paquetes.titulo}</h1>
        <PaquetesManager
          paquetes={paquetes.map((p) => ({
            id: p.id,
            clave: p.clave,
            mundo: p.mundo,
            activo: p.activo,
            ...(Object.fromEntries(COLUMNAS_TEXTO.map((c) => [c, p[c]])) as Record<ColumnaPaquete, string | null>),
          }))}
        />
      </div>
    </Section>
  );
}
