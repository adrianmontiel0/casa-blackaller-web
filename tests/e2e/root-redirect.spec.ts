// @prod-safe
// R02-1 (task 2.1): `/` negotiates the language from Accept-Language on the Worker (edge middleware,
// matcher ['/']) and redirects with 307 to /<lang>/. Read-only GETs.
import { expect, test } from "@playwright/test";

test("GET / with Accept-Language de-DE → 307 Location /de/", async ({ request }) => {
  // Redirect status and Location cannot be observed through a click; a raw GET without following is the check.
  const res = await request.get("/", { maxRedirects: 0, headers: { "Accept-Language": "de-DE" } });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toBe("/de/");
});

test("GET / without Accept-Language → 307 Location /es/", async ({ request }) => {
  const res = await request.get("/", { maxRedirects: 0, headers: { "Accept-Language": "" } });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toBe("/es/");
});

test.describe("a French browser opening the bare domain", () => {
  test.use({ locale: "fr-FR", extraHTTPHeaders: { "Accept-Language": "fr-FR,fr;q=0.9" } });

  test("lands on the French home with <html lang=fr>", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/fr\/$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});
