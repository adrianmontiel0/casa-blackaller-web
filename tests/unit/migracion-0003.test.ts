// @not-prod-safe — applies migrations and writes rows into a throw-away, never-migrated test-only local D1.
// Payment data (Run 4 item 8, design D-3): migration 0003 is additive and safe on a database that
// already holds 0000 + 0001 + 0002 rows, like the remote databases. Same technique as
// migracion-0002.test.ts: applies the earlier migrations statement by statement to
// getUnmigratedD1(), fills the ajustes singleton, applies 0003 and checks that every previous value
// is kept and the four new columns read NULL (no invented bank data).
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

type Column = { name: string; type: string; notnull: number; dflt_value: string | null };
const NUEVAS = ["pago_banco", "pago_beneficiario", "pago_clabe", "pago_whatsapp"];

describe("migration 0003 SQL shape", () => {
  it("is exactly the four additive nullable ALTER TABLE `ajustes` ADD statements", () => {
    expect(chunksOf("0003_")).toEqual(NUEVAS.map((c) => `ALTER TABLE \`ajustes\` ADD \`${c}\` text;`));
  });
});

describe("migration 0003 on a database holding 0000 .. 0002 rows", () => {
  it("keeps the ajustes singleton and reads NULL in the four new columns", async () => {
    await apply("0000_");
    await apply("0001_");
    await apply("0002_");
    await d1.db
      .prepare("UPDATE ajustes SET ical_import_url = ?, airbnb_calificacion = 498, airbnb_resenas = 10, sello_luxe = 1 WHERE id = 1")
      .bind("https://www.airbnb.com/calendar/ical/1.ics?s=x")
      .run();
    const before = await d1.db.prepare("SELECT * FROM ajustes").all<Record<string, unknown>>();
    expect(before.results).toHaveLength(1);

    await apply("0003_");

    const after = (await d1.db.prepare("SELECT * FROM ajustes").all<Record<string, unknown>>()).results;
    expect(after).toHaveLength(1);
    const sinPago = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([k]) => !NUEVAS.includes(k)));
    expect(after.map(sinPago)).toEqual(before.results);
    for (const c of NUEVAS) expect(after[0]?.[c], c).toBeNull();

    const cols = (await d1.db.prepare("PRAGMA table_info(ajustes)").all<Column>()).results;
    const by = Object.fromEntries(cols.map((c) => [c.name, c]));
    for (const c of NUEVAS) {
      expect(by[c], c).toMatchObject({ notnull: 0, dflt_value: null });
      expect(by[c]?.type.toLowerCase(), c).toBe("text");
    }
  });
});
