// @not-prod-safe — writes solicitudes and paquetes rows into this file's own freshly migrated test-only local D1.
// Change paquetes-panel (design D-5): step 9a of POST /api/solicitud on a REAL local D1 and the REAL
// Turnstile siteverify (Cloudflare's always-pass test secret). A paquete other than "aun-no-se" must be
// a D1 package of the form's world; the six original keys keep working (seeded by migration 0006); a
// package added in the panel is accepted and its D1 name reaches both emails (the mail recorder: no
// RESEND_API_KEY, SITE_ENV development). Only email is recorded instead of sent (P-07).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db/client";
import { crearPaquete } from "@/db/paquetes";
import { getPostcardById, insertSolicitud, listSolicitudes } from "@/db/solicitudes";
import type { SolicitudEnv } from "@/lib/server/env";
import type { OutgoingEmail } from "@/lib/server/resend";
import { handleSolicitud } from "@/lib/server/solicitud";
import { COLUMNAS_TEXTO, type ColumnaPaquete } from "@/lib/validation/paquete";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
let d1: TestD1;
let empty: TestD1;
beforeAll(async () => {
  [d1, empty] = await Promise.all([getFreshMigratedD1(), getUnmigratedD1()]);
  const vacio = Object.fromEntries(COLUMNAS_TEXTO.map((c) => [c, null])) as Record<ColumnaPaquete, string | null>;
  const db = getDb(d1.db);
  await crearPaquete(db, { ...vacio, mundo: "agua", activo: true, nombre_es: "Buceo nocturno prueba", nombre_en: "Night dive test", descripcion_es: "x" }, new Date());
  await crearPaquete(db, { ...vacio, mundo: "agua", activo: false, nombre_es: "Oculto prueba", descripcion_es: "x" }, new Date());
});
afterAll(async () => {
  await Promise.all([d1?.dispose(), empty?.dispose()]);
});

const env = (db: D1Database = d1.db): SolicitudEnv => ({
  DB: db,
  TURNSTILE_SECRET: "1x0000000000000000000000000000000AA",
  RESEND_API_KEY: undefined,
  OWNER_EMAIL: "delivered@resend.dev",
  FROM_EMAIL: "[placeholder]",
  FROM_NAME: "Casa Blackaller",
  SITE_ENV: "development",
  NEXT_PUBLIC_SITE_URL: SITE,
});

const enviar = async (over: Record<string, unknown>, db?: D1Database, transporte = fetch) => {
  const recorded: OutgoingEmail[] = [];
  const body = {
    nombre: "Ana Prueba",
    correo: "delivered@resend.dev",
    llegada: "2027-05-10",
    salida: "2027-05-12",
    huespedes: 2,
    origen: "experiencias-agua",
    idioma: "en",
    turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
    sitio_web: "",
    ...over,
  };
  const res = await handleSolicitud(
    new Request(`${SITE}/api/solicitud`, { method: "POST", headers: { "Content-Type": "application/json", Origin: SITE }, body: JSON.stringify(body) }),
    env(db),
    { fetch: transporte, recorder: (e) => recorded.push(e), now: () => new Date("2027-01-01T12:00:00Z") },
  );
  return { res, json: (await res.json()) as Record<string, unknown>, recorded };
};
const guardada = (id: unknown) => d1.db.prepare("SELECT paquete, origen FROM solicitudes WHERE id = ?").bind(String(id)).first();
const total = async () => (await d1.db.prepare("SELECT COUNT(*) AS n FROM solicitudes").first<{ n: number }>())?.n ?? 0;

