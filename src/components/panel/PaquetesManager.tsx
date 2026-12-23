"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AreaTexto } from "@/components/forms/AreaTexto";
import { AvisoFormulario, MensajeCampo, propsCampo, ResumenErrores, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import { fmt } from "@/i18n/config";
import panel from "@/i18n/panel.json";
import { CAMPOS_PAQUETE, COLUMNAS_TEXTO, MUNDOS, PAQUETE_LIMITS, columna, type CampoPaquete, type ColumnaPaquete, type Mundo } from "@/lib/validation/paquete";
import { camposDe, enviarPanel, textoFallo, type RespuestaPanel } from "./panelFetch";

const t = panel.paquetes;
const LINK_BUTTON = { background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" } as const;
const RULE = "1px solid rgba(42,40,41,.18)";
const MUTED = "#5D4A50";
const OTROS = ["en", "fr", "de"] as const;
type Otro = (typeof OTROS)[number];

/** A package as the panel lists it: every text column (null when not captured). */
export type PaquetePanel = { id: number; clave: string; mundo: Mundo; activo: boolean } & Record<ColumnaPaquete, string | null>;

type Valores = { mundo: Mundo; activo: boolean } & Record<ColumnaPaquete, string>;
type ErrorKey = keyof typeof t.errors;
const mensaje = (code: string) => t.errors[(code in t.errors ? code : "invalid") as ErrorKey];
const CAMPOS_SERVIDOR: readonly string[] = ["mundo", "activo", ...COLUMNAS_TEXTO];

const vacios = () => Object.fromEntries(COLUMNAS_TEXTO.map((c) => [c, ""])) as Record<ColumnaPaquete, string>;
const valoresDe = (p: PaquetePanel): Valores => ({
  ...(Object.fromEntries(COLUMNAS_TEXTO.map((c) => [c, p[c] ?? ""])) as Record<ColumnaPaquete, string>),
  mundo: p.mundo,
  activo: p.activo,
});
/** The JSON body: every column, empty optional texts as "" (the server stores NULL). */
const cuerpoDe = (v: Valores) => ({ ...v });
const hayTraduccion = (v: Valores) => COLUMNAS_TEXTO.some((c) => !c.endsWith("_es") && v[c].trim() !== "");

/** Field error codes of a refused save, and/or one warning (session, network, unknown refusal). */
function fallo(r: Extract<RespuestaPanel, { ok: false }>): { campos: Record<string, string>; alerta: string | null } {
  if (r.motivo !== "rechazo") return { campos: {}, alerta: textoFallo(r.motivo) };
  if (r.status === 404) return { campos: {}, alerta: t.errors.not_found };
  if (r.status === 409) return { campos: {}, alerta: t.errors.in_use };
  const campos: Record<string, string> = {};
  let sinCampo = false;
  for (const [k, code] of Object.entries(camposDe(r.data))) {
    if (CAMPOS_SERVIDOR.includes(k)) campos[k] ??= code;
    else sinCampo = true;
  }
  return { campos, alerta: sinCampo || Object.keys(campos).length === 0 ? textoFallo("rechazo") : null };
}

function useEnvio() {
  const enCurso = useRef(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  async function enviar(accion: string, path: string, opciones: Parameters<typeof enviarPanel>[1] = {}): Promise<RespuestaPanel | null> {
    if (enCurso.current) return null;
    enCurso.current = true;
    setOcupado(accion);
    try {
      return await enviarPanel(path, opciones);
    } finally {
      enCurso.current = false;
      setOcupado(null);
    }
  }
  return { ocupado, enviar };
}

/** The visible label of one column: "nombre" for Spanish, "nombre · inglés" for the others. */
const etiquetaDe = (campo: CampoPaquete, idioma: "es" | Otro) =>
  idioma === "es" ? t.campos[campo] : fmt(t.etiquetaIdioma, { campo: t.campos[campo], idioma: t.idiomas[idioma] });

/** One text field of the form: a one-line input, or the shared auto-growing textarea for descripción. */
function Campo({
  prefijo,
  campo,
  idioma,
  valor,
  error,
  onChange,
}: {
  prefijo: string;
  campo: CampoPaquete;
  idioma: "es" | Otro;
  valor: string;
  error: string | null;
  onChange: (v: string) => void;
}) {
  const id = `${prefijo}-${columna(campo, idioma)}`;
  const comun = { id, maxLength: PAQUETE_LIMITS[campo], value: valor, ...(idioma === "es" ? {} : { lang: idioma }) };
  return (
    <div className={campo === "descripcion" ? "fld full" : "fld"}>
      <label htmlFor={id}>{etiquetaDe(campo, idioma)}</label>
      {campo === "descripcion" ? (
        <AreaTexto {...comun} placeholder={idioma === "es" ? t.guias.descripcion : undefined} error={error} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          {...comun}
          type="text"
          placeholder={idioma === "es" ? t.guias[campo] : undefined}
          onChange={(e) => onChange(e.target.value)}
          {...propsCampo(id, error)}
        />
      )}
      <MensajeCampo id={id} mensaje={error} />
    </div>
  );
}

/**
 * Create / edit form of a package (change paquetes-panel, design D-2): the world, the five Spanish
 * fields (nombre and descripción required), the optional English / French / German texts in one
 * disclosure (opened by itself when one of them is refused) and the visible switch.
 */
function FormPaquete({
  prefijo,
  inicial,
  path,
  titulo,
  onGuardado,
  onCancelar,
}: {
  prefijo: string;
  inicial: Valores;
  path: string;
  titulo: string;
  onGuardado: () => void;
  onCancelar?: () => void;
}) {
  const { ocupado, enviar } = useEnvio();
  const [v, setV] = useState<Valores>(inicial);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [intento, setIntento] = useState(0);
  const [abierto, setAbierto] = useState(hayTraduccion(inicial));
  const set = <K extends keyof Valores>(k: K, value: Valores[K]) => setV((s) => ({ ...s, [k]: value }));
  const error = (k: string) => (errores[k] ? mensaje(errores[k]) : null);

  const controles: Array<{ key: string; id: string; etiqueta: string }> = [
    { key: "mundo", id: `${prefijo}-mundo`, etiqueta: t.mundo },
    ...(["es", ...OTROS] as const).flatMap((l) =>
      CAMPOS_PAQUETE.map((c) => ({ key: columna(c, l), id: `${prefijo}-${columna(c, l)}`, etiqueta: etiquetaDe(c, l) })),
    ),
    { key: "activo", id: `${prefijo}-activo`, etiqueta: t.activo },
  ];
  const resumen: CampoError[] = controles.filter((c) => errores[c.key]).map((c) => ({ id: c.id, etiqueta: c.etiqueta, codigo: errores[c.key] as string }));
  useEnfocarPrimerError(resumen, intento);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const r = await enviar("guardar", path, { body: cuerpoDe(v) });
    if (!r) return;
    if (r.ok) {
      setErrores({});
      setAlerta(null);
      setGuardado(true);
      if (!onCancelar) {
        setV(inicial);
        setAbierto(false);
      }
      onGuardado();
      return;
    }
    const f = fallo(r);
    // A refused translation opens the disclosure first, so the focus can reach its field.
    if (Object.keys(f.campos).some((k) => OTROS.some((l) => k.endsWith(`_${l}`)))) setAbierto(true);
    setErrores(f.campos);
    setAlerta(f.alerta);
    setGuardado(false);
    setIntento((n) => n + 1);
  }

  const campos = (idioma: "es" | Otro) =>
    CAMPOS_PAQUETE.map((c) => {
      const col = columna(c, idioma);
      return <Campo key={col} prefijo={prefijo} campo={c} idioma={idioma} valor={v[col]} error={error(col)} onChange={(x) => set(col, x)} />;
    });

  return (
    <form aria-label={titulo} onSubmit={submit} noValidate aria-busy={ocupado !== null} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div className="fgrid">
        <div className="fld">
          <label htmlFor={`${prefijo}-mundo`}>{t.mundo}</label>
          <select id={`${prefijo}-mundo`} value={v.mundo} onChange={(e) => set("mundo", e.target.value as Mundo)} {...propsCampo(`${prefijo}-mundo`, error("mundo"))}>
            {MUNDOS.map((m) => (
              <option key={m} value={m}>
                {t.mundos[m]}
              </option>
            ))}
          </select>
          <MensajeCampo id={`${prefijo}-mundo`} mensaje={error("mundo")} />
        </div>
        {campos("es")}
      </div>
      <details data-traducciones-paquete="" open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)}>
        <summary className="mono" style={{ cursor: "pointer", padding: "12px 0" }}>
          {t.traducciones}
        </summary>
        <div style={{ display: "flex", flexDirection: "column", gap: 28, paddingTop: 14 }}>
          <p className="mono" style={{ color: MUTED, maxWidth: "60em" }}>
            {t.traduccionesAyuda}
          </p>
          {OTROS.map((l) => (
            <fieldset key={l} data-idioma={l} style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
              <legend className="disp" style={{ fontSize: 20, padding: 0, marginBottom: 10 }}>
                {t.idiomas[l]}
              </legend>
              <div className="fgrid">{campos(l)}</div>
            </fieldset>
          ))}
        </div>
      </details>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 10, minHeight: 44 }}>
          <input id={`${prefijo}-activo`} type="checkbox" checked={v.activo} onChange={(e) => set("activo", e.target.checked)} {...propsCampo(`${prefijo}-activo`, error("activo"))} />
          {t.activo}
        </label>
        <MensajeCampo id={`${prefijo}-activo`} mensaje={error("activo")} />
      </div>
      <ResumenErrores campos={resumen} aviso={alerta} textos={panel.comun.resumen} />
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
        <button className="btn btn-ink" type="submit" disabled={ocupado !== null}>
          {ocupado ? t.guardando : t.guardar}
        </button>
        {onCancelar && (
          <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={onCancelar}>
            {panel.comun.cancelar}
          </button>
        )}
        {guardado && !onCancelar && (
          <p className="mono" role="status" style={{ color: MUTED }}>
            {t.guardado}
          </p>
        )}
      </div>
    </form>
  );
}

