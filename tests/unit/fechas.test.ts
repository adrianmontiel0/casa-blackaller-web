// @prod-safe — pure date helpers; no I/O.
// src/lib/fechas.ts (design D-3, RD-F1; task fx-1.1): the helpers moved from the validation modules
// and CalendarioMeses keep their behaviour and stay importable from their old modules; the picker's
// pure grid model (semanasDelMes, moverFoco, ajustarVentana, elegir, habilitada, soloSalida,
// etiquetaDia) follows design D-2 / D-4.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FechaUnica, RangoFechas } from "@/components/forms/SelectorFechas";
import es from "@/i18n/es.json";
import * as fechas from "@/lib/fechas";
import {
  ajustarVentana,
  elegir,
  etiquetaDia,
  fechaLarga,
  habilitada,
  isCalendarDate,
  mesMas,
  moverFoco,
  nochesDelMes,
  nochesEntre,
  semanasDelMes,
  soloSalida,
  sumarDias,
  todayInMazatlan,
  type EstadoRango,
} from "@/lib/fechas";
import * as solicitud from "@/lib/validation/solicitud";
import * as propuesta from "@/lib/validation/propuesta";
import * as bloqueo from "@/lib/validation/bloqueo";
import * as calendario from "@/components/panel/CalendarioMeses";

describe("moved helpers keep their behaviour", () => {
  it("isCalendarDate", () => {
    expect(isCalendarDate("2032-02-29")).toBe(true);
    expect(isCalendarDate("2031-02-29")).toBe(false);
    expect(isCalendarDate("2031-11-31")).toBe(false);
    expect(isCalendarDate("10/11/2031")).toBe(false);
    expect(isCalendarDate("2031-1-01")).toBe(false);
    expect(isCalendarDate("")).toBe(false);
  });

  it("sumarDias crosses months, years and goes backwards", () => {
    expect(sumarDias("2031-12-31", 1)).toBe("2032-01-01");
    expect(sumarDias("2032-03-01", -1)).toBe("2032-02-29");
    expect(sumarDias("2032-04-10", 0)).toBe("2032-04-10");
  });

  it("nochesDelMes lists every date of the month", () => {
    expect(nochesDelMes("2032-02")).toHaveLength(29);
    expect(nochesDelMes("2031-02")).toHaveLength(28);
    expect(nochesDelMes("2032-04")[0]).toBe("2032-04-01");
    expect(nochesDelMes("2032-04").at(-1)).toBe("2032-04-30");
  });

  it("nochesEntre counts whole nights", () => {
    expect(nochesEntre("2032-04-03", "2032-04-06")).toBe(3);
    expect(nochesEntre("2032-02-28", "2032-03-01")).toBe(2);
  });

  it("todayInMazatlan uses the house's time zone", () => {
    // 2032-04-03 05:00 UTC is still 2032-04-02 in Mazatlán (UTC-7).
    expect(todayInMazatlan(new Date("2032-04-03T05:00:00Z"))).toBe("2032-04-02");
    expect(todayInMazatlan(new Date("2032-04-03T08:00:00Z"))).toBe("2032-04-03");
  });

  it("mesMas adds months across years", () => {
    expect(mesMas("2031-12", 1)).toBe("2032-01");
    expect(mesMas("2032-01", -1)).toBe("2031-12");
    expect(mesMas("2032-04", 14)).toBe("2033-06");
  });

  it("the old modules re-export the same functions (no import site changes)", () => {
    expect(solicitud.isCalendarDate).toBe(fechas.isCalendarDate);
    expect(bloqueo.sumarDias).toBe(fechas.sumarDias);
    expect(bloqueo.nochesDelMes).toBe(fechas.nochesDelMes);
    expect(propuesta.nochesEntre).toBe(fechas.nochesEntre);
    expect(propuesta.todayInMazatlan).toBe(fechas.todayInMazatlan);
    expect(calendario.mesMas).toBe(fechas.mesMas);
  });
});

describe("semanasDelMes", () => {
  it("April 2032: Monday first, padded with null", () => {
    const s = semanasDelMes("2032-04");
    // 2032-04-01 is a Thursday.
    expect(s[0]).toEqual([null, null, null, "2032-04-01", "2032-04-02", "2032-04-03", "2032-04-04"]);
    expect(s.at(-1)).toEqual(["2032-04-26", "2032-04-27", "2032-04-28", "2032-04-29", "2032-04-30", null, null]);
    expect(s.every((w) => w.length === 7)).toBe(true);
    expect(s.flat().filter(Boolean)).toEqual(nochesDelMes("2032-04"));
  });

  it("a month starting on Monday has no leading gap", () => {
    // 2032-03-01 is a Monday.
    expect(semanasDelMes("2032-03")[0]?.[0]).toBe("2032-03-01");
  });
});

