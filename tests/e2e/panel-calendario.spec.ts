// @not-prod-safe — creates, edits and deletes manual blocks and seeds Airbnb / proposal rows in the LOCAL D1 (dev bypass); deletes only its own 2031-03 rows.
// R09-D1..D4 / task adm-5.2 (design D-2, D-7, D-13, D-15 item 1, D-17): /panel/calendario through the
// UI only. The ONLY spec file using 2031-03: every row action is scoped to its own row and every
// whole-grid assertion to [data-mes="2031-03"] (the page also renders April and May). The
// expired-session case only READS the :8788 prod-sim D1 (its guard refuses the write; D-15).
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { todayInMazatlan } from "../../src/lib/validation/propuesta.ts";
import { PROD, queryLocal, queryProdSim } from "./integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(60_000);

const URL_MES = "/panel/calendario?mes=2031-03";
const NOTA = "Renta WhatsApp – familia López";
const AVISO = "Atención: estas fechas se empalman con otro bloqueo del calendario. El bloqueo se guardó; revisa las fechas.";
const ECO =
  "Airbnb vuelve a leer este calendario solo cada pocas horas: las noches que liberes aquí quedan libres en el sitio de inmediato, pero pueden seguir bloqueadas en Airbnb hasta entonces.";
const ERROR_RED = "No se pudo confirmar que el cambio se guardara. Revisa tu conexión y recarga la página para ver el estado real.";
const SESION_CADUCADA = "Tu sesión del panel caducó y este cambio no se guardó. Recarga la página e inicia sesión de nuevo.";

function limpiar() {
  queryLocal("DELETE FROM bloqueos WHERE llegada LIKE '2031-03-%'");
  queryLocal("DELETE FROM liberaciones WHERE llegada LIKE '2031-03-%'");
}
test.beforeAll(limpiar);
test.afterEach(limpiar);
test.afterAll(limpiar);

const noche = (page: Page, fecha: string) => page.locator(`[data-mes="2031-03"] [data-fecha="${fecha}"]`);
const manuales = (page: Page) => page.locator("ul[data-bloqueos-manuales]");
const ahora = () => queryLocal("SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now') AS t")[0]?.["t"] as string;
const filasMarzo = () => queryLocal("SELECT origen, llegada, salida, nota FROM bloqueos WHERE llegada LIKE '2031-03-%' ORDER BY llegada, id");

async function crear(page: Page, llegada: string, salida: string, nota = "") {
  const form = page.locator("form[data-nuevo-bloqueo]");
  await form.getByLabel("llegada").fill(llegada);
  await form.getByLabel("salida").fill(salida);
  await form.getByLabel("nota (solo la ves tú)").fill(nota);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/panel/calendario/bloqueos") && r.request().method() === "POST"),
    form.getByRole("button", { name: "Bloquear fechas" }).click(),
  ]);
  return { form, res };
}
async function nochesOcupadas(page: Page, origen: string, desde: number, hasta: number) {
  for (let d = desde; d <= hasta; d++) await expect(noche(page, `2031-03-${String(d).padStart(2, "0")}`)).toHaveAttribute("data-origen", new RegExp(`\\b${origen}\\b`));
}
async function nochesLibres(page: Page, desde: number, hasta: number) {
  for (let d = desde; d <= hasta; d++) await expect(noche(page, `2031-03-${String(d).padStart(2, "0")}`)).not.toHaveAttribute("data-origen", /.*/);
}

test("R09-D1: a manual block 2031-03-10..14 with a note fills nights 10–13; the departure day stays free", async ({ page }) => {
  await page.goto(URL_MES);
  await expect(page.locator("nav[aria-label='Panel'] a[aria-current='page']")).toHaveText("Calendario");
  await expect(page.locator("[data-mes]").first()).toHaveAttribute("data-mes", "2031-03");
  await expect(page.getByRole("heading", { name: "marzo 2031" })).toBeVisible();
  const { form, res } = await crear(page, "2031-03-10", "2031-03-14", NOTA);
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ empalme: false });
  await expect(form.getByRole("status")).toHaveText("Bloqueo guardado.");
  await expect(form.getByText(AVISO)).toHaveCount(0);
  const row = manuales(page).locator('li[data-llegada="2031-03-10"]');
  await expect(row).toHaveAttribute("data-salida", "2031-03-14");
  await expect(row).toContainText("2031-03-10 → 2031-03-14");
  await expect(row.getByText(NOTA)).toBeVisible();
  await nochesOcupadas(page, "manual", 10, 13);
  await nochesLibres(page, 14, 14);
  expect(filasMarzo()).toEqual([{ origen: "manual", llegada: "2031-03-10", salida: "2031-03-14", nota: NOTA }]);
  // Typed values are cleared only after the 2xx.
  await expect(form.getByLabel("llegada")).toHaveValue("");
});

