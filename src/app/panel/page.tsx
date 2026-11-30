import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Filters } from "@/components/panel/Filters";
import { listQuery, Pagination } from "@/components/panel/Pagination";
import { PanelHeader } from "@/components/panel/PanelHeader";
import { SolicitudesTable } from "@/components/panel/SolicitudesTable";
import { PanelUnavailable } from "@/components/panel/PanelUnavailable";
import { panelDb } from "@/components/panel/panelDb";
import { Section } from "@/components/site/Section";
import { listSolicitudes } from "@/db/solicitudes";
import t from "@/i18n/panel.json";
import { requirePanelAccess } from "@/lib/server/access";
import { parseListQuery } from "@/lib/validation/panel";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** /panel: inquiries newest first, filtered by estado/origen, 25 per page (R06-3). */
export default async function PanelPage({ searchParams }: Props) {
  await requirePanelAccess();
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) if (typeof value === "string") params.set(key, value);
  const filters = parseListQuery(params);
  const { env } = await getCloudflareContext({ async: true });
  const db = panelDb(env);
  if (!db) return <PanelUnavailable />;
  const list = await listSolicitudes(db, filters);
  const current = { ...filters, page: list.page };
  return (
    <Section c="#F6F1EB" style={{ paddingTop: 0, minHeight: "100vh" }}>
      <PanelHeader active="solicitudes" />
      <div className="pad wrap" style={{ display: "flex", flexDirection: "column", gap: 40, paddingTop: 24 }}>
        <h1 className="disp h2">{t.list.title}</h1>
        <Filters estado={filters.estado} origen={filters.origen} />
        <SolicitudesTable rows={list.rows} query={listQuery(current)} />
        <Pagination
          page={list.page}
          pageCount={list.pageCount}
          total={list.total}
          href={(page) => `/panel${listQuery({ ...filters, page })}` || "/panel"}
        />
      </div>
    </Section>
  );
}
