// @not-prod-safe — writes propuestas, bloqueos and pagos_stripe in this file's own freshly migrated test-only local D1; api.stripe.com is an in-memory double.
// Change pago-propuesta (Run 4 item 8, design D-9, D-10): POST /api/propuestas/[slug]/pago and
// POST /api/stripe/webhook against a REAL local D1. The checkout endpoint re-checks the button's
// predicate and computes the anticipo itself; the webhook verifies a real HMAC signature (per-run
// random test secret), confirms only a paid session whose amount and currency match the current
// anticipo, writes the pagos_stripe row in the same batch as the confirmation, and is idempotent.
import { randomBytes } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { handlePagoCheckout, handleStripeWebhook, type PagoEnv } from "@/lib/server/pago-stripe";
import { firmarStripe } from "@/lib/server/stripe";
import { getFreshMigratedD1, type TestD1 } from "./setup/d1";

const SITE = "http://localhost:8787";
const SECRET = `whsec_test_${randomBytes(24).toString("hex")}`;
const KEY = `clave_local_${randomBytes(8).toString("hex")}`;
const AHORA = new Date("2032-06-01T18:00:00.000Z");
const T0 = "2032-05-01T00:00:00.000Z";
const SLUG = "pagostripeprueba00000001";

let fresh: TestD1;
let id: number;
let logs: string[] = [];

beforeAll(async () => {
  fresh = await getFreshMigratedD1();
});
afterAll(async () => {
  await fresh?.dispose();
});
beforeEach(async () => {
  logs = [];
  for (const m of ["log", "warn", "error"] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(" ")));
  await fresh.db.batch([
    fresh.db.prepare("DELETE FROM pagos_stripe"),
    fresh.db.prepare("DELETE FROM bloqueos"),
    fresh.db.prepare("DELETE FROM liberaciones"),
    fresh.db.prepare("DELETE FROM propuestas"),
  ]);
  id = await insertar({});
});
afterEach(() => {
  vi.restoreAllMocks();
  // No log line may carry a secret, a signature or the Stripe key.
  for (const l of logs) {
    expect(l).not.toContain(SECRET);
    expect(l).not.toContain(KEY);
    expect(l).not.toMatch(/v1=[0-9a-f]{64}/);
  }
});

type Fila = Partial<{ slug: string; total: string | null; vigente_hasta: string | null; activa: number; confirmada: number; anticipo_pct: number; fechas: string | null }>;
async function insertar(f: Fila): Promise<number> {
  const row = await fresh.db
    .prepare(
      "INSERT INTO propuestas (slug, idioma, grupo, fechas, conceptos, total, vigente_hasta, creado_en, actualizado_en, activa, confirmada, anticipo_pct) " +
        "VALUES (?, 'es', 'Grupo pago', ?, '[]', ?, ?, ?, ?, ?, ?, ?) RETURNING id",
    )
    .bind(
      f.slug ?? SLUG,
      f.fechas === undefined ? JSON.stringify({ llegada: "2032-09-04", salida: "2032-09-07" }) : f.fechas,
      f.total === undefined ? JSON.stringify({ monto: 1_000_000, moneda: "MXN" }) : f.total,
      f.vigente_hasta === undefined ? "2032-06-30" : f.vigente_hasta,
      T0,
      T0,
      f.activa ?? 1,
      f.confirmada ?? 0,
      f.anticipo_pct ?? 30,
    )
    .first<{ id: number }>();
  return row!.id;
}
const reset = (sql: string, ...b: unknown[]) => fresh.db.prepare(sql).bind(...b).run();

const env = (over: Partial<PagoEnv> = {}): PagoEnv => ({ DB: fresh.db, STRIPE_SECRET_KEY: KEY, STRIPE_WEBHOOK_SECRET: SECRET, SITE_ENV: "development", ...over });

