// @not-prod-safe — saves proposals in the LOCAL :8787 D1 (dev bypass) and deletes only its own rows (window 2032-07).
// propuesta-anticipo (change propuesta-documento-anticipo, task 3.2; design D-3, D-4): every panel
// scenario of "Editorial deposit control with a live line" — quick options and the free percentage
// updating the live line, the saldo date picked with the shared calendar and persisted, the edit page
// showing the stored values, the out-of-range refusal through the shared error mechanism, the
// editorial look (computed styles) — plus axe (WCAG 2.1 A/AA) on the form. Real clicks against the
// real Worker on :8787 (P-07), D1 read by queryLocal.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { fechaLarga, todayInMazatlan } from "../../src/lib/fechas.ts";
import { queryLocal } from "./integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const PREFIJO = "Prueba anticipo";
const limpiar = () =>
  queryLocal(`DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE grupo LIKE '${PREFIJO}%'); DELETE FROM propuestas WHERE grupo LIKE '${PREFIJO}%';`);
test.beforeAll(limpiar);
test.afterAll(limpiar);

const region = (page: Page, campoId: string) => page.locator(`#${campoId}-calendario[data-calendario]`);
const dia = (r: Locator, fecha: string) => r.locator(`[data-fecha="${fecha}"]`);

/** Keyboard only: opens the calendar from an EMPTY field (focus on today) and steps to `mes` (YYYY-MM). */
async function abrirEnMes(page: Page, campoId: string, mes: string) {
  const hoy = todayInMazatlan(new Date());
  const meses = (Number(mes.slice(0, 4)) - Number(hoy.slice(0, 4))) * 12 + (Number(mes.slice(5, 7)) - Number(hoy.slice(5, 7)));
  await page.locator(`#${campoId}`).focus();
  await page.keyboard.press("ArrowDown");
  const r = region(page, campoId);
  await expect(r).toBeVisible();
  for (let k = 0; k < Math.floor(meses / 12); k++) await page.keyboard.press("Shift+PageDown");
  for (let k = 0; k < meses % 12; k++) await page.keyboard.press("PageDown");
  await expect(r.locator(`[data-mes="${mes}"]`)).toBeVisible();
  return r;
}

const control = (page: Page) => page.locator("[data-anticipo]");
const rapida = (page: Page, pct: number) => control(page).getByRole("group", { name: "porcentaje de anticipo" }).getByRole("button", { name: `${pct} %` });
const linea = (page: Page) => page.locator("[data-anticipo-linea]");

/** The rest of a valid proposal 2032-07-10..13 (typed dates), without the deposit. */
async function completar(page: Page, grupo: string) {
  await page.getByLabel("grupo").fill(grupo);
  await page.locator("#p-llegada").fill("2032-07-10");
  await page.locator("#p-salida").fill("2032-07-13");
  await page.getByLabel("personas").fill("4");
  await page.locator("#p-vigente_hasta").fill("2032-06-30");
}

async function guardar(page: Page, status: number) {
  const [res] = await Promise.all([
    page.waitForResponse((x) => /^\/panel\/propuestas\/(crear|\d+)$/.test(new URL(x.url()).pathname) && x.request().method() === "POST"),
    page.getByRole("button", { name: "Guardar", exact: true }).click(),
  ]);
  expect(res.status()).toBe(status);
  return res;
}

const filaDe = (grupo: string) => queryLocal(`SELECT id, anticipo_pct, saldo_fecha FROM propuestas WHERE grupo = '${grupo}'`);

