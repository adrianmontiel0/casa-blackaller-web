// @prod-safe — pure: range helpers and zod parsing of in-memory values; no network, no storage.
// Admin-panel validation helpers (task adm-1.4; design D-1, D-2, D-5, D-12, D-17): half-open
// ranges, the ?mes= fallback, liberations, the Airbnb host allow-list for both URL rules, review
// fields and the Airbnb rating / count / listing URL.
import { describe, expect, it } from "vitest";
import {
  LIBERACION_TTL_HORAS,
  ORIGENES_BLOQUEO,
  TIPOS_AIRBNB,
  liberacionesVigentes,
  mesValido,
  nochesDelMes,
  parseBloqueo,
  restarLiberaciones,
  seEmpalman,
  sumarDias,
  type EventoAirbnb,
} from "@/lib/validation/bloqueo";
import {
  AIRBNB_DOMINIOS,
  ICAL_URL_MAX,
  SYNC_DETALLES,
  detalleHttp,
  enmascararUrl,
  esHostAirbnb,
  esSyncDetalle,
  icalUrlSchema,
} from "@/lib/validation/calendario";
import { IDIOMAS_RESENA, RESENA_LIMITS, destinosDe, parseResena, parseTraduccionTexto } from "@/lib/validation/resena";
import { parseAirbnb } from "@/lib/validation/airbnb";

const r = (llegada: string, salida: string) => ({ llegada, salida });

describe("closed lists", () => {
  it("block origins and Airbnb event kinds", () => {
    expect(ORIGENES_BLOQUEO).toEqual(["manual", "airbnb", "propuesta"]);
    expect(TIPOS_AIRBNB).toEqual(["reserva", "no_disponible"]);
    expect(IDIOMAS_RESENA).toEqual(["es", "en", "fr", "de", "otro"]);
  });
});

describe("seEmpalman (half-open [llegada, salida))", () => {
  it("touching ranges are free, a shared night overlaps, symmetric", () => {
    expect(seEmpalman(r("2031-03-10", "2031-03-14"), r("2031-03-14", "2031-03-16"))).toBe(false);
    expect(seEmpalman(r("2031-03-14", "2031-03-16"), r("2031-03-10", "2031-03-14"))).toBe(false);
    expect(seEmpalman(r("2031-03-10", "2031-03-14"), r("2031-03-13", "2031-03-16"))).toBe(true);
    expect(seEmpalman(r("2031-03-13", "2031-03-16"), r("2031-03-10", "2031-03-14"))).toBe(true);
    expect(seEmpalman(r("2031-03-10", "2031-03-20"), r("2031-03-12", "2031-03-13"))).toBe(true);
    expect(seEmpalman(r("2031-03-01", "2031-03-02"), r("2031-04-01", "2031-04-02"))).toBe(false);
  });
});

describe("mesValido (design D-2)", () => {
  const hoy = "2031-03-15";
  it.each([["abc"], ["2031-13"], ["2031-00"], ["1999-12"], ["2031-3"], [""], [["2031-03", "2031-04"]], [undefined], ["2101-01"], [" 2031-04"]])(
    "%j falls back to the current Mazatlan month",
    (raw) => {
      expect(mesValido(raw as string | string[] | undefined, hoy)).toBe("2031-03");
    },
  );
  it("returns a valid month unchanged", () => {
    expect(mesValido("2031-03", hoy)).toBe("2031-03");
    expect(mesValido("2031-07", hoy)).toBe("2031-07");
    expect(mesValido("2000-01", hoy)).toBe("2000-01");
    expect(mesValido("2100-12", hoy)).toBe("2100-12");
  });
});

describe("month grid and day arithmetic (UTC parts, no time-zone shift)", () => {
  it("nochesDelMes lists every date of the month", () => {
    const feb = nochesDelMes("2031-02");
    expect(feb).toHaveLength(28);
    expect(feb[0]).toBe("2031-02-01");
    expect(feb.at(-1)).toBe("2031-02-28");
    expect(nochesDelMes("2032-02")).toHaveLength(29);
    const dic = nochesDelMes("2031-12");
    expect(dic).toHaveLength(31);
    expect(dic.at(-1)).toBe("2031-12-31");
  });
  it("sumarDias crosses months, years and leap days", () => {
    expect(sumarDias("2031-12-31", 1)).toBe("2032-01-01");
    expect(sumarDias("2031-03-01", -1)).toBe("2031-02-28");
    expect(sumarDias("2032-02-28", 1)).toBe("2032-02-29");
    expect(sumarDias("2031-03-10", 0)).toBe("2031-03-10");
  });
});

