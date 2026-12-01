// @not-prod-safe — applies migrations and writes rows into a throw-away, never-migrated test-only local D1.
// Admin panel (task adm-1.1, design D-1, AD-32): migration 0001 is safe on a database that already
// holds 0000 rows, like the remote databases. Applies 0000 statement by statement to the EXISTING
// getUnmigratedD1() (reused unchanged; vitest fileParallelism:false means no other file holds its
// directory meanwhile), seeds representative rows, applies 0001 the same way and checks that
// nothing changed, every proposal is unconfirmed and the ajustes singleton exists once.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getUnmigratedD1, type TestD1 } from "./setup/d1";

const DIR = path.resolve(import.meta.dirname, "../../migrations");
const chunksOf = (prefix: string) => {
  const file = readdirSync(DIR).find((f) => f.startsWith(prefix) && f.endsWith(".sql"));
  if (!file) throw new Error(`no ${prefix}*.sql in migrations/`);
  return readFileSync(path.join(DIR, file), "utf8")
    .split("--> statement-breakpoint")
    .map((c) => c.trim())
    .filter((c) => c !== "");
};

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

const STAMP = "2026-11-30T12:00:00.000Z";
const SOLICITUDES = [
  ["mig0001-solicitud-00001", STAMP, "reservar", "es", "Ana Prueba", "delivered@resend.dev", null, "2027-03-10", "2027-03-14", 4, null, null, "Hola", "nueva", null],
  ["mig0001-solicitud-00002", STAMP, "propuesta", "en", "Bob Test", "delivered@resend.dev", "+52 1", "2027-04-01", "2027-04-03", null, null, "mig0001propuestadated001", null, "respondida", "mock_testing_authorized"],
];
const PROPUESTAS = [
  // dated and active
  ["mig0001propuestadated001", "es", "Grupo Fechado", JSON.stringify({ llegada: "2027-05-01", salida: "2027-05-04" }), 6, 3, "[]", "[]", JSON.stringify({ monto: 100000, moneda: "MXN" }), "inc", "noinc", "2027-04-15", STAMP, STAMP, 1],
  // undated (the parity fixture's shape)
  ["mig0001propuestaundated1", "es", null, null, null, null, null, null, null, null, null, null, STAMP, STAMP, 1],
  // inactive, dated
  ["mig0001propuestainactiv1", "fr", "Grupo Inactivo", JSON.stringify({ llegada: "2027-06-01", salida: "2027-06-02" }), 2, 1, "[]", "[]", null, null, null, null, STAMP, STAMP, 0],
];
const SOL_COLS = "id, creado_en, origen, idioma, nombre, correo, telefono, llegada, salida, huespedes, paquete, propuesta_slug, mensaje, estado, correo_error";
const PRO_COLS = "slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa";
const marks = (n: number) => Array.from({ length: n }, () => "?").join(", ");

describe("migration 0001 on a database holding 0000 rows", () => {
  it("keeps every row, leaves proposals unconfirmed and seeds one ajustes row", async () => {
    await apply("0000_");
    for (const row of SOLICITUDES) await d1.db.prepare(`INSERT INTO solicitudes (${SOL_COLS}) VALUES (${marks(15)})`).bind(...row).run();
    for (const row of PROPUESTAS) await d1.db.prepare(`INSERT INTO propuestas (${PRO_COLS}) VALUES (${marks(15)})`).bind(...row).run();
    const solBefore = (await d1.db.prepare("SELECT * FROM solicitudes ORDER BY id").all()).results;
    const proBefore = (await d1.db.prepare("SELECT * FROM propuestas ORDER BY id").all()).results;
    expect(solBefore).toHaveLength(2);
    expect(proBefore).toHaveLength(3);

    await apply("0001_");

    expect((await d1.db.prepare("SELECT * FROM solicitudes ORDER BY id").all()).results).toEqual(solBefore);
    const proAfter = (await d1.db.prepare("SELECT * FROM propuestas ORDER BY id").all<Record<string, unknown>>()).results;
    const sinConfirmada = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== "confirmada"));
    expect(proAfter.map(sinConfirmada)).toEqual(proBefore);
    expect(proAfter.map((p) => p["confirmada"])).toEqual([0, 0, 0]);

    const ajustes = (await d1.db.prepare("SELECT * FROM ajustes").all<Record<string, unknown>>()).results;
    expect(ajustes).toHaveLength(1);
    expect(ajustes[0]?.["id"]).toBe(1);
    expect(ajustes[0]?.["ical_export_token"]).toMatch(/^[0-9a-f]{48}$/);
    for (const table of ["bloqueos", "liberaciones", "resenas", "resena_traducciones"]) {
      expect((await d1.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>())?.n, table).toBe(0);
    }
  });
});
