import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { CopyButton, PropuestaRowActions } from "@/components/panel/PropuestaActions";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { listPropuestas } from "@/db/propuestas";
import panel from "@/i18n/panel.json";
import { SITE_URL } from "@/lib/seo";
import { requirePanelAccess } from "@/lib/server/access";

export const dynamic = "force-dynamic";

const t = panel.propuestas.list;
const RULE = "1px solid rgba(42,40,41,.18)";
const cell = { padding: "16px 16px 16px 0", borderTop: RULE, textAlign: "left", verticalAlign: "top" } as const;

/** /panel/propuestas (R07): every proposal, most recently updated first, with its public URL and actions. */
export default async function PropuestasPage() {
  await requirePanelAccess();
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const rows = await listPropuestas(db);
  const cols = t.columns;
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="propuestas" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 40, paddingTop: 24 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "end", gap: 24 }}>
          <h1 className="disp h2">{t.title}</h1>
          <Link className="btn btn-ink" href="/panel/propuestas/nueva">
            {t.nueva}
          </Link>
        </div>
        {rows.length === 0 ? (
          <p className="mono" style={{ color: "#5D4A50" }}>
            {t.empty}
          </p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr className="mono" style={{ color: "#5D4A50" }}>
                {[cols.grupo, cols.idioma, cols.vigente, cols.estado, cols.enlace, cols.acciones].map((label) => (
                  <th key={label} scope="col" style={{ ...cell, borderTop: 0, fontWeight: 400 }}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const url = `${SITE_URL}/${row.idioma}/p/${row.slug}`;
                return (
                  <tr key={row.id} className="small" data-propuesta={row.slug}>
                    <td data-col="grupo" style={cell}>
                      {row.grupo}
                    </td>
                    <td data-col="idioma" style={cell} className="mono">
                      {row.idioma}
                    </td>
                    <td data-col="vigente" style={cell} className="mono">
                      {row.vigente_hasta}
                    </td>
                    <td data-col="estado" style={cell} className="mono">
                      {row.activa ? t.activa : t.inactiva}
                    </td>
                    <td data-col="enlace" style={{ ...cell, wordBreak: "break-all" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
                        <a className="mono" href={url} target="_blank" rel="noopener">
                          {url}
                        </a>
                        <CopyButton url={url} />
                      </div>
                    </td>
                    <td data-col="acciones" style={cell}>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
                        <Link className="lnk" href={`/panel/propuestas/${row.id}/editar`}>
                          {t.editar}
                        </Link>
                        <PropuestaRowActions id={row.id} activa={row.activa} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </Section>
  );
}