describe("moverFoco (design D-4 keys)", () => {
  it("arrows move one day or one week", () => {
    expect(moverFoco("2032-04-30", "ArrowRight")).toBe("2032-05-01");
    expect(moverFoco("2032-04-01", "ArrowLeft")).toBe("2032-03-31");
    expect(moverFoco("2032-04-28", "ArrowDown")).toBe("2032-05-05");
    expect(moverFoco("2032-04-03", "ArrowUp")).toBe("2032-03-27");
  });

  it("Home / End go to Monday / Sunday of the week", () => {
    expect(moverFoco("2032-04-07", "Home")).toBe("2032-04-05");
    expect(moverFoco("2032-04-07", "End")).toBe("2032-04-11");
    expect(moverFoco("2032-04-05", "Home")).toBe("2032-04-05");
    expect(moverFoco("2032-04-11", "End")).toBe("2032-04-11");
  });

  it("PageUp / PageDown move a month, clamping the day", () => {
    expect(moverFoco("2032-01-31", "PageDown")).toBe("2032-02-29");
    expect(moverFoco("2031-01-31", "PageDown")).toBe("2031-02-28");
    expect(moverFoco("2032-03-31", "PageUp")).toBe("2032-02-29");
    expect(moverFoco("2032-04-15", "PageDown")).toBe("2032-05-15");
    expect(moverFoco("2032-01-15", "PageUp")).toBe("2031-12-15");
  });

  it("Shift+PageUp / Shift+PageDown move a year, clamping the day", () => {
    expect(moverFoco("2032-02-29", "PageDown", { shift: true })).toBe("2033-02-28");
    expect(moverFoco("2032-02-29", "PageUp", { shift: true })).toBe("2031-02-28");
    expect(moverFoco("2032-04-03", "PageDown", { shift: true })).toBe("2033-04-03");
  });

  it("shift does not change the arrow keys; other keys return null", () => {
    expect(moverFoco("2032-04-03", "ArrowRight", { shift: true })).toBe("2032-04-04");
    expect(moverFoco("2032-04-03", "Enter")).toBeNull();
    expect(moverFoco("2032-04-03", "a")).toBeNull();
  });
});

describe("ajustarVentana keeps the focused day inside the visible months", () => {
  it("unchanged when inside", () => {
    expect(ajustarVentana("2032-04", "2032-05-10", 2)).toBe("2032-04");
    expect(ajustarVentana("2032-04", "2032-04-10", 1)).toBe("2032-04");
  });
  it("moves forward so the day is in the last visible month", () => {
    expect(ajustarVentana("2032-04", "2032-06-01", 2)).toBe("2032-05");
    expect(ajustarVentana("2032-04", "2032-05-01", 1)).toBe("2032-05");
    expect(ajustarVentana("2032-04", "2033-04-01", 2)).toBe("2033-03");
  });
  it("moves backwards so the day is in the first visible month", () => {
    expect(ajustarVentana("2032-04", "2032-03-31", 2)).toBe("2032-03");
    expect(ajustarVentana("2032-04", "2031-04-03", 1)).toBe("2031-04");
  });
});

// Occupied nights for the state machine: 10–13 and 20–21 April 2032.
const OCUPADAS = new Set(["2032-04-10", "2032-04-11", "2032-04-12", "2032-04-13", "2032-04-20", "2032-04-21"]);
const ocupada = (f: string) => OCUPADAS.has(f);
const libre = () => false;
const inicio: EstadoRango = { llegada: "", salida: "", paso: "llegada" };