test("R09-D2: no time-zone shift from a UTC+14 or a UTC−12 browser", async ({ browser, baseURL }) => {
  for (const timezoneId of ["Pacific/Kiritimati", "Etc/GMT+12"]) {
    const context = await browser.newContext({ baseURL, timezoneId, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe(timezoneId);
    await page.goto(URL_MES);
    const { res } = await crear(page, "2031-03-10", "2031-03-14");
    expect(res.status()).toBe(200);
    await expect(manuales(page).locator('li[data-llegada="2031-03-10"]')).toHaveAttribute("data-salida", "2031-03-14");
    expect(queryLocal("SELECT llegada, salida FROM bloqueos WHERE llegada LIKE '2031-03-%'")).toEqual([{ llegada: "2031-03-10", salida: "2031-03-14" }]);
    await nochesOcupadas(page, "manual", 10, 13);
    await nochesLibres(page, 14, 14);
    await nochesLibres(page, 9, 9);
    await context.close();
    limpiar();
  }
});

test("R09-D3: an inverted range is refused under salida and nothing is written", async ({ page }) => {
  await page.goto(URL_MES);
  const { form, res } = await crear(page, "2031-03-14", "2031-03-10", "x");
  expect(res.status()).toBe(400);
  expect((await res.json()).fields).toMatchObject({ salida: "after_llegada" });
  await expect(form.locator("#nb-salida-error")).toHaveText("La salida debe ser posterior a la llegada.");
  await expect(form.getByLabel("salida")).toHaveAttribute("aria-invalid", "true");
  // Shared error mechanism (change ajustes-formularios-fechas D-7): one summary alert with its link,
  // the message in the error colour without a role, the field focused.
  await expect(form.locator("#nb-salida-error")).not.toHaveAttribute("role", /.*/);
  await expect(form.locator("#nb-salida-error")).toHaveCSS("color", "rgb(154, 59, 38)");
  await expect(form.getByRole("alert")).toHaveCount(1);
  await expect(form.locator("[data-form-errors] [data-resumen]")).toHaveText("Revisa 1 dato:");
  await expect(form.locator("[data-form-errors] a[data-error-link]")).toHaveText(["salida"]);
  await expect(form.getByLabel("salida")).toBeFocused();
  await expect(form.getByLabel("llegada")).toHaveValue("2031-03-14");
  await expect(form.getByLabel("salida")).toHaveValue("2031-03-10");
  expect(filasMarzo()).toEqual([]);
});

test("R09-D3: an overlapping block is saved with the overlap warning", async ({ page }) => {
  await page.goto(URL_MES);
  expect((await crear(page, "2031-03-10", "2031-03-14")).res.status()).toBe(200);
  await expect(manuales(page).locator('li[data-llegada="2031-03-10"]')).toBeVisible();
  const { form, res } = await crear(page, "2031-03-12", "2031-03-16");
  expect(await res.json()).toMatchObject({ empalme: true });
  await expect(form.locator("[data-aviso-empalme]")).toHaveText(AVISO);
  await expect(manuales(page).locator('li[data-llegada="2031-03-12"]')).toHaveAttribute("data-salida", "2031-03-16");
  expect(filasMarzo().map((r) => [r.llegada, r.salida])).toEqual([
    ["2031-03-10", "2031-03-14"],
    ["2031-03-12", "2031-03-16"],
  ]);
});

test("R09-D3: Edit and delete a manual block — salida 2031-03-14 → 2031-03-15 makes night 14 manual, then the two-step delete removes the same id", async ({ page }) => {
  // calendario-bloqueos spec, "Edit and delete a manual block" (coverage-map R09-D3 playwright_flow).
  await page.goto(URL_MES);
  expect((await crear(page, "2031-03-10", "2031-03-14", NOTA)).res.status()).toBe(200);
  const row = manuales(page).locator('li[data-llegada="2031-03-10"]');
  await expect(row).toHaveAttribute("data-salida", "2031-03-14");
  await nochesLibres(page, 14, 14);
  const id = String(queryLocal("SELECT id FROM bloqueos WHERE origen = 'manual' AND llegada = '2031-03-10'")[0]?.["id"]);
  await expect(row).toHaveAttribute("data-bloqueo-id", id);

  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar" });
  await expect(edit.getByLabel("salida")).toHaveValue("2031-03-14");
  await edit.getByLabel("salida").fill("2031-03-15");
  const [guardado] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/calendario/bloqueos/${id}`)),
    edit.getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(guardado.status()).toBe(200);
  expect(await guardado.json()).toEqual({ id: Number(id), empalme: false });
  await expect(row.getByRole("form", { name: "Editar" })).toHaveCount(0);
  await expect(row).toHaveAttribute("data-salida", "2031-03-15");
  await expect(row).toContainText("2031-03-10 → 2031-03-15");
  await nochesOcupadas(page, "manual", 10, 14);
  await nochesLibres(page, 15, 15);
  expect(filasMarzo()).toEqual([{ origen: "manual", llegada: "2031-03-10", salida: "2031-03-15", nota: NOTA }]);

  await row.getByRole("button", { name: "Borrar" }).click();
  const [borrado] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/calendario/bloqueos/${id}`) && r.request().method() === "DELETE"),
    row.getByRole("button", { name: "Confirmar borrado" }).click(),
  ]);
  expect(borrado.status()).toBe(200);
  await expect(page.locator(`li[data-bloqueo-id="${id}"]`)).toHaveCount(0);
  await expect(page.locator('[data-mes="2031-03"] [data-origen~="manual"]')).toHaveCount(0);
  expect(queryLocal(`SELECT id FROM bloqueos WHERE id = ${id}`)).toEqual([]);
  expect(filasMarzo()).toEqual([]);
});

