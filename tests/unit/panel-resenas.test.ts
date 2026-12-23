// @not-prod-safe — POSTs and DELETEs review mutations against this file's own freshly migrated test-only local D1 (and a never-migrated one for the 500 path).
// Panel review cores (task adm-3.3, src/lib/server/panel-resenas.ts; design D-7 route table and
// "Visible cap (atomic)", D-9) as handler tests on a REAL local D1 (P-07). The env carries no
// ANTHROPIC_API_KEY, so every translation stays `pendiente` with no network call (design D-9).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  handleResena,
  handleResenaCrear,
  handleResenasOrden,
  handleRetraducir,
  handleTraduccion,
} from "@/lib/server/panel-resenas";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const deps = {
  fetch: (() => {
    throw new Error("no network call expected (dev bypass, no ANTHROPIC_API_KEY)");
  }) as typeof fetch,
};

let fresh: TestD1;
let dev: { ACCESS_DEV_BYPASS: string; SITE_ENV: string; DB: D1Database };
let prod: { SITE_ENV: string; ACCESS_TEAM_DOMAIN: string; ACCESS_AUD: string; DB: D1Database };
beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  dev = { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development", DB: fresh.db };
  prod = { SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]", DB: fresh.db };
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([fresh.db.prepare("DELETE FROM resena_traducciones"), fresh.db.prepare("DELETE FROM resenas")]);
});

