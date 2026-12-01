// @not-prod-safe — writes ajustes and bloqueos in this file's own freshly migrated test-only local D1 and serves .ics files from a temp directory.
// The scheduled core (task adm-2.2; design D-4, R09 acceptance 5): handleScheduled — what the
// Worker's `scheduled` export delegates to — against a REAL local D1 and a REAL local HTTP server
// (scripts/serve-static.mjs). No HTTP mock (P-07).
import { mkdtempSync, writeFileSync } from "node:fs";
import type { IncomingMessage, Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handleScheduled } from "@/lib/server/cron";
// @ts-expect-error -- plain node:http helper written as .mjs so it also runs standalone (RD-34); typed below.
import { serveStatic as serveStaticUntyped } from "../../scripts/serve-static.mjs";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const serveStatic = serveStaticUntyped as (dir: string, port: number, opts?: { onRequest?: (req: IncomingMessage) => void }) => Promise<Server>;

const CONTROLLER: ScheduledController = { scheduledTime: Date.parse("2026-12-01T10:00:00Z"), cron: "0 * * * *", noRetry() {} };
const deps = { fetch: (i: RequestInfo | URL, init?: RequestInit) => fetch(i, init) };

let fresh: TestD1;
let server: Server;
let dir: string;
let base: string;
const recibidas: string[] = [];

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
  dir = mkdtempSync(path.join(tmpdir(), "cb-cron-"));
  server = await serveStatic(dir, 0, { onRequest: (req) => void recibidas.push(req.url ?? "") });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise((r) => server?.close(r));
  await fresh?.dispose();
});
beforeEach(async () => {
  recibidas.length = 0;
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare(
      "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL WHERE id = 1",
    ),
  ]);
});

const setUrl = (url: string | null) => fresh.db.prepare("UPDATE ajustes SET ical_import_url = ? WHERE id = 1").bind(url).run();
const ajustes = () =>
  fresh.db
    .prepare("SELECT ical_import_url, sync_ultima_en, sync_ultimo_resultado, sync_ultimo_detalle, sync_ultimos_eventos FROM ajustes WHERE id = 1")
    .first<Record<string, unknown>>();
const airbnb = async () =>
  (await fresh.db.prepare("SELECT llegada, salida, tipo_airbnb FROM bloqueos WHERE origen = 'airbnb' ORDER BY llegada").all()).results;

const UN_EVENTO = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Airbnb Inc//Hosting Calendar 0.8.8//EN",
  "BEGIN:VEVENT",
  "DTSTART;VALUE=DATE:20310620",
  "DTEND;VALUE=DATE:20310623",
  "UID:cron-1@airbnb.com",
  "SUMMARY:Reserved",
  "END:VEVENT",
  "END:VCALENDAR",
  "",
].join("\r\n");

describe("handleScheduled (the Worker's scheduled export delegates here)", () => {
  it("with a stored URL serving one VEVENT, stores that Airbnb block and records ok", async () => {
    writeFileSync(path.join(dir, "uno.ics"), UN_EVENTO);
    await setUrl(`${base}/uno.ics`);
    await handleScheduled(CONTROLLER, { DB: fresh.db, SITE_ENV: "development" }, deps);
    expect(await airbnb()).toEqual([{ llegada: "2031-06-20", salida: "2031-06-23", tipo_airbnb: "reserva" }]);
    const a = await ajustes();
    expect(a?.["sync_ultimo_resultado"]).toBe("ok");
    expect(String(a?.["sync_ultima_en"])).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(a?.["sync_ultimos_eventos"]).toBe(1);
    expect(recibidas).toEqual(["/uno.ics"]);
  });

  it("with no URL does nothing and records nothing", async () => {
    await handleScheduled(CONTROLLER, { DB: fresh.db, SITE_ENV: "development" }, deps);
    expect(await ajustes()).toEqual({
      ical_import_url: null,
      sync_ultima_en: null,
      sync_ultimo_resultado: null,
      sync_ultimo_detalle: null,
      sync_ultimos_eventos: null,
    });
    expect(await airbnb()).toEqual([]);
    expect(recibidas).toEqual([]);
  });

  it("records a failed sync and keeps the blocks", async () => {
    writeFileSync(path.join(dir, "uno.ics"), UN_EVENTO);
    await setUrl(`${base}/uno.ics`);
    await handleScheduled(CONTROLLER, { DB: fresh.db, SITE_ENV: "development" }, deps);
    writeFileSync(path.join(dir, "uno.ics"), "esto no es un calendario");
    await handleScheduled(CONTROLLER, { DB: fresh.db, SITE_ENV: "development" }, deps);
    expect(await airbnb()).toEqual([{ llegada: "2031-06-20", salida: "2031-06-23", tipo_airbnb: "reserva" }]);
    expect(await ajustes()).toMatchObject({ sync_ultimo_resultado: "error", sync_ultimo_detalle: "invalid_ical", sync_ultimos_eventos: 1 });
  });

  it("never throws: no DB binding, or a D1 failure, is logged without the URL", async () => {
    const lineas: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void lineas.push(a.map(String).join(" ")));
    const vacio = await getUnmigratedD1();
    try {
      await expect(handleScheduled(CONTROLLER, { SITE_ENV: "development" }, deps)).resolves.toBeUndefined();
      await expect(handleScheduled(CONTROLLER, { DB: vacio.db, SITE_ENV: "development" }, deps)).resolves.toBeUndefined();
    } finally {
      spy.mockRestore();
      await vacio.dispose();
    }
    expect(lineas).toHaveLength(2);
    expect(lineas[0]).toMatch(/^cron: no DB binding/);
    expect(lineas[1]).toMatch(/^cron: sync failed: .*no such table/i);
  });
});