describe("parseBloqueo / bloqueoSchema", () => {
  const fields = (body: unknown) => {
    const p = parseBloqueo(body);
    return p.ok ? {} : p.fields;
  };
  it("accepts a range with an optional note, blank note stored as null", () => {
    expect(parseBloqueo({ llegada: "2031-08-10", salida: "2031-08-14", nota: " Renta WhatsApp – familia López " })).toEqual({
      ok: true,
      data: { llegada: "2031-08-10", salida: "2031-08-14", nota: "Renta WhatsApp – familia López" },
    });
    expect(parseBloqueo({ llegada: "2031-08-10", salida: "2031-08-14", nota: "   " })).toEqual({
      ok: true,
      data: { llegada: "2031-08-10", salida: "2031-08-14", nota: null },
    });
    expect(parseBloqueo({ llegada: "2031-08-10", salida: "2031-08-11" })).toMatchObject({ ok: true, data: { nota: null } });
    expect(fields({ llegada: "2031-08-10", salida: "2031-08-11", nota: "x".repeat(500) })).toEqual({});
  });
  it("reports required, invalid, after_llegada and too_long", () => {
    expect(fields({})).toEqual({ llegada: "required", salida: "required" });
    expect(fields({ llegada: "2031-02-30", salida: "2031-03-02" })).toEqual({ llegada: "invalid" });
    expect(fields({ llegada: "2031-03-12", salida: "2031-03-12" })).toEqual({ salida: "after_llegada" });
    expect(fields({ llegada: "2031-03-12", salida: "2031-03-10" })).toEqual({ salida: "after_llegada" });
    expect(fields({ llegada: "2031-03-10", salida: "2031-03-12", nota: "x".repeat(501) })).toEqual({ nota: "too_long" });
    expect(fields({ llegada: "2031-03-10", salida: "2031-03-12", nota: 5 })).toEqual({ nota: "invalid" });
    expect(fields(null)).toEqual({ form: "invalid" });
    expect(fields([])).toEqual({ form: "invalid" });
  });
});

describe("restarLiberaciones (design D-17)", () => {
  const nd = (llegada: string, salida: string, uid = "u1"): EventoAirbnb => ({ llegada, salida, uid, tipo: "no_disponible" });
  it("leaves an event with no overlapping liberation unchanged", () => {
    const ev = [nd("2031-06-10", "2031-06-14")];
    expect(restarLiberaciones(ev, [r("2031-06-14", "2031-06-16")])).toEqual(ev);
    expect(restarLiberaciones(ev, [])).toEqual(ev);
  });
  it("splits an event around a liberation strictly inside it, keeping uid and tipo", () => {
    expect(restarLiberaciones([nd("2031-06-10", "2031-06-20", "x")], [r("2031-06-12", "2031-06-15")])).toEqual([
      nd("2031-06-10", "2031-06-12", "x"),
      nd("2031-06-15", "2031-06-20", "x"),
    ]);
  });
  it("removes an event covered by a liberation and trims an edge overlap", () => {
    expect(restarLiberaciones([nd("2031-06-10", "2031-06-14")], [r("2031-06-09", "2031-06-14")])).toEqual([]);
    expect(restarLiberaciones([nd("2031-06-10", "2031-06-14")], [r("2031-06-12", "2031-06-20")])).toEqual([nd("2031-06-10", "2031-06-12")]);
    expect(restarLiberaciones([nd("2031-06-10", "2031-06-14")], [r("2031-06-01", "2031-06-11")])).toEqual([nd("2031-06-11", "2031-06-14")]);
  });
  it("applies several liberations to one event", () => {
    expect(
      restarLiberaciones([nd("2031-06-01", "2031-06-30")], [r("2031-06-05", "2031-06-07"), r("2031-06-20", "2031-06-30")]),
    ).toEqual([nd("2031-06-01", "2031-06-05"), nd("2031-06-07", "2031-06-20")]);
  });
  it("never changes a reserva", () => {
    const res: EventoAirbnb = { llegada: "2031-06-10", salida: "2031-06-14", uid: "r", tipo: "reserva" };
    expect(restarLiberaciones([res], [r("2031-06-09", "2031-06-15")])).toEqual([res]);
  });
});

