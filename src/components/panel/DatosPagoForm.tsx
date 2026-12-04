"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { MensajeCampo, propsCampo, ResumenErrores, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import panel from "@/i18n/panel.json";
import { BANCO_MAX, BENEFICIARIO_MAX, type DatosPago } from "@/lib/validation/pago";
import { camposDe, enviarPanel, textoFallo } from "./panelFetch";

const t = panel.ajustes;

type Clave = "banco" | "beneficiario" | "clabe" | "whatsapp";
type Valores = Record<Clave, string>;
const CLAVES: readonly Clave[] = ["banco", "beneficiario", "clabe", "whatsapp"];
const ETIQUETAS: Record<Clave, string> = { banco: t.banco, beneficiario: t.beneficiario, clabe: t.clabe, whatsapp: t.whatsapp };
const GUIAS: Record<Clave, string> = { banco: t.guiaBanco, beneficiario: t.guiaBeneficiario, clabe: t.guiaClabe, whatsapp: t.guiaWhatsapp };

const aForm = (v: DatosPago): Valores => ({ banco: v.banco ?? "", beneficiario: v.beneficiario ?? "", clabe: v.clabe ?? "", whatsapp: v.whatsapp ?? "" });
const esDatos = (d: Record<string, unknown>): d is DatosPago => CLAVES.every((k) => k in d && (d[k] === null || typeof d[k] === "string"));

/**
 * Server field code → the field's message (the CLABE and WhatsApp rules have their own texts). A
 * refused CLABE of exactly 18 digits failed its control digit (a typo), anything else its length.
 */
function mensaje(campo: Clave, code: string, valor: string): string {
  if (code === "too_long") return t.errors.too_long;
  if (campo === "clabe") return /^\d{18}$/.test(valor.replace(/[\s-]/g, "")) ? t.errors.control : t.errors.clabe;
  if (campo === "whatsapp") return t.errors.whatsapp;
  return t.errors.invalid;
}

/**
 * The payment data form of /panel/ajustes (Run 4 item 8, design D-2, D-3): bank, beneficiary, CLABE
 * and the WhatsApp number for receipts. Every field may be empty (an empty field hides its part of
 * the proposals' "forma de pago" section). Field errors, the summary and warnings use the shared
 * mechanism (change ajustes-formularios-fechas D-7); the save goes through `enviarPanel` and the
 * shown values are the server's saved values, set only after a 2xx.
 */
export function DatosPagoForm({ guardados }: { guardados: DatosPago }) {
  const router = useRouter();
  const [v, setV] = useState<Valores>(aForm(guardados));
  const [errores, setErrores] = useState<Partial<Record<Clave, string>>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [guardado, setGuardado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const resumen: CampoError[] = CLAVES.filter((k) => errores[k]).map((k) => ({ id: `pago-${k}`, etiqueta: ETIQUETAS[k], codigo: errores[k] as string }));
  useEnfocarPrimerError(resumen, intento);
  // The saved state, not the typed one, decides the notice (it describes what proposals show now).
  const [transferenciaGuardada, setTransferenciaGuardada] = useState(Boolean(guardados.banco && guardados.beneficiario && guardados.clabe));
  const [algoGuardado, setAlgoGuardado] = useState(Boolean(guardados.banco || guardados.beneficiario || guardados.clabe));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    const r = await enviarPanel("/panel/ajustes/guardar", { body: { ...v } });
    enCurso.current = false;
    setOcupado(false);
    if (r.ok) {
      if (esDatos(r.data)) {
        setV(aForm(r.data));
        setTransferenciaGuardada(Boolean(r.data.banco && r.data.beneficiario && r.data.clabe));
        setAlgoGuardado(Boolean(r.data.banco || r.data.beneficiario || r.data.clabe));
      }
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

  const campo = (key: Clave, extra: { maxLength?: number; inputMode?: "numeric" | "tel"; autoComplete: string; full?: boolean }) => {
    const id = `pago-${key}`;
    const code = errores[key];
    const err = code ? mensaje(key, code, v[key]) : null;
    return (
      <div className={extra.full ? "fld full" : "fld"}>
        <label htmlFor={id}>{ETIQUETAS[key]}</label>
        <input
          id={id}
          name={key}
          type={key === "whatsapp" ? "tel" : "text"}
          inputMode={extra.inputMode}
          autoComplete={extra.autoComplete}
          maxLength={extra.maxLength}
          placeholder={GUIAS[key]}
          value={v[key]}
          onChange={(e) => setV((s) => ({ ...s, [key]: e.target.value }))}
          {...propsCampo(id, err)}
        />
        <MensajeCampo id={id} mensaje={err} />
      </div>
    );
  };

  return (
    <form aria-label={t.titulo} onSubmit={submit} noValidate aria-busy={ocupado} style={{ display: "flex", flexDirection: "column", gap: 36 }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 20 }}>
        <legend className="mono" style={{ color: "#5D4A50", padding: 0, marginBottom: 20 }}>
          {t.transferencia}
        </legend>
        <div className="fgrid">
          {campo("banco", { maxLength: BANCO_MAX, autoComplete: "off" })}
          {campo("beneficiario", { maxLength: BENEFICIARIO_MAX, autoComplete: "off" })}
          {campo("clabe", { inputMode: "numeric", maxLength: 24, autoComplete: "off", full: true })}
        </div>
        {algoGuardado && !transferenciaGuardada && (
          <p className="mono" data-pago-incompleta="" style={{ color: "#5D4A50", maxWidth: "60em" }}>
            {t.incompleta}
          </p>
        )}
      </fieldset>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="mono" style={{ color: "#5D4A50", padding: 0, marginBottom: 20 }}>
          {t.whatsappTitulo}
        </legend>
        <div className="fgrid">{campo("whatsapp", { inputMode: "tel", maxLength: 24, autoComplete: "off", full: true })}</div>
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
