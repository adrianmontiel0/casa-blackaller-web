import { expect, test, type Page } from "@playwright/test";

test.use({ deviceScaleFactor: 1, reducedMotion: "reduce" });

test("CB-01: a scroll past the entire hero reveals the dark dot immediately", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/es/");
  await page.evaluate(() => scrollTo(0, 180));
  const dock = page.locator(".hdr-dock");
  await expect(dock).toHaveAttribute("data-estado", "sobre-foto");
  const frames = await dock.evaluate(async (bar) => {
    const dark = bar.querySelector<HTMLImageElement>('[data-iso="oscuro"]')!;
    await dark.decode();
    const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    scrollTo({ top: document.querySelector(".hero")!.clientHeight + 400, behavior: "instant" });
    while (bar.getAttribute("data-estado") !== "solido") await nextFrame();
    const first = getComputedStyle(dark).opacity;
    await nextFrame();
    return [first, getComputedStyle(dark).opacity];
  });
  expect(frames).toEqual(["1", "1"]);
  await page.evaluate(() => scrollTo({ top: 180, behavior: "instant" }));
  await expect(dock).toHaveAttribute("data-estado", "sobre-foto");
  // Sample after the full 700 ms bar fade, even if a stale frame showed white.
  await page.waitForTimeout(800);
  await checkDot(page, true, true);
});

// Sample the rendered dot and the transparent space directly above it.
// Centres in the original PNGs: (529,324)/600×581 and (305,186)/1400×335.
async function checkDot(page: Page, iso: boolean, white: boolean) {
  const header = page.locator("header.hdr");
  await expect(header.getByRole("img")).toHaveCount(1);
  const logo = header.locator("img").first();
  const box = await logo.boundingBox();
  if (!box) throw new Error("Missing brand image");
  const png = (await page.screenshot()).toString("base64");
  const { dot, ground } = await page.evaluate(async ({ png, box, iso }) => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const x = Math.round(box.x + box.width * (iso ? 529 / 600 : 305 / 1400));
    function luminance(fraction: number) {
      const y = Math.round(box.y + box.height * fraction);
      const rgb = ctx.getImageData(x, y, 1, 1).data;
      const linear = (v: number) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      return 0.2126 * linear(rgb[0]! / 255) + 0.7152 * linear(rgb[1]! / 255) + 0.0722 * linear(rgb[2]! / 255);
    }
    return { dot: luminance(iso ? 324 / 581 : 186 / 335), ground: luminance(0.25) };
  }, { png, box, iso });
  const ratio = (dot + 0.05) / (ground + 0.05);
  expect(white ? ratio : 1 / ratio).toBeGreaterThanOrEqual(3);
}

for (const [width, height, lang] of [
  [375, 812, "es"], [390, 844, "en"], [430, 932, "fr"], [768, 1024, "de"],
  [1024, 768, "es"], [1440, 900, "en"], [1920, 1080, "es"],
] as const) {
  test(`CB-01: brand dot on home and experiences, ${lang} ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/${lang}/`);
    const dock = page.locator(".hdr-dock");
    await checkDot(page, true, true);
    const menu = page.locator("[data-menu-open]");
    if (await menu.isVisible()) {
      await menu.click();
      await expect(page.locator("[data-menu] img")).toBeVisible();
      await expect(page.locator("[data-menu]").getByRole("img")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
    }
    await page.evaluate(() => scrollTo(0, 180));
    await expect(dock).toHaveAttribute("data-estado", "sobre-foto");
    await checkDot(page, true, true);
    await page.evaluate(() => scrollTo(0, document.querySelector(".hero")!.clientHeight));
    await expect(dock).toHaveAttribute("data-estado", "solido");
    await checkDot(page, true, false);
    for (const world of ["agua", "tierra"]) {
      const path = `/${lang}/experiencias/${world}`;
      await page.locator(`a[href="${path}"]`).click();
      await expect(page).toHaveURL(path);
      await expect(dock).toHaveAttribute("data-estado", "arriba");
      await checkDot(page, false, false);
      await page.evaluate(() => scrollTo(0, 600));
      await expect(dock).toHaveAttribute("data-estado", "solido");
      await checkDot(page, false, false);
      await dock.locator(`a[href="/${lang}"]`).click();
      await expect(dock).toHaveAttribute("data-variante", "hero");
    }
  });
}