describe("liberacionesVigentes (design D-17 item 3)", () => {
  const ahora = new Date("2031-06-05T12:00:00.000Z");
  const hoy = "2031-06-05";
  const lib = (id: number, llegada: string, salida: string, creado_en: string) => ({ id, llegada, salida, creado_en });
  const ndEv: EventoAirbnb = { llegada: "2031-06-10", salida: "2031-06-14", uid: null, tipo: "no_disponible" };
  it("pins the 48-hour lifetime", () => {
    expect(LIBERACION_TTL_HORAS).toBe(48);
  });
  it("keeps a liberation in force while a no_disponible event overlaps it within 48 h", () => {
    const l = lib(1, "2031-06-10", "2031-06-14", "2031-06-04T12:00:00.000Z");
    expect(liberacionesVigentes([l], [ndEv], ahora, hoy)).toEqual({ vigentes: [l], terminadas: [] });
  });
  it("ends it with no overlapping no_disponible event (none, or only a reserva)", () => {
    const l = lib(2, "2031-06-10", "2031-06-14", "2031-06-05T11:00:00.000Z");
    expect(liberacionesVigentes([l], [], ahora, hoy)).toEqual({ vigentes: [], terminadas: [2] });
    expect(liberacionesVigentes([l], [{ ...ndEv, tipo: "reserva" }], ahora, hoy)).toEqual({ vigentes: [], terminadas: [2] });
    expect(liberacionesVigentes([l], [{ ...ndEv, llegada: "2031-06-14", salida: "2031-06-20" }], ahora, hoy)).toEqual({ vigentes: [], terminadas: [2] });
  });
  it("ends it 48 h + 1 s after creado_en, even with the echo present (exactly 48 h is still in force)", () => {
    const exacto = lib(3, "2031-06-10", "2031-06-14", "2031-06-03T12:00:00.000Z");
    const pasado = lib(4, "2031-06-10", "2031-06-14", "2031-06-03T11:59:59.000Z");
    expect(liberacionesVigentes([exacto, pasado], [ndEv], ahora, hoy)).toEqual({ vigentes: [exacto], terminadas: [4] });
  });
  it("ends it once salida <= hoy", () => {
    const l = lib(5, "2031-06-01", "2031-06-05", "2031-06-05T11:00:00.000Z");
    const ev: EventoAirbnb = { llegada: "2031-06-01", salida: "2031-06-05", uid: null, tipo: "no_disponible" };
    expect(liberacionesVigentes([l], [ev], ahora, hoy)).toEqual({ vigentes: [], terminadas: [5] });
  });
});

const DOMINIOS_D5 = [
  "airbnb.ae", "airbnb.al", "airbnb.am", "airbnb.at", "airbnb.az", "airbnb.ba", "airbnb.be", "airbnb.ca", "airbnb.cat", "airbnb.ch",
  "airbnb.cl", "airbnb.cn", "airbnb.co.cr", "airbnb.co.id", "airbnb.co.in", "airbnb.co.kr", "airbnb.co.nz", "airbnb.co.uk", "airbnb.co.ve",
  "airbnb.co.za", "airbnb.com", "airbnb.com.ar", "airbnb.com.au", "airbnb.com.bo", "airbnb.com.br", "airbnb.com.bz", "airbnb.com.co",
  "airbnb.com.ec", "airbnb.com.ee", "airbnb.com.gt", "airbnb.com.hk", "airbnb.com.hn", "airbnb.com.mt", "airbnb.com.my", "airbnb.com.ni",
  "airbnb.com.pa", "airbnb.com.pe", "airbnb.com.ph", "airbnb.com.py", "airbnb.com.ro", "airbnb.com.sg", "airbnb.com.sv", "airbnb.com.tr",
  "airbnb.com.tw", "airbnb.com.ua", "airbnb.com.vn", "airbnb.cz", "airbnb.de", "airbnb.dk", "airbnb.es", "airbnb.fi", "airbnb.fr", "airbnb.gr",
  "airbnb.gy", "airbnb.hu", "airbnb.ie", "airbnb.is", "airbnb.it", "airbnb.jp", "airbnb.lt", "airbnb.lu", "airbnb.lv", "airbnb.me", "airbnb.mx",
  "airbnb.nl", "airbnb.no", "airbnb.pl", "airbnb.pt", "airbnb.rs", "airbnb.ru", "airbnb.se", "airbnb.si",
];

