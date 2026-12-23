// @not-prod-safe — inserts solicitudes into the test-only local D1 (.wrangler/state-test).
// Data access of src/db/solicitudes.ts against REAL local D1 (getPlatformProxy, P-07):
// getPostcardById (6.4, gracias postcard) and the panel queries (7.2).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb, type Db } from "@/db/client";
import { getPostcardById, getSolicitud, insertSolicitud, listSolicitudes, updateEstado } from "@/db/solicitudes";
import { handleEstadoPost } from "@/lib/server/panel-solicitudes";
import { parseListQuery } from "@/lib/validation/panel";
import type { NewSolicitud } from "@/db/schema";
import { newId } from "@/lib/server/ids";
import { getFreshMigratedD1, getTestD1, type TestD1 } from "./setup/d1";

let d1: TestD1;
let db: Db;
beforeAll(async () => {
  d1 = await getTestD1();
  db = getDb(d1.db);
});
afterAll(async () => {
  await d1?.dispose();
});

const row = (over: Partial<NewSolicitud> = {}): NewSolicitud => ({
  id: newId(),
  creado_en: "2026-11-27T19:00:00.000Z",
  origen: "reservar",
  idioma: "es",
  nombre: "Ana Prueba",
  correo: "delivered@resend.dev",
  telefono: null,
  llegada: "2027-03-10",
  salida: "2027-03-14",
  huespedes: null,
  paquete: null,
  propuesta_slug: null,
  mensaje: null,
  ...over,
});

describe("getPostcardById", () => {
  it("returns exactly the postcard fields of a stored solicitud", async () => {
    const r = row({ huespedes: 3, telefono: "+52 612 000 0000", mensaje: "privado", paquete: "mar-abierto" });
    await insertSolicitud(db, r);
    expect(await getPostcardById(db, r.id)).toStrictEqual({
      nombre: "Ana Prueba",
      correo: "delivered@resend.dev",
      telefono: "+52 612 000 0000",
      llegada: "2027-03-10",
      salida: "2027-03-14",
      huespedes: 3,
      creado_en: "2026-11-27T19:00:00.000Z",
    });
  });

  it("keeps null telefono and huespedes as null", async () => {
    const r = row();
    await insertSolicitud(db, r);
    expect(await getPostcardById(db, r.id)).toMatchObject({ telefono: null, huespedes: null });
  });

  it("returns null for an unknown id and for malformed ids without throwing", async () => {
    expect(await getPostcardById(db, newId())).toBeNull();
    for (const bad of ["", "abc", "a".repeat(22), "x' OR '1'='1".padEnd(21, "x"), "abc/def/ghi/jkl/mnopqr"]) {
      expect(await getPostcardById(db, bad), bad).toBeNull();
    }
  });
});

