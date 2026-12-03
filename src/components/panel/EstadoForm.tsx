"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AvisoFormulario } from "@/components/forms/ErroresFormulario";
import t from "@/i18n/panel.json";
import { ESTADOS, type Estado } from "@/lib/validation/solicitud";
import { enviarPanel, textoFallo } from "./panelFetch";

/**
 * Estado select + Guardar (R06; no extra confirmation). Without JavaScript the native form posts to
 * the guarded route handler POST /panel/solicitudes/<id>/estado, which answers 303 back to the detail
 * with the same list query. With JavaScript (change ajustes-formularios-fechas D-8) the same
 * form-urlencoded body goes through `enviarPanel` (`Accept: application/json` → `200 {id, estado}`):
 * success shows `detail.estadoGuardado` and re-reads the page; any failure shows the shared warning
 * in place, without leaving the page.
 */
export function EstadoForm({ id, estado, query }: { id: string; estado: Estado; query: string }) {
  const router = useRouter();
  const action = `/panel/solicitudes/${id}/estado${query}`;
  const enCurso = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    setGuardado(false);
    setAviso(null);
    const datos = new FormData(event.currentTarget);
    const formulario = new URLSearchParams({ estado: String(datos.get("estado") ?? "") });
    try {
      const r = await enviarPanel(action, { formulario });
      if (r.ok) {
        setGuardado(true);
        router.refresh();
      } else {
        setAviso(textoFallo(r.motivo));
      }
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  return (
    <form
      method="post"
      action={action}
      onSubmit={submit}
      aria-busy={ocupado}
      data-estado-form=""
      style={{ display: "flex", flexWrap: "wrap", alignItems: "end", gap: "20px 28px" }}
    >
      <div className="fld" style={{ minWidth: 240 }}>
        <label htmlFor="estado">{t.detail.cambiarEstado}</label>
        <select id="estado" name="estado" defaultValue={estado} onChange={() => setGuardado(false)}>
          {ESTADOS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
      <button className="btn btn-ink" type="submit" disabled={ocupado}>
        {ocupado ? t.comun.guardando : t.detail.guardar}
      </button>
      {guardado && (
        <p className="mono" role="status" style={{ color: "#5D4A50" }}>
          {t.detail.estadoGuardado}
        </p>
      )}
      {aviso && (
        <div style={{ flexBasis: "100%" }}>
          <AvisoFormulario texto={aviso} />
        </div>
      )}
    </form>
  );
}
