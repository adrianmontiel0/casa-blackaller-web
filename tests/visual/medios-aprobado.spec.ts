// @prod-safe — read-only: GET navigations, scrolling, screenshots.
// Change medios-la-casa (design D-7, D-8; decisions D-65): the experience pages that left the static
// parity matrix because of the owner's media — Agua (the band's video poster; the video itself never
// starts under reduced motion) and Tierra ("La salida a las pinturas", the Pinturas package photo) —
// pinned as captured from this app with `npx playwright test --project=visual-medios --update-snapshots`
// into tests/visual/aprobadas/, then compared on every run (maxDiffPixelRatio 0.02). Same preparation as
// the parity matrix (pages.ts: clock, fonts, settle) plus the masking of the form fields the parity
// spec documents. The strip's off-screen photos are switched to eager first so settle() can decode them.
import { expect, test } from "@playwright/test";
import { CLOCK, SHOT, VIEWPORTS, settle } from "./pages.ts";

const OPCIONES = { maxDiffPixelRatio: 0.02, timeout: 30_000 } as const;

for (const vp of VIEWPORTS) {
  for (const [id, ruta] of [
    ["agua", "/es/experiencias/agua"],
    ["tierra", "/es/experiencias/tierra"],
  ] as const) {
    test(`${id} with the owner media, full page, ${vp.width}x${vp.height}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize(vp);
      await page.clock.install({ time: CLOCK });
      expect((await page.goto(ruta, { waitUntil: "load" }))?.status()).toBe(200);
      await page.addStyleTag({
        content:
          'form.fgrid a[href$="/aviso-de-privacidad"]{display:none!important}' +
          "form.fgrid input[data-campo-fecha],form.fgrid textarea{color:transparent!important;caret-color:transparent!important}" +
          "form.fgrid input::placeholder,form.fgrid textarea::placeholder{color:transparent!important}" +
          "form.fgrid textarea{height:96px!important}",
      });
      await page.evaluate(() => document.querySelectorAll<HTMLImageElement>(".gf-tira img").forEach((i) => (i.loading = "eager")));
      await settle(page);
      await expect(page.locator("[data-video-bucle] video")).toHaveCount(0);
      await expect(page).toHaveScreenshot(`medios-${id}-${vp.width}x${vp.height}.png`, { ...SHOT, ...OPCIONES, mask: [page.locator("[data-today]")] });
    });
  }
}
