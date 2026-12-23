import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { ResenasManager } from "@/components/panel/ResenasManager";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { contarVisibles, listarResenas } from "@/db/resenas";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { iniciales } from "@/lib/validation/resena";
import { todayInMazatlan } from "@/lib/validation/propuesta";

export const dynamic = "force-dynamic";

/**
 * /panel/resenas (R10, design D-7, D-13): every review in its stored order with its translations,
 * the "N de 10 visibles" counter and the review manager. Reviews are entered by hand (P-02).
 */
export default async function ResenasPage() {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const [resenas, visibles] = await Promise.all([listarResenas(db), contarVisibles(db)]);
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="resenas" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <h1 className="disp h2">{panel.resenas.titulo}</h1>
        <ResenasManager
          resenas={resenas.map((r) => ({
            id: r.id,
            nombre: iniciales(r.iniciales ?? r.nombre),
            plataforma: r.plataforma,
            url: r.url,
            fecha: r.fecha,
            texto: r.texto,
            idioma_original: r.idioma_original,
            visible: r.visible,
            traducciones: r.traducciones.map((tr) => ({ idioma: tr.idioma, texto: tr.texto, estado: tr.estado })),
          }))}
          visibles={visibles}
          anioActual={Number(todayInMazatlan(new Date()).slice(0, 4))}
        />
      </div>
    </Section>
  );
}