test("R09-D4: editing a lone block 2031-03-01..03 to salida 2031-03-04 answers empalme:false, no warning", async ({ page }) => {
  await page.goto(URL_MES);
  expect((await crear(page, "2031-03-01", "2031-03-03", "Mantenimiento")).res.status()).toBe(200);
  const row = manuales(page).locator('li[data-llegada="2031-03-01"]');
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar" });
  await expect(edit.getByLabel("salida")).toHaveValue("2031-03-03");
  await edit.getByLabel("salida").fill("2031-03-04");
  const id = String(queryLocal("SELECT id FROM bloqueos WHERE llegada = '2031-03-01'")[0]?.["id"]);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/calendario/bloqueos/${id}`)),
    edit.getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ id: Number(id), empalme: false });
  await expect(page.locator(`li[data-bloqueo-id="${id}"]`)).toHaveAttribute("data-salida", "2031-03-04");
  await expect(page.getByText(AVISO)).toHaveCount(0);
  await nochesOcupadas(page, "manual", 1, 3);
  await nochesLibres(page, 4, 4);
  expect(filasMarzo()).toEqual([{ origen: "manual", llegada: "2031-03-01", salida: "2031-03-04", nota: "Mantenimiento" }]);
});

test("R09-D4: moving a block onto an Airbnb not-available night answers empalme:true and the row shows the warning", async ({ page }) => {
  // calendario-bloqueos spec, "Moving a block onto a genuine Airbnb not-available night warns".
  const t = ahora();
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-03-05', '2031-03-07', 'empalme-marzo@airbnb', 'no_disponible', '${t}', '${t}')`,
  );
  await page.goto(URL_MES);
  const creado = await crear(page, "2031-03-01", "2031-03-03");
  expect(await creado.res.json()).toMatchObject({ empalme: false });
  await expect(creado.form.locator("[data-aviso-empalme]")).toHaveCount(0);
  const id = String(queryLocal("SELECT id FROM bloqueos WHERE origen = 'manual' AND llegada = '2031-03-01'")[0]?.["id"]);
  const row = page.locator(`li[data-bloqueo-id="${id}"]`);
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar" });
  await edit.getByLabel("salida").fill("2031-03-06");
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/calendario/bloqueos/${id}`)),
    edit.getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ id: Number(id), empalme: true });
  await expect(row).toHaveAttribute("data-salida", "2031-03-06");
  await expect(row.getByRole("form", { name: "Editar" })).toHaveCount(0);
  await expect(row.locator("[data-aviso-empalme]")).toHaveText(AVISO);
  // The warning is the edited row's own, not the create form's.
  await expect(page.locator("form[data-nuevo-bloqueo] [data-aviso-empalme]")).toHaveCount(0);
  await nochesOcupadas(page, "manual", 1, 5);
  await nochesOcupadas(page, "airbnb", 5, 6);
  expect(filasMarzo().filter((r) => r.origen === "manual")).toEqual([{ origen: "manual", llegada: "2031-03-01", salida: "2031-03-06", nota: null }]);
  // Opening the editor again and cancelling clears the warning of the previous save.
  await row.getByRole("button", { name: "Editar" }).click();
  await row.getByRole("form", { name: "Editar" }).getByRole("button", { name: "Cancelar" }).click();
  await expect(row.getByRole("button", { name: "Editar" })).toBeVisible();
  await expect(row.locator("[data-aviso-empalme]")).toHaveCount(0);
});

test("R09-D4: a note-only edit of an echoed block saves the note in its own row with no overlap warning; the echo stays", async ({ page }) => {
  // calendario-bloqueos spec, "Note-only edit of an echoed block shows no warning".
  const t = ahora();
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2031-03-01', '2031-03-03', 'Mantenimiento', '${t}', '${t}')`,
  );
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-03-01', '2031-03-03', 'eco-nota-marzo@airbnb', 'no_disponible', '${t}', '${t}')`,
  );
  const id = String(queryLocal("SELECT id FROM bloqueos WHERE origen = 'manual' AND llegada = '2031-03-01'")[0]?.["id"]);
  await page.goto(URL_MES);
  const row = page.locator(`li[data-bloqueo-id="${id}"]`);
  await expect(row.getByText("Mantenimiento")).toBeVisible();
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar" });
  await expect(edit.getByLabel("llegada")).toHaveValue("2031-03-01");
  await expect(edit.getByLabel("salida")).toHaveValue("2031-03-03");
  await expect(edit.getByLabel("nota (solo la ves tú)")).toHaveValue("Mantenimiento");
  await edit.getByLabel("nota (solo la ves tú)").fill(NOTA);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/calendario/bloqueos/${id}`)),
    edit.getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(res.status()).toBe(200);
  expect(JSON.parse(res.request().postData() ?? "{}")).toEqual({ llegada: "2031-03-01", salida: "2031-03-03", nota: NOTA });
  expect(await res.json()).toEqual({ id: Number(id), empalme: false });
  await expect(row.getByRole("form", { name: "Editar" })).toHaveCount(0);
  await expect(row.getByText(NOTA)).toBeVisible();
  await expect(row.getByText("Mantenimiento")).toHaveCount(0);
  await expect(row).toContainText("2031-03-01 → 2031-03-03");
  await expect(row.locator("[data-aviso-empalme]")).toHaveCount(0);
  await expect(page.getByText(AVISO)).toHaveCount(0);
  await nochesOcupadas(page, "manual", 1, 2);
  await nochesOcupadas(page, "airbnb", 1, 2);
  expect(filasMarzo()).toEqual([
    { origen: "manual", llegada: "2031-03-01", salida: "2031-03-03", nota: NOTA },
    { origen: "airbnb", llegada: "2031-03-01", salida: "2031-03-03", nota: null },
  ]);
  expect(queryLocal("SELECT llegada FROM liberaciones WHERE llegada LIKE '2031-03-%'")).toEqual([]);
});

test("R09-D4: editing llegada and nota together moves the block's first night and replaces its note", async ({ page }) => {
  await page.goto(URL_MES);
  expect((await crear(page, "2031-03-10", "2031-03-14", "Mantenimiento")).res.status()).toBe(200);
  const id = String(queryLocal("SELECT id FROM bloqueos WHERE origen = 'manual' AND llegada = '2031-03-10'")[0]?.["id"]);
  const row = page.locator(`li[data-bloqueo-id="${id}"]`);
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar" });
  await edit.getByLabel("llegada").fill("2031-03-11");
  await edit.getByLabel("nota (solo la ves tú)").fill(NOTA);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/calendario/bloqueos/${id}`)),
    edit.getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(res.status()).toBe(200);
  expect(JSON.parse(res.request().postData() ?? "{}")).toEqual({ llegada: "2031-03-11", salida: "2031-03-14", nota: NOTA });
  expect(await res.json()).toEqual({ id: Number(id), empalme: false });
  await expect(row).toHaveAttribute("data-llegada", "2031-03-11");
  await expect(row).toHaveAttribute("data-salida", "2031-03-14");
  await expect(row).toContainText("2031-03-11 → 2031-03-14");
  await expect(row.getByText(NOTA)).toBeVisible();
  await expect(row.getByText("Mantenimiento")).toHaveCount(0);
  await expect(page.getByText(AVISO)).toHaveCount(0);
  await nochesLibres(page, 10, 10);
  await nochesOcupadas(page, "manual", 11, 13);
  await nochesLibres(page, 14, 14);
  expect(filasMarzo()).toEqual([{ origen: "manual", llegada: "2031-03-11", salida: "2031-03-14", nota: NOTA }]);
});