function FilaPaquete({ p, indice, orden }: { p: PaquetePanel; indice: number; orden: readonly number[] }) {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  const [modo, setModo] = useState<"ver" | "editar" | "borrar">("ver");
  const [alerta, setAlerta] = useState<string | null>(null);

  async function hacer(accion: string, path: string, opciones: Parameters<typeof enviarPanel>[1]) {
    setAlerta(null);
    const res = await enviar(accion, path, opciones);
    if (!res) return;
    if (res.ok) {
      setModo("ver");
      router.refresh();
      return;
    }
    setAlerta(fallo(res).alerta ?? textoFallo("rechazo"));
  }

  const mover = (delta: -1 | 1) => {
    const ids = [...orden];
    const j = indice + delta;
    [ids[indice], ids[j]] = [ids[j]!, ids[indice]!];
    return hacer(delta < 0 ? "subir" : "bajar", "/panel/paquetes/orden", { body: { mundo: p.mundo, ids } });
  };
  const detalles = (["duracion", "nivel", "incluye"] as const).map((c) => p[columna(c, "es")]).filter((x): x is string => !!x);

  return (
    <li data-paquete-id={p.id} data-clave={p.clave} data-activo={p.activo ? "1" : "0"} aria-busy={ocupado !== null} style={{ display: "flex", flexDirection: "column", gap: 14, padding: "22px 0", borderTop: RULE }}>
      {modo === "editar" ? (
        <FormPaquete
          prefijo={`p${p.id}`}
          inicial={valoresDe(p)}
          path={`/panel/paquetes/${p.id}`}
          titulo={t.editarTitulo}
          onGuardado={() => {
            setModo("ver");
            router.refresh();
          }}
          onCancelar={() => setModo("ver")}
        />
      ) : (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 14 }}>
            <p className="disp" style={{ fontSize: 22 }} data-paquete-nombre="">
              {p.nombre_es}
            </p>
            <p className="mono" style={{ color: MUTED }}>
              <span data-paquete-estado="">{p.activo ? t.estadoActivo : t.estadoOculto}</span>
              {" · "}
              <span>{fmt(t.clave, { clave: p.clave })}</span>
            </p>
          </div>
          <p className="small" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
            {p.descripcion_es}
          </p>
          {detalles.length > 0 && (
            <p className="mono" style={{ color: MUTED, overflowWrap: "anywhere" }}>
              {detalles.join(" · ")}
            </p>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 18, rowGap: 4 }}>
            {modo === "borrar" ? (
              <>
                <span className="mono" role="status" style={{ color: MUTED, flexBasis: "100%" }}>
                  {fmt(t.borrarAviso, { nombre: p.nombre_es ?? "" })}
                </span>
                <button type="button" className="lnk" style={{ ...LINK_BUTTON, minHeight: 44 }} autoFocus disabled={ocupado !== null} onClick={() => hacer("borrar", `/panel/paquetes/${p.id}`, { method: "DELETE" })}>
                  {ocupado === "borrar" ? panel.comun.guardando : t.confirmarBorrado}
                </button>
                <button type="button" className="lnk" style={{ ...LINK_BUTTON, minHeight: 44 }} disabled={ocupado !== null} onClick={() => setModo("ver")}>
                  {panel.comun.cancelar}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="lnk" style={{ ...LINK_BUTTON, minHeight: 44 }} disabled={ocupado !== null} onClick={() => setModo("editar")}>
                  {t.editar}
                </button>
                <button type="button" className="lnk" style={{ ...LINK_BUTTON, minHeight: 44 }} disabled={ocupado !== null || indice === 0} onClick={() => mover(-1)}>
                  {t.subir}
                </button>
                <button type="button" className="lnk" style={{ ...LINK_BUTTON, minHeight: 44 }} disabled={ocupado !== null || indice === orden.length - 1} onClick={() => mover(1)}>
                  {t.bajar}
                </button>
                <button
                  type="button"
                  className="lnk"
                  style={{ ...LINK_BUTTON, minHeight: 44 }}
                  disabled={ocupado !== null}
                  onClick={() => hacer("activo", `/panel/paquetes/${p.id}`, { body: { ...cuerpoDe(valoresDe(p)), activo: !p.activo } })}
                >
                  {p.activo ? t.ocultar : t.mostrar}
                </button>
                <button
                  type="button"
                  className="lnk"
                  style={{ ...LINK_BUTTON, minHeight: 44 }}
                  disabled={ocupado !== null}
                  onClick={() => {
                    setAlerta(null);
                    setModo("borrar");
                  }}
                >
                  {t.borrar}
                </button>
              </>
            )}
          </div>
          <AvisoFormulario texto={alerta} />
        </>
      )}
    </li>
  );
}

