import { getCloudflareContext } from "@opennextjs/cloudflare";
import { BloqueosManager, type BloqueoSoloLectura } from "@/components/panel/BloqueosManager";
import { CalendarioAirbnb, type UltimaSync } from "@/components/panel/CalendarioAirbnb";
import { CalendarioMeses, rangoDeMeses } from "@/components/panel/CalendarioMeses";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { getAjustes } from "@/db/ajustes";
import { bloqueosEntre, listarManuales } from "@/db/bloqueos";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { siteUrlOf } from "@/lib/server/env";
import { mesMas } from "@/lib/fechas";
import { aFilaOcupacion, mesValido } from "@/lib/validation/bloqueo";
import { enmascararUrl } from "@/lib/validation/calendario";
import { todayInMazatlan } from "@/lib/validation/propuesta";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const t = panel.calendario;
const ENLA_PAZ = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mazatlan", dateStyle: "medium", timeStyle: "short" });

/**
 * /panel/calendario (R09, design D-2, D-13): three months of occupied nights from `?mes=` (validated
 * by `mesValido`; anything else shows the current America/Mazatlan month), the manual blocks of those
 * months with create / edit / delete (their pickers strike every occupied night from 12 months back
 * on), the read-only Airbnb and proposal blocks, and the Airbnb
 * import / sync / export controls. The full import URL never reaches the browser (masked, D-5).
 */
export default async function CalendarioPage({ searchParams }: Props) {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const mes = mesValido((await searchParams)["mes"], todayInMazatlan(new Date()));
  const { desde, hasta } = rangoDeMeses(mes);
  // The pickers' occupied nights (change ajustes-formularios-fechas D-5, RD-F9): every block from the
  // first day of the month 12 months back on, as rows without notes.
  const desdePicker = `${mesMas(todayInMazatlan(new Date()).slice(0, 7), -12)}-01`;
  const [todos, manuales, ajustes, paraPicker] = await Promise.all([
    bloqueosEntre(db, desde, hasta),
    listarManuales(db, desde, hasta),
    getAjustes(db),
    bloqueosEntre(db, desdePicker, "9999-12-31"),
  ]);
  const soloLectura: BloqueoSoloLectura[] = todos
    .filter((b) => b.origen !== "manual")
    .map((b) => ({ id: b.id, origen: b.origen as "airbnb" | "propuesta", llegada: b.llegada, salida: b.salida, tipo: b.tipo_airbnb }));
  const ultima: UltimaSync =
    ajustes.sync_ultima_en && ajustes.sync_ultimo_resultado
      ? {
          en: ENLA_PAZ.format(new Date(ajustes.sync_ultima_en)),
          resultado: ajustes.sync_ultimo_resultado,
          eventos: ajustes.sync_ultimos_eventos,
          detalle: ajustes.sync_ultimo_detalle,
        }
      : null;
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="calendario" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 40, paddingTop: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h1 className="disp h2">{t.titulo}</h1>
          <p className="mono" style={{ color: "#5D4A50" }}>
            {t.intro}
          </p>
        </div>
        <CalendarioMeses mes={mes} bloqueos={todos.map((b) => ({ origen: b.origen, llegada: b.llegada, salida: b.salida }))} />
        <BloqueosManager
          manuales={manuales.map((b) => ({ id: b.id, llegada: b.llegada, salida: b.salida, nota: b.nota }))}
          soloLectura={soloLectura}
          filas={paraPicker.map(aFilaOcupacion)}
        />
        <CalendarioAirbnb
          mascara={ajustes.ical_import_url ? enmascararUrl(ajustes.ical_import_url) : null}
          exportUrl={`${siteUrlOf(env)}/calendario/${ajustes.ical_export_token}.ics`}
          ultima={ultima}
        />
      </div>
    </Section>
  );
}