test("R09-D4: the two-step delete frees the nights", async ({ page }) => {
  await page.goto(URL_MES);
  expect((await crear(page, "2031-03-10", "2031-03-14", NOTA)).res.status()).toBe(200);
  const row = manuales(page).locator('li[data-llegada="2031-03-10"]');
  await row.getByRole("button", { name: "Borrar" }).click();
  await expect(row.getByRole("button", { name: "Confirmar borrado" })).toBeVisible();
  expect(filasMarzo()).toHaveLength(1);
  await row.getByRole("button", { name: "Confirmar borrado" }).click();
  await expect(manuales(page).locator('li[data-llegada="2031-03-10"]')).toHaveCount(0);
  await nochesLibres(page, 10, 13);
  expect(filasMarzo()).toEqual([]);
});

test("Mes siguiente / Mes anterior move the three-month window; Cancelar leaves a block untouched", async ({ page }) => {
  await page.goto(URL_MES);
  await page.getByRole("link", { name: "Mes siguiente" }).click();
  await expect(page).toHaveURL(/\/panel\/calendario\?mes=2031-04$/);
  await expect(page.locator("[data-mes]")).toHaveCount(3);
  await expect(page.locator("[data-mes]").first()).toHaveAttribute("data-mes", "2031-04");
  await expect(page.locator("[data-mes]").last()).toHaveAttribute("data-mes", "2031-06");
  await page.getByRole("link", { name: "Mes anterior" }).click();
  await expect(page).toHaveURL(/\/panel\/calendario\?mes=2031-03$/);
  await expect(page.locator("[data-mes]").first()).toHaveAttribute("data-mes", "2031-03");

  expect((await crear(page, "2031-03-10", "2031-03-14", NOTA)).res.status()).toBe(200);
  const row = manuales(page).locator('li[data-llegada="2031-03-10"]');
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar" });
  await edit.getByLabel("salida").fill("2031-03-20");
  let peticiones = 0;
  page.on("request", (r) => r.url().includes("/panel/calendario/bloqueos/") && peticiones++);
  await edit.getByRole("button", { name: "Cancelar" }).click();
  await expect(row.getByRole("form", { name: "Editar" })).toHaveCount(0);
  await expect(row).toContainText("2031-03-10 → 2031-03-14");
  await row.getByRole("button", { name: "Borrar" }).click();
  await row.getByRole("button", { name: "Cancelar" }).click();
  await expect(row.getByRole("button", { name: "Confirmar borrado" })).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Borrar" })).toBeVisible();
  expect(peticiones).toBe(0);
  expect(filasMarzo()).toEqual([{ origen: "manual", llegada: "2031-03-10", salida: "2031-03-14", nota: NOTA }]);
});