describe("panel list, detail and estado (7.2)", () => {
  let fresh: TestD1;
  let pdb: Db;
  const agua: string[] = [];
  beforeAll(async () => {
    fresh = await getFreshMigratedD1();
    pdb = getDb(fresh.db);
    const at = (m: number) => new Date(Date.UTC(2026, 10, 1, 10, m)).toISOString();
    for (let m = 0; m < 30; m++) {
      const r = row({ origen: "experiencias-agua", creado_en: at(m), nombre: `Agua ${m}` });
      agua.push(r.id);
      await insertSolicitud(pdb, r);
    }
    for (let m = 30; m < 33; m++) await insertSolicitud(pdb, row({ origen: "reservar", creado_en: at(m) }));
    for (let m = 33; m < 35; m++) await insertSolicitud(pdb, row({ origen: "inicio", creado_en: at(m) }));
  });
  afterAll(async () => {
    await fresh?.dispose();
  });

  it("lists newest first, 25 per page, with the list columns only", async () => {
    const list = await listSolicitudes(pdb, {});
    expect(list).toMatchObject({ total: 35, page: 1, pageSize: 25, pageCount: 2 });
    expect(list.rows).toHaveLength(25);
    const dates = list.rows.map((r) => r.creado_en);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(Object.keys(list.rows[0] ?? {}).sort()).toEqual(["creado_en", "estado", "id", "idioma", "llegada", "nombre", "origen", "salida"]);
    expect(list.rows[0]?.origen).toBe("inicio");
  });

  it("filters by origen and paginates with clamped bounds", async () => {
    const p1 = await listSolicitudes(pdb, { origen: "experiencias-agua", page: 1 });
    expect(p1).toMatchObject({ total: 30, page: 1, pageCount: 2 });
    expect(p1.rows).toHaveLength(25);
    expect(p1.rows.every((r) => r.origen === "experiencias-agua")).toBe(true);
    const p2 = await listSolicitudes(pdb, { origen: "experiencias-agua", page: 2 });
    expect(p2.rows).toHaveLength(5);
    expect(p2.rows.map((r) => r.nombre)).toEqual(["Agua 4", "Agua 3", "Agua 2", "Agua 1", "Agua 0"]);
    expect(await listSolicitudes(pdb, { origen: "experiencias-agua", page: 3 })).toMatchObject({ page: 2 });
    expect(await listSolicitudes(pdb, { origen: "experiencias-agua", page: 0 })).toMatchObject({ page: 1 });
    const none = await listSolicitudes(pdb, { origen: "propuesta" });
    expect(none).toMatchObject({ total: 0, page: 1, pageCount: 1, rows: [] });
  });

  it("parses the list query from the URL, ignoring unknown values", () => {
    expect(parseListQuery(new URLSearchParams("estado=nueva&origen=reservar&page=2"))).toEqual({ estado: "nueva", origen: "reservar", page: 2 });
    expect(parseListQuery(new URLSearchParams("estado=archivada&origen=otro&page=abc"))).toEqual({ estado: null, origen: null, page: 1 });
    expect(parseListQuery(new URLSearchParams(""))).toEqual({ estado: null, origen: null, page: 1 });
    expect(parseListQuery(new URLSearchParams("page=-3"))).toMatchObject({ page: 1 });
  });

  it("gets every stored field of one solicitud, or null", async () => {
    const id = agua[7] as string;
    const s = await getSolicitud(pdb, id);
    expect(Object.keys(s ?? {})).toHaveLength(16);
    expect(s).toMatchObject({ id, nombre: "Agua 7", origen: "experiencias-agua", estado: "nueva", correo_error: null, salidaId: null });
    expect(await getSolicitud(pdb, newId())).toBeNull();
    expect(await getSolicitud(pdb, "../etc")).toBeNull();
  });

  it("updates estado and the estado filter finds it", async () => {
    const id = agua[3] as string;
    expect(await updateEstado(pdb, id, "respondida")).toBe(true);
    expect((await getSolicitud(pdb, id))?.estado).toBe("respondida");
    const filtered = await listSolicitudes(pdb, { estado: "respondida" });
    expect(filtered.rows.map((r) => r.id)).toEqual([id]);
    expect(await updateEstado(pdb, newId(), "respondida")).toBe(false);
  });

  describe("POST /panel/solicitudes/[id]/estado", () => {
    const SITE = "http://localhost:8787";
    const devEnv = () => ({ DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" });
    const post = (id: string, estado: string, init: { origin?: string | null; token?: string; query?: string; accept?: string } = {}) => {
      const headers = new Headers({ "Content-Type": "application/x-www-form-urlencoded" });
      if (init.accept !== undefined) headers.set("Accept", init.accept);
      if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
      if (init.token !== undefined) headers.set("Cf-Access-Jwt-Assertion", init.token);
      return new Request(`${SITE}/panel/solicitudes/${id}/estado${init.query ?? ""}`, {
        method: "POST",
        headers,
        body: new URLSearchParams({ estado }).toString(),
        redirect: "manual",
      });
    };
    const deps = { fetch };
    const estadoOf = async (id: string) => (await getSolicitud(pdb, id))?.estado;

    it("updates and redirects 303 back to the detail, keeping the list query", async () => {
      const id = agua[10] as string;
      const res = await handleEstadoPost(post(id, "confirmada", { query: "?estado=nueva&origen=reservar&page=2" }), id, devEnv(), deps);
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe(`${SITE}/panel/solicitudes/${id}?estado=nueva&origen=reservar&page=2`);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await estadoOf(id)).toBe("confirmada");
    });

    it("rejects an invalid estado with 400 and leaves D1 unchanged", async () => {
      const id = agua[11] as string;
      const res = await handleEstadoPost(post(id, "archivada"), id, devEnv(), deps);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "validation", fields: { estado: "invalid" } });
      expect(await estadoOf(id)).toBe("nueva");
    });

    it("answers 404 for an unknown or malformed id", async () => {
      for (const id of [newId(), "no-es-un-id"]) {
        const res = await handleEstadoPost(post(id, "respondida"), id, devEnv(), deps);
        expect(res.status, id).toBe(404);
        expect(await res.json()).toEqual({ error: "not_found" });
      }
    });

    it("answers 403 origin to a cross-origin or Origin-less POST", async () => {
      const id = agua[12] as string;
      for (const origin of ["https://otro.example", null]) {
        const res = await handleEstadoPost(post(id, "descartada", { origin }), id, devEnv(), deps);
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({ error: "origin" });
      }
      expect(await estadoOf(id)).toBe("nueva");
    });

    it("runs the Access guard first: 401 without a token, 403 with a malformed one, in production", async () => {
      const id = agua[13] as string;
      const prod = { DB: fresh.db, ACCESS_DEV_BYPASS: "1", SITE_ENV: "production", ACCESS_TEAM_DOMAIN: "[placeholder]", ACCESS_AUD: "[placeholder]" };
      const r401 = await handleEstadoPost(post(id, "descartada"), id, prod, deps);
      expect(r401.status).toBe(401);
      const r403 = await handleEstadoPost(post(id, "descartada", { token: "not-a-jwt" }), id, prod, deps);
      expect(r403.status).toBe(403);
      expect(await estadoOf(id)).toBe("nueva");
    });

    it("answers 200 {id, estado} instead of the 303 when Accept includes application/json (D-8)", async () => {
      const id = agua[15] as string;
      const res = await handleEstadoPost(post(id, "respondida", { accept: "application/json", query: "?page=2" }), id, devEnv(), deps);
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ id, estado: "respondida" });
      expect(await estadoOf(id)).toBe("respondida");
    });

    it("keeps the 303 for a browser form post (Accept without application/json)", async () => {
      const id = agua[16] as string;
      const res = await handleEstadoPost(post(id, "respondida", { accept: "text/html,application/xhtml+xml,*/*;q=0.8" }), id, devEnv(), deps);
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe(`${SITE}/panel/solicitudes/${id}`);
      expect(await estadoOf(id)).toBe("respondida");
    });

    it("answers 400 to a bad estado with and without Accept: application/json", async () => {
      const id = agua[17] as string;
      for (const accept of ["application/json", undefined]) {
        const res = await handleEstadoPost(post(id, "archivada", accept ? { accept } : {}), id, devEnv(), deps);
        expect(res.status, String(accept)).toBe(400);
        expect(await res.json()).toEqual({ error: "validation", fields: { estado: "invalid" } });
      }
      expect(await estadoOf(id)).toBe("nueva");
    });

    it("answers 503 without a DB binding", async () => {
      const res = await handleEstadoPost(post(agua[14] as string, "respondida"), agua[14] as string, { ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }, deps);
      expect(res.status).toBe(503);
    });
  });
});
