// @not-prod-safe — writes bloqueos, liberaciones and ajustes in this file's own freshly migrated test-only local D1.
// Occupancy data layer (task adm-1.2, src/db/bloqueos.ts; design D-2, D-4, D-7, D-17) against a REAL
// local D1 (P-07): manual block CRUD, the one overlap predicate with its NULL-safe exclusions and
// Airbnb echo exclusion, the release of freed nights and the URL-guarded sync replacement.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb, type Db } from "@/db/client";
import {
  actualizarBloqueoManual,
  bloqueosEntre,
  borrarBloqueoManual,
  crearBloqueo,
  ejecutarLote,
  exportables,
  hayEmpalme,
  liberarStatements,
  listarLiberaciones,
  listarManuales,
  reemplazarAirbnbStatements,
} from "@/db/bloqueos";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

let fresh: TestD1;
let db: Db;
beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  db = getDb(fresh.db);
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare("UPDATE ajustes SET ical_import_url = NULL WHERE id = 1"),
  ]);
});

const AHORA = new Date("2026-12-01T10:00:00.000Z");
const T0 = "2026-11-01T00:00:00.000Z";

type Fila = { id: number; origen: string; llegada: string; salida: string; nota: string | null; uid: string | null; propuesta_id: number | null; tipo_airbnb: string | null; creado_en: string; actualizado_en: string };

