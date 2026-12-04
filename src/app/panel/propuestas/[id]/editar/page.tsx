import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { ConfirmarReserva } from "@/components/panel/PropuestaActions";
import { PropuestaForm } from "@/components/panel/PropuestaForm";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { bloqueosEntre } from "@/db/bloqueos";
import { getPropuestaById } from "@/db/propuestas";
import panel from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { mesMas, todayInMazatlan } from "@/lib/fechas";
import { aFilaOcupacion } from "@/lib/validation/bloqueo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/**
 * /panel/propuestas/[id]/editar (R07): the stored proposal in the form (the client form shows centavos as
 * typed amounts), and "Confirmar reserva" (R09-4), which blocks the proposal's nights in the calendar.
 */
export default async function EditarPropuestaPage({ params }: Props) {
  await requirePanelAccess();
  const { id: raw } = await params;
  const id = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(id)) notFound();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const p = await getPropuestaById(db, id);
  if (!p) notFound();
  // The date picker's occupied nights (change ajustes-formularios-fechas D-5, RD-F9): every block from
  // 12 months back on; the form excludes this proposal's own block.
  const filas = (await bloqueosEntre(db, `${mesMas(todayInMazatlan(new Date()).slice(0, 7), -12)}-01`, "9999-12-31")).map(aFilaOcupacion);
  const t = panel.propuestas.form;
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="propuestas" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 1100 }}>
        <Link className="lnk" href="/panel/propuestas" style={{ alignSelf: "flex-start" }}>
          {t.volver}
        </Link>
        <h1 className="disp h2">{t.editar}</h1>
        <ConfirmarReserva id={p.id} confirmada={p.confirmada} tieneFechas={p.fechas !== null} />
        <PropuestaForm
          id={p.id}
          filas={filas}
          stored={{
            grupo: p.grupo,
            idioma: p.idioma,
            fechas: p.fechas,
            personas: p.personas,
            vigente_hasta: p.vigente_hasta,
            incluye: p.incluye,
            no_incluye: p.no_incluye,
            itinerario: p.itinerario,
            conceptos: p.conceptos,
            total: p.total,
            anticipo_pct: p.anticipo_pct,
            saldo_fecha: p.saldo_fecha,
          }}
        />
      </div>
    </Section>
  );
}
