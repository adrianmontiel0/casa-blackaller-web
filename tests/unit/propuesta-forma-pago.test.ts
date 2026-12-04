// @prod-safe — pure server rendering of one component; no I/O.
// Change propuesta-documento-anticipo, design D-7 / RD-P12, spec propuesta-documento "Reserved
// payment slot renders nothing": the slot composed after the anticipo section renders no element,
// heading, text or placeholder until Run 4 (item 8) gives it payment data.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PropuestaFormaPago } from "@/components/site/PropuestaFormaPago";
import type { Propuesta } from "@/db/schema";

const propuesta: Propuesta = {
  id: 1,
  slug: "pruebaformapago0000000000",
  idioma: "es",
  grupo: "Familia Documento",
  fechas: { llegada: "2032-09-04", salida: "2032-09-07" },
  personas: 6,
  noches: 3,
  itinerario: [],
  conceptos: [{ concepto: "Hospedaje", monto: 1_000_000, moneda: "MXN" }],
  total: { monto: 1_000_000, moneda: "MXN" },
  incluye: null,
  no_incluye: null,
  vigente_hasta: "2032-08-31",
  creado_en: "2032-08-01T12:00:00.000Z",
  actualizado_en: "2032-08-01T12:00:00.000Z",
  activa: true,
  confirmada: false,
  anticipo_pct: 50,
  saldo_fecha: null,
};

describe("PropuestaFormaPago", () => {
  it("renders to an empty string with an anticipo", () => {
    expect(renderToStaticMarkup(createElement(PropuestaFormaPago, { propuesta, anticipo: { monto: 500_000, moneda: "MXN" } }))).toBe("");
  });

  it("renders to an empty string without a total", () => {
    expect(renderToStaticMarkup(createElement(PropuestaFormaPago, { propuesta: { ...propuesta, total: null }, anticipo: null }))).toBe("");
  });
});
