// @prod-safe — pure parser/writer tests: no D1, no network, reads fixture files only.
// iCalendar parser and RFC 5545 writer (task adm-2.1; design D-3, D-17 item 1): Airbnb-shaped
// VALUE=DATE exports, folding, BOM, LF-only, case-insensitive names, quote-aware parameters, the one
// reduction of date-times to America/Mazatlan dates, DURATION, cancelled and invalid calendars, the
// SUMMARY classification (never returned), and the writer's CRLF / folding / escaping / VTIMEZONE.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { escaparTexto, escribirIcal, parseIcal, plegarLinea } from "@/lib/calendario/ical";

const FIX = path.join(import.meta.dirname, "fixtures/ical");
const fixture = (name: string) => readFileSync(path.join(FIX, name), "utf8");

/** A calendar with the given VEVENT bodies (each an array of content lines), CRLF. */
const cal = (...eventos: string[][]) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//EN", ...eventos.flatMap((e) => ["BEGIN:VEVENT", ...e, "END:VEVENT"]), "END:VCALENDAR", ""].join(
    "\r\n",
  );

const ok = (text: string) => {
  const r = parseIcal(text);
  if (!r.ok) throw new Error("expected ok:true");
  return r.eventos;
};
const rango = (text: string) => ok(text).map((e) => [e.llegada, e.salida]);

describe("parseIcal: fixtures", () => {
  it("reads an Airbnb-shaped export (CRLF, folded DESCRIPTION, VALUE=DATE)", () => {
    expect(ok(fixture("airbnb-export.ics"))).toEqual([
      { llegada: "2031-06-01", salida: "2031-06-05", uid: "1418fb94e984-0000000000000000000000000000aaaa@airbnb.com", tipo: "reserva" },
      { llegada: "2031-06-10", salida: "2031-06-12", uid: "7f3d9e1a2b4c-0000000000000000000000000000bbbb@airbnb.com", tipo: "no_disponible" },
    ]);
  });

  it("strips a leading BOM, accepts LF-only and matches names case-insensitively", () => {
    expect(ok(fixture("bom-lf-mixed-case.ics"))).toEqual([
      { llegada: "2031-07-01", salida: "2031-07-03", uid: "lower-1@fixture", tipo: "no_disponible" },
      { llegada: "2031-07-10", salida: "2031-07-11", uid: "lower-2@fixture", tipo: "reserva" },
    ]);
  });

  it("unfolds continuation lines (space and TAB) before reading UID and SUMMARY", () => {
    expect(ok(fixture("folded.ics"))).toEqual([
      {
        llegada: "2031-08-01",
        salida: "2031-08-04",
        uid: "folded-uid-0123456789-0123456789-0123456789-0123456789-0123456789@fixture",
        tipo: "no_disponible",
      },
    ]);
  });
});

describe("parseIcal: content-line scanner (RFC 5545 §3.1)", () => {
  it("parses a quoted TZID and an unknown quoted parameter holding ':' and ';'", () => {
    expect(rango(cal(['DTSTART;TZID="America/Mexico_City":20310310T230000', 'DTEND;X-FOO="a:b;c";VALUE=DATE:20310314']))).toEqual([
      ["2031-03-10", "2031-03-14"],
    ]);
  });

  it("rejects an unterminated quote", () => {
    expect(parseIcal(cal(['DTSTART;X-FOO="abc:20310310', "DTEND;VALUE=DATE:20310314"]))).toEqual({ ok: false });
  });

  it("rejects a content line without a value", () => {
    expect(parseIcal(cal(["DTSTART;VALUE=DATE:20310310", "DTEND;VALUE=DATE"]))).toEqual({ ok: false });
  });

  it("ignores properties of a nested VALARM", () => {
    const text = cal(["DTSTART;VALUE=DATE:20310310", "DTEND;VALUE=DATE:20310312", "BEGIN:VALARM", "DURATION:P9D", "STATUS:CANCELLED", "END:VALARM"]);
    expect(rango(text)).toEqual([["2031-03-10", "2031-03-12"]]);
  });
});

