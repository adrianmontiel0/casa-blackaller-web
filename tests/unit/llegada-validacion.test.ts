// @prod-safe — pure functions, no I/O.
// "Cómo llegar" validation (change como-llegar, design D-4, D-5): the transfer times, the house's
// Google Maps link and the access directions captured in /panel/ajustes.
import { describe, expect, it } from "vitest";
import {
  INDICACIONES_MAX,
  MAPA_MAX,
  TRASLADO_MAX,
  esUrlGoogleMaps,
  parseDatosLlegada,
  parseIndicaciones,
  parseMapa,
  parseTraslado,
} from "@/lib/validation/llegada";

describe("parseTraslado", () => {
  it("empty, blank, null and undefined are NULL (the airport shows without a time)", () => {
    for (const v of ["", "   ", null, undefined]) expect(parseTraslado(v), String(v)).toEqual({ ok: true, value: null });
  });
  it("trims and folds inner whitespace", () => {
    expect(parseTraslado("  00 min ·   prueba ")).toEqual({ ok: true, value: "00 min · prueba" });
  });
  it(`accepts ${TRASLADO_MAX} characters and refuses one more as too_long`, () => {
    expect(parseTraslado("a".repeat(TRASLADO_MAX))).toEqual({ ok: true, value: "a".repeat(TRASLADO_MAX) });
    expect(parseTraslado("a".repeat(TRASLADO_MAX + 1))).toEqual({ ok: false, code: "too_long" });
  });
  it("refuses line breaks, control characters and non-strings", () => {
    for (const v of ["25\nmin", "25\u0007min", 25, true, {}, []]) expect(parseTraslado(v), JSON.stringify(v)).toEqual({ ok: false, code: "invalid" });
  });
});

describe("parseMapa / esUrlGoogleMaps", () => {
  const VALIDAS = [
    "https://www.google.com/maps/place/La+Paz,+B.C.S./@24.1426,-110.3128,14z",
    "https://google.com/maps?q=24.1426,-110.3128",
    "https://www.google.com/maps",
    "https://maps.app.goo.gl/AbCdEf123",
    "https://goo.gl/maps/AbCdEf123",
  ];
  const INVALIDAS = [
    "http://www.google.com/maps/place/La+Paz",
    "https://www.google.com/search?q=la+paz",
    "https://www.google.com/mapsx",
    "https://maps.google.com.evil.example/maps",
    "https://www.google.com.mx/maps",
    "https://evil.example/https://www.google.com/maps",
    "https://user:pass@www.google.com/maps",
    "https://www.google.com:8443/maps",
    "https://maps.app.goo.gl/",
    "https://goo.gl/AbCdEf",
    "https://goo.gl/maps/",
    "javascript:alert(1)//www.google.com/maps",
    "www.google.com/maps",
    "https://www.google.com/maps/place/La Paz",
  ];
  it("accepts https google.com/maps, maps.app.goo.gl and goo.gl/maps links", () => {
    for (const u of VALIDAS) {
      expect(esUrlGoogleMaps(u), u).toBe(true);
      expect(parseMapa(` ${u} `), u).toEqual({ ok: true, value: u });
    }
  });
  it("refuses any other scheme, host, path, credentials, port or whitespace", () => {
    for (const u of INVALIDAS) expect(parseMapa(u), u).toEqual({ ok: false, code: "invalid" });
  });
  it(`empty is NULL; over ${MAPA_MAX} characters is too_long; a non-string is invalid`, () => {
    expect(parseMapa("")).toEqual({ ok: true, value: null });
    expect(parseMapa(null)).toEqual({ ok: true, value: null });
    expect(parseMapa(`https://www.google.com/maps/${"a".repeat(MAPA_MAX)}`)).toEqual({ ok: false, code: "too_long" });
    expect(parseMapa(42)).toEqual({ ok: false, code: "invalid" });
  });
});

describe("parseIndicaciones", () => {
  it("keeps line breaks, normalises CRLF, drops trailing spaces and extra blank lines", () => {
    expect(parseIndicaciones("  Texto de prueba  \r\nSegunda línea\t\r\n\r\n\r\n\r\nTercera  ")).toEqual({
      ok: true,
      value: "Texto de prueba\nSegunda línea\n\nTercera",
    });
  });
  it(`accepts ${INDICACIONES_MAX} characters (accents count once) and refuses one more`, () => {
    expect(parseIndicaciones("é".repeat(INDICACIONES_MAX))).toEqual({ ok: true, value: "é".repeat(INDICACIONES_MAX) });
    expect(parseIndicaciones("é".repeat(INDICACIONES_MAX + 1))).toEqual({ ok: false, code: "too_long" });
  });
  it("empty is NULL; control characters and non-strings are invalid", () => {
    expect(parseIndicaciones(" \n ")).toEqual({ ok: true, value: null });
    expect(parseIndicaciones("a\u0000b")).toEqual({ ok: false, code: "invalid" });
    expect(parseIndicaciones(["a"])).toEqual({ ok: false, code: "invalid" });
  });
});

describe("parseDatosLlegada", () => {
  it("returns the normalised values; every field optional", () => {
    expect(parseDatosLlegada({})).toEqual({ ok: true, data: { lap: null, sjd: null, lto: null, mapa: null, indicaciones: null } });
    expect(
      parseDatosLlegada({
        lap: " 00 min · prueba ",
        sjd: "",
        lto: "00 h · prueba",
        mapa: "https://www.google.com/maps/place/La+Paz",
        indicaciones: "Texto de prueba",
      }),
    ).toEqual({
      ok: true,
      data: { lap: "00 min · prueba", sjd: null, lto: "00 h · prueba", mapa: "https://www.google.com/maps/place/La+Paz", indicaciones: "Texto de prueba" },
    });
  });
  it("collects every field error at once", () => {
    expect(
      parseDatosLlegada({ lap: "x".repeat(TRASLADO_MAX + 1), sjd: "a\nb", mapa: "https://example.com/maps", indicaciones: "x".repeat(INDICACIONES_MAX + 1) }),
    ).toEqual({ ok: false, fields: { lap: "too_long", sjd: "invalid", mapa: "invalid", indicaciones: "too_long" } });
  });
  it("refuses a body that is not an object", () => {
    for (const b of [null, "x", [], 3]) expect(parseDatosLlegada(b), JSON.stringify(b)).toEqual({ ok: false, fields: { form: "invalid" } });
  });
});
