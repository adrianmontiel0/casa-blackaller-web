// @not-prod-safe — writes and deletes resenas and resena_traducciones in this file's own freshly migrated test-only local D1; the invalid-key and live tests call the real Anthropic API.
// Save-then-translate orchestration (task adm-3.2, src/lib/server/traduccion.ts; design D-9;
// resenas spec "Translation states and manual edits", "Retranslate per language", "Translation
// failure never blocks the save") against a REAL local D1 (P-07). The Anthropic API is never
// simulated: without a key nothing goes out (proved with a call-recording fetch), with the key
// "invalid" the real API answers 401, and the live block runs only when ANTHROPIC_API_KEY is set.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, type Db } from "@/db/client";
import { actualizarResena, crearResena } from "@/db/resenas";
import { escribirTraducciones, guardarResena, guardarTraduccionManual, retraducir, traducirPendientes, type ResultadoEscritura } from "@/lib/server/traduccion";
import { RESENA_LIMITS, type ResenaInput } from "@/lib/validation/resena";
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
beforeEach(async () => {
  await fresh.db.batch([fresh.db.prepare("DELETE FROM resena_traducciones"), fresh.db.prepare("DELETE FROM resenas")]);
});

const ORIGINAL = "A quiet, beautiful house by the sea.";
const NUEVO = "A quiet, beautiful house by the sea. We loved the breakfast.";
const FR_DUENA = "Une maison calme et belle au bord de la mer (révisée).";
const emily: ResenaInput = { plataforma: "airbnb", url: null, nombre: "Emily", fecha: "2026-10", texto: ORIGINAL, idioma_original: "en", visible: true };
const KEY = process.env.ANTHROPIC_API_KEY;

/** A fetch that records every call and must never be reached (no key → no network, design D-9). */
const sinRed = () => {
  const llamadas: unknown[] = [];
  return {
    llamadas,
    deps: {
      fetch: ((...args: unknown[]) => {
        llamadas.push(args);
        throw new Error("no network call expected");
      }) as typeof fetch,
    },
  };
};
const sinClave = {};

type Fila = { idioma: string; texto: string | null; estado: string; actualizado_en: string };
const filas = async (id: number): Promise<Fila[]> =>
  (
    await fresh.db
      .prepare("SELECT idioma, texto, estado, actualizado_en FROM resena_traducciones WHERE resena_id = ? ORDER BY idioma")
      .bind(id)
      .all<Fila>()
  ).results;
const fila = async (id: number, idioma: string) => (await filas(id)).find((f) => f.idioma === idioma);
const cuenta = async (tabla: "resenas" | "resena_traducciones") =>
  (await fresh.db.prepare(`SELECT COUNT(*) AS n FROM ${tabla}`).first<{ n: number }>())?.n ?? 0;
const fijar = (id: number, idioma: string, estado: string, texto: string | null, marca = "2026-12-01T09:00:00.000Z") =>
  fresh.db
    .prepare("UPDATE resena_traducciones SET estado = ?, texto = ?, actualizado_en = ? WHERE resena_id = ? AND idioma = ?")
    .bind(estado, texto, marca, id, idioma)
    .run();

const crear = async (datos: ResenaInput = emily) => {
  const r = await guardarResena(db, sinClave, sinRed().deps, datos, null);
  if (r.resultado !== "ok") throw new Error(`create failed: ${r.resultado}`);
  return r.id;
};

