// @not-prod-safe — the R05-5 flow stores one inquiry in the LOCAL D1 of `npm run preview`.
// deploy-security-docs "Security and cache headers" (task 9.2, R08-2): the security headers on HTML
// and API responses, the site still working under the CSP (Turnstile, the reservar → gracias flow,
// the panel) with zero violations, and the long cache of static assets.
import { expect, test, type Page } from "@playwright/test";

const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; " +
  "connect-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; " +
  "media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com; frame-ancestors 'none'";
const SECURITY = {
  "content-security-policy": CSP,
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-content-type-options": "nosniff",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};
const maxAge = (cacheControl: string | undefined) => Number(/max-age=(\d+)/.exec(cacheControl ?? "")?.[1] ?? 0);

/** Collect CSP violations (DOM event, registered before any page script) and CSP console errors. */
async function watchCsp(page: Page): Promise<() => Promise<string[]>> {
  const consoleHits: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Refused to (load|execute|apply|frame|connect)/i.test(m.text())) consoleHits.push(m.text());
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => w.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return async () => {
    const dom = await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []).catch(() => []);
    return [...consoleHits, ...dom];
  };
}

test("security headers on /es/, /es/reservar and an API response", async ({ request }) => {
  for (const [path, init] of [
    ["/es/", {}],
    ["/es/reservar", {}],
    ["/api/solicitud", {}],
  ] as const) {
    const res = await request.get(path, { ...init, maxRedirects: 0 });
    const h = res.headers();
    for (const [name, value] of Object.entries(SECURITY)) expect(h[name], `${path} ${name}`).toBe(value);
  }
});

test("the root redirect (GET / → 307) carries the security headers too", async ({ request }) => {
  const res = await request.get("/", { headers: { "Accept-Language": "en" }, maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toMatch(/\/en\/$/);
  for (const [name, value] of Object.entries(SECURITY)) expect(res.headers()[name], name).toBe(value);
});

test("the R05-5 reservar → gracias flow runs with zero CSP violations", async ({ page }) => {
  const violations = await watchCsp(page);
  const correo = `csp-${Date.now()}@example.com`;
  await page.goto("/es/reservar");
  await page.locator("#r-nom").fill("Ana Prueba");
  await page.locator("#r-cor").fill(correo);
  await page.locator("#r-lle").fill("2027-03-10");
  await page.locator("#r-sal").fill("2027-03-14");
  await page.getByRole("button", { name: "Un huésped más" }).click();
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/, { timeout: 30_000 });
  await expect(page.locator("article[aria-label='Postal de confirmación']")).toContainText("Ana Prueba");
  expect(await violations()).toEqual([]);
});

test("the panel renders under the CSP with zero violations", async ({ page }) => {
  const violations = await watchCsp(page);
  const res = await page.goto("/panel");
  expect(res?.status()).toBe(200);
  expect(await violations()).toEqual([]);
});

// Task adm-7.2 (R12-D3): the three admin sections carry the same headers, with the CSP string
// unchanged, and render under it with zero violations (their outbound calls are server-side).
const ADMIN_PAGES = ["/panel/calendario", "/panel/resenas", "/panel/airbnb"];

test("security headers on the calendar, reviews and Airbnb panel pages", async ({ request }) => {
  for (const path of ADMIN_PAGES) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(200);
    for (const [name, value] of Object.entries(SECURITY)) expect(res.headers()[name], `${path} ${name}`).toBe(value);
  }
});

test("the calendar, reviews and Airbnb panel pages render under the CSP with zero violations", async ({ page }) => {
  const violations = await watchCsp(page);
  for (const path of ADMIN_PAGES) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.getByRole("navigation", { name: "Panel" })).toBeVisible();
    // The DOM collector is re-initialised by each navigation: read it per page.
    expect(await violations(), path).toEqual([]);
  }
});

test("static assets are cached long", async ({ request }) => {
  const img = await request.get("/assets/img/isotipo.png");
  expect(img.status()).toBe(200);
  expect(maxAge(img.headers()["cache-control"])).toBeGreaterThanOrEqual(604800);

  const html = await (await request.get("/es/")).text();
  const chunk = /\/_next\/static\/[^"']+\.js/.exec(html)?.[0];
  expect(chunk, "a /_next/static chunk in /es/").toBeTruthy();
  const js = await request.get(chunk!);
  expect(js.status()).toBe(200);
  expect(js.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
});
