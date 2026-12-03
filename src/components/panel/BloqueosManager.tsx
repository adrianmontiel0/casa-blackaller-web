"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { AreaTexto } from "@/components/forms/AreaTexto";
import { AvisoFormulario, MensajeCampo, ResumenErrores, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import { RangoFechas, type Ocupacion } from "@/components/forms/SelectorFechas";
import { fmt } from "@/i18n/config";
import panel from "@/i18n/panel.json";
import { mesMas } from "@/lib/fechas";
import { BLOQUEO_NOTA_MAX, nochesOcupadas, type ExclusionesNoches, type FilaOcupacion } from "@/lib/validation/bloqueo";
import { camposDe, enviarPanel, textoFallo, type RespuestaPanel } from "./panelFetch";

const t = panel.calendario;
const tb = t.bloqueos;
/** The panel's picker locale (design D-3): month and weekday names in Mexican Spanish. */
export const LOCALE_PANEL = "es-MX";

/**
 * The panel pickers' occupied nights (design D-5) from the rows the page read server-side: the
 * shared expansion `nochesOcupadas` per month (cached), minus the record being edited
 * (`excluirBloqueoId` for a manual block, `excluirPropuestaId` for a proposal).
 */
export function ocupacionDeFilas(filas: readonly FilaOcupacion[], ex: ExclusionesNoches = {}): Ocupacion {
  const porMes = new Map<string, Set<string>>();
  return {
    estado: "listo",
    ocupada(fecha) {
      const mes = fecha.slice(0, 7);
      let noches = porMes.get(mes);
      if (!noches) {
        noches = new Set(nochesOcupadas(filas, `${mes}-01`, `${mesMas(mes, 1)}-01`, ex));
        porMes.set(mes, noches);
      }
      return noches.has(fecha);
    },
  };
}
const LINK_BUTTON = { background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" } as const;
const RULE = "1px solid rgba(42,40,41,.18)";

export type BloqueoManual = { id: number; llegada: string; salida: string; nota: string | null };
export type BloqueoSoloLectura = { id: number; origen: "airbnb" | "propuesta"; llegada: string; salida: string; tipo: "reserva" | "no_disponible" | null };

type Valores = { llegada: string; salida: string; nota: string };
const VACIO: Valores = { llegada: "", salida: "", nota: "" };
type ErrorKey = keyof typeof t.errors;
const mensaje = (code: string) => t.errors[(code in t.errors ? code : "invalid") as ErrorKey];

/**
 * What a failed save shows: field error codes (shown under their fields and in the summary), and/or
 * one warning (session, network, other refusal) through the shared mechanism (design D-7).
 */
function fallo(r: Extract<RespuestaPanel, { ok: false }>): { campos: Record<string, string>; alerta: string | null } {
  if (r.motivo !== "rechazo") return { campos: {}, alerta: textoFallo(r.motivo) };
  const campos: Record<string, string> = {};
  let sinCampo = false;
  for (const [k, code] of Object.entries(camposDe(r.data))) {
    if (k === "llegada" || k === "salida" || k === "nota") campos[k] ??= code;
    else sinCampo = true;
  }
  const error = r.data?.["error"];
  const conocido = typeof error === "string" && error in t.errors ? mensaje(error) : null;
  return { campos, alerta: conocido ?? (sinCampo || Object.keys(campos).length === 0 ? textoFallo("rechazo") : null) };
}

const ETIQUETAS: Record<keyof Valores, string> = { llegada: tb.llegada, salida: tb.salida, nota: tb.nota };

/** The summary entries of the field errors (`campos` = field → code), ids prefixed like the fields. */
const camposError = (prefijo: string, campos: Record<string, string>): CampoError[] =>
  (Object.keys(ETIQUETAS) as (keyof Valores)[])
    .filter((k) => campos[k])
    .map((k) => ({ id: `${prefijo}-${k}`, etiqueta: ETIQUETAS[k], codigo: campos[k] as string }));

/**
 * llegada / salida (the shared range picker, design D-2) and nota (the shared textarea, D-11) of the
 * create form and the inline edit (ids prefixed). `errores` maps a field to its error code.
 */
function Campos({
  prefijo,
  v,
  set,
  errores,
  ocupacion,
}: {
  prefijo: string;
  v: Valores;
  set: (v: Valores) => void;
  errores: Record<string, string>;
  ocupacion: Ocupacion;
}) {
  const error = (k: keyof Valores) => (errores[k] ? mensaje(errores[k]) : null);
  const notaId = `${prefijo}-nota`;
  return (
    <div className="fgrid">
      <RangoFechas
        locale={LOCALE_PANEL}
        textos={panel.comun.fechas}
        llegada={{ id: `${prefijo}-llegada`, label: tb.llegada, error: error("llegada"), valor: v.llegada }}
        salida={{ id: `${prefijo}-salida`, label: tb.salida, error: error("salida"), valor: v.salida }}
        alCambiar={(r) => set({ ...v, ...r })}
        ocupacion={ocupacion}
      />
      <div className="fld full">
        <label htmlFor={notaId}>{tb.nota}</label>
        <AreaTexto
          id={notaId}
          maxLength={BLOQUEO_NOTA_MAX}
          placeholder={tb.guiaNota}
          value={v.nota}
          error={error("nota")}
          onChange={(e) => set({ ...v, nota: e.target.value })}
        />
        <MensajeCampo id={notaId} mensaje={error("nota")} />
      </div>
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

function NuevoBloqueo({ filas }: { filas: readonly FilaOcupacion[] }) {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  const [v, setV] = useState<Valores>(VACIO);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [empalme, setEmpalme] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [intento, setIntento] = useState(0);
  const ocupacion = useMemo(() => ocupacionDeFilas(filas), [filas]);
  const resumen = camposError("nb", errores);
  useEnfocarPrimerError(resumen, intento);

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
    setIntento((n) => n + 1);
  }

  return (
    <form aria-label={tb.nuevo} data-nuevo-bloqueo="" onSubmit={submit} noValidate aria-busy={ocupado} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <h3 className="disp h3">{tb.nuevo}</h3>
      <Campos prefijo="nb" v={v} set={setV} errores={errores} ocupacion={ocupacion} />
      <ResumenErrores campos={resumen} aviso={alerta} textos={panel.comun.resumen} />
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

function FilaManual({ b, filas }: { b: BloqueoManual; filas: readonly FilaOcupacion[] }) {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  const [modo, setModo] = useState<"ver" | "editar" | "borrar">("ver");
  const [v, setV] = useState<Valores>({ llegada: b.llegada, salida: b.salida, nota: b.nota ?? "" });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [empalme, setEmpalme] = useState(false);
  const [intento, setIntento] = useState(0);
  // The block being edited does not see its own nights as occupied (design D-5).
  const ocupacion = useMemo(() => ocupacionDeFilas(filas, { excluirBloqueoId: b.id }), [filas, b.id]);
  const resumen = camposError(`b${b.id}`, errores);
  useEnfocarPrimerError(resumen, intento);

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
    setIntento((n) => n + 1);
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
          <Campos prefijo={`b${b.id}`} v={v} set={setV} errores={errores} ocupacion={ocupacion} />
          <ResumenErrores campos={resumen} aviso={alerta} textos={panel.comun.resumen} />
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
          <AvisoFormulario texto={alerta} />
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
 * and a two-step delete (dates through the shared picker with the occupied nights struck, change
 * ajustes-formularios-fechas D-2 / D-5; errors and warnings through the shared mechanism, D-7), the overlap warning after a create or an edit, and the read-only list of the
 * Airbnb and confirmed-proposal blocks of the same months. Every action goes through `enviarPanel`;
 * nothing changes on screen before the server answered 2xx, then the page data is re-read.
 */
export function BloqueosManager({
  manuales,
  soloLectura,
  filas,
}: {
  manuales: readonly BloqueoManual[];
  soloLectura: readonly BloqueoSoloLectura[];
  /** Every block from 12 months back on (design D-5, RD-F9): the pickers' occupied nights. */
  filas: readonly FilaOcupacion[];
}) {
  const ts = t.soloLectura;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 48 }}>
      <NuevoBloqueo filas={filas} />
      <section aria-label={tb.titulo} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 className="disp h3">{tb.titulo}</h3>
        {manuales.length === 0 ? (
          <p className="mono" style={{ color: "#5D4A50" }}>
            {tb.vacio}
          </p>
        ) : (
          <ul data-bloqueos-manuales="" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {manuales.map((b) => (
              <FilaManual key={b.id} b={b} filas={filas} />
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
