"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AreaTexto } from "@/components/forms/AreaTexto";
import { MensajeCampo, propsCampo, ResumenErrores, useEnfocarPrimerError, type CampoError } from "@/components/forms/ErroresFormulario";
import { FechaUnica, RangoFechas } from "@/components/forms/SelectorFechas";
import { fmt, formatoMonto, LOCALES } from "@/i18n/config";
import panel from "@/i18n/panel.json";
import { fechaLarga, isCalendarDate } from "@/lib/fechas";
import { textoChoques, type Choque, type FilaOcupacion } from "@/lib/validation/bloqueo";
import { ANTICIPO_PCT_DEFAULT, MONEDAS, montosAnticipo, nochesEntre, PROPUESTA_LIMITS, toCentavos, type Moneda } from "@/lib/validation/propuesta";
import { LOCALE_PANEL, ocupacionDeFilas } from "./BloqueosManager";
import { CopyButton } from "./PropuestaActions";

const t = panel.propuestas.form;
type ErrorCode = keyof typeof t.errors;

export type PropuestaFormValues = {
  grupo: string;
  idioma: string;
  llegada: string;
  salida: string;
  personas: string;
  vigente_hasta: string;
  incluye: string;
  no_incluye: string;
  itinerario: Array<{ titulo: string; texto: string }>;
  /** Amounts as the owner types them (pesos / dollars, up to 2 decimals). */
  conceptos: Array<{ concepto: string; monto: string; moneda: Moneda }>;
  total: { monto: string; moneda: Moneda };
  /** The deposit percentage as typed (design D-4); the quick buttons write "30", "50", "100". */
  anticipo_pct: string;
  /** The saldo due date (`YYYY-MM-DD`) or "" for none. */
  saldo_fecha: string;
};

const EMPTY_PROPUESTA: PropuestaFormValues = {
  grupo: "",
  idioma: "es",
  llegada: "",
  salida: "",
  personas: "",
  vigente_hasta: "",
  incluye: "",
  no_incluye: "",
  // Item 4 (design D-1): a new proposal starts with zero days; "Agregar día" adds the first.
  itinerario: [],
  conceptos: [{ concepto: "", monto: "", moneda: "MXN" }],
  total: { monto: "", moneda: "MXN" },
  anticipo_pct: String(ANTICIPO_PCT_DEFAULT),
  saldo_fecha: "",
};

/** The quick deposit options (design D-4): text buttons, the free field covers any other value. */
const RAPIDAS = [30, 50, 100] as const;

