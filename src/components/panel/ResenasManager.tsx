"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AreaTexto } from "@/components/forms/AreaTexto";
import { AvisoFormulario, MensajeCampo, propsCampo, ResumenErrores, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import { fmt } from "@/i18n/config";
import panel from "@/i18n/panel.json";
import { iniciales, PLATAFORMAS, type Plataforma, IDIOMAS_RESENA, MAX_VISIBLES, RESENA_LIMITS, type EstadoTraduccion, type IdiomaResena } from "@/lib/validation/resena";
import { camposDe, enviarPanel, textoFallo, type RespuestaPanel } from "./panelFetch";

const t = panel.resenas;
const LINK_BUTTON = { background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" } as const;
const RULE = "1px solid rgba(42,40,41,.18)";
const PRIMER_ANIO = 2010;

export type TraduccionPanel = { idioma: "es" | "en" | "fr" | "de"; texto: string | null; estado: EstadoTraduccion };
export type ResenaPanel = {
  id: number;
  nombre: string;
  plataforma: Plataforma | null;
  url: string | null;
  /** `YYYY-MM`. */
  fecha: string;
  texto: string;
  idioma_original: IdiomaResena;
  visible: boolean;
  traducciones: TraduccionPanel[];
};

type Valores = { plataforma: Plataforma | ""; url: string; nombre: string; mes: string; anio: string; texto: string; idioma_original: IdiomaResena; visible: boolean };
type ErrorKey = keyof typeof t.errors;
const mensaje = (code: string) => t.errors[(code in t.errors ? code : "invalid") as ErrorKey];
const CAMPOS = ["plataforma", "url", "nombre", "fecha", "texto", "idioma_original", "visible"] as const;

const valoresDe = (r: ResenaPanel): Valores => ({
  plataforma: r.plataforma ?? "",
  url: r.url ?? "",
  nombre: r.nombre,
  mes: r.fecha.slice(5, 7),
  anio: r.fecha.slice(0, 4),
  texto: r.texto,
  idioma_original: r.idioma_original,
  visible: r.visible,
});
const cuerpoDe = (v: Valores) => ({
  plataforma: v.plataforma,
  url: v.url,
  nombre: v.nombre,
  fecha: v.anio && v.mes ? `${v.anio}-${v.mes}` : "",
  texto: v.texto,
  idioma_original: v.idioma_original,
  visible: v.visible,
});
/** "octubre 2026" from `2026-10`. */
export const fechaLegible = (fecha: string) => fmt(t.fecha, { mes: t.meses[Number(fecha.slice(5, 7)) - 1] ?? fecha, anio: fecha.slice(0, 4) });

/** Field error codes of a refused save, and/or one warning (session, network, unknown refusal). */
function fallo(r: Extract<RespuestaPanel, { ok: false }>): { campos: Record<string, string>; alerta: string | null } {
  if (r.motivo !== "rechazo") return { campos: {}, alerta: textoFallo(r.motivo) };
  if (r.status === 404) return { campos: {}, alerta: t.errors.not_found };
  const campos: Record<string, string> = {};
  let sinCampo = false;
  for (const [k, code] of Object.entries(camposDe(r.data))) {
    if ((CAMPOS as readonly string[]).includes(k)) campos[k] ??= code;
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

/**
 * Create / edit form of a review (design D-13): month and year as two labelled selects composed into
 * `YYYY-MM` (never `type="month"`); the visible switch is disabled while 10 reviews are visible
 * unless this review already is one of them.
 */
function FormResena({
  prefijo,
  inicial,
  path,
  titulo,
  anioActual,
  visibleBloqueado,
  onGuardada,
  onCancelar,
}: {
  prefijo: string;
  inicial: Valores;
  path: string;
  titulo: string;
  anioActual: number;
  visibleBloqueado: boolean;
  onGuardada: () => void;
  onCancelar?: () => void;
}) {
  const { ocupado, enviar } = useEnvio();
  const [v, setV] = useState<Valores>(inicial);
  /** Server field key → error code. */
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [alerta, setAlerta] = useState<string | null>(null);
  const [guardada, setGuardada] = useState(false);
  const [intento, setIntento] = useState(0);
  const set = <K extends keyof Valores>(k: K, value: Valores[K]) => setV((s) => ({ ...s, [k]: value }));
  const anios = Array.from({ length: Math.max(anioActual - PRIMER_ANIO + 1, 1) }, (_, i) => String(anioActual - i));
  // The control (id suffix) and label of each server field; `fecha` is the month + year pair, its
  // message sits under the year and the summary links to the month.
  const control: Record<(typeof CAMPOS)[number], { id: string; etiqueta: string }> = {
    plataforma: { id: `${prefijo}-plataforma`, etiqueta: t.plataforma },
    url: { id: `${prefijo}-url`, etiqueta: t.url },
    nombre: { id: `${prefijo}-nombre`, etiqueta: t.nombre },
    idioma_original: { id: `${prefijo}-idioma`, etiqueta: t.idioma },
    fecha: { id: `${prefijo}-mes`, etiqueta: t.mes },
    texto: { id: `${prefijo}-texto`, etiqueta: t.texto },
    visible: { id: `${prefijo}-visible`, etiqueta: t.visible },
  };
  const error = (k: (typeof CAMPOS)[number]) => {
    if (!errores[k]) return null;
    if (k === "url") return t.urlInvalida;
    if (k === "texto" && errores[k] === "invalid") return t.firma;
    return mensaje(errores[k]);
  };
  const resumen: CampoError[] = CAMPOS.filter((k) => errores[k]).map((k) => ({ ...control[k], codigo: errores[k] as string }));
  useEnfocarPrimerError(resumen, intento);
  const idAnio = `${prefijo}-anio`;
  const errFecha = error("fecha");
  const propsFecha = errFecha ? { "aria-invalid": true as const, "aria-describedby": `${idAnio}-error` } : {};

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const r = await enviar("guardar", path, { body: cuerpoDe(v) });
    if (!r) return;
    if (r.ok) {
      setErrores({});
      setAlerta(null);
      setGuardada(true);
      if (!onCancelar) setV(inicial);
      onGuardada();
      return;
    }
    const f = fallo(r);
    setErrores(f.campos);
    setAlerta(f.alerta);
    setGuardada(false);
    setIntento((n) => n + 1);
  }

  return (
    <form aria-label={titulo} onSubmit={submit} noValidate aria-busy={ocupado !== null} style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div className="fgrid">
        <div className="fld">
          <label htmlFor={control.plataforma.id}>{t.plataforma}</label>
          <select id={control.plataforma.id} value={v.plataforma} onChange={(e) => set("plataforma", e.target.value as Valores["plataforma"])}
            {...propsCampo(control.plataforma.id, error("plataforma"))}>
            <option value="">{t.elegir}</option>
            {PLATAFORMAS.map((p) => <option key={p} value={p}>{t.plataformas[p]}</option>)}
          </select>
          <MensajeCampo id={control.plataforma.id} mensaje={error("plataforma")} />
        </div>
        <div className="fld">
          <label htmlFor={control.url.id}>{t.url}</label>
          <input id={control.url.id} type="url" value={v.url} onChange={(e) => set("url", e.target.value)}
            {...propsCampo(control.url.id, error("url"))} />
          <MensajeCampo id={control.url.id} mensaje={error("url")} />
        </div>
        <div className="fld">
          <label htmlFor={`${prefijo}-nombre`}>{t.nombre}</label>
          <input
            id={`${prefijo}-nombre`}
            type="text"
            maxLength={RESENA_LIMITS.nombre}
            value={v.nombre}
            onChange={(e) => set("nombre", e.target.value)}
            {...propsCampo(`${prefijo}-nombre`, error("nombre"))}
          />
          <p className="mono" data-iniciales="" aria-live="polite">{t.previa} · {iniciales(v.nombre) || t.elegir}</p>
          <MensajeCampo id={`${prefijo}-nombre`} mensaje={error("nombre")} />
        </div>
        <div className="fld">
          <label htmlFor={`${prefijo}-idioma`}>{t.idioma}</label>
          <select
            id={`${prefijo}-idioma`}
            value={v.idioma_original}
            onChange={(e) => set("idioma_original", e.target.value as IdiomaResena)}
            {...propsCampo(`${prefijo}-idioma`, error("idioma_original"))}
          >
            {IDIOMAS_RESENA.map((l) => (
              <option key={l} value={l}>
                {t.idiomas[l]}
              </option>
            ))}
          </select>
          <MensajeCampo id={`${prefijo}-idioma`} mensaje={error("idioma_original")} />
        </div>
        <div className="fld">
          <label htmlFor={`${prefijo}-mes`}>{t.mes}</label>
          <select id={`${prefijo}-mes`} value={v.mes} onChange={(e) => set("mes", e.target.value)} {...propsFecha}>
            <option value="">{t.elegir}</option>
            {t.meses.map((nombre, i) => (
              <option key={nombre} value={String(i + 1).padStart(2, "0")}>
                {nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="fld">
          <label htmlFor={`${prefijo}-anio`}>{t.anio}</label>
          <select id={idAnio} value={v.anio} onChange={(e) => set("anio", e.target.value)} {...propsCampo(idAnio, errFecha)}>
            <option value="">{t.elegir}</option>
            {anios.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <MensajeCampo id={idAnio} mensaje={errFecha} />
        </div>
        <div className="fld full">
          <label htmlFor={`${prefijo}-texto`}>{t.texto}</label>
          <AreaTexto
            id={`${prefijo}-texto`}
            maxLength={RESENA_LIMITS.texto}
            placeholder={t.guiaTexto}
            value={v.texto}
            error={error("texto")}
            onChange={(e) => set("texto", e.target.value)}
          />
          <MensajeCampo id={`${prefijo}-texto`} mensaje={error("texto")} />
        </div>
        <div className="full" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label className="mono" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <input
              id={`${prefijo}-visible`}
              type="checkbox"
              checked={v.visible}
              disabled={visibleBloqueado && !v.visible}
              onChange={(e) => set("visible", e.target.checked)}
              {...propsCampo(`${prefijo}-visible`, error("visible"))}
            />
            {t.visible}
          </label>
          {visibleBloqueado && !v.visible && (
            <p className="mono" style={{ color: "#5D4A50" }}>
              {t.visibleLleno}
            </p>
          )}
          <MensajeCampo id={`${prefijo}-visible`} mensaje={error("visible")} />
        </div>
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
        {guardada && !onCancelar && (
          <p className="mono" role="status" style={{ color: "#5D4A50" }}>
            {t.guardada}
          </p>
        )}
      </div>
    </form>
  );
}

/** One translation: state, editable text ("Guardar traducción" → revisada) and "Volver a traducir". */
function Traduccion({ resenaId, tr }: { resenaId: number; tr: TraduccionPanel }) {
  const router = useRouter();
  const { ocupado, enviar } = useEnvio();
  const [texto, setTexto] = useState(tr.texto ?? "");
  /** The text's error code, if the save was refused for it. */
  const [codigo, setCodigo] = useState<string | null>(null);
  const [alerta, setAlerta] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const id = `tr-${resenaId}-${tr.idioma}`;
  const etiqueta = fmt(t.traduccion, { idioma: t.idiomas[tr.idioma] });
  const resumen: CampoError[] = codigo ? [{ id, etiqueta, codigo }] : [];
  useEnfocarPrimerError(resumen, intento);

  async function accion(nombre: "guardar" | "retraducir") {
    const base = `/panel/resenas/${resenaId}/traducciones/${tr.idioma}`;
    const r = nombre === "guardar" ? await enviar(nombre, base, { body: { texto } }) : await enviar(nombre, `${base}/retraducir`);
    if (!r) return;
    if (r.ok) {
      setCodigo(null);
      setAlerta(null);
      router.refresh();
      return;
    }
    const f = fallo(r);
    setCodigo(f.campos["texto"] ?? null);
    setAlerta(f.campos["texto"] ? null : (f.alerta ?? textoFallo("rechazo")));
    setIntento((n) => n + 1);
  }

  return (
    <div data-traduccion={tr.idioma} data-estado={tr.estado} aria-busy={ocupado !== null} style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 14, borderTop: RULE }}>
      <div className="fld">
        <label htmlFor={id}>{etiqueta}</label>
        <p className="mono" data-estado-texto="" style={{ color: "#5D4A50" }}>
          {fmt(t.estado, { estado: t.estados[tr.estado] })}
        </p>
        <AreaTexto
          id={id}
          lang={tr.idioma}
          maxLength={RESENA_LIMITS.traduccion}
          placeholder={t.guiaTraduccion}
          value={texto}
          error={codigo ? mensaje(codigo) : null}
          onChange={(e) => setTexto(e.target.value)}
        />
        <MensajeCampo id={id} mensaje={codigo ? mensaje(codigo) : null} />
      </div>
      <ResumenErrores campos={resumen} aviso={alerta} textos={panel.comun.resumen} />
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
        <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => accion("guardar")}>
          {ocupado === "guardar" ? panel.comun.guardando : t.guardarTraduccion}
        </button>
        <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => accion("retraducir")}>
          {ocupado === "retraducir" ? t.traduciendo : t.retraducir}
        </button>
      </div>
    </div>
  );
}

function FilaResena({
  filtrado,
  r,
  indice,
  orden,
  anioActual,
  visiblesLlenos,
}: {
  r: ResenaPanel;
  filtrado: boolean;
  indice: number;
  orden: readonly number[];
  anioActual: number;
  visiblesLlenos: boolean;
}) {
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
    const f = fallo(res);
    const visible = f.campos["visible"];
    setAlerta(visible ? mensaje(visible) : (f.alerta ?? textoFallo("rechazo")));
  }

  const mover = (delta: -1 | 1) => {
    const ids = [...orden];
    const j = indice + delta;
    [ids[indice], ids[j]] = [ids[j]!, ids[indice]!];
    return hacer(delta < 0 ? "subir" : "bajar", "/panel/resenas/orden", { body: { ids } });
  };

  return (
    <li data-resena-id={r.id} data-visible={r.visible ? "1" : "0"} aria-busy={ocupado !== null} style={{ display: "flex", flexDirection: "column", gap: 18, padding: "22px 0", borderTop: RULE }}>
      {modo === "editar" ? (
        <FormResena
          prefijo={`r${r.id}`}
          inicial={valoresDe(r)}
          path={`/panel/resenas/${r.id}`}
          titulo={t.editarTitulo}
          anioActual={anioActual}
          visibleBloqueado={visiblesLlenos && !r.visible}
          onGuardada={() => {
            setModo("ver");
            router.refresh();
          }}
          onCancelar={() => setModo("ver")}
        />
      ) : (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 14 }}>
            <p>
              <span className="disp" style={{ fontSize: 20 }}>
                {r.nombre}
              </span>
            </p>
            <p className="mono" style={{ color: "#5D4A50" }}>
              <span data-resena-fecha="">{fechaLegible(r.fecha)}</span>
              {" · "}
              <span>{t.idiomas[r.idioma_original]}</span>
              {" · "}
              {r.plataforma && <>{t.plataformas[r.plataforma]}{" · "}</>}
              <span data-resena-estado="">{!r.plataforma ? t.origenPendiente : r.visible ? t.estadoVisible : t.estadoOculta}</span>
            </p>
          </div>
          <p className="small" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }} data-resena-texto="">
            {r.texto}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
            {modo === "borrar" ? (
              <>
                <span className="mono" style={{ color: "#5D4A50" }}>
                  {t.borrarAviso}
                </span>
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => hacer("borrar", `/panel/resenas/${r.id}`, { method: "DELETE" })}>
                  {ocupado === "borrar" ? panel.comun.guardando : t.confirmarBorrado}
                </button>
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => setModo("ver")}>
                  {panel.comun.cancelar}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={ocupado !== null} onClick={() => setModo("editar")}>
                  {t.editar}
                </button>
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={filtrado || ocupado !== null || indice === 0} onClick={() => mover(-1)}>
                  {t.subir}
                </button>
                <button type="button" className="lnk" style={LINK_BUTTON} disabled={filtrado || ocupado !== null || indice === orden.length - 1} onClick={() => mover(1)}>
                  {t.bajar}
                </button>
                <button
                  type="button"
                  className="lnk"
                  style={LINK_BUTTON}
                  disabled={ocupado !== null || !r.plataforma}
                  onClick={() => hacer("visible", `/panel/resenas/${r.id}`, { body: { ...cuerpoDe(valoresDe(r)), visible: !r.visible } })}
                >
                  {r.visible ? t.ocultar : t.mostrar}
                </button>
                <button
                  type="button"
                  className="lnk"
                  style={LINK_BUTTON}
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
          {r.traducciones.length > 0 && (
            <details data-traducciones="">
              <summary className="mono" style={{ cursor: "pointer" }}>
                {t.traducciones}
              </summary>
              <div style={{ display: "flex", flexDirection: "column", gap: 18, paddingTop: 14 }}>
                {r.traducciones.map((tr) => (
                  <Traduccion key={`${tr.idioma}:${tr.estado}:${tr.texto ?? ""}`} resenaId={r.id} tr={tr} />
                ))}
              </div>
            </details>
          )}
        </>
      )}
    </li>
  );
}

