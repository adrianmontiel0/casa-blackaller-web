// @prod-safe — pure server rendering of one component; no I/O.
// Run 4 item 8 (design D-4 .. D-8): the "forma de pago" section of the proposal document. Each part
// has its own condition (card button, confirmation note, transfer block, WhatsApp button), nothing
// renders without data, the texts and the WhatsApp message follow the proposal's language and the
// print marks keep the buttons off paper. Replaces the reserved-slot test of change
// propuesta-documento-anticipo (design D-7 / RD-P12), whose "renders nothing" now holds only when
// there is nothing to show.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PropuestaFormaPago, type PropuestaFormaPagoProps } from "@/components/site/PropuestaFormaPago";
import type { Propuesta } from "@/db/schema";
import { getDictionary } from "@/i18n/dictionary";
import type { Locale } from "@/i18n/config";

const propuesta: Propuesta = {
  id: 42,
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
const CON = { banco: "Banco de prueba", beneficiario: "Beneficiario de prueba", clabe: "012345678901234568", whatsapp: "523312345678" };
const SIN = { banco: null, beneficiario: null, clabe: null, whatsapp: null };

const render = (over: Partial<PropuestaFormaPagoProps> = {}, idioma: Locale = "es") =>
  renderToStaticMarkup(
    createElement(PropuestaFormaPago, {
      propuesta,
      anticipo: { monto: 500_000, moneda: "MXN" },
      datos: CON,
      stripe: true,
      vigente: true,
      idioma,
      lang: idioma,
      t: getDictionary(idioma).propuesta.formaPago,
      ...over,
    }),
  );

describe("nothing to show renders nothing", () => {
  it("no Stripe, no data, not confirmada → empty string", () => {
    expect(render({ stripe: false, datos: SIN })).toBe("");
  });
  it("no Stripe, no data, no total → empty string", () => {
    expect(render({ stripe: false, datos: SIN, anticipo: null, propuesta: { ...propuesta, total: null } })).toBe("");
  });
});

describe("card button", () => {
  it("is a POST form to /api/propuestas/<slug>/pago with the route language", () => {
    const html = render();
    expect(html).toContain('<form data-pago-tarjeta="" action="/api/propuestas/pruebaformapago0000000000/pago" method="post">');
    expect(html).toContain('<input type="hidden" name="lang" value="es"/>');
    expect(html).toContain(">Pagar anticipo con tarjeta</button>");
  });
  it("is absent without Stripe, when vencida, in USD and with no anticipo", () => {
    for (const over of [{ stripe: false }, { vigente: false }, { anticipo: { monto: 500_000, moneda: "USD" as const } }, { anticipo: null }])
      expect(render(over), JSON.stringify(over)).not.toContain("data-pago-tarjeta");
  });
  it("vencida keeps the transfer block (design D-7)", () => {
    const html = render({ vigente: false });
    expect(html).toContain("data-pago-transferencia");
  });
  it("confirmada shows the note instead of the button", () => {
    const html = render({ propuesta: { ...propuesta, confirmada: true } });
    expect(html).not.toContain("data-pago-tarjeta");
    expect(html).toContain('<p class="mono" data-pago-confirmada="">Reserva confirmada.</p>');
  });
});

describe("transfer block", () => {
  it("shows banco, beneficiario, the grouped CLABE, the folio as reference and the anticipo", () => {
    const html = render({ stripe: false });
    expect(html).toContain("Transferencia bancaria");
    expect(html).toContain("Banco de prueba");
    expect(html).toContain("Beneficiario de prueba");
    // Adjacent spans with no text between them: a copy gives the 18 digits.
    expect(html).toContain('data-pago-clabe="012345678901234568"><span>012</span><span>345</span><span>67890123456</span><span>8</span></dd>');
    expect(html).toContain('<dd class="disp" data-pago-folio="">CB-0042</dd>');
    expect(html).toContain("$ 5,000 MXN");
    expect(html).toContain("Escribe CB-0042 como referencia o concepto de la transferencia.");
  });
  it("needs banco, beneficiario and CLABE", () => {
    for (const falta of ["banco", "beneficiario", "clabe"] as const) expect(render({ datos: { ...CON, [falta]: null } }), falta).not.toContain("data-pago-transferencia");
  });
  it("without a total shows the bank data but no amount", () => {
    const html = render({ anticipo: null, propuesta: { ...propuesta, total: null } });
    expect(html).toContain("data-pago-transferencia");
    expect(html).not.toContain('data-pago-dato="monto"');
  });
});

describe("WhatsApp button", () => {
  it("opens wa.me with the folio message in the proposal's language", () => {
    const esperado: Record<Locale, string> = {
      es: "Hola, envío comprobante de la propuesta CB-0042",
      en: "Hello, I'm sending the payment receipt for proposal CB-0042",
      fr: "Bonjour, j'envoie le justificatif de paiement de la proposition CB-0042",
      de: "Hallo, ich sende den Zahlungsbeleg für das Angebot CB-0042",
    };
    for (const idioma of ["es", "en", "fr", "de"] as const) {
      const href = /data-pago-whatsapp="" href="([^"]+)"/.exec(render({}, idioma))?.[1]?.replace(/&amp;/g, "&").replace(/&#x27;/g, "'");
      expect(href, idioma).toBeDefined();
      const url = new URL(href!);
      expect(url.origin + url.pathname).toBe("https://wa.me/523312345678");
      expect(url.searchParams.get("text")).toBe(esperado[idioma]);
    }
  });
  it("is absent without a number", () => {
    expect(render({ datos: { ...CON, whatsapp: null } })).not.toContain("data-pago-whatsapp");
  });
  it("alone (no transfer, no card) marks the section as not printable", () => {
    const html = render({ stripe: false, datos: { ...SIN, whatsapp: "523312345678" } });
    expect(html).toContain('data-pago-imprimible="no"');
  });
  it("with transfer data the section prints", () => {
    expect(render()).not.toContain("data-pago-imprimible");
  });
});

