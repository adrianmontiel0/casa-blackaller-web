// @prod-safe — read-only: GET navigations and scrolling.
// Change header-fijo-contraste-nombres, task 1.5 (capability header-fijo "Fixed bar in WebKit",
// design D-1 and its containment probe): `.cb` has `container-type: inline-size` and
// `overflow: hidden`; in Safari's engine it must not become the containing block of the fixed bar,
// so after scrolling /es/reservar the bar is at the viewport top (a future engine that adds layout
// containment to size containers would fail here, see design "Risks"). Owner amendment cb6trans
// (design D-5 / D-17): in Safari's engine too the switch fades in 0.45 s, and the hero veil stays .68
// after scrolling with no band.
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

test("the switch fades in 0.45 s and the hero veil stays .68 after scrolling /es/ (owner amendment cb6trans)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 900 });
  expect((await page.goto("/es/"))?.status()).toBe(200);
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
  const velo = () => page.locator(".hero .veil").evaluate((el) => getComputedStyle(el).backgroundColor);
  const banda = () => page.locator(".hdr-dock").evaluate((el) => getComputedStyle(el, "::before").content);
  expect(await velo()).toBe("rgba(42, 30, 28, 0.68)");
  expect(await banda()).toBe("none");
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(600);
  await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "solido");
  const barra = page.locator(".hdr-bar");
  expect(await barra.evaluate((e) => getComputedStyle(e).transitionDuration)).toBe("0.45s, 0.45s, 0.45s");
  expect(await page.locator("header.hdr").evaluate((e) => getComputedStyle(e).transitionDuration)).toBe("0.45s");
  for (const iso of ['img[data-iso="blanco"]', 'img[data-iso="oscuro"]']) {
    expect(await page.locator(iso).evaluate((e) => getComputedStyle(e).transitionDuration), iso).toBe("0.45s");
  }
  await expect.poll(() => barra.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(246, 241, 235)");
  expect(await velo()).toBe("rgba(42, 30, 28, 0.68)");
  expect(await banda()).toBe("none");
});
