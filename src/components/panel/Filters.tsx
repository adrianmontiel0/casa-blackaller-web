import t from "@/i18n/panel.json";
import { ESTADOS, ORIGENES, type Estado, type Origen } from "@/lib/validation/solicitud";

/** GET form on /panel: estado and origen live in the URL query (R06); a new filter starts at page 1. */
export function Filters({ estado, origen }: { estado: Estado | null; origen: Origen | null }) {
  return (
    <form method="get" action="/panel" style={{ display: "flex", flexWrap: "wrap", alignItems: "end", gap: "20px 36px" }}>
      <div className="fld" style={{ minWidth: 220 }}>
        <label htmlFor="f-estado">{t.list.estado}</label>
        <select id="f-estado" name="estado" defaultValue={estado ?? ""}>
          <option value="">{t.list.todos}</option>
          {ESTADOS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <div className="fld" style={{ minWidth: 260 }}>
        <label htmlFor="f-origen">{t.list.origen}</label>
        <select id="f-origen" name="origen" defaultValue={origen ?? ""}>
          <option value="">{t.list.todos}</option>
          {ORIGENES.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <button className="btn btn-ink" type="submit">
        {t.list.filtrar}
      </button>
    </form>
  );
}
