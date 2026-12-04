// @not-prod-safe — writes propuestas and bloqueos in this file's own freshly migrated test-only local D1.
// propuesta-fechas-ocupadas (change propuesta-documento-anticipo, task 1.3; design D-5, D-6):
// - choquesDeNoches groups the occupied nights per counted row and run of consecutive nights, with
//   the same rule and exclusions (echo included) as nochesOcupadas — their union IS nochesOcupadas;
// - choquesDePropuesta (server) finds a clash exactly when hayEmpalme does, and names the proposal;
// - the four proposal writes answer 409 {error:"ocupada", fields, choques} and write nothing;
//   unconfirm / deactivate / duplicate are never refused; a 400 comes before any 409;
// - textoChoques composes the panel sentences from panel.json `propuestas.choques`.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { hayEmpalme, type Exclusiones } from "@/db/bloqueos";
import panel from "@/i18n/panel.json";
import { fechaLarga, sumarDias } from "@/lib/fechas";
import { choquesDePropuesta } from "@/lib/server/disponibilidad";
import {
  handlePropuestaActiva,
  handlePropuestaConfirmada,
  handlePropuestaCreate,
  handlePropuestaDuplicate,
  handlePropuestaUpdate,
  type ProposalEnv,
} from "@/lib/server/panel-propuestas";
import { choquesDeNoches, nochesOcupadas, textoChoques, type Choque, type FilaOcupacion, type TextosChoques } from "@/lib/validation/bloqueo";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

const T0 = "2026-12-03T00:00:00.000Z";
const SITE = "http://localhost:8787";
const deps = { fetch: (i: RequestInfo | URL, init?: RequestInit) => fetch(i, init) };

// --- Pure: choquesDeNoches ---------------------------------------------------------------------

const fila = (id: number, origen: FilaOcupacion["origen"], llegada: string, salida: string, extra: Partial<FilaOcupacion> = {}): FilaOcupacion => ({
  id,
  origen,
  llegada,
  salida,
  propuestaId: origen === "propuesta" ? 900 + id : null,
  tipoAirbnb: origen === "airbnb" ? "no_disponible" : null,
  ...extra,
});

// July 2031: every origin, an echo inside a manual block, an echo partly outside a proposal block,
// a reserva over the proposal, and rows that start before / end after the window.
const FILAS: FilaOcupacion[] = [
  fila(1, "manual", "2031-06-28", "2031-07-02"),
  fila(2, "manual", "2031-07-03", "2031-07-06"),
  fila(3, "airbnb", "2031-07-03", "2031-07-06"),
  fila(4, "airbnb", "2031-07-08", "2031-07-10", { tipoAirbnb: "reserva" }),
  fila(5, "propuesta", "2031-07-15", "2031-07-19"),
  fila(6, "airbnb", "2031-07-14", "2031-07-21"),
  fila(7, "airbnb", "2031-07-17", "2031-07-18", { tipoAirbnb: "reserva" }),
  fila(8, "manual", "2031-07-30", "2031-08-03"),
];
const nochesDe = (cs: readonly { primera: string; ultima: string }[]) => {
  const out = new Set<string>();
  for (const c of cs) for (let n = c.primera; n <= c.ultima; n = sumarDias(n, 1)) out.add(n);
  return [...out].sort();
};

