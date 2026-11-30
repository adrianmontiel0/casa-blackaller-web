// @not-prod-safe — submits an inquiry that the Worker stores in the LOCAL D1 of `npm run preview`.
// R05 / task 6.1: the invisible Turnstile widget (Cloudflare's test site key on localhost) gives the
// form a token that reaches the real POST /api/solicitud. The script loads only once the user
// interacts with a form (R01-9 budget), never at page load.
import { expect, test } from "@playwright/test";

// Real Cloudflare Turnstile (external network): the token can take a few seconds under parallel load.
test.setTimeout(60_000);

test("the reservar form sends a non-empty turnstileToken and shows no widget box", async ({ page }) => {
  const turnstileRequests: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("https://challenges.cloudflare.com/")) turnstileRequests.push(r.url());
  });
  await page.goto("/es/reservar");
  await page.waitForLoadState("networkidle");
  expect(turnstileRequests).toEqual([]);

  // The script is requested on the first interaction; wait for it instead of asserting synchronously.
  const script = page.waitForRequest((r) => r.url().startsWith("https://challenges.cloudflare.com/"), { timeout: 15_000 });
  await page.getByLabel("nombre").fill("Ana Prueba");
  await script;
  await page.getByLabel("correo").fill(`e2e-turnstile-${Date.now()}@example.com`);
  await page.getByLabel("llegada").fill("2027-03-10");
  await page.getByLabel("salida").fill("2027-03-14");

  const box = await page.locator("[data-turnstile]").boundingBox();
  expect(box?.width ?? 0).toBe(0);
  expect(box?.height ?? 0).toBe(0);

  const [request] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith("/api/solicitud") && r.method() === "POST", { timeout: 30_000 }),
    page.getByRole("button", { name: "Enviar solicitud" }).click(),
  ]);
  const body = request.postDataJSON() as Record<string, unknown>;
  expect(typeof body["turnstileToken"]).toBe("string");
  expect(String(body["turnstileToken"]).length).toBeGreaterThan(0);
  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/, { timeout: 15_000 });
});
