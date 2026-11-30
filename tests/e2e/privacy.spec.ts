// @prod-safe
// R03 (tasks 4.2–4.4): privacy notice page with the 8 LFPDPPP sections in 4 languages, readable measure,
// footer link on every page with a footer, and the consent link beside every inquiry form's submit.
// Read-only GET navigations (no form is submitted).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { LOCALES } from "../../src/i18n/negotiate.ts";

const dict = (lang: string) => JSON.parse(readFileSync(join(process.cwd(), "src/i18n", `${lang}.json`), "utf8"));
const IDS = ["responsable", "datos", "finalidades", "arco", "transferencias", "cookies", "cambios", "contacto"];

for (const lang of LOCALES) {
  test(`/${lang}/aviso-de-privacidad has the 8 sections in order with ${lang} text (R03-3)`, async ({ page }) => {
    const t = dict(lang).privacy;
    expect((await page.goto(`/${lang}/aviso-de-privacidad`))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: t.title })).toBeVisible();
    const ids = await page.locator("[data-privacy] h2[id]").evaluateAll((hs) => hs.map((h) => h.id));
    expect(ids).toEqual(IDS);
    for (const id of IDS) {
      await expect(page.locator(`h2#${id}`)).toHaveText(t.sections[id].title);
      await expect(page.locator(`h2#${id} + div p`).first()).toHaveText(t.sections[id].body[0]);
    }
  });
}

test("the notice body keeps a measure of 68ch or less and the site fonts (R03-3)", async ({ page }) => {
  await page.goto("/es/aviso-de-privacidad");
  const measure = await page.locator("[data-privacy]").evaluate((el) => {
    const probe = document.createElement("span");
    probe.textContent = "0";
    probe.style.cssText = "position:absolute;visibility:hidden;font:inherit";
    el.appendChild(probe);
    const ch = probe.getBoundingClientRect().width;
    probe.remove();
    const style = getComputedStyle(el);
    return { maxWidth: parseFloat(style.maxWidth), limit: 68 * ch, font: style.fontFamily, width: el.getBoundingClientRect().width };
  });
  expect(measure.maxWidth).toBeLessThanOrEqual(measure.limit + 0.5);
  expect(measure.width).toBeLessThanOrEqual(measure.limit + 0.5);
  expect(measure.font).toContain("Jost");
});

test("footer 'aviso de privacidad' on /es/ opens the notice (R03-1)", async ({ page }) => {
  await page.goto("/es/");
  const [response] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/es/aviso-de-privacidad" && r.request().resourceType() === "document"),
    page.locator("footer").getByRole("link", { name: "aviso de privacidad" }).click(),
  ]);
  expect(response.status()).toBe(200);
  await expect(page).toHaveURL(/\/es\/aviso-de-privacidad$/);
  await expect(page.getByRole("heading", { level: 1, name: "Aviso de privacidad" })).toBeVisible();
});

test("every footer links the notice in its language; gracias has none", async ({ page }) => {
  for (const lang of LOCALES) {
    for (const path of ["/", "/experiencias/agua", "/experiencias/tierra", "/reservar", "/p/paritypropuestafixture01", "/aviso-de-privacidad"]) {
      await page.goto(`/${lang}${path}`);
      await expect(page.locator("footer").getByRole("link", { name: dict(lang).footer.privacy }), `${lang}${path}`).toHaveAttribute(
        "href",
        `/${lang}/aviso-de-privacidad`,
      );
    }
  }
  await page.goto("/es/gracias");
  await expect(page.locator('a[href$="/aviso-de-privacidad"]')).toHaveCount(0);
});

for (const lang of LOCALES) {
  test(`every inquiry form in ${lang} shows the consent link beside its submit (R03-2)`, async ({ page }) => {
    const consent = dict(lang).form.consent;
    for (const path of ["/", "/reservar", "/experiencias/agua", "/experiencias/tierra"]) {
      await page.goto(`/${lang}${path}`);
      const form = page.locator("form.fgrid");
      await expect(form).toHaveCount(1);
      const link = form.getByRole("link", { name: consent, exact: true });
      await expect(link, `${lang}${path}`).toHaveAttribute("href", `/${lang}/aviso-de-privacidad`);
      await expect(link).toBeVisible();
      // Beside the submit: same row container (div.full) as the submit button.
      await expect(form.locator('div.full:has(button[type="submit"])').getByRole("link", { name: consent, exact: true })).toHaveCount(1);
      // RD-46: the mono note style of the row (Courier Prime 13px, .05em tracking), as the static notes.
      await expect(link).toHaveClass("mono");
      await expect(link).toHaveCSS("font-size", "13px");
      await expect(link).toHaveCSS("letter-spacing", "0.65px");
      expect(await link.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Courier Prime");
    }
  });
}

test("the consent link opens the notice", async ({ page }) => {
  await page.goto("/es/reservar");
  await page.locator("form").getByRole("link", { name: "Al enviar aceptas el aviso de privacidad" }).click();
  await expect(page).toHaveURL(/\/es\/aviso-de-privacidad$/);
  await expect(page.locator("h2#responsable")).toBeVisible();
});

// Interaction gate round 2: the consent link is clicked on every other form instance (the tests
// above only read its href there), including the Confirmar form (reservar?propuesta=<slug>).
for (const [path, formSel] of [
  ["/es/", "#reservar form"],
  ["/es/experiencias/agua", "#solicitar form"],
  ["/es/experiencias/tierra", "#solicitar form"],
  ["/es/reservar?propuesta=paritypropuestafixture01", "form.fgrid"],
] as const) {
  test(`the consent link on ${path} opens the notice`, async ({ page }) => {
    await page.goto(path);
    const [response] = await Promise.all([
      page.waitForResponse((r) => new URL(r.url()).pathname === "/es/aviso-de-privacidad" && r.request().resourceType() === "document"),
      page.locator(formSel).getByRole("link", { name: "Al enviar aceptas el aviso de privacidad", exact: true }).click(),
    ]);
    expect(response.status()).toBe(200);
    await expect(page).toHaveURL(/\/es\/aviso-de-privacidad$/);
    await expect(page.locator("h2#responsable")).toBeVisible();
  });
}
