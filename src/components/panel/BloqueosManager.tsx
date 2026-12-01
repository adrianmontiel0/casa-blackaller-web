"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { fmt } from "@/i18n/config";
import panel from "@/i18n/panel.json";
import { BLOQUEO_NOTA_MAX } from "@/lib/validation/bloqueo";
import { camposDe, enviarPanel, textoFallo, type RespuestaPanel } from "./panelFetch";

const t = panel.calendario;
const tb = t.bloqueos;
const LINK_BUTTON = { background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" } as const;
const RULE = "1px solid rgba(42,40,41,.18)";

export type BloqueoManual = { id: number; llegada: string; salida: string; nota: string | null };
export type BloqueoSoloLectura = { id: number; origen: "airbnb" | "propuesta"; llegada: string; salida: string; tipo: "reserva" | "no_disponible" | null };

type Valores = { llegada: string; salida: string; nota: string };
const VACIO: Valores = { llegada: "", salida: "", nota: "" };
type ErrorKey = keyof typeof t.errors;
const mensaje = (code: string) => t.errors[(code in t.errors ? code : "invalid") as ErrorKey];

/** What a failed save shows: inline field errors, or one alert (session, network, other refusal). */
function fallo(r: Extract<RespuestaPanel, { ok: false }>): { campos: Record<string, string>; alerta: string | null } {
  if (r.motivo !== "rechazo") return { campos: {}, alerta: textoFallo(r.motivo) };
  const campos: Record<string, string> = {};
  let sinCampo = false;
  for (const [k, code] of Object.entries(camposDe(r.data))) {
    if (k === "llegada" || k === "salida" || k === "nota") campos[k] ??= mensaje(code);
    else sinCampo = true;
  }
  const error = r.data?.["error"];
  const conocido = typeof error === "string" && error in t.errors ? mensaje(error) : null;
  return { campos, alerta: conocido ?? (sinCampo || Object.keys(campos).length === 0 ? textoFallo("rechazo") : null) };
}

function Alerta({ children }: { children: ReactNode }) {
  return (
    <p className="mono" role="alert">
      {children}
    </p>
  );
}

/** llegada / salida / nota fields shared by the create form and the inline edit (ids prefixed). */
function Campos({ prefijo, v, set, errores }: { prefijo: string; v: Valores; set: (v: Valores) => void; errores: Record<string, string> }) {
  const campo = (key: keyof Valores, label: string, control: (p: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode, full?: boolean) => {
    const id = `${prefijo}-${key}`;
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
  return (
    <div className="fgrid">
      {campo("llegada", tb.llegada, (p) => <input {...p} type="date" value={v.llegada} onChange={(e) => set({ ...v, llegada: e.target.value })} />)}
      {campo("salida", tb.salida, (p) => <input {...p} type="date" value={v.salida} onChange={(e) => set({ ...v, salida: e.target.value })} />)}
      {campo(
        "nota",
        tb.nota,
        (p) => <textarea {...p} maxLength={BLOQUEO_NOTA_MAX} value={v.nota} onChange={(e) => set({ ...v, nota: e.target.value })} />,
        true,
      )}
    </div>
  );
}

/** One in-flight request at a time per control, with its busy flag (no double submit). */
function useEnvio() {
  const enCurso = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  async function enviar(path: string, opciones: Parameters<typeof enviarPanel>[1]): Promise<RespuestaPanel | null> {
    if (enCurso.current) return null;
    enCurso.current = true;
    setOcupado(true);
    try {
      return await enviarPanel(path, opciones);
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }
  return { ocupado, enviar };
}

function NuevoBloqueo() {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  const [v, setV] = useState<Valores>(VACIO);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [empalme, setEmpalme] = useState(false);
  const [guardado, setGuardado] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const r = await enviar("/panel/calendario/bloqueos", { body: { llegada: v.llegada, salida: v.salida, nota: v.nota } });
    if (!r) return;
    if (r.ok) {
      setV(VACIO);
      setErrores({});
      setAlerta(null);
      setEmpalme(r.data["empalme"] === true);
      setGuardado(true);
      router.refresh();
      return;
    }
    const f = fallo(r);
    setErrores(f.campos);
    setAlerta(f.alerta);
    setEmpalme(false);
    setGuardado(false);
  }

  return (
    <form aria-label={tb.nuevo} data-nuevo-bloqueo="" onSubmit={submit} noValidate aria-busy={ocupado} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <h3 className="disp h3">{tb.nuevo}</h3>
      <Campos prefijo="nb" v={v} set={setV} errores={errores} />
      {alerta && <Alerta>{alerta}</Alerta>}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
        <button className="btn btn-ink" type="submit" disabled={ocupado}>
          {ocupado ? panel.comun.guardando : tb.crear}
        </button>
        {guardado && (
          <p className="mono" role="status" style={{ color: "#5D4A50" }}>
            {tb.guardado}
          </p>
        )}
      </div>
      {empalme && (
        <p className="mono" role="status" data-aviso-empalme="">
          {t.avisoEmpalme}
        </p>
      )}
    </form>
  );
}

function FilaManual({ b }: { b: BloqueoManual }) {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  const [modo, setModo] = useState<"ver" | "editar" | "borrar">("ver");
  const [v, setV] = useState<Valores>({ llegada: b.llegada, salida: b.salida, nota: b.nota ?? "" });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [empalme, setEmpalme] = useState(false);

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const r = await enviar(`/panel/calendario/bloqueos/${b.id}`, { body: { llegada: v.llegada, salida: v.salida, nota: v.nota } });
    if (!r) return;
    if (r.ok) {
      setErrores({});
      setAlerta(null);
      setEmpalme(r.data["empalme"] === true);
      setModo("ver");
      router.refresh();
      return;
    }
    const f = fallo(r);
    setErrores(f.campos);
    setAlerta(f.alerta);
    setEmpalme(false);
  }

  async function borrar() {
    const r = await enviar(`/panel/calendario/bloqueos/${b.id}`, { method: "DELETE" });
    if (!r) return;
    if (r.ok) {
      setAlerta(null);
      router.refresh();
      return;
    }
    setAlerta(fallo(r).alerta ?? textoFallo("rechazo"));
  }

  return (
    <li
      data-bloqueo-id={b.id}
      data-llegada={b.llegada}
      data-salida={b.salida}
      aria-busy={ocupado}
      style={{ display: "flex", flexDirection: "column", gap: 12, padding: "18px 0", borderTop: RULE }}
    >
      {modo === "editar" ? (
        <form aria-label={tb.editar} onSubmit={guardar} noValidate style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Campos prefijo={`b${b.id}`} v={v} set={setV} errores={errores} />
          {alerta && <Alerta>{alerta}</Alerta>}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
            <button className="btn btn-ink" type="submit" disabled={ocupado}>
              {ocupado ? panel.comun.guardando : tb.guardar}
            </button>
            <button
              type="button"
              className="lnk"
              style={LINK_BUTTON}
              disabled={ocupado}
              onClick={() => {
                setV({ llegada: b.llegada, salida: b.salida, nota: b.nota ?? "" });
                setErrores({});
                setAlerta(null);
                setModo("ver");
              }}
            >
              {panel.comun.cancelar}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
            <span className="mono">{fmt(tb.rango, { llegada: b.llegada, salida: b.salida })}</span>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
              {modo === "borrar" ? (
                <>
                  <span className="mono" style={{ color: "#5D4A50" }}>
                    {tb.borrarAviso}
                  </span>
                  <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado} onClick={borrar}>
                    {ocupado ? panel.comun.guardando : tb.confirmarBorrado}
                  </button>
                  <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado} onClick={() => setModo("ver")}>
                    {panel.comun.cancelar}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="lnk"
                    style={LINK_BUTTON}
                    onClick={() => {
                      setV({ llegada: b.llegada, salida: b.salida, nota: b.nota ?? "" });
                      setEmpalme(false);
                      setModo("editar");
                    }}
                  >
                    {tb.editar}
                  </button>
                  <button
                    type="button"
                    className="lnk"
                    style={LINK_BUTTON}
                    onClick={() => {
                      setAlerta(null);
                      setModo("borrar");
                    }}
                  >
                    {tb.borrar}
                  </button>
                </>
              )}
            </div>
          </div>
          {b.nota && (
            <p className="small" style={{ overflowWrap: "anywhere" }}>
              {b.nota}
            </p>
          )}
          {alerta && <Alerta>{alerta}</Alerta>}
        </>
      )}
      {empalme && modo === "ver" && (
        <p className="mono" role="status" data-aviso-empalme="">
          {t.avisoEmpalme}
        </p>
      )}
    </li>
  );
}

