import { fmt } from "@/i18n/config";
import t from "@/i18n/panel.json";
import type { ListQuery } from "@/lib/validation/panel";

/** `?estado=&origen=&page=` of a list state (only the set values), shared by rows, pagination and Volver. */
export function listQuery({ estado, origen, page }: ListQuery): string {
  const params = new URLSearchParams();
  if (estado) params.set("estado", estado);
  if (origen) params.set("origen", origen);
  if (page > 1) params.set("page", String(page));
  const s = params.toString();
  return s ? `?${s}` : "";
}


/** Anterior / Siguiente over 25-row pages; at the bounds the control is a disabled button (R06-3). */
export function Pagination({
  page,
  pageCount,
  total,
  href,
}: {
  page: number;
  pageCount: number;
  total: number;
  /** URL of a given page with the current filters. */
  href: (page: number) => string;
}) {
  const control = (label: string, target: number, enabled: boolean) =>
    enabled ? (
      <a className="btn btn-line" href={href(target)} style={{ minHeight: 44 }}>
        {label}
      </a>
    ) : (
      <button className="btn btn-line" type="button" disabled style={{ minHeight: 44, opacity: 0.4, cursor: "default" }}>
        {label}
      </button>
    );
  return (
    <nav aria-label={t.list.paginacion} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
      {control(t.list.anterior, page - 1, page > 1)}
      <span className="mono" style={{ color: "#5D4A50" }}>
        {fmt(t.list.pagina, { page, pageCount, total })}
      </span>
      {control(t.list.siguiente, page + 1, page < pageCount)}
    </nav>
  );
}
