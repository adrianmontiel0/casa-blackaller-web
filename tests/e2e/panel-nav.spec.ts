// @prod-safe — read-only: opens the panel sections with the dev bypass and clicks the header links; no form submit, no write.
// Task adm-5.7 (panel-ampliado-operacion "Panel navigation lists the five sections"; design D-13),
// plus Ajustes (Run 4 item 8, design D-2) and Paquetes next to it (change paquetes-panel D-2): seven sections.
import { expect, test } from "@playwright/test";

const SECCIONES = [
  ["Solicitudes", "/panel"],
  ["Propuestas", "/panel/propuestas"],
  ["Calendario", "/panel/calendario"],
  ["Reseñas", "/panel/resenas"],
  ["Airbnb", "/panel/airbnb"],
  ["Ajustes", "/panel/ajustes"],
  ["Paquetes", "/panel/paquetes"],
] as const;

test("the header lists the seven sections in order and marks the current one on each click", async ({ page }) => {
  await page.goto("/panel");
  const links = page.locator("nav[aria-label='Panel'] a");
  await expect(links).toHaveText(SECCIONES.map(([texto]) => texto));
  for (const [i, [, href]] of SECCIONES.entries()) await expect(links.nth(i)).toHaveAttribute("href", href);
  await expect(page.locator("nav[aria-label='Panel'] a[aria-current='page']")).toHaveText("Solicitudes");

  for (const [texto, href] of [...SECCIONES.slice(1), SECCIONES[0]]) {
    await page.locator("nav[aria-label='Panel']").getByRole("link", { name: texto, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${href.replace(/\//g, "\\/")}$`));
    const actual = page.locator("nav[aria-label='Panel'] a[aria-current='page']");
    await expect(actual).toHaveCount(1);
    await expect(actual).toHaveText(texto);
    await expect(actual).toHaveAttribute("href", href);
  }
});

test("at 1440×900 the header stays on one line", async ({ page }) => {
  await page.goto("/panel/calendario");
  const header = page.locator("header.hdr");
  const tops = await Promise.all(
    [header.locator("a[aria-label]").first(), header.locator("nav[aria-label='Panel']"), header.locator("span.mono")].map(async (l) => (await l.boundingBox())!),
  );
  const centros = tops.map((b) => b.y + b.height / 2);
  expect(Math.max(...centros) - Math.min(...centros)).toBeLessThan(12);
  const linkTops = await page.locator("nav[aria-label='Panel'] a").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect(new Set(linkTops.map((y) => Math.round(y))).size).toBe(1);
});
