// @prod-safe — read-only: one GET navigation and scrolling.
// Change header-fijo-contraste-nombres, task 1.5 (capability header-fijo "Fixed bar in WebKit",
// design D-1 and its containment probe): `.cb` has `container-type: inline-size` and
// `overflow: hidden`; in Safari's engine it must not become the containing block of the fixed bar,
// so after scrolling /es/reservar the bar is at the viewport top (a future engine that adds layout
// containment to size containers would fail here, see design "Risks").
import { expect, test } from "@playwright/test";

test.beforeAll(({ browserName }) => {
  // WebKit evidence only: it must never pass in another engine by mistake.
  expect(browserName).toBe("webkit");
});

test("the solid bar stays at top 0 after scrolling /es/reservar to y 900", async ({ page }) => {
  expect((await page.goto("/es/reservar"))?.status()).toBe(200);
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);
  await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "solido");
  const barra = page.locator(".hdr-bar");
  expect(await barra.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
  expect(await barra.evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
  await expect(page.locator("header.hdr")).toBeInViewport();
});
