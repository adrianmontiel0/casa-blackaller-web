// @not-prod-safe — submits inquiries (window 2032-04) that the Worker stores in the LOCAL :8787 D1, and deletes them.
// Change ajustes-formularios-fechas, task 2.3 (spec errores-formulario, public scenarios; design D-7,
// D-9). The shared form-error mechanism in the public InquiryForm, driven as a guest would against
// the real Worker on :8787 (P-07): field messages in the error colour (not alerts), the form's single
// role="alert" summary with links in document order, the first invalid field (document order)
// scrolled to and focused after each failed submit, the ARIA wiring, and the generic warning. The
// only fault injection is a forced 503 on /api/solicitud (an error path, never a success body).
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { queryLocal, ROOT } from "./integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);

const dict = (lang: string) => JSON.parse(readFileSync(path.join(ROOT, `src/i18n/${lang}.json`), "utf8"));
const es = dict("es");
const en = dict("en");
const ERROR_CLARO = "rgb(154, 59, 38)";
const ERROR_OSCURO = "rgb(227, 154, 127)";
const unique = (tag: string) => `e2e-errores-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

const limpiar = () => queryLocal("DELETE FROM solicitudes WHERE llegada LIKE '2032-04-%' AND correo LIKE 'e2e-errores-%';");
test.beforeAll(limpiar);
test.afterAll(limpiar);

/**
 * Opens `ruta` and waits until React has hydrated the inquiry form (its date field carries React's
 * props): a key press or click before that would hit the server HTML without handlers.
 */
async function abrir(page: Page, ruta: string) {
  await page.goto(ruta);
  await page.waitForFunction(() => {
    const campo = document.querySelector("input[data-campo-fecha]");
    return campo !== null && Object.keys(campo).some((k) => k.startsWith("__reactProps"));
  });
}

/** Every POST /api/solicitud the page sends. */
function posts(page: Page) {
  const lista: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/solicitud" && r.method() === "POST") lista.push(r.postData() ?? "");
  });
  return lista;
}

/** Picks the range in the calendar of the arrival field `llegadaId` (mouse, month by month). */
async function elegirRango(page: Page, llegadaId: string, desde: string, hasta: string, siguiente: string) {
  await page.locator(`#${llegadaId}`).click();
  const cal = page.locator(`#${llegadaId}-calendario`);
  await expect(cal).toBeVisible();
  const mes = desde.slice(0, 7);
  const boton = cal.getByRole("button", { name: siguiente, exact: true });
  for (let i = 0; i < 120 && !(await cal.locator(`[data-mes="${mes}"]`).isVisible()); i++) await boton.click();
  await cal.locator(`[data-fecha="${desde}"]`).click();
  await cal.locator(`[data-fecha="${hasta}"]`).click();
  await expect(cal).toBeHidden();
}

test("tierra: the first empty field on screen (llegada) is focused and in view; no POST", async ({ page }) => {
  const enviados = posts(page);
  await abrir(page, "/es/experiencias/tierra");
  const form = page.locator("#solicitar form");
  await form.getByRole("button", { name: es.form.solicitar }).click();
  const lle = form.locator("#x-lle");
  await expect(lle).toBeFocused();
  await expect(lle).toBeInViewport();
  await expect(form.locator("[data-form-errors] [data-resumen]")).toHaveText(es.form.resumen.faltanVarios.replace("{n}", "4"));
  await expect(form.locator("[data-form-errors] a[data-error-link]")).toHaveText([es.form.llegada, es.form.salida, es.form.nombre, es.form.correo]);
  // A repeated failed submit focuses the first invalid field again.
  await form.locator("#x-msg").click();
  await form.getByRole("button", { name: es.form.solicitar }).click();
  await expect(lle).toBeFocused();
  expect(enviados).toEqual([]);
});

test("/es/reservar submitted empty: error colour on the lines and messages, labels unchanged, ARIA wiring", async ({ page }) => {
  const enviados = posts(page);
  await abrir(page, "/es/reservar");
  const form = page.locator("form.fgrid");
  await form.getByRole("button", { name: es.form.enviar }).click();
  await expect(form.locator("#r-nom")).toBeFocused();
  for (const id of ["r-nom", "r-cor", "r-lle", "r-sal"]) {
    const campo = form.locator(`#${id}`);
    const msg = form.locator(`#${id}-error`);
    await expect(campo, id).toHaveAttribute("aria-invalid", "true");
    expect((await campo.getAttribute("aria-describedby"))!.split(" "), id).toContain(`${id}-error`);
    await expect(campo, id).toHaveCSS("border-bottom-color", ERROR_CLARO);
    await expect(msg, id).toHaveText(es.form.errors.required);
    await expect(msg, id).toHaveCSS("color", ERROR_CLARO);
    await expect(msg, id).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(msg, id).not.toHaveAttribute("role", "alert");
    await expect(form.locator(`label[for="${id}"]`), id).toHaveCSS("color", "rgb(42, 40, 41)");
  }
  // Optional and empty: valid, no error wiring.
  await expect(form.locator("#r-tel")).not.toHaveAttribute("aria-invalid", "true");
  expect((await form.locator("#r-tel").getAttribute("aria-describedby")) ?? "").not.toContain("r-tel-error");
  await expect(form.locator("#r-tel-error")).toHaveCount(0);
  // The date field keeps its format hint after the message id.
  await expect(form.locator("#r-lle")).toHaveAttribute("aria-describedby", "r-lle-error r-lle-formato");
  // One alert in the form: the summary, in the error colour.
  await expect(form.locator('[role="alert"]')).toHaveCount(1);
  const resumen = form.locator('[data-form-errors][role="alert"]');
  await expect(resumen.locator("[data-resumen]")).toHaveText(es.form.resumen.faltanVarios.replace("{n}", "4"));
  await expect(resumen.locator("[data-resumen]")).toHaveCSS("color", ERROR_CLARO);
  // Focused and invalid: the line keeps the error colour.
  await expect(form.locator("#r-nom")).toHaveCSS("border-bottom-color", ERROR_CLARO);
  expect(enviados).toEqual([]);
});

