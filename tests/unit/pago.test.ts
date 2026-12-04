// @prod-safe — pure functions only; no I/O.
// Run 4 item 8 (design D-3 .. D-6): validation of the payment data captured in /panel/ajustes, the
// folio, the card-button predicate, the CLABE groups and the wa.me link.
import { describe, expect, it } from "vitest";
import { folioPropuesta, gruposClabe, hayTransferencia, puedePagarConTarjeta, stripeConfigurado, urlWhatsapp } from "@/lib/pago";
import { BANCO_MAX, BENEFICIARIO_MAX, digitoControlClabe, esClabeValida, parseClabe, parseDatosPago, parseTextoPago, parseWhatsapp } from "@/lib/validation/pago";

// Banxico's published example (control digit 1) and a sequential test number (control digit 8).
const CLABE_BANXICO = "002010077777777771";
const CLABE_PRUEBA = "012345678901234568";

describe("CLABE control digit", () => {
  it("computes the weighted 3-7-1 modulo-10 digit", () => {
    expect(digitoControlClabe("00201007777777777")).toBe(1);
    expect(digitoControlClabe("01234567890123456")).toBe(8);
    expect(digitoControlClabe("00000000000000000")).toBe(0);
    expect(digitoControlClabe("99999999999999999")).toBe(5);
  });
  it("rejects anything but 17 digits", () => {
    expect(() => digitoControlClabe("123")).toThrow();
    expect(() => digitoControlClabe("0123456789012345a")).toThrow();
  });
  it("validates whole CLABEs", () => {
    expect(esClabeValida(CLABE_BANXICO)).toBe(true);
    expect(esClabeValida(CLABE_PRUEBA)).toBe(true);
    expect(esClabeValida("002010077777777772")).toBe(false);
    expect(esClabeValida("00201007777777777")).toBe(false);
  });
});

describe("parseClabe", () => {
  it("accepts spaces and dashes and stores 18 digits", () => {
    expect(parseClabe("002 010 07777777777 1")).toEqual({ ok: true, value: CLABE_BANXICO });
    expect(parseClabe("002-010-07777777777-1")).toEqual({ ok: true, value: CLABE_BANXICO });
  });
  it("empty is NULL", () => {
    for (const v of [undefined, null, "", "   "]) expect(parseClabe(v)).toEqual({ ok: true, value: null });
  });
  it("refuses a wrong length, letters, a wrong control digit and non-strings", () => {
    for (const v of ["12345", "0020100777777777710", "00201007777777777a", "002010077777777772", 2010077777777771])
      expect(parseClabe(v), String(v)).toEqual({ ok: false, code: "invalid" });
  });
});

describe("parseWhatsapp", () => {
  it("drops +, spaces, dashes, dots and parentheses", () => {
    expect(parseWhatsapp("+52 1 (33) 1234-5678")).toEqual({ ok: true, value: "5213312345678" });
    expect(parseWhatsapp("52.33.1234.5678")).toEqual({ ok: true, value: "523312345678" });
  });
  it("takes 10 to 15 digits", () => {
    expect(parseWhatsapp("1".repeat(10))).toEqual({ ok: true, value: "1".repeat(10) });
    expect(parseWhatsapp("1".repeat(15))).toEqual({ ok: true, value: "1".repeat(15) });
    expect(parseWhatsapp("1".repeat(9))).toEqual({ ok: false, code: "invalid" });
    expect(parseWhatsapp("1".repeat(16))).toEqual({ ok: false, code: "invalid" });
  });
  it("refuses letters, a leading 0 (no country code) and non-strings; empty is NULL", () => {
    expect(parseWhatsapp("52 33 abcd 5678")).toEqual({ ok: false, code: "invalid" });
    expect(parseWhatsapp("0443312345678")).toEqual({ ok: false, code: "invalid" });
    expect(parseWhatsapp(523312345678)).toEqual({ ok: false, code: "invalid" });
    expect(parseWhatsapp("")).toEqual({ ok: true, value: null });
  });
});

describe("parseTextoPago", () => {
  it("trims and collapses inner whitespace", () => {
    expect(parseTextoPago("  Banco   de  prueba ", BANCO_MAX)).toEqual({ ok: true, value: "Banco de prueba" });
  });
  it("counts characters, not UTF-16 units, against the limit", () => {
    expect(parseTextoPago("ñ".repeat(BANCO_MAX), BANCO_MAX)).toEqual({ ok: true, value: "ñ".repeat(BANCO_MAX) });
    expect(parseTextoPago("a".repeat(BANCO_MAX + 1), BANCO_MAX)).toEqual({ ok: false, code: "too_long" });
    expect(parseTextoPago("a".repeat(BENEFICIARIO_MAX + 1), BENEFICIARIO_MAX)).toEqual({ ok: false, code: "too_long" });
  });
  it("refuses control characters and non-strings; empty is NULL", () => {
    expect(parseTextoPago("Banco\u0000X", BANCO_MAX)).toEqual({ ok: false, code: "invalid" });
    expect(parseTextoPago(12, BANCO_MAX)).toEqual({ ok: false, code: "invalid" });
    expect(parseTextoPago("   ", BANCO_MAX)).toEqual({ ok: true, value: null });
  });
});