describe("choquesDeNoches (pure)", () => {
  it("one choque per counted row and run, clipped to the window, sorted by primera then origin", () => {
    expect(choquesDeNoches(FILAS, "2031-07-01", "2031-08-01")).toEqual([
      { origen: "manual", tipoAirbnb: null, propuestaId: null, primera: "2031-07-01", ultima: "2031-07-01", noches: 1 },
      { origen: "manual", tipoAirbnb: null, propuestaId: null, primera: "2031-07-03", ultima: "2031-07-05", noches: 3 },
      { origen: "airbnb", tipoAirbnb: "no_disponible", propuestaId: null, primera: "2031-07-03", ultima: "2031-07-05", noches: 3 },
      { origen: "airbnb", tipoAirbnb: "reserva", propuestaId: null, primera: "2031-07-08", ultima: "2031-07-09", noches: 2 },
      { origen: "airbnb", tipoAirbnb: "no_disponible", propuestaId: null, primera: "2031-07-14", ultima: "2031-07-20", noches: 7 },
      { origen: "propuesta", tipoAirbnb: null, propuestaId: 905, primera: "2031-07-15", ultima: "2031-07-18", noches: 4 },
      { origen: "airbnb", tipoAirbnb: "reserva", propuestaId: null, primera: "2031-07-17", ultima: "2031-07-17", noches: 1 },
      { origen: "manual", tipoAirbnb: null, propuestaId: null, primera: "2031-07-30", ultima: "2031-07-31", noches: 2 },
    ]);
  });

  it("excluirPropuestaId drops the proposal's own block and the echo inside it, keeping the echo outside and the reserva", () => {
    expect(choquesDeNoches(FILAS, "2031-07-13", "2031-07-22", { excluirPropuestaId: 905 })).toEqual([
      { origen: "airbnb", tipoAirbnb: "no_disponible", propuestaId: null, primera: "2031-07-14", ultima: "2031-07-14", noches: 1 },
      { origen: "airbnb", tipoAirbnb: "reserva", propuestaId: null, primera: "2031-07-17", ultima: "2031-07-17", noches: 1 },
      { origen: "airbnb", tipoAirbnb: "no_disponible", propuestaId: null, primera: "2031-07-19", ultima: "2031-07-20", noches: 2 },
    ]);
  });

  it("excluirBloqueoId drops that block and its echo", () => {
    expect(choquesDeNoches(FILAS, "2031-07-02", "2031-07-07", { excluirBloqueoId: 2 })).toEqual([]);
  });

  it("a free window has no choques", () => {
    expect(choquesDeNoches(FILAS, "2031-07-10", "2031-07-14")).toEqual([]);
    expect(choquesDeNoches([], "2031-07-01", "2031-08-01")).toEqual([]);
  });

  it("the union of the choques' nights equals nochesOcupadas for every window and exclusion", () => {
    const exclusiones = [{}, { excluirPropuestaId: 905 }, { excluirBloqueoId: 2 }, { excluirBloqueoId: 5 }];
    for (const ex of exclusiones) {
      for (let desde = "2031-06-29"; desde < "2031-08-02"; desde = sumarDias(desde, 3)) {
        for (const largo of [1, 2, 5, 12, 30]) {
          const hasta = sumarDias(desde, largo);
          expect(nochesDe(choquesDeNoches(FILAS, desde, hasta, ex)), `${JSON.stringify(ex)} ${desde}..${hasta}`).toEqual(nochesOcupadas(FILAS, desde, hasta, ex));
        }
      }
    }
  });
});

// --- Pure: textoChoques ------------------------------------------------------------------------

const TEXTOS: TextosChoques = panel.propuestas.choques;
const choque = (over: Partial<Choque>): Choque => ({ origen: "manual", tipoAirbnb: null, primera: "2032-06-12", ultima: "2032-06-13", noches: 2, propuesta: null, ...over });