const req = (method: string, path: string, body?: unknown) =>
  new Request(`${SITE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: SITE },
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });

const ORIGINAL = "A quiet, beautiful house by the sea.";
const emily = { plataforma: "airbnb", url: null, nombre: "Emily", fecha: "2026-10", texto: ORIGINAL, idioma_original: "en", visible: true };

const n = async (sql: string, ...binds: unknown[]) => (await fresh.db.prepare(sql).bind(...binds).first<{ n: number }>())?.n ?? 0;
const visibles = () => n("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1");
const totales = async () => [await n("SELECT COUNT(*) AS n FROM resenas"), await n("SELECT COUNT(*) AS n FROM resena_traducciones")];

const crear = async (datos: Record<string, unknown> = emily) => {
  const r = await handleResenaCrear(req("POST", "/panel/resenas/crear", datos), dev, deps);
  expect(r.status).toBe(200);
  return ((await r.json()) as { id: number }).id;
};
const sembrar = async (visiblesN: number, ocultasN = 0) => {
  const ids: number[] = [];
  for (let i = 0; i < visiblesN; i++) ids.push(await crear({ ...emily, nombre: `Huésped ${i + 1}` }));
  for (let i = 0; i < ocultasN; i++) ids.push(await crear({ ...emily, nombre: `Oculta ${i + 1}`, visible: false }));
  return ids;
};

describe("guard first: 401 without Access, 405 outside each allow-list", () => {
  it("answers 401 on every core and method without a JWT outside the dev bypass, writing nothing", async () => {
    const id = await crear();
    const antes = await totales();
    const casos: Response[] = [
      await handleResenaCrear(req("POST", "/panel/resenas/crear", emily), prod, deps),
      await handleResena(req("POST", `/panel/resenas/${id}`, emily), String(id), prod, deps),
      await handleResena(req("DELETE", `/panel/resenas/${id}`), String(id), prod, deps),
      await handleResenasOrden(req("POST", "/panel/resenas/orden", { ids: [id] }), prod, deps),
      await handleTraduccion(req("POST", `/panel/resenas/${id}/traducciones/fr`, { texto: "x" }), String(id), "fr", prod, deps),
      await handleRetraducir(req("POST", `/panel/resenas/${id}/traducciones/fr/retraducir`), String(id), "fr", prod, deps),
    ];
    for (const r of casos) {
      expect(r.status).toBe(401);
      expect(await r.json()).toEqual({ error: "unauthorized" });
    }
    expect(await totales()).toEqual(antes);
  });

  it("answers 405 for methods outside each route's allow-list", async () => {
    const casos: Response[] = [
      await handleResenaCrear(req("GET", "/panel/resenas/crear"), dev, deps),
      await handleResenaCrear(req("DELETE", "/panel/resenas/crear"), dev, deps),
      await handleResena(req("PUT", "/panel/resenas/1", emily), "1", dev, deps),
      await handleResena(req("GET", "/panel/resenas/1"), "1", dev, deps),
      await handleResenasOrden(req("DELETE", "/panel/resenas/orden"), dev, deps),
      await handleTraduccion(req("DELETE", "/panel/resenas/1/traducciones/fr"), "1", "fr", dev, deps),
      await handleRetraducir(req("DELETE", "/panel/resenas/1/traducciones/fr/retraducir"), "1", "fr", dev, deps),
    ];
    for (const r of casos) {
      expect(r.status).toBe(405);
      expect(await r.json()).toEqual({ error: "method" });
    }
  });

  it("refuses a cross-origin POST (403) and a body over 16 KiB (413)", async () => {
    const cruzada = new Request(`${SITE}/panel/resenas/crear`, { method: "POST", headers: { Origin: "https://evil.example" }, body: JSON.stringify(emily) });
    expect((await handleResenaCrear(cruzada, dev, deps)).status).toBe(403);
    expect((await handleResenaCrear(req("POST", "/panel/resenas/crear", { ...emily, texto: "x".repeat(17 * 1024) }), dev, deps)).status).toBe(413);
    expect((await handleResenaCrear(req("POST", "/panel/resenas/crear", "{x"), dev, deps)).status).toBe(400);
    expect(await totales()).toEqual([0, 0]);
  });
});

describe("POST /panel/resenas/crear", () => {
  it("creates the review last in order with a pendiente row per target language", async () => {
    const primera = await crear({ ...emily, nombre: "Ana", idioma_original: "es", texto: "Una casa tranquila." });
    const r = await handleResenaCrear(req("POST", "/panel/resenas/crear", emily), dev, deps);
    expect(r.status).toBe(200);
    const body = (await r.json()) as { id: number; traducciones: Record<string, string> };
    expect(body).toEqual({ id: expect.any(Number), traducciones: { de: "pendiente", es: "pendiente", fr: "pendiente" } });
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const filas = await fresh.db.prepare("SELECT id, nombre, fecha, texto, idioma_original, visible FROM resenas ORDER BY orden").all();
    expect(filas.results.map((f) => (f as { id: number }).id)).toEqual([primera, body.id]);
    expect(filas.results[1]).toEqual({ id: body.id, nombre: "E.", fecha: "2026-10", texto: ORIGINAL, idioma_original: "en", visible: 1 });
    expect(await n("SELECT COUNT(*) AS n FROM resena_traducciones WHERE resena_id = ? AND estado = 'pendiente'", body.id)).toBe(3);
  });

  it("answers 400 with the field codes for an invalid review and writes nothing", async () => {
    const r = await handleResenaCrear(
      req("POST", "/panel/resenas/crear", { plataforma: "airbnb", nombre: "Prueba", fecha: "2026-09", texto: "", idioma_original: "xx", visible: false }),
      dev,
      deps,
    );
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "validation", fields: { texto: "required", idioma_original: "invalid" } });
    expect(await totales()).toEqual([0, 0]);
  });

  it("refuses an 11th visible review with visible:max_visibles and writes no review and no translation", async () => {
    await sembrar(10);
    const antes = await totales();
    const r = await handleResenaCrear(req("POST", "/panel/resenas/crear", { plataforma: "airbnb", nombre: "K", fecha: "2026-01", texto: "Texto", idioma_original: "es", visible: true }), dev, deps);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "validation", fields: { visible: "max_visibles" } });
    expect(await totales()).toEqual(antes);
    expect(await visibles()).toBe(10);
    // A hidden one is still accepted.
    await crear({ ...emily, visible: false });
  });

  it("CONCURRENCY: at 9 visible, two simultaneous visible creates → exactly one 200, one 400, 10 visible", async () => {
    await sembrar(9);
    const rs = await Promise.all([
      handleResenaCrear(req("POST", "/panel/resenas/crear", { ...emily, nombre: "Uno" }), dev, deps),
      handleResenaCrear(req("POST", "/panel/resenas/crear", { ...emily, nombre: "Dos" }), dev, deps),
    ]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 400]);
    const rechazo = rs.find((r) => r.status === 400)!;
    expect(await rechazo.json()).toEqual({ error: "validation", fields: { visible: "max_visibles" } });
    expect(await visibles()).toBe(10);
    expect(await totales()).toEqual([10, 30]);
  });
});

describe("POST and DELETE /panel/resenas/[id]", () => {
  it("edits a review; a new original makes a revisada translation desactualizada", async () => {
    const id = await crear();
    expect((await handleTraduccion(req("POST", `/panel/resenas/${id}/traducciones/fr`, { texto: "Une maison (révisée)." }), String(id), "fr", dev, deps)).status).toBe(200);
    const r = await handleResena(req("POST", `/panel/resenas/${id}`, { ...emily, texto: `${ORIGINAL} We loved the breakfast.` }), String(id), dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ id, traducciones: { de: "pendiente", es: "pendiente", fr: "desactualizada" } });
    expect(await fresh.db.prepare("SELECT texto, estado FROM resena_traducciones WHERE resena_id = ? AND idioma = 'fr'").bind(id).first()).toEqual({
      texto: "Une maison (révisée).",
      estado: "desactualizada",
    });
  });

  it("validates before the id: 400 for an invalid body, then 404 for unknown or malformed ids", async () => {
    const id = await crear();
    const bad = await handleResena(req("POST", "/panel/resenas/abc", { ...emily, fecha: "2026-13" }), "abc", dev, deps);
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: "validation", fields: { fecha: "invalid" } });
    for (const raw of ["987654", "abc", "0", "01"]) {
      const r = await handleResena(req("POST", `/panel/resenas/${raw}`, emily), raw, dev, deps);
      expect(r.status, raw).toBe(404);
      expect(await r.json()).toEqual({ error: "not_found" });
    }
    expect(await n("SELECT COUNT(*) AS n FROM resenas WHERE id = ?", id)).toBe(1);
  });

  it("refuses showing an 11th review with max_visibles and changes nothing", async () => {
    const [oculta] = await sembrar(0, 1);
    await sembrar(10);
    const r = await handleResena(req("POST", `/panel/resenas/${oculta}`, { ...emily, nombre: "Oculta 1", visible: true }), String(oculta), dev, deps);
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "validation", fields: { visible: "max_visibles" } });
    expect(await fresh.db.prepare("SELECT visible FROM resenas WHERE id = ?").bind(oculta).first()).toEqual({ visible: 0 });
    expect(await visibles()).toBe(10);
  });

  it("CONCURRENCY: at 9 visible, two simultaneous shows of two hidden reviews → one 200, one 400, 10 visible", async () => {
    await sembrar(9);
    const [a, b] = await sembrar(0, 2);
    const rs = await Promise.all([
      handleResena(req("POST", `/panel/resenas/${a}`, { ...emily, nombre: "Oculta 1", visible: true }), String(a), dev, deps),
      handleResena(req("POST", `/panel/resenas/${b}`, { ...emily, nombre: "Oculta 2", visible: true }), String(b), dev, deps),
    ]);
    expect(rs.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(await rs.find((r) => r.status === 400)!.json()).toEqual({ error: "validation", fields: { visible: "max_visibles" } });
    expect(await visibles()).toBe(10);
  });

  it("DELETE removes the review and all its translations; an unknown id is 404", async () => {
    const id = await crear();
    const otra = await crear({ ...emily, nombre: "Otra" });
    const r = await handleResena(req("DELETE", `/panel/resenas/${id}`), String(id), dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ id });
    expect(await n("SELECT COUNT(*) AS n FROM resenas WHERE id = ?", id)).toBe(0);
    expect(await n("SELECT COUNT(*) AS n FROM resena_traducciones WHERE resena_id = ?", id)).toBe(0);
    expect(await n("SELECT COUNT(*) AS n FROM resena_traducciones WHERE resena_id = ?", otra)).toBe(3);
    const again = await handleResena(req("DELETE", `/panel/resenas/${id}`), String(id), dev, deps);
    expect(again.status).toBe(404);
    expect((await handleResena(req("DELETE", "/panel/resenas/x"), "x", dev, deps)).status).toBe(404);
  });
});

describe("POST /panel/resenas/orden", () => {
  const orden = async () => (await fresh.db.prepare("SELECT id FROM resenas ORDER BY orden").all<{ id: number }>()).results.map((r) => r.id);

  it("stores the order of the full set", async () => {
    const ids = await sembrar(3);
    const r = await handleResenasOrden(req("POST", "/panel/resenas/orden", { ids: [...ids].reverse() }), dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(await orden()).toEqual([...ids].reverse());
  });

  it("answers 400 ids:invalid and keeps the order for anything but the exact full set", async () => {
    const ids = await sembrar(3);
    for (const body of [
      { ids: ids.slice(0, 2) },
      { ids: [ids[0], ids[0], ids[1]] },
      { ids: [...ids, 987654] },
      { ids: [] },
      { ids: "1,2,3" },
      { ids: [ids[0], ids[1], String(ids[2])] },
      { ids: [ids[0], ids[1], 1.5] },
      {},
      [ids],
    ]) {
      const r = await handleResenasOrden(req("POST", "/panel/resenas/orden", body), dev, deps);
      expect(r.status, JSON.stringify(body)).toBe(400);
      expect(await r.json()).toEqual({ error: "validation", fields: { ids: "invalid" } });
    }
    expect(await orden()).toEqual(ids);
  });
});

describe("POST /panel/resenas/[id]/traducciones/[idioma] and /retraducir", () => {
  it("stores the owner's translation as revisada", async () => {
    const id = await crear();
    const r = await handleTraduccion(req("POST", `/panel/resenas/${id}/traducciones/fr`, { texto: "  Une maison calme.  " }), String(id), "fr", dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ idioma: "fr", estado: "revisada" });
    expect(await fresh.db.prepare("SELECT texto, estado FROM resena_traducciones WHERE resena_id = ? AND idioma = 'fr'").bind(id).first()).toEqual({
      texto: "Une maison calme.",
      estado: "revisada",
    });
  });

  it("answers 400 for an empty text and 404 for an unknown review, language or the original's language", async () => {
    const id = await crear();
    const vacio = await handleTraduccion(req("POST", `/panel/resenas/${id}/traducciones/fr`, { texto: " " }), String(id), "fr", dev, deps);
    expect(vacio.status).toBe(400);
    expect(await vacio.json()).toEqual({ error: "validation", fields: { texto: "required" } });
    for (const [rawId, idioma] of [["987654", "fr"], [String(id), "xx"], [String(id), "en"], ["abc", "fr"]] as const) {
      const r = await handleTraduccion(req("POST", `/panel/resenas/${rawId}/traducciones/${idioma}`, { texto: "x" }), rawId, idioma, dev, deps);
      expect(r.status, `${rawId}/${idioma}`).toBe(404);
      expect(await r.json()).toEqual({ error: "not_found" });
    }
    expect(await n("SELECT COUNT(*) AS n FROM resena_traducciones WHERE resena_id = ? AND estado = 'revisada'", id)).toBe(0);
  });

  it("retraducir without a key answers the row's state (pendiente) and changes only that language", async () => {
    const id = await crear();
    await handleTraduccion(req("POST", `/panel/resenas/${id}/traducciones/fr`, { texto: "Une maison." }), String(id), "fr", dev, deps);
    await fresh.db.prepare("UPDATE resena_traducciones SET estado = 'desactualizada', texto = 'Alt.' WHERE resena_id = ? AND idioma = 'de'").bind(id).run();
    const antes = await fresh.db.prepare("SELECT * FROM resena_traducciones WHERE resena_id = ? AND idioma <> 'de' ORDER BY idioma").bind(id).all();
    const r = await handleRetraducir(req("POST", `/panel/resenas/${id}/traducciones/de/retraducir`), String(id), "de", dev, deps);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ idioma: "de", estado: "pendiente" });
    const despues = await fresh.db.prepare("SELECT * FROM resena_traducciones WHERE resena_id = ? AND idioma <> 'de' ORDER BY idioma").bind(id).all();
    expect(despues.results).toEqual(antes.results);
  });

  it("retraducir answers 404 for an unknown review, language or the original's language", async () => {
    const id = await crear();
    for (const [rawId, idioma] of [["987654", "de"], [String(id), "xx"], [String(id), "en"], ["0", "de"]] as const) {
      const r = await handleRetraducir(req("POST", `/panel/resenas/${rawId}/traducciones/${idioma}/retraducir`), rawId, idioma, dev, deps);
      expect(r.status, `${rawId}/${idioma}`).toBe(404);
    }
  });
});

describe("DB failures", () => {
  it("answers 503 without a DB binding", async () => {
    const r = await handleResenaCrear(req("POST", "/panel/resenas/crear", emily), { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: "unavailable" });
  });

  it("answers 500 storage on a real D1 failure and logs only the sanitised summary", async () => {
    const vacia = await getUnmigratedD1();
    const lineas: string[] = [];
    const espia = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      lineas.push(args.map(String).join(" "));
    });
    try {
      const r = await handleResenaCrear(req("POST", "/panel/resenas/crear", emily), { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development", DB: vacia.db }, deps);
      expect(r.status).toBe(500);
      expect(await r.json()).toEqual({ error: "storage" });
      expect(lineas).toHaveLength(1);
      expect(lineas[0]).toMatch(/^panel resenas: D1 failure: /);
      expect(lineas[0]).not.toContain(ORIGINAL);
      expect(lineas[0]).not.toContain("Emily");
    } finally {
      espia.mockRestore();
      await vacia.dispose();
    }
  });
});
