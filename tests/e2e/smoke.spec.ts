// @prod-safe
// R01 scaffold smoke test (task 1.1): the OpenNext preview Worker serves the Spanish home.
import { expect, test } from "@playwright/test";

test("GET /es/ answers 200 from the Worker and renders the home", async ({ page }) => {
  const response = await page.goto("/es/");
  expect(response?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page).toHaveTitle("Casa Blackaller · La Paz, Baja California Sur");
  await expect(page.getByRole("heading", { level: 1, name: "Vivir dentro de una pintura." })).toBeVisible();
});
