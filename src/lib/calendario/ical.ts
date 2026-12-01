import type { EventoAirbnb, Rango, TipoAirbnb } from "@/lib/validation/bloqueo";
import { isCalendarDate } from "@/lib/validation/solicitud";

// iCalendar in-repo (design D-3, AD-6; no dependency): the sync's parser and the export's RFC 5545
// writer. Every date leaves this module as ONE America/Mazatlan calendar date (`YYYY-MM-DD`, the
// project's BCS zone, design D-2), reduced exactly once here, at import. `SUMMARY` is read only to
// classify an event (design D-17 item 1) and never stored, logged or returned; `DESCRIPTION` (which
// carries reservation details in Airbnb's export) is never read.

const ZONA = "America/Mazatlan";
/** More events than this make the whole calendar invalid (design D-3, D-4 statement budget). */
export const MAX_EVENTOS = 2000;

export type ParseIcal = { ok: true; eventos: EventoAirbnb[] } | { ok: false };

class Invalido extends Error {}
const invalido = (): never => {
  throw new Invalido();
};

type Linea = { nombre: string; params: Map<string, string>; valor: string };

/**
 * One unfolded content line split per the RFC 5545 §3.1 grammar with a quote-aware scanner: the name
 * ends at the first `;` or `:`, parameters are separated by `;` outside double quotes, a quoted
 * parameter value may hold `:`, `;` and `,` (quotes stripped), and the value starts at the first `:`
 * outside quotes. Names are upper-cased (case-insensitive). An unterminated quote or a line without
 * a value is invalid.
 */
function escanear(linea: string): Linea {
  let i = 0;
  while (i < linea.length && linea[i] !== ";" && linea[i] !== ":") i++;
  const nombre = linea.slice(0, i).toUpperCase();
  if (nombre === "") invalido();
  const params = new Map<string, string>();
  while (i < linea.length && linea[i] === ";") {
    i++;
    const ini = i;
    while (i < linea.length && linea[i] !== "=" && linea[i] !== ";" && linea[i] !== ":") i++;
    const pNombre = linea.slice(ini, i).toUpperCase();
    let pValor = "";
    if (linea[i] === "=") {
      i++;
      const partes: string[] = [];
      // param-value *("," param-value), each a quoted-string or paramtext
      for (;;) {
        if (linea[i] === '"') {
          const fin = linea.indexOf('"', i + 1);
          if (fin === -1) invalido();
          partes.push(linea.slice(i + 1, fin));
          i = fin + 1;
        } else {
          const ini2 = i;
          while (i < linea.length && linea[i] !== ";" && linea[i] !== ":" && linea[i] !== ",") i++;
          partes.push(linea.slice(ini2, i));
        }
        if (linea[i] === ",") {
          i++;
          continue;
        }
        break;
      }
      pValor = partes.join(",");
    }
    params.set(pNombre, pValor);
  }
  if (linea[i] !== ":") invalido();
  return { nombre, params, valor: linea.slice(i + 1) };
}

/** RFC 5545 §3.3.11 TEXT unescaping. */
const desescapar = (s: string) => s.replace(/\\([\\;,nN])/g, (_m, c: string) => (c === "n" || c === "N" ? "\n" : c));

/** RFC 5545 §3.3.11 TEXT escaping: `\` → `\\`, `;` → `\;`, `,` → `\,`, newline → `\n`. */
export const escaparTexto = (s: string): string =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");

// ---- dates -------------------------------------------------------------------------------------

type Partes = { y: number; mo: number; d: number; h: number; mi: number; s: number };
/** A DTSTART/DTEND value before its reduction to a local date. `ms` is the UTC instant for `utc`,
 *  and the wall time read as if it were UTC (`msUtc` of the parts) for `fecha`/`flotante`/`zona`. */
type Valor = { tipo: "fecha" | "flotante" | "utc"; ms: number } | { tipo: "zona"; ms: number; zona: string };

