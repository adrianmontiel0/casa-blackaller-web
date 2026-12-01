// @prod-safe
// Accessibility audit, axe-violation axis (interaction-completeness v3.10.0): AxeBuilder (WCAG 2.1 A/AA)
// on every public page in the four languages, the menu dialog, the form error state and the panel
// pages. Read-only: GET navigations, client-side validation only (no POST). The panel pages are
// reached through the dev Access bypass of the local preview (:8787).
// reducedMotion "reduce": the scroll reveals add nothing (useReveal.tsx), so every section is in the
// scanned tree instead of waiting at opacity 0.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { LOCALES } from "../../src/i18n/negotiate.ts";

test.use({ reducedMotion: "reduce" });

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
}

const PUBLIC_PATHS = [
  "/",
  "/experiencias/agua",
  "/experiencias/tierra",
  "/reservar",
  "/reservar?propuesta=paritypropuestafixture01",
  "/gracias",
  "/aviso-de-privacidad",
  "/p/paritypropuestafixture01",
];

for (const lang of LOCALES) {
  test(`axe: no WCAG 2.1 A/AA violation on the ${lang} public pages`, async ({ page }) => {
    for (const path of PUBLIC_PATHS) {
      expect((await page.goto(`/${lang}${path}`))?.status(), `${lang}${path}`).toBe(200);
      expect(await violations(page), `${lang}${path}`).toEqual([]);
    }
  });
}

test.describe("at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("axe: no violation with the menu dialog open", async ({ page }) => {
    await page.goto("/es/");
    await page.getByRole("button", { name: "Menú" }).click();
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
});

test("axe: no violation in the reservar inline-error state", async ({ page }) => {
  await page.goto("/es/reservar");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByLabel("correo")).toHaveAttribute("aria-invalid", "true");
  expect(await violations(page)).toEqual([]);
});

test("axe: no violation on the panel list, a detail, the proposal list and the proposal form", async ({ page }) => {
  await page.goto("/panel");
  expect(await violations(page), "/panel").toEqual([]);
  await page.locator("[data-solicitudes] tbody tr td[data-col=nombre] a").first().click();
  await expect(page).toHaveURL(/\/panel\/solicitudes\/[A-Za-z0-9_-]{21}/);
  expect(await violations(page), "detail").toEqual([]);
  await page.goto("/panel/propuestas");
  expect(await violations(page), "/panel/propuestas").toEqual([]);
  await page.getByRole("link", { name: "Nueva propuesta" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/nueva$/);
  expect(await violations(page), "/panel/propuestas/nueva").toEqual([]);
});

// Task adm-7.2: the three admin sections (R09, R10, R11), reached through the panel nav the way the
// owner moves between them. Read-only: no form is submitted. Their interactive states need rows and
// writes, so they are scanned (same tags) inside the serial specs that own that data:
// panel-calendario.spec (manual-block row, edit, field-error and delete-confirm states, create-form
// errors), panel-resenas.spec (review rows, open translations, edit form, field errors, delete
// confirm) and calendario-global/calendario-airbnb.spec (Regenerar enlace and Quitar URL confirm
// states, import-URL field error).
test("axe: no violation on the calendar, reviews and Airbnb panel pages", async ({ page }) => {
  expect((await page.goto("/panel/calendario"))?.status()).toBe(200);
  expect(await violations(page), "/panel/calendario").toEqual([]);
  const nav = page.getByRole("navigation", { name: "Panel" });
  for (const [name, url] of [
    ["Reseñas", "/panel/resenas"],
    ["Airbnb", "/panel/airbnb"],
  ] as const) {
    const link = nav.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", url);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    expect(await violations(page), url).toEqual([]);
  }
});