describe("guardarResena: the save is complete before any translation (design D-9 step (1))", () => {
  it("without a key: saves the review, every target pendiente, and makes no network call", async () => {
    const { llamadas, deps } = sinRed();
    const r = await guardarResena(db, sinClave, deps, emily, null);
    expect(r).toEqual({ resultado: "ok", id: expect.any(Number), traducciones: { de: "pendiente", es: "pendiente", fr: "pendiente" } });
    if (r.resultado !== "ok") return;
    const review = await fresh.db.prepare("SELECT nombre, fecha, texto, idioma_original, visible FROM resenas WHERE id = ?").bind(r.id).first();
    expect(review).toEqual({ nombre: "E.", fecha: "2026-10", texto: ORIGINAL, idioma_original: "en", visible: 1 });
    expect((await filas(r.id)).map((f) => [f.idioma, f.estado, f.texto])).toEqual([
      ["de", "pendiente", null],
      ["es", "pendiente", null],
      ["fr", "pendiente", null],
    ]);
    expect(llamadas).toEqual([]);
  });

  it("translates an 'otro' original into all four site languages", async () => {
    const r = await guardarResena(db, sinClave, sinRed().deps, { ...emily, texto: "Una casa bonita, obrigado.", idioma_original: "otro" }, null);
    expect(r).toMatchObject({ resultado: "ok", traducciones: { de: "pendiente", en: "pendiente", es: "pendiente", fr: "pendiente" } });
  });

  it("with an invalid key the real API refuses (401) and the review is still saved with pendiente rows", async () => {
    const errores: string[] = [];
    const espia = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errores.push(args.map(String).join(" "));
    });
    const r = await guardarResena(db, { ANTHROPIC_API_KEY: "invalid" }, { fetch }, emily, null);
    espia.mockRestore();
    expect(r).toMatchObject({ resultado: "ok", traducciones: { de: "pendiente", es: "pendiente", fr: "pendiente" } });
    // Each of the three parallel calls reached the real API and was refused there.
    expect(errores.sort()).toEqual([
      "anthropic: translation en->de failed: http_401",
      "anthropic: translation en->es failed: http_401",
      "anthropic: translation en->fr failed: http_401",
    ]);
    if (r.resultado !== "ok") return;
    expect(await cuenta("resenas")).toBe(1);
    expect((await filas(r.id)).every((f) => f.estado === "pendiente" && f.texto === null)).toBe(true);
  });

  it("refuses an 11th visible review and writes nothing", async () => {
    for (let i = 0; i < 10; i++) await crear({ ...emily, nombre: `Huésped ${i + 1}` });
    const antes = [await cuenta("resenas"), await cuenta("resena_traducciones")];
    expect(await guardarResena(db, sinClave, sinRed().deps, emily, null)).toEqual({ resultado: "max_visibles" });
    expect([await cuenta("resenas"), await cuenta("resena_traducciones")]).toEqual(antes);
  });

  it("answers not_found for an unknown id", async () => {
    expect(await guardarResena(db, sinClave, sinRed().deps, emily, 987654)).toEqual({ resultado: "not_found" });
    expect(await cuenta("resenas")).toBe(0);
  });
});

describe("traducirPendientes: a D1 failure after the save never turns a saved review into a 500", () => {
  it("on a real D1 whose post-save read fails, logs the sanitised summary once and answers the fallback states", async () => {
    const vacia = await getUnmigratedD1();
    const lineas: unknown[][] = [];
    const espia = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      lineas.push(args);
    });
    const { llamadas, deps } = sinRed();
    const respaldo = { de: "pendiente", es: "pendiente", fr: "pendiente" } as const;
    try {
      expect(await traducirPendientes(getDb(vacia.db), 1, sinClave, deps, respaldo)).toEqual(respaldo);
      expect(lineas).toHaveLength(1);
      expect(lineas[0]).toHaveLength(1);
      expect(typeof lineas[0]![0]).toBe("string");
      expect(lineas[0]![0]).toMatch(/^traduccion: D1 failure after the save: \S/);
      expect(lineas[0]![0]).toContain("no such table");
      expect(llamadas).toEqual([]);
    } finally {
      espia.mockRestore();
      await vacia.dispose();
    }
  });
});

describe("guardarResena on edit: translation states (resenas spec 'Original change')", () => {
  it("an original change makes revisada desactualizada (text kept) and regenerates automatica (pendiente without a key)", async () => {
    const id = await crear();
    await fijar(id, "fr", "revisada", FR_DUENA);
    await fijar(id, "de", "automatica", "Ein ruhiges, schönes Haus am Meer.");
    const r = await guardarResena(db, sinClave, sinRed().deps, { ...emily, texto: NUEVO }, id);
    expect(r).toEqual({ resultado: "ok", id, traducciones: { de: "pendiente", es: "pendiente", fr: "desactualizada" } });
    expect(await fila(id, "fr")).toMatchObject({ estado: "desactualizada", texto: FR_DUENA });
    expect(await fila(id, "de")).toMatchObject({ estado: "pendiente" });
  });

  it("an edit that keeps the original leaves revisada and automatica rows untouched", async () => {
    const id = await crear();
    await fijar(id, "fr", "revisada", FR_DUENA);
    await fijar(id, "de", "automatica", "Ein ruhiges, schönes Haus am Meer.");
    const r = await guardarResena(db, sinClave, sinRed().deps, { ...emily, nombre: "Emily R." }, id);
    expect(r).toMatchObject({ resultado: "ok", traducciones: { de: "automatica", es: "pendiente", fr: "revisada" } });
    expect(await fila(id, "fr")).toMatchObject({ estado: "revisada", texto: FR_DUENA });
    expect(await fila(id, "de")).toMatchObject({ estado: "automatica", texto: "Ein ruhiges, schönes Haus am Meer." });
  });

  it("a language change deletes the dropped target and adds the new one as pendiente", async () => {
    const id = await crear();
    await fijar(id, "fr", "revisada", FR_DUENA);
    const r = await guardarResena(db, sinClave, sinRed().deps, { ...emily, texto: "Una casa tranquila junto al mar.", idioma_original: "es" }, id);
    expect(r).toMatchObject({ resultado: "ok", traducciones: { de: "pendiente", en: "pendiente", fr: "desactualizada" } });
    expect((await filas(id)).map((f) => f.idioma)).toEqual(["de", "en", "fr"]);
  });
});

