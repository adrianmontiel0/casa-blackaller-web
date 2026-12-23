// @not-prod-safe — real, disposable local D1 instances only.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { getFreshMigratedD1, getUnmigratedD1 } from "./setup/d1";

const dir = join(import.meta.dirname, "../../migrations");
const statements = (file: string) => readFileSync(join(dir, file), "utf8").split("--> statement-breakpoint").map(s => s.trim()).filter(Boolean);

it("upgrades a populated 0007 database without rewriting requests or package content and does not reseed edited seasons", async () => {
  const { db, dispose } = await getUnmigratedD1();
  const run = (sql: string) => db.prepare(sql).run();
  const rows = async (sql: string) => (await db.prepare(sql).all()).results;
  try {
    for (const file of readdirSync(dir).filter(f => /^000[0-7]_.*\.sql$/.test(f)).sort()) {
      for (const sql of statements(file)) await run(sql);
    }
    await run(`INSERT INTO paquetes (clave,mundo,nombre_es,nombre_de,descripcion_es,activo,orden,creado_en,actualizado_en)
      VALUES ('prueba','agua','Prueba','Test','Descripción',0,71,'t','t')`);
    await run(`INSERT INTO solicitudes (id,creado_en,origen,idioma,nombre,correo,llegada,salida,paquete)
      VALUES ('prueba','t','experiencias-agua','de','Test','test@example.org','2028-01-01','2028-01-02','prueba')`);
    const packages = await rows("SELECT * FROM paquetes ORDER BY id");
    const requests = await rows("SELECT * FROM solicitudes");
    expect(packages).toHaveLength(7);
    const migration = statements("0008_temporadas.sql");
    for (const sql of migration) await run(sql);
    expect(await rows("SELECT * FROM paquetes ORDER BY id")).toEqual(packages);
    expect(await rows("SELECT * FROM solicitudes")).toEqual(requests.map(r => ({ ...r, salida_id: null })));
    expect(await rows("SELECT clave,anio,t.estado,t.visible FROM paquete_temporadas t JOIN paquetes p ON p.id=t.paquete_id ORDER BY clave")).toEqual([
      { clave: "pinturas-rupestres", anio: 2027, estado: "por_confirmar", visible: 1 },
      { clave: "sierra-de-la-laguna", anio: null, estado: "proximamente", visible: 1 },
      { clave: "volcan-tres-virgenes", anio: null, estado: "proximamente", visible: 1 },
    ]);
    await run("UPDATE paquete_temporadas SET etiqueta='Prueba', anio=2030, visible=0");
    const seasons = await rows("SELECT * FROM paquete_temporadas ORDER BY id");
    await run(migration.at(-1)!);
    expect(await rows("SELECT * FROM paquete_temporadas ORDER BY id")).toEqual(seasons);
    expect(await rows("SELECT * FROM paquete_salidas")).toEqual([]);
    expect(await rows("PRAGMA foreign_key_check")).toEqual([]);
  } finally {
    await dispose();
  }
});

it("enforces identities, year and foreign keys on a fresh local database", async () => {
  const { db, dispose } = await getFreshMigratedD1();
  const run = (sql: string) => db.prepare(sql).run();
  try {
    const season = await db.prepare("SELECT id FROM paquete_temporadas WHERE anio=2027").first<number>("id");
    expect(season).toBeTypeOf("number");
    const insert = (ref: string) => db.prepare(`INSERT INTO paquete_salidas (temporada_id,inicio,fin,referencia,creado_en,actualizado_en)
      VALUES (?,'2027-12-31','2028-01-01',?,'t','t')`).bind(season, ref).run();
    await insert("");
    await expect(insert(" ")).rejects.toThrow(/UNIQUE/);
    await insert("grupo B");
    await expect(run("UPDATE paquete_salidas SET inicio='2026-12-01'")).rejects.toThrow(/salida_anio/);
    await expect(run("UPDATE paquete_temporadas SET anio=2029 WHERE anio=2027")).rejects.toThrow(/temporada_con_salidas/);
    await expect(run("UPDATE paquete_salidas SET capacidad=1, plazas=2")).rejects.toThrow(/salida_plazas/);
    await expect(run("UPDATE paquete_salidas SET publicar_precio=1")).rejects.toThrow(/salida_precio/);
    await expect(run("DELETE FROM paquete_temporadas WHERE anio=2027")).rejects.toThrow(/FOREIGN KEY/);
    await expect(run("DELETE FROM paquetes WHERE clave='pinturas-rupestres'")).rejects.toThrow(/FOREIGN KEY/);
  } finally {
    await dispose();
  }
});