describe("POST /api/solicitud step 9a: the paquete against D1", () => {
  it("stores canonical activity dates independently of lodging, without consuming seats or leaking private prices", async () => {
    await d1.db.prepare(`INSERT INTO paquete_temporadas (id, paquete_id, anio, etiqueta, estado, visible, creado_en, actualizado_en)
      SELECT 601, id, 2027, 'Verano', 'abierta', 1, datetime('now'), datetime('now') FROM paquetes WHERE clave = 'bautismo-de-buceo'`).run();
    await d1.db.prepare(`INSERT INTO paquete_salidas (id, temporada_id, inicio, fin, plazas, estado, visible, precio_centavos,
      moneda, modalidad, creado_en, actualizado_en) VALUES
      (601,601,'2027-08-10','2027-08-10',2,'disponible',1,89123765,'USD','grupo',datetime('now'),datetime('now')),
      (602,601,'2027-08-11','2027-08-13',NULL,'disponible',1,NULL,NULL,NULL,datetime('now'),datetime('now')),
      (603,601,'2027-08-15','2027-08-16',NULL,'agotada',1,NULL,NULL,NULL,datetime('now'),datetime('now')),
      (604,601,'2027-08-20','2027-08-21',NULL,'disponible',0,NULL,NULL,NULL,datetime('now'),datetime('now')),
      (605,601,'2027-01-01','2027-01-02',NULL,'disponible',1,NULL,NULL,NULL,datetime('now'),datetime('now'))`).run();
    await d1.db.prepare(`INSERT INTO bloqueos (origen,llegada,salida,creado_en,actualizado_en)
      VALUES ('manual','2027-08-10','2027-08-14',datetime('now'),datetime('now'))`).run();
    const db = getDb(d1.db);
    const solicitar = (over: Record<string, unknown>) => enviar({
      paquete: "bautismo-de-buceo", salida_id: 601, llegada: undefined, salida: undefined, huespedes: 1, ...over,
    }, d1.db, async () => Response.json({ success: true }));
    const antes = await total();
    const estancia = { paquete: null, origen: "reservar", salida_id: undefined, llegada: "2027-08-10" };
    expect((await solicitar({ ...estancia, salida: "2027-08-11" })).json.fields).toEqual({ llegada: "no_disponible" });
    expect((await solicitar({ ...estancia, salida: "2027-08-10" })).json.fields).toEqual({ salida: "after_llegada" });
    for (const over of [{ salida_id: 603 }, { salida_id: 604 }, { salida_id: 605 }, { huespedes: null },
      { huespedes: 0 }, { huespedes: 25 }, { propuesta_slug: "incompatible" }, { paquete: "desconocido" }]) {
      expect((await solicitar(over)).res.status).toBe(400);
    }
    expect((await solicitar({ huespedes: 3 })).json.fields).toEqual({ salida_id: "capacity" });
    expect(await total()).toBe(antes);
    const { res, json, recorded } = await solicitar({});
    expect(res.status).toBe(200);
    expect(recorded).toHaveLength(2);
    for (const mail of recorded) {
      expect(mail.text).toContain("Verano 2027");
      expect(mail.text).toContain("2027-08-10");
      expect(JSON.stringify(mail)).not.toMatch(/USD|89123765|check.in|check.out/i);
    }
    expect(await getPostcardById(db, String(json.id))).toMatchObject({
      llegada: "2027-08-10", salida: "2027-08-10", experiencia: "Bautismo de buceo · Verano · 2027",
    });
    expect((await listSolicitudes(db, {})).rows.find(r => r.id === json.id)?.expedicion).toContain("Verano");
    expect(await d1.db.prepare("SELECT plazas FROM paquete_salidas WHERE id=601").first()).toEqual({ plazas: 2 });
    const multi = await solicitar({ salida_id: 602, huespedes: 24, llegada: "2030-01-01", salida: "2030-02-01" });
    expect(multi.res.status).toBe(200);
    expect(await getPostcardById(db, String(multi.json.id))).toMatchObject({ llegada: "2027-08-11", salida: "2027-08-13" });
    const row = { id: "cb06aaaaaaaaaaaaaaaaa", creado_en: "2027-01-01T12:00:00Z", origen: "experiencias-agua",
      idioma: "es", nombre: "Prueba", correo: "p@example.com", llegada: "2027-08-10", salida: "2027-08-10",
      huespedes: 2, paquete: "bautismo-de-buceo", salidaId: 601 } as const;
    expect(await insertSolicitud(db, { ...row, salida: "2027-08-11" })).toBe(false);
    await d1.db.prepare("UPDATE paquete_salidas SET plazas = 1 WHERE id = 601").run();
    expect(await insertSolicitud(db, row)).toBe(false);
    await d1.db.prepare("UPDATE paquete_temporadas SET estado = 'cerrada' WHERE id = 601").run();
    expect(await insertSolicitud(db, { ...row, huespedes: 1 })).toBe(false);
    expect((await solicitar({})).res.status).toBe(400);
    expect(await total()).toBe(antes + 2);
  });

  it("requires a matching, public, available departure and never consumes seats", async () => {
    await d1.db.prepare(`INSERT INTO paquete_temporadas (paquete_id, anio, estado, visible, creado_en, actualizado_en)
      SELECT id, 2027, 'abierta', 1, datetime('now'), datetime('now') FROM paquetes WHERE clave = 'pecios-y-arrecife'`).run();
    await d1.db.prepare(`INSERT INTO paquete_salidas (id, temporada_id, inicio, fin, plazas, estado, visible, creado_en, actualizado_en)
      SELECT 501, id, '2027-05-10', '2027-05-10', 3, 'disponible', 1, datetime('now'), datetime('now')
      FROM paquete_temporadas WHERE paquete_id = (SELECT id FROM paquetes WHERE clave = 'pecios-y-arrecife')`).run();
    const enviarSalida = (over: Record<string, unknown>) =>
      enviar({ paquete: "pecios-y-arrecife", salida_id: 501, ...over }, d1.db, async () => Response.json({ success: true }));
    const antes = await total();
    for (const over of [{ salida_id: 0 }, { salida_id: 1.5 }, { salida_id: "501" }, { salida_id: 502 }, { paquete: "bautismo-de-buceo" },
      { paquete: "aun-no-se" }, { paquete: null }, { origen: "reservar" }, { origen: "experiencias-tierra" }]) {
      expect((await enviarSalida(over)).res.status, JSON.stringify(over)).toBe(400);
    }
    expect(await total()).toBe(antes);
    const accepted = await enviarSalida({});
    expect(accepted.res.status).toBe(200);
    expect(await d1.db.prepare("SELECT salida_id FROM solicitudes WHERE id = ?").bind(accepted.json["id"]).first()).toEqual({ salida_id: 501 });
    expect(await d1.db.prepare("SELECT plazas FROM paquete_salidas WHERE id = 501").first()).toEqual({ plazas: 3 });
    await d1.db.prepare("UPDATE paquete_salidas SET plazas = 0 WHERE id = 501").run();
    // A concurrent close must also be caught when a previously validated request reaches D1.
    expect(await insertSolicitud(getDb(d1.db), {
      id: "cb05aaaaaaaaaaaaaaaaa", creado_en: "2027-01-01T12:00:00Z", origen: "experiencias-agua",
      idioma: "es", nombre: "Prueba", correo: "p@example.com", llegada: "2027-05-10", salida: "2027-05-12",
      paquete: "pecios-y-arrecife", salidaId: 501,
    })).toBe(false);
    expect((await enviarSalida({})).res.status).toBe(400);
    expect(await total()).toBe(antes + 1);
  });

  it("accepts an original key (backward compatibility) and labels it from D1 in both emails", async () => {
    const { res, json, recorded } = await enviar({ paquete: "pecios-y-arrecife" });
    expect(res.status).toBe(200);
    expect(await guardada(json["id"])).toEqual({ paquete: "pecios-y-arrecife", origen: "experiencias-agua" });
    const [owner, guest] = [recorded.find((e) => e.meta?.template === "owner"), recorded.find((e) => e.meta?.template === "guest")];
    expect(owner?.text).toContain("Pecios y arrecife");
    expect(guest?.text).toContain("Wrecks and reef");
  });

  it("accepts a package added in the panel; the guest email falls back to Spanish only where no translation exists", async () => {
    const r = await enviar({ paquete: "buceo-nocturno-prueba" });
    expect(r.res.status).toBe(200);
    expect(await guardada(r.json["id"])).toMatchObject({ paquete: "buceo-nocturno-prueba" });
    expect(r.recorded.find((e) => e.meta?.template === "guest")?.text).toContain("Night dive test");
    expect(r.recorded.find((e) => e.meta?.template === "owner")?.text).toContain("Buceo nocturno prueba");
    const fr = await enviar({ paquete: "buceo-nocturno-prueba", idioma: "fr" });
    expect(fr.recorded.find((e) => e.meta?.template === "guest")?.text).toContain("Buceo nocturno prueba");
  });

  it("accepts a hidden package (page loaded before it was hidden) and aun-no-se", async () => {
    expect((await enviar({ paquete: "oculto-prueba" })).res.status).toBe(200);
    const a = await enviar({ paquete: "aun-no-se" });
    expect(a.res.status).toBe(200);
    expect(await guardada(a.json["id"])).toMatchObject({ paquete: "aun-no-se" });
  });

  it("refuses an unknown key and another world's package with paquete:unknown, storing nothing", async () => {
    const antes = await total();
    for (const over of [{ paquete: "paquete-inventado" }, { paquete: "pinturas-rupestres" }, { paquete: "pecios-y-arrecife", origen: "experiencias-tierra" }]) {
      const { res, json } = await enviar(over);
      expect(res.status, JSON.stringify(over)).toBe(400);
      expect(json).toEqual({ error: "validation", fields: { paquete: "unknown" } });
    }
    expect(await total()).toBe(antes);
  });

  it("a deleted package is refused from then on, while the request that chose it keeps its key", async () => {
    const r = await enviar({ paquete: "mar-abierto" });
    expect(r.res.status).toBe(200);
    await d1.db.prepare("DELETE FROM paquetes WHERE clave = 'mar-abierto'").run();
    expect(await guardada(r.json["id"])).toMatchObject({ paquete: "mar-abierto" });
    expect((await enviar({ paquete: "mar-abierto" })).json).toEqual({ error: "validation", fields: { paquete: "unknown" } });
  });

  it("fails closed with 500 storage when the lookup hits a real D1 failure", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { res, json } = await enviar({ paquete: "pecios-y-arrecife" }, empty.db);
    expect(res.status).toBe(500);
    expect(json).toEqual({ error: "storage" });
    expect(String(error.mock.calls[0]?.[0])).toMatch(/^solicitud: paquete lookup failed: /);
    error.mockRestore();
  });
});
