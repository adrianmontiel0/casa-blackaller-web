// @prod-safe — pure functions and an in-memory stand-in for api.stripe.com's HTTP answer; no D1, no network.
// Change pago-propuesta (design D-9, D-10): the Stripe-Signature check (valid, wrong signature, stale
// or future timestamp, missing or malformed header, several v1, tampered body), the Checkout Session
// body built on the server, the API base override that only development honours, and the session
// client's handling of Stripe's answers. Signatures are real HMAC-SHA256 over a test-only secret
// generated per run, never a Stripe key.
import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  STRIPE_API_DEFAULT,
  crearSesionCheckout,
  firmarStripe,
  leerEncabezadoFirma,
  parametrosCheckout,
  stripeApiBase,
  verificarFirmaStripe,
} from "@/lib/server/stripe";

const SECRET = `whsec_test_${randomBytes(24).toString("hex")}`;
const AHORA = 1_796_400_000;
const BODY = JSON.stringify({ id: "evt_test_1", type: "checkout.session.completed", data: { object: { id: "cs_test_1" } } });
/** Independent oracle: Node's HMAC, not the module's Web Crypto code. */
const hmac = (t: number, body: string, secret = SECRET) => createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");

describe("verificarFirmaStripe", () => {
  it("accepts a correct v1 signature at the current time", async () => {
    expect(await verificarFirmaStripe(BODY, `t=${AHORA},v1=${hmac(AHORA, BODY)}`, SECRET, AHORA)).toBe(true);
  });
  it("matches Node's HMAC (firmarStripe is the same scheme)", async () => {
    expect(await firmarStripe(BODY, SECRET, AHORA)).toBe(`t=${AHORA},v1=${hmac(AHORA, BODY)}`);
  });
  it("refuses a signature made with another secret", async () => {
    expect(await verificarFirmaStripe(BODY, `t=${AHORA},v1=${hmac(AHORA, BODY, "whsec_otro")}`, SECRET, AHORA)).toBe(false);
  });
  it("refuses a tampered body", async () => {
    expect(await verificarFirmaStripe(`${BODY} `, `t=${AHORA},v1=${hmac(AHORA, BODY)}`, SECRET, AHORA)).toBe(false);
  });
  it("refuses a signature whose timestamp was changed", async () => {
    expect(await verificarFirmaStripe(BODY, `t=${AHORA + 1},v1=${hmac(AHORA, BODY)}`, SECRET, AHORA)).toBe(false);
  });
  it("accepts up to 300 s of age and refuses a stale (301 s) or far-future timestamp", async () => {
    const viejo = AHORA - 300;
    expect(await verificarFirmaStripe(BODY, `t=${viejo},v1=${hmac(viejo, BODY)}`, SECRET, AHORA)).toBe(true);
    const caducado = AHORA - 301;
    expect(await verificarFirmaStripe(BODY, `t=${caducado},v1=${hmac(caducado, BODY)}`, SECRET, AHORA)).toBe(false);
    const futuro = AHORA + 301;
    expect(await verificarFirmaStripe(BODY, `t=${futuro},v1=${hmac(futuro, BODY)}`, SECRET, AHORA)).toBe(false);
  });
  it("refuses a missing, empty or malformed header and an empty secret", async () => {
    expect(await verificarFirmaStripe(BODY, null, SECRET, AHORA)).toBe(false);
    expect(await verificarFirmaStripe(BODY, "", SECRET, AHORA)).toBe(false);
    expect(await verificarFirmaStripe(BODY, `v1=${hmac(AHORA, BODY)}`, SECRET, AHORA)).toBe(false);
    expect(await verificarFirmaStripe(BODY, `t=${AHORA}`, SECRET, AHORA)).toBe(false);
    expect(await verificarFirmaStripe(BODY, `t=abc,v1=${hmac(AHORA, BODY)}`, SECRET, AHORA)).toBe(false);
    expect(await verificarFirmaStripe(BODY, `t=${AHORA},v1=${hmac(AHORA, BODY)}`, "", AHORA)).toBe(false);
  });
  it("accepts when any of several v1 matches (secret roll) and ignores v0", async () => {
    const header = `t=${AHORA},v1=${hmac(AHORA, BODY, "whsec_viejo")},v0=${hmac(AHORA, BODY)},v1=${hmac(AHORA, BODY)}`;
    expect(await verificarFirmaStripe(BODY, header, SECRET, AHORA)).toBe(true);
    // A v0 alone (the legacy test scheme) is not enough.
    expect(await verificarFirmaStripe(BODY, `t=${AHORA},v0=${hmac(AHORA, BODY)}`, SECRET, AHORA)).toBe(false);
  });
  it("refuses a v1 that is not 64 hex characters", async () => {
    expect(await verificarFirmaStripe(BODY, `t=${AHORA},v1=${hmac(AHORA, BODY).slice(0, 63)}`, SECRET, AHORA)).toBe(false);
    expect(await verificarFirmaStripe(BODY, `t=${AHORA},v1=zz${hmac(AHORA, BODY).slice(2)}`, SECRET, AHORA)).toBe(false);
  });
  it("leerEncabezadoFirma reads t and every v1", () => {
    expect(leerEncabezadoFirma("t=12, v1=ab ,v1=CD,v0=ef")).toEqual({ t: 12, v1: ["ab", "cd"] });
    expect(leerEncabezadoFirma("garbage")).toBeNull();
  });
});