test("agua (dark section) submitted empty: the dark error colour", async ({ page }) => {
  await abrir(page, "/es/experiencias/agua");
  const form = page.locator("#solicitar form");
  await form.getByRole("button", { name: es.form.solicitar }).click();
  await expect(form.locator("#x-nom")).toHaveCSS("border-bottom-color", ERROR_OSCURO);
  await expect(form.locator("#x-nom-error")).toHaveCSS("color", ERROR_OSCURO);
  await expect(form.locator("#x-nom-error")).toHaveText(es.form.errors.required);
  await expect(form.locator("[data-form-errors] [data-resumen]")).toHaveCSS("color", ERROR_OSCURO);
});

test("mixed codes use Revisa: links correo, llegada, salida in order; a link focuses its field in place", async ({ page }) => {
  const enviados = posts(page);
  await abrir(page, "/es/reservar");
  const form = page.locator("form.fgrid");
  await form.getByLabel(es.form.nombre, { exact: true }).fill("Ana");
  await form.getByLabel(es.form.correo, { exact: true }).fill("no-es-correo");
  await form.getByRole("button", { name: es.form.enviar }).click();
  const resumen = form.locator("[data-form-errors]");
  await expect(resumen.locator("[data-resumen]")).toHaveText(es.form.resumen.revisarVarios.replace("{n}", "3"));
  const links = resumen.locator("a[data-error-link]");
  await expect(links).toHaveText([es.form.correo, es.form.llegada, es.form.salida]);
  expect(await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual(["#r-cor", "#r-lle", "#r-sal"]);
  await expect(form.locator("#r-cor-error")).toHaveText(es.form.errors.invalid);
  await expect(form.locator("#r-cor")).toBeFocused();
  const url = page.url();
  await links.filter({ hasText: es.form.salida }).click();
  await expect(form.locator("#r-sal")).toBeFocused();
  await expect(form.locator("#r-sal")).toBeInViewport();
  expect(page.url()).toBe(url);
  expect(enviados).toEqual([]);
});

test("English summary, then cleared on success and gracias", async ({ page }) => {
  await abrir(page, "/en/reservar");
  const form = page.locator("form.fgrid");
  const correo = unique("en");
  await elegirRango(page, "r-lle", "2032-04-03", "2032-04-06", en.form.fechas.mesSiguiente);
  await form.getByLabel(en.form.correo, { exact: true }).fill(correo);
  await form.getByRole("button", { name: en.form.enviar }).click();
  const resumen = form.locator("[data-form-errors]");
  await expect(resumen.locator("[data-resumen]")).toHaveText(en.form.resumen.faltanUno);
  await expect(resumen.locator("a[data-error-link]")).toHaveText([en.form.nombre]);
  await expect(form.locator("#r-nom")).toBeFocused();
  await expect(form.locator("#r-nom-error")).toHaveText(en.form.errors.required);

  await form.getByLabel(en.form.nombre, { exact: true }).fill("Ana Prueba");
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/api/solicitud" && r.request().method() === "POST", { timeout: 60_000 }),
    form.getByRole("button", { name: en.form.enviar }).click(),
  ]);
  expect(res.status()).toBe(200);
  await expect(page).toHaveURL(/\/en\/gracias\?id=[A-Za-z0-9_-]{21}$/, { timeout: 60_000 });
  await expect(page.locator("[data-form-errors]")).toHaveCount(0);
  expect(queryLocal(`SELECT llegada, salida, idioma FROM solicitudes WHERE correo = '${correo}'`)).toEqual([
    { llegada: "2032-04-03", salida: "2032-04-06", idioma: "en" },
  ]);
});

test("a server failure: the generic warning in the form's single alert, in the error colour, values kept", async ({ page }) => {
  // A forced 503 (an error path); the summary is cleared when the generic warning replaces it.
  await page.route("**/api/solicitud", (route) => route.fulfill({ status: 503, json: { error: "unavailable" } }));
  await abrir(page, "/es/reservar");
  const form = page.locator("form.fgrid");
  const correo = unique("503");
  await form.getByLabel(es.form.nombre, { exact: true }).fill("Ana Prueba");
  await form.getByLabel(es.form.correo, { exact: true }).fill(correo);
  await form.getByLabel(es.form.llegada, { exact: true }).fill("2032-04-03");
  await form.getByLabel(es.form.salida, { exact: true }).fill("2032-04-06");
  await form.getByRole("button", { name: es.form.enviar }).click();
  const aviso = form.locator('[data-form-errors][role="alert"] [data-form-error]');
  await expect(aviso).toHaveText(es.form.errors.generic, { timeout: 60_000 });
  await expect(aviso).toHaveCSS("color", ERROR_CLARO);
  await expect(form.locator('[role="alert"]')).toHaveCount(1);
  await expect(form.locator("[data-resumen]")).toHaveCount(0);
  await expect(form.locator('[aria-invalid="true"]')).toHaveCount(0);
  await expect(form.getByLabel(es.form.correo, { exact: true })).toHaveValue(correo);
  await expect(form.getByLabel(es.form.llegada, { exact: true })).toHaveValue("2032-04-03");
});
