// @prod-safe — opens the public reservar form and picks dates in the calendar; nothing is submitted.
// Appearance proposals approved on 2026-12-03 (change ajustes-formularios-fechas, --appearance propose):
// P1 the chosen date reads in long form inside the field while its value stays YYYY-MM-DD; P2 days
// before today are dimmed and not selectable in the public picker; P4 single-line fields share the
// textareas' guide tone.
import { expect, test, type Page } from "@playwright/test";

async function abrir(page: Page, ruta: string) {
  await page.goto(ruta);
  await page.waitForFunction(() => {
    const campo = document.querySelector("input[data-campo-fecha]");
    return campo !== null && Object.keys(campo).some((k) => k.startsWith("__reactProps"));
  });
}

const largo = (fecha: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${fecha}T00:00:00Z`),
  );

/** Picks the first two selectable days at least a week ahead in the open calendar; returns them. */
async function elegirRango(page: Page): Promise<[string, string]> {
  await page.locator("#r-lle").click();
  const cal = page.locator("#r-lle-calendario");
  await expect(cal).toBeVisible();
  await cal.getByRole("button", { name: /mes siguiente|next month/i }).click();
  const libres = await cal
    .locator(".cal-dia:not([aria-disabled]):not([data-ocupada]):visible")
    .evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset["fecha"] ?? ""));
  const [a = "", s = ""] = libres;
  await cal.locator(`[data-fecha="${a}"]`).click();
  await cal.locator(`[data-fecha="${s}"]`).click();
  return [a, s];
}

test("P1: the chosen dates read in long form; the values stay YYYY-MM-DD", async ({ page }) => {
  await abrir(page, "/es/reservar");
  const [a, s] = await elegirRango(page);
  await expect(page.locator("#r-lle")).toHaveValue(a);
  await expect(page.locator("#r-sal")).toHaveValue(s);
  const fld = (id: string) => page.locator(".fld").filter({ has: page.locator(`#${id}`) });
  await expect(fld("r-lle").locator(".cf-largo")).toHaveText(largo(a, "es"));
  await expect(fld("r-sal").locator(".cf-largo")).toHaveText(largo(s, "es"));
  // The ISO text underneath is transparent; the long form is announced through the description.
  await expect(page.locator("#r-lle")).toHaveCSS("color", "rgba(0, 0, 0, 0)");
  await expect(page.locator("#r-lle-formato")).toContainText(largo(a, "es"));
  // Typing shows the raw text again until the field loses the focus.
  await page.locator("#r-lle").click();
  await page.keyboard.press("Escape");
  await page.locator("#r-lle").press("End");
  await page.locator("#r-lle").press("Backspace");
  await expect(fld("r-lle").locator(".cf-largo")).toHaveCount(0);
  await page.locator("#r-lle").pressSequentially(a.slice(-1));
  await page.locator("#r-nom").focus();
  await expect(fld("r-lle").locator(".cf-largo")).toHaveText(largo(a, "es"));
});

test("P1: the long form follows the page language", async ({ page }) => {
  await abrir(page, "/en/reservar");
  const [a] = await elegirRango(page);
  await expect(page.locator(".fld").filter({ has: page.locator("#r-lle") }).locator(".cf-largo")).toHaveText(largo(a, "en"));
});

test("P2: days before today are dimmed and not selectable", async ({ page }) => {
  await abrir(page, "/es/reservar");
  await page.locator("#r-lle").click();
  const cal = page.locator("#r-lle-calendario");
  await cal.getByRole("button", { name: /mes anterior/i }).click();
  // The first visible month is the one before today's: every day of it is in the past. (At 1440 px
  // the second visible month is today's, whose days from today on stay selectable.)
  const dias = cal.locator(".cal-mes").first().locator(".cal-dia");
  const n = await dias.count();
  expect(n).toBeGreaterThan(27);
  for (let i = 0; i < n; i++) await expect(dias.nth(i)).toHaveAttribute("aria-disabled", "true");
  await expect(dias.first()).toHaveCSS("opacity", "0.45");
  // Playwright waits for an aria-disabled button to become enabled; a guest's click lands anyway.
  await dias.nth(10).click({ force: true });
  await expect(page.locator("#r-lle")).toHaveValue("");
  // Today itself stays selectable.
  await cal.getByRole("button", { name: /mes siguiente/i }).click();
  const hoy = cal.locator('.cal-dia[aria-current="date"]');
  await expect(hoy).not.toHaveAttribute("aria-disabled", /.*/);
  await hoy.click();
  await expect(page.locator("#r-lle")).toHaveValue((await hoy.getAttribute("data-fecha")) ?? "");
});

test("P4: single-line fields use the same guide tone as the message box", async ({ page }) => {
  await abrir(page, "/es/reservar");
  const tono = (sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el, "::placeholder").color);
  expect(await tono("#r-nom")).toBe("rgba(42, 40, 41, 0.45)");
  expect(await tono("#r-lle")).toBe(await tono("#r-msg"));
});
