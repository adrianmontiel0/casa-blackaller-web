// @not-prod-safe — inserts (and deletes its own) rows in the test-only local D1 (.wrangler/state-test); never a deployed DB.
// inquiry-api "D1 persistence with Drizzle" (task 5.1): the drizzle-kit migration, applied by
// wrangler to a fresh local D1, creates exactly the designed solicitudes / propuestas tables.
// Admin panel (task adm-1.1, design D-1, D-17): migration 0001 adds bloqueos, liberaciones, ajustes
// (+ singleton seed), resenas, resena_traducciones and propuestas.confirmada, and is additive only.
// Proposal document / deposit (change propuesta-documento-anticipo, task 1.1, design D-2): migration
// 0002 adds propuestas.anticipo_pct (NOT NULL DEFAULT 50) and propuestas.saldo_fecha (nullable).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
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
  it("has exactly the 16 designed columns including the optional departure", async () => {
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
      "salida_id",
    ]);
    const by = Object.fromEntries(cols.map((c) => [c.name, c]));
    expect(by["id"]?.pk).toBe(1);
    expect(by["huespedes"]?.type.toLowerCase()).toBe("integer");
    expect(by["salida_id"]?.type.toLowerCase()).toBe("integer");
    for (const nullable of ["telefono", "huespedes", "paquete", "propuesta_slug", "mensaje", "correo_error", "salida_id"]) {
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

  it("has the three listing indexes and both commercial reference indexes", async () => {
    const indexes = (await d1.db.prepare("PRAGMA index_list(solicitudes)").all<{ name: string }>()).results;
    const shapes: string[] = [];
    for (const { name } of indexes) {
      if (name.startsWith("sqlite_autoindex")) continue;
      const info = (await d1.db.prepare(`PRAGMA index_info(${name})`).all<{ name: string }>()).results;
      shapes.push(info.map((c) => c.name).join(","));
    }
    expect(shapes.sort()).toEqual(["creado_en", "estado,creado_en", "origen,creado_en", "paquete", "salida_id"]);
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
      "confirmada",
      "anticipo_pct",
      "saldo_fecha",
    ]);
    const confirmada = cols.find((c) => c.name === "confirmada");
    expect(confirmada?.notnull).toBe(1);
    expect(confirmada?.type.toLowerCase()).toBe("integer");
    const anticipo = cols.find((c) => c.name === "anticipo_pct");
    expect(anticipo?.notnull).toBe(1);
    expect(anticipo?.type.toLowerCase()).toBe("integer");
    expect(anticipo?.dflt_value).toBe("50");
    const saldo = cols.find((c) => c.name === "saldo_fecha");
    expect(saldo?.notnull).toBe(0);
    expect(saldo?.type.toLowerCase()).toBe("text");
    await d1.db
      .prepare("INSERT INTO propuestas (slug, idioma, creado_en, actualizado_en) VALUES (?, 'es', ?, ?)")
      .bind("schema-activa-default-000001", "2026-11-27T19:00:00.000Z", "2026-11-27T19:00:00.000Z")
      .run();
    const stored = await d1.db
      .prepare("SELECT activa, confirmada, grupo, anticipo_pct, saldo_fecha FROM propuestas WHERE slug = ?")
      .bind("schema-activa-default-000001")
      .first<{ activa: number; confirmada: number; grupo: string | null; anticipo_pct: number; saldo_fecha: string | null }>();
    expect(stored).toEqual({ activa: 1, confirmada: 0, grupo: null, anticipo_pct: 50, saldo_fecha: null });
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

// --- Admin panel tables (task adm-1.1, design D-1 / D-17) -------------------------------------

type IndexShape = { name: string; unique: number; cols: string };
async function indexShapes(table: string): Promise<IndexShape[]> {
  const list = (await d1.db.prepare(`PRAGMA index_list(${table})`).all<{ name: string; unique: number; origin: string }>()).results;
  const out: IndexShape[] = [];
  for (const { name, unique } of list) {
    const info = (await d1.db.prepare(`PRAGMA index_info(${name})`).all<{ name: string }>()).results;
    out.push({ name, unique, cols: info.map((c) => c.name).join(",") });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
const named = (shapes: IndexShape[]) => shapes.filter((i) => !i.name.startsWith("sqlite_autoindex"));
const STAMP = "2026-11-30T12:00:00.000Z";
const run = (query: string, ...binds: unknown[]) => d1.db.prepare(query).bind(...binds).run();

describe("bloqueos", () => {
  // 1990 dates: no other test file reads them; every row inserted here is deleted at the end.
  const ins = (cols: Record<string, unknown>) => {
    const row = { llegada: "1990-01-10", salida: "1990-01-12", creado_en: STAMP, actualizado_en: STAMP, ...cols };
    const keys = Object.keys(row);
    return run(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`, ...Object.values(row));
  };
  afterAll(async () => {
    await d1.db.prepare("DELETE FROM bloqueos WHERE llegada LIKE '1990-%'").run();
  });

  it("has exactly the designed columns and indexes", async () => {
    const cols = await columns("bloqueos");
    expect(cols.map((c) => c.name)).toEqual(["id", "origen", "llegada", "salida", "nota", "uid", "propuesta_id", "tipo_airbnb", "creado_en", "actualizado_en"]);
    const by = Object.fromEntries(cols.map((c) => [c.name, c]));
    expect(by["id"]?.pk).toBe(1);
    for (const n of ["nota", "uid", "propuesta_id", "tipo_airbnb"]) expect(by[n]?.notnull, n).toBe(0);
    for (const n of ["origen", "llegada", "salida", "creado_en", "actualizado_en"]) expect(by[n]?.notnull, n).toBe(1);
    expect(by["propuesta_id"]?.type.toLowerCase()).toBe("integer");
    expect(named(await indexShapes("bloqueos"))).toEqual([
      { name: "bloqueos_llegada_salida_idx", unique: 0, cols: "llegada,salida" },
      { name: "bloqueos_origen_idx", unique: 0, cols: "origen" },
      { name: "bloqueos_propuesta_id_unique", unique: 1, cols: "propuesta_id" },
    ]);
  });

  it("accepts the three valid shapes and enforces every CHECK and the UNIQUE propuesta_id", async () => {
    await ins({ origen: "manual", nota: "nota" });
    await ins({ origen: "airbnb", tipo_airbnb: "no_disponible", uid: "u@airbnb.com" });
    await ins({ origen: "airbnb", tipo_airbnb: "reserva" });
    await ins({ origen: "propuesta", propuesta_id: 990001 });
    await expect(ins({ origen: "otro" })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "manual", salida: "1990-01-10" })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "manual", salida: "1990-01-09" })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "propuesta" })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "manual", propuesta_id: 990002 })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "airbnb" })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "manual", tipo_airbnb: "reserva" })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "airbnb", tipo_airbnb: "x" })).rejects.toThrow(/CHECK/i);
    await expect(ins({ origen: "propuesta", propuesta_id: 990001 })).rejects.toThrow(/UNIQUE/i);
  });
});

describe("liberaciones", () => {
  it("has exactly the designed columns, the salida index and the range CHECK", async () => {
    expect((await columns("liberaciones")).map((c) => [c.name, c.notnull])).toEqual([
      ["id", 1],
      ["llegada", 1],
      ["salida", 1],
      ["creado_en", 1],
    ]);
    expect(named(await indexShapes("liberaciones"))).toEqual([{ name: "liberaciones_salida_idx", unique: 0, cols: "salida" }]);
    await expect(run("INSERT INTO liberaciones (llegada, salida, creado_en) VALUES ('1990-02-02', '1990-02-02', ?)", STAMP)).rejects.toThrow(/CHECK/i);
  });
});

describe("ajustes", () => {
  it("has exactly the designed columns", async () => {
    const cols = await columns("ajustes");
    expect(cols.map((c) => c.name)).toEqual([
      "id",
      "ical_import_url",
      "ical_export_token",
      "sync_ultima_en",
      "sync_ultimo_resultado",
      "sync_ultimo_detalle",
      "sync_ultimos_eventos",
      "airbnb_calificacion",
      "airbnb_resenas",
      "airbnb_url",
      "sello_superanfitrion",
      "sello_luxe",
      "actualizado_en",
      "pago_banco",
      "pago_beneficiario",
      "pago_clabe",
      "pago_whatsapp",
      "traslado_lap",
      "traslado_sjd",
      "traslado_lto",
      "ubicacion_url",
      "ubicacion_indicaciones",
      "airbnb_resenas_url",
      "vrbo_url",
      "vrbo_resenas_url",
      "vrbo_calificacion",
      "vrbo_resenas",
    ]);
    const by = Object.fromEntries(cols.map((c) => [c.name, c]));
    for (const n of ["ical_export_token", "sello_superanfitrion", "sello_luxe", "actualizado_en"]) expect(by[n]?.notnull, n).toBe(1);
    for (const n of ["ical_import_url", "sync_ultima_en", "sync_ultimo_resultado", "sync_ultimo_detalle", "sync_ultimos_eventos", "airbnb_calificacion", "airbnb_resenas", "airbnb_url", "pago_banco", "pago_beneficiario", "pago_clabe", "pago_whatsapp", "traslado_lap", "traslado_sjd", "traslado_lto", "ubicacion_url", "ubicacion_indicaciones", "airbnb_resenas_url", "vrbo_url", "vrbo_resenas_url", "vrbo_calificacion", "vrbo_resenas"])
      expect(by[n]?.notnull, n).toBe(0);
  });

  it("holds the seeded singleton with a 48-hex export token", async () => {
    const rows = (await d1.db.prepare("SELECT * FROM ajustes").all<Record<string, unknown>>()).results;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 1, sello_superanfitrion: 0, sello_luxe: 0 });
    expect(rows[0]?.["ical_export_token"]).toMatch(/^[0-9a-f]{48}$/);
    expect(rows[0]?.["actualizado_en"]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it("refuses a second row and out-of-domain values", async () => {
    await expect(run("INSERT INTO ajustes (id, ical_export_token, actualizado_en) VALUES (2, 'x', ?)", STAMP)).rejects.toThrow(/CHECK/i);
    await expect(run("UPDATE ajustes SET sync_ultimo_resultado = 'x' WHERE id = 1")).rejects.toThrow(/CHECK/i);
    await expect(run("UPDATE ajustes SET airbnb_calificacion = 501 WHERE id = 1")).rejects.toThrow(/CHECK/i);
    await expect(run("UPDATE ajustes SET airbnb_calificacion = -1 WHERE id = 1")).rejects.toThrow(/CHECK/i);
    await expect(run("UPDATE ajustes SET airbnb_resenas = -1 WHERE id = 1")).rejects.toThrow(/CHECK/i);
  });
});

describe("resenas and resena_traducciones", () => {
  afterAll(async () => {
    await d1.db.batch([
      d1.db.prepare("DELETE FROM resena_traducciones WHERE resena_id IN (SELECT id FROM resenas WHERE nombre = 'Schema Prueba')"),
      d1.db.prepare("DELETE FROM resenas WHERE nombre = 'Schema Prueba'"),
    ]);
  });

  it("has exactly the designed columns, defaults and indexes", async () => {
    const cols = await columns("resenas");
    expect(cols.map((c) => c.name)).toEqual(["id", "nombre", "fecha", "texto", "idioma_original", "visible", "orden", "creado_en", "actualizado_en", "plataforma", "iniciales", "url"]);
    for (const c of cols) if (c.name !== "id") expect(c.notnull, c.name).toBe(["plataforma", "iniciales", "url"].includes(c.name) ? 0 : 1);
    expect(named(await indexShapes("resenas"))).toEqual([{ name: "resenas_visible_orden_idx", unique: 0, cols: "visible,orden" }]);

    const tr = await columns("resena_traducciones");
    expect(tr.map((c) => [c.name, c.notnull, c.pk])).toEqual([
      ["resena_id", 1, 1],
      ["idioma", 1, 2],
      ["texto", 0, 0],
      ["estado", 1, 0],
      ["actualizado_en", 1, 0],
    ]);
  });

  it("defaults visible to 1 and enforces the language, state and composite-key rules", async () => {
    const { meta } = await run(
      "INSERT INTO resenas (nombre, fecha, texto, idioma_original, orden, creado_en, actualizado_en) VALUES ('Schema Prueba', '2026-10', 't', 'otro', 1, ?, ?)",
      STAMP,
      STAMP,
    );
    const id = Number(meta["last_row_id"]);
    expect((await d1.db.prepare("SELECT visible FROM resenas WHERE id = ?").bind(id).first<{ visible: number }>())?.visible).toBe(1);
    await expect(
      run("INSERT INTO resenas (nombre, fecha, texto, idioma_original, orden, creado_en, actualizado_en) VALUES ('Schema Prueba', '2026-10', 't', 'pt', 1, ?, ?)", STAMP, STAMP),
    ).rejects.toThrow(/CHECK/i);
    const tr = (idioma: string, estado: string) =>
      run("INSERT INTO resena_traducciones (resena_id, idioma, texto, estado, actualizado_en) VALUES (?, ?, NULL, ?, ?)", id, idioma, estado, STAMP);
    await tr("es", "pendiente");
    await expect(tr("otro", "pendiente")).rejects.toThrow(/CHECK/i);
    await expect(tr("en", "x")).rejects.toThrow(/CHECK/i);
    await expect(tr("es", "revisada")).rejects.toThrow(/UNIQUE|PRIMARY/i);
  });
});

describe("migration 0001 SQL shape (additive only, one statement per chunk)", () => {
  const dir = path.resolve(import.meta.dirname, "../../migrations");
  const files = readdirSync(dir).filter((f) => /^0001_.*\.sql$/.test(f));
  const chunks = () =>
    readFileSync(path.join(dir, files[0] ?? ""), "utf8")
      .split("--> statement-breakpoint")
      .map((c) => c.trim())
      .filter((c) => c !== "");

  it("exists exactly once", () => {
    expect(files).toHaveLength(1);
  });

  it("holds only CREATE TABLE / CREATE (UNIQUE) INDEX / ALTER TABLE `propuestas` ADD / the ajustes seed", () => {
    const sql = readFileSync(path.join(dir, files[0] ?? ""), "utf8");
    expect(sql).not.toMatch(/__new_/);
    expect(sql).not.toMatch(/\bDROP\b/i);
    expect(sql).not.toMatch(/\bPRAGMA\b/i);
    for (const chunk of chunks()) {
      expect(chunk, chunk).toMatch(/^(CREATE TABLE `|CREATE INDEX `|CREATE UNIQUE INDEX `|ALTER TABLE `propuestas` ADD `|INSERT INTO ajustes )/);
    }
  });

  it("has exactly one statement per chunk, the seed last and alone", () => {
    const all = chunks();
    for (const chunk of all) {
      // One statement: at most one `;`, and only as the final character.
      const body = chunk.replace(/'[^']*'/g, "''");
      expect(body.replace(/;\s*$/, ""), chunk).not.toContain(";");
    }
    const last = all.at(-1) ?? "";
    expect(last).toMatch(/^INSERT INTO ajustes \(id, ical_export_token, actualizado_en\) VALUES \(1, lower\(hex\(randomblob\(24\)\)\), strftime\('%Y-%m-%dT%H:%M:%fZ','now'\)\);$/);
    expect(all.filter((c) => c.startsWith("INSERT"))).toHaveLength(1);
  });
});
