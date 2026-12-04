// @prod-safe — pure formatting functions; no I/O.
// Locale formatting of the Airbnb rating and the review month (task adm-4.2; design D-11, D-12, AD-23):
// the rating is stored as hundredths and shown with exactly two decimals in the page language
// (4,98 in es/fr/de, 4.98 in en); the review month "YYYY-MM" is shown as a localized month and year
// with no time-zone shift. Proposal amounts (task cb4prop 2.1; design D-3, RD-P9): integer centavos
// shown as "$ 10,000 MXN" with each idioma's grouping (SR-ED-02), decimals only with centavos.
import { describe, expect, it } from "vitest";
import { MONTO_LOCALE, NUMERO_LOCALE, formatCalificacion, formatMesAnio, formatoMonto } from "@/i18n/config";

describe("NUMERO_LOCALE", () => {
  it("maps each site language to its number/date locale", () => {
    expect(NUMERO_LOCALE).toEqual({ es: "es-ES", en: "en-US", fr: "fr-FR", de: "de-DE" });
  });
});

describe("formatCalificacion(lang, centesimas)", () => {
  it("uses a decimal comma in es, fr and de and a point in en", () => {
    for (const lang of ["es", "fr", "de"] as const) expect(formatCalificacion(lang, 498), lang).toBe("4,98");
    expect(formatCalificacion("en", 498)).toBe("4.98");
  });

  it("always prints exactly two fraction digits", () => {
    expect(formatCalificacion("es", 500)).toBe("5,00");
    expect(formatCalificacion("en", 500)).toBe("5.00");
    expect(formatCalificacion("es", 0)).toBe("0,00");
    expect(formatCalificacion("es", 470)).toBe("4,70");
    expect(formatCalificacion("en", 401)).toBe("4.01");
    expect(formatCalificacion("de", 499)).toBe("4,99");
  });
});

describe("formatMesAnio(lang, 'YYYY-MM')", () => {
  it("prints the localized month name and year", () => {
    expect(formatMesAnio("es", "2026-10")).toBe("octubre de 2026");
    expect(formatMesAnio("en", "2026-10")).toBe("October 2026");
    expect(formatMesAnio("fr", "2026-10")).toBe("octobre 2026");
    expect(formatMesAnio("de", "2026-10")).toBe("Oktober 2026");
  });

  it("never shifts to the neighbouring month (first and last month of the year)", () => {
    expect(formatMesAnio("en", "2026-01")).toBe("January 2026");
    expect(formatMesAnio("en", "2026-12")).toBe("December 2026");
    expect(formatMesAnio("es", "2025-01")).toBe("enero de 2025");
  });

  it("returns a malformed value unchanged instead of inventing a date", () => {
    expect(formatMesAnio("es", "2026-13")).toBe("2026-13");
    expect(formatMesAnio("es", "abc")).toBe("abc");
    expect(formatMesAnio("es", "2026-00")).toBe("2026-00");
  });
});

describe("formatoMonto({monto, moneda}, idioma)", () => {
  it("uses es-MX (not es-ES) and the other site locales", () => {
    expect(MONTO_LOCALE).toEqual({ es: "es-MX", en: "en-US", fr: "fr-FR", de: "de-DE" });
  });

  it("groups thousands per idioma (SR-ED-02)", () => {
    const m = { monto: 1_000_000, moneda: "MXN" };
    expect(formatoMonto(m, "es")).toBe("$ 10,000 MXN");
    expect(formatoMonto(m, "en")).toBe("$ 10,000 MXN");
    expect(formatoMonto(m, "de")).toBe("$ 10.000 MXN");
    expect(formatoMonto(m, "fr")).toBe("$ 10\u202f000 MXN");
  });

  it("prints two decimals only when there are centavos", () => {
    expect(formatoMonto({ monto: 1_000_050, moneda: "MXN" }, "es")).toBe("$ 10,000.50 MXN");
    expect(formatoMonto({ monto: 1_000_050, moneda: "MXN" }, "en")).toBe("$ 10,000.50 MXN");
    expect(formatoMonto({ monto: 1_000_001, moneda: "MXN" }, "es")).toBe("$ 10,000.01 MXN");
    expect(formatoMonto({ monto: 1_000_050, moneda: "MXN" }, "de")).toBe("$ 10.000,50 MXN");
    expect(formatoMonto({ monto: 500, moneda: "MXN" }, "es")).toBe("$ 5 MXN");
    expect(formatoMonto({ monto: 0, moneda: "MXN" }, "es")).toBe("$ 0 MXN");
  });

  it("keeps the stored currency code", () => {
    expect(formatoMonto({ monto: 250_000, moneda: "USD" }, "en")).toBe("$ 2,500 USD");
  });
});
