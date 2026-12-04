import { z } from "zod";
import { fechaLarga, nochesDelMes, sumarDias } from "@/lib/fechas";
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

/** sumarDias and nochesDelMes moved to src/lib/fechas.ts (design D-3); re-exported here. */
export { nochesDelMes, sumarDias };

/**
 * A block as the occupied-nights expansion needs it (design D-5): no note, no uid, no timestamps.
 * The panel pages pass exactly these fields to the client picker.
 */
export type FilaOcupacion = Rango & { id: number; origen: OrigenBloqueo; propuestaId: number | null; tipoAirbnb: TipoAirbnb | null };

/** Exclusions of the expansion, the same as the SQL overlap check's (`Exclusiones`, src/db/bloqueos.ts). */
export type ExclusionesNoches = { excluirBloqueoId?: number; excluirPropuestaId?: number };

/** A stored `bloqueos` row (snake_case columns) → the picker's row, dropping every other column. */
export function aFilaOcupacion(b: {
  id: number;
  origen: OrigenBloqueo;
  llegada: string;
  salida: string;
  propuesta_id: number | null;
  tipo_airbnb: TipoAirbnb | null;
}): FilaOcupacion {
  return { id: b.id, origen: b.origen, llegada: b.llegada, salida: b.salida, propuestaId: b.propuesta_id, tipoAirbnb: b.tipo_airbnb };
}

/**
 * The occupied nights of [desde, hasta), sorted (design D-5): night `n` is occupied when a row covers
 * it (`llegada <= n < salida`) and that row is not excluded — `excluirBloqueoId` drops the row with
 * that id, `excluirPropuestaId` the row of that proposal (NULL-safe: manual and Airbnb rows stay) —
 * and, with any exclusion, it is not an Airbnb `no_disponible` row whose night `n` lies inside the
 * stored range of an excluded block (the per-night reading of the D-7 echo exclusion of
 * `predicadoEmpalme`). For every `n`, the answer equals `hayEmpalme(db, n, n + 1 day, exclusiones)`
 * (pinned by tests/unit/noches-ocupadas.test.ts). Pure; the client panel picker uses it too.
 */
export function nochesOcupadas(filas: readonly FilaOcupacion[], desde: string, hasta: string, ex: ExclusionesNoches = {}): string[] {
  const ocupantes = ocupantesDe(filas, ex);
  const ocupadas: string[] = [];
  for (let n = desde; n < hasta; n = sumarDias(n, 1)) if (ocupantes(n).length > 0) ocupadas.push(n);
  return ocupadas;
}

/**
 * The rule of nochesOcupadas as a function of the night: the counted rows that occupy night `n`
 * (shared by nochesOcupadas and choquesDeNoches, so the two can never disagree).
 */
function ocupantesDe(filas: readonly FilaOcupacion[], ex: ExclusionesNoches): (n: string) => FilaOcupacion[] {
  const esExcluido = (f: FilaOcupacion) =>
    (ex.excluirBloqueoId !== undefined && f.id === ex.excluirBloqueoId) ||
    (ex.excluirPropuestaId !== undefined && f.propuestaId !== null && f.propuestaId === ex.excluirPropuestaId);
  const conExclusion = ex.excluirBloqueoId !== undefined || ex.excluirPropuestaId !== undefined;
  const excluidos = conExclusion ? filas.filter(esExcluido) : [];
  const cuentan = filas.filter((f) => !esExcluido(f));
  return (n) =>
    cuentan.filter(
      (f) =>
        f.llegada <= n &&
        n < f.salida &&
        !(f.origen === "airbnb" && f.tipoAirbnb === "no_disponible" && excluidos.some((s) => s.llegada <= n && n < s.salida)),
    );
}

/**
 * One clash of a proposal's range with the occupancy model (change propuesta-documento-anticipo,
 * design D-5): one counted row and one maximal run of consecutive occupied nights. `primera` /
 * `ultima` are the first / last occupied NIGHT (inclusive).
 */