/** A typed percentage the line may use: an integer 1..100, else null (the server decides on submit). */
function pctValido(raw: string): number | null {
  // An empty field is the default (the server stores 50 for ""), so line, buttons and date follow it.
  const s = raw.trim() || String(ANTICIPO_PCT_DEFAULT);
  if (!/^\d{1,3}$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= 100 ? n : null;
}

const pesos = (centavos: number) => (centavos % 100 === 0 ? String(centavos / 100) : (centavos / 100).toFixed(2));

/** What the edit page passes: the stored row's form fields (serializable server data). */
export type StoredPropuesta = {
  grupo: string | null;
  idioma: string;
  fechas: { llegada: string; salida: string } | null;
  personas: number | null;
  vigente_hasta: string | null;
  incluye: string | null;
  no_incluye: string | null;
  itinerario: Array<{ titulo: string; texto: string }> | null;
  conceptos: Array<{ concepto: string; monto: number; moneda: Moneda }> | null;
  total: { monto: number; moneda: Moneda } | null;
  anticipo_pct: number;
  saldo_fecha: string | null;
};

/** Stored row → form values: centavos shown as the owner types them ("10000", "10000.50"). */
function fromStored(p: StoredPropuesta): PropuestaFormValues {
  return {
    grupo: p.grupo ?? "",
    idioma: p.idioma,
    llegada: p.fechas?.llegada ?? "",
    salida: p.fechas?.salida ?? "",
    personas: p.personas === null ? "" : String(p.personas),
    vigente_hasta: p.vigente_hasta ?? "",
    incluye: p.incluye ?? "",
    no_incluye: p.no_incluye ?? "",
    // NULL or [] opens with zero days: no phantom empty day (design D-1).
    itinerario: p.itinerario ?? [],
    conceptos: p.conceptos?.length
      ? p.conceptos.map((c) => ({ concepto: c.concepto, monto: pesos(c.monto), moneda: c.moneda }))
      : EMPTY_PROPUESTA.conceptos,
    total: p.total ? { monto: pesos(p.total.monto), moneda: p.total.moneda } : EMPTY_PROPUESTA.total,
    anticipo_pct: String(p.anticipo_pct),
    saldo_fecha: p.saldo_fecha ?? "",
  };
}

/** Prefilled total: the sum when every concepto has a valid amount in one moneda; otherwise none. */
function sumOf(conceptos: PropuestaFormValues["conceptos"]): { monto: string; moneda: Moneda } | null {
  const first = conceptos[0];
  if (!first || conceptos.some((c) => c.moneda !== first.moneda)) return null;
  let sum = 0;
  for (const c of conceptos) {
    const cents = toCentavos(c.monto);
    if (cents === null) return null;
    sum += cents;
  }
  return { monto: pesos(sum), moneda: first.moneda };
}

/** Server field key → the form field that shows it: the total's amount lives on the "total" input. */
const FIELD_OF: Record<string, string> = { "total.monto": "total" };
const TOP_FIELDS = ["grupo", "idioma", "llegada", "salida", "personas", "vigente_hasta", "incluye", "no_incluye", "total", "total.moneda", "anticipo_pct", "saldo_fecha"];

/** Whether the form renders a field for the key (rows exist for the current itinerario / conceptos). */
function hasField(key: string, v: PropuestaFormValues): boolean {
  if (TOP_FIELDS.includes(key)) return true;
  const row = /^(itinerario|conceptos)\.(\d+)\.(titulo|texto|concepto|monto|moneda)$/.exec(key);
  return !!row && Number(row[2]) < v[row[1] as "itinerario" | "conceptos"].length;
}

const RULE = "1px solid rgba(42,40,41,.18)";

/** The control id of a server field key (`itinerario.0.texto` → `p-itinerario-0-texto`). */
const idDe = (key: string) => `p-${key.replace(/\./g, "-")}`;

/** The label of a field key, as its control shows it (the summary links' text, design D-7). */
function etiquetaDe(key: string): string {
  const fila = /^(itinerario|conceptos)\.(\d+)\.(titulo|texto|concepto|monto|moneda)$/.exec(key);
  if (fila) {
    const n = Number(fila[2]) + 1;
    const plantilla = { titulo: t.titulo, texto: t.texto, concepto: t.concepto, monto: t.monto, moneda: t.moneda }[fila[3] as "titulo"];
    return fmt(plantilla, { n });
  }
  const fijas: Record<string, string> = {
    grupo: t.grupo,
    idioma: t.idioma,
    llegada: t.llegada,
    salida: t.salida,
    personas: t.personas,
    vigente_hasta: t.vigente,
    incluye: t.incluye,
    no_incluye: t.noIncluye,
    total: t.total,
    "total.moneda": t.totalMoneda,
    anticipo_pct: t.anticipo.campo,
    saldo_fecha: t.anticipo.saldoFecha,
  };
  return fijas[key] ?? key;
}

/**
 * Proposal form (R07, task 8.3): grupo, idioma, the shared range picker (occupied nights struck, the
 * proposal's own block free when editing; change ajustes-formularios-fechas D-2 / D-5) with read-only
 * noches, personas, vigencia (the shared single-date picker), incluye / no incluye, itinerary rows (Agregar / Quitar día), price rows (Agregar / Quitar
 * concepto, MXN/USD per row) and a total prefilled with the sum while the monedas match (editable).
 * Long texts use the shared auto-growing textarea (D-11); a refused save shows the shared summary and
 * focuses the first invalid field (D-7). Saves as JSON to the guarded route handlers (create: POST /panel/propuestas/crear, RD-48; update:
 * POST /panel/propuestas/<id>) and then shows the absolute public URL with Copiar.
 */
export function PropuestaForm({
  id: initialId,
  stored,
  filas,
}: {
  id?: number;
  /** The proposal being edited (amounts in integer centavos, as stored); absent for a new one. */
  stored?: StoredPropuesta;
  /** Every block from 12 months back on (design D-5, RD-F9): the date picker's occupied nights. */
  filas: readonly FilaOcupacion[];
}) {
  const router = useRouter();
  const initial = stored ? fromStored(stored) : EMPTY_PROPUESTA;
  const [v, setV] = useState<PropuestaFormValues>(initial);
  const [id, setId] = useState<number | undefined>(initialId);
  // Owner-edited totals are kept; otherwise the total follows the sum of the conceptos.
  const [totalTouched, setTotalTouched] = useState(() => {
    const sum = sumOf(initial.conceptos);
    return initial.total.monto !== "" && !(sum && sum.monto === initial.total.monto && sum.moneda === initial.total.moneda);
  });
  /** Field key → server error code. */
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [saved, setSaved] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  /** The refusal text of a 409 `ocupada` (design D-6): shown as the llegada field's message. */
  const [choquesTexto, setChoquesTexto] = useState<string | null>(null);
  /** The last valid percentage: the live line keeps it while the field holds an invalid entry (D-4). */
  const [pctLinea, setPctLinea] = useState(() => pctValido(initial.anticipo_pct) ?? ANTICIPO_PCT_DEFAULT);
  // Focus after "Agregar día" / "Quitar día" (design D-1): set before the state change, applied after
  // the render that adds or removes the day.
  const agregarDia = useRef<HTMLButtonElement | null>(null);
  const focoPendiente = useRef<string | null>(null);
  useEffect(() => {
    const destino = focoPendiente.current;
    if (!destino) return;
    focoPendiente.current = null;
    if (destino === "agregar-dia") agregarDia.current?.focus();
    else document.getElementById(destino)?.focus();
  });

  const sum = useMemo(() => sumOf(v.conceptos), [v.conceptos]);
  const total = totalTouched ? v.total : (sum ?? { monto: "", moneda: v.total.moneda });
  const noches = v.llegada && v.salida && v.salida > v.llegada ? String(nochesEntre(v.llegada, v.salida)) : "";
  const set = <K extends keyof PropuestaFormValues>(key: K, value: PropuestaFormValues[K]) => setV((s) => ({ ...s, [key]: value }));
  const message = (code: string) => t.errors[(code in t.errors ? code : "invalid") as ErrorCode];
  const error = (key: string) => (errors[key] === "ocupada" && choquesTexto ? choquesTexto : errors[key] ? message(errors[key]) : null);
  // An existing proposal does not see its own block's nights as occupied (design D-5).
  const ocupacion = useMemo(() => ocupacionDeFilas(filas, id ? { excluirPropuestaId: id } : {}), [filas, id]);
  const resumen: CampoError[] = Object.entries(errors).map(([key, codigo]) => ({ id: idDe(key), etiqueta: etiquetaDe(key), codigo }));
  useEnfocarPrimerError(resumen, intento);

  // The anticipo live line (design D-4): amounts from the total shown in the form (typed or the sum)
  // with the shared rounding rule and money format; no amount is invented without a total.
  const sinSaldo = pctLinea === 100;
  const totalCentavos = toCentavos(total.monto);
  const ta = t.anticipo;
  let lineaAnticipo: string;
  // A missing or zero total has no amount worth showing: only the percentage.
  if (totalCentavos === null || totalCentavos === 0) {
    lineaAnticipo = fmt(ta.lineaSinTotal, { pct: pctLinea });
  } else {
    const { anticipo, saldo } = montosAnticipo({ monto: totalCentavos, moneda: total.moneda }, pctLinea);
    const montos = { anticipo: formatoMonto(anticipo, "es"), saldo: formatoMonto(saldo, "es") };
    if (sinSaldo) lineaAnticipo = fmt(ta.lineaSinSaldo, montos);
    else if (isCalendarDate(v.saldo_fecha)) lineaAnticipo = fmt(ta.lineaFecha, { ...montos, fecha: fechaLarga(v.saldo_fecha, LOCALE_PANEL) });
    else lineaAnticipo = fmt(ta.linea, montos);
  }
  const fijarPct = (raw: string) => {
    set("anticipo_pct", raw);
    const n = pctValido(raw);
    if (n !== null) setPctLinea(n);
  };

  function field(key: string, label: string, control: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode, full?: boolean) {
    const fid = idDe(key);
    return (
      <div className={full ? "fld full" : "fld"} key={key}>
        <label htmlFor={fid}>{label}</label>
        {control({ id: fid, ...propsCampo(fid, error(key)) })}
        <MensajeCampo id={fid} mensaje={error(key)} />
      </div>
    );
  }

  /** A long-text field: the shared auto-growing textarea with its guide (design D-11). */
  function areaField(key: string, label: string, guia: string, value: string, onChange: (texto: string) => void) {
    const fid = idDe(key);
    return (
      <div className="fld full" key={key}>
        <label htmlFor={fid}>{label}</label>
        <AreaTexto id={fid} placeholder={guia} value={value} error={error(key)} onChange={(e) => onChange(e.target.value)} />
        <MensajeCampo id={fid} mensaje={error(key)} />
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setFormError(false);
    const body = {
      grupo: v.grupo,
      idioma: v.idioma,
      llegada: v.llegada,
      salida: v.salida,
      personas: v.personas,
      vigente_hasta: v.vigente_hasta,
      incluye: v.incluye,
      no_incluye: v.no_incluye,
      itinerario: v.itinerario,
      conceptos: v.conceptos,
      ...(total.monto.trim() ? { total } : {}),
      anticipo_pct: v.anticipo_pct.trim() || String(ANTICIPO_PCT_DEFAULT),
      // At 100 % there is no saldo, so no due date is sent (the field is hidden, design D-4).
      saldo_fecha: sinSaldo ? "" : v.saldo_fecha,
    };
    try {
      const res = await fetch(id ? `/panel/propuestas/${id}` : "/panel/propuestas/crear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as { id?: number; url?: string; fields?: Record<string, string>; choques?: Choque[] } | null;
      // A 409 `ocupada` names the clashing nights, their source and how to free them (design D-6).
      setChoquesTexto(res.status === 409 && Array.isArray(data?.choques) ? textoChoques(data.choques, panel.propuestas.choques, LOCALE_PANEL) : null);
      if (res.ok && data?.id && data.url) {
        setErrors({});
        setId(data.id);
        setSaved(data.url);
        // Re-read the server props of the page (the ConfirmarReserva section's tieneFechas / confirmada),
        // as every enviarPanel control does: adding dates to a dateless proposal enables the confirm.
        router.refresh();
      } else {
        // Inline errors go under their fields; any key without a field (form, itinerario /
        // conceptos too_long, ...) shows the generic error, so a rejected save is never silent.
        const found: Record<string, string> = {};
        let unplaced = false;
        for (const [key, code] of Object.entries(data?.fields ?? {})) {
          const target = FIELD_OF[key] ?? key;
          if (hasField(target, v)) found[target] ??= code;
          else unplaced = true;
        }
        setErrors(found);
        setFormError(unplaced || Object.keys(found).length === 0);
        setSaved(null);
        setIntento((n) => n + 1);
      }
    } catch {
      // Network failure (or an unreadable answer): the warning only, no field marked invalid.
      setErrors({});
      setFormError(true);
      setSaved(null);
    }
    inFlight.current = false;
    setSending(false);
  }

  const rowHead = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18 } as const;
  return (
    <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 48 }}>
      <div className="fgrid">
        {field("grupo", t.grupo, (p) => <input {...p} type="text" value={v.grupo} onChange={(e) => set("grupo", e.target.value)} />)}
        {field("idioma", t.idioma, (p) => (
          <select {...p} value={v.idioma} onChange={(e) => set("idioma", e.target.value)}>
            {LOCALES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        ))}
        <RangoFechas
          locale={LOCALE_PANEL}
          textos={panel.comun.fechas}
          llegada={{ id: "p-llegada", label: t.llegada, error: error("llegada"), valor: v.llegada }}
          salida={{ id: "p-salida", label: t.salida, error: error("salida"), valor: v.salida }}
          alCambiar={(r) => setV((s) => ({ ...s, ...r }))}
          ocupacion={ocupacion}
        />
        {field("noches", t.noches, (p) => <input {...p} type="text" value={noches} readOnly />)}
        {field("personas", t.personas, (p) => (
          <input {...p} type="number" min="1" max={PROPUESTA_LIMITS.personas} value={v.personas} onChange={(e) => set("personas", e.target.value)} />
        ))}
        <FechaUnica
          locale={LOCALE_PANEL}
          textos={panel.comun.fechas}
          campo={{
            id: "p-vigente_hasta",
            label: t.vigente,
            error: error("vigente_hasta"),
            valor: v.vigente_hasta,
            guia: panel.comun.fechas.guiaVigencia,
          }}
          alCambiar={(fecha) => set("vigente_hasta", fecha)}
        />
        {areaField("incluye", t.incluye, t.guiaIncluye, v.incluye, (texto) => set("incluye", texto))}
        {areaField("no_incluye", t.noIncluye, t.guiaNoIncluye, v.no_incluye, (texto) => set("no_incluye", texto))}
      </div>

      <fieldset style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 24 }}>
        <legend className="disp h3" style={{ marginBottom: 18 }}>
          {t.itinerario}
        </legend>
        {v.itinerario.map((dia, k) => (
          <div key={k} style={{ display: "flex", flexDirection: "column", gap: 18, paddingTop: 18, borderTop: RULE }}>
            <div style={rowHead}>
              <p className="mono" style={{ color: "#5D4A50" }}>
                {fmt(t.dia, { n: k + 1 })}
              </p>
              {/* Every day can be removed, the only one too (item 4, design D-1). */}
              <button
                type="button"
                className="lnk"
                style={{ background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" }}
                onClick={() => {
                  focoPendiente.current = "agregar-dia";
                  set("itinerario", v.itinerario.filter((_, j) => j !== k));
                }}
              >
                {fmt(t.quitarDia, { n: k + 1 })}
              </button>
            </div>
            <div className="fgrid">
              {field(`itinerario.${k}.titulo`, fmt(t.titulo, { n: k + 1 }), (p) => (
                <input
                  {...p}
                  type="text"
                  value={dia.titulo}
                  onChange={(e) => set("itinerario", v.itinerario.map((d, j) => (j === k ? { ...d, titulo: e.target.value } : d)))}
                />
              ))}
              {areaField(`itinerario.${k}.texto`, fmt(t.texto, { n: k + 1 }), t.guiaTexto, dia.texto, (texto) =>
                set("itinerario", v.itinerario.map((d, j) => (j === k ? { ...d, texto } : d))),
              )}
            </div>
          </div>
        ))}
        <button
          ref={agregarDia}
          type="button"
          className="btn btn-line"
          style={{ alignSelf: "flex-start" }}
          onClick={() => {
            focoPendiente.current = idDe(`itinerario.${v.itinerario.length}.titulo`);
            set("itinerario", [...v.itinerario, { titulo: "", texto: "" }]);
          }}
        >
          {t.agregarDia}
        </button>
      </fieldset>

      <fieldset style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 24 }}>
        <legend className="disp h3" style={{ marginBottom: 18 }}>
          {t.conceptos}
        </legend>
        {v.conceptos.map((c, k) => (
          <div key={k} style={{ display: "flex", flexDirection: "column", gap: 18, paddingTop: 18, borderTop: RULE }}>
            <div style={rowHead}>
              <span />
              {v.conceptos.length > 1 && (
                <button
                  type="button"
                  className="lnk"
                  style={{ background: "none", borderTop: 0, borderLeft: 0, borderRight: 0, cursor: "pointer" }}
                  onClick={() => set("conceptos", v.conceptos.filter((_, j) => j !== k))}
                >
                  {fmt(t.quitarConcepto, { n: k + 1 })}
                </button>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,2fr) minmax(0,1fr)", gap: "30px 36px" }}>
              {field(`conceptos.${k}.concepto`, fmt(t.concepto, { n: k + 1 }), (p) => (
                <input
                  {...p}
                  type="text"
                  value={c.concepto}
                  onChange={(e) => set("conceptos", v.conceptos.map((x, j) => (j === k ? { ...x, concepto: e.target.value } : x)))}
                />
              ))}
              {field(`conceptos.${k}.monto`, fmt(t.monto, { n: k + 1 }), (p) => (
                <input
                  {...p}
                  type="text"
                  inputMode="decimal"
                  value={c.monto}
                  onChange={(e) => set("conceptos", v.conceptos.map((x, j) => (j === k ? { ...x, monto: e.target.value } : x)))}
                />
              ))}
              {field(`conceptos.${k}.moneda`, fmt(t.moneda, { n: k + 1 }), (p) => (
                <select
                  {...p}
                  value={c.moneda}
                  onChange={(e) =>
                    set("conceptos", v.conceptos.map((x, j) => (j === k ? { ...x, moneda: e.target.value as Moneda } : x)))
                  }
                >
                  {MONEDAS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>
        ))}
        <button
          type="button"
          className="btn btn-line"
          style={{ alignSelf: "flex-start" }}
          onClick={() => set("conceptos", [...v.conceptos, { concepto: "", monto: "", moneda: v.conceptos.at(-1)?.moneda ?? "MXN" }])}
        >
          {t.agregarConcepto}
        </button>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,3fr) minmax(0,1fr)", gap: "30px 36px", paddingTop: 18, borderTop: RULE }}>
          {field("total", t.total, (p) => (
            <input
              {...p}
              type="text"
              inputMode="decimal"
              value={total.monto}
              onChange={(e) => {
                setTotalTouched(true);
                set("total", { ...total, monto: e.target.value });
              }}
            />
          ))}
          {field("total.moneda", t.totalMoneda, (p) => (
            <select
              {...p}
              value={total.moneda}
              onChange={(e) => {
                setTotalTouched(true);
                set("total", { ...total, moneda: e.target.value as Moneda });
              }}
            >
              {MONEDAS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          ))}
        </div>
        <p className="mono" style={{ color: "#5D4A50" }}>
          {t.totalNota}
        </p>
      </fieldset>

      {/* The anticipo control (item 9, design D-4): quick text options, the free percentage and the
          optional saldo due date; the live line follows the total above. */}
      <fieldset data-anticipo="" style={{ border: 0, margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 24 }}>
        <legend className="disp h3" style={{ marginBottom: 18 }}>
          {ta.legend}
        </legend>
        <div className="fgrid">
          <div data-anticipo-fila="">
            <div className="fld">
              <p className="mono" id="p-anticipo-grupo">
                {ta.grupo}
              </p>
              <div role="group" aria-labelledby="p-anticipo-grupo" data-anticipo-rapidas="">
                {RAPIDAS.map((n) => (
                  <button key={n} type="button" aria-pressed={(v.anticipo_pct.trim() || String(ANTICIPO_PCT_DEFAULT)) === String(n)} onClick={() => fijarPct(String(n))}>
                    {fmt(ta.rapida, { pct: n })}
                  </button>
                ))}
              </div>
            </div>
            {field("anticipo_pct", ta.campo, (p) => (
              <input {...p} type="text" inputMode="numeric" value={v.anticipo_pct} onChange={(e) => fijarPct(e.target.value)} />
            ))}
          </div>
          {!sinSaldo && (
            <FechaUnica
              locale={LOCALE_PANEL}
              textos={panel.comun.fechas}
              campo={{ id: "p-saldo_fecha", label: ta.saldoFecha, error: error("saldo_fecha"), valor: v.saldo_fecha, guia: ta.guiaSaldo }}
              alCambiar={(fecha) => set("saldo_fecha", fecha)}
            />
          )}
        </div>
        <p className="mono" data-anticipo-linea="" aria-live="polite">
          {lineaAnticipo}
        </p>
      </fieldset>

      <ResumenErrores campos={resumen} aviso={formError ? t.errors.generic : null} textos={panel.comun.resumen} />
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
        <button className="btn btn-ink" type="submit" disabled={sending}>
          {t.guardar}
        </button>
        {saved && (
          <div data-propuesta-url="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
            <span className="mono" style={{ color: "#5D4A50" }}>
              {t.guardada}
            </span>
            <a className="mono" href={saved} target="_blank" rel="noopener">
              {saved}
            </a>
            <CopyButton url={saved} />
          </div>
        )}
      </div>
    </form>
  );
}
