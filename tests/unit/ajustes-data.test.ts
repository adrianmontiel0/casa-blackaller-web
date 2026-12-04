// @not-prod-safe — writes ajustes and bloqueos in this file's own freshly migrated test-only local D1.
// Settings singleton (task adm-1.2, src/db/ajustes.ts; design D-1, D-4, D-7, D-17) against a REAL
// local D1 (P-07): column-scoped setters, the URL-guarded sync-result write and the URL clear.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb, type Db } from "@/db/client";
import {
  borrarUrlImportacion,
  getAjustes,
  registrarSync,
  setAirbnb,
  setDatosPago,
  setTokenExportacion,
  setUrlImportacion,
} from "@/db/ajustes";
import { newExportToken } from "@/lib/server/ids";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

let fresh: TestD1;
let db: Db;
let tokenSemilla = "";
beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  db = getDb(fresh.db);
  tokenSemilla = (await getAjustes(db)).ical_export_token;
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare(
      "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL, airbnb_calificacion = NULL, airbnb_resenas = NULL, airbnb_url = NULL, sello_superanfitrion = 0, sello_luxe = 0 WHERE id = 1",
    ),
  ]);
});

const T1 = new Date("2026-12-01T10:00:00.000Z");
const T2 = new Date("2026-12-01T11:00:00.000Z");
const URL_A = "https://www.airbnb.com/calendar/ical/1.ics?s=a";
const URL_B = "https://www.airbnb.mx/calendar/ical/2.ics?s=b";
const AIRBNB = { calificacion: 498, resenas: 132, url: "https://www.airbnb.mx/rooms/123456", superanfitrion: true, luxe: false };

describe("getAjustes", () => {
  it("reads the seeded singleton", async () => {
    const a = await getAjustes(db);
    expect(a).toMatchObject({
      id: 1,
      ical_import_url: null,
      sync_ultima_en: null,
      sync_ultimo_resultado: null,
      sync_ultimo_detalle: null,
      sync_ultimos_eventos: null,
      airbnb_calificacion: null,
      airbnb_resenas: null,
      airbnb_url: null,
      sello_superanfitrion: false,
      sello_luxe: false,
    });
    expect(tokenSemilla).toMatch(/^[0-9a-f]{48}$/);
  });
});

describe("column-scoped setters (design D-1)", () => {
  it("setters of different groups never clobber each other", async () => {
    await setUrlImportacion(db, URL_A, T1);
    await setAirbnb(db, AIRBNB, T2);
    const a = await getAjustes(db);
    expect(a).toMatchObject({
      ical_import_url: URL_A,
      airbnb_calificacion: 498,
      airbnb_resenas: 132,
      airbnb_url: AIRBNB.url,
      sello_superanfitrion: true,
      sello_luxe: false,
      actualizado_en: T2.toISOString(),
    });
    await setUrlImportacion(db, URL_B, T1);
    expect(await getAjustes(db)).toMatchObject({ ical_import_url: URL_B, airbnb_calificacion: 498, sello_superanfitrion: true, actualizado_en: T1.toISOString() });
  });

  it("stores NULLs for empty Airbnb values", async () => {
    await setAirbnb(db, AIRBNB, T1);
    await setAirbnb(db, { calificacion: null, resenas: null, url: null, superanfitrion: false, luxe: true }, T2);
    expect(await getAjustes(db)).toMatchObject({ airbnb_calificacion: null, airbnb_resenas: null, airbnb_url: null, sello_superanfitrion: false, sello_luxe: true });
  });

  it("regenerates the export token without touching other groups", async () => {
    await setUrlImportacion(db, URL_A, T1);
    await setAirbnb(db, AIRBNB, T1);
    const token = newExportToken();
    await setTokenExportacion(db, token, T2);
    expect(await getAjustes(db)).toMatchObject({ ical_export_token: token, ical_import_url: URL_A, airbnb_calificacion: 498, actualizado_en: T2.toISOString() });
    await setTokenExportacion(db, tokenSemilla, T2);
  });
});