describe("guardarTraduccionManual: the owner's text is revisada (resenas spec 'Manual edit becomes reviewed')", () => {
  it("stores the owner's text as revisada, also over a desactualizada row", async () => {
    const id = await crear();
    expect(await guardarTraduccionManual(db, id, "fr", FR_DUENA)).toBe(true);
    expect(await fila(id, "fr")).toMatchObject({ estado: "revisada", texto: FR_DUENA });
    await fijar(id, "de", "desactualizada", "Alt.");
    expect(await guardarTraduccionManual(db, id, "de", "Ein ruhiges Haus.")).toBe(true);
    expect(await fila(id, "de")).toMatchObject({ estado: "revisada", texto: "Ein ruhiges Haus." });
  });

  it("is false for an unknown review or the original's own language", async () => {
    const id = await crear();
    expect(await guardarTraduccionManual(db, 987654, "fr", "x")).toBe(false);
    expect(await guardarTraduccionManual(db, id, "en", "x")).toBe(false);
  });
});

describe("retraducir: one language, guarded by the row as read when the action starts", () => {
  it("without a key a desactualizada German row becomes pendiente and no other row changes", async () => {
    const id = await crear();
    await fijar(id, "fr", "revisada", FR_DUENA);
    await fijar(id, "de", "desactualizada", "Alt.");
    const antes = await filas(id);
    const { llamadas, deps } = sinRed();
    expect(await retraducir(db, sinClave, deps, id, "de")).toEqual({ resultado: "ok", estado: "pendiente" });
    expect(llamadas).toEqual([]);
    const despues = await filas(id);
    expect(despues.find((f) => f.idioma === "de")).toMatchObject({ estado: "pendiente", texto: "Alt." });
    expect(despues.filter((f) => f.idioma !== "de")).toEqual(antes.filter((f) => f.idioma !== "de"));
  });

  it("answers not_found for an unknown review or the original's own language", async () => {
    const id = await crear();
    expect(await retraducir(db, sinClave, sinRed().deps, 987654, "de")).toEqual({ resultado: "not_found" });
    expect(await retraducir(db, sinClave, sinRed().deps, id, "en")).toEqual({ resultado: "not_found" });
  });
});

