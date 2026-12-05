// @prod-safe — read-only: GET navigations and scrolling in Safari's engine.
// Change navegacion-home (design D-1): WebKit painted a dead play glyph over the home hero for the
// <video> whose hero.mp4 never existed. In WebKit the home now has no video element and requests nothing
// under /assets/video/; on Agua the looping video plays without native controls and is shown only once
// playing (its poster stays underneath until then).
import { expect, test } from "@playwright/test";

test("home: no video element, no /assets/video/ request", async ({ page }) => {
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(r.url()));
  expect((await page.goto("/es/"))?.status()).toBe(200);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("video")).toHaveCount(0);
  expect(pedidos.filter((u) => u.includes("/assets/video/"))).toEqual([]);
});

test("agua: the looping video has no controls and is painted only while playing", async ({ page }) => {
  expect((await page.goto("/es/experiencias/agua"))?.status()).toBe(200);
  const caja = page.locator("[data-video-bucle]");
  await caja.scrollIntoViewIfNeeded();
  const video = caja.locator("video");
  await expect(video).toHaveCount(1);
  expect(await video.evaluate((v: HTMLVideoElement) => v.controls)).toBe(false);
  await expect(caja).toHaveAttribute("data-video-bucle", "video");
  await expect(video).toHaveAttribute("data-reproduciendo", "si");
  expect(await video.evaluate((v: HTMLVideoElement) => getComputedStyle(v).opacity)).toBe("1");
});
