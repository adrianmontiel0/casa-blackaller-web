// @not-prod-safe — writes bloqueos and ajustes in this file's own freshly migrated test-only local D1.
// Token-protected iCalendar export (task adm-2.5; design D-3, D-6): handleCalendarioExport against a
// REAL local D1 — wrong / old / malformed token 404s, manual + propuesta only (never Airbnb, never a
// note), the headers, and the valid empty export.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { parseIcal } from "@/lib/calendario/ical";
import { handleCalendarioExport } from "@/lib/server/calendario-export";
import { getFreshMigratedD1, getUnmigratedD1, type TestD1 } from "./setup/d1";

const T0 = "2026-11-01T00:00:00.000Z";
let fresh: TestD1;
let token: string;

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  await fresh.db.batch([fresh.db.prepare("DELETE FROM bloqueos"), fresh.db.prepare("DELETE FROM liberaciones")]);
  token = (await fresh.db.prepare("SELECT ical_export_token AS t FROM ajustes WHERE id = 1").first<{ t: string }>())!.t;
});

const seed = (origen: string, llegada: string, salida: string, extra: Record<string, unknown> = {}) => {
  const row: Record<string, unknown> = { origen, llegada, salida, creado_en: T0, actualizado_en: T0, ...extra };
  const keys = Object.keys(row);
  return fresh.db.prepare(`INSERT INTO bloqueos (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`).bind(...Object.values(row)).run();
};
const env = () => ({ DB: fresh.db });

describe("GET /calendario/<token>.ics", () => {
  it("exports manual and proposal blocks only, without notes, with the private headers", async () => {
    await seed("manual", "2031-03-10", "2031-03-14", { nota: "Renta WhatsApp – familia López" });
    await seed("propuesta", "2031-05-01", "2031-05-04", { propuesta_id: 77 });
    await seed("airbnb", "2031-03-20", "2031-03-22", { tipo_airbnb: "reserva", uid: "airbnb-uid-1" });
    await seed("airbnb", "2031-03-25", "2031-03-27", { tipo_airbnb: "no_disponible" });
    const res = await handleCalendarioExport(`${token}.ics`, env());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("private, max-age=0, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    const text = await res.text();
    expect(text).toContain("DTSTART;VALUE=DATE:20310310\r\nDTEND;VALUE=DATE:20310314\r\nSUMMARY:No disponible");
    for (const leak of ["López", "Renta", "WhatsApp", "20310320", "20310325", "airbnb-uid-1"]) expect(text).not.toContain(leak);
    const parsed = parseIcal(text);
    expect(parsed.ok && parsed.eventos.map((e) => [e.llegada, e.salida])).toEqual([
      ["2031-03-10", "2031-03-14"],
      ["2031-05-01", "2031-05-04"],
    ]);
    expect(text.match(/BEGIN:VTIMEZONE/g)).toHaveLength(1);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("the empty export is a valid calendar with calprops, one VTIMEZONE and no VEVENT", async () => {
    await seed("airbnb", "2031-03-20", "2031-03-22", { tipo_airbnb: "reserva" });
    const res = await handleCalendarioExport(`${token}.ics`, env());
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:")).toBe(true);
    expect(text.match(/BEGIN:VTIMEZONE/g)).toHaveLength(1);
    expect(text).not.toContain("VEVENT");
    expect(parseIcal(text)).toEqual({ ok: true, eventos: [] });
  });

  it("answers 404 with no calendar data for a wrong, old, malformed or suffix-less token", async () => {
    await seed("manual", "2031-03-10", "2031-03-14");
    const viejo = token;
    const nuevo = "N".repeat(32);
    await fresh.db.prepare("UPDATE ajustes SET ical_export_token = ? WHERE id = 1").bind(nuevo).run();
    for (const raw of [
      `${"A".repeat(32)}.ics`,
      `${viejo}.ics`,
      nuevo,
      `${nuevo}.ICS`,
      `${nuevo}.ics.ics`,
      `${"N".repeat(31)}.ics`,
      `${"N".repeat(65)}.ics`,
      `${"N".repeat(31)}!.ics`,
      "../x.ics",
      "",
    ]) {
      const res = await handleCalendarioExport(raw, env());
      expect(res.status, raw).toBe(404);
      const body = await res.text();
      expect(body).not.toContain("VCALENDAR");
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    expect((await handleCalendarioExport(`${nuevo}.ics`, env())).status).toBe(200);
    await fresh.db.prepare("UPDATE ajustes SET ical_export_token = ? WHERE id = 1").bind(viejo).run();
  });

  it("503 without a DB binding, 500 on a D1 failure, never logging the token", async () => {
    expect((await handleCalendarioExport(`${token}.ics`, {})).status).toBe(503);
    const vacio = await getUnmigratedD1();
    const lineas: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => void lineas.push(a.map(String).join(" ")));
    try {
      const res = await handleCalendarioExport(`${token}.ics`, { DB: vacio.db });
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: "storage" });
    } finally {
      spy.mockRestore();
      await vacio.dispose();
    }
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatch(/^calendario export: D1 failure: /);
    expect(lineas[0]).not.toContain(token);
  });
});