describe("parametrosCheckout (the Stripe request body)", () => {
  const p = parametrosCheckout({ propuestaId: 42, folio: "CB-0042", centavos: 500_000, lang: "fr", pagina: "https://casa.example/fr/p/abc" });
  it("is a card-only MXN payment of one line for the anticipo", () => {
    expect(Object.fromEntries(p)).toEqual({
      mode: "payment",
      "payment_method_types[0]": "card",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "mxn",
      "line_items[0][price_data][unit_amount]": "500000",
      "line_items[0][price_data][product_data][name]": "Anticipo propuesta CB-0042",
      "metadata[propuesta_id]": "42",
      "metadata[folio]": "CB-0042",
      client_reference_id: "42",
      locale: "fr",
      success_url: "https://casa.example/fr/p/abc?pago=ok",
      cancel_url: "https://casa.example/fr/p/abc?pago=cancelado",
    });
  });
  it("maps each site language to Checkout's locale", () => {
    for (const lang of ["es", "en", "fr", "de"] as const) {
      expect(parametrosCheckout({ propuestaId: 1, folio: "CB-0001", centavos: 1, lang, pagina: "https://x" }).get("locale")).toBe(lang);
    }
  });
  it("refuses a zero, negative or fractional amount", () => {
    for (const centavos of [0, -1, 1.5, Number.NaN]) {
      expect(() => parametrosCheckout({ propuestaId: 1, folio: "CB-0001", centavos, lang: "es", pagina: "https://x" })).toThrow();
    }
  });
});

describe("stripeApiBase", () => {
  it("honours STRIPE_API_BASE only with SITE_ENV=development", () => {
    expect(stripeApiBase({ STRIPE_API_BASE: "http://localhost:8791/", SITE_ENV: "development" })).toBe("http://localhost:8791");
    expect(stripeApiBase({ STRIPE_API_BASE: "http://localhost:8791", SITE_ENV: "preview" })).toBe(STRIPE_API_DEFAULT);
    expect(stripeApiBase({ STRIPE_API_BASE: "http://localhost:8791", SITE_ENV: "production" })).toBe(STRIPE_API_DEFAULT);
    expect(stripeApiBase({ STRIPE_API_BASE: "http://localhost:8791" })).toBe(STRIPE_API_DEFAULT);
    expect(stripeApiBase({ STRIPE_API_BASE: "ftp://x", SITE_ENV: "development" })).toBe(STRIPE_API_DEFAULT);
    expect(stripeApiBase({ SITE_ENV: "development" })).toBe("https://api.stripe.com");
  });
});

describe("crearSesionCheckout", () => {
  const params = parametrosCheckout({ propuestaId: 7, folio: "CB-0007", centavos: 250_000, lang: "es", pagina: "https://casa.example/es/p/abc" });
  type Llamada = { url: string; init: RequestInit };
  const doble = (status: number, body: unknown) => {
    const llamadas: Llamada[] = [];
    const fn = (async (url: RequestInfo | URL, init?: RequestInit) => {
      llamadas.push({ url: String(url), init: init ?? {} });
      return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    return { fn, llamadas };
  };

  it("POSTs the form body with Bearer auth and the Idempotency-Key, and returns the session url", async () => {
    const { fn, llamadas } = doble(200, { id: "cs_test_a", url: "https://checkout.stripe.com/c/pay/cs_test_a" });
    expect(await crearSesionCheckout(fn, "https://api.stripe.com", "clave-de-prueba", params, "cb-pago-7")).toEqual({
      ok: true,
      id: "cs_test_a",
      url: "https://checkout.stripe.com/c/pay/cs_test_a",
    });
    expect(llamadas).toHaveLength(1);
    const { url, init } = llamadas[0]!;
    expect(url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(init.method).toBe("POST");
    const h = new Headers(init.headers);
    expect(h.get("authorization")).toBe("Bearer clave-de-prueba");
    expect(h.get("content-type")).toBe("application/x-www-form-urlencoded");
    expect(h.get("idempotency-key")).toBe("cb-pago-7");
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual(Object.fromEntries(params));
  });
  it("refuses a session url outside checkout.stripe.com", async () => {
    const { fn } = doble(200, { id: "cs_test_b", url: "https://otro.example/pay" });
    expect(await crearSesionCheckout(fn, "https://api.stripe.com", "k", params, "x")).toEqual({ ok: false, status: 200, detalle: "respuesta_sin_url" });
  });
  it("reports Stripe's error type and code, never its message", async () => {
    const { fn } = doble(400, { error: { type: "invalid_request_error", code: "parameter_invalid_integer", message: "echo 250000" } });
    expect(await crearSesionCheckout(fn, "https://api.stripe.com", "k", params, "x")).toEqual({ ok: false, status: 400, detalle: "invalid_request_error/parameter_invalid_integer" });
  });
  it("fails on a 2xx without an https url, on a non-JSON body and on a network error", async () => {
    expect((await crearSesionCheckout(doble(200, { id: "cs" }).fn, "b", "k", params, "x")).ok).toBe(false);
    expect((await crearSesionCheckout(doble(200, { id: "cs", url: "javascript:alert(1)" }).fn, "b", "k", params, "x")).ok).toBe(false);
    expect(await crearSesionCheckout(doble(502, "<html>").fn, "b", "k", params, "x")).toEqual({ ok: false, status: 502, detalle: "unknown" });
    const roto = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    expect(await crearSesionCheckout(roto, "b", "k", params, "x")).toEqual({ ok: false, status: 0, detalle: "TypeError" });
  });
});