/**
 * Manual blocks of the three displayed months (R09, design D-13): create form, list with inline edit
 * and a two-step delete, the overlap warning after a create or an edit, and the read-only list of the
 * Airbnb and confirmed-proposal blocks of the same months. Every action goes through `enviarPanel`;
 * nothing changes on screen before the server answered 2xx, then the page data is re-read.
 */
export function BloqueosManager({ manuales, soloLectura }: { manuales: readonly BloqueoManual[]; soloLectura: readonly BloqueoSoloLectura[] }) {
  const ts = t.soloLectura;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 48 }}>
      <NuevoBloqueo />
      <section aria-label={tb.titulo} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 className="disp h3">{tb.titulo}</h3>
        {manuales.length === 0 ? (
          <p className="mono" style={{ color: "#5D4A50" }}>
            {tb.vacio}
          </p>
        ) : (
          <ul data-bloqueos-manuales="" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {manuales.map((b) => (
              <FilaManual key={b.id} b={b} />
            ))}
          </ul>
        )}
        <p className="mono" data-eco-nota="" style={{ color: "#5D4A50", maxWidth: "60em" }}>
          {t.ecoNota}
        </p>
      </section>
      <section aria-label={ts.titulo} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 className="disp h3">{ts.titulo}</h3>
        <p className="mono" style={{ color: "#5D4A50" }}>
          {ts.nota}
        </p>
        {soloLectura.length === 0 ? (
          <p className="mono" style={{ color: "#5D4A50" }}>
            {ts.vacio}
          </p>
        ) : (
          <ul data-bloqueos-solo-lectura="" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {soloLectura.map((b) => (
              <li
                key={b.id}
                data-bloqueo-id={b.id}
                data-llegada={b.llegada}
                data-salida={b.salida}
                data-origen={b.origen}
                style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16, padding: "14px 0", borderTop: RULE }}
              >
                <span className="mono">{fmt(tb.rango, { llegada: b.llegada, salida: b.salida })}</span>
                <span className="mono" style={{ color: "#5D4A50" }}>
                  {b.origen === "propuesta" ? ts.propuesta : b.tipo === "no_disponible" ? ts.no_disponible : ts.reserva}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