async function seed(origen: "manual" | "airbnb" | "propuesta", llegada: string, salida: string, extra: Partial<Fila> = {}): Promise<number> {
  const row = {
    origen,
    llegada,
    salida,
    nota: null,
    uid: null,
    propuesta_id: null,
    tipo_airbnb: origen === "airbnb" ? "no_disponible" : null,
    creado_en: T0,
    actualizado_en: T0,
    ...extra,
  };
  const keys = Object.keys(row);
  const r = await fresh.db
    .prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`)
    .bind(...Object.values(row))
    .run();
  return Number(r.meta["last_row_id"]);
}
const filas = async (where = "1=1") =>
  (await fresh.db.prepare(`SELECT * FROM bloqueos WHERE ${where} ORDER BY llegada, id`).all<Fila>()).results;
const libs = async () =>
  (await fresh.db.prepare("SELECT llegada, salida FROM liberaciones ORDER BY llegada").all<{ llegada: string; salida: string }>()).results;
const rangos = (rows: { llegada: string; salida: string }[]) => rows.map((x) => `${x.llegada}..${x.salida}`);

describe("manual block CRUD", () => {
  it("creates a block and reports overlap with existing blocks (no exclusion)", async () => {
    const a = await crearBloqueo(db, { llegada: "2031-01-10", salida: "2031-01-14", nota: "Renta WhatsApp – familia López" }, AHORA);
    expect(a.empalme).toBe(false);
    const b = await crearBloqueo(db, { llegada: "2031-01-12", salida: "2031-01-16", nota: null }, AHORA);
    expect(b.empalme).toBe(true);
    const c = await crearBloqueo(db, { llegada: "2031-01-16", salida: "2031-01-18", nota: null }, AHORA);
    expect(c.empalme).toBe(false);
    expect(await filas(`id = ${a.id}`)).toEqual([
      expect.objectContaining({ origen: "manual", llegada: "2031-01-10", salida: "2031-01-14", nota: "Renta WhatsApp – familia López", creado_en: AHORA.toISOString() }),
    ]);
  });

  it("edits and deletes only manual blocks", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14", { nota: "a" });
    const air = await seed("airbnb", "2031-02-10", "2031-02-14", { tipo_airbnb: "reserva" });
    const pro = await seed("propuesta", "2031-02-20", "2031-02-24", { propuesta_id: 77 });
    const nuevo = { llegada: "2031-01-11", salida: "2031-01-15", nota: "b" };
    expect(await actualizarBloqueoManual(db, m, nuevo, AHORA)).toEqual({ resultado: "ok", empalme: false });
    expect(await filas(`id = ${m}`)).toEqual([expect.objectContaining({ llegada: "2031-01-11", salida: "2031-01-15", nota: "b", actualizado_en: AHORA.toISOString() })]);
    expect(await actualizarBloqueoManual(db, air, nuevo, AHORA)).toEqual({ resultado: "read_only" });
    expect(await actualizarBloqueoManual(db, pro, nuevo, AHORA)).toEqual({ resultado: "read_only" });
    expect(await actualizarBloqueoManual(db, 999999, nuevo, AHORA)).toEqual({ resultado: "not_found" });
    expect(await borrarBloqueoManual(db, air, AHORA)).toBe("read_only");
    expect(await borrarBloqueoManual(db, pro, AHORA)).toBe("read_only");
    expect(await borrarBloqueoManual(db, 999999, AHORA)).toBe("not_found");
    expect(await borrarBloqueoManual(db, m, AHORA)).toBe("ok");
    expect(rangos(await filas())).toEqual(["2031-02-10..2031-02-14", "2031-02-20..2031-02-24"]);
  });

  it("an edit's empalme excludes the block itself and its echo, but not a genuine overlap", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-10", "2031-01-14");
    expect(await actualizarBloqueoManual(db, m, { llegada: "2031-01-10", salida: "2031-01-14", nota: "solo nota" }, AHORA)).toEqual({ resultado: "ok", empalme: false });
    await seed("airbnb", "2031-01-14", "2031-01-16", { tipo_airbnb: "reserva" });
    expect(await actualizarBloqueoManual(db, m, { llegada: "2031-01-10", salida: "2031-01-15", nota: null }, AHORA)).toEqual({ resultado: "ok", empalme: true });
  });
});

describe("hayEmpalme (design D-7: NULL-safe exclusions and echo exclusion)", () => {
  it("excludes a block by its id, never another overlapping block", async () => {
    const a = await seed("manual", "2031-01-10", "2031-01-14");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirBloqueoId: a })).toBe(false);
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14")).toBe(true);
    await seed("manual", "2031-01-13", "2031-01-15");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirBloqueoId: a })).toBe(true);
    expect(await hayEmpalme(db, "2031-01-14", "2031-01-20")).toBe(true);
    expect(await hayEmpalme(db, "2031-01-15", "2031-01-20")).toBe(false);
    expect(await hayEmpalme(db, "2031-01-01", "2031-01-10")).toBe(false);
  });

  it("with excluirPropuestaId, manual / reserva / no_disponible nights outside the proposal's block still count", async () => {
    await seed("propuesta", "2031-01-10", "2031-01-14", { propuesta_id: 5 });
    for (const [origen, extra] of [
      ["manual", {}],
      ["airbnb", { tipo_airbnb: "reserva" }],
      ["airbnb", { tipo_airbnb: "no_disponible" }],
    ] as const) {
      const otro = await seed(origen, "2031-01-14", "2031-01-17", extra);
      for (const pid of [999, 5]) {
        expect(await hayEmpalme(db, "2031-01-12", "2031-01-16", { excluirPropuestaId: pid }), `${origen} ${JSON.stringify(extra)} pid ${pid}`).toBe(true);
      }
      await fresh.db.prepare("DELETE FROM bloqueos WHERE id = ?").bind(otro).run();
    }
  });

  it("skips the proposal's own block and its echo, alone or merged, but never an Airbnb reserva", async () => {
    await seed("propuesta", "2031-01-10", "2031-01-14", { propuesta_id: 5 });
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirPropuestaId: 5 })).toBe(false);
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirPropuestaId: 6 })).toBe(true);
    const eco = await seed("airbnb", "2031-01-10", "2031-01-14");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirPropuestaId: 5 })).toBe(false);
    await fresh.db.prepare("DELETE FROM bloqueos WHERE id = ?").bind(eco).run();
    // A merged echo spanning the proposal and an adjacent manual block.
    await seed("manual", "2031-01-14", "2031-01-18");
    await seed("airbnb", "2031-01-10", "2031-01-18");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirPropuestaId: 5 })).toBe(false);
    expect(await hayEmpalme(db, "2031-01-12", "2031-01-16", { excluirPropuestaId: 5 })).toBe(true);
    await fresh.db.prepare("DELETE FROM bloqueos WHERE origen = 'manual'").run();
    expect(await hayEmpalme(db, "2031-01-12", "2031-01-16", { excluirPropuestaId: 5 })).toBe(true);
    await seed("airbnb", "2031-01-11", "2031-01-12", { tipo_airbnb: "reserva" });
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirPropuestaId: 5 })).toBe(true);
  });

  it("an unconfirmed proposal (no block) excludes nothing", async () => {
    await seed("airbnb", "2031-01-10", "2031-01-14");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirPropuestaId: 5 })).toBe(true);
  });

  it("skips a manual block and its echo with excluirBloqueoId", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-10", "2031-01-14");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14", { excluirBloqueoId: m })).toBe(false);
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-15", { excluirBloqueoId: m })).toBe(false);
    await seed("airbnb", "2031-01-14", "2031-01-16");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-15", { excluirBloqueoId: m })).toBe(true);
  });
});

describe("listings", () => {
  it("listarManuales returns only manual blocks overlapping [desde, hasta)", async () => {
    await seed("manual", "2031-02-20", "2031-03-02", { nota: "straddles" });
    await seed("manual", "2031-03-10", "2031-03-12");
    await seed("manual", "2031-05-30", "2031-06-03");
    await seed("manual", "2031-06-01", "2031-06-05", { nota: "outside" });
    await seed("manual", "2031-02-01", "2031-03-01", { nota: "ends on desde" });
    await seed("airbnb", "2031-03-15", "2031-03-18");
    expect(rangos(await listarManuales(db, "2031-03-01", "2031-06-01"))).toEqual(["2031-02-20..2031-03-02", "2031-03-10..2031-03-12", "2031-05-30..2031-06-03"]);
  });

  it("bloqueosEntre, exportables and listarLiberaciones", async () => {
    await seed("manual", "2031-03-10", "2031-03-12");
    await seed("airbnb", "2031-03-11", "2031-03-14");
    await seed("propuesta", "2031-04-01", "2031-04-03", { propuesta_id: 9 });
    await seed("manual", "2031-07-01", "2031-07-02");
    expect((await bloqueosEntre(db, "2031-03-01", "2031-06-01")).map((b) => b.origen)).toEqual(["manual", "airbnb", "propuesta"]);
    expect((await exportables(db)).map((b) => `${b.origen}:${b.llegada}`)).toEqual(["manual:2031-03-10", "propuesta:2031-04-01", "manual:2031-07-01"]);
    await fresh.db.prepare("INSERT INTO liberaciones (llegada, salida, creado_en) VALUES ('2031-03-01', '2031-03-03', ?)").bind(T0).run();
    expect(await listarLiberaciones(db)).toEqual([expect.objectContaining({ llegada: "2031-03-01", salida: "2031-03-03", creado_en: T0 })]);
  });
});

describe("release of freed nights (design D-17 item 2)", () => {
  it("deleting a block records its whole range and deletes the echo inside it", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-11", "2031-01-12");
    expect(await borrarBloqueoManual(db, m, AHORA)).toBe("ok");
    expect(await libs()).toEqual([{ llegada: "2031-01-10", salida: "2031-01-14" }]);
    expect(await filas()).toEqual([]);
    const creado = await fresh.db.prepare("SELECT creado_en FROM liberaciones").first<{ creado_en: string }>();
    expect(creado?.creado_en).toBe(AHORA.toISOString());
  });

  it("shifting 10..14 to 12..16 frees 10..12 only and trims the echo to 12..14, keeping its identity", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-10", "2031-01-14", { uid: "eco@airbnb.com", creado_en: "2026-11-02T00:00:00.000Z", actualizado_en: "2026-11-03T00:00:00.000Z" });
    await actualizarBloqueoManual(db, m, { llegada: "2031-01-12", salida: "2031-01-16", nota: null }, AHORA);
    expect(await libs()).toEqual([{ llegada: "2031-01-10", salida: "2031-01-12" }]);
    expect(await filas("origen = 'airbnb'")).toEqual([
      expect.objectContaining({ llegada: "2031-01-12", salida: "2031-01-14", uid: "eco@airbnb.com", tipo_airbnb: "no_disponible", creado_en: "2026-11-02T00:00:00.000Z", actualizado_en: "2026-11-03T00:00:00.000Z" }),
    ]);
  });

  it("shrinking 10..14 to 11..13 frees both ends", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-10", "2031-01-14");
    await actualizarBloqueoManual(db, m, { llegada: "2031-01-11", salida: "2031-01-13", nota: null }, AHORA);
    expect(rangos(await libs())).toEqual(["2031-01-10..2031-01-11", "2031-01-13..2031-01-14"]);
    expect(rangos(await filas("origen = 'airbnb'"))).toEqual(["2031-01-11..2031-01-13"]);
  });

  it("extending a block or editing only its note frees nothing and keeps the echo", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-10", "2031-01-14");
    await actualizarBloqueoManual(db, m, { llegada: "2031-01-10", salida: "2031-01-14", nota: "solo nota" }, AHORA);
    await actualizarBloqueoManual(db, m, { llegada: "2031-01-10", salida: "2031-01-18", nota: null }, AHORA);
    expect(await libs()).toEqual([]);
    expect(rangos(await filas("origen = 'airbnb'"))).toEqual(["2031-01-10..2031-01-14"]);
  });

  it("trims overlapping not-available rows to their parts outside the freed nights and never touches a reserva", async () => {
    const m = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("airbnb", "2031-01-08", "2031-01-11", { uid: "izq" });
    await seed("airbnb", "2031-01-13", "2031-01-16", { uid: "der" });
    await seed("airbnb", "2031-01-05", "2031-01-20", { uid: "ambos" });
    await seed("airbnb", "2031-01-10", "2031-01-14", { uid: "res", tipo_airbnb: "reserva" });
    expect(await borrarBloqueoManual(db, m, AHORA)).toBe("ok");
    const air = await filas("origen = 'airbnb'");
    expect(air.map((x) => `${x.uid}:${x.llegada}..${x.salida}:${x.tipo_airbnb}`).sort()).toEqual([
      "ambos:2031-01-05..2031-01-10:no_disponible",
      "ambos:2031-01-14..2031-01-20:no_disponible",
      "der:2031-01-14..2031-01-16:no_disponible",
      "izq:2031-01-08..2031-01-10:no_disponible",
      "res:2031-01-10..2031-01-14:reserva",
    ]);
    for (const x of air) expect([x.creado_en, x.actualizado_en]).toEqual([T0, T0]);
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14")).toBe(true); // the reserva
  });

  it("a merged echo over two adjacent blocks: deleting one frees its nights, the other's remainder stays", async () => {
    const a = await seed("manual", "2031-01-10", "2031-01-14");
    await seed("manual", "2031-01-14", "2031-01-18");
    await seed("airbnb", "2031-01-10", "2031-01-18");
    expect(await borrarBloqueoManual(db, a, AHORA)).toBe("ok");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14")).toBe(false);
    expect(rangos(await filas("origen = 'airbnb'"))).toEqual(["2031-01-14..2031-01-18"]);
  });

  it("liberarStatements for a proposal block, composed into a caller's batch", async () => {
    await seed("propuesta", "2031-01-10", "2031-01-14", { propuesta_id: 42 });
    await seed("airbnb", "2031-01-10", "2031-01-14");
    await ejecutarLote(db, [...liberarStatements(db, { propuestaId: 42 }, AHORA)]);
    expect(await libs()).toEqual([{ llegada: "2031-01-10", salida: "2031-01-14" }]);
    expect(rangos(await filas())).toEqual(["2031-01-10..2031-01-14"]); // only the proposal block (the caller deletes it)
    expect((await filas())[0]?.origen).toBe("propuesta");
    // No block for that proposal → every statement is a no-op.
    await ejecutarLote(db, [...liberarStatements(db, { propuestaId: 4242 }, AHORA)]);
    expect(await libs()).toHaveLength(1);
  });
});

describe("reemplazarAirbnbStatements (design D-4 URL guard, D-17 item 3)", () => {
  const URL_A = "https://www.airbnb.com/calendar/ical/1.ics?s=a";
  const URL_B = "https://www.airbnb.com/calendar/ical/2.ics?s=b";
  const eventos = [
    { llegada: "2031-06-01", salida: "2031-06-04", uid: "e1@airbnb.com", tipo: "reserva" as const },
    { llegada: "2031-06-10", salida: "2031-06-12", uid: null, tipo: "no_disponible" as const },
  ];
  async function preparar() {
    await fresh.db.prepare("UPDATE ajustes SET ical_import_url = ? WHERE id = 1").bind(URL_A).run();
    await seed("airbnb", "2031-05-01", "2031-05-03", { uid: "viejo" });
    await seed("manual", "2031-06-20", "2031-06-22");
    const ins = (llegada: string, salida: string) =>
      fresh.db.prepare("INSERT INTO liberaciones (llegada, salida, creado_en) VALUES (?, ?, ?)").bind(llegada, salida, T0).run();
    await ins("2031-05-20", "2031-05-25"); // past (salida <= hoy)
    const termina = Number((await ins("2031-06-10", "2031-06-11")).meta["last_row_id"]);
    await ins("2031-06-15", "2031-06-16"); // in force
    return termina;
  }

  it("replaces the Airbnb rows, purges past and ended liberations when the URL read is still stored", async () => {
    const termina = await preparar();
    await ejecutarLote(db, reemplazarAirbnbStatements(db, eventos, "2031-06-01", URL_A, [termina], AHORA));
    expect((await filas("origen = 'airbnb'")).map((x) => [x.llegada, x.salida, x.uid, x.tipo_airbnb, x.creado_en])).toEqual([
      ["2031-06-01", "2031-06-04", "e1@airbnb.com", "reserva", AHORA.toISOString()],
      ["2031-06-10", "2031-06-12", null, "no_disponible", AHORA.toISOString()],
    ]);
    expect(rangos(await filas("origen = 'manual'"))).toEqual(["2031-06-20..2031-06-22"]);
    expect(rangos(await libs())).toEqual(["2031-06-15..2031-06-16"]);
  });

  it("writes nothing when the URL was replaced or cleared meanwhile", async () => {
    for (const actual of [URL_B, null]) {
      await fresh.db.batch([fresh.db.prepare("DELETE FROM bloqueos"), fresh.db.prepare("DELETE FROM liberaciones")]);
      const termina = await preparar();
      await fresh.db.prepare("UPDATE ajustes SET ical_import_url = ? WHERE id = 1").bind(actual).run();
      const antesB = await filas();
      const antesL = await libs();
      await ejecutarLote(db, reemplazarAirbnbStatements(db, eventos, "2031-06-01", URL_A, [termina], AHORA));
      expect(await filas(), String(actual)).toEqual(antesB);
      expect(await libs(), String(actual)).toEqual(antesL);
    }
  });
});