describe("habilitada (design D-2 / D-5)", () => {
  it("arrival step: every free night, never an occupied one", () => {
    expect(habilitada("2032-04-09", inicio, ocupada)).toBe(true);
    expect(habilitada("2032-04-10", inicio, ocupada)).toBe(false);
    expect(habilitada("2032-04-14", inicio, ocupada)).toBe(true);
  });

  it("departure step: up to and including the first occupied night after the arrival, not beyond", () => {
    const e: EstadoRango = { llegada: "2032-04-07", salida: "", paso: "salida" };
    expect(habilitada("2032-04-08", e, ocupada)).toBe(true);
    expect(habilitada("2032-04-10", e, ocupada)).toBe(true); // check-out morning
    expect(habilitada("2032-04-11", e, ocupada)).toBe(false);
    expect(habilitada("2032-04-15", e, ocupada)).toBe(false);
    expect(habilitada("2032-04-30", e, ocupada)).toBe(false);
  });

  it("departure step: a day on or before the arrival is a restart, enabled when free", () => {
    const e: EstadoRango = { llegada: "2032-04-16", salida: "", paso: "salida" };
    expect(habilitada("2032-04-16", e, ocupada)).toBe(true);
    expect(habilitada("2032-04-15", e, ocupada)).toBe(true);
    expect(habilitada("2032-04-12", e, ocupada)).toBe(false);
    expect(habilitada("2032-04-20", e, ocupada)).toBe(true);
    expect(habilitada("2032-04-21", e, ocupada)).toBe(false);
  });

  it("without occupancy every day is enabled", () => {
    const e: EstadoRango = { llegada: "2032-04-07", salida: "", paso: "salida" };
    expect(habilitada("2032-12-31", e, libre)).toBe(true);
  });

  it("soloSalida marks only the first occupied night after the arrival in the departure step", () => {
    const e: EstadoRango = { llegada: "2032-04-07", salida: "", paso: "salida" };
    expect(soloSalida("2032-04-10", e, ocupada)).toBe(true);
    expect(soloSalida("2032-04-11", e, ocupada)).toBe(false);
    expect(soloSalida("2032-04-09", e, ocupada)).toBe(false);
    expect(soloSalida("2032-04-10", inicio, ocupada)).toBe(false);
  });
});

describe("elegir (the D-2 selection state machine)", () => {
  it("arrival then departure", () => {
    const a = elegir(inicio, "2032-04-03", libre);
    expect(a).toEqual({ llegada: "2032-04-03", salida: "", paso: "salida" });
    expect(elegir(a, "2032-04-06", libre)).toEqual({ llegada: "2032-04-03", salida: "2032-04-06", paso: "hecho" });
  });

  it("picking the arrival again clears a previous departure", () => {
    const e: EstadoRango = { llegada: "2032-04-03", salida: "2032-04-06", paso: "llegada" };
    expect(elegir(e, "2032-04-15", libre)).toEqual({ llegada: "2032-04-15", salida: "", paso: "salida" });
  });

  it("an earlier (or the same) day in the departure step restarts with it as the arrival", () => {
    const e: EstadoRango = { llegada: "2032-04-10", salida: "", paso: "salida" };
    expect(elegir(e, "2032-04-08", libre)).toEqual({ llegada: "2032-04-08", salida: "", paso: "salida" });
    expect(elegir(e, "2032-04-10", libre)).toEqual({ llegada: "2032-04-10", salida: "", paso: "salida" });
  });

  it("an occupied night is ignored as an arrival", () => {
    expect(elegir(inicio, "2032-04-11", ocupada)).toEqual(inicio);
  });

  it("no range spans an occupied night; the first occupied night is a valid departure", () => {
    const e = elegir(inicio, "2032-04-07", ocupada);
    expect(elegir(e, "2032-04-11", ocupada)).toEqual(e);
    expect(elegir(e, "2032-04-16", ocupada)).toEqual(e);
    expect(elegir(e, "2032-04-10", ocupada)).toEqual({ llegada: "2032-04-07", salida: "2032-04-10", paso: "hecho" });
  });

  it("the departure step with no arrival behaves as the arrival step", () => {
    const e: EstadoRango = { llegada: "", salida: "", paso: "salida" };
    expect(elegir(e, "2032-04-03", libre)).toEqual({ llegada: "2032-04-03", salida: "", paso: "salida" });
  });
});

describe("etiquetaDia", () => {
  it("full localized date in the page language", () => {
    expect(etiquetaDia("2032-04-03", "en")).toBe("Saturday, April 3, 2032");
    expect(etiquetaDia("2032-04-03", "es-MX")).toBe("sábado, 3 de abril de 2032");
  });
  it("adds the suffixes in order, comma separated", () => {
    expect(etiquetaDia("2032-04-03", "en", ["occupied"])).toBe("Saturday, April 3, 2032, occupied");
    expect(etiquetaDia("2032-04-03", "en", ["today", "check-out only"])).toBe("Saturday, April 3, 2032, today, check-out only");
    expect(etiquetaDia("2032-04-03", "en", [])).toBe("Saturday, April 3, 2032");
  });
});