// ---- api.stripe.com double -------------------------------------------------------------------
type Llamada = { url: string; headers: Headers; body: URLSearchParams };
let llamadas: Llamada[] = [];
let respuestaStripe: () => Response = () => new Response(JSON.stringify({ id: "cs_test_doble", url: "https://checkout.stripe.com/c/pay/cs_test_doble" }), { status: 200 });
const stripeFetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
  llamadas.push({ url: String(url), headers: new Headers(init?.headers), body: new URLSearchParams(String(init?.body ?? "")) });
  return respuestaStripe();
}) as typeof fetch;
beforeEach(() => {
  llamadas = [];
  respuestaStripe = () => new Response(JSON.stringify({ id: "cs_test_doble", url: "https://checkout.stripe.com/c/pay/cs_test_doble" }), { status: 200 });
});

const pagar = (slug: string, body = "lang=en", init: { method?: string; origin?: string | null; e?: PagoEnv } = {}) => {
  const headers = new Headers({ "Content-Type": "application/x-www-form-urlencoded" });
  if (init.origin !== null) headers.set("Origin", init.origin ?? SITE);
  const method = init.method ?? "POST";
  const req = new Request(`${SITE}/api/propuestas/${slug}/pago`, { method, headers, ...(method === "GET" ? {} : { body }) });
  return handlePagoCheckout(req, slug, init.e ?? env(), { fetch: stripeFetch, now: () => AHORA });
};

