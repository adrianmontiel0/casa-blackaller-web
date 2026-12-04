// @not-prod-safe — seeds one proposal in the LOCAL :8787 D1 and pays it on Stripe's real TEST-mode Checkout with the test card 4242…; skipped unless .dev.vars holds a Stripe TEST secret key.
// Change pago-propuesta (design D-10, run decision D-24): the real Stripe round trip, kept for when the
// owner loads the test keys. Requirements (README "Pago con tarjeta (Stripe)"):
//   - .dev.vars: STRIPE_SECRET_KEY=sk_test_… and STRIPE_WEBHOOK_SECRET=whsec_… (then restart :8787);
//   - for the confirmation step, `stripe listen --forward-to localhost:8787/api/stripe/webhook` running
//     with ITS whsec_ in .dev.vars, and STRIPE_E2E_ESPERAR_WEBHOOK=1 in the environment.
// The key is only checked for its sk_test_ prefix; it is never printed. A live key (sk_live_) never
// runs this spec. Runs in the pago-stripe project, against :8787 (the Worker that reads .dev.vars).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { LOCAL, ROOT, inDays, queryLocal } from "../integration/support";

/** True only when .dev.vars sets STRIPE_SECRET_KEY to a TEST key. The value is not kept. */
function claveDePrueba(): boolean {
  const file = path.join(ROOT, ".dev.vars");
  if (!existsSync(file)) return false;
  const linea = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .find((l) => /^\s*STRIPE_SECRET_KEY\s*=/.test(l));
  return Boolean(linea && /^\s*STRIPE_SECRET_KEY\s*=\s*["']?sk_test_/.test(linea));
}

const ACTIVA = claveDePrueba();
test.skip(!ACTIVA, "Stripe test keys not loaded in .dev.vars (STRIPE_SECRET_KEY=sk_test_…): the real Checkout round trip waits for them");
test.use({ baseURL: LOCAL });
test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

const SLUG = "e2epagostriperealprueba1";
const T = "2026-12-04T12:00:00.000Z";
const limpiar = () =>
  queryLocal(
    `DELETE FROM pagos_stripe WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug = '${SLUG}'); ` +
      `DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE slug = '${SLUG}'); ` +
      `DELETE FROM propuestas WHERE slug = '${SLUG}';`,
  );

test.beforeAll(() => {
  limpiar();
  queryLocal(
    "INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, vigente_hasta, creado_en, actualizado_en, activa, confirmada, anticipo_pct) VALUES " +
      `('${SLUG}', 'es', 'E2E Stripe modo prueba', '{"llegada":"2035-01-10","salida":"2035-01-12"}', 2, 2, '[]', ` +
      `'[{"concepto":"Hospedaje","monto":200000,"moneda":"MXN"}]', '{"monto":200000,"moneda":"MXN"}', '${inDays(30)}', '${T}', '${T}', 1, 0, 50);`,
  );
});
test.afterAll(limpiar);

test("test card 4242 on Stripe's hosted Checkout returns to ?pago=ok, which does not confirm by itself", async ({ page }) => {
  await page.goto(`/es/p/${SLUG}`);
  await page.getByRole("button", { name: "Pagar anticipo con tarjeta" }).click();
  await page.waitForURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 60_000 });
  // Stripe's hosted Checkout fields (documented test card; any future expiry, any CVC).
  const email = page.locator("#email");
  if (await email.isVisible().catch(() => false)) await email.fill("pruebas@example.com");
  await page.locator("#cardNumber").fill("4242 4242 4242 4242");
  await page.locator("#cardExpiry").fill("12 / 34");
  await page.locator("#cardCvc").fill("123");
  await page.locator("#billingName").fill("Prueba Casa Blackaller");
  const pais = page.locator("#billingCountry");
  if (await pais.isVisible().catch(() => false)) await pais.selectOption("MX");
  await page.locator("button[type=submit]").first().click();
  await page.waitForURL(new RegExp(`/es/p/${SLUG}\\?pago=ok$`), { timeout: 90_000 });
  await expect(page.locator('[data-pago-aviso="ok"]')).toBeVisible();

  if (process.env["STRIPE_E2E_ESPERAR_WEBHOOK"] === "1") {
    // Confirmation arrives only through the forwarded, signed webhook.
    await expect
      .poll(() => queryLocal(`SELECT confirmada FROM propuestas WHERE slug = '${SLUG}'`)[0]?.["confirmada"], { timeout: 90_000 })
      .toBe(1);
    expect(queryLocal(`SELECT resultado FROM pagos_stripe WHERE propuesta_id = (SELECT id FROM propuestas WHERE slug = '${SLUG}')`)).toEqual([{ resultado: "confirmada" }]);
    expect(queryLocal(`SELECT COUNT(*) AS n FROM bloqueos WHERE propuesta_id = (SELECT id FROM propuestas WHERE slug = '${SLUG}')`)).toEqual([{ n: 1 }]);
  }
});