describe("escribirTraducciones: the conditional step (3) of design D-9", () => {
  /** Step (1) and the read before calling traducir, exactly as the save flow does it. */
  const leido = async (id: number, idioma: "fr" | "de"): Promise<Omit<ResultadoEscritura, "texto">> => {
    const f = await fila(id, idioma);
    if (!f) throw new Error("row missing");
    return { resenaId: id, idioma, estadoLeido: f.estado as ResultadoEscritura["estadoLeido"], marcaLeida: f.actualizado_en, originalTraducido: ORIGINAL, origenTraducido: "en" };
  };

  it("(a) a manual edit between the read and the write keeps the owner's revisada text", async () => {
    const id = await crear();
    const lectura = await leido(id, "fr");
    expect(await guardarTraduccionManual(db, id, "fr", FR_DUENA)).toBe(true);
    expect(await escribirTraducciones(db, [{ ...lectura, texto: "Une maison tranquille." }])).toEqual([false]);
    expect(await fila(id, "fr")).toMatchObject({ estado: "revisada", texto: FR_DUENA });
  });

  it("(b) a newer original saved between the read and the write: the stale translation is not stored", async () => {
    const id = await crear();
    const lectura = await leido(id, "de");
    const r = await guardarResena(db, sinClave, sinRed().deps, { ...emily, texto: NUEVO }, id);
    expect(r.resultado).toBe("ok");
    expect(await escribirTraducciones(db, [{ ...lectura, texto: "Ein ruhiges, schönes Haus am Meer." }])).toEqual([false]);
    expect(await fila(id, "de")).toMatchObject({ estado: "pendiente", texto: null });
  });

  it("(b') the original guard alone refuses a stale text even when state and timestamp still match", async () => {
    const ahora = new Date("2026-12-01T10:00:00.000Z");
    const creada = await crearResena(db, emily, ahora);
    if (creada.resultado !== "ok") throw new Error("create failed");
    const lectura = await leido(creada.id, "de");
    // Same instant: the row keeps estado 'pendiente' and actualizado_en, only the original differs.
    expect(await actualizarResena(db, creada.id, { ...emily, texto: NUEVO }, ahora)).toBe("ok");
    expect(await fila(creada.id, "de")).toMatchObject({ estado: "pendiente", actualizado_en: lectura.marcaLeida });
    expect(await escribirTraducciones(db, [{ ...lectura, texto: "Ein ruhiges, schönes Haus am Meer." }])).toEqual([false]);
    expect(await fila(creada.id, "de")).toMatchObject({ estado: "pendiente", texto: null });
  });

  it("(c) with no interference the translation is stored as automatica", async () => {
    const id = await crear();
    const lectura = await leido(id, "de");
    expect(await escribirTraducciones(db, [{ ...lectura, texto: "Ein ruhiges, schönes Haus am Meer." }])).toEqual([true]);
    expect(await fila(id, "de")).toMatchObject({ estado: "automatica", texto: "Ein ruhiges, schönes Haus am Meer." });
  });

  it("a failed retranslation (texto null) of an unchanged row makes it pendiente and keeps its text", async () => {
    const id = await crear();
    await fijar(id, "fr", "revisada", FR_DUENA);
    const lectura = await leido(id, "fr");
    expect(await escribirTraducciones(db, [{ ...lectura, texto: null }])).toEqual([true]);
    expect(await fila(id, "fr")).toMatchObject({ estado: "pendiente", texto: FR_DUENA });
  });

  it("never stores a text longer than the translation cap as automatica", async () => {
    const id = await crear();
    const lectura = await leido(id, "de");
    await escribirTraducciones(db, [{ ...lectura, texto: "x".repeat(RESENA_LIMITS.traduccion + 1) }]);
    expect(await fila(id, "de")).toMatchObject({ estado: "pendiente", texto: null });
  });

  it("writes several languages in one call, each with its own guard", async () => {
    const id = await crear();
    const fr = await leido(id, "fr");
    const de = await leido(id, "de");
    expect(await guardarTraduccionManual(db, id, "fr", FR_DUENA)).toBe(true);
    expect(await escribirTraducciones(db, [{ ...fr, texto: "Une maison." }, { ...de, texto: "Ein Haus." }])).toEqual([false, true]);
    expect(await fila(id, "fr")).toMatchObject({ estado: "revisada", texto: FR_DUENA });
    expect(await fila(id, "de")).toMatchObject({ estado: "automatica", texto: "Ein Haus." });
    expect(await escribirTraducciones(db, [])).toEqual([]);
  });
});

describe.runIf(KEY)("live Claude translation (ANTHROPIC_API_KEY set)", () => {
  const env = { ANTHROPIC_API_KEY: KEY, ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL };

  it("an English review is saved and translated into es, fr and de as automatica", async () => {
    const r = await guardarResena(db, env, { fetch }, emily, null);
    expect(r).toMatchObject({ resultado: "ok", traducciones: { de: "automatica", es: "automatica", fr: "automatica" } });
    if (r.resultado !== "ok") return;
    for (const f of await filas(r.id)) {
      expect(f.texto?.trim().length ?? 0).toBeGreaterThan(0);
      expect(f.texto).not.toBe(ORIGINAL);
    }
  });

  it("retranslating a desactualizada German row stores a new automatica text and leaves the others", async () => {
    const id = await crear();
    await fijar(id, "de", "desactualizada", "Alt.");
    const antes = (await filas(id)).filter((f) => f.idioma !== "de");
    expect(await retraducir(db, env, { fetch }, id, "de")).toEqual({ resultado: "ok", estado: "automatica" });
    expect((await fila(id, "de"))?.texto).not.toBe("Alt.");
    expect((await filas(id)).filter((f) => f.idioma !== "de")).toEqual(antes);
  });
});
