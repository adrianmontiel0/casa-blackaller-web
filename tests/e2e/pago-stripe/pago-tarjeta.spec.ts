// @not-prod-safe — seeds proposals and payment data in the :8790 Worker's own LOCAL D1 (.wrangler/state-pago), posts to its checkout endpoint and its webhook, and resets what it wrote.
// Change pago-propuesta (Run 4 item 8, design D-9, D-10). The card payment end to end on the real
// Worker: the button is a native form POST to /api/propuestas/<slug>/pago, the Worker creates the
// Checkout Session (api.stripe.com answered by the :8791 stand-in) and 303s the browser to
// checkout.stripe.com (answered here by page.route: the redirect itself must pass the page's CSP
// form-action). The return URL only shows a notice; the proposal is confirmed, and its nights blocked,
// only by a correctly signed webhook, once however many times Stripe repeats it. Transfer data with
// and without values next to the card button. Expired and confirmed proposals never reach Stripe.
import { expect, test, type Page } from "@playwright/test";
import { firmarStripe } from "../../../src/lib/server/stripe.ts";
import { ROOT, inDays, queryPago, witness } from "../integration/support";
import { PAGO_BASE, STUB_BASE, secretosE2E } from "./secretos.ts";

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);

const { webhook: SECRET } = secretosE2E(ROOT);
const SLUG = "e2epagotarjeta0000000001";
const VENCIDA = "e2epagotarjetavencida001";
const CONFIRMADA = "e2epagotarjetaconfirma01";
const T = "2026-12-04T12:00:00.000Z";
const LLEGADA = "2034-02-10";
const SALIDA = "2034-02-14";
const PAGO_SET = "pago_banco IS NOT NULL OR pago_beneficiario IS NOT NULL OR pago_clabe IS NOT NULL OR pago_whatsapp IS NOT NULL";

let id = 0;
let folio = "";

function limpiar() {
  queryPago(
    `DELETE FROM pagos_stripe WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug IN ('${SLUG}', '${VENCIDA}', '${CONFIRMADA}')); ` +
      `DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug IN ('${SLUG}', '${VENCIDA}', '${CONFIRMADA}')); ` +
      `DELETE FROM propuestas WHERE slug IN ('${SLUG}', '${VENCIDA}', '${CONFIRMADA}'); ` +
      `UPDATE ajustes SET pago_banco = NULL, pago_beneficiario = NULL, pago_clabe = NULL, pago_whatsapp = NULL WHERE id = 1 AND (${PAGO_SET});`,
  );
}
const fila = (slug: string, vigente: string, confirmada: number, fechas: string) =>
  `('${slug}', 'en', 'E2E card payment', '${fechas}', 4, 4, '[]', '[{"concepto":"Lodging","monto":1000000,"moneda":"MXN"}]', ` +
  `'{"monto":1000000,"moneda":"MXN"}', '${vigente}', '${T}', '${T}', 1, ${confirmada}, 30)`;

test.beforeAll(async ({ request }) => {
  limpiar();
  queryPago(
    "INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, vigente_hasta, creado_en, actualizado_en, activa, confirmada, anticipo_pct) VALUES " +
      [
        fila(SLUG, inDays(30), 0, `{"llegada":"${LLEGADA}","salida":"${SALIDA}"}`),
        fila(VENCIDA, inDays(-1), 0, '{"llegada":"2034-03-10","salida":"2034-03-12"}'),
        fila(CONFIRMADA, inDays(30), 1, '{"llegada":"2034-04-10","salida":"2034-04-12"}'),
      ].join(", ") +
      ";",
  );
  id = Number(queryPago(`SELECT id FROM propuestas WHERE slug = '${SLUG}'`)[0]?.["id"]);
  folio = `CB-${String(id).padStart(4, "0")}`;
  expect((await request.post(`${STUB_BASE}/__reset`)).ok()).toBe(true);
});
test.afterAll(limpiar);

