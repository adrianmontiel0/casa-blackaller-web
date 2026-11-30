// @prod-safe — runs only against the test-only local D1 (.wrangler/state-test); never a deployed DB.
// inquiry-api "D1 persistence with Drizzle" (task 5.1): the drizzle-kit migration, applied by
// wrangler to a fresh local D1, creates exactly the designed solicitudes / propuestas tables.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getTestD1, type TestD1 } from "./setup/d1";

type Column = { cid: number; name: string; type: string; notnull: number; dflt_value: string | null; pk: number };

let d1: TestD1;
beforeAll(async () => {
  d1 = await getTestD1();
});
afterAll(async () => {
  await d1?.dispose();
});

const columns = async (table: string) => (await d1.db.prepare(`PRAGMA table_info(${table})`).all<Column>()).results;

const base = (id: string) => ({
  id,
  creado_en: "2026-11-27T19:00:00.000Z",
  origen: "reservar",
  idioma: "es",
  nombre: "Ana Prueba",
  correo: "delivered@resend.dev",
  llegada: "2027-03-10",
  salida: "2027-03-14",
});

async function insert(row: Record<string, unknown>) {
  const keys = Object.keys(row);
  await d1.db
    .prepare(`INSERT INTO solicitudes (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`)
    .bind(...Object.values(row))
    .run();
}

describe("solicitudes", () => {
  it("has exactly the 15 designed columns", async () => {
    const cols = await columns("solicitudes");
    expect(cols.map((c) => c.name)).toEqual([
      "id",
      "creado_en",
      "origen",
      "idioma",
      "nombre",
      "correo",
      "telefono",
      "llegada",
      "salida",
      "huespedes",
      "paquete",
      "propuesta_slug",
      "mensaje",
      "estado",
      "correo_error",
    ]);
    const by = Object.fromEntries(cols.map((c) => [c.name, c]));
    expect(by["id"]?.pk).toBe(1);
    expect(by["huespedes"]?.type.toLowerCase()).toBe("integer");
    for (const nullable of ["telefono", "huespedes", "paquete", "propuesta_slug", "mensaje", "correo_error"]) {
      expect(by[nullable]?.notnull, nullable).toBe(0);
    }
    for (const required of ["creado_en", "origen", "idioma", "nombre", "correo", "llegada", "salida", "estado"]) {
      expect(by[required]?.notnull, required).toBe(1);
    }
    expect(by["estado"]?.dflt_value).toBe("'nueva'");
  });

  it("stores estado 'nueva' when the insert omits it", async () => {
    await insert(base("schema-default-estado-0001"));
    const row = await d1.db
      .prepare("SELECT estado, correo_error, huespedes FROM solicitudes WHERE id = ?")
      .bind("schema-default-estado-0001")
      .first<{ estado: string; correo_error: string | null; huespedes: number | null }>();
    expect(row).toEqual({ estado: "nueva", correo_error: null, huespedes: null });
  });

  it("rejects values outside the estado, idioma and origen CHECK lists", async () => {
    await expect(insert({ ...base("schema-check-estado-00001"), estado: "inventada" })).rejects.toThrow(/CHECK/i);
    await expect(insert({ ...base("schema-check-idioma-00001"), idioma: "pt" })).rejects.toThrow(/CHECK/i);
    await expect(insert({ ...base("schema-check-origen-00001"), origen: "otro" })).rejects.toThrow(/CHECK/i);
  });

  it("has the three listing indexes", async () => {
    const indexes = (await d1.db.prepare("PRAGMA index_list(solicitudes)").all<{ name: string }>()).results;
    const shapes: string[] = [];
    for (const { name } of indexes) {
      if (name.startsWith("sqlite_autoindex")) continue;
      const info = (await d1.db.prepare(`PRAGMA index_info(${name})`).all<{ name: string }>()).results;
      shapes.push(info.map((c) => c.name).join(","));
    }
    expect(shapes.sort()).toEqual(["creado_en", "estado,creado_en", "origen,creado_en"]);
  });
});

describe("propuestas", () => {
  it("has the R07 columns, a unique slug and activa defaulting to 1", async () => {
    const cols = await columns("propuestas");
    expect(cols.map((c) => c.name)).toEqual([
      "id",
      "slug",
      "idioma",
      "grupo",
      "fechas",
      "personas",
      "noches",
      "itinerario",
      "conceptos",
      "total",
      "incluye",
      "no_incluye",
      "vigente_hasta",
      "creado_en",
      "actualizado_en",
      "activa",
    ]);
    await d1.db
      .prepare("INSERT INTO propuestas (slug, idioma, creado_en, actualizado_en) VALUES (?, 'es', ?, ?)")
      .bind("schema-activa-default-000001", "2026-11-27T19:00:00.000Z", "2026-11-27T19:00:00.000Z")
      .run();
    const stored = await d1.db
      .prepare("SELECT activa, grupo FROM propuestas WHERE slug = ?")
      .bind("schema-activa-default-000001")
      .first<{ activa: number; grupo: string | null }>();
    expect(stored).toEqual({ activa: 1, grupo: null });
    const unique = (await d1.db.prepare("PRAGMA index_list(propuestas)").all<{ name: string; unique: number }>()).results.filter(
      (i) => i.unique === 1,
    );
    const uniqueCols: string[] = [];
    for (const { name } of unique) {
      const info = (await d1.db.prepare(`PRAGMA index_info(${name})`).all<{ name: string }>()).results;
      uniqueCols.push(info.map((c) => c.name).join(","));
    }
    expect(uniqueCols).toContain("slug");
  });
});