describe("parseIcal: one reduction to the America/Mazatlan date (design D-3)", () => {
  it("keeps a floating date-time as written", () => {
    expect(rango(cal(["DTSTART:20310310T230000", "DTEND:20310314T010000"]))).toEqual([["2031-03-10", "2031-03-14"]]);
  });

  it("converts a UTC date-time before 07:00Z to the previous local date", () => {
    expect(rango(cal(["DTSTART:20310310T030000Z", "DTEND:20310314T030000Z"]))).toEqual([["2031-03-09", "2031-03-13"]]);
    expect(rango(cal(["DTSTART:20310310T080000Z", "DTEND:20310314T080000Z"]))).toEqual([["2031-03-10", "2031-03-14"]]);
  });

  it("resolves TZID=Europe/Madrid wall time crossing midnight", () => {
    expect(rango(cal(["DTSTART;TZID=Europe/Madrid:20310311T050000", "DTEND;TZID=Europe/Madrid:20310313T050000"]))).toEqual([
      ["2031-03-10", "2031-03-12"],
    ]);
  });

  it("an unknown TZID makes the calendar invalid", () => {
    expect(parseIcal(cal(["DTSTART;TZID=Mars/Olympus:20310310T120000", "DTEND;VALUE=DATE:20310312"]))).toEqual({ ok: false });
  });

  it("rejects impossible dates and times", () => {
    expect(parseIcal(cal(["DTSTART;VALUE=DATE:20310231"]))).toEqual({ ok: false });
    expect(parseIcal(cal(["DTSTART:20310310T250000"]))).toEqual({ ok: false });
    expect(parseIcal(cal(["DTSTART;VALUE=DATE:2031031"]))).toEqual({ ok: false });
  });
});

describe("parseIcal: end of the stay", () => {
  it("DURATION without DTEND: P3D, PT36H, P1W, P1DT12H", () => {
    expect(rango(cal(["DTSTART;VALUE=DATE:20310310", "DURATION:P3D"]))).toEqual([["2031-03-10", "2031-03-13"]]);
    expect(rango(cal(["DTSTART:20310310T000000", "DURATION:PT36H"]))).toEqual([["2031-03-10", "2031-03-11"]]);
    expect(rango(cal(["DTSTART;VALUE=DATE:20310310", "DURATION:P1W"]))).toEqual([["2031-03-10", "2031-03-17"]]);
    expect(rango(cal(["DTSTART:20310310T120000", "DURATION:+P1DT12H"]))).toEqual([["2031-03-10", "2031-03-12"]]);
  });

  it("a negative or unparsable DURATION makes the calendar invalid", () => {
    for (const d of ["-P1D", "P3X", "P", "PT", "P1DT", "3D", "P1D2W"]) {
      expect(parseIcal(cal(["DTSTART;VALUE=DATE:20310310", `DURATION:${d}`])), d).toEqual({ ok: false });
    }
  });

  it("an out-of-range DURATION or date makes the calendar invalid instead of throwing (review round 1)", () => {
    for (const d of ["P99999999D", "P99999999999W", "PT99999999999999999999H"]) {
      expect(parseIcal(cal(["DTSTART;VALUE=DATE:20310310", `DURATION:${d}`])), d).toEqual({ ok: false });
    }
    expect(parseIcal(cal(["DTSTART:20310310T120000Z", "DURATION:P99999999D"]))).toEqual({ ok: false });
    expect(parseIcal(cal(["DTSTART;TZID=Europe/Madrid:20310310T120000", "DURATION:P99999999D"]))).toEqual({ ok: false });
    // An end past year 9999 cannot be a YYYY-MM-DD date.
    expect(parseIcal(cal(["DTSTART;VALUE=DATE:99991231", "DURATION:P2D"]))).toEqual({ ok: false });
  });

  it("a date-time whose instant falls before year 1 AD (BC) makes the calendar invalid (review round 3)", () => {
    for (const dtstart of ["DTSTART:00010101T000000Z", "DTSTART:00000101T000000Z", "DTSTART;TZID=America/Mazatlan:00000101T000000"]) {
      expect(parseIcal(cal([dtstart])), dtstart).toEqual({ ok: false });
    }
  });

  it("years 0000-0099 keep their year (never shifted to 19xx)", () => {
    expect(rango(cal(["DTSTART;VALUE=DATE:00500310", "DTEND;VALUE=DATE:00500314"]))).toEqual([["0050-03-10", "0050-03-14"]]);
    expect(rango(cal(["DTSTART:00500310T120000", "DTEND:00500311T120000"]))).toEqual([["0050-03-10", "0050-03-11"]]);
    expect(rango(cal(["DTSTART;VALUE=DATE:00991231"]))).toEqual([["0099-12-31", "0100-01-01"]]);
    expect(rango(cal(["DTSTART;VALUE=DATE:00000101", "DURATION:P1D"]))).toEqual([["0000-01-01", "0000-01-02"]]);
  });

  it("a missing or non-later end becomes DTSTART + 1 day", () => {
    expect(rango(cal(["DTSTART;VALUE=DATE:20310310"]))).toEqual([["2031-03-10", "2031-03-11"]]);
    expect(rango(cal(["DTSTART;VALUE=DATE:20310310", "DTEND;VALUE=DATE:20310310"]))).toEqual([["2031-03-10", "2031-03-11"]]);
    expect(rango(cal(["DTSTART;VALUE=DATE:20310310", "DTEND;VALUE=DATE:20310301"]))).toEqual([["2031-03-10", "2031-03-11"]]);
    expect(rango(cal(["DTSTART;VALUE=DATE:20311231"]))).toEqual([["2031-12-31", "2032-01-01"]]);
  });

  it("an unparsable DTEND makes the calendar invalid", () => {
    expect(parseIcal(cal(["DTSTART;VALUE=DATE:20310310", "DTEND;VALUE=DATE:mañana"]))).toEqual({ ok: false });
  });
});

