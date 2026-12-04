// @not-prod-safe — writes propuestas into a freshly migrated test-only local D1.
// propuestas-privadas (task 8.1): validation (pesos in, centavos stored, noches derived, total
// prefilled when the monedas match) and the data access against REAL local D1 (P-07).
// Change propuesta-documento-anticipo (task 1.2, design D-1, D-3): itinerary, incluye and no incluye
// are optional (stored [] / NULL), a present day still needs its title but not its text, and the
// deposit (anticipo_pct, saldo_fecha) is stored, updated and duplicated.
import { inspect } from "node:util";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb, type Db } from "@/db/client";
import { propuestas as propuestasTable } from "@/db/schema";
import {
  isUniqueSlugViolation,
  createPropuesta,
  duplicatePropuesta,
  getPropuestaById,
  getPropuestaBySlug,
  listPropuestas,
  propuestaIdPorSlug,
  propuestaSlugExists,
  setActiva,
  setConfirmada,
  updatePropuesta,
} from "@/db/propuestas";
import { hayEmpalme } from "@/db/bloqueos";
import { isPropuestaPublic, parsePropuesta, todayInMazatlan, type PropuestaData } from "@/lib/validation/propuesta";
import {
  PROPUESTA_MAX_BODY_BYTES,
  handlePropuestaActiva,
  handlePropuestaCreate,
  handlePropuestaDuplicate,
  handlePropuestaUpdate,
} from "@/lib/server/panel-propuestas";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

let fresh: TestD1;
let db: Db;
beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  db = getDb(fresh.db);
});
afterAll(async () => {
  await fresh?.dispose();
});

const SLUG = /^[A-Za-z0-9_-]{24}$/;
const r071 = (over: Record<string, unknown> = {}) => ({
  grupo: "Grupo Prueba",
  idioma: "es",
  llegada: "2027-05-01",
  salida: "2027-05-04",
  personas: 6,
  vigente_hasta: "2027-04-15",
  incluye: "Hospedaje y desayunos",
  no_incluye: "Vuelos",
  itinerario: [1, 2, 3, 4].map((n) => ({ titulo: `Día ${n}`, texto: `Actividades del día ${n}` })),
  conceptos: [1000, 2000, 3000, 4000].map((monto, i) => ({ concepto: `Concepto ${i + 1}`, monto, moneda: "MXN" })),
  ...over,
});
const fieldsOf = (input: unknown) => {
  const r = parsePropuesta(input);
  return r.ok ? {} : r.fields;
};
const dataOf = (input: unknown): PropuestaData => {
  const r = parsePropuesta(input);
  if (!r.ok) throw new Error(JSON.stringify(r.fields));
  return r.data;
};

