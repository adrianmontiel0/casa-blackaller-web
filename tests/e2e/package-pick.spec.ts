// @prod-safe
// R05-6 / task 6.3: "Solicitar información" on a package card preselects its stable key in the
// paquete select (label from the dictionary) and scrolls the form into view. No submission.
import { expect, test } from "@playwright/test";

test("tierra: Pinturas rupestres → select shows it with value pinturas-rupestres, #solicitar in view (R05-6)", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const select = page.locator('select[name="paquete"]');
  await page.locator(".card", { hasText: "Sierra de la Laguna" }).getByRole("button", { name: "Solicitar información" }).click();
  await expect(select).toHaveValue("sierra-de-la-laguna");
  const card = page.locator(".card", { hasText: "Pinturas rupestres" });
  await card.getByRole("button", { name: "Solicitar información" }).click();
  await expect(select).toHaveValue("pinturas-rupestres");
  expect(await select.evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.textContent)).toBe("Pinturas rupestres");
  await expect(card).toHaveClass(/\bon\b/);
  await expect(page.locator("#solicitar")).toBeInViewport();
});

test("every option value is a stable key; labels follow the language", async ({ page }) => {
  await page.goto("/en/experiencias/agua");
  const options = await page
    .locator('select[name="paquete"] option')
    .evaluateAll((os) => os.map((o) => [(o as HTMLOptionElement).value, o.textContent]));
  expect(options).toEqual([
    ["bautismo-de-buceo", "Discover scuba diving"],
    ["pecios-y-arrecife", "Wrecks and reef"],
    ["mar-abierto", "Open sea"],
    ["aun-no-se", "Not sure yet · I would like recommendations"],
  ]);
  await expect(page.locator('select[name="paquete"]')).toHaveValue("pecios-y-arrecife");
});

// Interaction gate round 1: each agua card's own button (not the tierra proxy).
test("agua: each card's Solicitar información preselects its own package", async ({ page }) => {
  const select = page.locator('select[name="paquete"]');
  const cards = [
    ["Bautismo de buceo", "bautismo-de-buceo"],
    ["Pecios y arrecife", "pecios-y-arrecife"],
    ["Mar abierto", "mar-abierto"],
  ] as const;
  for (const [title, key] of [cards[2], cards[0], cards[1]]) {
    await page.goto("/es/experiencias/agua");
    const card = page.locator(".card", { hasText: title });
    await card.getByRole("button", { name: "Solicitar información" }).click();
    await expect(select).toHaveValue(key);
    await expect(card).toHaveClass(/\bon\b/);
    for (const [other] of cards) if (other !== title) await expect(page.locator(".card", { hasText: other })).not.toHaveClass(/\bon\b/);
    await expect(page.locator("#solicitar")).toBeInViewport();
  }
});