describe("textoChoques", () => {
  it("names the nights, the source and how to free them, for each of the three sources", () => {
    const largo = (f: string) => fechaLarga(f, "es-MX");
    expect(textoChoques([choque({})], TEXTOS)).toBe(
      TEXTOS.manual.replace("{noches}", TEXTOS.varias.replace("{primera}", largo("2032-06-12")).replace("{ultima}", largo("2032-06-13"))),
    );
    const airbnb = textoChoques([choque({ origen: "airbnb", tipoAirbnb: "reserva", primera: "2032-06-15", ultima: "2032-06-15", noches: 1 })], TEXTOS);
    expect(airbnb).toBe(TEXTOS.airbnb.replace("{noches}", TEXTOS.una.replace("{fecha}", largo("2032-06-15"))));
    expect(airbnb).toContain("Airbnb");
    expect(airbnb).toContain("Calendario");
    expect(textoChoques([choque({})], TEXTOS)).toContain("bloqueo manual");
  });

  it("the spec's confirmed-proposal clash: nights 24 to 26 June 2032, #41, Familia Norte, remove its confirmation", () => {
    const t = textoChoques([choque({ origen: "propuesta", primera: "2032-06-24", ultima: "2032-06-26", noches: 3, propuesta: { id: 41, grupo: "Familia Norte" } })], TEXTOS);
    expect(t).toContain(fechaLarga("2032-06-24", "es-MX"));
    expect(t).toContain(fechaLarga("2032-06-26", "es-MX"));
    expect(t).toContain("#41");
    expect(t).toContain("Familia Norte");
    expect(t).toContain("quita su confirmación");
    expect(t).not.toMatch(/[{}]/);
  });

  it("singular vs plural, a NULL grupo, several choques joined in order, the locale parameter", () => {
    const fijos: TextosChoques = {
      una: "la noche del {fecha}",
      varias: "las noches del {primera} al {ultima}",
      manual: "M: {noches}.",
      airbnb: "A: {noches}.",
      propuesta: "P #{folio} ({grupo}): {noches}.",
      sinGrupo: "sin grupo",
    };
    const uno = choque({ primera: "2032-06-12", ultima: "2032-06-12", noches: 1 });
    expect(textoChoques([uno], fijos)).toBe(`M: la noche del ${fechaLarga("2032-06-12", "es-MX")}.`);
    expect(textoChoques([choque({ origen: "propuesta", propuesta: { id: 7, grupo: null } })], fijos)).toMatch(/^P #7 \(sin grupo\): las noches del /);
    expect(textoChoques([uno, choque({ origen: "airbnb", tipoAirbnb: "no_disponible" })], fijos)).toMatch(/^M: la noche del .+\. A: las noches del .+\.$/);
    expect(textoChoques([uno], fijos, "en-US")).toBe(`M: la noche del ${fechaLarga("2032-06-12", "en-US")}.`);
    expect(textoChoques([], fijos)).toBe("");
  });

  it("fills each placeholder once, literally: '$&' or '{noches}' inside a grupo stay as typed (review fix)", () => {
    const fijos: TextosChoques = { una: "la noche del {fecha}", varias: "las noches del {primera} al {ultima}", manual: "M", airbnb: "A", propuesta: "P #{folio} ({grupo}): {noches}.", sinGrupo: "sin grupo" };
    const uno = { primera: "2032-06-12", ultima: "2032-06-12", noches: 1 };
    const noche = `la noche del ${fechaLarga("2032-06-12", "es-MX")}`;
    expect(textoChoques([choque({ origen: "propuesta", ...uno, propuesta: { id: 9, grupo: "Smith $& Co" } })], fijos)).toBe(`P #9 (Smith $& Co): ${noche}.`);
    expect(textoChoques([choque({ origen: "propuesta", ...uno, propuesta: { id: 9, grupo: "$' $` $$ $1" } })], fijos)).toBe(`P #9 ($' $\` $$ $1): ${noche}.`);
    expect(textoChoques([choque({ origen: "propuesta", ...uno, propuesta: { id: 9, grupo: "Grupo {noches} {folio}" } })], fijos)).toBe(`P #9 (Grupo {noches} {folio}): ${noche}.`);
    expect(textoChoques([choque({ origen: "propuesta", ...uno, propuesta: { id: 9, grupo: "Smith $& Co" } })], TEXTOS)).toContain("Smith $& Co");
  });
});

// --- Server: choquesDePropuesta and the four handlers on a real local D1 -----------------------

let fresh: TestD1;
beforeAll(async () => {
  fresh = await getFreshMigratedD1();
});
afterAll(async () => {
  await fresh?.dispose();
});

const seedBloqueo = async (origen: string, llegada: string, salida: string, extra: Record<string, unknown> = {}) => {
  const row: Record<string, unknown> = { origen, llegada, salida, creado_en: T0, actualizado_en: T0, ...extra };
  const keys = Object.keys(row);
  return (await fresh.db
    .prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")}) RETURNING id`)
    .bind(...Object.values(row))
    .first<{ id: number }>())!.id;
};
let slugSeq = 0;
const seedPropuesta = async (grupo: string | null, llegada: string | null, salida: string | null, over: { confirmada?: boolean; activa?: boolean } = {}) => {
  const fechas = llegada && salida ? JSON.stringify({ llegada, salida }) : null;
  const id = (await fresh.db
    .prepare("INSERT INTO propuestas (slug, idioma, grupo, fechas, confirmada, activa, creado_en, actualizado_en) VALUES (?, 'es', ?, ?, ?, ?, ?, ?) RETURNING id")
    .bind(`choques-${String(++slugSeq).padStart(16, "0")}`, grupo, fechas, over.confirmada ? 1 : 0, over.activa === false ? 0 : 1, T0, T0)
    .first<{ id: number }>())!.id;
  if (over.confirmada && llegada && salida) await seedBloqueo("propuesta", llegada, salida, { propuesta_id: id });
  return id;
};

describe("choquesDePropuesta ⇔ hayEmpalme (seeded local D1)", () => {
  let propuestaA: number;
  let manualId: number;
  beforeAll(async () => {
    await fresh.db.batch([fresh.db.prepare("DELETE FROM bloqueos"), fresh.db.prepare("DELETE FROM propuestas")]);
    manualId = await seedBloqueo("manual", "2032-06-10", "2032-06-14", { nota: "privada, nunca sale" });
    await seedBloqueo("airbnb", "2032-06-10", "2032-06-14", { tipo_airbnb: "no_disponible", uid: "eco-manual@airbnb.com" });
    await seedBloqueo("airbnb", "2032-06-15", "2032-06-17", { tipo_airbnb: "reserva", uid: "reserva@airbnb.com" });
    propuestaA = await seedPropuesta("Familia Norte", "2032-06-20", "2032-06-24", { confirmada: true });
    await seedBloqueo("airbnb", "2032-06-19", "2032-06-25", { tipo_airbnb: "no_disponible", uid: "eco-propuesta@airbnb.com" });
  });
  afterAll(async () => {
    await fresh.db.batch([fresh.db.prepare("DELETE FROM bloqueos"), fresh.db.prepare("DELETE FROM propuestas")]);
  });

  it("finds a clash exactly when hayEmpalme does, for every range and exclusion", async () => {
    const db = getDb(fresh.db);
    const exclusiones: Exclusiones[] = [{}, { excluirPropuestaId: propuestaA }, { excluirBloqueoId: manualId }];
    for (const ex of exclusiones) {
      for (let llegada = "2032-06-07"; llegada < "2032-06-27"; llegada = sumarDias(llegada, 1)) {
        for (const largo of [1, 2, 3, 6]) {
          const salida = sumarDias(llegada, largo);
          const choques = await choquesDePropuesta(db, { llegada, salida }, ex);
          expect(choques.length > 0, `${JSON.stringify(ex)} ${llegada}..${salida}`).toBe(await hayEmpalme(db, llegada, salida, ex));
        }
      }
    }
  });

  it("names the confirmed proposal (id and grupo) and leaks no note or uid", async () => {
    const choques = await choquesDePropuesta(getDb(fresh.db), { llegada: "2032-06-22", salida: "2032-06-26" });
    expect(choques).toEqual([
      { origen: "airbnb", tipoAirbnb: "no_disponible", primera: "2032-06-22", ultima: "2032-06-24", noches: 3, propuesta: null },
      { origen: "propuesta", tipoAirbnb: null, primera: "2032-06-22", ultima: "2032-06-23", noches: 2, propuesta: { id: propuestaA, grupo: "Familia Norte" } },
    ]);
    expect(JSON.stringify(choques)).not.toMatch(/privada|airbnb\.com/);
  });

  it("the spec's two-source payload: manual 12–13 and Airbnb reserva 15", async () => {
    expect(await choquesDePropuesta(getDb(fresh.db), { llegada: "2032-06-12", salida: "2032-06-16" })).toEqual([
      { origen: "manual", tipoAirbnb: null, primera: "2032-06-12", ultima: "2032-06-13", noches: 2, propuesta: null },
      { origen: "airbnb", tipoAirbnb: "no_disponible", primera: "2032-06-12", ultima: "2032-06-13", noches: 2, propuesta: null },
      { origen: "airbnb", tipoAirbnb: "reserva", primera: "2032-06-15", ultima: "2032-06-15", noches: 1, propuesta: null },
    ]);
  });
});

describe("the proposal writes refuse occupied nights (409) and write nothing", () => {
  const dev = (): ProposalEnv => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development", NEXT_PUBLIC_SITE_URL: SITE });
  const post = (path: string, body: unknown) =>
    new Request(`${SITE}${path}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE }, body: JSON.stringify(body) });
  const cuerpo = (over: Record<string, unknown> = {}) => ({
    grupo: "Grupo Choque",
    idioma: "es",
    llegada: "2032-06-08",
    salida: "2032-06-12",
    personas: 4,
    vigente_hasta: "2032-05-31",
    conceptos: [{ concepto: "Estancia", monto: 10000, moneda: "MXN" }],
    ...over,
  });
  const leer = async (res: Response) => ({ status: res.status, body: (await res.json()) as Record<string, unknown> });
  const fila = (id: number) =>
    fresh.db.prepare("SELECT grupo, fechas, activa, confirmada, actualizado_en FROM propuestas WHERE id = ?").bind(id).first<Record<string, unknown>>();
  const count = async (where: string, ...binds: unknown[]) =>
    (await fresh.db.prepare(`SELECT COUNT(*) AS n FROM propuestas WHERE ${where}`).bind(...binds).first<{ n: number }>())?.n;
  const bloqueos = async () => (await fresh.db.prepare("SELECT * FROM bloqueos ORDER BY id").all()).results;
  const MANUAL = { origen: "manual", tipoAirbnb: null, primera: "2032-06-10", ultima: "2032-06-11", noches: 2, propuesta: null };

  beforeEach(async () => {
    await fresh.db.batch([fresh.db.prepare("DELETE FROM bloqueos"), fresh.db.prepare("DELETE FROM liberaciones"), fresh.db.prepare("DELETE FROM propuestas")]);
    await seedBloqueo("manual", "2032-06-10", "2032-06-14");
  });

  it("create over a manual block → 409 with fields.llegada, no row, the block unchanged", async () => {
    const before = await bloqueos();
    expect(await leer(await handlePropuestaCreate(post("/panel/propuestas/crear", cuerpo()), dev(), deps))).toEqual({
      status: 409,
      body: { error: "ocupada", fields: { llegada: "ocupada" }, choques: [MANUAL] },
    });
    expect(await count("grupo = ?", "Grupo Choque")).toBe(0);
    expect(await bloqueos()).toEqual(before);
    // The departure day is free: arriving the day the block ends is accepted.
    expect((await handlePropuestaCreate(post("/panel/propuestas/crear", cuerpo({ llegada: "2032-06-14", salida: "2032-06-16" })), dev(), deps)).status).toBe(200);
  });

  it("the two-source payload of the spec", async () => {
    await seedBloqueo("airbnb", "2032-06-15", "2032-06-17", { tipo_airbnb: "reserva" });
    const r = await leer(await handlePropuestaCreate(post("/panel/propuestas/crear", cuerpo({ llegada: "2032-06-12", salida: "2032-06-16" })), dev(), deps));
    expect(r).toEqual({
      status: 409,
      body: {
        error: "ocupada",
        fields: { llegada: "ocupada" },
        choques: [
          { origen: "manual", tipoAirbnb: null, primera: "2032-06-12", ultima: "2032-06-13", noches: 2, propuesta: null },
          { origen: "airbnb", tipoAirbnb: "reserva", primera: "2032-06-15", ultima: "2032-06-15", noches: 1, propuesta: null },
        ],
      },
    });
  });

  it("validation errors come first: 400 grupo required over the block", async () => {
    expect(await leer(await handlePropuestaCreate(post("/panel/propuestas/crear", cuerpo({ grupo: "" })), dev(), deps))).toEqual({
      status: 400,
      body: { error: "validation", fields: { grupo: "required" } },
    });
    const id = await seedPropuesta("Previa", "2032-06-01", "2032-06-03");
    expect((await handlePropuestaUpdate(post(`/panel/propuestas/${id}`, cuerpo({ personas: "" })), String(id), dev(), deps)).status).toBe(400);
  });

  it("save over a block → 409, nothing changed; an unknown id over a block → 404", async () => {
    const id = await seedPropuesta("Libre", "2032-06-01", "2032-06-03");
    const before = await fila(id);
    expect(await leer(await handlePropuestaUpdate(post(`/panel/propuestas/${id}`, cuerpo()), String(id), dev(), deps))).toEqual({
      status: 409,
      body: { error: "ocupada", fields: { llegada: "ocupada" }, choques: [MANUAL] },
    });
    expect(await fila(id)).toEqual(before);
    expect((await handlePropuestaUpdate(post("/panel/propuestas/999999", cuerpo()), "999999", dev(), deps)).status).toBe(404);
  });

  it("saving a confirmed proposal over its own block and Airbnb's echo of it is allowed", async () => {
    const id = await seedPropuesta("Confirmada", "2032-06-20", "2032-06-23", { confirmada: true });
    await seedBloqueo("airbnb", "2032-06-20", "2032-06-23", { tipo_airbnb: "no_disponible" });
    const r = await handlePropuestaUpdate(post(`/panel/propuestas/${id}`, cuerpo({ grupo: "Nuevo grupo", llegada: "2032-06-20", salida: "2032-06-23" })), String(id), dev(), deps);
    expect(r.status).toBe(200);
    expect((await fila(id))?.["grupo"]).toBe("Nuevo grupo");
  });

  it("confirm is refused when another confirmed proposal holds the nights; B stays unconfirmed with no block", async () => {
    const a = await seedPropuesta("Familia Norte", "2032-06-24", "2032-06-27", { confirmada: true });
    const b = await seedPropuesta("Grupo B", "2032-06-26", "2032-06-28");
    const r = await leer(await handlePropuestaConfirmada(post(`/panel/propuestas/${b}/confirmada`, { confirmada: true }), String(b), dev(), deps));
    expect(r).toEqual({
      status: 409,
      body: {
        error: "ocupada",
        fields: { fechas: "ocupada" },
        choques: [{ origen: "propuesta", tipoAirbnb: null, primera: "2032-06-26", ultima: "2032-06-26", noches: 1, propuesta: { id: a, grupo: "Familia Norte" } }],
      },
    });
    expect((await fila(b))?.["confirmada"]).toBe(0);
    expect((await fresh.db.prepare("SELECT COUNT(*) AS n FROM bloqueos WHERE propuesta_id = ?").bind(b).first<{ n: number }>())?.n).toBe(0);
    // Re-confirming A (its own block and nights) is still 200; unconfirming A is never refused.
    expect((await handlePropuestaConfirmada(post(`/panel/propuestas/${a}/confirmada`, { confirmada: true }), String(a), dev(), deps)).status).toBe(200);
    const sobreManual = await seedPropuesta("Sobre manual", "2032-06-09", "2032-06-12");
    expect((await handlePropuestaConfirmada(post(`/panel/propuestas/${sobreManual}/confirmada`, { confirmada: false }), String(sobreManual), dev(), deps)).status).toBe(200);
  });

  it("confirm keeps its 404 and dateless 400 before any occupancy check", async () => {
    const sin = await seedPropuesta("Sin fechas", null, null);
    expect(await leer(await handlePropuestaConfirmada(post(`/panel/propuestas/${sin}/confirmada`, { confirmada: true }), String(sin), dev(), deps))).toEqual({
      status: 400,
      body: { error: "validation", fields: { fechas: "required" } },
    });
    expect((await handlePropuestaConfirmada(post("/panel/propuestas/999999/confirmada", { confirmada: true }), "999999", dev(), deps)).status).toBe(404);
  });

  it("reactivate is refused (activa stays 0); deactivate and duplicate are not", async () => {
    const id = await seedPropuesta("Inactiva", "2032-06-08", "2032-06-12", { activa: false });
    expect(await leer(await handlePropuestaActiva(post(`/panel/propuestas/${id}/activa`, { activa: true }), String(id), dev(), deps))).toEqual({
      status: 409,
      body: { error: "ocupada", fields: { fechas: "ocupada" }, choques: [MANUAL] },
    });
    expect((await fila(id))?.["activa"]).toBe(0);
    expect(await leer(await handlePropuestaActiva(post(`/panel/propuestas/${id}/activa`, { activa: false }), String(id), dev(), deps))).toEqual({
      status: 200,
      body: { id, activa: false },
    });
    const dup = await handlePropuestaDuplicate(post(`/panel/propuestas/${id}/duplicar`, {}), String(id), dev(), deps);
    expect(dup.status).toBe(200);
    const copia = ((await dup.json()) as { id: number }).id;
    expect(await count("id = ?", copia)).toBe(1);
    // A dateless proposal reactivates without a check; an unknown id is 404.
    const sin = await seedPropuesta("Sin fechas", null, null, { activa: false });
    expect((await handlePropuestaActiva(post(`/panel/propuestas/${sin}/activa`, { activa: true }), String(sin), dev(), deps)).status).toBe(200);
    expect((await handlePropuestaActiva(post("/panel/propuestas/999999/activa", { activa: true }), "999999", dev(), deps)).status).toBe(404);
  });

  it("activa:true on an already active proposal is a no-op 200, never a 409 (review fix)", async () => {
    const id = await seedPropuesta("Ya activa", "2032-06-08", "2032-06-12");
    const before = await fila(id);
    expect(await leer(await handlePropuestaActiva(post(`/panel/propuestas/${id}/activa`, { activa: true }), String(id), dev(), deps))).toEqual({
      status: 200,
      body: { id, activa: true },
    });
    expect((await fila(id))?.["activa"]).toBe(before?.["activa"]);
  });

  it("reactivating a confirmed proposal over its own block is allowed", async () => {
    const id = await seedPropuesta("Propia", "2032-06-20", "2032-06-23", { confirmada: true, activa: false });
    expect(await leer(await handlePropuestaActiva(post(`/panel/propuestas/${id}/activa`, { activa: true }), String(id), dev(), deps))).toEqual({
      status: 200,
      body: { id, activa: true },
    });
  });
});