describe("parsePropuesta", () => {
  it("accepts the R07-1 proposal: noches derived, centavos stored, total prefilled", () => {
    const d = dataOf(r071());
    expect(d).toMatchObject({ grupo: "Grupo Prueba", idioma: "es", fechas: { llegada: "2027-05-01", salida: "2027-05-04" }, personas: 6, noches: 3 });
    expect(d.conceptos.map((c) => c.monto)).toEqual([100000, 200000, 300000, 400000]);
    expect(d.total).toEqual({ monto: 1000000, moneda: "MXN" });
    expect(d.itinerario).toHaveLength(4);
  });

  it("keeps an owner-edited total and accepts pesos with up to 2 decimals", () => {
    expect(dataOf(r071({ total: { monto: 9500, moneda: "MXN" } })).total).toEqual({ monto: 950000, moneda: "MXN" });
    expect(dataOf(r071({ conceptos: [{ concepto: "Cena", monto: "1250.50", moneda: "MXN" }] })).conceptos[0]?.monto).toBe(125050);
  });

  it("requires a total when the conceptos mix currencies", () => {
    const mixed = [
      { concepto: "Casa", monto: 1000, moneda: "MXN" },
      { concepto: "Buceo", monto: 200, moneda: "USD" },
    ];
    expect(fieldsOf(r071({ conceptos: mixed }))).toEqual({ total: "required" });
    expect(dataOf(r071({ conceptos: mixed, total: { monto: 700, moneda: "USD" } })).total).toEqual({ monto: 70000, moneda: "USD" });
  });

  it("reports field errors with dotted paths for rows", () => {
    expect(fieldsOf(r071({ salida: "2027-05-01" }))).toEqual({ salida: "after_llegada" });
    expect(fieldsOf(r071({ conceptos: [{ concepto: "x", monto: -1, moneda: "MXN" }] }))).toHaveProperty(["conceptos.0.monto"]);
    expect(fieldsOf(r071({ conceptos: [{ concepto: "x", monto: "abc", moneda: "MXN" }] }))).toHaveProperty(["conceptos.0.monto"]);
    expect(fieldsOf(r071({ conceptos: [{ concepto: "x", monto: 10.555, moneda: "MXN" }] }))).toHaveProperty(["conceptos.0.monto"]);
    expect(fieldsOf(r071({ conceptos: [{ concepto: "x", monto: 10, moneda: "EUR" }] }))).toHaveProperty(["conceptos.0.moneda"]);
    expect(fieldsOf(r071({ itinerario: [{ titulo: "", texto: "t" }] }))).toHaveProperty(["itinerario.0.titulo"]);
    expect(fieldsOf(r071({ conceptos: [] }))).toHaveProperty("conceptos");
    expect(fieldsOf(r071({ grupo: "  " }))).toHaveProperty("grupo");
    expect(fieldsOf(r071({ idioma: "pt" }))).toHaveProperty("idioma");
    expect(fieldsOf(r071({ vigente_hasta: "2027-02-30" }))).toHaveProperty("vigente_hasta");
    expect(parsePropuesta(null).ok).toBe(false);
  });

  // Editability r1: personas matches the solicitud's huéspedes range (1–24, OQ-11) and a non-integer
  // is "invalid", not "required"; an invalid total amount is reported under total.monto.
  it("accepts personas 1–24 and reports out-of-range, non-integer and empty values distinctly", () => {
    expect(dataOf(r071({ personas: "24" })).personas).toBe(24);
    expect(fieldsOf(r071({ personas: 25 }))).toEqual({ personas: "out_of_range" });
    expect(fieldsOf(r071({ personas: "0" }))).toEqual({ personas: "out_of_range" });
    expect(fieldsOf(r071({ personas: "1.5" }))).toEqual({ personas: "invalid" });
    expect(fieldsOf(r071({ personas: "abc" }))).toEqual({ personas: "invalid" });
    expect(fieldsOf(r071({ personas: "" }))).toEqual({ personas: "required" });
    expect(fieldsOf(r071({ personas: undefined }))).toEqual({ personas: "required" });
  });

  it("accepts zero days and empty incluye / no incluye (item 4): [] and null", () => {
    for (const itinerario of [[], null, undefined]) expect(dataOf(r071({ itinerario })).itinerario, String(itinerario)).toEqual([]);
    const d = dataOf(r071({ itinerario: [], incluye: "", no_incluye: undefined }));
    expect(d).toMatchObject({ itinerario: [], incluye: null, no_incluye: null });
    expect(dataOf(r071({ incluye: "   ", no_incluye: null })).incluye).toBeNull();
    expect(dataOf(r071({ incluye: "  Hospedaje  " })).incluye).toBe("Hospedaje");
    expect(fieldsOf(r071({ incluye: "x".repeat(4001) }))).toEqual({ incluye: "too_long" });
    expect(fieldsOf(r071({ itinerario: "no" }))).toEqual({ itinerario: "invalid" });
    expect(fieldsOf(r071({ itinerario: Array.from({ length: 61 }, (_, i) => ({ titulo: `Día ${i}`, texto: "" })) }))).toEqual({ itinerario: "too_long" });
  });

  it("a present day still needs its title; its text is optional", () => {
    expect(fieldsOf(r071({ itinerario: [{ titulo: "", texto: "Tarde libre." }] }))).toEqual({ "itinerario.0.titulo": "required" });
    expect(dataOf(r071({ itinerario: [{ titulo: "Llegada", texto: "" }] })).itinerario).toEqual([{ titulo: "Llegada", texto: "" }]);
    expect(dataOf(r071({ itinerario: [{ titulo: " Llegada ", texto: "  " }] })).itinerario).toEqual([{ titulo: "Llegada", texto: "" }]);
    expect(dataOf(r071({ itinerario: [{ titulo: "Llegada" }] })).itinerario).toEqual([{ titulo: "Llegada", texto: "" }]);
    expect(fieldsOf(r071({ itinerario: [{ titulo: "Llegada", texto: "x".repeat(4001) }] }))).toEqual({ "itinerario.0.texto": "too_long" });
  });

  it("reads the deposit: 50 % and no date by default", () => {
    expect(dataOf(r071())).toMatchObject({ anticipo_pct: 50, saldo_fecha: null });
    expect(dataOf(r071({ anticipo_pct: "30", saldo_fecha: "2032-07-01" }))).toMatchObject({ anticipo_pct: 30, saldo_fecha: "2032-07-01" });
  });

  it("reports an invalid total amount under total.monto", () => {
    for (const monto of ["1,000", "abc", "10.555", "-5"])
      expect(fieldsOf(r071({ total: { monto, moneda: "MXN" } }))).toEqual({ "total.monto": "invalid" });
  });
});

