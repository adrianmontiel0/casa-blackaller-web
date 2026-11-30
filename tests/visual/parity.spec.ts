// @prod-safe
// R01-1 visual parity: each page of the Next app vs the static-site baseline captured from 6ae98cd
// (tests/visual/baseline/<page>-<w>x<h>.png), maxDiffPixelRatio 0.02, fonts ready, animations
// disabled, clock pinned, [data-today] masked. Read-only GETs.
import { expect, test } from "@playwright/test";
import { CLOCK, PAGES, SHOT, VIEWPORTS, settle, shotName, type PageId } from "./pages.ts";

for (const vp of VIEWPORTS) {
  test.describe(`${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp, deviceScaleFactor: 1, reducedMotion: "reduce" });
    for (const id of Object.keys(PAGES) as PageId[]) {
      test(`${id} matches the static site`, async ({ page }) => {
        await page.clock.install({ time: CLOCK });
        const response = await page.goto(PAGES[id][1], { waitUntil: "load" });
        expect(response?.status()).toBe(200);
        // RD-46 / R03: the consent link beside each form's submit ("Al enviar aceptas el aviso de
        // privacidad") is a mandated addition absent from the 6ae98cd baselines. It alone is hidden
        // here; its presence, placement, href and style are asserted positively in privacy.spec.ts.
        // Threshold and baselines are unchanged.
        await page.addStyleTag({ content: 'form.fgrid a[href$="/aviso-de-privacidad"]{display:none!important}' });
        await settle(page);
        await expect(page).toHaveScreenshot(shotName(id, vp), {
          ...SHOT,
          maxDiffPixelRatio: 0.02,
          mask: [page.locator("[data-today]")],
          timeout: 30_000,
        });
      });
    }
  });
}
