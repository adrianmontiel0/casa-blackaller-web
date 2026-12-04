// @prod-safe
// Experience, reservar and gracias pages (task 1.5): guest stepper (R01-7), experience maximum
// (OQ-11), package preselection, the group-1 static form submission (GET to gracias, replaced by
// the POST of task 6.2; it writes nothing) and the brand-rules scan (P-01, P-03, P-04, P-06).
import { expect, test } from "@playwright/test";

// Change medios-la-casa (D-9): a stay is for at most 10 guests (owner's listing).
test("reservar stepper: + ×2 from 2 → 4, − floors at 1, + caps at 10 (R01-7)", async ({ page }) => {
  await page.goto("/es/reservar");
  const output = page.locator("form output.disp");
  const hidden = page.locator('input[name="huespedes"]');
  await expect(output).toHaveText("2");
  const more = page.getByRole("button", { name: "Un huésped más" });
  const less = page.getByRole("button", { name: "Un huésped menos" });
  await more.click();
  await more.click();
  await expect(output).toHaveText("4");
  await expect(hidden).toHaveValue("4");
  for (let k = 0; k < 5; k++) await less.click();
  await expect(output).toHaveText("1");
  await expect(hidden).toHaveValue("1");
  for (let k = 0; k < 20; k++) await more.click();
  await expect(output).toHaveText("10");
  await expect(hidden).toHaveValue("10");
});

test("experience stepper caps at 24 (OQ-11)", async ({ page }) => {
  await page.goto("/es/experiencias/agua");
  const more = page.getByRole("button", { name: "Una persona más" });
  for (let k = 0; k < 30; k++) await more.click();
  await expect(page.locator("#solicitar output.disp")).toHaveText("24");
  await expect(page.locator('#solicitar input[name="huespedes"]')).toHaveValue("24");
});

test("Solicitar información on a card preselects its package key and scrolls to the form", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const select = page.locator('select[name="paquete"]');
  await expect(select).toHaveValue("pinturas-rupestres");
  const card = page.locator(".card", { hasText: "Sierra de la Laguna" });
  await card.getByRole("button", { name: "Solicitar información" }).click();
  await expect(select).toHaveValue("sierra-de-la-laguna");
  await expect(card).toHaveClass(/\bon\b/);
  await expect(page.locator(".card", { hasText: "Pinturas rupestres" })).not.toHaveClass(/\bon\b/);
  await expect(page.locator("#solicitar")).toBeInViewport();
});

// The group-1 "static GET submission to gracias" behaviour is replaced by the JSON POST of task 6.2
// (form-states.spec.ts, reservar-to-gracias.spec.ts): the URL carries only the unguessable id.

const PUBLIC_PATHS = ["/", "/la-casa", "/experiencias/agua", "/experiencias/tierra", "/reservar", "/gracias", "/aviso-de-privacidad"];
const LANGS = ["es", "en", "fr", "de"];
// Every logo image the pages may render, by file (P-06): never a re-exported or renamed variant.
const LOGOS = new Set([
  "/assets/img/logo-horizontal.png",
  "/assets/img/logo-vertical-blanco.png",
  "/assets/img/isotipo.png",
  "/assets/img/isotipo-blanco.png",
]);

for (const lang of LANGS) {
  for (const path of PUBLIC_PATHS) {
    test(`brand rules on /${lang}${path}: no prices, no press section, no emoji, unchanged logos`, async ({ page }) => {
      await page.goto(`/${lang}${path}`);
      const text = await page.locator("body").innerText();
      const html = await page.content();
      expect(text).not.toMatch(/\$\s?\d/);
      expect(text).not.toMatch(/\d[\d.,]*\s?(MXN|USD)/);
      // © (footer) is a legacy pictographic code point, not an emoji: excluded from the scan.
      expect(html.replace(/[\u00A9\u00AE]/g, "")).not.toMatch(/\p{Extended_Pictographic}/u);
      // A press/awards section would carry its own heading; whole words only ("presser" is not "presse").
      for (const heading of await page.locator("h1, h2, h3").allInnerTexts()) {
        expect(heading).not.toMatch(/\b(prensa|press|presse|premios|awards|prix|auszeichnungen)\b/i);
      }
      const logoSrcs = await page
        .locator('img[src*="/assets/img/logo-"], img[src*="/assets/img/isotipo"]')
        .evaluateAll((imgs) => imgs.map((img) => img.getAttribute("src")));
      expect(logoSrcs.length).toBeGreaterThan(0);
      for (const src of logoSrcs) expect(LOGOS.has(src ?? "")).toBe(true);
    });
  }
}

// Interaction gate round 1: "Una persona más" and "Una persona menos" on both experience pages.
for (const world of ["agua", "tierra"] as const) {
  test(`${world} stepper: + from 2 → 3, − floors at 1`, async ({ page }) => {
    await page.goto(`/es/experiencias/${world}`);
    const output = page.locator("#solicitar output.disp");
    const hidden = page.locator('#solicitar input[name="huespedes"]');
    await expect(output).toHaveText("2");
    await page.getByRole("button", { name: "Una persona más" }).click();
    await expect(output).toHaveText("3");
    await expect(hidden).toHaveValue("3");
    const less = page.getByRole("button", { name: "Una persona menos" });
    for (let k = 0; k < 3; k++) await less.click();
    await expect(output).toHaveText("1");
    await expect(hidden).toHaveValue("1");
  });
}