describe("propuestas data access", () => {
  it("creates a proposal with a 24-char slug and round-trips every column", async () => {
    const now = new Date("2026-11-27T20:00:00.000Z");
    const { id, slug } = await createPropuesta(db, dataOf(r071()), now);
    expect(slug).toMatch(SLUG);
    const p = await getPropuestaById(db, id);
    expect(p).toMatchObject({
      id,
      slug,
      activa: true,
      noches: 3,
      fechas: { llegada: "2027-05-01", salida: "2027-05-04" },
      total: { monto: 1000000, moneda: "MXN" },
      creado_en: now.toISOString(),
      actualizado_en: now.toISOString(),
    });
    expect(p?.itinerario?.[3]).toEqual({ titulo: "Día 4", texto: "Actividades del día 4" });
    const raw = await fresh.db.prepare("SELECT activa, conceptos FROM propuestas WHERE id = ?").bind(id).first<{ activa: number; conceptos: string }>();
    expect(raw?.activa).toBe(1);
    expect(JSON.parse(raw?.conceptos ?? "[]")[0]).toEqual({ concepto: "Concepto 1", monto: 100000, moneda: "MXN" });
  });

  it("has the columns the spec lists by name", async () => {
    const cols = (await fresh.db.prepare("PRAGMA table_info(propuestas)").all<{ name: string }>()).results.map((c) => c.name);
    expect(cols).toEqual([
      "id", "slug", "idioma", "grupo", "fechas", "personas", "noches", "itinerario", "conceptos", "total",
      "incluye", "no_incluye", "vigente_hasta", "creado_en", "actualizado_en", "activa", "confirmada",
      "anticipo_pct", "saldo_fecha",
    ]);
  });

  it("duplicates every field under a new unguessable slug", async () => {
    const { id } = await createPropuesta(db, dataOf(r071({ grupo: "Original" })), new Date("2026-11-20T10:00:00Z"));
    const copy = await duplicatePropuesta(db, id, new Date("2026-11-27T10:00:00Z"));
    expect(copy).not.toBeNull();
    const a = await getPropuestaById(db, id);
    const b = await getPropuestaById(db, copy!.id);
    expect(copy!.slug).toMatch(SLUG);
    expect(copy!.slug).not.toBe(a?.slug);
    const META = ["id", "slug", "creado_en", "actualizado_en", "confirmada"];
    const content = (p: typeof a) => Object.fromEntries(Object.entries(p ?? {}).filter(([k]) => !META.includes(k)));
    expect(Object.keys(content(a))).toHaveLength(14);
    expect(content(b)).toEqual(content(a));
    expect(b?.creado_en).toBe("2026-11-27T10:00:00.000Z");
    expect(await duplicatePropuesta(db, 999999, new Date())).toBeNull();
  });

  it("stores an empty itinerary as [] and empty incluye / no incluye as NULL (item 4)", async () => {
    const { id } = await createPropuesta(db, dataOf(r071({ grupo: "Sin contenido", itinerario: [], incluye: "", no_incluye: undefined })), new Date());
    const raw = await fresh.db.prepare("SELECT itinerario, incluye, no_incluye FROM propuestas WHERE id = ?").bind(id).first();
    expect(raw).toEqual({ itinerario: "[]", incluye: null, no_incluye: null });
    const titled = await createPropuesta(db, dataOf(r071({ itinerario: [{ titulo: "Llegada", texto: "" }] })), new Date());
    const rawDay = await fresh.db.prepare("SELECT itinerario FROM propuestas WHERE id = ?").bind(titled.id).first<{ itinerario: string }>();
    expect(rawDay?.itinerario).toBe('[{"titulo":"Llegada","texto":""}]');
  });

  it("round-trips the deposit on create and update; 100 % stores no saldo date (item 9)", async () => {
    const { id } = await createPropuesta(db, dataOf(r071({ anticipo_pct: 30, saldo_fecha: "2032-07-01" })), new Date());
    const read = async () => fresh.db.prepare("SELECT anticipo_pct, saldo_fecha FROM propuestas WHERE id = ?").bind(id).first();
    expect(await read()).toEqual({ anticipo_pct: 30, saldo_fecha: "2032-07-01" });
    expect(await getPropuestaById(db, id)).toMatchObject({ anticipo_pct: 30, saldo_fecha: "2032-07-01" });
    expect(await updatePropuesta(db, id, dataOf(r071({ anticipo_pct: "100", saldo_fecha: "2032-07-01" })), new Date())).toBe(true);
    expect(await read()).toEqual({ anticipo_pct: 100, saldo_fecha: null });
    expect(await updatePropuesta(db, id, dataOf(r071()), new Date())).toBe(true);
    expect(await read()).toEqual({ anticipo_pct: 50, saldo_fecha: null });
  });

  it("a duplicate copies the deposit and empty content exactly as stored", async () => {
    const { id } = await createPropuesta(
      db,
      dataOf(r071({ grupo: "Plantilla vacía", itinerario: [], incluye: "", no_incluye: "", anticipo_pct: 30, saldo_fecha: "2032-07-01" })),
      new Date(),
    );
    const copy = await duplicatePropuesta(db, id, new Date());
    const raw = await fresh.db.prepare("SELECT itinerario, incluye, no_incluye, anticipo_pct, saldo_fecha FROM propuestas WHERE id = ?").bind(copy!.id).first();
    expect(raw).toEqual({ itinerario: "[]", incluye: null, no_incluye: null, anticipo_pct: 30, saldo_fecha: "2032-07-01" });
    // A legacy row (NULL itinerary, no deposit set) copies as NULL / 50.
    const stamp = new Date().toISOString();
    const legacy = await fresh.db
      .prepare("INSERT INTO propuestas (slug, idioma, grupo, creado_en, actualizado_en) VALUES ('legacy-anticipo-000000001', 'es', 'Antigua', ?, ?)")
      .bind(stamp, stamp)
      .run();
    const legacyCopy = await duplicatePropuesta(db, Number(legacy.meta["last_row_id"]), new Date());
    const rawLegacy = await fresh.db.prepare("SELECT itinerario, incluye, anticipo_pct, saldo_fecha FROM propuestas WHERE id = ?").bind(legacyCopy!.id).first();
    expect(rawLegacy).toEqual({ itinerario: null, incluye: null, anticipo_pct: 50, saldo_fecha: null });
  });

  it("a copy of a confirmed proposal starts unconfirmed, with no block (task adm-1.3)", async () => {
    const { id } = await createPropuesta(db, dataOf(r071({ grupo: "Confirmada original" })), new Date("2026-11-20T10:00:00Z"));
    expect(await setConfirmada(db, id, true, new Date())).toBe("ok");
    const copy = await duplicatePropuesta(db, id, new Date("2026-11-27T10:00:00Z"));
    const b = await getPropuestaById(db, copy!.id);
    expect(b?.confirmada).toBe(false);
    expect((await getPropuestaById(db, id))?.confirmada).toBe(true);
    expect(await blocksOf(copy!.id)).toEqual([]);
    // Free the 2027-05 nights again: the handler tests below create proposals on them, and proposal
    // writes now refuse occupied nights (change propuesta-documento-anticipo, design D-5).
    expect(await setConfirmada(db, id, false, new Date())).toBe("ok");
  });

  it("updates content in place, keeping slug and creado_en", async () => {
    const t0 = new Date("2026-11-20T10:00:00Z");
    const { id, slug } = await createPropuesta(db, dataOf(r071()), t0);
    const t1 = new Date("2026-11-27T11:00:00Z");
    expect(await updatePropuesta(db, id, dataOf(r071({ grupo: "Grupo Editado", personas: 8 })), t1)).toBe(true);
    expect(await getPropuestaById(db, id)).toMatchObject({ slug, grupo: "Grupo Editado", personas: 8, creado_en: t0.toISOString(), actualizado_en: t1.toISOString() });
    expect(await updatePropuesta(db, 999999, dataOf(r071()), t1)).toBe(false);
  });

  it("deactivates and reactivates", async () => {
    const { id } = await createPropuesta(db, dataOf(r071()), new Date());
    expect(await setActiva(db, id, false, new Date())).toBe(true);
    expect((await getPropuestaById(db, id))?.activa).toBe(false);
    expect(await setActiva(db, id, true, new Date())).toBe(true);
    expect((await getPropuestaById(db, id))?.activa).toBe(true);
    expect(await setActiva(db, 999999, false, new Date())).toBe(false);
  });

  it("finds by slug, returns null for unknown or malformed slugs, and lists newest first", async () => {
    const { id, slug } = await createPropuesta(db, dataOf(r071({ grupo: "Por slug" })), new Date("2030-01-01T00:00:00Z"));
    expect((await getPropuestaBySlug(db, slug))?.id).toBe(id);
    expect(await getPropuestaBySlug(db, "doesnotexist000000000000")).toBeNull();
    expect(await getPropuestaBySlug(db, "../x")).toBeNull();
    expect(await getPropuestaById(db, 999999)).toBeNull();
    const list = await listPropuestas(db);
    expect(list[0]).toMatchObject({ id, slug, grupo: "Por slug", activa: true });
    expect(Object.keys(list[0] ?? {}).sort()).toEqual(["activa", "actualizado_en", "creado_en", "grupo", "id", "idioma", "slug", "vigente_hasta"]);
    const stamps = list.map((p) => p.actualizado_en);
    expect([...stamps].sort().reverse()).toEqual(stamps);
  });
});

