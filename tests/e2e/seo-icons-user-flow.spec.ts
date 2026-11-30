// @prod-safe
// Tasks 2.5 (R02-3) and 3.2 (R04-1) as a user flow: the user moves between pages with the real
// header controls (language buttons, the Book link) and every page they land on carries its own
// canonical + 5 hreflang alternates and the icon / manifest / theme-color links. seo.spec.ts and
// icons.spec.ts cover every page and the files themselves; this spec proves the metadata follows a
// click-driven navigation. Read-only navigations against the real Worker; no page.route.
import { expect, test } from "@playwright/test";
import { SITE_URL } from "../../src/lib/seo.ts";

const ORIGIN = new URL(SITE_URL).origin;

test("language switch and Book link land on pages with their own canonical and alternates (R02-3)", async ({ page }) => {
  await page.goto("/es/experiencias/agua");
  const en = page.locator("header").getByRole("group", { name: "Idioma" }).getByRole("button", { name: "en", exact: true });
  await expect(en).toBeVisible();
  await expect(en).toBeEnabled();
  await en.click();
  await expect(page).toHaveURL(/\/en\/experiencias\/agua$/);
  await expect(page.getByRole("heading", { level: 1, name: "Water" })).toBeVisible();
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", `${ORIGIN}/en/experiencias/agua`);
  await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(5);
  await expect(page.locator('head link[rel="alternate"][hreflang="fr"]')).toHaveAttribute("href", `${ORIGIN}/fr/experiencias/agua`);
  await expect(page.locator('head link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute("href", `${ORIGIN}/es/experiencias/agua`);

  const book = page.locator("header").getByRole("link", { name: "Book" });
  await expect(book).toBeVisible();
  await expect(book).toHaveAttribute("href", /\/en\/reservar$/);
  await book.click();
  await expect(page).toHaveURL(/\/en\/reservar$/);
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", `${ORIGIN}/en/reservar`);
  await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(5);
  await expect(page.locator('head link[rel="alternate"][hreflang="de"]')).toHaveAttribute("href", `${ORIGIN}/de/reservar`);
});

test("pages reached by clicking keep the icon, manifest and theme-color links (R04-1)", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const fr = page.locator("header").getByRole("group", { name: "Idioma" }).getByRole("button", { name: "fr", exact: true });
  await expect(fr).toBeVisible();
  await expect(fr).toBeEnabled();
  await fr.click();
  await expect(page).toHaveURL(/\/fr\/experiencias\/tierra$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  for (const step of ["after language switch", "after logo click"]) {
    await expect(page.locator('head link[rel="icon"][href^="/icon.png"]'), step).toHaveCount(1);
    await expect(page.locator('head link[rel="apple-touch-icon"][href^="/apple-icon.png"]'), step).toHaveCount(1);
    await expect(page.locator('head link[rel="manifest"]'), step).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('head meta[name="theme-color"]'), step).toHaveAttribute("content", "#E7D2C3");
    if (step === "after language switch") {
      const logo = page.getByRole("link", { name: "Casa Blackaller — accueil" });
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute("href", /\/fr\/?$/);
      await logo.click();
      await expect(page).toHaveURL(/\/fr\/?$/);
    }
  }
});
