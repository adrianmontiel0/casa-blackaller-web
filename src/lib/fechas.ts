// Pure calendar-date helpers and the date picker's grid model (design D-3, RD-F1). Dates are plain
// Baja California Sur calendar dates `YYYY-MM-DD` and months `YYYY-MM`, compared as text; arithmetic
// runs on UTC parts only, never through `new Date(local)`. This module imports NOTHING (no zod, no
// dictionary), so public client components may use it without shipping the validation stack.
// isCalendarDate, sumarDias, nochesDelMes, nochesEntre, todayInMazatlan and mesMas moved here
// unchanged from src/lib/validation/{solicitud,bloqueo,propuesta}.ts and
// src/components/panel/CalendarioMeses.tsx, which re-export them.

/** A real calendar date written `YYYY-MM-DD`. */
export const isCalendarDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

const partes = (fecha: string) => fecha.split("-").map(Number) as [number, number, number];
const isoDeUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** `fecha` plus `n` days (negative allowed), on UTC parts. */
export function sumarDias(fecha: string, n: number): string {
  const [y, m, d] = partes(fecha);
  return isoDeUtc(Date.UTC(y, m - 1, d + n));
}

/** Every date (night) of a validated `YYYY-MM` month, in order. */
export function nochesDelMes(yyyyMm: string): string[] {
  const [y, m] = yyyyMm.split("-").map(Number) as [number, number];
  const dias = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: dias }, (_, i) => isoDeUtc(Date.UTC(y, m - 1, i + 1)));
}

/** Whole nights between two ISO dates. */
export const nochesEntre = (llegada: string, salida: string) =>
  Math.round((Date.parse(`${salida}T00:00:00Z`) - Date.parse(`${llegada}T00:00:00Z`)) / 86_400_000);

/** Today's date (YYYY-MM-DD) in America/Mazatlan, the house's time zone. */
export function todayInMazatlan(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mazatlan", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** `YYYY-MM` plus `n` months (negative allowed), on UTC parts — never `new Date(local)` (design D-2). */
export function mesMas(mes: string, n: number): string {
  const [y, m] = mes.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// ---- Grid model of the date picker (design D-2, D-4) ----

/** Day of the week, Monday = 0 … Sunday = 6. */
const diaSemana = (fecha: string) => {
  const [y, m, d] = partes(fecha);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};

/** The weeks of a `YYYY-MM` month, Monday first, each of 7 cells; days outside the month are null. */
export function semanasDelMes(yyyyMm: string): (string | null)[][] {
  const dias = nochesDelMes(yyyyMm);
  const celdas: (string | null)[] = [...Array<null>(diaSemana(dias[0]!)).fill(null), ...dias];
  while (celdas.length % 7 !== 0) celdas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));
  return semanas;
}

/** `fecha` moved `n` months, the day clamped to the target month's length. */
function mesesConTope(fecha: string, n: number): string {
  const destino = mesMas(fecha.slice(0, 7), n);
  const ultimo = nochesDelMes(destino).length;
  return `${destino}-${String(Math.min(Number(fecha.slice(8)), ultimo)).padStart(2, "0")}`;
}

/**
 * The day the focus moves to for a key of the APG date grid (design D-4): ArrowLeft / ArrowRight ±1
 * day, ArrowUp / ArrowDown ±7, Home / End the Monday / Sunday of the week, PageUp / PageDown ±1 month
 * and with `shift` ±1 year (day clamped to the month length). Any other key → null.
 */
export function moverFoco(fecha: string, tecla: string, opciones: { shift?: boolean } = {}): string | null {
  switch (tecla) {
    case "ArrowLeft":
      return sumarDias(fecha, -1);
    case "ArrowRight":
      return sumarDias(fecha, 1);
    case "ArrowUp":
      return sumarDias(fecha, -7);
    case "ArrowDown":
      return sumarDias(fecha, 7);
    case "Home":
      return sumarDias(fecha, -diaSemana(fecha));
    case "End":
      return sumarDias(fecha, 6 - diaSemana(fecha));
    case "PageUp":
      return mesesConTope(fecha, opciones.shift ? -12 : -1);
    case "PageDown":
      return mesesConTope(fecha, opciones.shift ? 12 : 1);
    default:
      return null;
  }
}

/**
 * The first visible month after moving the focus to `fecha` with `visibles` months shown from
 * `primerMes`: unchanged when `fecha` is visible, else the smallest shift that shows it.
 */
export function ajustarVentana(primerMes: string, fecha: string, visibles: number): string {
  const mes = fecha.slice(0, 7);
  const ultimo = mesMas(primerMes, visibles - 1);
  if (mes < primerMes) return mes;
  if (mes > ultimo) return mesMas(mes, -(visibles - 1));
  return primerMes;
}

/**
 * State of a range selection (design D-2): the nights [llegada, salida). `paso` is the date being
 * chosen; `hecho` once the departure was chosen (the picker then closes).
 */
export type EstadoRango = { llegada: string; salida: string; paso: "llegada" | "salida" | "hecho" };

/** Whether `fecha` may be chosen in the current step (design D-2, D-5). */
export function habilitada(fecha: string, estado: EstadoRango, ocupada: (fecha: string) => boolean): boolean {
  if (estado.paso !== "salida" || estado.llegada === "" || fecha <= estado.llegada) return !ocupada(fecha);
  // A departure: every night [llegada, fecha) must be free; `fecha` itself may be occupied (check-out).
  for (let n = estado.llegada; n < fecha; n = sumarDias(n, 1)) {
    if (ocupada(n)) return false;
  }
  return true;
}

/** The first occupied night after the arrival, selectable only as the departure (design D-2). */
export function soloSalida(fecha: string, estado: EstadoRango, ocupada: (fecha: string) => boolean): boolean {
  return estado.paso === "salida" && estado.llegada !== "" && fecha > estado.llegada && ocupada(fecha) && habilitada(fecha, estado, ocupada);
}

/**
 * The D-2 selection state machine. A day that is not `habilitada` changes nothing. In the arrival
 * step (or with no arrival yet) the day becomes the arrival and the departure is cleared; in the
 * departure step a day on or before the arrival restarts with it as the arrival, a later one becomes
 * the departure (`paso: "hecho"`).
 */
export function elegir(estado: EstadoRango, fecha: string, ocupada: (fecha: string) => boolean): EstadoRango {
  if (!habilitada(fecha, estado, ocupada)) return estado;
  if (estado.paso === "salida" && estado.llegada !== "" && fecha > estado.llegada) {
    return { llegada: estado.llegada, salida: fecha, paso: "hecho" };
  }
  return { llegada: fecha, salida: "", paso: "salida" };
}

/**
 * A day's accessible name (design D-3, D-4): the full localized date in the page language
 * (`Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" })`) followed by the given
 * dictionary suffixes ("occupied", "check-out only", "today"), comma separated.
 */
/**
 * The chosen date as shown inside the field (appearance proposal P1, approved 2026-12-03): short
 * weekday, day, short month and year in `locale` ("lun, 14 de dic de 2026"). Display only: the
 * field's value stays `YYYY-MM-DD`.
 */
export function fechaLarga(fecha: string, locale: string): string {
  const opciones = { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" } as const;
  return new Intl.DateTimeFormat(locale, opciones).format(new Date(`${fecha}T00:00:00Z`));
}

export function etiquetaDia(fecha: string, locale: string, sufijos: readonly string[] = []): string {
  const fechaTexto = new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${fecha}T00:00:00Z`));
  return [fechaTexto, ...sufijos].join(", ");
}