test("malformed, out-of-range and repeated ?mes= show the current America/Mazatlan month with 200", async ({ page }) => {
  const actual = todayInMazatlan(new Date()).slice(0, 7);
  for (const q of ["?mes=abc", "?mes=2031-13", "?mes=2031-03&mes=2031-04"]) {
    const res = await page.goto(`/panel/calendario${q}`);
    expect(res?.status(), q).toBe(200);
    const primero = page.locator("[data-mes]").first();
    await expect(primero, q).toHaveAttribute("data-mes", actual);
    await expect(primero.locator("[data-fecha]").first(), q).toHaveAttribute("data-fecha", `${actual}-01`);
  }
});

test("SQL-seeded Airbnb and proposal rows show on the grid and in the read-only list", async ({ page }) => {
  const t = ahora();
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-03-25', '2031-03-28', 'prueba-marzo@airbnb', 'reserva', '${t}', '${t}')`,
  );
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en) VALUES ('propuesta', '2031-03-28', '2031-03-31', 2031033, '${t}', '${t}')`,
  );
  await page.goto(URL_MES);
  await nochesOcupadas(page, "airbnb", 25, 27);
  await nochesOcupadas(page, "propuesta", 28, 30);
  await nochesLibres(page, 31, 31);
  const lectura = page.locator("ul[data-bloqueos-solo-lectura]");
  // Each read-only row is located by its data-bloqueo-id, read from D1.
  const idDe = (origen: string) => String(queryLocal(`SELECT id FROM bloqueos WHERE origen = '${origen}' AND llegada LIKE '2031-03-%'`)[0]?.["id"]);
  const airbnb = lectura.locator(`li[data-bloqueo-id="${idDe("airbnb")}"]`);
  const propuesta = lectura.locator(`li[data-bloqueo-id="${idDe("propuesta")}"]`);
  await expect(airbnb).toHaveAttribute("data-llegada", "2031-03-25");
  await expect(propuesta).toHaveAttribute("data-llegada", "2031-03-28");
  await expect(airbnb).toContainText("Airbnb · reservada");
  await expect(propuesta).toContainText("Propuesta confirmada");
  await expect(airbnb.getByRole("button")).toHaveCount(0);
  await expect(propuesta.getByRole("button")).toHaveCount(0);
  for (const fila of [airbnb, propuesta]) for (const name of ["Editar", "Borrar"]) await expect(fila.getByRole("button", { name })).toHaveCount(0);
  await expect(manuales(page).locator('li[data-llegada="2031-03-25"]')).toHaveCount(0);
  const leyenda = page.locator("[data-leyenda]");
  for (const label of ["Manual", "Airbnb", "Propuesta confirmada", "Libre"]) await expect(leyenda.getByText(label, { exact: true })).toBeVisible();
  await expect(page.locator('[data-mes="2031-03"]').locator("img, svg")).toHaveCount(0);
});

test("D-17: deleting a manual block whose Airbnb echo is stored frees its nights at once and records the release", async ({ page }) => {
  const t = ahora();
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2031-03-20', '2031-03-24', 'Eco de prueba', '${t}', '${t}')`,
  );
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, uid, tipo_airbnb, creado_en, actualizado_en) VALUES ('airbnb', '2031-03-20', '2031-03-24', 'eco-marzo@airbnb', 'no_disponible', '${t}', '${t}')`,
  );
  const id = String(queryLocal("SELECT id FROM bloqueos WHERE origen = 'manual' AND llegada = '2031-03-20'")[0]?.["id"]);
  await page.goto(URL_MES);
  await nochesOcupadas(page, "manual", 20, 23);
  await nochesOcupadas(page, "airbnb", 20, 23);
  const row = page.locator(`li[data-bloqueo-id="${id}"]`);
  await expect(row).toHaveAttribute("data-llegada", "2031-03-20");
  await row.getByRole("button", { name: "Borrar" }).click();
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/calendario/bloqueos/${id}`) && r.request().method() === "DELETE"),
    row.getByRole("button", { name: "Confirmar borrado" }).click(),
  ]);
  expect(res.status()).toBe(200);
  await expect(page.locator(`li[data-bloqueo-id="${id}"]`)).toHaveCount(0);
  await nochesLibres(page, 20, 23);
  expect(queryLocal("SELECT id FROM bloqueos WHERE llegada < '2031-03-24' AND salida > '2031-03-20'")).toEqual([]);
  expect(queryLocal("SELECT llegada, salida FROM liberaciones WHERE llegada LIKE '2031-03-%'")).toEqual([{ llegada: "2031-03-20", salida: "2031-03-24" }]);
  await expect(page.locator("[data-eco-nota]")).toHaveText(ECO);
});

