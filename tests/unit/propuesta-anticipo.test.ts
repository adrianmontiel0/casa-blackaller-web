// @prod-safe — pure functions only (no database, no network).
// propuesta-anticipo (change propuesta-documento-anticipo, task 1.2, design D-3): the amounts rule
// montosAnticipo (integer centavos, anticipo half-up, saldo = total − anticipo) and the parse matrix
// of anticipo_pct / saldo_fecha in parsePropuesta.
import { describe, expect, it } from "vitest";
import { montosAnticipo, parsePropuesta } from "@/lib/validation/propuesta";

const base = (over: Record<string, unknown> = {}) => ({
  grupo: "Familia Anticipo",
  idioma: "es",
  llegada: "2032-07-10",
  salida: "2032-07-13",
  personas: 4,
  vigente_hasta: "2032-06-30",
  conceptos: [{ concepto: "Estancia", monto: 10000, moneda: "MXN" }],
  ...over,
});
const parse = (over: Record<string, unknown>) => parsePropuesta(base(over));

describe("montosAnticipo", () => {
  const total = { monto: 100001, moneda: "MXN" } as const;
  it.each([
    [50, 50001, 50000],
    [30, 30000, 70001],
    [100, 100001, 0],
    [1, 1000, 99001],
  ])("pct %i of 100001: anticipo %i, saldo %i", (pct, anticipo, saldo) => {
    expect(montosAnticipo(total, pct)).toEqual({ anticipo: { monto: anticipo, moneda: "MXN" }, saldo: { monto: saldo, moneda: "MXN" } });
  });

  it("keeps the currency and always adds up to the total", () => {
    for (const monto of [0, 1, 99, 1000000, 123456789]) {
      for (let pct = 1; pct <= 100; pct++) {
        const { anticipo, saldo } = montosAnticipo({ monto, moneda: "USD" }, pct);
        expect(anticipo.moneda).toBe("USD");
        expect(saldo.moneda).toBe("USD");
        expect(Number.isInteger(anticipo.monto)).toBe(true);
        expect(anticipo.monto + saldo.monto).toBe(monto);
      }
    }
  });

  it("rounds half up on centavos", () => {
    // 35 % of 10 centavos = 3.5 → 4; 25 % of 2 centavos = 0.5 → 1; 30 % of 1000000 exact.
    expect(montosAnticipo({ monto: 10, moneda: "MXN" }, 35).anticipo.monto).toBe(4);
    expect(montosAnticipo({ monto: 2, moneda: "MXN" }, 25).anticipo.monto).toBe(1);
    expect(montosAnticipo({ monto: 1000000, moneda: "MXN" }, 30)).toEqual({ anticipo: { monto: 300000, moneda: "MXN" }, saldo: { monto: 700000, moneda: "MXN" } });
  });
});

describe("parsePropuesta: anticipo_pct", () => {
  const pctOf = (over: Record<string, unknown>) => {
    const r = parse(over);
    return r.ok ? r.data.anticipo_pct : r.fields["anticipo_pct"];
  };

  it("matches the spec matrix: absent, \"35\", 0, 101, \"12.5\"", () => {
    expect(pctOf({})).toBe(50);
    expect(pctOf({ anticipo_pct: "35" })).toBe(35);
    expect(pctOf({ anticipo_pct: 0 })).toBe("out_of_range");
    expect(pctOf({ anticipo_pct: 101 })).toBe("out_of_range");
    expect(pctOf({ anticipo_pct: "12.5" })).toBe("invalid");
  });

  it("reads null and empty as 50, accepts the bounds and numbers, refuses non-numbers", () => {
    expect(pctOf({ anticipo_pct: null })).toBe(50);
    expect(pctOf({ anticipo_pct: "" })).toBe(50);
    expect(pctOf({ anticipo_pct: "  " })).toBe(50);
    expect(pctOf({ anticipo_pct: 1 })).toBe(1);
    expect(pctOf({ anticipo_pct: 100 })).toBe(100);
    expect(pctOf({ anticipo_pct: " 30 " })).toBe(30);
    expect(pctOf({ anticipo_pct: "150" })).toBe("out_of_range");
    expect(pctOf({ anticipo_pct: -5 })).toBe("out_of_range");
    expect(pctOf({ anticipo_pct: 12.5 })).toBe("invalid");
    expect(pctOf({ anticipo_pct: "abc" })).toBe("invalid");
    expect(pctOf({ anticipo_pct: true })).toBe("invalid");
  });

  it("reports only anticipo_pct when it is the one bad field", () => {
    const r = parse({ anticipo_pct: "150" });
    expect(r.ok ? null : r.fields).toEqual({ anticipo_pct: "out_of_range" });
  });
});

describe("parsePropuesta: saldo_fecha", () => {
  const saldoOf = (over: Record<string, unknown>) => {
    const r = parse(over);
    return r.ok ? r.data.saldo_fecha : r.fields["saldo_fecha"];
  };

  it("is optional: absent, null and empty mean no date", () => {
    expect(saldoOf({})).toBeNull();
    expect(saldoOf({ saldo_fecha: null })).toBeNull();
    expect(saldoOf({ saldo_fecha: "" })).toBeNull();
  });

  it("accepts a calendar date and refuses anything else", () => {
    expect(saldoOf({ saldo_fecha: "2032-07-01" })).toBe("2032-07-01");
    expect(saldoOf({ saldo_fecha: " 2032-07-01 " })).toBe("2032-07-01");
    expect(saldoOf({ saldo_fecha: "2032-02-30" })).toBe("invalid");
    expect(saldoOf({ saldo_fecha: "1 de julio" })).toBe("invalid");
    expect(saldoOf({ saldo_fecha: 20320701 })).toBe("invalid");
  });

  it("is dropped at 100 %: no saldo, no due date", () => {
    expect(saldoOf({ anticipo_pct: 100, saldo_fecha: "2032-07-01" })).toBeNull();
    expect(saldoOf({ anticipo_pct: "99", saldo_fecha: "2032-07-01" })).toBe("2032-07-01");
  });
});