describe("setDatosPago (Run 4 item 8, design D-3)", () => {
  const PAGO = { banco: "Banco de prueba", beneficiario: "Beneficiario de prueba", clabe: "012345678901234568", whatsapp: "523312345678" };
  it("writes only the payment columns plus actualizado_en", async () => {
    await setUrlImportacion(db, URL_A, T1);
    await setAirbnb(db, AIRBNB, T1);
    await setDatosPago(db, PAGO, T2);
    expect(await getAjustes(db)).toMatchObject({
      pago_banco: PAGO.banco,
      pago_beneficiario: PAGO.beneficiario,
      pago_clabe: PAGO.clabe,
      pago_whatsapp: PAGO.whatsapp,
      ical_import_url: URL_A,
      airbnb_calificacion: 498,
      actualizado_en: T2.toISOString(),
    });
    // And the other groups' setters leave it alone.
    await setAirbnb(db, { calificacion: null, resenas: null, url: null, superanfitrion: false, luxe: false }, T1);
    expect(await getAjustes(db)).toMatchObject({ pago_clabe: PAGO.clabe, pago_whatsapp: PAGO.whatsapp });
  });
  it("stores NULLs for empty values", async () => {
    await setDatosPago(db, PAGO, T1);
    await setDatosPago(db, { banco: null, beneficiario: null, clabe: null, whatsapp: null }, T2);
    expect(await getAjustes(db)).toMatchObject({ pago_banco: null, pago_beneficiario: null, pago_clabe: null, pago_whatsapp: null });
  });
});

describe("registrarSync (design D-4 URL guard)", () => {
  it("records ok and error results while the URL read is still stored", async () => {
    await setUrlImportacion(db, URL_A, T1);
    expect(await registrarSync(db, URL_A, { resultado: "ok", eventos: 12 }, T2)).toBe(true);
    expect(await getAjustes(db)).toMatchObject({ sync_ultima_en: T2.toISOString(), sync_ultimo_resultado: "ok", sync_ultimo_detalle: null, sync_ultimos_eventos: 12 });
    expect(await registrarSync(db, URL_A, { resultado: "error", detalle: "http_403" }, T1)).toBe(true);
    expect(await getAjustes(db)).toMatchObject({ sync_ultima_en: T1.toISOString(), sync_ultimo_resultado: "error", sync_ultimo_detalle: "http_403" });
  });

  it("writes nothing when the URL changed or was cleared", async () => {
    await setUrlImportacion(db, URL_B, T1);
    expect(await registrarSync(db, URL_A, { resultado: "ok", eventos: 3 }, T2)).toBe(false);
    expect(await registrarSync(db, URL_A, { resultado: "error", detalle: "timeout" }, T2)).toBe(false);
    expect(await getAjustes(db)).toMatchObject({ sync_ultima_en: null, sync_ultimo_resultado: null, sync_ultimo_detalle: null, sync_ultimos_eventos: null });
  });
});

describe("borrarUrlImportacion (design D-7 importar, D-17 item 5)", () => {
  it("nulls the URL and every sync column and deletes only the Airbnb blocks, in one batch", async () => {
    await setUrlImportacion(db, URL_A, T1);
    await setAirbnb(db, AIRBNB, T1);
    await registrarSync(db, URL_A, { resultado: "ok", eventos: 2 }, T1);
    const ins = (origen: string, extra: string, llegada: string) =>
      fresh.db
        .prepare(`INSERT INTO bloqueos (origen, llegada, salida, creado_en, actualizado_en${extra ? `, ${extra.split("=")[0]}` : ""}) VALUES (?, ?, ?, ?, ?${extra ? ", ?" : ""})`)
        .bind(origen, llegada, `${llegada.slice(0, 8)}28`, T1.toISOString(), T1.toISOString(), ...(extra ? [extra.split("=")[1]] : []))
        .run();
    await ins("manual", "", "2031-06-01");
    await ins("propuesta", "propuesta_id=7", "2031-07-01");
    await ins("airbnb", "tipo_airbnb=reserva", "2031-08-01");
    await ins("airbnb", "tipo_airbnb=no_disponible", "2031-09-01");
    await borrarUrlImportacion(db, T2);
    expect(await getAjustes(db)).toMatchObject({
      ical_import_url: null,
      sync_ultima_en: null,
      sync_ultimo_resultado: null,
      sync_ultimo_detalle: null,
      sync_ultimos_eventos: null,
      airbnb_calificacion: 498,
      airbnb_url: AIRBNB.url,
      sello_superanfitrion: true,
      actualizado_en: T2.toISOString(),
    });
    const origenes = (await fresh.db.prepare("SELECT origen FROM bloqueos ORDER BY llegada").all<{ origen: string }>()).results.map((r) => r.origen);
    expect(origenes).toEqual(["manual", "propuesta"]);
  });
});
