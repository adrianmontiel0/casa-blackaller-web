import { fmt } from "@/i18n/config";
import t from "@/i18n/panel.json";
import type { SolicitudListRow } from "@/db/solicitudes";

const RULE = "1px solid rgba(42,40,41,.18)";
const cell = { padding: "16px 16px 16px 0", borderTop: RULE, textAlign: "left", verticalAlign: "top" } as const;

/** creado_en (ISO UTC) as a La Paz date and time (OQ-18 zone). */
export const recibida = (iso: string) =>
  new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mazatlan" });

/** The list rows, newest first as returned by listSolicitudes (no sort control, R06). */
export function SolicitudesTable({ rows, query }: { rows: SolicitudListRow[]; query: string }) {
  if (rows.length === 0) {
    return (
      <p className="mono" style={{ color: "#5D4A50" }}>
        {t.list.empty}
      </p>
    );
  }
  const cols = t.list.columns;
  return (
    <table data-solicitudes="" style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead>
        <tr className="mono" style={{ color: "#5D4A50" }}>
          {[cols.recibida, cols.nombre, cols.origen, cols.idioma, cols.fechas, cols.estado].map((label) => (
            <th key={label} scope="col" style={{ ...cell, borderTop: 0, fontWeight: 400 }}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="small" data-creado-en={row.creado_en}>
            <td data-col="recibida" style={cell}>
              {recibida(row.creado_en)}
            </td>
            <td data-col="nombre" style={cell}>
              <a href={`/panel/solicitudes/${row.id}${query}`}>{row.nombre}</a>
            </td>
            <td data-col="origen" style={cell} className="mono">
              {row.origen}
              {row.expedicion && <div>{row.expedicion}</div>}
            </td>
            <td data-col="idioma" style={cell} className="mono">
              {row.idioma}
            </td>
            <td data-col="fechas" style={cell} className="mono">
              {row.expedicion && row.llegada === row.salida ? row.llegada : fmt(t.list.fechas, { llegada: row.llegada, salida: row.salida })}
            </td>
            <td data-col="estado" style={cell} className="mono">
              {row.estado}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
