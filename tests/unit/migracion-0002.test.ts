// @not-prod-safe — applies migrations and writes rows into a throw-away, never-migrated test-only local D1.
// Proposal deposit (change propuesta-documento-anticipo, task 1.1, design D-2): migration 0002 is
// safe on a database that already holds 0000 + 0001 rows, like the remote databases. Same technique
// as migracion-0001.test.ts: applies 0000 and 0001 statement by statement to getUnmigratedD1(),
// seeds dated / undated / inactive / confirmed proposals, applies 0002 the same way and checks that
// every previous value is kept and each row reads anticipo_pct = 50 and saldo_fecha = NULL.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getUnmigratedD1, type TestD1 } from "./setup/d1";

const DIR = path.resolve(import.meta.dirname, "../../migrations");
const fileOf = (prefix: string) => {
  const files = readdirSync(DIR).filter((f) => f.startsWith(prefix) && f.endsWith(".sql"));
  if (files.length !== 1) throw new Error(`expected one ${prefix}*.sql in migrations/, found ${files.length}`);
  return path.join(DIR, files[0] ?? "");
};
const chunksOf = (prefix: string) =>
  readFileSync(fileOf(prefix), "utf8")
    .split("--> statement-breakpoint")
    .map((c) => c.trim())
    .filter((c) => c !== "");

let d1: TestD1;
beforeAll(async () => {
  d1 = await getUnmigratedD1();
});
afterAll(async () => {
  await d1?.dispose();
});

const apply = async (prefix: string) => {
  for (const chunk of chunksOf(prefix)) await d1.db.prepare(chunk).run();
};

const STAMP = "2026-12-03T12:00:00.000Z";
const PRO_COLS = "slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa, confirmada";
const dia = JSON.stringify([{ titulo: "Llegada", texto: "Cena en la terraza." }]);
const conceptos = JSON.stringify([{ concepto: "Estancia", monto: 1000000, moneda: "MXN" }]);
const total = JSON.stringify({ monto: 1000000, moneda: "MXN" });
const PROPUESTAS = [
  // dated, active, unconfirmed
  ["mig0002propuestadated001", "es", "Grupo Fechado", JSON.stringify({ llegada: "2031-05-01", salida: "2031-05-04" }), 6, 3, dia, conceptos, total, "Hospedaje", "Vuelos", "2031-04-15", STAMP, STAMP, 1, 0],
  // undated (the parity fixture's shape)
  ["mig0002propuestaundated1", "es", null, null, null, null, null, null, null, null, null, null, STAMP, STAMP, 1, 0],
  // inactive, dated, empty itinerary
  ["mig0002propuestainactiv1", "fr", "Grupo Inactivo", JSON.stringify({ llegada: "2031-06-01", salida: "2031-06-02" }), 2, 1, "[]", conceptos, null, null, null, null, STAMP, STAMP, 0, 0],
  // confirmed (with its bloqueos row)
  ["mig0002propuestaconfirm1", "en", "Grupo Confirmado", JSON.stringify({ llegada: "2031-07-10", salida: "2031-07-13" }), 4, 3, dia, conceptos, total, "inc", "noinc", "2031-07-01", STAMP, STAMP, 1, 1],
];
const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");

type Column = { name: string; type: string; notnull: number; dflt_value: string | null };

describe("migration 0002 SQL shape", () => {
  it("is exactly the two additive ALTER TABLE `propuestas` ADD statements", () => {
    expect(chunksOf("0002_")).toEqual([
      "ALTER TABLE `propuestas` ADD `anticipo_pct` integer DEFAULT 50 NOT NULL;",
      "ALTER TABLE `propuestas` ADD `saldo_fecha` text;",
    ]);
  });
});

describe("migration 0002 on a database holding 0000 + 0001 rows", () => {
  it("keeps every row and reads anticipo_pct = 50, saldo_fecha = NULL on each", async () => {
    await apply("0000_");
    await apply("0001_");
    for (const row of PROPUESTAS) await d1.db.prepare(`INSERT INTO propuestas (${PRO_COLS}) VALUES (${marks(16)})`).bind(...row).run();
    const confirmed = await d1.db.prepare("SELECT id FROM propuestas WHERE slug = 'mig0002propuestaconfirm1'").first<{ id: number }>();
    await d1.db
      .prepare("INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en) VALUES ('propuesta', '2031-07-10', '2031-07-13', ?, ?, ?)")
      .bind(confirmed?.id, STAMP, STAMP)
      .run();
    const before = (await d1.db.prepare("SELECT * FROM propuestas ORDER BY id").all<Record<string, unknown>>()).results;
    const bloqueosBefore = (await d1.db.prepare("SELECT * FROM bloqueos ORDER BY id").all()).results;
    expect(before).toHaveLength(4);
    expect(bloqueosBefore).toHaveLength(1);

    await apply("0002_");

    const after = (await d1.db.prepare("SELECT * FROM propuestas ORDER BY id").all<Record<string, unknown>>()).results;
    const sinDeposito = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== "anticipo_pct" && k !== "saldo_fecha"));
    expect(after.map(sinDeposito)).toEqual(before);
    expect(after.map((p) => [p["anticipo_pct"], p["saldo_fecha"]])).toEqual([
      [50, null],
      [50, null],
      [50, null],
      [50, null],
    ]);
    expect((await d1.db.prepare("SELECT * FROM bloqueos ORDER BY id").all()).results).toEqual(bloqueosBefore);

    const cols = (await d1.db.prepare("PRAGMA table_info(propuestas)").all<Column>()).results;
    const by = Object.fromEntries(cols.map((c) => [c.name, c]));
    expect(by["anticipo_pct"]).toMatchObject({ notnull: 1, dflt_value: "50" });
    expect(by["anticipo_pct"]?.type.toLowerCase()).toBe("integer");
    expect(by["saldo_fecha"]).toMatchObject({ notnull: 0, dflt_value: null });
    expect(by["saldo_fecha"]?.type.toLowerCase()).toBe("text");
  });
});