type Llamada = { metodo: string; ruta: string; autorizada: boolean; idempotencia: string | null; cuerpo: Record<string, string> };
const llamadas = async (page: Page): Promise<Llamada[]> => (await page.request.get(`${STUB_BASE}/__llamadas`)).json();
const estado = () => ({
  confirmada: queryPago(`SELECT confirmada FROM propuestas WHERE id = ${id}`)[0]?.["confirmada"],
  bloqueos: queryPago(`SELECT origen, llegada, salida FROM bloqueos WHERE propuesta_id = ${id}`),
  pagos: queryPago(`SELECT event_id, monto, moneda, resultado FROM pagos_stripe WHERE propuesta_id = ${id}`),
});
const seccion = (page: Page) => page.locator('[data-doc-seccion="forma-pago"]');
const boton = (page: Page) => seccion(page).getByRole("button", { name: "Pay deposit by card" });

const evento = (eventId: string) =>
  JSON.stringify({
    id: eventId,
    object: "event",
    type: "checkout.session.completed",
    data: { object: { id: "cs_test_stub_e2e", object: "checkout.session", payment_status: "paid", amount_total: 300_000, currency: "mxn", metadata: { propuesta_id: String(id), folio } } },
  });
async function enviarWebhook(page: Page, body: string, firma?: string) {
  const sig = firma ?? (await firmarStripe(body, SECRET, Math.floor(Date.now() / 1000)));
  return page.request.post("/api/stripe/webhook", { headers: { "Content-Type": "application/json", "Stripe-Signature": sig }, data: body });
}

test("without payment data the section holds only the card button; with data, the transfer block too", async ({ page }) => {
  await page.goto(`/en/p/${SLUG}`);
  await witness(boton(page), "button", ["type", "submit"]);
  await expect(seccion(page).locator("[data-pago-transferencia]")).toHaveCount(0);
  await expect(seccion(page).locator("[data-pago-whatsapp]")).toHaveCount(0);
  await expect(seccion(page).locator("[data-pago-tarjeta] input[name=lang]")).toHaveValue("en");

  queryPago("UPDATE ajustes SET pago_banco = 'Banco de prueba', pago_beneficiario = 'Beneficiario de prueba', pago_clabe = '012345678901234568' WHERE id = 1");
  await page.reload();
  await expect(boton(page)).toBeVisible();
  const t = seccion(page).locator("[data-pago-transferencia]");
  await expect(t).toBeVisible();
  await expect(t.locator("[data-pago-folio]")).toHaveText(folio);
  await expect(t.locator('[data-pago-dato="monto"] dd')).toContainText("3,000");
});

test("the card button POSTs to the Worker, which creates the session for the server-side anticipo and redirects to Checkout", async ({ page }) => {
  // checkout.stripe.com is answered locally. page.route only sees the first URL of a redirect chain,
  // so the redirect target is caught one layer down, with Chromium's Fetch domain (it pauses every
  // request matching the pattern, redirects included). The browser still enforces the page's CSP on
  // the redirect: a blocked form-action would never issue this request.
  let checkout = "";
  const cdp = await page.context().newCDPSession(page);
  cdp.on("Fetch.requestPaused", (e: { requestId: string; request: { url: string } }) => {
    checkout = e.request.url;
    const html = "<!doctype html><title>Checkout</title><h1>Stripe Checkout (local)</h1>";
    void cdp.send("Fetch.fulfillRequest", {
      requestId: e.requestId,
      responseCode: 200,
      responseHeaders: [{ name: "Content-Type", value: "text/html; charset=utf-8" }],
      body: Buffer.from(html).toString("base64"),
    });
  });
  await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "https://checkout.stripe.com/*", requestStage: "Request" }] });
  await page.goto(`/en/p/${SLUG}`);
  const antes = (await llamadas(page)).length;
  await boton(page).click();
  await page.waitForURL(/^https:\/\/checkout\.stripe\.com\/c\/pay\/cs_test_stub_\d+$/);
  await expect(page.getByRole("heading", { name: "Stripe Checkout (local)" })).toBeVisible();
  expect(checkout).toMatch(/cs_test_stub_\d+$/);

  const nuevas = (await llamadas(page)).slice(antes);
  expect(nuevas).toHaveLength(1);
  const [c] = nuevas;
  expect(c).toMatchObject({ metodo: "POST", ruta: "/v1/checkout/sessions", autorizada: true });
  expect(c!.idempotencia).toMatch(new RegExp(`^cb-pago-${id}-300000-en-`));
  expect(c!.cuerpo).toEqual({
    mode: "payment",
    "payment_method_types[0]": "card",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "mxn",
    "line_items[0][price_data][unit_amount]": "300000",
    "line_items[0][price_data][product_data][name]": `Anticipo propuesta ${folio}`,
    "metadata[propuesta_id]": String(id),
    "metadata[folio]": folio,
    client_reference_id: String(id),
    locale: "en",
    success_url: `${PAGO_BASE}/en/p/${SLUG}?pago=ok`,
    cancel_url: `${PAGO_BASE}/en/p/${SLUG}?pago=cancelado`,
  });
  // Starting a payment confirms nothing.
  expect(estado()).toEqual({ confirmada: 0, bloqueos: [], pagos: [] });
});