test("a save that fails at the network level shows comun.errorRed, keeps the typed values and writes nothing", async ({ page }) => {
  await page.goto(URL_MES);
  // Fault injection only: the request never reaches the Worker; no response is fabricated.
  await page.route("**/panel/calendario/bloqueos", (route) => (route.request().method() === "POST" ? route.abort("failed") : route.continue()));
  const form = page.locator("form[data-nuevo-bloqueo]");
  await form.getByLabel("llegada").fill("2031-03-05");
  await form.getByLabel("salida").fill("2031-03-07");
  await form.getByLabel("nota (solo la ves tú)").fill("Sin red");
  await form.getByRole("button", { name: "Bloquear fechas" }).click();
  await expect(form.getByRole("alert")).toHaveText(ERROR_RED);
  await expect(form.getByLabel("llegada")).toHaveValue("2031-03-05");
  await expect(form.getByLabel("salida")).toHaveValue("2031-03-07");
  await expect(form.getByLabel("nota (solo la ves tú)")).toHaveValue("Sin red");
  await expect(page.getByText(AVISO)).toHaveCount(0);
  await expect(form.getByText("Bloqueo guardado.")).toHaveCount(0);
  expect(queryLocal("SELECT id FROM bloqueos WHERE llegada = '2031-03-05'")).toEqual([]);
});

