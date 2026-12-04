"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from "react";
import { fmt } from "@/i18n/config";
import {
  ajustarVentana,
  elegir,
  etiquetaDia,
  fechaLarga,
  habilitada,
  isCalendarDate,
  mesMas,
  moverFoco,
  nochesEntre,
  semanasDelMes,
  soloSalida,
  todayInMazatlan,
  type EstadoRango,
} from "@/lib/fechas";
import { MensajeCampo, propsCampo } from "./ErroresFormulario";

// The site's own date picker (change ajustes-formularios-fechas, design D-1, D-2, D-4, RD-F2).
// Each date field is a text input (APG "date picker combobox"): same id / name / label as the native
// control it replaces, value exactly `YYYY-MM-DD` or empty, typing an ISO date accepted, the
// placeholder is the guide text. ONE inline calendar region follows the fields as the next grid row
// (`.fgrid .full`): two month grids rendered, src/styles/forms.css hides the second at 760 px or
// less and the component reads the visible count from the layout. APG date grid keyboard model,
// roving tabindex, occupied nights struck and not selectable (`ocupacion`). Every text arrives as a
// prop (ESLint react/jsx-no-literals); month and weekday names come from Intl in `locale`.

/** The picker's texts: public `form.fechas` (page language) or panel `comun.fechas`. */
export type TextosFechas = {
  guiaLlegada: string;
  guiaSalida: string;
  guiaFecha: string;
  dialogoRango: string;
  dialogoFecha: string;
  mesAnterior: string;
  mesSiguiente: string;
  borrar: string;
  listo: string;
  eligeLlegada: string;
  eligeSalida: string;
  noches: string;
  noche: string;
  ocupada: string;
  soloSalida: string;
  hoy: string;
  leyendaOcupadas: string;
  sinDisponibilidad: string;
  formato: string;
};

/**
 * One date field. Controlled when `valor` is given (the parent keeps the value and hears every change
 * through `alCambiar`), else uncontrolled from `valorInicial` (InquiryForm: the proposal prefill).
 * `guia` overrides the default placeholder (panel `vigente_hasta`: `comun.fechas.guiaVigencia`).
 */
export type CampoFecha = {
  id: string;
  name?: string;
  label: string;
  error?: string | null;
  valor?: string;
  valorInicial?: string;
  guia?: string;
  /** Mandatory field: sets `required` (and `aria-required`) like the native control it replaces (D-1). */
  requerido?: boolean;
};

/**
 * Occupied nights (design D-5). `ocupada(fecha)` answers per night; `asegurar(desde, hasta)` is called
 * with the half-open range [first day of the first visible month, first day after the last visible
 * month) whenever the calendar opens or its months change, so the owner can load lazily; `estado`
 * "error" shows `sinDisponibilidad` (nothing is struck then), "cargando" marks the region busy.
 */
export type Ocupacion = {
  ocupada(fecha: string): boolean;
  asegurar?(desde: string, hasta: string): void;
  estado?: "cargando" | "listo" | "error";
};

type Abridor = "llegada" | "salida" | "fecha";

const NINGUNA = () => false;
const mesDe = (fecha: string) => fecha.slice(0, 7);
const iso = (v: string) => (isCalendarDate(v) ? v : "");

/** The value of a field, controlled or not. */
function useValor(campo: CampoFecha): [string, (v: string) => void] {
  const [interno, setInterno] = useState(campo.valorInicial ?? "");
  const controlado = campo.valor !== undefined;
  return [controlado ? (campo.valor ?? "") : interno, (v) => (controlado ? undefined : setInterno(v))];
}

function primeraMayuscula(s: string, locale: string): string {
  return s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
}