/**
 * /panel/resenas manager (R10, design D-7, D-9, D-13): the visible counter and the 10-visible limit,
 * the create form, and per review Editar / Subir / Bajar / Ocultar / Mostrar / two-step Borrar and the
 * per-language translation editor. Every action goes through `enviarPanel`; nothing changes on screen
 * before a 2xx, then the page data is re-read. Reviews are typed by the owner, never generated (P-02).
 */
export function ResenasManager({ resenas, visibles, anioActual }: { resenas: readonly ResenaPanel[]; visibles: number; anioActual: number }) {
  const router = useRouter();
  const llenos = visibles >= MAX_VISIBLES;
  const orden = resenas.map((r) => r.id);
  const [filtro, filtrar] = useState("");
  const filtradas = resenas.filter((r) => !filtro || (r.plataforma ?? "pendiente") === filtro);
  const nueva: Valores = { plataforma: "", url: "", nombre: "", mes: "", anio: "", texto: "", idioma_original: "es", visible: !llenos };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 48 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <p className="disp h3" data-contador-visibles={visibles}>
          {fmt(t.contador, { n: visibles, max: MAX_VISIBLES })}
        </p>
        <p className="mono" style={{ color: "#5D4A50", maxWidth: "60em" }}>
          {t.limite}
        </p>
      </div>
      <section aria-label={t.nueva} data-nueva-resena="" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <h2 className="disp h3">{t.nueva}</h2>
        <FormResena
          key={llenos ? "llenos" : "libres"}
          prefijo="nueva"
          inicial={nueva}
          path="/panel/resenas/crear"
          titulo={t.nueva}
          anioActual={anioActual}
          visibleBloqueado={llenos}
          onGuardada={() => router.refresh()}
        />
      </section>
      {resenas.length > 0 && (
        <div className="fld">
          <label htmlFor="filtro-plataforma">{t.filtro}</label>
          <select id="filtro-plataforma" value={filtro} onChange={(e) => filtrar(e.target.value)}>
            <option value="">{t.todas}</option>
            {PLATAFORMAS.map((p) => <option key={p} value={p}>{t.plataformas[p]}</option>)}
            <option value="pendiente">{t.pendientes}</option>
          </select>
        </div>
      )}
      {filtradas.length === 0 ? (
        <p className="mono" style={{ color: "#5D4A50" }}>
          {resenas.length ? t.sinResultados : t.vacio}
        </p>
      ) : (
        <ol data-resenas="" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {filtradas.map((r) => (
            <FilaResena key={r.id} r={r} indice={orden.indexOf(r.id)} orden={orden} filtrado={!!filtro} anioActual={anioActual} visiblesLlenos={llenos} />
          ))}
        </ol>
      )}
    </div>
  );
}
