// @not-prod-safe — applies migrations and writes rows into a throw-away, never-migrated test-only local D1.
// Stripe payments (change pago-propuesta, design D-9): migration 0004 only creates `pagos_stripe` and
// its two indexes, so it is safe on a database that already holds 0000 .. 0003 rows, like the remote
// databases. Same technique as migracion-0003.test.ts. Also checks the fresh-schema shape: the
// primary key on event_id, the UNIQUE session_id (the webhook's idempotency) and the resultado CHECK.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RESULTADOS_PAGO_STRIPE } from "@/lib/pago";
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
const T = "2026-12-04T12:00:00.000Z";

describe("migration 0004 SQL shape", () => {
  it("is one CREATE TABLE `pagos_stripe` and its two indexes, nothing else", () => {
    const chunks = chunksOf("0004_");
    expect(chunks).toHaveLength(3);
    expect(chunks[0]).toMatch(/^CREATE TABLE `pagos_stripe` \(/);
    expect(chunks[1]).toBe("CREATE UNIQUE INDEX `pagos_stripe_session_id_unique` ON `pagos_stripe` (`session_id`);");
    expect(chunks[2]).toBe("CREATE INDEX `pagos_stripe_propuesta_idx` ON `pagos_stripe` (`propuesta_id`);");
  });
});

describe("migration 0004 on a database holding 0000 .. 0003 rows", () => {
  it("keeps every previous row and adds an empty pagos_stripe with the designed constraints", async () => {
    for (const m of ["0000_", "0001_", "0002_", "0003_"]) await apply(m);
    await d1.db
      .prepare("INSERT INTO propuestas (slug, idioma, fechas, creado_en, actualizado_en, confirmada) VALUES ('migracion0004prueba00001', 'es', ?, ?, ?, 1)")
      .bind(JSON.stringify({ llegada: "2031-01-01", salida: "2031-01-03" }), T, T)
      .run();
    await d1.db.prepare("UPDATE ajustes SET pago_banco = 'Banco de prueba' WHERE id = 1").run();
    const antes = {
      propuestas: (await d1.db.prepare("SELECT * FROM propuestas").all()).results,
      ajustes: (await d1.db.prepare("SELECT * FROM ajustes").all()).results,
    };

    await apply("0004_");

    expect((await d1.db.prepare("SELECT * FROM propuestas").all()).results).toEqual(antes.propuestas);
    expect((await d1.db.prepare("SELECT * FROM ajustes").all()).results).toEqual(antes.ajustes);
    expect((await d1.db.prepare("SELECT COUNT(*) AS n FROM pagos_stripe").first<{ n: number }>())!.n).toBe(0);

    type Column = { name: string; type: string; notnull: number; pk: number };
    const cols = (await d1.db.prepare("PRAGMA table_info(pagos_stripe)").all<Column>()).results.map((c) => [c.name, c.type.toLowerCase(), c.notnull, c.pk]);
    expect(cols).toEqual([
      ["event_id", "text", 1, 1],
      ["session_id", "text", 1, 0],
      ["propuesta_id", "integer", 0, 0],
      ["monto", "integer", 1, 0],
      ["moneda", "text", 1, 0],
      ["resultado", "text", 1, 0],
      ["creado_en", "text", 1, 0],
    ]);

    const ins = (event: string, session: string, resultado: string) =>
      d1.db.prepare("INSERT INTO pagos_stripe (event_id, session_id, propuesta_id, monto, moneda, resultado, creado_en) VALUES (?, ?, 1, 100, 'MXN', ?, ?)").bind(event, session, resultado, T).run();
    for (const [k, r] of RESULTADOS_PAGO_STRIPE.entries()) await ins(`evt_${k}`, `cs_${k}`, r);
    await expect(ins("evt_0", "cs_nuevo", "confirmada")).rejects.toThrow(/UNIQUE|PRIMARY/i);
    await expect(ins("evt_nuevo", "cs_0", "confirmada")).rejects.toThrow(/UNIQUE/i);
    await expect(ins("evt_x", "cs_x", "pagada")).rejects.toThrow(/CHECK/i);
  });
});
