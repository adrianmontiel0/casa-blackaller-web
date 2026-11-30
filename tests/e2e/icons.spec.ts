// @prod-safe
// R04-1 (task 3.2): Next metadata-file icons and the web manifest. Read-only GETs.
import { expect, test } from "@playwright/test";

test("favicon.ico, apple-icon.png and manifest.webmanifest respond 200 (R04-1)", async ({ request }) => {
  // Icons and the manifest are files fetched by browsers and OSes, not UI: checked as asset resolution.
  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect([...(await favicon.body()).subarray(0, 4)]).toEqual([0, 0, 1, 0]);

  const apple = await request.get("/apple-icon.png");
  expect(apple.status()).toBe(200);
  const png = await apple.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);

  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  const json = await manifest.json();
  expect(json.theme_color).toBe("#E7D2C3");
  const sizes = (json.icons as Array<{ src: string; sizes: string }>).map((i) => i.sizes).sort();
  expect(sizes).toEqual(["192x192", "512x512"]);
  for (const icon of json.icons as Array<{ src: string }>) expect((await request.get(icon.src)).status()).toBe(200);
});

test("pages link the icons and the manifest and keep their theme-color", async ({ page }) => {
  for (const path of ["/es/", "/en/experiencias/agua", "/fr/reservar", "/de/gracias"]) {
    await page.goto(path);
    await expect(page.locator('head link[rel="icon"][href^="/icon.png"]'), path).toHaveCount(1);
    await expect(page.locator('head link[rel="apple-touch-icon"][href^="/apple-icon.png"]'), path).toHaveCount(1);
    await expect(page.locator('head link[rel="manifest"]'), path).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('head meta[name="theme-color"]'), path).toHaveAttribute("content", "#E7D2C3");
  }
});