const VALIDOS = [
  "www.airbnb.mx", "airbnb.com", "es.airbnb.com", "www.airbnb.co.uk", "www.airbnb.pl", "www.airbnb.co.in", "hi.airbnb.co.in",
  "www.airbnb.com.au", "www.airbnb.com.br", "www.airbnb.cl", "fr.airbnb.ca", "www.airbnb.cat",
];
const INVALIDOS = ["airbnb.ab.io", "airbnb.xyz.de", "airbnb.com.evil.io", "notairbnb.com", "evilairbnb.com", "airbnb.zz", "airbnb.com."];

describe("Airbnb host allow-list (design D-5)", () => {
  it("is exactly the 72 registrable domains of design D-5", () => {
    expect(DOMINIOS_D5).toHaveLength(72);
    expect(AIRBNB_DOMINIOS).toHaveLength(72);
    expect(new Set(AIRBNB_DOMINIOS).size).toBe(72);
    expect([...AIRBNB_DOMINIOS].sort()).toEqual([...DOMINIOS_D5].sort());
  });
  it.each(VALIDOS)("accepts %s", (host) => {
    expect(esHostAirbnb(host)).toBe(true);
  });
  it.each(INVALIDOS)("refuses %s", (host) => {
    expect(esHostAirbnb(host)).toBe(false);
  });
});

describe("icalUrlSchema (design D-5)", () => {
  const ok = (siteEnv: string | undefined, url: unknown) => icalUrlSchema(siteEnv).safeParse(url).success;
  it.each(VALIDOS)("accepts https://%s/calendar/ical/1.ics in production", (host) => {
    expect(ok("production", `https://${host}/calendar/ical/123.ics?s=abc`)).toBe(true);
  });
  it.each(INVALIDOS)("refuses https://%s/… in production", (host) => {
    expect(ok("production", `https://${host}/calendar/ical/123.ics`)).toBe(false);
  });
  it("refuses userinfo tricks, http, other schemes, garbage and over-long URLs", () => {
    expect(ok("production", "https://www.airbnb.com@example.com/x.ics")).toBe(false);
    expect(ok("production", "http://www.airbnb.com/calendar/ical/1.ics")).toBe(false);
    expect(ok("production", "ftp://www.airbnb.com/x.ics")).toBe(false);
    expect(ok("production", "not a url")).toBe(false);
    expect(ok("production", 42)).toBe(false);
    const largo = `https://www.airbnb.com/${"a".repeat(ICAL_URL_MAX)}`;
    expect(ok("production", largo)).toBe(false);
    expect(ICAL_URL_MAX).toBe(2048);
  });
  it("accepts local http only under SITE_ENV=development (unset counts as production)", () => {
    for (const url of ["http://127.0.0.1:8941/airbnb.ics", "http://localhost:8941/a.ics"]) {
      expect(ok("development", url), url).toBe(true);
      for (const env of ["production", "preview", undefined]) expect(ok(env, url), `${env} ${url}`).toBe(false);
    }
    expect(ok("development", "http://example.com/a.ics")).toBe(false);
    expect(ok("development", "https://www.airbnb.mx/calendar/ical/1.ics")).toBe(true);
  });
  it("reports the code 'invalid' and returns the trimmed URL", () => {
    const bad = icalUrlSchema("production").safeParse("https://airbnb.ab.io/x.ics");
    expect(bad.success ? null : bad.error.issues[0]?.message).toBe("invalid");
    expect(icalUrlSchema("production").parse("  https://www.airbnb.com/calendar/ical/1.ics  ")).toBe("https://www.airbnb.com/calendar/ical/1.ics");
  });
});