function tituloMes(mes: string, locale: string): string {
  const texto = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${mes}-01T00:00:00Z`));
  return primeraMayuscula(texto, locale);
}

/** Monday … Sunday, short and long, in `locale` (2024-01-01 is a Monday). */
function diasSemana(locale: string): { corto: string; largo: string }[] {
  const corto = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const largo = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(2024, 0, 1 + i));
    return { corto: corto.format(d), largo: largo.format(d) };
  });
}

/** How one day renders and behaves. */
type Dia = { habil: boolean; ocupada: boolean; soloSalida: boolean; extremo: boolean; enRango: boolean };

/** Open / window / focus state shared by both pickers, and its document-level closing rules. */
function useCalendario(piezas: RefObject<HTMLElement | null>[], region: RefObject<HTMLDivElement | null>) {
  const [abierto, setAbierto] = useState<Abridor | null>(null);
  const [primerMes, setPrimerMes] = useState("");
  const [foco, setFoco] = useState("");
  const [hoy, setHoy] = useState("");
  const segundo = useRef<HTMLDivElement | null>(null);
  /**
   * The day the next render must focus, or null. It names the day (not just "focus after the next
   * render") because a passive effect of an earlier commit may still be pending when a key is pressed:
   * React flushes it before rendering the new focus day, and a boolean would be consumed there by the
   * old day and lost for the new one (RCA .architect-team/rca/master-fix-r1-foco-pendiente-20261203.json).
   */
  const pedirFoco = useRef<string | null>(null);

  /** Visible months, read from the layout (forms.css hides the second at 760 px or less, or when the region is too narrow for 40 px days). */
  const visibles = () => (segundo.current && segundo.current.getClientRects().length > 0 ? 2 : 1);

  const abrir = (quien: Abridor, base: string, enfocar: boolean) => {
    const hoyMzt = todayInMazatlan(new Date());
    const dia = base || hoyMzt;
    setHoy(hoyMzt);
    setAbierto(quien);
    setFoco(dia);
    setPrimerMes(mesDe(dia));
    pedirFoco.current = enfocar ? dia : null;
  };
  const cerrar = () => setAbierto(null);

  /** Keyboard focus move inside the grid: the window follows so the day stays visible. */
  const moverA = (fecha: string) => {
    setFoco(fecha);
    setPrimerMes((p) => ajustarVentana(p, fecha, visibles()));
    pedirFoco.current = fecha;
  };

  /** Previous / next month buttons: the window and the focus day move by one month. */
  const cambiarMes = (delta: 1 | -1) => {
    const n = visibles();
    const nuevoPrimer = mesMas(primerMes, delta);
    let dia = moverFoco(foco, delta === 1 ? "PageDown" : "PageUp") ?? `${nuevoPrimer}-01`;
    if (mesDe(dia) < nuevoPrimer || mesDe(dia) > mesMas(nuevoPrimer, n - 1)) dia = `${nuevoPrimer}-01`;
    setPrimerMes(nuevoPrimer);
    setFoco(dia);
  };

  // Moves the keyboard focus to the roving day after the render that carries the requested day.
  useEffect(() => {
    if (pedirFoco.current === null || pedirFoco.current !== foco || abierto === null) return;
    pedirFoco.current = null;
    region.current?.querySelector<HTMLButtonElement>(`[data-fecha="${foco}"]`)?.focus();
  });

  // Focus or a pointer press outside the fields and the region closes it (design D-2).
  useEffect(() => {
    if (abierto === null) return;
    const dentro = (t: EventTarget | null) => t instanceof Node && [...piezas, region].some((r) => r.current?.contains(t));
    const fuera = (e: Event) => {
      if (!dentro(e.target)) setAbierto(null);
    };
    document.addEventListener("focusin", fuera);
    document.addEventListener("pointerdown", fuera);
    return () => {
      document.removeEventListener("focusin", fuera);
      document.removeEventListener("pointerdown", fuera);
    };
  }, [abierto, piezas, region]);

  return { abierto, primerMes, foco, hoy, segundo, visibles, abrir, cerrar, moverA, cambiarMes };
}

/** Calls `ocupacion.asegurar` for the visible months whenever the calendar opens or moves. */
function useAsegurar(ocupacion: Ocupacion | undefined, abierto: boolean, primerMes: string, visibles: () => number) {
  const actual = useRef(ocupacion);
  const medir = useRef(visibles);
  useEffect(() => {
    actual.current = ocupacion;
    medir.current = visibles;
  });
  useEffect(() => {
    if (!abierto || primerMes === "") return;
    actual.current?.asegurar?.(`${primerMes}-01`, `${mesMas(primerMes, medir.current())}-01`);
  }, [abierto, primerMes]);
}

type PropsRegion = {
  id: string;
  etiqueta: string;
  locale: string;
  textos: TextosFechas;
  abierto: boolean;
  primerMes: string;
  foco: string;
  hoy: string;
  segundo: RefObject<HTMLDivElement | null>;
  region: RefObject<HTMLDivElement | null>;
  dia: (fecha: string) => Dia;
  /** A range marks several days selected (both ends and the nights between): `aria-multiselectable`. */
  multiple: boolean;
  estado: ReactNode;
  notas: (string | null)[];
  ocupado: boolean;
  alElegir: (fecha: string) => void;
  alMoverA: (fecha: string) => void;
  alMes: (delta: 1 | -1) => void;
  alBorrar: () => void;
  alListo: () => void;
  alEscape: () => void;
};

/** The inline calendar region (`[data-calendario]`, design D-2 / D-4 / D-9). */
function Region({ region, segundo, ...p }: PropsRegion) {
  const semana = p.abierto ? diasSemana(p.locale) : [];
  const meses = p.abierto ? [p.primerMes, mesMas(p.primerMes, 1)] : [];
  const alTecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    p.alEscape();
  };
  const alTeclaDia = (e: KeyboardEvent<HTMLButtonElement>, fecha: string) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const destino = moverFoco(fecha, e.key, { shift: e.shiftKey });
    if (destino === null) return;
    e.preventDefault();
    p.alMoverA(destino);
  };
  const alClicDia = (e: MouseEvent<HTMLButtonElement>, fecha: string, habil: boolean) => {
    e.preventDefault();
    if (habil) p.alElegir(fecha);
  };
  return (
    <div
      id={p.id}
      ref={region}
      className="fld full cal"
      data-calendario=""
      role="dialog"
      aria-modal="false"
      aria-label={p.etiqueta}
      aria-busy={p.ocupado || undefined}
      hidden={!p.abierto}
      onKeyDown={alTecla}
    >
      {p.abierto && (
        <>
          <div className="cal-nav">
            <button type="button" className="lnk" onClick={() => p.alMes(-1)}>
              {p.textos.mesAnterior}
            </button>
            <button type="button" className="lnk" onClick={() => p.alMes(1)}>
              {p.textos.mesSiguiente}
            </button>
          </div>
          <div className="cal-meses">
            {meses.map((mes, i) => {
              const tituloId = `${p.id}-${mes}`;
              return (
                <div key={mes} className="cal-mes" ref={i === 1 ? segundo : undefined} data-mes={mes}>
                  <h3 id={tituloId} className="disp cal-titulo">
                    {tituloMes(mes, p.locale)}
                  </h3>
                  <table role="grid" aria-labelledby={tituloId} aria-multiselectable={p.multiple || undefined}>
                    <thead>
                      <tr>
                        {semana.map((d) => (
                          <th key={d.largo} scope="col" abbr={d.largo} className="mono">
                            {d.corto}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {semanasDelMes(mes).map((sem) => (
                        <tr key={sem.find(Boolean) ?? mes}>
                          {sem.map((fecha, j) => {
                            if (fecha === null) return <td key={`v${j}`} role="gridcell" />;
                            const d = p.dia(fecha);
                            const sufijos = [
                              ...(fecha === p.hoy ? [p.textos.hoy] : []),
                              ...(d.soloSalida ? [p.textos.soloSalida] : d.ocupada ? [p.textos.ocupada] : []),
                            ];
                            return (
                              <td
                                key={fecha}
                                role="gridcell"
                                aria-selected={d.extremo || d.enRango ? true : undefined}
                                {...(d.extremo ? { "data-extremo": "" } : {})}
                                {...(d.enRango ? { "data-en-rango": "" } : {})}
                              >
                                <button
                                  type="button"
                                  className="mono cal-dia"
                                  data-fecha={fecha}
                                  {...(d.ocupada ? { "data-ocupada": "" } : {})}
                                  tabIndex={fecha === p.foco ? 0 : -1}
                                  aria-label={etiquetaDia(fecha, p.locale, sufijos)}
                                  aria-disabled={d.habil ? undefined : true}
                                  aria-current={fecha === p.hoy ? "date" : undefined}
                                  onClick={(e) => alClicDia(e, fecha, d.habil)}
                                  onKeyDown={(e) => alTeclaDia(e, fecha)}
                                >
                                  {Number(fecha.slice(8))}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
          <div className="cal-pie">
            <div>
              <p role="status" className="mono">
                {p.estado}
              </p>
              {p.notas
                .filter((n): n is string => Boolean(n))
                .map((n) => (
                  <p key={n} className="mono cal-nota">
                    {n}
                  </p>
                ))}
            </div>
            <div className="cal-acciones">
              <button type="button" className="lnk" onClick={p.alBorrar}>
                {p.textos.borrar}
              </button>
              <button type="button" className="lnk" onClick={p.alListo}>
                {p.textos.listo}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

type PropsCampo = {
  locale: string;
  campo: CampoFecha;
  valor: string;
  guia: string;
  formato: string;
  regionId: string;
  abierto: boolean;
  /** This field opened the region (APG combobox: only the opener reports `aria-expanded="true"`). */
  expandido: boolean;
  pieza: RefObject<HTMLDivElement | null>;
  input: RefObject<HTMLInputElement | null>;
  alEscribir: (v: string) => void;
  alAbrir: (enfocar: boolean) => void;
  alCerrar: () => void;
};

/** One `.fld` cell: label, the combobox text input, the screen-reader format hint and the message. */
function Campo({ pieza, input, ...p }: PropsCampo) {
  const formatoId = `${p.campo.id}-formato`;
  // P1: a valid date reads in long form ("lun, 14 de dic de 2026") over the field, whose value stays
  // `YYYY-MM-DD`; while the person types, the raw text shows until the field loses the focus.
  const [escribiendo, setEscribiendo] = useState(false);
  const largo = !escribiendo && isCalendarDate(p.valor) ? fechaLarga(p.valor, p.locale) : "";
  const alTecla = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      p.alAbrir(true);
    } else if (e.key === "Escape" && p.abierto) {
      e.preventDefault();
      p.alCerrar();
    }
  };
  return (
    <div className="fld" ref={pieza}>
      <label htmlFor={p.campo.id}>{p.campo.label}</label>
      <span className="cf">
        <input
          ref={input}
          id={p.campo.id}
          name={p.campo.name}
          type="text"
          inputMode="none"
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-haspopup="dialog"
          aria-expanded={p.expandido}
          aria-controls={p.regionId}
          data-campo-fecha=""
          required={p.campo.requerido}
          aria-required={p.campo.requerido || undefined}
          placeholder={p.guia}
          value={p.valor}
          {...(largo ? { "data-fecha-larga": "" } : {})}
          onChange={(e) => {
            setEscribiendo(true);
            p.alEscribir(e.currentTarget.value);
          }}
          onBlur={() => setEscribiendo(false)}
          onClick={() => p.alAbrir(false)}
          onKeyDown={alTecla}
          {...propsCampo(p.campo.id, p.campo.error, formatoId)}
        />
        {largo ? (
          <span className="cf-largo" aria-hidden="true">
            {largo}
          </span>
        ) : null}
      </span>
      <span id={formatoId} hidden>
        {largo ? `${largo}. ${p.formato}` : p.formato}
      </span>
      <MensajeCampo id={p.campo.id} mensaje={p.campo.error} />
    </div>
  );
}

const textoNoches = (textos: TextosFechas, n: number) => (n === 1 ? textos.noche : fmt(textos.noches, { n }));

/**
 * The arrival / departure pair (design D-2): two `.fld` cells (`llegada`, `salida`) and the inline
 * calendar region as the next grid row. Range semantics are the nights [llegada, salida): from
 * `llegada` the first pick is the arrival and the second the departure; from `salida` with an arrival
 * set, the departure. In the departure step an earlier (or the same) day restarts with it as the
 * arrival; days after the first occupied night following the arrival are disabled, that night itself
 * is a valid departure (`soloSalida`). After the departure the region closes and `salida` is focused.
 */
export function RangoFechas({
  locale,
  textos,
  llegada,
  salida,
  alCambiar,
  ocupacion,
  desdeHoy = false,
}: {
  locale: string;
  textos: TextosFechas;
  llegada: CampoFecha;
  salida: CampoFecha;
  alCambiar?(r: { llegada: string; salida: string }): void;
  ocupacion?: Ocupacion;
  /** Public forms (appearance proposal P2): days before today (Mazatlán) are dimmed and not selectable. */
  desdeHoy?: boolean;
}) {
  const [vLlegada, setLlegada] = useValor(llegada);
  const [vSalida, setSalida] = useValor(salida);
  const [paso, setPaso] = useState<EstadoRango["paso"]>("llegada");
  const piezaLlegada = useRef<HTMLDivElement | null>(null);
  const piezaSalida = useRef<HTMLDivElement | null>(null);
  const inputLlegada = useRef<HTMLInputElement | null>(null);
  const inputSalida = useRef<HTMLInputElement | null>(null);
  const region = useRef<HTMLDivElement | null>(null);
  const [piezas] = useState(() => [piezaLlegada, piezaSalida]);
  const cal = useCalendario(piezas, region);
  useAsegurar(ocupacion, cal.abierto !== null, cal.primerMes, cal.visibles);

  const regionId = `${llegada.id}-calendario`;
  const conError = ocupacion?.estado === "error";
  const ocupada = ocupacion && !conError ? (f: string) => ocupacion.ocupada(f) : NINGUNA;
  const ll = iso(vLlegada);
  const sa = iso(vSalida);
  const rango = ll !== "" && sa > ll;
  const estado: EstadoRango = { llegada: ll, salida: sa, paso };

  const fijar = (l: string, s: string) => {
    setLlegada(l);
    setSalida(s);
    alCambiar?.({ llegada: l, salida: s });
  };

  const abrir = (quien: "llegada" | "salida", enfocar: boolean) => {
    if (cal.abierto === quien && !enfocar) return;
    const desdeSalida = quien === "salida" && ll !== "";
    setPaso(desdeSalida ? "salida" : "llegada");
    cal.abrir(quien, desdeSalida ? sa || ll : ll, enfocar);
  };

  const cerrarHacia = (input: RefObject<HTMLInputElement | null>) => {
    cal.cerrar();
    input.current?.focus();
  };

  const pasado = (fecha: string) => desdeHoy && cal.hoy !== "" && fecha < cal.hoy;

  const alElegir = (fecha: string) => {
    if (pasado(fecha)) return;
    const nuevo = elegir(estado, fecha, ocupada);
    if (nuevo === estado) return;
    fijar(nuevo.llegada, nuevo.salida);
    setPaso(nuevo.paso);
    if (nuevo.paso === "hecho") cerrarHacia(inputSalida);
    else cal.moverA(fecha);
  };

  const dia = (fecha: string): Dia => ({
    habil: !pasado(fecha) && habilitada(fecha, estado, ocupada),
    ocupada: ocupada(fecha),
    soloSalida: soloSalida(fecha, estado, ocupada),
    extremo: fecha === ll || (rango && fecha === sa),
    enRango: rango && fecha > ll && fecha < sa,
  });

  const pasoTexto = paso === "salida" ? textos.eligeSalida : textos.eligeLlegada;
  const estadoTexto = rango ? `${pasoTexto} · ${textoNoches(textos, nochesEntre(ll, sa))}` : pasoTexto;
  const abridor = cal.abierto === "salida" ? inputSalida : inputLlegada;
  const comun = { locale, regionId, abierto: cal.abierto !== null, formato: textos.formato, alCerrar: cal.cerrar };

  return (
    <>
      <Campo
        {...comun}
        campo={llegada}
        valor={vLlegada}
        guia={llegada.guia ?? textos.guiaLlegada}
        expandido={cal.abierto === "llegada"}
        pieza={piezaLlegada}
        input={inputLlegada}
        alEscribir={(v) => fijar(v, vSalida)}
        alAbrir={(enfocar) => abrir("llegada", enfocar)}
      />
      <Campo
        {...comun}
        campo={salida}
        valor={vSalida}
        guia={salida.guia ?? textos.guiaSalida}
        expandido={cal.abierto === "salida"}
        pieza={piezaSalida}
        input={inputSalida}
        alEscribir={(v) => fijar(vLlegada, v)}
        alAbrir={(enfocar) => abrir("salida", enfocar)}
      />
      <Region
        id={regionId}
        etiqueta={textos.dialogoRango}
        locale={locale}
        textos={textos}
        abierto={cal.abierto !== null}
        primerMes={cal.primerMes}
        foco={cal.foco}
        hoy={cal.hoy}
        segundo={cal.segundo}
        region={region}
        dia={dia}
        multiple
        estado={estadoTexto}
        notas={[ocupacion ? textos.leyendaOcupadas : null, conError ? textos.sinDisponibilidad : null]}
        ocupado={ocupacion?.estado === "cargando"}
        alElegir={alElegir}
        alMoverA={cal.moverA}
        alMes={cal.cambiarMes}
        alBorrar={() => {
          fijar("", "");
          setPaso("llegada");
        }}
        alListo={() => cerrarHacia(abridor)}
        alEscape={() => cerrarHacia(abridor)}
      />
    </>
  );
}

/**
 * A single date (design D-2; PropuestaForm `vigente_hasta`): the same field, region, look, month count
 * and keyboard model as `RangoFechas`; one pick sets the value, closes the region and returns the
 * focus to the field. No night is struck (a validity date is not a stay).
 */
export function FechaUnica({
  locale,
  textos,
  campo,
  alCambiar,
}: {
  locale: string;
  textos: TextosFechas;
  campo: CampoFecha;
  alCambiar?(fecha: string): void;
}) {
  const [valor, setValor] = useValor(campo);
  const pieza = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const region = useRef<HTMLDivElement | null>(null);
  const [piezas] = useState(() => [pieza]);
  const cal = useCalendario(piezas, region);

  const regionId = `${campo.id}-calendario`;
  const elegida = iso(valor);
  const fijar = (v: string) => {
    setValor(v);
    alCambiar?.(v);
  };
  const cerrar = () => {
    cal.cerrar();
    input.current?.focus();
  };
  const guia = campo.guia ?? textos.guiaFecha;

  return (
    <>
      <Campo
        locale={locale}
        campo={campo}
        valor={valor}
        guia={guia}
        formato={textos.formato}
        regionId={regionId}
        abierto={cal.abierto !== null}
        expandido={cal.abierto !== null}
        pieza={pieza}
        input={input}
        alEscribir={fijar}
        alAbrir={(enfocar) => {
          if (cal.abierto !== null && !enfocar) return;
          cal.abrir("fecha", elegida, enfocar);
        }}
        alCerrar={cal.cerrar}
      />
      <Region
        id={regionId}
        etiqueta={textos.dialogoFecha}
        locale={locale}
        textos={textos}
        abierto={cal.abierto !== null}
        primerMes={cal.primerMes}
        foco={cal.foco}
        hoy={cal.hoy}
        segundo={cal.segundo}
        region={region}
        dia={(fecha) => ({ habil: true, ocupada: false, soloSalida: false, extremo: fecha === elegida, enRango: false })}
        multiple={false}
        estado={guia}
        notas={[]}
        ocupado={false}
        alElegir={(fecha) => {
          fijar(fecha);
          cerrar();
        }}
        alMoverA={cal.moverA}
        alMes={cal.cambiarMes}
        alBorrar={() => fijar("")}
        alListo={cerrar}
        alEscape={cerrar}
      />
    </>
  );
}