/** ECMAScript's time-value limit (±8.64e15 ms); anything beyond it is an invalid calendar, never a throw. */
const MAX_MS = 8.64e15;
const enRango = (ms: number): number => (Number.isFinite(ms) && Math.abs(ms) <= MAX_MS ? ms : invalido());

/**
 * UTC ms of the given parts. `setUTCFullYear` keeps years 0000-0099 as written (`Date.UTC` would map
 * them to 1900-1999); day/second overflow rolls over like `Date.UTC`. Out-of-range → invalid.
 */
function msUtc(y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number {
  const t = new Date(0);
  t.setUTCFullYear(y, mo - 1, d);
  t.setUTCHours(h, mi, s, 0);
  return enRango(t.getTime());
}

/** The `YYYY-MM-DD` of an instant; a year outside 0000-9999 is not a calendar date here → invalid. */
function isoDeMs(ms: number): string {
  const iso = new Date(enRango(ms)).toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : invalido();
}

function partesDe(valor: string): { partes: Partes; hora: boolean; utc: boolean } {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(valor);
  if (!m) return invalido();
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (!isCalendarDate(`${m[1]}-${m[2]}-${m[3]}`)) invalido();
  const hora = m[4] !== undefined;
  const [h, mi, s] = hora ? [Number(m[4]), Number(m[5]), Number(m[6])] : [0, 0, 0];
  if (h > 23 || mi > 59 || s > 60) invalido();
  return { partes: { y, mo, d, h, mi, s }, hora, utc: m[7] === "Z" };
}

const formateadores = new Map<string, Intl.DateTimeFormat>();
function formateador(zona: string): Intl.DateTimeFormat {
  let f = formateadores.get(zona);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat("en-US", {
        timeZone: zona,
        hourCycle: "h23",
        // `era` is requested so a BC instant is recognisable: with `year` alone Intl prints the BC year
        // (1 BC as "1") and paredEn would read it as a wrong AD date.
        era: "short",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return invalido(); // RangeError: a TZID Intl does not know
    }
    formateadores.set(zona, f);
  }
  return f;
}

/** Wall time of the instant `ms` in `zona`, read as if it were UTC. */
function paredEn(zona: string, ms: number): number {
  const partes = formateador(zona).formatToParts(new Date(enRango(ms)));
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  // Only AD wall times are calendar dates here (en-US short era: "AD" / "BC"); a BC one is invalid.
  if (p["era"] !== "AD") return invalido();
  return msUtc(Number(p["year"]), Number(p["month"]), Number(p["day"]), Number(p["hour"]) % 24, Number(p["minute"]), Number(p["second"]));
}

/** The instant of the wall time `pared` in `zona` (two-pass offset lookup). */
function instanteDe(zona: string, pared: number): number {
  const primero = pared - (paredEn(zona, pared) - pared);
  return pared - (paredEn(zona, primero) - primero);
}

/** The ONE reduction to an America/Mazatlan calendar date (design D-3). */
function fechaLocal(v: Valor): string {
  switch (v.tipo) {
    case "fecha":
    case "flotante":
      return isoDeMs(v.ms);
    case "utc":
      return isoDeMs(paredEn(ZONA, v.ms));
    case "zona":
      return isoDeMs(paredEn(ZONA, instanteDe(v.zona, v.ms)));
  }
}

function leerValor(l: Linea): Valor {
  const { partes: p, hora, utc } = partesDe(l.valor.trim());
  const ms = msUtc(p.y, p.mo, p.d, p.h, p.mi, p.s);
  if (!hora || l.params.get("VALUE")?.toUpperCase() === "DATE") {
    if (hora) invalido(); // VALUE=DATE with a time
    return { tipo: "fecha", ms };
  }
  if (utc) return { tipo: "utc", ms };
  const zona = l.params.get("TZID");
  if (zona !== undefined) {
    formateador(zona); // validates the zone
    return { tipo: "zona", ms, zona };
  }
  return { tipo: "flotante", ms };
}

/** RFC 5545 §3.3.6 dur-value in seconds; a negative or unparsable duration is invalid. */
function duracionSegundos(raw: string): number {
  const m = /^([+-])?P(?:(\d+)W|(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?)$/.exec(raw.trim());
  if (!m || m[1] === "-") return invalido();
  const [semanas, dias, horas, minutos, segundos] = [m[2], m[3], m[4], m[5], m[6]];
  const tieneT = /T/.test(raw);
  if (semanas === undefined && dias === undefined && !tieneT) invalido(); // bare "P"
  if (tieneT && horas === undefined && minutos === undefined && segundos === undefined) invalido(); // "PT" / "P1DT"
  const n = (x: string | undefined) => Number(x ?? 0);
  const total = n(semanas) * 604_800 + n(dias) * 86_400 + n(horas) * 3_600 + n(minutos) * 60 + n(segundos);
  return Number.isFinite(total) ? total : invalido();
}

/** Start plus a duration; an end beyond the time-value range is an invalid calendar (never a throw). */
const sumarSegundos = (v: Valor, s: number): Valor => ({ ...v, ms: enRango(v.ms + s * 1000) });

// ---- parser ------------------------------------------------------------------------------------

/** Unfolded content lines (BOM stripped, CRLF / LF / CR normalised, empty lines dropped). */
function lineas(text: string): string[] {
  const sinBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const fisicas = sinBom.replace(/\r\n|\r/g, "\n").split("\n");
  const out: string[] = [];
  for (const f of fisicas) {
    if ((f.startsWith(" ") || f.startsWith("\t")) && out.length > 0) out[out.length - 1] += f.slice(1);
    else out.push(f);
  }
  return out.filter((l) => l !== "");
}

type Evento = { lineas: Linea[] };

function evento(e: Evento): EventoAirbnb | null {
  const prop = (n: string) => e.lineas.find((l) => l.nombre === n);
  const status = prop("STATUS");
  const dtstart = prop("DTSTART");
  if (!dtstart) return invalido();
  const inicio = leerValor(dtstart);
  if (status && status.valor.trim().toUpperCase() === "CANCELLED") return null;
  const llegada = fechaLocal(inicio);
  const dtend = prop("DTEND");
  const duracion = prop("DURATION");
  let salida: string | null = null;
  if (dtend) salida = fechaLocal(leerValor(dtend));
  else if (duracion) salida = fechaLocal(sumarSegundos(inicio, duracionSegundos(duracion.valor)));
  if (salida === null || salida <= llegada) {
    const [y, mo, d] = llegada.split("-").map(Number) as [number, number, number];
    salida = isoDeMs(msUtc(y, mo, d + 1));
  }
  const uid = prop("UID");
  const summary = prop("SUMMARY");
  const tipo: TipoAirbnb = summary && desescapar(summary.valor).trim().toLowerCase().includes("not available") ? "no_disponible" : "reserva";
  return { llegada, salida, uid: uid ? desescapar(uid.valor) : null, tipo };
}

/**
 * Parses an iCalendar text into the stays it describes (design D-3). `{ ok: false }` for anything
 * that is not exactly one `BEGIN:VCALENDAR` … `END:VCALENDAR`, a malformed content line (e.g. an
 * unterminated quote), a VEVENT without a parsable `DTSTART`, an unparsable `DTEND`, a negative or
 * unparsable `DURATION`, an unknown `TZID`, a date or end outside 0000-9999 / the time-value range,
 * or more than 2000 events. Cancelled events are skipped. Every invalid input returns `{ ok: false }`.
 */
export function parseIcal(text: string): ParseIcal {
  try {
    const ls = lineas(text);
    if (ls.length < 2 || ls[0]?.toUpperCase() !== "BEGIN:VCALENDAR" || ls.at(-1)?.toUpperCase() !== "END:VCALENDAR") return { ok: false };
    const pila: string[] = [];
    const eventos: Evento[] = [];
    let actual: Evento | null = null;
    let cerrado = false;
    for (const raw of ls) {
      // Exactly one VCALENDAR: nothing may follow the END:VCALENDAR that closes it.
      if (cerrado) return { ok: false };
      const l = escanear(raw);
      if (l.nombre === "BEGIN") {
        const comp = l.valor.trim().toUpperCase();
        if (pila.length === 0 && comp !== "VCALENDAR") return { ok: false };
        if (pila.length > 0 && comp === "VCALENDAR") return { ok: false };
        pila.push(comp);
        if (comp === "VEVENT" && pila.length === 2) {
          if (eventos.length >= MAX_EVENTOS) return { ok: false };
          actual = { lineas: [] };
          eventos.push(actual);
        }
        continue;
      }
      if (l.nombre === "END") {
        if (pila.pop() !== l.valor.trim().toUpperCase()) return { ok: false };
        if (pila.length === 1) actual = null;
        if (pila.length === 0) cerrado = true;
        continue;
      }
      if (pila.length === 0) return { ok: false };
      // Only the VEVENT's own properties (depth 2), never those of a nested VALARM.
      if (actual && pila.length === 2) actual.lineas.push(l);
    }
    if (pila.length !== 0) return { ok: false };
    const out: EventoAirbnb[] = [];
    for (const e of eventos) {
      const ev = evento(e);
      if (ev) out.push(ev);
    }
    return { ok: true, eventos: out };
  } catch (err) {
    if (err instanceof Invalido) return { ok: false };
    throw err;
  }
}

// ---- writer ------------------------------------------------------------------------------------

const CRLF = "\r\n";
const MAX_OCTETOS = 75;

/**
 * Folds a content line at 75 OCTETS (UTF-8 bytes) with CRLF + one space (RFC 5545 §3.1), never
 * splitting a multi-byte UTF-8 sequence: every physical line, the leading space included, is at most
 * 75 octets.
 */
export function plegarLinea(linea: string): string {
  const enc = new TextEncoder();
  if (enc.encode(linea).length <= MAX_OCTETOS) return linea;
  const fisicas: string[] = [];
  let actual = "";
  let octetos = 0;
  for (const ch of linea) {
    const n = enc.encode(ch).length;
    if (octetos + n > MAX_OCTETOS) {
      fisicas.push(actual);
      actual = " ";
      octetos = 1;
    }
    actual += ch;
    octetos += n;
  }
  fisicas.push(actual);
  return fisicas.join(CRLF);
}

const fechaIcal = (iso: string) => iso.replace(/-/g, "");
const sello = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** A block the export publishes (manual or proposal; the caller never passes Airbnb blocks). */
export type BloqueExportable = Rango & { id: number };

/**
 * The RFC 5545 export (design D-3/D-6): CRLF, calendar properties, ALWAYS one `VTIMEZONE` for
 * America/Mazatlan (so an export with zero blocks is still a valid calendar), and per block a VEVENT
 * with a stable UID, `DTSTAMP`, all-day `DTSTART`/`DTEND` (exclusive end) and `SUMMARY:No disponible`.
 * Only id and range are read: no note, name, group or proposal data can reach the output.
 */
export function escribirIcal(bloques: readonly BloqueExportable[], { dtstamp }: { dtstamp: Date }): string {
  const lineasOut = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Casa Blackaller//Calendario//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    `TZID:${ZONA}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0700",
    "TZOFFSETTO:-0700",
    "TZNAME:MST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  const stamp = sello(dtstamp);
  for (const b of bloques) {
    lineasOut.push(
      "BEGIN:VEVENT",
      `UID:${escaparTexto(`bloqueo-${b.id}@casablackaller`)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${fechaIcal(b.llegada)}`,
      `DTEND;VALUE=DATE:${fechaIcal(b.salida)}`,
      `SUMMARY:${escaparTexto("No disponible")}`,
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  }
  lineasOut.push("END:VCALENDAR");
  return lineasOut.map(plegarLinea).join(CRLF) + CRLF;
}
