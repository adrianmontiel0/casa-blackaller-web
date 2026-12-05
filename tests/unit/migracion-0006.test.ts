// @not-prod-safe — applies migrations and writes rows into a throw-away, never-migrated test-only local D1.
// Change paquetes-panel (design D-1, D-3): migration 0006 creates `paquetes` and seeds the six packages
// of the original site, word for word from the four dictionaries, under their original stable keys.
// Same technique as migracion-0005.test.ts: the earlier migrations statement by statement on
// getUnmigratedD1(), rows written that 0006 must keep (a solicitud that stores an original key), then
// 0006, then the checks. A second application of the seed inserts nothing (INSERT OR IGNORE).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionary";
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

const ORIGINALES = {
  agua: ["bautismo-de-buceo", "pecios-y-arrecife", "mar-abierto"],
  tierra: ["sierra-de-la-laguna", "pinturas-rupestres", "volcan-tres-virgenes"],
} as const;

type Fila = Record<string, string | number | null>;

describe("migration 0006 SQL shape", () => {
  it("creates the table and its two indexes, then six seed INSERT OR IGNORE statements", () => {
    const chunks = chunksOf("0006_");
    expect(chunks[0]).toMatch(/^CREATE TABLE `paquetes`/);
    expect(chunks[0]).toContain(`CONSTRAINT "paquetes_mundo_check" CHECK(mundo IN ('agua', 'tierra'))`);
    expect(chunks[1]).toBe("CREATE UNIQUE INDEX `paquetes_clave_unique` ON `paquetes` (`clave`);");
    expect(chunks[2]).toBe("CREATE INDEX `paquetes_mundo_activo_orden_idx` ON `paquetes` (`mundo`,`activo`,`orden`);");
    const seeds = chunks.slice(3);
    expect(seeds).toHaveLength(6);
    for (const s of seeds) expect(s).toMatch(/(^|\n)INSERT OR IGNORE INTO `paquetes`/);
    // No drop, no alter of an existing table: purely additive.
    expect(chunks.join("\n")).not.toMatch(/\b(DROP|ALTER|DELETE|UPDATE)\b/);
  });
});

describe("migration 0006 on a database holding 0000 .. 0005 rows", () => {
  it("keeps every solicitud and seeds the six original packages from the dictionaries", async () => {
    for (const m of ["0000_", "0001_", "0002_", "0003_", "0004_", "0005_"]) await apply(m);
    await d1.db
      .prepare(
        "INSERT INTO solicitudes (id, creado_en, origen, idioma, nombre, correo, llegada, salida, paquete, estado) VALUES " +
          "('migr0006aaaaaaaaaaaaa', '2026-11-01T00:00:00.000Z', 'experiencias-tierra', 'en', 'Prueba', 'p@example.com', '2027-01-10', '2027-01-12', 'pinturas-rupestres', 'nueva')",
      )
      .run();
    const antes = (await d1.db.prepare("SELECT * FROM solicitudes").all<Fila>()).results;

    await apply("0006_");

    expect((await d1.db.prepare("SELECT * FROM solicitudes").all<Fila>()).results).toEqual(antes);
    const filas = (await d1.db.prepare("SELECT * FROM paquetes ORDER BY mundo, orden").all<Fila>()).results;
    expect(filas.map((f) => [f["mundo"], f["orden"], f["clave"]])).toEqual([
      ["agua", 1, "bautismo-de-buceo"],
      ["agua", 2, "pecios-y-arrecife"],
      ["agua", 3, "mar-abierto"],
      ["tierra", 1, "sierra-de-la-laguna"],
      ["tierra", 2, "pinturas-rupestres"],
      ["tierra", 3, "volcan-tres-virgenes"],
    ]);
    for (const f of filas) {
      const mundo = f["mundo"] as "agua" | "tierra";
      const i = ORIGINALES[mundo].indexOf(f["clave"] as never);
      for (const lang of ["es", "en", "fr", "de"] as const) {
        const original = getDictionary(lang).experience[mundo].packages[i];
        expect(f[`nombre_${lang}`], `${f["clave"]} nombre_${lang}`).toBe(original?.title);
        expect(f[`descripcion_${lang}`], `${f["clave"]} descripcion_${lang}`).toBe(original?.text);
        // The details were never captured: NULL, so the public card shows no details line.
        for (const c of ["duracion", "nivel", "incluye"]) expect(f[`${c}_${lang}`], `${c}_${lang}`).toBeNull();
      }
      expect(f["activo"]).toBe(1);
      expect(String(f["creado_en"])).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      expect(f["actualizado_en"]).toBe(f["creado_en"]);
    }
    // The stored request's key resolves to a package of its own world.
    expect(await d1.db.prepare("SELECT p.mundo FROM solicitudes s JOIN paquetes p ON p.clave = s.paquete").first()).toEqual({ mundo: "tierra" });
  });

  it("is idempotent on the seed: re-running the INSERTs writes nothing", async () => {
    for (const chunk of chunksOf("0006_").slice(3)) await d1.db.prepare(chunk).run();
    expect(await d1.db.prepare("SELECT COUNT(*) AS n FROM paquetes").first()).toEqual({ n: 6 });
  });

  it("enforces the world CHECK and the unique key", async () => {
    const insert = (clave: string, mundo: string) =>
      d1.db
        .prepare("INSERT INTO paquetes (clave, mundo, nombre_es, descripcion_es, orden, creado_en, actualizado_en) VALUES (?, ?, 'x', 'y', 9, 'a', 'a')")
        .bind(clave, mundo)
        .run();
    await expect(insert("nuevo-aire", "aire")).rejects.toThrow(/CHECK/);
    await expect(insert("mar-abierto", "agua")).rejects.toThrow(/UNIQUE/);
    expect(await d1.db.prepare("SELECT COUNT(*) AS n FROM paquetes").first()).toEqual({ n: 6 });
  });
});
