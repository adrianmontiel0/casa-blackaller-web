import t from "@/i18n/panel.json";
import { ESTADOS, type Estado } from "@/lib/validation/solicitud";

/**
 * Estado select + Guardar (R06; no extra confirmation). Posts to the guarded route handler
 * POST /panel/solicitudes/<id>/estado, which answers 303 back to the detail with the same list query.
 */
export function EstadoForm({ id, estado, query }: { id: string; estado: Estado; query: string }) {
  return (
    <form method="post" action={`/panel/solicitudes/${id}/estado${query}`} style={{ display: "flex", flexWrap: "wrap", alignItems: "end", gap: "20px 28px" }}>
      <div className="fld" style={{ minWidth: 240 }}>
        <label htmlFor="estado">{t.detail.cambiarEstado}</label>
        <select id="estado" name="estado" defaultValue={estado}>
          {ESTADOS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <button className="btn btn-ink" type="submit">
        {t.detail.guardar}
      </button>
    </form>
  );
}
