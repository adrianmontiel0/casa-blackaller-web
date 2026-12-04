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
        // Change propuesta-documento-anticipo (requirements-ajustes item 7, design D-9): the owner
        // asked for the proposal page to become a PDF-like document without the hero photo, so it can
        // no longer match propuesta-privada.html. It leaves this static-site comparison; pages.ts and
        // its baseline files stay untouched. The document is asserted positively in
        // tests/e2e/propuesta-documento.spec.ts and, once approved, against its own baseline.
        test.skip(id === "propuesta", "item 7: the proposal page is now a document (propuesta-documento-anticipo D-9)");
        // Change header-fijo-contraste-nombres (task 3.3, design D-13 / D-17, owner approval
        // .architect-team/approvals/cb5hdr-header.json, item 11 amended in run cb6trans): the home page's
        // hero (item 11: the .68 veil at every width; the menu icon) and its sections (item 12, alternative 2: the
        // rooms inside "La casa", tabs renumbered) were changed by the owner. Each of these three shots
        // was checked against its diff to differ only there; they leave the static comparison and are
        // pinned as approved in tests/visual/header-aprobado.spec.ts (project visual-header). Every
        // other shot, light pages included, is still compared with the static site.
        test.skip(id === "inicio", "owner-approved header / section names (header-fijo-contraste-nombres D-13, cb5hdr-header.json)");
        // Change medios-la-casa (D-65): the Agua band now shows the divers' video poster (owner media,
        // proposal "Agua · banda") and Tierra gains "La salida a las pinturas" and the Pinturas package
        // photo. Both pages leave the static comparison and are pinned in tests/visual/medios-aprobado.spec.ts
        // (project visual-medios). reservar and gracias are still compared with the static site.
        test.skip(id === "agua" || id === "tierra", "owner media on agua / tierra (medios-la-casa D-65)");
        await page.clock.install({ time: CLOCK });
        const response = await page.goto(PAGES[id][1], { waitUntil: "load" });
        expect(response?.status()).toBe(200);
        // RD-46 / R03: the consent link beside each form's submit ("Al enviar aceptas el aviso de
        // privacidad") is a mandated addition absent from the 6ae98cd baselines. It alone is hidden
        // here; its presence, placement, href and style are asserted positively in privacy.spec.ts.
        // Threshold and baselines are unchanged.
        await page.addStyleTag({ content: 'form.fgrid a[href$="/aviso-de-privacidad"]{display:none!important}' });
        // Change ajustes-formularios-fechas (design D-12, task 4.3): the site's own date fields (a
        // text input with its guide text instead of the native date control, D-1 / D-6) and the
        // auto-growing textareas (faint guide text, D-11) are mandated changes absent from the
        // baselines. Exactly those controls are masked, beside the RD-46 rule: their painted text and
        // guide text are made transparent while the box, its padding and its 1 px line stay, so a size
        // or line change still moves or repaints the page and fails. (A toHaveScreenshot `mask` would
        // paint the box magenta, which the unmasked baseline counts as different pixels.) Their look
        // is asserted positively by computed style in form-fechas-publico.spec.ts and
        // form-errores-publico.spec.ts. Threshold and baselines are unchanged.
        await page.addStyleTag({
          content:
            "form.fgrid input[data-campo-fecha],form.fgrid textarea{color:transparent!important;caret-color:transparent!important}" +
            "form.fgrid input[data-campo-fecha]::placeholder,form.fgrid textarea::placeholder{color:transparent!important}" +
            // Approved appearance changes of 2026-12-03 (P4 guide tone on every single-line field;
            // the textarea one line at rest): the guide text is hidden and the textarea keeps the
            // baseline's 96 px box so nothing below it moves. Both are asserted positively in
            // tests/e2e/form-apariencia.spec.ts and form-fechas-publico.spec.ts.
            "form.fgrid input::placeholder{color:transparent!important}" +
            "form.fgrid textarea{height:96px!important}",
        });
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
