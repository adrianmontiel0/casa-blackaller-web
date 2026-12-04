// @not-prod-safe — writes the ajustes "cómo llegar" columns of a throw-away test-only local D1.
// The house's exact location never leaks (change como-llegar, design D-5, D-6):
//   - ubicacionDePropuesta answers null for a proposal that is not confirmada, inactive or expired,
//     WITHOUT reading D1 (so the page never holds the values), and the values only when confirmada
//     and still public;
//   - the public loader of the home / reservar (leerDatosPublicos) never carries them, in any
//     language, while it does carry the transfer times;
//   - no other source module reads the private columns (a static scan of src/).
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb, type Db } from "@/db/client";
import { leerDatosPublicos } from "@/lib/server/datos-publicos";
import { puedeVerUbicacion, ubicacionDePropuesta } from "@/lib/server/ubicacion";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

const MAPA = "https://www.google.com/maps/place/La+Paz,+B.C.S./@24.1426,-110.3128,15z";
const INDICACIONES = "Texto de prueba\nPortón de prueba";
const AHORA = new Date("2026-12-04T19:00:00.000Z");
const FUTURO = "2033-01-01";
const PASADO = "2026-01-01";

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
  await fresh.db
    .prepare("UPDATE ajustes SET traslado_lap = ?, traslado_sjd = NULL, traslado_lto = ?, ubicacion_url = ?, ubicacion_indicaciones = ? WHERE id = 1")
    .bind("00 min · prueba", "00 h · prueba", MAPA, INDICACIONES)
    .run();
});

/** A Db whose every query throws: proves the guard answers before touching D1. */
const SIN_D1 = new Proxy({}, { get: () => () => { throw new Error("D1 must not be read"); } }) as unknown as Db;

describe("ubicacionDePropuesta", () => {
  const NO_VISIBLES = [
    { confirmada: false, activa: true, vigente_hasta: FUTURO },
    { confirmada: false, activa: true, vigente_hasta: null },
    { confirmada: true, activa: false, vigente_hasta: FUTURO },
    { confirmada: true, activa: true, vigente_hasta: PASADO },
    { confirmada: false, activa: false, vigente_hasta: PASADO },
  ];
  it("is null for a non-confirmed, inactive or expired proposal and never reads D1", async () => {
    for (const p of NO_VISIBLES) {
      expect(puedeVerUbicacion(p, AHORA), JSON.stringify(p)).toBe(false);
      expect(await ubicacionDePropuesta(SIN_D1, p, AHORA), JSON.stringify(p)).toBeNull();
    }
  });
  it("answers the link and the directions for a confirmada proposal that is still public", async () => {
    for (const vigente_hasta of [FUTURO, null]) {
      const p = { confirmada: true, activa: true, vigente_hasta };
      expect(puedeVerUbicacion(p, AHORA)).toBe(true);
      expect(await ubicacionDePropuesta(db, p, AHORA)).toEqual({ mapa: MAPA, indicaciones: INDICACIONES });
    }
  });
  it("is null when nothing was captured, and drops a stored link that is not a valid Google Maps link", async () => {
    const p = { confirmada: true, activa: true, vigente_hasta: FUTURO };
    await fresh.db.prepare("UPDATE ajustes SET ubicacion_url = NULL, ubicacion_indicaciones = NULL WHERE id = 1").run();
    expect(await ubicacionDePropuesta(db, p, AHORA)).toBeNull();
    await fresh.db.prepare("UPDATE ajustes SET ubicacion_url = 'javascript:alert(1)', ubicacion_indicaciones = 'Texto de prueba' WHERE id = 1").run();
    expect(await ubicacionDePropuesta(db, p, AHORA)).toEqual({ mapa: null, indicaciones: "Texto de prueba" });
  });
});

describe("leerDatosPublicos (home and reservar)", () => {
  it("carries the transfer times and never the exact location, in every language", async () => {
    for (const lang of ["es", "en", "fr", "de"] as const) {
      const datos = await leerDatosPublicos(fresh.db, lang);
      expect(datos.traslados, lang).toEqual({ lap: "00 min · prueba", sjd: null, lto: "00 h · prueba" });
      const serializado = JSON.stringify(datos);
      expect(serializado, lang).not.toContain("google.com/maps");
      expect(serializado, lang).not.toContain("Texto de prueba");
      expect(serializado, lang).not.toContain("Portón");
    }
  });
  it("drops a stored time that would not pass validation", async () => {
    await fresh.db.prepare("UPDATE ajustes SET traslado_lap = ? WHERE id = 1").bind("x".repeat(80)).run();
    expect((await leerDatosPublicos(fresh.db, "es")).traslados.lap).toBeNull();
  });
});

describe("static scan: who reads the private columns", () => {
  const RAIZ = path.resolve(import.meta.dirname, "../../src");
  const archivos = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = path.join(dir, f);
      return statSync(p).isDirectory() ? archivos(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
    });
  // The schema (declaration), the panel's setter/getter of its own form, and the guarded reader.
  const PERMITIDOS = ["db/schema.ts", "db/ajustes.ts", "lib/server/panel-ajustes.ts", "lib/server/ubicacion.ts"];
  it("only the schema, the panel module and src/lib/server/ubicacion.ts mention ubicacion_url / ubicacion_indicaciones", () => {
    const usan = archivos(RAIZ)
      .filter((f) => /ubicacion_(url|indicaciones)/.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(RAIZ, f).split(path.sep).join("/"))
      .sort();
    expect(usan).toEqual([...PERMITIDOS].sort());
  });
  it("the home page and the public loader do not import the private reader", () => {
    for (const f of ["app/[lang]/page.tsx", "lib/server/datos-publicos.ts", "app/[lang]/reservar/page.tsx"]) {
      expect(readFileSync(path.join(RAIZ, f), "utf8"), f).not.toMatch(/import[^;]*["'][^"']*ubicacion["']/);
    }
  });
});