describe("POST /api/propuestas/[slug]/pago", () => {
  it("creates a Checkout Session for the server-computed anticipo and answers 303 to its url", async () => {
    // A forged amount in the form is ignored: the anticipo comes from total × anticipo_pct.
    const r = await pagar(SLUG, "lang=en&amount=1&unit_amount=1");
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("https://checkout.stripe.com/c/pay/cs_test_doble");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(llamadas).toHaveLength(1);
    const [c] = llamadas;
    expect(c!.url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(c!.headers.get("authorization")).toBe(`Bearer ${KEY}`);
    expect(c!.headers.get("idempotency-key")).toMatch(new RegExp(`^cb-pago-${id}-300000-en-`));
    const folio = `CB-${String(id).padStart(4, "0")}`;
    expect(Object.fromEntries(c!.body)).toEqual({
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
      success_url: `${SITE}/en/p/${SLUG}?pago=ok`,
      cancel_url: `${SITE}/en/p/${SLUG}?pago=cancelado`,
    });
    // Creating a session writes nothing: only the webhook confirms.
    expect((await fresh.db.prepare("SELECT confirmada FROM propuestas WHERE id = ?").bind(id).first<{ confirmada: number }>())!.confirmada).toBe(0);
    expect((await fresh.db.prepare("SELECT COUNT(*) AS n FROM pagos_stripe").first<{ n: number }>())!.n).toBe(0);
  });

  it("falls back to the proposal's idioma when lang is missing or unknown", async () => {
    await pagar(SLUG, "lang=xx");
    expect(llamadas[0]!.body.get("locale")).toBe("es");
    expect(llamadas[0]!.body.get("success_url")).toBe(`${SITE}/es/p/${SLUG}?pago=ok`);
  });

  it("uses STRIPE_API_BASE only in development", async () => {
    await pagar(SLUG, "lang=es", { e: env({ STRIPE_API_BASE: "http://localhost:8791" }) });
    await pagar(SLUG, "lang=es", { e: env({ STRIPE_API_BASE: "http://localhost:8791", SITE_ENV: "preview" }) });
    expect(llamadas.map((l) => l.url)).toEqual(["http://localhost:8791/v1/checkout/sessions", "https://api.stripe.com/v1/checkout/sessions"]);
  });

  const noPagables: Array<[string, Fila | null, Partial<PagoEnv>]> = [
    ["expired (vigente_hasta yesterday in La Paz)", { vigente_hasta: "2032-05-31" }, {}],
    ["inactive", { activa: 0 }, {}],
    ["confirmada", { confirmada: 1 }, {}],
    ["USD", { total: JSON.stringify({ monto: 1_000_000, moneda: "USD" }) }, {}],
    ["without a total", { total: null }, {}],
    ["Stripe secret key missing", null, { STRIPE_SECRET_KEY: "" }],
    ["webhook secret missing", null, { STRIPE_WEBHOOK_SECRET: " " }],
  ];
  for (const [nombre, fila, over] of noPagables) {
    it(`${nombre}: 303 ?pago=error and no session is created`, async () => {
      if (fila) {
        await reset("DELETE FROM propuestas");
        await insertar(fila);
      }
      const r = await pagar(SLUG, "lang=fr", { e: env(over) });
      expect(r.status).toBe(303);
      expect(r.headers.get("location")).toBe(`${SITE}/fr/p/${SLUG}?pago=error`);
      expect(llamadas).toHaveLength(0);
    });
  }

  it("unknown or malformed slug → 404; cross-origin → 403; GET → 405; none reaches Stripe", async () => {
    expect((await pagar("noexisteestapropuesta000")).status).toBe(404);
    expect((await pagar("%E0%A4%A")).status).toBe(404);
    expect((await pagar(SLUG, "lang=es", { origin: "https://otro.example" })).status).toBe(403);
    expect((await pagar(SLUG, "lang=es", { origin: null })).status).toBe(403);
    expect((await pagar(SLUG, "", { method: "GET" })).status).toBe(405);
    expect(llamadas).toHaveLength(0);
  });

  it("a Stripe error or network failure → 303 ?pago=error, logged with type/code only", async () => {
    respuestaStripe = () => new Response(JSON.stringify({ error: { type: "invalid_request_error", code: "amount_too_small", message: "secret echo" } }), { status: 400 });
    let r = await pagar(SLUG, "lang=de");
    expect(r.headers.get("location")).toBe(`${SITE}/de/p/${SLUG}?pago=error`);
    expect(logs.join("\n")).toContain("status 400 invalid_request_error/amount_too_small");
    expect(logs.join("\n")).not.toContain("secret echo");
    respuestaStripe = () => {
      throw new TypeError("fetch failed");
    };
    r = await pagar(SLUG, "lang=de");
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe(`${SITE}/de/p/${SLUG}?pago=error`);
  });

  it("without a DB binding → 303 ?pago=error", async () => {
    const r = await pagar(SLUG, "lang=es", { e: env({ DB: undefined }) });
    expect(r.headers.get("location")).toBe(`${SITE}/es/p/${SLUG}?pago=error`);
  });
});

// ---- webhook -----------------------------------------------------------------------------------
const AHORA_S = Math.floor(AHORA.getTime() / 1000);
type Sesion = { id?: string; payment_status?: string; amount_total?: number; currency?: string; metadata?: Record<string, string> };
const evento = (over: { id?: string; type?: string } = {}, s: Sesion = {}) =>
  JSON.stringify({
    id: over.id ?? "evt_test_1",
    object: "event",
    type: over.type ?? "checkout.session.completed",
    data: {
      object: {
        id: "cs_test_1",
        object: "checkout.session",
        payment_status: "paid",
        amount_total: 300_000,
        currency: "mxn",
        metadata: { propuesta_id: String(id), folio: "CB-x" },
        customer_details: { email: "huesped@example.com" },
        ...s,
      },
    },
  });
const webhook = async (body: string, firma?: string | null, e: PagoEnv = env()) => {
  const headers = new Headers({ "Content-Type": "application/json" });
  const sig = firma === undefined ? await firmarStripe(body, SECRET, AHORA_S) : firma;
  if (sig !== null) headers.set("Stripe-Signature", sig);
  const r = await handleStripeWebhook(new Request(`${SITE}/api/stripe/webhook`, { method: "POST", headers, body }), e, { now: () => AHORA });
  return { status: r.status, body: (await r.json()) as unknown };
};
const estado = async () => ({
  confirmada: (await fresh.db.prepare("SELECT confirmada FROM propuestas WHERE id = ?").bind(id).first<{ confirmada: number }>())!.confirmada,
  bloqueos: (await fresh.db.prepare("SELECT origen, llegada, salida, propuesta_id FROM bloqueos").all()).results,
  pagos: (await fresh.db.prepare("SELECT event_id, session_id, propuesta_id, monto, moneda, resultado FROM pagos_stripe").all()).results,
});
const OK = { status: 200, body: { recibido: true } };

describe("POST /api/stripe/webhook", () => {
  it("a signed paid session for the current anticipo confirms the proposal and blocks its dates, with its payment row", async () => {
    expect(await webhook(evento())).toEqual(OK);
    expect(await estado()).toEqual({
      confirmada: 1,
      bloqueos: [{ origen: "propuesta", llegada: "2032-09-04", salida: "2032-09-07", propuesta_id: id }],
      pagos: [{ event_id: "evt_test_1", session_id: "cs_test_1", propuesta_id: id, monto: 300_000, moneda: "MXN", resultado: "confirmada" }],
    });
    expect(logs.join("\n")).not.toContain("huesped@example.com");
  });

  it("a repeated event (same id, or a new id for the same session) is a 200 no-op: one bloqueo, one payment row", async () => {
    expect(await webhook(evento())).toEqual(OK);
    const stamp = await fresh.db.prepare("SELECT actualizado_en FROM propuestas WHERE id = ?").bind(id).first<{ actualizado_en: string }>();
    expect(await webhook(evento())).toEqual(OK);
    expect(await webhook(evento({ id: "evt_test_2" }))).toEqual(OK);
    const e = await estado();
    expect(e.bloqueos).toHaveLength(1);
    expect(e.pagos).toHaveLength(1);
    expect(await fresh.db.prepare("SELECT actualizado_en FROM propuestas WHERE id = ?").bind(id).first()).toEqual(stamp);
  });

  it("concurrent deliveries of one event confirm once", async () => {
    const body = evento();
    const rs = await Promise.all([webhook(body), webhook(body), webhook(body)]);
    expect(rs).toEqual([OK, OK, OK]);
    const e = await estado();
    expect(e.confirmada).toBe(1);
    expect(e.bloqueos).toHaveLength(1);
    expect(e.pagos).toHaveLength(1);
  });

  it("an unpaid session writes nothing", async () => {
    expect(await webhook(evento({}, { payment_status: "unpaid" }))).toEqual(OK);
    expect(await estado()).toEqual({ confirmada: 0, bloqueos: [], pagos: [] });
  });

  it("an amount that is not the current anticipo is recorded, not confirmed", async () => {
    expect(await webhook(evento({}, { amount_total: 299_999 }))).toEqual(OK);
    const e = await estado();
    expect(e.confirmada).toBe(0);
    expect(e.bloqueos).toEqual([]);
    expect(e.pagos).toEqual([expect.objectContaining({ monto: 299_999, resultado: "monto_distinto" })]);
  });

  it("the anticipo changed after the session was created (owner edit) → monto_distinto", async () => {
    await reset("UPDATE propuestas SET anticipo_pct = 50 WHERE id = ?", id);
    expect(await webhook(evento())).toEqual(OK);
    expect((await estado()).pagos).toEqual([expect.objectContaining({ resultado: "monto_distinto" })]);
    expect((await estado()).confirmada).toBe(0);
  });

  it("a non-MXN payment, or a proposal no longer in MXN, is recorded, not confirmed", async () => {
    expect(await webhook(evento({}, { currency: "usd" }))).toEqual(OK);
    expect((await estado()).pagos).toEqual([expect.objectContaining({ moneda: "USD", resultado: "moneda_distinta" })]);
    await reset("UPDATE propuestas SET total = ? WHERE id = ?", JSON.stringify({ monto: 1_000_000, moneda: "USD" }), id);
    expect(await webhook(evento({ id: "evt_test_usd" }, { id: "cs_test_usd" }))).toEqual(OK);
    const e = await estado();
    expect(e.confirmada).toBe(0);
    expect(e.bloqueos).toEqual([]);
    expect(e.pagos.map((p) => (p as { resultado: string }).resultado)).toEqual(["moneda_distinta", "moneda_distinta"]);
  });

  it("dates taken since the proposal was sent → recorded 'ocupada', not confirmed (the panel's 409 rule)", async () => {
    await reset("INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2032-09-05', '2032-09-06', NULL, ?, ?)", T0, T0);
    expect(await webhook(evento())).toEqual(OK);
    const e = await estado();
    expect(e.confirmada).toBe(0);
    expect(e.bloqueos).toEqual([expect.objectContaining({ origen: "manual" })]);
    expect(e.pagos).toEqual([expect.objectContaining({ resultado: "ocupada" })]);
  });

  it("an already confirmed proposal stays confirmed with one bloqueo; the payment is recorded 'ya_confirmada'", async () => {
    await reset("DELETE FROM propuestas");
    id = await insertar({});
    expect(await webhook(evento({ id: "evt_a" }, { id: "cs_a" }))).toEqual(OK);
    expect(await webhook(evento({ id: "evt_b" }, { id: "cs_b" }))).toEqual(OK);
    const e = await estado();
    expect(e.confirmada).toBe(1);
    expect(e.bloqueos).toHaveLength(1);
    expect(e.pagos.map((p) => (p as { resultado: string }).resultado)).toEqual(["confirmada", "ya_confirmada"]);
  });

  it("an expired proposal paid before it expired is still confirmed (the payment is authoritative)", async () => {
    await reset("UPDATE propuestas SET vigente_hasta = '2032-05-01' WHERE id = ?", id);
    expect(await webhook(evento())).toEqual(OK);
    expect((await estado()).confirmada).toBe(1);
  });

  it("an unknown proposal id is recorded 'sin_propuesta'; a session without metadata is ignored", async () => {
    expect(await webhook(evento({}, { metadata: { propuesta_id: "999999" } }))).toEqual(OK);
    expect((await estado()).pagos).toEqual([expect.objectContaining({ propuesta_id: 999999, resultado: "sin_propuesta" })]);
    expect(await webhook(evento({ id: "evt_sin_meta" }, { id: "cs_sin_meta", metadata: {} }))).toEqual(OK);
    expect((await estado()).pagos).toHaveLength(1);
  });

  it("other event types are acknowledged and ignored", async () => {
    expect(await webhook(evento({ type: "payment_intent.succeeded" }))).toEqual(OK);
    expect(await webhook(evento({ type: "checkout.session.expired" }))).toEqual(OK);
    expect(await estado()).toEqual({ confirmada: 0, bloqueos: [], pagos: [] });
  });

  it("invalid, stale or missing signatures → 400 and nothing written", async () => {
    const body = evento();
    expect(await webhook(body, await firmarStripe(body, "whsec_otro", AHORA_S))).toEqual({ status: 400, body: { error: "signature" } });
    expect(await webhook(body, await firmarStripe(body, SECRET, AHORA_S - 301))).toEqual({ status: 400, body: { error: "signature" } });
    expect(await webhook(body, null)).toEqual({ status: 400, body: { error: "signature" } });
    expect(await webhook(body.replace("300000", "300001"), await firmarStripe(body, SECRET, AHORA_S))).toEqual({ status: 400, body: { error: "signature" } });
    expect(await estado()).toEqual({ confirmada: 0, bloqueos: [], pagos: [] });
  });

  it("a signed body that is not JSON → 400; no secret or no DB → 503; GET → 405; oversized → 413", async () => {
    expect(await webhook("not json")).toEqual({ status: 400, body: { error: "invalid_json" } });
    expect((await webhook(evento(), undefined, env({ STRIPE_WEBHOOK_SECRET: "" }))).status).toBe(503);
    expect((await webhook(evento(), undefined, env({ DB: undefined }))).status).toBe(503);
    const get = await handleStripeWebhook(new Request(`${SITE}/api/stripe/webhook`), env(), { now: () => AHORA });
    expect(get.status).toBe(405);
    const grande = "x".repeat(256 * 1024 + 1);
    expect((await webhook(grande)).status).toBe(413);
  });

  it("the panel's confirm still answers through the shared confirmation (no regression of its 409)", async () => {
    // Covered in depth by panel-confirmada.test.ts; here the shared function's refusal leaves no payment row behind.
    await reset("INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2032-09-04', '2032-09-05', NULL, ?, ?)", T0, T0);
    await webhook(evento());
    expect((await estado()).pagos).toEqual([expect.objectContaining({ resultado: "ocupada" })]);
    expect((await fresh.db.prepare("SELECT COUNT(*) AS n FROM bloqueos WHERE origen = 'propuesta'").first<{ n: number }>())!.n).toBe(0);
  });
});