test("quick options and the free percentage update the live line; 100 % hides the saldo date", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await expect(rapida(page, 50)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#p-anticipo_pct")).toHaveValue("50");
  // Without a total there is no amount to show, only the percentage.
  await expect(linea(page)).toHaveText("Anticipo 50 % del total");
  await expect(linea(page)).toHaveAttribute("aria-live", "polite");
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("10000");
  await expect(rapida(page, 50)).toHaveAttribute("aria-pressed", "true");
  await expect(linea(page)).toHaveText("Anticipo $ 5,000 MXN · Saldo $ 5,000 MXN");

  await rapida(page, 30).click();
  await expect(linea(page)).toHaveText("Anticipo $ 3,000 MXN · Saldo $ 7,000 MXN");
  await expect(page.locator("#p-anticipo_pct")).toHaveValue("30");
  await expect(rapida(page, 30)).toHaveAttribute("aria-pressed", "true");
  await expect(rapida(page, 50)).toHaveAttribute("aria-pressed", "false");

  await page.locator("#p-anticipo_pct").fill("35");
  for (const pct of [30, 50, 100]) await expect(rapida(page, pct)).toHaveAttribute("aria-pressed", "false");
  await expect(linea(page)).toHaveText("Anticipo $ 3,500 MXN · Saldo $ 6,500 MXN");

  // Typing a quick value presses its button.
  await page.locator("#p-anticipo_pct").fill("50");
  await expect(rapida(page, 50)).toHaveAttribute("aria-pressed", "true");

  await expect(page.locator("#p-saldo_fecha")).toBeVisible();
  await rapida(page, 100).click();
  await expect(linea(page)).toHaveText("Anticipo $ 10,000 MXN · sin saldo");
  await expect(page.locator("#p-saldo_fecha")).not.toBeVisible();

  // A touched total drives the line too.
  await rapida(page, 50).click();
  await page.getByLabel("total", { exact: true }).fill("10000.01");
  await expect(linea(page)).toHaveText("Anticipo $ 5,000.01 MXN · Saldo $ 5,000 MXN");
});

test("saldo date picked with the calendar and 30 % are saved; the edit page shows them; Borrar clears the date", async ({ page }) => {
  const grupo = `${PREFIJO} saldo`;
  await page.goto("/panel/propuestas/nueva");
  await completar(page, grupo);
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("10000");
  await rapida(page, 30).click();
  const cal = await abrirEnMes(page, "p-saldo_fecha", "2032-07");
  await dia(cal, "2032-07-01").click();
  await expect(cal).toBeHidden();
  await expect(page.locator("#p-saldo_fecha")).toHaveValue("2032-07-01");
  await expect(page.locator("#p-saldo_fecha")).toBeFocused();
  await expect(linea(page)).toHaveText(`Anticipo $ 3,000 MXN · Saldo $ 7,000 MXN · fecha límite del saldo ${fechaLarga("2032-07-01", "es-MX")}`);
  await guardar(page, 200);
  await expect(page.locator("[data-propuesta-url]")).toBeVisible();
  const [fila] = filaDe(grupo);
  expect(fila).toMatchObject({ anticipo_pct: 30, saldo_fecha: "2032-07-01" });

  await page.goto(`/panel/propuestas/${String(fila?.["id"])}/editar`);
  await expect(rapida(page, 30)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#p-anticipo_pct")).toHaveValue("30");
  await expect(page.locator("#p-saldo_fecha")).toHaveValue("2032-07-01");
  await expect(linea(page)).toContainText(" · fecha límite del saldo ");

  await page.locator("#p-saldo_fecha").focus();
  await page.keyboard.press("ArrowDown");
  await region(page, "p-saldo_fecha").getByRole("button", { name: "Borrar fechas" }).click();
  await expect(page.locator("#p-saldo_fecha")).toHaveValue("");
  await expect(linea(page)).toHaveText("Anticipo $ 3,000 MXN · Saldo $ 7,000 MXN");
  await guardar(page, 200);
  expect(filaDe(grupo)[0]).toMatchObject({ anticipo_pct: 30, saldo_fecha: null });
});

test("a free 35 % is stored; at 100 % no saldo date is stored even if one was picked", async ({ page }) => {
  const grupo = `${PREFIJO} libre`;
  await page.goto("/panel/propuestas/nueva");
  await completar(page, grupo);
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("10000");
  await page.locator("#p-anticipo_pct").fill("35");
  await page.locator("#p-saldo_fecha").fill("2032-07-05");
  await guardar(page, 200);
  expect(filaDe(grupo)[0]).toMatchObject({ anticipo_pct: 35, saldo_fecha: "2032-07-05" });
  await rapida(page, 100).click();
  await guardar(page, 200);
  expect(filaDe(grupo)[0]).toMatchObject({ anticipo_pct: 100, saldo_fecha: null });
});

test("100 % then an emptied field means the default 50 %: line, button, saldo date and the stored value follow it", async ({ page }) => {
  const grupo = `${PREFIJO} vaciado`;
  await page.goto("/panel/propuestas/nueva");
  await completar(page, grupo);
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("10000");
  await rapida(page, 100).click();
  await expect(page.locator("#p-saldo_fecha")).not.toBeVisible();
  await page.locator("#p-anticipo_pct").fill("");
  await expect(linea(page)).toHaveText("Anticipo $ 5,000 MXN · Saldo $ 5,000 MXN");
  await expect(rapida(page, 50)).toHaveAttribute("aria-pressed", "true");
  await expect(rapida(page, 100)).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#p-saldo_fecha")).toBeVisible();
  const res = await guardar(page, 200);
  expect((res.request().postDataJSON() as { anticipo_pct: unknown }).anticipo_pct).toBe("50");
  expect(filaDe(grupo)[0]).toMatchObject({ anticipo_pct: 50, saldo_fecha: null });
});

test("a total of 0 shows only the percentage line", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("concepto 1", { exact: true }).fill("Cortesía");
  await page.getByLabel("monto del concepto 1").fill("0");
  await expect(linea(page)).toHaveText("Anticipo 50 % del total");
});