describe("vigencia (America/Mazatlan)", () => {
  // 2026-11-28T05:30Z is still 2026-11-27 22:30 in Mazatlán (UTC-7).
  const now = new Date("2026-11-28T05:30:00Z");
  const p = (vigente_hasta: string | null, activa = true) => ({ vigente_hasta, activa });

  it("computes today in America/Mazatlan", () => {
    expect(todayInMazatlan(now)).toBe("2026-11-27");
  });

  it("is public while active and not past vigente_hasta", () => {
    expect(isPropuestaPublic(p("2026-11-26"), now)).toBe(false);
    expect(isPropuestaPublic(p("2026-11-27"), now)).toBe(true);
    expect(isPropuestaPublic(p("2026-11-28"), now)).toBe(true);
    expect(isPropuestaPublic(p("2026-12-31", false), now)).toBe(false);
    expect(isPropuestaPublic(p(null), now)).toBe(true);
  });
});

describe("panel proposal mutation handlers (8.2)", () => {
  const SITE = "http://localhost:8787";
  const dev = () => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development", NEXT_PUBLIC_SITE_URL: SITE });
  const prod = () => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]" });
  const deps = { fetch };
  const req = (path: string, body: unknown, init: { origin?: string | null; token?: string; raw?: string } = {}) => {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
    if (init.token !== undefined) headers.set("Cf-Access-Jwt-Assertion", init.token);
    return new Request(`${SITE}${path}`, { method: "POST", headers, body: init.raw ?? JSON.stringify(body) });
  };
  const count = async () => (await fresh.db.prepare("SELECT COUNT(*) AS n FROM propuestas").first<{ n: number }>())?.n ?? -1;

  it("creates a proposal and answers its absolute public URL", async () => {
    const res = await handlePropuestaCreate(req("/panel/propuestas/crear", r071()), dev(), deps);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as { id: number; slug: string; url: string };
    expect(body.slug).toMatch(SLUG);
    expect(body.url).toBe(`${SITE}/es/p/${body.slug}`);
    expect((await getPropuestaById(db, body.id))?.total).toEqual({ monto: 1000000, moneda: "MXN" });
  });

  it("rejects invalid input, cross-origin and missing DB without writing", async () => {
    const before = await count();
    const bad = await handlePropuestaCreate(req("/panel/propuestas/crear", r071({ salida: "2027-04-01" })), dev(), deps);
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: "validation", fields: { salida: "after_llegada" } });
    const badJson = await handlePropuestaCreate(req("/panel/propuestas/crear", null, { raw: "{grupo:" }), dev(), deps);
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toEqual({ error: "invalid_json" });
    const noOrigin = await handlePropuestaCreate(req("/panel/propuestas/crear", r071(), { origin: null }), dev(), deps);
    expect(noOrigin.status).toBe(403);
    const noDb = await handlePropuestaCreate(req("/panel/propuestas/crear", r071()), { ...dev(), DB: undefined }, deps);
    expect(noDb.status).toBe(503);
    expect(await count()).toBe(before);
  });

  it("updates, duplicates and toggles activa, answering 404 for unknown ids", async () => {
    const { id, slug } = await createPropuesta(db, dataOf(r071()), new Date());
    const up = await handlePropuestaUpdate(req(`/panel/propuestas/${id}`, r071({ grupo: "Editada" })), String(id), dev(), deps);
    expect(up.status).toBe(200);
    expect(await up.json()).toEqual({ id, slug, url: `${SITE}/es/p/${slug}` });
    expect((await getPropuestaById(db, id))?.grupo).toBe("Editada");

    const dup = await handlePropuestaDuplicate(req(`/panel/propuestas/${id}/duplicar`, {}), String(id), dev(), deps);
    expect(dup.status).toBe(200);
    const copy = (await dup.json()) as { id: number; slug: string };
    expect(copy.id).not.toBe(id);
    expect((await getPropuestaById(db, copy.id))?.grupo).toBe("Editada");

    const off = await handlePropuestaActiva(req(`/panel/propuestas/${id}/activa`, { activa: false }), String(id), dev(), deps);
    expect(await off.json()).toEqual({ id, activa: false });
    expect((await getPropuestaById(db, id))?.activa).toBe(false);
    const on = await handlePropuestaActiva(req(`/panel/propuestas/${id}/activa`, { activa: true }), String(id), dev(), deps);
    expect(await on.json()).toEqual({ id, activa: true });
    const badActiva = await handlePropuestaActiva(req(`/panel/propuestas/${id}/activa`, { activa: "no" }), String(id), dev(), deps);
    expect(badActiva.status).toBe(400);
    expect(await badActiva.json()).toEqual({ error: "validation", fields: { activa: "invalid" } });

    for (const unknown of ["999999", "abc", "0"]) {
      expect((await handlePropuestaUpdate(req(`/panel/propuestas/${unknown}`, r071()), unknown, dev(), deps)).status, unknown).toBe(404);
      expect((await handlePropuestaDuplicate(req(`/panel/propuestas/${unknown}/duplicar`, {}), unknown, dev(), deps)).status).toBe(404);
      expect((await handlePropuestaActiva(req(`/panel/propuestas/${unknown}/activa`, { activa: true }), unknown, dev(), deps)).status).toBe(404);
    }
  });

  it("guards every handler first in production: 401 without a token, 403 with a malformed one", async () => {
    const { id } = await createPropuesta(db, dataOf(r071({ grupo: "Protegida" })), new Date());
    const before = await count();
    const calls = [
      (h: { token?: string }) => handlePropuestaCreate(req("/panel/propuestas/crear", r071(), h), prod(), deps),
      (h: { token?: string }) => handlePropuestaUpdate(req(`/panel/propuestas/${id}`, r071({ grupo: "Pirata" }), h), String(id), prod(), deps),
      (h: { token?: string }) => handlePropuestaDuplicate(req(`/panel/propuestas/${id}/duplicar`, {}, h), String(id), prod(), deps),
      (h: { token?: string }) => handlePropuestaActiva(req(`/panel/propuestas/${id}/activa`, { activa: false }, h), String(id), prod(), deps),
    ];
    for (const call of calls) {
      expect((await call({})).status).toBe(401);
      expect((await call({ token: "not-a-jwt" })).status).toBe(403);
    }
    expect(await count()).toBe(before);
    expect(await getPropuestaById(db, id)).toMatchObject({ grupo: "Protegida", activa: true });
  });
});

