// @prod-safe
// R02-2 (task 2.4): every selector group (header, menu, footer) switches to the same page in the
// target language and keeps the gracias ?id; each page keeps exactly its static selector groups
// (OQ-29). Read-only GET navigations.
import { expect, test } from "@playwright/test";

test("header 'en' on /es/experiencias/agua → /en/experiencias/agua with <html lang=en> (R02-2)", async ({ page }) => {
  await page.goto("/es/experiencias/agua");
  await page.locator("header").getByRole("group", { name: "Idioma" }).getByRole("button", { name: "en", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/experiencias\/agua$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const current = page.locator("header").getByRole("group", { name: "Language" }).getByRole("button", { name: "en", exact: true });
  await expect(current).toHaveClass("on");
  await expect(current).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1, name: "Water" })).toBeVisible();
});

test("footer 'français' on /es/ → /fr/", async ({ page }) => {
  await page.goto("/es/");
  await page.locator("footer").getByRole("button", { name: "français" }).click();
  await expect(page).toHaveURL(/\/fr\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.locator("footer").getByRole("button", { name: "français" })).toHaveAttribute("aria-pressed", "true");
});

test.describe("menu at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("menu 'de' on /es/reservar → /de/reservar", async ({ page }) => {
    await page.goto("/es/reservar");
    await page.getByRole("button", { name: "Menú" }).click();
    await page.locator("[data-menu]").getByRole("button", { name: "de", exact: true }).click();
    await expect(page).toHaveURL(/\/de\/reservar$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });
});

test("gracias keeps ?id when switching language", async ({ page }) => {
  await page.goto("/es/gracias?id=abc123");
  await page.locator("header").getByRole("button", { name: "en", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/gracias\?id=abc123$/);
  await expect(page.getByText("request received")).toBeVisible();
});

test("the private proposal footer changes the chrome language and keeps the slug", async ({ page }) => {
  await page.goto("/es/p/paritypropuestafixture01");
  await page.locator("footer").getByRole("button", { name: "english" }).click();
  await expect(page).toHaveURL(/\/en\/p\/paritypropuestafixture01$/);
  await expect(page.locator("footer").getByText("privacy notice")).toBeVisible();
});

test("each page keeps exactly its static selector groups (OQ-29)", async ({ page }) => {
  const expected: Record<string, number> = {
    "/es/": 3,
    "/es/experiencias/agua": 3,
    "/es/experiencias/tierra": 3,
    "/es/reservar": 3,
    "/es/gracias": 2,
    "/es/p/paritypropuestafixture01": 2,
  };
  for (const [path, groups] of Object.entries(expected)) {
    await page.goto(path);
    await expect(page.locator(".lang"), path).toHaveCount(groups);
  }
});

test("header links keep the current language on /en/ (Book → /en/reservar)", async ({ page }) => {
  await page.goto("/en/experiencias/tierra");
  await page.locator("header").getByRole("link", { name: "Book" }).click();
  await expect(page).toHaveURL(/\/en\/reservar$/);
  // Logo from tierra: on reservar at 1440 px the static header collapses it to 0x0 (AP-1).
  await page.goto("/en/experiencias/tierra");
  await page.getByRole("link", { name: "Casa Blackaller — home" }).click();
  await expect(page).toHaveURL(/\/en$/);
  // Change navegacion-home (design D-2): "The house" goes to the home's #casa; its "See the whole
  // house" opens the /en/la-casa tour.
  await page.locator("header nav").getByRole("link", { name: "The house" }).click();
  await expect(page).toHaveURL(/\/en#casa$/);
  await page.locator("#casa").getByRole("link", { name: "See the whole house" }).click();
  await expect(page).toHaveURL(/\/en\/la-casa$/);
});

test("an unknown locale is a 404 and <html lang> follows the route (R02 locales)", async ({ page }) => {
  expect((await page.goto("/pt/reservar"))?.status()).toBe(404);
  for (const lang of ["es", "en", "fr", "de"]) {
    expect((await page.goto(`/${lang}/experiencias/agua`))?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
  }
});

// Interaction gate round 1: every selector button, not one per group.
for (const target of ["es", "fr", "de"] as const) {
  test(`header '${target}' on /en/experiencias/tierra → /${target}/experiencias/tierra`, async ({ page }) => {
    await page.goto("/en/experiencias/tierra");
    await page.locator("header").getByRole("group", { name: "Language" }).getByRole("button", { name: target, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${target}/experiencias/tierra$`));
    await expect(page.locator("html")).toHaveAttribute("lang", target);
  });
}

test.describe("every menu button at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const target of ["es", "en", "fr"] as const) {
    test(`menu '${target}' on /de/reservar → /${target}/reservar`, async ({ page }) => {
      await page.goto("/de/reservar");
      await page.locator("header").locator("[data-menu-open]").click();
      await page.locator("[data-menu]").getByRole("button", { name: target, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/${target}/reservar$`));
      await expect(page.locator("html")).toHaveAttribute("lang", target);
    });
  }
});

for (const [name, target] of [
  ["español", "es"],
  ["deutsch", "de"],
] as const) {
  test(`footer '${name}' on /en/ → /${target}/`, async ({ page }) => {
    await page.goto("/en/");
    await page.locator("footer").getByRole("button", { name }).click();
    await expect(page).toHaveURL(new RegExp(`/${target}/$`));
    await expect(page.locator("html")).toHaveAttribute("lang", target);
    await expect(page.locator("footer").getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  });
}