// Server-rendered markup of the picker (design D-1, D-2, D-6): the closed state every page ships.
// Opening, choosing and the keyboard are user-flow tested where the forms adopt it (G2 / G3).
describe("SelectorFechas markup (closed, as first rendered)", () => {
  const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);
  const textos = es.form.fechas;

  it("RangoFechas: two empty combobox text inputs with the guide texts and a hidden calendar region", () => {
    const out = html(
      createElement(RangoFechas, {
        locale: "es-MX",
        textos,
        llegada: { id: "r-lle", name: "llegada", label: "llegada" },
        salida: { id: "r-sal", name: "salida", label: "salida" },
      }),
    );
    expect(out).not.toContain('type="date"');
    for (const [id, name, guia] of [
      ["r-lle", "llegada", "Elige la fecha de llegada"],
      ["r-sal", "salida", "Elige la fecha de salida"],
    ] as const) {
      const input = out.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0] ?? "";
      expect(input, id).toContain('type="text"');
      expect(input).toContain('inputMode="none"');
      expect(input).toContain('role="combobox"');
      expect(input).toContain('aria-haspopup="dialog"');
      expect(input).toContain('aria-expanded="false"');
      expect(input).toContain('aria-controls="r-lle-calendario"');
      expect(input).toContain('data-campo-fecha=""');
      expect(input).toContain(`name="${name}"`);
      expect(input).toContain(`placeholder="${guia}"`);
      expect(input).toContain('value=""');
      expect(input).toContain(`aria-describedby="${id}-formato"`);
      expect(input).not.toContain("aria-invalid");
      expect(out).toContain(`<label for="${id}">${name}</label>`);
    }
    expect(out).toMatch(/<div id="r-lle-calendario" class="fld full cal" data-calendario="" role="dialog" aria-modal="false" aria-label="[^"]+" hidden="">\s*<\/div>/);
  });

  it("RangoFechas: the stored / prefilled values and the error wiring", () => {
    const out = html(
      createElement(RangoFechas, {
        locale: "es-MX",
        textos,
        llegada: { id: "p-llegada", label: "llegada", valor: "2032-05-20" },
        salida: { id: "p-salida", label: "salida", valor: "", error: "Este dato es necesario." },
        alCambiar: () => undefined,
      }),
    );
    expect(out).toMatch(/<input[^>]*id="p-llegada"[^>]*value="2032-05-20"/);
    const salida = out.match(/<input[^>]*id="p-salida"[^>]*>/)?.[0] ?? "";
    expect(salida).toContain('aria-invalid="true"');
    expect(salida).toContain('aria-describedby="p-salida-error p-salida-formato"');
    expect(out).toContain('<p id="p-salida-error" class="mono fld-msg">Este dato es necesario.</p>');
    expect(out).not.toContain('role="alert"');
  });

  it("FechaUnica: one field, its own guide, its own hidden region", () => {
    const out = html(
      createElement(FechaUnica, {
        locale: "es-MX",
        textos,
        campo: { id: "p-vigente_hasta", label: "válida hasta", valorInicial: "", guia: "Elige hasta qué día vale" },
      }),
    );
    expect(out.match(/<input/g)).toHaveLength(1);
    expect(out).toMatch(/<input[^>]*id="p-vigente_hasta"[^>]*placeholder="Elige hasta qué día vale"/);
    expect(out).toContain('id="p-vigente_hasta-calendario"');
  });
});

describe("fechaLarga (appearance proposal P1)", () => {
  it("reads the date in long form in each site language, from the ISO value", () => {
    expect(fechaLarga("2026-12-14", "es")).toBe("lun, 14 dic 2026");
    expect(fechaLarga("2026-12-14", "en")).toBe("Mon, Dec 14, 2026");
    expect(fechaLarga("2026-12-14", "fr")).toBe("lun. 14 déc. 2026");
    expect(fechaLarga("2026-12-14", "de")).toBe("Mo., 14. Dez. 2026");
  });
  it("does not shift the day across time zones (UTC formatting)", () => {
    expect(fechaLarga("2027-01-01", "es")).toBe("vie, 1 ene 2027");
  });
});