describe("log safety of the proposal handlers", () => {
  it("a D1 failure (real unmigrated D1) logs no submitted value", async () => {
    const empty = await getUnmigratedD1();
    const lines: string[] = [];
    const grab = (...args: unknown[]) => void lines.push(args.map((a) => (typeof a === "string" ? a : inspect(a, { depth: 8 }))).join(" "));
    const spies = (["error", "warn", "info", "log"] as const).map((m) => vi.spyOn(console, m).mockImplementation(grab));
    let status = 0;
    try {
      const body = r071({ grupo: "Grupo Canario 7731", incluye: "incluye-canario-7731", no_incluye: "no-incluye-canario-7731" });
      const res = await handlePropuestaCreate(
        new Request("http://localhost:8787/panel/propuestas/crear", {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: "http://localhost:8787" },
          body: JSON.stringify(body),
        }),
        { DB: empty.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" },
        { fetch },
      );
      status = res.status;
    } finally {
      for (const spy of spies) spy.mockRestore();
      await empty.dispose();
    }
    expect(status).toBe(500);
    expect(lines.some((l) => /panel propuestas: D1 failure: .*no such table/i.test(l)), lines.join("\n")).toBe(true);
    for (const line of lines) expect(line).not.toMatch(/Canario 7731|canario-7731/);
  });
});