test("an expired session (a real 401 from the Access guard) shows comun.sesionCaducada, keeps the typed values and writes nothing", async ({ page }) => {
  await page.goto(URL_MES);
  // No fabricated response: the POST is sent on, unchanged, to the :8788 production simulation, whose
  // real Access guard refuses it (no Cloudflare Access JWT, dev bypass inert) with a genuine 401.
  await page.route("**/panel/calendario/bloqueos", (route) =>
    route.request().method() === "POST" ? route.continue({ url: `${PROD}/panel/calendario/bloqueos` }) : route.continue(),
  );
  const form = page.locator("form[data-nuevo-bloqueo]");
  await form.getByLabel("llegada").fill("2031-03-05");
  await form.getByLabel("salida").fill("2031-03-07");
  await form.getByLabel("nota (solo la ves tú)").fill("Sesión caducada");
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.url().endsWith("/panel/calendario/bloqueos")),
    form.getByRole("button", { name: "Bloquear fechas" }).click(),
  ]);
  expect(res.status()).toBe(401);
  await expect(form.getByRole("alert")).toHaveText(SESION_CADUCADA);
  await expect(form.getByText(ERROR_RED)).toHaveCount(0);
  await expect(form.getByText("No se pudo guardar el cambio. Revisa los datos e inténtalo de nuevo.")).toHaveCount(0);
  await expect(form.getByLabel("llegada")).toHaveValue("2031-03-05");
  await expect(form.getByLabel("salida")).toHaveValue("2031-03-07");
  await expect(form.getByLabel("nota (solo la ves tú)")).toHaveValue("Sesión caducada");
  await expect(form.getByText("Bloqueo guardado.")).toHaveCount(0);
  await expect(page.getByText(AVISO)).toHaveCount(0);
  await expect(manuales(page)).toHaveCount(0);
  expect(queryLocal("SELECT id FROM bloqueos WHERE llegada = '2031-03-05'")).toEqual([]);
  expect(queryProdSim("SELECT id FROM bloqueos WHERE nota = 'Sesión caducada'")).toEqual([]);
});

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
async function violaciones(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
}

test("axe: no violation with a manual-block row in view, edit, field-error and delete-confirm states, and on the create form's errors", async ({ page }) => {
  await page.goto(URL_MES);
  expect((await crear(page, "2031-03-10", "2031-03-14", NOTA)).res.status()).toBe(200);
  const row = manuales(page).locator('li[data-llegada="2031-03-10"]');
  await expect(row).toBeVisible();
  expect(await violaciones(page), "row").toEqual([]);

  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar" });
  await expect(edit).toBeVisible();
  expect(await violaciones(page), "edit").toEqual([]);
  // A refused edit (inverted range, 400, nothing written): the row's field-error state.
  await edit.getByLabel("salida").fill("2031-03-08");
  await edit.getByRole("button", { name: "Guardar" }).click();
  await expect(edit.getByLabel("salida")).toHaveAttribute("aria-invalid", "true");
  expect(await violaciones(page), "edit error").toEqual([]);
  await edit.getByRole("button", { name: "Cancelar" }).click();

  await row.getByRole("button", { name: "Borrar" }).click();
  await expect(row.getByRole("button", { name: "Confirmar borrado" })).toBeVisible();
  expect(await violaciones(page), "delete confirm").toEqual([]);
  await row.getByRole("button", { name: "Cancelar" }).click();

  // The create form's field errors (refused, nothing written).
  const form = page.locator("form[data-nuevo-bloqueo]");
  await form.getByRole("button", { name: "Bloquear fechas" }).click();
  await expect(form.getByLabel("llegada")).toHaveAttribute("aria-invalid", "true");
  expect(await violaciones(page), "create errors").toEqual([]);
  expect(filasMarzo()).toEqual([{ origen: "manual", llegada: "2031-03-10", salida: "2031-03-14", nota: NOTA }]);
});
