// @not-prod-safe — test-only uninitialized local D1. Reuse migracion-0006's ordered SQL chunks.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { getDb } from "@/db/client";
import { actualizarResena } from "@/db/resenas";
import { leerDatosPublicos } from "@/lib/server/datos-publicos";
import { iniciales } from "@/lib/validation/resena";
import { getUnmigratedD1 } from "./setup/d1";

it.each([
  ["Adrián  Montiel", "A. M."], [" María González ", "M. G."], ["John Smith", "J. S."],
  ["Ana", "A."], ["Ana María de la Cruz", "A. M. D. L. C."], ["A.M.", "A. M."],
  ["A M", "A. M."], ["Élodie 李", "É. 李."], ["Αντώνης Γεωργίου", "Α. Γ."],
])("formats %s without retaining the name", (s, esperado) => {
  expect(iniciales(s)).toBe(esperado);
  expect(iniciales(esperado)).toBe(esperado);
});

it("preserves private records and translations through 0007, then requires confirmation for publication", async () => {
  const { db, dispose } = await getUnmigratedD1();
  try {
    const dir = path.resolve(import.meta.dirname, "../../migrations");
    const run = (sql: string) => db.prepare(sql).run();
    for (const file of readdirSync(dir).filter((f) => /^000[0-7]_.*\.sql$/.test(f)).sort()) {
      if (file.startsWith("0007_")) {
        await run("INSERT INTO resenas (id,nombre,fecha,texto,idioma_original,visible,orden,creado_en,actualizado_en) VALUES (88,'Prueba Privada','2025-01','TEST','es',1,7,'a','a')");
        await run("INSERT INTO resena_traducciones (resena_id,idioma,texto,estado,actualizado_en) VALUES (88,'en','TEST EN','revisada','a')");
        await run("UPDATE ajustes SET airbnb_calificacion=498, airbnb_resenas=10 WHERE id=1");
      }
      for (const sql of readFileSync(path.join(dir, file), "utf8").split("--> statement-breakpoint")) {
        if (sql.trim()) await run(sql.trim());
      }
    }
    const row = () => db.prepare("SELECT nombre, plataforma, iniciales, orden, visible FROM resenas WHERE id=88").first();
    expect(await row()).toEqual({ nombre: "Prueba Privada", plataforma: null, iniciales: null, orden: 7, visible: 1 });
    expect((await leerDatosPublicos(db, "es")).resenas).toEqual([]);
    await expect(run("UPDATE resenas SET plataforma='other'")).rejects.toThrow(/check/i);
    await expect(run("UPDATE ajustes SET vrbo_calificacion=1001")).rejects.toThrow(/check/i);
    await expect(run("UPDATE ajustes SET vrbo_resenas=-1")).rejects.toThrow(/check/i);
    await run("UPDATE ajustes SET vrbo_calificacion=970, vrbo_resenas=1 WHERE id=1");
    const datos = { nombre: "P. X.", fecha: "2025-01", texto: "TEST", idioma_original: "es", plataforma: "vrbo", visible: true, url: "https://www.vrbo.com/123" } as const;
    expect(await actualizarResena(getDb(db), 88, datos, new Date())).toBe("ok");
    expect(await row()).toEqual({ nombre: "Prueba Privada", iniciales: "P. X.", plataforma: "vrbo", orden: 7, visible: 1 });
    const publico = await leerDatosPublicos(db, "en");
    expect(publico.resenas).toEqual([{ id: 88, nombre: "P. X.", plataforma: "vrbo", url: datos.url, texto: "TEST EN", fecha: datos.fecha, idioma: "en", traducidoDe: "es" }]);
    expect(JSON.stringify(publico)).not.toContain("Prueba Privada");
    expect(publico.airbnb).toMatchObject({ calificacionTexto: "4.98", resenas: 10 });
    expect(publico.vrbo).toMatchObject({ calificacionTexto: "9.70", resenas: 1 });
    await run("UPDATE resena_traducciones SET texto='TEST · PRUEBA   privada'");
    expect((await leerDatosPublicos(db, "en")).resenas).toEqual([]);
    await run("UPDATE resenas SET texto='TEST · prueba privada'");
    expect((await leerDatosPublicos(db, "es")).resenas).toEqual([]);
  } finally {
    await dispose();
  }
});