describe("languages", () => {
  it("every dictionary has the section texts", () => {
    for (const idioma of ["en", "fr", "de"] as const) {
      const html = render({}, idioma);
      const t = getDictionary(idioma).propuesta.formaPago;
      expect(html).toContain(t.titulo.replace(/'/g, "&#x27;"));
      expect(html).toContain(t.tarjeta.replace(/'/g, "&#x27;"));
      expect(html).toContain(t.transferencia);
    }
  });
});

// Change pago-propuesta (design D-10): the ?pago= notice after Stripe Checkout never confirms.
describe("?pago= notices", () => {
  const es = getDictionary("es").propuesta.formaPago;
  it("ok: the 'being processed' notice replaces the card button; transfer and WhatsApp stay", () => {
    const html = render({ aviso: "ok" });
    expect(html).toContain(`data-pago-aviso="ok"`);
    expect(html).toContain(es.avisoOk);
    expect(html).toContain('role="status"');
    expect(html).not.toContain("data-pago-tarjeta");
    expect(html).not.toContain("data-pago-confirmada");
    expect(html).toContain("data-pago-transferencia");
    expect(html).toContain("data-pago-whatsapp");
  });
  it("the ok notice never claims the booking is confirmed, in any language", () => {
    for (const l of ["es", "en", "fr", "de"] as const) {
      const t = getDictionary(l).propuesta.formaPago;
      expect(t.avisoOk).not.toBe(t.confirmada);
      expect(render({ aviso: "ok" }, l)).not.toContain(t.confirmada);
    }
  });
  it("cancelado and error keep the card button under the notice", () => {
    for (const aviso of ["cancelado", "error"] as const) {
      const html = render({ aviso });
      expect(html).toContain(`data-pago-aviso="${aviso}"`);
      expect(html).toContain(aviso === "error" ? es.avisoError : es.avisoCancelado);
      expect(html.indexOf("data-pago-aviso")).toBeLessThan(html.indexOf("data-pago-tarjeta"));
    }
  });
  it("a confirmada proposal shows its note and no notice", () => {
    const html = render({ aviso: "ok", propuesta: { ...propuesta, confirmada: true } });
    expect(html).toContain("data-pago-confirmada");
    expect(html).not.toContain("data-pago-aviso");
  });
  it("a notice alone still renders the section (no data, Stripe off), unprintable", () => {
    const html = render({ aviso: "error", stripe: false, datos: SIN });
    expect(html).toContain(`data-pago-aviso="error"`);
    expect(html).toContain(`data-pago-imprimible="no"`);
  });
});