describe("enmascararUrl and the sync detail vocabulary", () => {
  it("masks everything after the host but the last 4 characters", () => {
    expect(enmascararUrl("https://www.airbnb.com/calendar/ical/123.ics?s=abcdef1234")).toBe("https://www.airbnb.com/…1234");
    expect(enmascararUrl("http://127.0.0.1:8941/airbnb.ics")).toBe("http://127.0.0.1:8941/….ics");
  });
  it("is the fixed D-1 vocabulary plus http_<status>", () => {
    expect([...SYNC_DETALLES]).toEqual(["network", "timeout", "too_large", "invalid_ical", "invalid_url", "too_many_redirects"]);
    expect(detalleHttp(404)).toBe("http_404");
    for (const d of [...SYNC_DETALLES, "http_403", "http_429", "http_500"]) expect(esSyncDetalle(d), d).toBe(true);
    for (const d of ["no_url", "http_x", "http_4040", "", "ok", null]) expect(esSyncDetalle(d), String(d)).toBe(false);
  });
});

describe("parseResena (design D-1, resenas spec)", () => {
  const valid = { plataforma: "airbnb", nombre: " Emily ", fecha: "2026-10", texto: " A quiet, beautiful house by the sea. ", idioma_original: "en", visible: true };
  const fields = (over: Record<string, unknown>) => {
    const p = parseResena({ ...valid, ...over });
    return p.ok ? {} : p.fields;
  };
  it("accepts the spec's review with trimmed text", () => {
    expect(parseResena(valid)).toEqual({
      ok: true,
      data: { plataforma: "airbnb", url: null, nombre: "E.", fecha: "2026-10", texto: "A quiet, beautiful house by the sea.", idioma_original: "en", visible: true },
    });
    expect(RESENA_LIMITS).toMatchObject({ nombre: 60, texto: 2000 });
    expect(fields({ nombre: "n".repeat(60), texto: "t".repeat(2000), idioma_original: "otro", visible: false })).toEqual({});
  });
  it("reports field codes", () => {
    expect(fields({ nombre: "Ana", texto: "Una semana" })).toEqual({});
    expect(fields({ nombre: "Ana María", texto: "Test. ANA  MARÍA" })).toEqual({ texto: "invalid" });
    expect(fields({ plataforma: undefined })).toEqual({ plataforma: "invalid" });
    expect(fields({ plataforma: "otra" })).toEqual({ plataforma: "invalid" });
    expect(fields({ url: "https://vrbo.com/123" })).toEqual({ url: "invalid" });
    expect(fields({ nombre: "" })).toEqual({ nombre: "required" });
    expect(fields({ nombre: "n".repeat(61) })).toEqual({ nombre: "too_long" });
    expect(fields({ fecha: "2026-13" })).toEqual({ fecha: "invalid" });
    expect(fields({ fecha: "2026-1" })).toEqual({ fecha: "invalid" });
    expect(fields({ fecha: "" })).toEqual({ fecha: "required" });
    expect(fields({ texto: "  " })).toEqual({ texto: "required" });
    expect(fields({ texto: "t".repeat(2001) })).toEqual({ texto: "too_long" });
    expect(fields({ idioma_original: "pt" })).toEqual({ idioma_original: "invalid" });
    expect(fields({ visible: "yes" })).toEqual({ visible: "invalid" });
    expect(fields({ visible: undefined })).toEqual({ visible: "invalid" });
    expect(parseResena(null)).toEqual({ ok: false, fields: { form: "invalid" } });
  });
  it("translates into every site language but the original (all four for otro)", () => {
    expect(destinosDe("en")).toEqual(["es", "fr", "de"]);
    expect(destinosDe("es")).toEqual(["en", "fr", "de"]);
    expect(destinosDe("otro")).toEqual(["es", "en", "fr", "de"]);
  });
  it("validates a manual translation text", () => {
    expect(parseTraduccionTexto({ texto: "  Bonjour  " })).toEqual({ ok: true, data: { texto: "Bonjour" } });
    expect(parseTraduccionTexto({ texto: "" })).toEqual({ ok: false, fields: { texto: "required" } });
    expect(parseTraduccionTexto({ texto: "t".repeat(RESENA_LIMITS.traduccion + 1) })).toEqual({ ok: false, fields: { texto: "too_long" } });
    expect(parseTraduccionTexto("x")).toEqual({ ok: false, fields: { form: "invalid" } });
  });
});

