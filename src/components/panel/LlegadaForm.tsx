"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AreaTexto } from "@/components/forms/AreaTexto";
import { MensajeCampo, propsCampo, ResumenErrores, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import panel from "@/i18n/panel.json";
import { INDICACIONES_MAX, MAPA_MAX, TRASLADO_MAX, type DatosLlegada } from "@/lib/validation/llegada";
import { camposDe, enviarPanel, textoFallo } from "./panelFetch";

const t = panel.llegada;

type Clave = keyof DatosLlegada;
type Valores = Record<Clave, string>;
const CLAVES: readonly Clave[] = ["lap", "sjd", "lto", "mapa", "indicaciones"];
const ETIQUETAS: Record<Clave, string> = { lap: t.lap, sjd: t.sjd, lto: t.lto, mapa: t.mapa, indicaciones: t.indicaciones };
const conMax = (texto: string, max: number) => texto.replace("{max}", String(max));

const aForm = (v: DatosLlegada): Valores => ({
  lap: v.lap ?? "",
  sjd: v.sjd ?? "",
  lto: v.lto ?? "",
  mapa: v.mapa ?? "",
  indicaciones: v.indicaciones ?? "",
});
const esDatos = (d: Record<string, unknown>): d is DatosLlegada => CLAVES.every((k) => k in d && (d[k] === null || typeof d[k] === "string"));

/** Server field code → the field's message (each field has its own rule text). */
function mensaje(campo: Clave, code: string): string {
  if (campo === "mapa") return code === "too_long" ? t.errors.too_long : t.errors.mapa;
  if (campo === "indicaciones") return code === "too_long" ? conMax(t.errors.indicaciones, INDICACIONES_MAX) : t.errors.invalid;
  return conMax(t.errors.traslado, TRASLADO_MAX);
}

/**
 * The "Cómo llegar" form of /panel/ajustes (change como-llegar, design D-4, D-5): the transfer time
 * from each airport (shown on the home; an empty one shows the airport alone) and the house's exact
 * location — Google Maps link and access directions — shown ONLY on confirmed proposals. Same
 * mechanism as the payment form (DatosPagoForm): shared field errors, summary and focus; the save
 * goes through `enviarPanel` and the shown values are the server's saved values, set only after a 2xx.
 */
export function LlegadaForm({ guardados }: { guardados: DatosLlegada }) {
  const router = useRouter();
  const [v, setV] = useState<Valores>(aForm(guardados));
  const [errores, setErrores] = useState<Partial<Record<Clave, string>>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [guardado, setGuardado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const resumen: CampoError[] = CLAVES.filter((k) => errores[k]).map((k) => ({ id: `llegada-${k}`, etiqueta: ETIQUETAS[k], codigo: errores[k] as string }));
  useEnfocarPrimerError(resumen, intento);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    const r = await enviarPanel("/panel/ajustes/llegada", { body: { ...v } });
    enCurso.current = false;
    setOcupado(false);
    if (r.ok) {
      if (esDatos(r.data)) setV(aForm(r.data));
      setErrores({});
      setAlerta(null);
      setGuardado(true);
      router.refresh();
      return;
    }
    setGuardado(false);
    if (r.motivo !== "rechazo") {
      setErrores({});
      setAlerta(textoFallo(r.motivo));
      return;
    }
    const found: Partial<Record<Clave, string>> = {};
    let sinCampo = false;
    for (const [k, code] of Object.entries(camposDe(r.data))) {
      if ((CLAVES as readonly string[]).includes(k)) found[k as Clave] = code;
      else sinCampo = true;
    }
    setErrores(found);
    setAlerta(sinCampo || Object.keys(found).length === 0 ? textoFallo("rechazo") : null);
    setIntento((n) => n + 1);
  }

  const cambiar = (key: Clave) => (e: { target: { value: string } }) => {
    setGuardado(false);
    setV((s) => ({ ...s, [key]: e.target.value }));
  };
  const errorDe = (key: Clave) => (errores[key] ? mensaje(key, errores[key] as string) : null);

  const traslado = (key: "lap" | "sjd" | "lto") => {
    const id = `llegada-${key}`;
    const err = errorDe(key);
    return (
      <div className="fld">
        <label htmlFor={id}>{ETIQUETAS[key]}</label>
        <input id={id} name={key} type="text" autoComplete="off" maxLength={TRASLADO_MAX} placeholder={t.guiaTraslado} value={v[key]} onChange={cambiar(key)} {...propsCampo(id, err)} />
        <MensajeCampo id={id} mensaje={err} />
      </div>
    );
  };

  const errMapa = errorDe("mapa");
  const errIndicaciones = errorDe("indicaciones");
  const largoIndicaciones = [...v.indicaciones].length;

  return (
    <form aria-label={t.titulo} onSubmit={submit} noValidate aria-busy={ocupado} style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 20 }}>
        <legend className="mono" style={{ color: "#5D4A50", padding: 0, marginBottom: 20 }}>
          {t.traslados}
        </legend>
        <p className="mono" style={{ color: "#5D4A50", maxWidth: "60em" }}>
          {t.trasladosNota}
        </p>
        <div className="fgrid">
          {traslado("lap")}
          {traslado("sjd")}
          {traslado("lto")}
        </div>
      </fieldset>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 20 }}>
        <legend className="mono" style={{ color: "#5D4A50", padding: 0, marginBottom: 20 }}>
          {t.ubicacion}
        </legend>
        <p className="mono" style={{ color: "#5D4A50", maxWidth: "60em" }}>
          {t.ubicacionNota}
        </p>
        <div className="fgrid">
          <div className="fld full">
            <label htmlFor="llegada-mapa">{t.mapa}</label>
            <input
              id="llegada-mapa"
              name="mapa"
              type="url"
              inputMode="url"
              autoComplete="off"
              maxLength={MAPA_MAX}
              placeholder={t.guiaMapa}
              value={v.mapa}
              onChange={cambiar("mapa")}
              {...propsCampo("llegada-mapa", errMapa)}
            />
            <MensajeCampo id="llegada-mapa" mensaje={errMapa} />
          </div>
          <div className="fld full">
            <label htmlFor="llegada-indicaciones">{t.indicaciones}</label>
            <AreaTexto
              id="llegada-indicaciones"
              name="indicaciones"
              placeholder={t.guiaIndicaciones}
              value={v.indicaciones}
              error={errIndicaciones}
              describedBy="llegada-indicaciones-contador"
              onChange={cambiar("indicaciones")}
            />
            <p id="llegada-indicaciones-contador" className="mono" style={{ color: "#5D4A50", fontSize: 12 }} data-contador="">
              {t.contador.replace("{n}", String(largoIndicaciones)).replace("{max}", String(INDICACIONES_MAX))}
            </p>
            <MensajeCampo id="llegada-indicaciones" mensaje={errIndicaciones} />
          </div>
        </div>
      </fieldset>
      <ResumenErrores campos={resumen} aviso={alerta} textos={panel.comun.resumen} />
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
        <button className="btn btn-ink" type="submit" disabled={ocupado}>
          {ocupado ? panel.comun.guardando : t.guardar}
        </button>
        {guardado && (
          <p className="mono" role="status" style={{ color: "#5D4A50" }}>
            {t.guardado}
          </p>
        )}
      </div>
    </form>
  );
}