describe("parseIcal: events skipped and calendars refused", () => {
  it("skips cancelled events in any case", () => {
    const text = cal(
      ["DTSTART;VALUE=DATE:20310310", "DTEND;VALUE=DATE:20310312", "STATUS:CANCELLED"],
      ["DTSTART;VALUE=DATE:20310315", "DTEND;VALUE=DATE:20310316", "status:Cancelled"],
      ["DTSTART;VALUE=DATE:20310320", "DTEND;VALUE=DATE:20310321", "STATUS:CONFIRMED"],
    );
    expect(rango(text)).toEqual([["2031-03-20", "2031-03-21"]]);
  });

  it("refuses garbage, a missing END:VCALENDAR, a VEVENT without DTSTART and an empty text", () => {
    expect(parseIcal("esto no es un calendario")).toEqual({ ok: false });
    expect(parseIcal("")).toEqual({ ok: false });
    expect(parseIcal("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toEqual({ ok: false });
    expect(parseIcal(cal(["DTEND;VALUE=DATE:20310312", "UID:x"]))).toEqual({ ok: false });
    expect(parseIcal(`<html>${cal(["DTSTART;VALUE=DATE:20310310"])}`)).toEqual({ ok: false });
  });

  it("accepts exactly one VCALENDAR: a second one makes the text invalid", () => {
    const uno = cal(["DTSTART;VALUE=DATE:20310310"]);
    expect(parseIcal(uno).ok).toBe(true);
    expect(parseIcal(uno + uno)).toEqual({ ok: false });
    expect(parseIcal(`${uno}BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n`)).toEqual({ ok: false });
  });

  it("accepts a calendar with no event", () => {
    expect(parseIcal(cal())).toEqual({ ok: true, eventos: [] });
  });

  it("accepts 2000 events and refuses 2001", () => {
    const n = (k: number) =>
      cal(...Array.from({ length: k }, (_, i) => [`DTSTART;VALUE=DATE:${20310101 + (i % 28)}`, `DTEND;VALUE=DATE:${20310102 + (i % 28)}`]));
    expect(ok(n(2000))).toHaveLength(2000);
    expect(parseIcal(n(2001))).toEqual({ ok: false });
  });
});

describe("parseIcal: tipo from SUMMARY, never the text (design D-3, D-17 item 1)", () => {
  const summaries: [string[], "reserva" | "no_disponible"][] = [
    [["SUMMARY:Airbnb (Not available)"], "no_disponible"],
    [["summary:AIRBNB (NOT AVAILABLE)"], "no_disponible"],
    // Unfolding removes CRLF plus ONE whitespace character; the second space is content.
    [["SUMMARY:  Airbnb (Not", "  available)  "], "no_disponible"],
    [["SUMMARY:Reserved"], "reserva"],
    [[], "reserva"],
    [["SUMMARY:Bloqueado por mantenimiento"], "reserva"],
  ];
  it.each(summaries)("%j → %s", (lines, tipo) => {
    const [ev] = ok(cal(["DTSTART;VALUE=DATE:20310310", "DTEND;VALUE=DATE:20310312", "UID:u-1", ...lines]));
    expect(ev?.tipo).toBe(tipo);
    expect(Object.keys(ev ?? {}).sort()).toEqual(["llegada", "salida", "tipo", "uid"]);
    const flat = JSON.stringify(ev).toLowerCase();
    for (const word of ["available", "reserved", "mantenimiento", "airbnb"]) expect(flat).not.toContain(word);
  });

  it("unescapes the UID TEXT value", () => {
    expect(ok(cal(["DTSTART;VALUE=DATE:20310310", "UID:a\\,b\\;c"]))[0]?.uid).toBe("a,b;c");
    expect(ok(cal(["DTSTART;VALUE=DATE:20310310"]))[0]?.uid).toBeNull();
  });
});

describe("escribirIcal (RFC 5545 writer)", () => {
  const DTSTAMP = new Date("2031-01-02T03:04:05.678Z");
  const bloques = [
    { id: 7, llegada: "2031-03-10", salida: "2031-03-14", nota: "Renta WhatsApp – familia López", origen: "manual" },
    { id: 9, llegada: "2031-05-01", salida: "2031-05-04", nota: null, origen: "propuesta" },
  ];

  it("emits CRLF-only lines, calprops, one VTIMEZONE and one VEVENT per block", () => {
    const text = escribirIcal(bloques, { dtstamp: DTSTAMP });
    expect(text.endsWith("\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    const lines = text.split("\r\n").slice(0, -1);
    expect(lines.slice(0, 5)).toEqual(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Casa Blackaller//Calendario//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"]);
    expect(lines.at(-1)).toBe("END:VCALENDAR");
    expect(lines.filter((l) => l === "BEGIN:VTIMEZONE")).toHaveLength(1);
    expect(lines).toEqual(expect.arrayContaining(["TZID:America/Mazatlan", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:-0700", "TZOFFSETTO:-0700", "TZNAME:MST", "END:STANDARD", "END:VTIMEZONE"]));
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(2);
    const ev = lines.slice(lines.indexOf("BEGIN:VEVENT"), lines.indexOf("END:VEVENT") + 1);
    expect(ev).toEqual([
      "BEGIN:VEVENT",
      "UID:bloqueo-7@casablackaller",
      "DTSTAMP:20310102T030405Z",
      "DTSTART;VALUE=DATE:20310310",
      "DTEND;VALUE=DATE:20310314",
      "SUMMARY:No disponible",
      "TRANSP:OPAQUE",
      "END:VEVENT",
    ]);
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });

  it("never carries the note", () => {
    const text = escribirIcal(bloques, { dtstamp: DTSTAMP });
    for (const word of ["López", "Renta", "WhatsApp", "familia", "manual", "propuesta"]) expect(text).not.toContain(word);
  });

  it("round-trips through parseIcal", () => {
    expect(ok(escribirIcal(bloques, { dtstamp: DTSTAMP }))).toEqual([
      { llegada: "2031-03-10", salida: "2031-03-14", uid: "bloqueo-7@casablackaller", tipo: "reserva" },
      { llegada: "2031-05-01", salida: "2031-05-04", uid: "bloqueo-9@casablackaller", tipo: "reserva" },
    ]);
  });

  it("the zero-block export is a valid calendar with calprops and VTIMEZONE and no VEVENT", () => {
    const text = escribirIcal([], { dtstamp: DTSTAMP });
    expect(text).toContain("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:");
    expect(text.match(/BEGIN:VTIMEZONE/g)).toHaveLength(1);
    expect(text).not.toContain("VEVENT");
    expect(parseIcal(text)).toEqual({ ok: true, eventos: [] });
  });
});

describe("escaparTexto and plegarLinea", () => {
  it("escapes backslash, semicolon, comma and newlines (RFC 5545 §3.3.11)", () => {
    expect(escaparTexto("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
    expect(escaparTexto("No disponible")).toBe("No disponible");
  });

  const octets = (s: string) => new TextEncoder().encode(s).length;
  const unfold = (s: string) => s.replace(/\r\n /g, "");

  it("folds a 200-octet ASCII line at 75 octets with CRLF + space", () => {
    const line = `X-LONG:${"a".repeat(193)}`;
    expect(octets(line)).toBe(200);
    const folded = plegarLinea(line);
    const physical = folded.split("\r\n");
    expect(physical.length).toBe(3);
    expect(physical[0]).toHaveLength(75);
    for (const p of physical.slice(1)) expect(p.startsWith(" ")).toBe(true);
    for (const p of physical) expect(octets(p)).toBeLessThanOrEqual(75);
    expect(unfold(folded)).toBe(line);
  });

  it("leaves a short line alone", () => {
    expect(plegarLinea("SUMMARY:No disponible")).toBe("SUMMARY:No disponible");
    expect(plegarLinea("a".repeat(75))).toBe("a".repeat(75));
  });

  it.each([
    ["2-byte", "ñ"],
    ["3-byte", "€"],
    ["4-byte", "😀"],
  ])("never splits a %s character straddling octet 75", (_label, ch) => {
    for (let pad = 70; pad <= 75; pad++) {
      const line = `${"a".repeat(pad)}${ch.repeat(40)}`;
      const folded = plegarLinea(line);
      const physical = folded.split("\r\n");
      for (const p of physical) {
        expect(octets(p)).toBeLessThanOrEqual(75);
        expect(p).not.toContain("�");
        expect(new TextDecoder("utf-8", { fatal: true }).decode(new TextEncoder().encode(p))).toBe(p);
      }
      expect(unfold(folded)).toBe(line);
    }
  });
});