test("the return URLs only show notices: ok is 'being processed' without the button, cancelado keeps the button", async ({ page }) => {
  await page.goto(`/en/p/${SLUG}?pago=ok`);
  const aviso = seccion(page).locator('[data-pago-aviso="ok"]');
  await expect(aviso).toHaveText("Your card payment is being processed. The booking will be confirmed once Stripe notifies us of the payment; reload this page later to see it.");
  await expect(aviso).toHaveAttribute("role", "status");
  await expect(boton(page)).toHaveCount(0);
  await expect(seccion(page).locator("[data-pago-confirmada]")).toHaveCount(0);
  expect(estado().confirmada).toBe(0);

  await page.goto(`/en/p/${SLUG}?pago=cancelado`);
  await expect(seccion(page).locator('[data-pago-aviso="cancelado"]')).toHaveText("You cancelled the card payment; nothing was charged. You can try again.");
  await expect(boton(page)).toBeVisible();
});

test("only a correctly signed webhook confirms: dates blocked once, the repeat is a no-op", async ({ page }) => {
  const body = evento("evt_e2e_pago_1");
  const mala = await enviarWebhook(page, body, `t=${Math.floor(Date.now() / 1000)},v1=${"0".repeat(64)}`);
  expect(mala.status()).toBe(400);
  expect(await mala.json()).toEqual({ error: "signature" });
  expect(estado()).toEqual({ confirmada: 0, bloqueos: [], pagos: [] });

  const r = await enviarWebhook(page, body);
  expect(r.status()).toBe(200);
  expect(await r.json()).toEqual({ recibido: true });
  const esperado = {
    confirmada: 1,
    bloqueos: [{ origen: "propuesta", llegada: LLEGADA, salida: SALIDA }],
    pagos: [{ event_id: "evt_e2e_pago_1", monto: 300_000, moneda: "MXN", resultado: "confirmada" }],
  };
  expect(estado()).toEqual(esperado);
  expect(await (await page.request.get(`/api/disponibilidad?llegada=${LLEGADA}&salida=${SALIDA}`)).json()).toEqual({ disponible: false });

  const repetido = await enviarWebhook(page, body);
  expect(repetido.status()).toBe(200);
  expect(estado()).toEqual(esperado);

  await page.goto(`/en/p/${SLUG}?pago=ok`);
  await expect(seccion(page).locator("[data-pago-confirmada]")).toHaveText("Booking confirmed.");
  await expect(seccion(page).locator("[data-pago-aviso]")).toHaveCount(0);
  await expect(boton(page)).toHaveCount(0);
});

test("expired and confirmed proposals: no button, and a direct POST never reaches Stripe", async ({ page }) => {
  await page.goto(`/en/p/${CONFIRMADA}`);
  await expect(seccion(page).locator("[data-pago-confirmada]")).toBeVisible();
  await expect(boton(page)).toHaveCount(0);
  await page.goto(`/en/p/${VENCIDA}`);
  await expect(page.locator("[data-propuesta-no-disponible]")).toBeVisible();
  await expect(page.locator("[data-pago-tarjeta]")).toHaveCount(0);

  const antes = (await llamadas(page)).length;
  for (const slug of [VENCIDA, CONFIRMADA, SLUG]) {
    const r = await page.request.post(`/api/propuestas/${slug}/pago`, {
      headers: { Origin: PAGO_BASE, "Content-Type": "application/x-www-form-urlencoded" },
      data: "lang=en",
      maxRedirects: 0,
    });
    expect(r.status(), slug).toBe(303);
    expect(r.headers()["location"], slug).toBe(`${PAGO_BASE}/en/p/${slug}?pago=error`);
  }
  // SLUG is confirmada now too: none of the three created a session.
  expect((await llamadas(page)).length).toBe(antes);
});
