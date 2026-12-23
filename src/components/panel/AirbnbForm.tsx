"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { MensajeCampo, propsCampo, ResumenErrores, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import panel from "@/i18n/panel.json";
import type { ValoresAirbnb as ValoresAirbnbForm } from "@/lib/server/panel-airbnb";
import { URL_PUBLICA_MAX } from "@/lib/validation/plataformas";
import { camposDe, enviarPanel, textoFallo } from "./panelFetch";

const t = panel.airbnb;

const ETIQUETAS = {
  calificacion: t.calificacion, resenas: t.resenas, url: t.url, resenasUrl: t.resenasUrl,
  vrboCalificacion: t.vrboCalificacion, vrboResenas: t.vrboResenas, vrboUrl: t.vrboUrl, vrboResenasUrl: t.vrboResenasUrl,
};
type Clave = keyof typeof ETIQUETAS;
type Valores = Record<Clave, string> & Pick<ValoresAirbnbForm, "superanfitrion" | "luxe">;

const aForm = (v: ValoresAirbnbForm): Valores => ({
  calificacion: v.calificacion ?? "",
  resenas: v.resenas === null ? "" : String(v.resenas),
  url: v.url ?? "",
  resenasUrl: v.resenasUrl ?? "",
  vrboCalificacion: v.vrboCalificacion ?? "",
  vrboResenas: String(v.vrboResenas ?? ""),
  vrboUrl: v.vrboUrl ?? "",
  vrboResenasUrl: v.vrboResenasUrl ?? "",
  superanfitrion: v.superanfitrion,
  luxe: v.luxe,
});
const esValores = (d: Record<string, unknown>): d is ValoresAirbnbForm =>
  typeof d["superanfitrion"] === "boolean" && typeof d["luxe"] === "boolean" && Object.keys(ETIQUETAS).every((key) => key in d);

function mensaje(campo: string, code: string): string {
  if (campo === "url" || campo === "resenasUrl") return t.errors.url;
  if (campo === "vrboUrl" || campo === "vrboResenasUrl") return t.errors.vrboUrl;
  if (campo === "vrboCalificacion" && code === "out_of_range") return t.errors.vrboRango;
  return code === "out_of_range" ? t.errors.out_of_range : t.errors.invalid;
}

/**
 * The Airbnb data form (R11, design D-12, D-13): rating, review count, listing URL and the two badge
 * switches, with field errors, the summary and warnings of the shared mechanism (change
 * ajustes-formularios-fechas D-7). The save goes through
 * `enviarPanel`; the shown values are the server's saved values, set only after a 2xx.
 */
export function AirbnbForm({ guardados }: { guardados: ValoresAirbnbForm }) {
  const router = useRouter();
  const [v, setV] = useState<Valores>(aForm(guardados));
  /** Field → server error code. */
  const [errores, setErrores] = useState<Partial<Record<Clave, string>>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const resumen: CampoError[] = (Object.keys(ETIQUETAS) as Clave[])
    .filter((k) => errores[k])
    .map((k) => ({ id: `airbnb-${k}`, etiqueta: ETIQUETAS[k], codigo: errores[k] as string }));
  useEnfocarPrimerError(resumen, intento);
  const [guardado, setGuardado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    const r = await enviarPanel("/panel/airbnb/guardar", {
      body: v,
    });
    enCurso.current = false;
    setOcupado(false);
    if (r.ok) {
      if (esValores(r.data)) setV(aForm(r.data));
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
      if (Object.hasOwn(ETIQUETAS, k)) found[k as Clave] = code;
      else sinCampo = true;
    }
    setErrores(found);
    setAlerta(sinCampo || Object.keys(found).length === 0 ? textoFallo("rechazo") : null);
    setIntento((n) => n + 1);
  }

  const campo = (key: Clave, label: string, control: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode, full?: boolean) => {
    const id = `airbnb-${key}`;
    const code = errores[key];
    const err = code ? mensaje(key, code) : null;
    return (
      <div className={full ? "fld full" : "fld"}>
        <label htmlFor={id}>{label}</label>
        {control({ id, ...propsCampo(id, err) })}
        <MensajeCampo id={id} mensaje={err} />
      </div>
    );
  };
  const interruptor = (key: "superanfitrion" | "luxe", label: string) => (
    <label className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <input type="checkbox" role="switch" checked={v[key]} onChange={(e) => setV({ ...v, [key]: e.currentTarget.checked })} />
      {label}
    </label>
  );

  const entrada = (key: Clave, modo: "url" | "decimal" | "numeric") =>
    campo(key, ETIQUETAS[key], (p) => (
      <input {...p} type={modo === "url" ? "url" : "text"} inputMode={modo} autoComplete="off"
        maxLength={modo === "url" ? URL_PUBLICA_MAX : undefined} value={v[key]}
        onChange={(e) => setV({ ...v, [key]: e.currentTarget.value })} />
    ), modo === "url");

  return (
    <form aria-label={t.titulo} onSubmit={submit} noValidate aria-busy={ocupado} style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <section aria-labelledby="ajustes-airbnb" style={{ display: "grid", gap: 20 }}>
        <h2 className="disp" id="ajustes-airbnb">{t.airbnb}</h2>
        <div className="fgrid">
          {entrada("calificacion", "decimal")}
          {entrada("resenas", "numeric")}
          {entrada("url", "url")}
          {entrada("resenasUrl", "url")}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 36px" }}>
          {interruptor("superanfitrion", t.superanfitrion)}
          {interruptor("luxe", t.luxe)}
        </div>
      </section>
      <section aria-labelledby="ajustes-vrbo" style={{ display: "grid", gap: 20 }}>
        <h2 className="disp" id="ajustes-vrbo">{t.vrbo}</h2>
        <div className="fgrid">
          {entrada("vrboCalificacion", "decimal")}
          {entrada("vrboResenas", "numeric")}
          {entrada("vrboUrl", "url")}
          {entrada("vrboResenasUrl", "url")}
        </div>
      </section>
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
