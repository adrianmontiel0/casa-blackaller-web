import { getCloudflareContext } from "@opennextjs/cloudflare";
import { notFound } from "next/navigation";
import { EstadoForm } from "@/components/panel/EstadoForm";
import { listQuery } from "@/components/panel/Pagination";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { recibida } from "@/components/panel/SolicitudesTable";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { getSolicitud } from "@/db/solicitudes";
import { obtenerSalida, obtenerTemporada } from "@/db/comercial";
import { fmt } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import t from "@/i18n/panel.json";
import { paquetePorClave } from "@/db/paquetes";
import { etiquetaPaquete } from "@/lib/paquetes";
import { requirePanelAccess } from "@/lib/server/access";
import { parseListQuery } from "@/lib/validation/panel";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** /panel/solicitudes/[id]: every stored field, the localized paquete, correo_error, and the estado form (R06). */
export default async function SolicitudPage({ params, searchParams }: Props) {
  await requirePanelAccess();
  const { id } = await params;
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) if (typeof value === "string") query.set(key, value);
  const list = listQuery(parseListQuery(query));
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const row = await getSolicitud(db, id);
  if (!row) notFound();

  const f = t.detail.fields;
  const dict = getDictionary("es");
  const actividad = row.salidaId ? await obtenerSalida(db, row.salidaId) : null;
  const temporada = actividad ? await obtenerTemporada(db, actividad.temporadaId) : null;
  const periodo = [temporada?.etiqueta, temporada?.anio].filter(Boolean).join(" ");
  const empty = t.detail.vacio;
  // Change paquetes-panel (design D-5): the package's Spanish name from D1; a package deleted since
  // keeps its dictionary label (the six original keys) or shows its key.
  const paquete = row.paquete ? etiquetaPaquete(row.paquete, getDictionary("es"), (await paquetePorClave(db, row.paquete))?.nombre_es) : row.paquete;
  const fields: Array<[string, string | number | null]> = [
    [f.recibida, recibida(row.creado_en)],
    [f.origen, row.origen],
    [f.idioma, row.idioma],
    [f.correo, row.correo],
    [f.telefono, row.telefono],
    [actividad ? dict.comercial.inicio : f.llegada, row.llegada],
    [actividad ? dict.comercial.fin : f.salida, row.salida],
    [actividad ? dict.form.personas : f.huespedes, row.huespedes],
    ...(periodo ? [[dict.comercial.temporada, periodo] as [string, string]] : []),
    [f.paquete, paquete],
    [f.propuesta, row.propuesta_slug],
    [f.mensaje, row.mensaje],
    [f.estado, row.estado],
    ...(row.correo_error ? ([[f.correoError, row.correo_error]] as Array<[string, string]>) : []),
  ];
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="solicitudes" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 36, paddingTop: 24, maxWidth: 980 }}>
        <a className="lnk" href={`/panel${list}`} style={{ alignSelf: "flex-start" }}>
          {t.detail.volver}
        </a>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <p className="mono" style={{ color: "#5D4A50" }}>
            {fmt(t.detail.kicker, { id: row.id })}
          </p>
          <h1 className="disp h2">{row.nombre}</h1>
        </div>
        <dl data-detalle="" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,3fr)", margin: 0 }}>
          {fields.map(([label, value]) => (
            <div key={label} style={{ display: "contents" }}>
              <dt className="mono" style={{ color: "#5D4A50", padding: "14px 0", borderTop: "1px solid rgba(42,40,41,.18)" }}>
                {label}
              </dt>
              <dd
                className="small"
                style={{ margin: 0, padding: "14px 0", borderTop: "1px solid rgba(42,40,41,.18)", whiteSpace: "pre-wrap" }}
                {...(label === f.estado ? { "data-estado-actual": "" } : {})}
              >
                {value === null || value === "" ? empty : value}
              </dd>
            </div>
          ))}
        </dl>
        <EstadoForm id={row.id} estado={row.estado} query={list} />
      </div>
    </Section>
  );
}
