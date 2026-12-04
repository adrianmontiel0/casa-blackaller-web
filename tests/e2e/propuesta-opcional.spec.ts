// @not-prod-safe — saves, duplicates and edits proposals in the LOCAL :8787 D1 (dev bypass) and deletes only its own rows (window 2032-08).
// propuesta-contenido-opcional (change propuesta-documento-anticipo, task 3.1; design D-1): the panel
// scenarios — a new proposal saved with zero days and empty incluye, adding then removing the last
// day with its focus moves, a stored NULL itinerary opening with zero days, and the duplicate of an
// empty-content proposal. Real clicks against the real Worker on :8787 (P-07), D1 read by queryLocal.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { todayInMazatlan } from "../../src/lib/fechas.ts";
import { queryLocal } from "./integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const PREFIJO = "Prueba opcional";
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

async function guardar(page: Page, ruta: RegExp) {
  const [res] = await Promise.all([
    page.waitForResponse((x) => ruta.test(new URL(x.url()).pathname) && x.request().method() === "POST"),
    page.getByRole("button", { name: "Guardar", exact: true }).click(),
  ]);
  return res;
}

const filaDe = (grupo: string) => queryLocal(`SELECT id, itinerario, incluye, no_incluye FROM propuestas WHERE grupo = '${grupo}' ORDER BY id`);
let idGuardada = 0;

test("a new proposal is saved with zero days and empty incluye / no incluye", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/panel/propuestas/nueva");
  await expect(page.getByLabel("título del día 1")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Agregar día" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Quitar día/ })).toHaveCount(0);
  await page.getByLabel("grupo").fill(PREFIJO);
  const rango = await abrirEnMes(page, "p-llegada", "2032-08");
  await dia(rango, "2032-08-03").click();
  await dia(rango, "2032-08-06").click();
  await expect(page.locator("#p-llegada")).toHaveValue("2032-08-03");
  await expect(page.locator("#p-salida")).toHaveValue("2032-08-06");
  await page.getByLabel("personas").fill("2");
  const vigencia = await abrirEnMes(page, "p-vigente_hasta", "2032-07");
  await dia(vigencia, "2032-07-31").click();
  await expect(page.locator("#p-vigente_hasta")).toHaveValue("2032-07-31");
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("1000");
  await expect(page.getByLabel("incluye", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("no incluye")).toHaveValue("");
  const res = await guardar(page, /^\/panel\/propuestas\/crear$/);
  expect(res.status()).toBe(200);
  await expect(page.locator("[data-propuesta-url]")).toBeVisible();
  const filas = filaDe(PREFIJO);
  expect(filas).toHaveLength(1);
  expect(filas[0]).toMatchObject({ itinerario: "[]", incluye: null, no_incluye: null });
  idGuardada = Number(filas[0]?.["id"]);
});

test("Agregar día focuses the new title; Quitar día 1 removes the last day, focuses Agregar día; the save stores []", async ({ page }) => {
  await page.goto(`/panel/propuestas/${idGuardada}/editar`);
  await expect(page.getByLabel("título del día 1")).toHaveCount(0);
  const agregar = page.getByRole("button", { name: "Agregar día" });
  await agregar.click();
  await expect(page.getByLabel("título del día 1")).toBeFocused();
  await page.getByLabel("título del día 1").fill("Llegada");
  // The only day has its own remove button too.
  await page.getByRole("button", { name: "Quitar día 1" }).click();
  await expect(page.getByLabel("título del día 1")).toHaveCount(0);
  await expect(agregar).toBeFocused();
  const res = await guardar(page, new RegExp(`^/panel/propuestas/${idGuardada}$`));
  expect(res.status()).toBe(200);
  await expect(page.locator("[data-propuesta-url]")).toBeVisible();
  expect(filaDe(PREFIJO)[0]).toMatchObject({ itinerario: "[]" });
});

test("a titled day without text saves; removing day 1 of two renumbers the rest", async ({ page }) => {
  await page.goto(`/panel/propuestas/${idGuardada}/editar`);
  const agregar = page.getByRole("button", { name: "Agregar día" });
  await agregar.click();
  await page.getByLabel("título del día 1").fill("Llegada");
  await agregar.click();
  await expect(page.getByLabel("título del día 2")).toBeFocused();
  await page.getByLabel("título del día 2").fill("Mar abierto");
  await page.getByRole("button", { name: "Quitar día 1" }).click();
  await expect(agregar).toBeFocused();
  await expect(page.getByLabel("título del día 1")).toHaveValue("Mar abierto");
  await expect(page.getByLabel("título del día 2")).toHaveCount(0);
  expect((await guardar(page, new RegExp(`^/panel/propuestas/${idGuardada}$`))).status()).toBe(200);
  expect(JSON.parse(String(filaDe(PREFIJO)[0]?.["itinerario"]))).toEqual([{ titulo: "Mar abierto", texto: "" }]);
});

test("a stored proposal whose itinerary is NULL opens with zero days", async ({ page }) => {
  // Test data setup: the stored row of the scenario (a pre-item-4 proposal without itinerary).
  queryLocal(`UPDATE propuestas SET itinerario = NULL WHERE id = ${idGuardada}`);
  await page.goto(`/panel/propuestas/${idGuardada}/editar`);
  await expect(page.locator("#p-grupo")).toHaveValue(PREFIJO);
  await expect(page.locator('[id^="p-itinerario-"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Agregar día" })).toBeVisible();
});

test("Duplicar of an empty-content proposal copies [] / NULL and the copy's edit form has zero days", async ({ page }) => {
  // Back to the stored shape of the scenario: itinerario '[]', incluye NULL.
  queryLocal(`UPDATE propuestas SET itinerario = '[]', incluye = NULL, no_incluye = NULL WHERE id = ${idGuardada}`);
  const slug = String(queryLocal(`SELECT slug FROM propuestas WHERE id = ${idGuardada}`)[0]?.["slug"]);
  await page.goto("/panel/propuestas");
  const [res] = await Promise.all([
    page.waitForResponse((x) => x.url().endsWith(`/panel/propuestas/${idGuardada}/duplicar`) && x.request().method() === "POST"),
    page.locator(`[data-propuesta="${slug}"]`).getByRole("button", { name: "Duplicar" }).click(),
  ]);
  expect(res.status()).toBe(200);
  const copia = Number(((await res.json()) as { id: number }).id);
  await expect(page).toHaveURL(new RegExp(`/panel/propuestas/${copia}/editar$`));
  await expect(page.locator("#p-grupo")).toHaveValue(PREFIJO);
  await expect(page.locator('[id^="p-itinerario-"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Agregar día" })).toBeVisible();
  expect(queryLocal(`SELECT itinerario, incluye, no_incluye FROM propuestas WHERE id = ${copia}`)).toEqual([{ itinerario: "[]", incluye: null, no_incluye: null }]);
});
