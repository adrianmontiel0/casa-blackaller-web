// @prod-safe — read-only: GETs and one empty block save refused by the server (400, nothing stored).
// Change ajustes-formularios-fechas, task 4.1 (spec selector-fechas "WebKit shows no phantom date",
// PEND-2 / PEND-2.a, design D-6, D-12). Safari painted today's date inside an EMPTY native date
// control, so a guest believed a date was chosen. The site's own picker is a text input: in WebKit
// (Desktop Safari) every date field, public and panel, is empty and shows its guide text, and opening
// and closing the calendar does not fill it. Read-only: GET navigations, no submit. The panel is
// reached through the dev Access bypass of the local preview (:8787, SITE_ENV=development).
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ROOT } from "../integration/support";

const dict = (lang: string) => JSON.parse(readFileSync(path.join(ROOT, `src/i18n/${lang}.json`), "utf8"));
const es = dict("es");
const en = dict("en");
const panel = JSON.parse(readFileSync(path.join(ROOT, "src/i18n/panel.json"), "utf8"));

test.beforeAll(({ browserName }) => {
  // This file is the WebKit evidence: it must never pass in another engine by mistake.
  expect(browserName).toBe("webkit");
});

/** Waits until React has hydrated the date fields (their handlers exist). */
async function abrir(page: Page, ruta: string) {
  expect((await page.goto(ruta))?.status(), ruta).toBe(200);
  await page.waitForFunction(() => {
    const campo = document.querySelector("input[data-campo-fecha]");
    return campo !== null && Object.keys(campo).some((k) => k.startsWith("__reactProps"));
  });
}

/** Empty, a text field, its guide text set and actually shown (`:placeholder-shown`), in a visible colour. */
async function vacioConGuia(campo: Locator, guia: string) {
  await expect(campo).toBeVisible();
  await expect(campo).toHaveAttribute("type", "text");
  await expect(campo).toHaveAttribute("placeholder", guia);
  expect(await campo.inputValue()).toBe("");
  expect(await campo.evaluate((el) => el.matches(":placeholder-shown"))).toBe(true);
  const color = await campo.evaluate((el) => getComputedStyle(el, "::placeholder").color);
  expect(color).not.toMatch(/rgba\(\d+, \d+, \d+, 0\)|transparent/);
}

for (const v of [
  { ruta: "/es/reservar", form: "form.fgrid", ids: ["r-lle", "r-sal"], t: es.form.fechas },
  { ruta: "/en/reservar", form: "form.fgrid", ids: ["r-lle", "r-sal"], t: en.form.fechas },
  { ruta: "/es/", form: "#reservar form", ids: ["h-lle", "h-sal"], t: es.form.fechas },
  { ruta: "/es/experiencias/agua", form: "#solicitar form", ids: ["x-lle", "x-sal"], t: es.form.fechas },
] as const) {
  test(`WebKit shows no phantom date: ${v.ruta}`, async ({ page }) => {
    await abrir(page, v.ruta);
    const form = page.locator(v.form);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    const [lle, sal] = [form.locator(`#${v.ids[0]}`), form.locator(`#${v.ids[1]}`)];
    await vacioConGuia(lle, v.t.guiaLlegada);
    await vacioConGuia(sal, v.t.guiaSalida);
    // Opening the calendar and closing it with Escape leaves both fields empty.
    await lle.click();
    const cal = page.locator(`#${v.ids[0]}-calendario`);
    await expect(cal).toBeVisible();
    await expect(cal.locator('[data-fecha][tabindex="0"]')).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(cal).toBeHidden();
    await vacioConGuia(lle, v.t.guiaLlegada);
    await vacioConGuia(sal, v.t.guiaSalida);
  });
}

test("WebKit shows no phantom date: panel block and proposal forms", async ({ page }) => {
  const F = panel.comun.fechas;
  await abrir(page, "/panel/calendario");
  await expect(page.locator('input[type="date"]')).toHaveCount(0);
  await vacioConGuia(page.locator("#nb-llegada"), F.guiaLlegada);
  await vacioConGuia(page.locator("#nb-salida"), F.guiaSalida);
  // The honest empty state: saving with both dates empty (the server refuses it with 400, nothing is
  // stored) marks llegada as required and focuses it — never a painted date.
  const form = page.locator("form[data-nuevo-bloqueo]");
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/calendario/bloqueos" && r.request().method() === "POST"),
    form.getByRole("button", { name: panel.calendario.bloqueos.crear, exact: true }).click(),
  ]);
  expect(res.status()).toBe(400);
  await expect(page.locator("#nb-llegada-error")).toHaveText(panel.calendario.errors.required);
  await expect(page.locator("#nb-llegada")).toBeFocused();
  await vacioConGuia(page.locator("#nb-llegada"), F.guiaLlegada);

  await abrir(page, "/panel/propuestas/nueva");
  await expect(page.locator('input[type="date"]')).toHaveCount(0);
  await vacioConGuia(page.locator("#p-llegada"), F.guiaLlegada);
  await vacioConGuia(page.locator("#p-salida"), F.guiaSalida);
  await vacioConGuia(page.locator("#p-vigente_hasta"), F.guiaVigencia);
  await page.locator("#p-vigente_hasta").click();
  await expect(page.locator("#p-vigente_hasta-calendario")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#p-vigente_hasta-calendario")).toBeHidden();
  await vacioConGuia(page.locator("#p-vigente_hasta"), F.guiaVigencia);
});