describe("proposal body limit and slug retry (8.2 round 2)", () => {
  const SITE = "http://localhost:8787";
  const dev = () => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development", NEXT_PUBLIC_SITE_URL: SITE });
  const post = (raw: string) =>
    new Request(`${SITE}/panel/propuestas/crear`, { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE }, body: raw });

  it("stores a valid 8-day proposal larger than the 16 KiB inquiry cap", async () => {
    const body = r071({
      grupo: "Grupo Largo",
      itinerario: Array.from({ length: 8 }, (_, i) => ({ titulo: `Día ${i + 1} `.padEnd(180, "t"), texto: `Texto ${i + 1} `.padEnd(3900, "x") })),
      conceptos: Array.from({ length: 10 }, (_, i) => ({ concepto: `Concepto ${i + 1}`.padEnd(150, "c"), monto: 1000 + i, moneda: "MXN" })),
    });
    const raw = JSON.stringify(body);
    expect(raw.length).toBeGreaterThan(16 * 1024);
    const res = await handlePropuestaCreate(post(raw), dev(), { fetch });
    expect(res.status).toBe(200);
    const { id } = (await res.json()) as { id: number };
    expect((await getPropuestaById(db, id))?.itinerario).toHaveLength(8);
  });

  it("still answers 413 above the proposal limit, storing nothing", async () => {
    expect(PROPUESTA_MAX_BODY_BYTES).toBe(512 * 1024);
    const before = (await fresh.db.prepare("SELECT COUNT(*) AS n FROM propuestas").first<{ n: number }>())?.n;
    const raw = JSON.stringify(r071({ incluye: "x".repeat(PROPUESTA_MAX_BODY_BYTES) }));
    const res = await handlePropuestaCreate(post(raw), dev(), { fetch });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "too_large" });
    expect((await fresh.db.prepare("SELECT COUNT(*) AS n FROM propuestas").first<{ n: number }>())?.n).toBe(before);
  });

  it("detects a real D1 unique-slug violation through the Drizzle error cause", async () => {
    const { slug } = await createPropuesta(db, dataOf(r071()), new Date());
    const stamp = new Date().toISOString();
    let err: unknown;
    try {
      await db.insert(propuestasTable).values({ slug, idioma: "es", creado_en: stamp, actualizado_en: stamp });
    } catch (e) {
      err = e;
    }
    expect(err).toBeDefined();
    expect(isUniqueSlugViolation(err)).toBe(true);
    let other: unknown;
    try {
      await db.insert(propuestasTable).values({ slug: "otro-slug-000000000000000", idioma: "pt" as never, creado_en: stamp, actualizado_en: stamp });
    } catch (e) {
      other = e;
    }
    expect(other).toBeDefined();
    expect(isUniqueSlugViolation(other)).toBe(false);
  });
});