/**
 * /panel/paquetes manager (change paquetes-panel, design D-2): the create form, then per world (Agua,
 * Tierra) its packages in public order with Editar / Subir / Bajar / Ocultar / Mostrar and a two-step
 * Borrar (an in-page confirmation, never window.confirm). Every action goes through `enviarPanel`;
 * nothing changes on screen before a 2xx, then the page data is re-read.
 */
export function PaquetesManager({ paquetes }: { paquetes: readonly PaquetePanel[] }) {
  const router = useRouter();
  const nuevo: Valores = { ...vacios(), mundo: "agua", activo: true };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 56 }}>
      <p className="mono" style={{ color: MUTED, maxWidth: "62em" }}>
        {t.intro}
      </p>
      {MUNDOS.map((m) => {
        const lista = paquetes.filter((p) => p.mundo === m);
        const orden = lista.map((p) => p.id);
        return (
          <section key={m} aria-labelledby={`mundo-${m}`} data-mundo={m} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 id={`mundo-${m}`} className="disp h3">
              {t.mundos[m]}
            </h2>
            {lista.length === 0 ? (
              <p className="mono" style={{ color: MUTED, paddingTop: 14, borderTop: RULE }}>
                {fmt(t.vacio, { mundo: t.mundos[m] })}
              </p>
            ) : (
              <ol data-paquetes={m} style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {lista.map((p, i) => (
                  <FilaPaquete key={p.id} p={p} indice={i} orden={orden} />
                ))}
              </ol>
            )}
          </section>
        );
      })}
      <section aria-labelledby="paquete-nuevo" data-nuevo-paquete="" style={{ display: "flex", flexDirection: "column", gap: 20, paddingTop: 28, borderTop: RULE }}>
        <h2 id="paquete-nuevo" className="disp h3">
          {t.nuevo}
        </h2>
        <FormPaquete prefijo="nuevo" inicial={nuevo} path="/panel/paquetes/crear" titulo={t.nuevo} onGuardado={() => router.refresh()} />
      </section>
    </div>
  );
}