describe("parseAirbnb (design D-12, airbnb-sellos spec)", () => {
  const base = { calificacion: "4.98", resenas: "132", url: "https://www.airbnb.mx/rooms/123456", superanfitrion: true, luxe: true };
  const fields = (over: Record<string, unknown>) => {
    const p = parseAirbnb({ ...base, ...over });
    return p.ok ? {} : p.fields;
  };
  const data = (over: Record<string, unknown>) => {
    const p = parseAirbnb({ ...base, ...over });
    if (!p.ok) throw new Error(JSON.stringify(p.fields));
    return p.data;
  };
  it("stores the rating in hundredths from 4.98 or 4,98", () => {
    expect(parseAirbnb(base)).toEqual({
      ok: true,
      data: { calificacion: 498, resenas: 132, url: "https://www.airbnb.mx/rooms/123456", superanfitrion: true, luxe: true },
    });
    expect(data({ calificacion: "4,98" }).calificacion).toBe(498);
    expect(data({ calificacion: 4.98 }).calificacion).toBe(498);
    expect(data({ calificacion: "5" }).calificacion).toBe(500);
    expect(data({ calificacion: "0" }).calificacion).toBe(0);
    expect(data({ calificacion: "4.5" }).calificacion).toBe(450);
    expect(data({ calificacion: 4.1 }).calificacion).toBe(410);
    expect(data({ calificacion: "" }).calificacion).toBeNull();
    expect(data({ calificacion: null }).calificacion).toBeNull();
  });
  it("rejects out-of-range and malformed ratings", () => {
    expect(fields({ calificacion: "5.3" })).toEqual({ calificacion: "out_of_range" });
    expect(fields({ calificacion: "5.01" })).toEqual({ calificacion: "out_of_range" });
    expect(fields({ calificacion: "-1" })).toEqual({ calificacion: "out_of_range" });
    expect(fields({ calificacion: "4.987" })).toEqual({ calificacion: "invalid" });
    expect(fields({ calificacion: "abc" })).toEqual({ calificacion: "invalid" });
    expect(fields({ calificacion: "4,9,8" })).toEqual({ calificacion: "invalid" });
  });
  it("accepts a whole review count >= 0 or empty", () => {
    expect(data({ resenas: 0 }).resenas).toBe(0);
    expect(data({ resenas: "" }).resenas).toBeNull();
    expect(fields({ resenas: "-1" })).toEqual({ resenas: "invalid" });
    expect(fields({ resenas: "1.5" })).toEqual({ resenas: "invalid" });
    expect(fields({ resenas: "abc" })).toEqual({ resenas: "invalid" });
  });
  it("applies the same host rule to the listing URL (https only)", () => {
    expect(data({ url: "" }).url).toBeNull();
    expect(data({ url: "https://www.airbnb.com.br/rooms/123456" }).url).toBe("https://www.airbnb.com.br/rooms/123456");
    for (const host of VALIDOS) expect(fields({ url: `https://${host}/rooms/1` }), host).toEqual({});
    for (const host of INVALIDOS) expect(fields({ url: `https://${host}/rooms/1` }), host).toEqual({ url: "invalid" });
    expect(fields({ url: "https://example.com/rooms/1" })).toEqual({ url: "invalid" });
    expect(fields({ url: "https://www.airbnb.com@example.com/rooms/1" })).toEqual({ url: "invalid" });
    expect(fields({ url: "http://www.airbnb.mx/rooms/1" })).toEqual({ url: "invalid" });
  });
  it("needs boolean switches", () => {
    expect(data({ superanfitrion: false, luxe: false })).toMatchObject({ superanfitrion: false, luxe: false });
    expect(fields({ luxe: "on" })).toEqual({ luxe: "invalid" });
    expect(parseAirbnb(null)).toEqual({ ok: false, fields: { form: "invalid" } });
  });
});