export type ChoqueNoches = {
  origen: OrigenBloqueo;
  tipoAirbnb: TipoAirbnb | null;
  propuestaId: number | null;
  primera: string;
  ultima: string;
  noches: number;
};

/**
 * A clash as the 409 `ocupada` body carries it (design D-6): the confirmed proposal is named by id
 * (its folio) and grupo; no note, uid or guest data.
 */
export type Choque = Omit<ChoqueNoches, "propuestaId"> & { propuesta: { id: number; grupo: string | null } | null };

const ORDEN_ORIGEN: Record<OrigenBloqueo, number> = { manual: 0, airbnb: 1, propuesta: 2 };

/**
 * The occupied nights of [desde, hasta) grouped per counted row and run of consecutive nights
 * (design D-5): the same per-night rule and exclusions as nochesOcupadas, so the union of the
 * choques' nights equals nochesOcupadas (unit-tested). Sorted by `primera`, then origin (manual,
 * airbnb, propuesta), then row id. Pure.
 */
export function choquesDeNoches(filas: readonly FilaOcupacion[], desde: string, hasta: string, ex: ExclusionesNoches = {}): ChoqueNoches[] {
  const ocupantes = ocupantesDe(filas, ex);
  const abiertos = new Map<number, ChoqueNoches & { id: number }>();
  const todos: (ChoqueNoches & { id: number })[] = [];
  for (let n = desde; n < hasta; n = sumarDias(n, 1)) {
    for (const f of ocupantes(n)) {
      const run = abiertos.get(f.id);
      if (run && sumarDias(run.ultima, 1) === n) {
        run.ultima = n;
        run.noches += 1;
      } else {
        const nuevo = { id: f.id, origen: f.origen, tipoAirbnb: f.tipoAirbnb, propuestaId: f.propuestaId, primera: n, ultima: n, noches: 1 };
        abiertos.set(f.id, nuevo);
        todos.push(nuevo);
      }
    }
  }
  return todos
    .sort((a, b) => (a.primera < b.primera ? -1 : a.primera > b.primera ? 1 : ORDEN_ORIGEN[a.origen] - ORDEN_ORIGEN[b.origen] || a.id - b.id))
    .map((c) => ({ origen: c.origen, tipoAirbnb: c.tipoAirbnb, propuestaId: c.propuestaId, primera: c.primera, ultima: c.ultima, noches: c.noches }));
}

/**
 * Fills every `{nombre}` of a template in ONE pass with a replacer function: a value is inserted
 * literally (no `$&` / `$1` patterns) and never re-scanned, so a grupo holding "{noches}" stays as
 * typed. Unknown placeholders are left as they are.
 */
function rellenar(plantilla: string, valores: Record<string, string>): string {
  return plantilla.replace(/\{(\w+)\}/g, (todo, nombre: string) => (Object.hasOwn(valores, nombre) ? (valores[nombre] ?? todo) : todo));
}

/** Panel texts of the refusal: panel.json `propuestas.choques` (design D-6). */
export type TextosChoques = { una: string; varias: string; manual: string; airbnb: string; propuesta: string; sinGrupo: string };

/**
 * The refusal as panel text (design D-6): one sentence per choque naming the night or nights
 * (`fechaLarga`, es-MX by default), the source and how to free them, joined by a space. The
 * templates come in as a parameter (panel.json `propuestas.choques`), so this stays copy-free.
 */
export function textoChoques(choques: readonly Choque[], textos: TextosChoques, locale = "es-MX"): string {
  return choques
    .map((c) => {
      const noches =
        c.noches === 1 && c.primera === c.ultima
          ? rellenar(textos.una, { fecha: fechaLarga(c.primera, locale) })
          : rellenar(textos.varias, { primera: fechaLarga(c.primera, locale), ultima: fechaLarga(c.ultima, locale) });
      if (c.origen === "propuesta") {
        return rellenar(textos.propuesta, { folio: String(c.propuesta?.id ?? ""), grupo: c.propuesta?.grupo ?? textos.sinGrupo, noches });
      }
      return rellenar(c.origen === "manual" ? textos.manual : textos.airbnb, { noches });
    })
    .join(" ");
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
