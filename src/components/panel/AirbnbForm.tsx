"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import panel from "@/i18n/panel.json";
import { AIRBNB_URL_MAX } from "@/lib/validation/airbnb";
import { camposDe, enviarPanel, textoFallo } from "./panelFetch";

const t = panel.airbnb;

/** The stored Airbnb values as the panel shows them (the rating as decimal text, `"4.98"`). */
export type ValoresAirbnbForm = { calificacion: string | null; resenas: number | null; url: string | null; superanfitrion: boolean; luxe: boolean };
type Valores = { calificacion: string; resenas: string; url: string; superanfitrion: boolean; luxe: boolean };

const aForm = (v: ValoresAirbnbForm): Valores => ({
  calificacion: v.calificacion ?? "",
  resenas: v.resenas === null ? "" : String(v.resenas),
  url: v.url ?? "",
  superanfitrion: v.superanfitrion,
  luxe: v.luxe,
});
const esValores = (d: Record<string, unknown>): d is ValoresAirbnbForm =>
  typeof d["superanfitrion"] === "boolean" && typeof d["luxe"] === "boolean" && "calificacion" in d && "resenas" in d && "url" in d;

/** Server field code → the field's message (`url: invalid` has its own rule text). */
function mensaje(campo: string, code: string): string {
  if (campo === "url") return t.errors.url;
  return code === "out_of_range" ? t.errors.out_of_range : t.errors.invalid;
}

/**
 * The Airbnb data form (R11, design D-12, D-13): rating, review count, listing URL and the two badge
 * switches, with inline field errors (the PropuestaForm pattern). The save goes through
 * `enviarPanel`; the shown values are the server's saved values, set only after a 2xx.
 */
export function AirbnbForm({ guardados }: { guardados: ValoresAirbnbForm }) {
  const router = useRouter();
  const [v, setV] = useState<Valores>(aForm(guardados));
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    const r = await enviarPanel("/panel/airbnb/guardar", {
      body: { calificacion: v.calificacion, resenas: v.resenas, url: v.url, superanfitrion: v.superanfitrion, luxe: v.luxe },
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
    const found: Record<string, string> = {};
    let sinCampo = false;
    for (const [k, code] of Object.entries(camposDe(r.data))) {
      if (k === "calificacion" || k === "resenas" || k === "url") found[k] = mensaje(k, code);
      else sinCampo = true;
    }
    setErrores(found);
    setAlerta(sinCampo || Object.keys(found).length === 0 ? textoFallo("rechazo") : null);
  }

  const campo = (key: "calificacion" | "resenas" | "url", label: string, control: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode, full?: boolean) => {
    const id = `airbnb-${key}`;
    const err = errores[key];
    return (
      <div className={full ? "fld full" : "fld"}>
        <label htmlFor={id}>{label}</label>
        {control({ id, ...(err ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` } : {}) })}
        {err && (
          <p id={`${id}-error`} className="mono" role="alert">
            {err}
          </p>
        )}
      </div>
    );
  };
  const interruptor = (key: "superanfitrion" | "luxe", label: string) => (
    <label className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <input type="checkbox" role="switch" checked={v[key]} onChange={(e) => setV((s) => ({ ...s, [key]: e.target.checked }))} />
      {label}
    </label>
  );

  return (
    <form aria-label={t.titulo} onSubmit={submit} noValidate aria-busy={ocupado} style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <div className="fgrid">
        {campo("calificacion", t.calificacion, (p) => (
          <input {...p} type="text" inputMode="decimal" autoComplete="off" value={v.calificacion} onChange={(e) => setV((s) => ({ ...s, calificacion: e.target.value }))} />
        ))}
        {campo("resenas", t.resenas, (p) => (
          <input {...p} type="text" inputMode="numeric" autoComplete="off" value={v.resenas} onChange={(e) => setV((s) => ({ ...s, resenas: e.target.value }))} />
        ))}
        {campo(
          "url",
          t.url,
          (p) => (
            <input {...p} type="url" inputMode="url" autoComplete="off" maxLength={AIRBNB_URL_MAX} value={v.url} onChange={(e) => setV((s) => ({ ...s, url: e.target.value }))} />
          ),
          true,
        )}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 36px" }}>
        {interruptor("superanfitrion", t.superanfitrion)}
        {interruptor("luxe", t.luxe)}
      </div>
      {alerta && (
        <p className="mono" role="alert">
          {alerta}
        </p>
      )}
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