test("an out-of-range percentage: 400 out_of_range, the field focused and invalid, the summary links 'anticipo (%)'", async ({ page }) => {
  const grupo = `${PREFIJO} fuera de rango`;
  await page.goto("/panel/propuestas/nueva");
  await completar(page, grupo);
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("10000");
  await page.locator("#p-anticipo_pct").fill("150");
  // The line keeps the last valid percentage; the server decides on submit.
  await expect(linea(page)).toHaveText("Anticipo $ 5,000 MXN · Saldo $ 5,000 MXN");
  const res = await guardar(page, 400);
  expect(await res.json()).toEqual({ error: "validation", fields: { anticipo_pct: "out_of_range" } });
  const campo = page.locator("#p-anticipo_pct");
  await expect(campo).toBeFocused();
  await expect(campo).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#p-anticipo_pct-error")).toHaveText("Fuera del rango permitido.");
  await expect(page.locator("[data-form-errors] [data-resumen]")).toHaveText("Revisa 1 dato:");
  await expect(page.locator("[data-form-errors] a[data-error-link]")).toHaveText(["anticipo (%)"]);
  await expect(page.locator("[data-propuesta-url]")).toHaveCount(0);
  expect(filaDe(grupo)).toEqual([]);
});

test("editorial look: no slider, icon or image; the pressed option is underlined, no box or shadow", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  const c = control(page);
  await expect(c.locator('input[type="range"], svg, img')).toHaveCount(0);
  const pulsado = rapida(page, 50);
  await expect(pulsado).toHaveCSS("text-decoration-line", "underline");
  await expect(pulsado).toHaveCSS("box-shadow", "none");
  await expect(pulsado).toHaveCSS("background-image", "none");
  await expect(pulsado).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(pulsado).toHaveCSS("border-top-width", "0px");
  await expect(pulsado).toHaveCSS("font-family", /Courier Prime/);
  await expect(pulsado).toHaveCSS("color", "rgb(42, 40, 41)");
  const otro = rapida(page, 30);
  await expect(otro).toHaveCSS("text-decoration-line", "none");
  await expect(otro).toHaveCSS("color", "rgb(93, 74, 80)");
  await expect(c.locator("legend")).toHaveText("anticipo");
  await expect(page.locator("#p-anticipo_pct")).toHaveAttribute("inputmode", "numeric");
});

test("axe (WCAG 2.1 A/AA): the form with the anticipo control, also with the saldo calendar open", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("10000");
  await rapida(page, 30).click();
  const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  const sinViolaciones = async () => {
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    expect(violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
  };
  await sinViolaciones();
  await abrirEnMes(page, "p-saldo_fecha", "2032-07");
  await sinViolaciones();
});
