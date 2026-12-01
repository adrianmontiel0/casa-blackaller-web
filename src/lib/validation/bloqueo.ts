import { z } from "zod";
import { fieldErrors, isCalendarDate, type FieldErrors } from "./solicitud";

// Calendar blocks and their date helpers (design D-1, D-2, D-17; composes isCalendarDate and the
// fieldErrors pattern of ./solicitud). A block or stay covers the nights of the half-open range
// [llegada, salida): the departure day stays free. Dates are plain Baja California Sur calendar
// dates, stored and compared as `YYYY-MM-DD` text; arithmetic runs on UTC parts only, never through
// `new Date(local)`. Free of drizzle-orm, so client components may import it.

/** Closed list of block origins, shared with the `bloqueos.origen` CHECK (src/db/schema.ts). */
export const ORIGENES_BLOQUEO = ["manual", "airbnb", "propuesta"] as const;
export type OrigenBloqueo = (typeof ORIGENES_BLOQUEO)[number];

/**
 * Classification of an imported Airbnb event (design D-3, D-17), shared with the
 * `bloqueos.tipo_airbnb` CHECK. Only `no_disponible` is ever released or suppressed.
 */
export const TIPOS_AIRBNB = ["reserva", "no_disponible"] as const;
export type TipoAirbnb = (typeof TIPOS_AIRBNB)[number];

export const BLOQUEO_NOTA_MAX = 500;

/** A half-open range of nights. */
export type Rango = { llegada: string; salida: string };

/** One imported event as the sync stores it (`parseIcal` output shape, design D-3). */
export type EventoAirbnb = Rango & { uid: string | null; tipo: TipoAirbnb };

/** A stored liberation (design D-17). */
export type Liberacion = Rango & { id: number; creado_en: string };

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : v);
const isoDate = z.preprocess(trimmed, z.string({ message: "required" }).min(1, "required").refine(isCalendarDate, "invalid"));

/** Panel body of a manual block (design D-7 `panel/calendario/bloqueos`). */
export const bloqueoSchema = z
  .object({
    llegada: isoDate,
    salida: isoDate,
    nota: z.preprocess(
      (v) => {
        const t = trimmed(v);
        return t === "" || t === null ? undefined : t;
      },
      z.string({ message: "invalid" }).max(BLOQUEO_NOTA_MAX, "too_long").optional(),
    ),
  })
  .superRefine((v, ctx) => {
    if (v.salida <= v.llegada) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["salida"], message: "after_llegada" });
  });

export type BloqueoInput = Rango & { nota: string | null };
export type BloqueoParse = { ok: true; data: BloqueoInput } | { ok: false; fields: FieldErrors };

export function parseBloqueo(body: unknown): BloqueoParse {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return { ok: false, fields: { form: "invalid" } };
  const parsed = bloqueoSchema.safeParse(body);
  if (!parsed.success) return { ok: false, fields: fieldErrors(parsed.error) };
  return { ok: true, data: { llegada: parsed.data.llegada, salida: parsed.data.salida, nota: parsed.data.nota ?? null } };
}

/** Two half-open ranges share at least one night (design D-2). */
export const seEmpalman = (a: Rango, b: Rango): boolean => a.llegada < b.salida && b.llegada < a.salida;

const MES_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/**
 * The ONLY way a `?mes=` value reaches the month grid (design D-2): a single `YYYY-MM` with a year
 * in 2000..2100 is returned as is; anything else (absent, empty, repeated, malformed, out of range)
 * is the current America/Mazatlan month, `hoy.slice(0, 7)` with `hoy = todayInMazatlan(now)`.
 */
export function mesValido(raw: string | string[] | undefined, hoy: string): string {
  if (typeof raw === "string") {
    const m = MES_RE.exec(raw);
    if (m) {
      const year = Number(m[1]);
      if (year >= 2000 && year <= 2100) return raw;
    }
  }
  return hoy.slice(0, 7);
}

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

/**
 * Removes the nights of the liberations in force from each `no_disponible` event, splitting an
 * event when a liberation lies strictly inside it (design D-17 item 3). `reserva` events are never
 * changed. Pure; the order of the input events is kept.
 */
export function restarLiberaciones<E extends EventoAirbnb>(eventos: readonly E[], liberaciones: readonly Rango[]): E[] {
  const out: E[] = [];
  for (const ev of eventos) {
    if (ev.tipo !== "no_disponible") {
      out.push(ev);
      continue;
    }
    let partesEv: E[] = [ev];
    for (const lib of liberaciones) {
      const siguiente: E[] = [];
      for (const p of partesEv) {
        if (!seEmpalman(p, lib)) {
          siguiente.push(p);
          continue;
        }
        if (p.llegada < lib.llegada) siguiente.push({ ...p, salida: lib.llegada });
        if (p.salida > lib.salida) siguiente.push({ ...p, llegada: lib.salida });
      }
      partesEv = siguiente;
    }
    out.push(...partesEv);
  }
  return out;
}

/** Lifetime bound of a liberation (design D-17 item 3). */
export const LIBERACION_TTL_HORAS = 48;

/**
 * Splits the liberations a sync read into those still in force and the ids of those that end now
 * (design D-17 item 3). A liberation ends when (a) no `no_disponible` event of the calendar just
 * fetched overlaps it, (b) `creado_en < ahora - 48 h`, or (c) `salida <= hoy`.
 */
export function liberacionesVigentes<L extends Liberacion>(
  liberaciones: readonly L[],
  eventos: readonly EventoAirbnb[],
  ahora: Date,
  hoy: string,
): { vigentes: L[]; terminadas: number[] } {
  const limite = ahora.getTime() - LIBERACION_TTL_HORAS * 3_600_000;
  const vigentes: L[] = [];
  const terminadas: number[] = [];
  for (const lib of liberaciones) {
    const caducada = Date.parse(lib.creado_en) < limite;
    const pasada = lib.salida <= hoy;
    const conEco = eventos.some((ev) => ev.tipo === "no_disponible" && seEmpalman(ev, lib));
    if (caducada || pasada || !conEco) terminadas.push(lib.id);
    else vigentes.push(lib);
  }
  return { vigentes, terminadas };
}