// --- Confirmed proposals as bloqueos (task adm-1.3; design D-1, D-8, D-17) ----------------------

const T = new Date("2026-12-01T10:00:00.000Z");
type BlockRow = { id: number; origen: string; llegada: string; salida: string; propuesta_id: number | null; tipo_airbnb: string | null; uid: string | null };
async function blocksOf(propuestaId: number): Promise<BlockRow[]> {
  return (await fresh.db.prepare("SELECT * FROM bloqueos WHERE propuesta_id = ? ORDER BY id").bind(propuestaId).all<BlockRow>()).results;
}
const rows2031 = async (origen: string) =>
  (await fresh.db.prepare("SELECT * FROM bloqueos WHERE origen = ? AND llegada LIKE '2031-01-%' ORDER BY llegada").bind(origen).all<BlockRow>()).results.map(
    (b) => `${b.llegada}..${b.salida}${b.tipo_airbnb ? `:${b.tipo_airbnb}` : ""}`,
  );
const libs2031 = async () =>
  (await fresh.db.prepare("SELECT llegada, salida FROM liberaciones WHERE llegada LIKE '2031-01-%' ORDER BY llegada").all<{ llegada: string; salida: string }>()).results.map(
    (l) => `${l.llegada}..${l.salida}`,
  );
async function seedBlock(origen: "manual" | "airbnb", llegada: string, salida: string, tipo: "reserva" | "no_disponible" | null = origen === "airbnb" ? "no_disponible" : null) {
  await fresh.db
    .prepare("INSERT INTO bloqueos (origen, llegada, salida, tipo_airbnb, uid, creado_en, actualizado_en) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(origen, llegada, salida, tipo, origen === "airbnb" ? "eco@airbnb.com" : null, T.toISOString(), T.toISOString())
    .run();
}
const enero = (over: Record<string, unknown> = {}) => r071({ llegada: "2031-01-10", salida: "2031-01-14", vigente_hasta: "2030-12-31", ...over });

describe("setConfirmada (idempotent; flag and block in one batch)", () => {
  // 2031-01 window of this file's own fresh database (design D-15 rule 3); rows cleaned per test.
  afterEach(async () => {
    await fresh.db.batch([
      fresh.db.prepare("DELETE FROM bloqueos WHERE llegada LIKE '2031-01-%'"),
      fresh.db.prepare("DELETE FROM liberaciones WHERE llegada LIKE '2031-01-%'"),
    ]);
  });

  it("confirms, re-confirms, unconfirms and re-unconfirms", async () => {
    const { id } = await createPropuesta(db, dataOf(enero()), new Date());
    expect((await getPropuestaById(db, id))?.confirmada).toBe(false);
    expect(await setConfirmada(db, id, true, T)).toBe("ok");
    expect((await getPropuestaById(db, id))?.confirmada).toBe(true);
    expect(await blocksOf(id)).toEqual([expect.objectContaining({ origen: "propuesta", llegada: "2031-01-10", salida: "2031-01-14", propuesta_id: id })]);
    expect(await setConfirmada(db, id, true, T)).toBe("ok");
    expect(await blocksOf(id)).toHaveLength(1);
    expect(await setConfirmada(db, id, false, T)).toBe("ok");
    expect((await getPropuestaById(db, id))?.confirmada).toBe(false);
    expect(await blocksOf(id)).toEqual([]);
    expect(await setConfirmada(db, id, false, T)).toBe("ok");
    expect(await blocksOf(id)).toEqual([]);
    expect(await libs2031()).toEqual(["2031-01-10..2031-01-14"]);
  });

  it("refuses a dateless proposal (nothing written) and an unknown id", async () => {
    const stamp = "2026-11-27T19:00:00.000Z";
    const r = await fresh.db
      .prepare("INSERT INTO propuestas (slug, idioma, creado_en, actualizado_en) VALUES ('sinfechas-adm13-0000000001', 'es', ?, ?)")
      .bind(stamp, stamp)
      .run();
    const id = Number(r.meta["last_row_id"]);
    expect(await setConfirmada(db, id, true, T)).toBe("sin_fechas");
    expect(await getPropuestaById(db, id)).toMatchObject({ confirmada: false, actualizado_en: stamp });
    expect(await blocksOf(id)).toEqual([]);
    expect(await setConfirmada(db, 999999, true, T)).toBe("not_found");
    expect(await setConfirmada(db, 999999, false, T)).toBe("not_found");
  });

  it("an edit moves a confirmed proposal's block and creates none for an unconfirmed one", async () => {
    const { id } = await createPropuesta(db, dataOf(enero()), new Date());
    await setConfirmada(db, id, true, T);
    expect(await updatePropuesta(db, id, dataOf(enero({ llegada: "2031-01-20", salida: "2031-01-25" })), T)).toBe(true);
    expect(await blocksOf(id)).toEqual([expect.objectContaining({ llegada: "2031-01-20", salida: "2031-01-25" })]);
    const otra = await createPropuesta(db, dataOf(enero()), new Date());
    expect(await updatePropuesta(db, otra.id, dataOf(enero({ llegada: "2031-01-02", salida: "2031-01-05" })), T)).toBe(true);
    expect(await blocksOf(otra.id)).toEqual([]);
  });

  it("unconfirm releases the echo inside the range but never an Airbnb reserva", async () => {
    const { id } = await createPropuesta(db, dataOf(enero()), new Date());
    await setConfirmada(db, id, true, T);
    await seedBlock("airbnb", "2031-01-10", "2031-01-14");
    await seedBlock("airbnb", "2031-01-10", "2031-01-14", "reserva");
    expect(await setConfirmada(db, id, false, T)).toBe("ok");
    expect(await rows2031("airbnb")).toEqual(["2031-01-10..2031-01-14:reserva"]);
    expect(await libs2031()).toEqual(["2031-01-10..2031-01-14"]);
  });

  it("a date change releases only the nights outside the new range", async () => {
    const { id } = await createPropuesta(db, dataOf(enero()), new Date());
    await setConfirmada(db, id, true, T);
    await seedBlock("airbnb", "2031-01-10", "2031-01-14");
    expect(await updatePropuesta(db, id, dataOf(enero({ llegada: "2031-01-12", salida: "2031-01-16" })), T)).toBe(true);
    expect(await libs2031()).toEqual(["2031-01-10..2031-01-12"]);
    expect(await rows2031("airbnb")).toEqual(["2031-01-12..2031-01-14:no_disponible"]);
    expect(await blocksOf(id)).toEqual([expect.objectContaining({ llegada: "2031-01-12", salida: "2031-01-16" })]);
  });

  it("a merged echo over the proposal and an adjacent manual block: unconfirm frees the proposal's nights only", async () => {
    const { id } = await createPropuesta(db, dataOf(enero()), new Date());
    await setConfirmada(db, id, true, T);
    await seedBlock("manual", "2031-01-14", "2031-01-18");
    await seedBlock("airbnb", "2031-01-10", "2031-01-18");
    expect(await setConfirmada(db, id, false, T)).toBe("ok");
    expect(await hayEmpalme(db, "2031-01-10", "2031-01-14")).toBe(false);
    expect(await rows2031("airbnb")).toEqual(["2031-01-14..2031-01-18:no_disponible"]);
  });
});

describe("propuestaIdPorSlug (design D-8)", () => {
  it("maps a slug to its id; unknown or malformed → null; propuestaSlugExists wraps it", async () => {
    const { id, slug } = await createPropuesta(db, dataOf(r071()), new Date());
    expect(await propuestaIdPorSlug(db, slug)).toBe(id);
    expect(await propuestaIdPorSlug(db, "doesnotexist000000000000")).toBeNull();
    expect(await propuestaIdPorSlug(db, "../x")).toBeNull();
    expect(await propuestaSlugExists(db, slug)).toBe(true);
    expect(await propuestaSlugExists(db, "doesnotexist000000000000")).toBe(false);
  });
});
