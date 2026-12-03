// @not-prod-safe — writes bloqueos and propuestas in this file's own freshly migrated test-only local D1.
// nochesOcupadas (design D-5, RD-F7; task fx-1.2): the pure per-night expansion of the occupancy
// model must answer, for every night n, exactly what the SQL predicate answers for [n, n + 1 day)
// (`hayEmpalme`, src/db/bloqueos.ts) — with no exclusion, with excluirBloqueoId and with
// excluirPropuestaId, including Airbnb echoes inside and partly outside an excluded block.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { bloqueosEntre, hayEmpalme, type Exclusiones } from "@/db/bloqueos";
import { aFilaOcupacion, nochesOcupadas, type FilaOcupacion } from "@/lib/validation/bloqueo";
import { nochesDelMes, sumarDias } from "@/lib/fechas";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

const T0 = "2026-11-01T00:00:00.000Z";
let fresh: TestD1;
let propuestaId: number;
let manualId: number;

const seed = async (origen: string, llegada: string, salida: string, extra: Record<string, unknown> = {}) => {
  const row: Record<string, unknown> = { origen, llegada, salida, creado_en: T0, actualizado_en: T0, ...extra };
  const keys = Object.keys(row);
  return (await fresh.db
    .prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")}) RETURNING id`)
    .bind(...Object.values(row))
    .first<{ id: number }>())!.id;
};

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  await fresh.db.batch([fresh.db.prepare("DELETE FROM bloqueos"), fresh.db.prepare("DELETE FROM liberaciones"), fresh.db.prepare("DELETE FROM propuestas")]);
  propuestaId = (await fresh.db
    .prepare("INSERT INTO propuestas (slug, idioma, fechas, confirmada, creado_en, actualizado_en) VALUES (?, 'es', ?, 1, ?, ?) RETURNING id")
    .bind("nochesOcupadasSlug00001", JSON.stringify({ llegada: "2031-07-15", salida: "2031-07-19" }), T0, T0)
    .first<{ id: number }>())!.id;
  // One month (July 2031) with every origin and both echo shapes.
  manualId = await seed("manual", "2031-07-03", "2031-07-06", { nota: "privada" });
  await seed("airbnb", "2031-07-03", "2031-07-06", { tipo_airbnb: "no_disponible" }); // echo of the manual block, inside it
  await seed("airbnb", "2031-07-08", "2031-07-10", { tipo_airbnb: "reserva" });
  await seed("propuesta", "2031-07-15", "2031-07-19", { propuesta_id: propuestaId });
  await seed("airbnb", "2031-07-14", "2031-07-21", { tipo_airbnb: "no_disponible" }); // echo partly outside the proposal block
  await seed("airbnb", "2031-07-17", "2031-07-18", { tipo_airbnb: "reserva" }); // a real reservation over the proposal
  await seed("airbnb", "2031-07-25", "2031-07-28", { tipo_airbnb: "no_disponible" }); // availability-settings nights
  await seed("manual", "2031-06-28", "2031-07-02"); // starts the month before
  await seed("manual", "2031-07-30", "2031-08-03"); // ends the month after
});
afterAll(async () => {
  await fresh?.dispose();
});

const filasDelMes = async (): Promise<FilaOcupacion[]> => (await bloqueosEntre(getDb(fresh.db), "2031-07-01", "2031-08-01")).map(aFilaOcupacion);

describe("nochesOcupadas equals hayEmpalme night by night", () => {
  const casos: [string, () => Exclusiones][] = [
    ["no exclusion", () => ({})],
    ["excluirBloqueoId", () => ({ excluirBloqueoId: manualId })],
    ["excluirPropuestaId", () => ({ excluirPropuestaId: propuestaId })],
  ];
  for (const [nombre, exclusiones] of casos) {
    it(nombre, async () => {
      const ex = exclusiones();
      const filas = await filasDelMes();
      const ocupadas = nochesOcupadas(filas, "2031-07-01", "2031-08-01", ex);
      const db = getDb(fresh.db);
      for (const n of nochesDelMes("2031-07")) {
        expect(ocupadas.includes(n), `${nombre} ${n}`).toBe(await hayEmpalme(db, n, sumarDias(n, 1), ex));
      }
    });
  }

  it("the expected nights, sorted, inside [desde, hasta) only", async () => {
    const filas = await filasDelMes();
    expect(nochesOcupadas(filas, "2031-07-01", "2031-08-01")).toEqual([
      "2031-07-01",
      "2031-07-03",
      "2031-07-04",
      "2031-07-05",
      "2031-07-08",
      "2031-07-09",
      ...["14", "15", "16", "17", "18", "19", "20"].map((d) => `2031-07-${d}`),
      "2031-07-25",
      "2031-07-26",
      "2031-07-27",
      "2031-07-30",
      "2031-07-31",
    ]);
    expect(nochesOcupadas(filas, "2031-07-04", "2031-07-09")).toEqual(["2031-07-04", "2031-07-05", "2031-07-08"]);
  });

  it("excluding the proposal frees its nights and the echo inside them, not the echo outside nor the reservation", async () => {
    const filas = await filasDelMes();
    const ocupadas = nochesOcupadas(filas, "2031-07-13", "2031-07-22", { excluirPropuestaId: propuestaId });
    expect(ocupadas).toEqual(["2031-07-14", "2031-07-17", "2031-07-19", "2031-07-20"]);
  });

  it("excluding the manual block frees its nights and its echo", async () => {
    const filas = await filasDelMes();
    expect(nochesOcupadas(filas, "2031-07-02", "2031-07-07", { excluirBloqueoId: manualId })).toEqual([]);
  });

  it("an empty range and no rows give no nights", () => {
    expect(nochesOcupadas([], "2031-07-01", "2031-08-01")).toEqual([]);
    expect(nochesOcupadas([{ id: 1, origen: "manual", llegada: "2031-07-01", salida: "2031-07-05", propuestaId: null, tipoAirbnb: null }], "2031-07-03", "2031-07-03")).toEqual([]);
  });
});
