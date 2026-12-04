// @prod-safe — read-only: opens four panel pages with the dev bypass at tablet and phone viewports; no write.
// Task adm-5.7 (panel-ampliado-operacion "No horizontal overflow on tablet and phone"; design D-13, D-15);
// /panel/ajustes and the sixth link added by Run 4 item 8 (design D-2).
import { expect, test } from "@playwright/test";

const PAGINAS = ["/panel/calendario", "/panel/resenas", "/panel/airbnb", "/panel/ajustes"] as const;
const VISTAS = [
  { width: 834, height: 1194 },
  { width: 390, height: 844 },
] as const;

for (const vista of VISTAS) {
  test.describe(`${vista.width}×${vista.height}`, () => {
    test.use({ viewport: vista });
    for (const ruta of PAGINAS) {
      test(`${ruta}: no horizontal overflow and the six nav links visible`, async ({ page }) => {
        const res = await page.goto(ruta);
        expect(res?.status()).toBe(200);
        const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
        expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
        const links = page.locator("nav[aria-label='Panel'] a");
        await expect(links).toHaveCount(6);
        for (let i = 0; i < 6; i++) {
          await expect(links.nth(i)).toBeVisible();
          const box = (await links.nth(i).boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(vista.width);
        }
      });
    }
  });
}