describe("parseDatosPago", () => {
  it("accepts the four fields, all empty included", () => {
    expect(parseDatosPago({ banco: "Banco de prueba", beneficiario: "Beneficiario de prueba", clabe: CLABE_PRUEBA, whatsapp: "+52 33 1234 5678" })).toEqual({
      ok: true,
      data: { banco: "Banco de prueba", beneficiario: "Beneficiario de prueba", clabe: CLABE_PRUEBA, whatsapp: "523312345678" },
    });
    expect(parseDatosPago({})).toEqual({ ok: true, data: { banco: null, beneficiario: null, clabe: null, whatsapp: null } });
  });
  it("reports every invalid field at once", () => {
    expect(parseDatosPago({ banco: "x".repeat(81), beneficiario: 3, clabe: "123", whatsapp: "abc" })).toEqual({
      ok: false,
      fields: { banco: "too_long", beneficiario: "invalid", clabe: "invalid", whatsapp: "invalid" },
    });
  });
  it("refuses a non-object body", () => {
    for (const b of [null, [], "x", 1]) expect(parseDatosPago(b)).toEqual({ ok: false, fields: { form: "invalid" } });
  });
});

describe("folioPropuesta (design D-6)", () => {
  it("is CB- and the id with at least 4 digits", () => {
    expect(folioPropuesta(1)).toBe("CB-0001");
    expect(folioPropuesta(42)).toBe("CB-0042");
    expect(folioPropuesta(9999)).toBe("CB-9999");
    expect(folioPropuesta(12345)).toBe("CB-12345");
  });
  it("refuses a non-positive or fractional id", () => {
    for (const id of [0, -1, 1.5, Number.NaN]) expect(() => folioPropuesta(id)).toThrow();
  });
});

describe("gruposClabe", () => {
  it("splits bank · branch · account · control", () => {
    expect(gruposClabe(CLABE_BANXICO)).toEqual(["002", "010", "07777777777", "1"]);
    expect(gruposClabe(CLABE_BANXICO).join("")).toBe(CLABE_BANXICO);
  });
  it("leaves anything else whole", () => {
    expect(gruposClabe("123")).toEqual(["123"]);
  });
});

describe("urlWhatsapp", () => {
  it("builds a wa.me link with the encoded message", () => {
    expect(urlWhatsapp("523312345678", "Hola, envío comprobante de la propuesta CB-0042")).toBe(
      "https://wa.me/523312345678?text=Hola%2C%20env%C3%ADo%20comprobante%20de%20la%20propuesta%20CB-0042",
    );
  });
  it("keeps only the digits of the number and encodes apostrophes and accents", () => {
    const url = new URL(urlWhatsapp("+52 33 1234 5678", "Bonjour, j'envoie le justificatif de paiement de la proposition CB-0007"));
    expect(url.origin + url.pathname).toBe("https://wa.me/523312345678");
    expect(url.searchParams.get("text")).toBe("Bonjour, j'envoie le justificatif de paiement de la proposition CB-0007");
  });
});

describe("stripeConfigurado", () => {
  it("needs both secrets, non-blank", () => {
    expect(stripeConfigurado({})).toBe(false);
    expect(stripeConfigurado({ STRIPE_SECRET_KEY: "k" })).toBe(false);
    expect(stripeConfigurado({ STRIPE_WEBHOOK_SECRET: "w" })).toBe(false);
    expect(stripeConfigurado({ STRIPE_SECRET_KEY: " ", STRIPE_WEBHOOK_SECRET: "w" })).toBe(false);
    expect(stripeConfigurado({ STRIPE_SECRET_KEY: "k", STRIPE_WEBHOOK_SECRET: "w" })).toBe(true);
  });
});

describe("puedePagarConTarjeta (design D-4, D-5, D-7)", () => {
  const base = { stripe: true, vigente: true, confirmada: false, anticipo: { monto: 500_000, moneda: "MXN" as const } };
  it("is true only when every condition holds", () => {
    expect(puedePagarConTarjeta(base)).toBe(true);
  });
  it("is false without Stripe, when vencida, when confirmada, without anticipo, with 0 or in USD", () => {
    expect(puedePagarConTarjeta({ ...base, stripe: false })).toBe(false);
    expect(puedePagarConTarjeta({ ...base, vigente: false })).toBe(false);
    expect(puedePagarConTarjeta({ ...base, confirmada: true })).toBe(false);
    expect(puedePagarConTarjeta({ ...base, anticipo: null })).toBe(false);
    expect(puedePagarConTarjeta({ ...base, anticipo: { monto: 0, moneda: "MXN" } })).toBe(false);
    expect(puedePagarConTarjeta({ ...base, anticipo: { monto: 500_000, moneda: "USD" } })).toBe(false);
  });
  it("needs at least Stripe's $10 MXN minimum", () => {
    expect(puedePagarConTarjeta({ ...base, anticipo: { monto: 999, moneda: "MXN" } })).toBe(false);
    expect(puedePagarConTarjeta({ ...base, anticipo: { monto: 1000, moneda: "MXN" } })).toBe(true);
  });
});

describe("hayTransferencia (design D-4)", () => {
  const d = { banco: "B", beneficiario: "N", clabe: CLABE_PRUEBA, whatsapp: null };
  it("needs banco, beneficiario and CLABE together", () => {
    expect(hayTransferencia(d)).toBe(true);
    expect(hayTransferencia({ ...d, banco: null })).toBe(false);
    expect(hayTransferencia({ ...d, beneficiario: null })).toBe(false);
    expect(hayTransferencia({ ...d, clabe: null })).toBe(false);
  });
});

// Change pago-propuesta (design D-10): only the three known ?pago= values become a notice.
describe("avisoPago", () => {
  it("accepts ok, cancelado and error; anything else is no notice", async () => {
    const { avisoPago } = await import("@/lib/pago");
    expect(["ok", "cancelado", "error"].map(avisoPago)).toEqual(["ok", "cancelado", "error"]);
    for (const v of [undefined, null, "", "OK", "confirmada", ["ok"], 1]) expect(avisoPago(v)).toBeNull();
  });
});
