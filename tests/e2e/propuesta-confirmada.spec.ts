// @not-prod-safe — creates a proposal, confirms and unconfirms it in the LOCAL D1 through the panel UI (dev bypass); deletes only its own proposal and 2031-05 rows.
// R09-4 / task adm-5.4 (design D-1, D-6, D-13, D-15 item 1): "Confirmar reserva" on the proposal edit
// page materialises the proposal's nights as one `propuesta` block (calendar grid and .ics export),
// idempotently; clearing the dates is refused by the existing form errors; unconfirming frees them.
// axe (WCAG 2.1 A/AA) runs on the edit page in every state of the section: sin-confirmar, confirmada,
// the role=alert error and disabled-with-reason.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { inDays, queryLocal } from "./integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const GRUPO = "Prueba calendario";
let id = 0;
let slug = "";

function limpiar() {
  queryLocal(`DELETE FROM bloqueos WHERE propuesta_id IN (SELECT id FROM propuestas WHERE grupo = '${GRUPO}')`);
  queryLocal(`DELETE FROM propuestas WHERE grupo = '${GRUPO}'`);
  queryLocal("DELETE FROM bloqueos WHERE llegada LIKE '2031-05-%'");
  queryLocal("DELETE FROM liberaciones WHERE llegada LIKE '2031-05-%'");
}
test.beforeAll(limpiar);
test.afterAll(limpiar);

const bloques = (pid = id) => queryLocal(`SELECT origen, llegada, salida FROM bloqueos WHERE propuesta_id = ${pid}`);
const confirmada = (pid = id) => queryLocal(`SELECT confirmada FROM propuestas WHERE id = ${pid}`)[0]?.["confirmada"];
const liberaciones = () =>
  queryLocal("SELECT llegada, salida FROM liberaciones WHERE llegada LIKE '2031-05-%' ORDER BY id").map((r) => `${String(r["llegada"])}..${String(r["salida"])}`);
/** The night cells of May 2031 on /panel/calendario carrying a `propuesta` origin. */
async function nochesPropuesta(page: Page): Promise<string[]> {
  await page.goto("/panel/calendario?mes=2031-05");
  const celdas = page.locator('[data-mes="2031-05"] [data-fecha][data-origen~="propuesta"]');
  await expect(page.locator('[data-mes="2031-05"] [data-fecha="2031-05-01"]')).toBeVisible();
  return celdas.evaluateAll((els) => els.map((e) => e.getAttribute("data-fecha") ?? ""));
}
async function guardarForm(page: Page) {
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname.startsWith("/panel/propuestas/") && r.request().method() === "POST" && !r.url().endsWith("/confirmada")),
    page.getByRole("button", { name: "Guardar", exact: true }).click(),
  ]);
  expect(res.status()).toBe(200);
  await expect(page.locator("[data-propuesta-url]")).toBeVisible();
}
async function ics(page: Page): Promise<string> {
  const token = String(queryLocal("SELECT ical_export_token AS t FROM ajustes WHERE id = 1")[0]?.["t"]);
  const res = await page.request.get(`/calendario/${token}.ics`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/calendar");
  return res.text();
}
const editar = (page: Page) => page.goto(`/panel/propuestas/${id}/editar`);
const seccion = (page: Page) => page.getByRole("region", { name: "reserva" });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
/** axe (WCAG 2.1 A/AA) on the whole edit page, which hosts the Confirmar reserva section. */
async function violaciones(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
}

test("create the 2031-05-01..04 proposal through the form (unconfirmed, no block)", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("grupo").fill(GRUPO);
  await page.getByLabel("idioma").selectOption("es");
  await page.getByLabel("llegada").fill("2031-05-01");
  await page.getByLabel("salida").fill("2031-05-04");
  await page.getByLabel("personas").fill("4");
  await page.getByLabel("válida hasta").fill(inDays(30));
  await page.getByLabel("incluye", { exact: true }).fill("Hospedaje.");
  await page.getByLabel("no incluye").fill("Vuelos.");
  await page.getByRole("button", { name: "Agregar día" }).click();
  await page.getByLabel("título del día 1").fill("Llegada");
  await page.getByLabel("texto del día 1").fill("Tarde libre.");
  await page.getByLabel("concepto 1", { exact: true }).fill("Hospedaje");
  await page.getByLabel("monto del concepto 1").fill("1000");
  await page.getByRole("button", { name: "Guardar" }).click();
  const link = page.locator("[data-propuesta-url] a");
  await expect(link).toHaveAttribute("href", /\/es\/p\/[A-Za-z0-9_-]{24}$/);
  slug = (await link.getAttribute("href"))!.split("/p/")[1]!;
  id = Number(queryLocal(`SELECT id FROM propuestas WHERE slug = '${slug}'`)[0]?.["id"]);
  expect(id).toBeGreaterThan(0);
  expect(confirmada()).toBe(0);
  expect(bloques()).toEqual([]);
  await page.goto("/panel/propuestas");
  await page.locator(`[data-propuesta="${slug}"]`).getByRole("link", { name: "Editar" }).click();
  await expect(page).toHaveURL(new RegExp(`/panel/propuestas/${id}/editar$`));
  await expect(seccion(page).locator("[data-estado-reserva]")).toHaveText("Sin confirmar: sus fechas no bloquean el calendario.");
  await expect(seccion(page).getByRole("button", { name: "Confirmar reserva" })).toBeEnabled();
  await expect(seccion(page)).toHaveAttribute("data-confirmar-reserva", "sin-confirmar");
  expect(await violaciones(page), "edit page, sin confirmar").toEqual([]);
});

test("R09-4: Confirmar reserva blocks nights 01–03 on the grid and in the .ics; a second confirm is idempotent", async ({ page, context }) => {
  const segunda = await context.newPage();
  await editar(segunda);
  await expect(seccion(segunda).getByRole("button", { name: "Confirmar reserva" })).toBeEnabled();

  await editar(page);
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/propuestas/${id}/confirmada`)),
    seccion(page).getByRole("button", { name: "Confirmar reserva" }).click(),
  ]);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ id, confirmada: true });
  await expect(seccion(page).locator("[data-estado-reserva]")).toHaveText(
    "Reserva confirmada: sus fechas están bloqueadas en el calendario y en el enlace para Airbnb.",
  );
  await expect(seccion(page).getByRole("button", { name: "Quitar confirmación" })).toBeVisible();
  await expect(seccion(page)).toHaveAttribute("data-confirmar-reserva", "confirmada");
  expect(await violaciones(page), "edit page, confirmada").toEqual([]);
  expect(confirmada()).toBe(1);
  expect(bloques()).toEqual([{ origen: "propuesta", llegada: "2031-05-01", salida: "2031-05-04" }]);

  await page.goto("/panel/calendario?mes=2031-05");
  for (const d of ["01", "02", "03"]) await expect(page.locator(`[data-mes="2031-05"] [data-fecha="2031-05-${d}"]`)).toHaveAttribute("data-origen", /\bpropuesta\b/);
  await expect(page.locator('[data-mes="2031-05"] [data-fecha="2031-05-04"]')).not.toHaveAttribute("data-origen", /.*/);
  await expect(page.locator('ul[data-bloqueos-solo-lectura] li[data-llegada="2031-05-01"]')).toContainText("Propuesta confirmada");
  const cal = await ics(page);
  expect(cal).toContain("DTSTART;VALUE=DATE:20310501");
  expect(cal).toContain("DTEND;VALUE=DATE:20310504");

  // The second tab still shows the stale "Confirmar reserva": a second POST {confirmada:true}.
  const [otra] = await Promise.all([
    segunda.waitForResponse((r) => r.url().endsWith(`/panel/propuestas/${id}/confirmada`)),
    seccion(segunda).getByRole("button", { name: "Confirmar reserva" }).click(),
  ]);
  expect(otra.status()).toBe(200);
  expect(JSON.parse(otra.request().postData() ?? "{}")).toEqual({ confirmada: true });
  await expect(seccion(segunda).getByRole("button", { name: "Quitar confirmación" })).toBeVisible();
  expect(bloques()).toEqual([{ origen: "propuesta", llegada: "2031-05-01", salida: "2031-05-04" }]);
  await segunda.close();
});

test("clearing llegada and salida while confirmed shows the existing errors and changes nothing", async ({ page }) => {
  await editar(page);
  await page.getByLabel("llegada").fill("");
  await page.getByLabel("salida").fill("");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator("#p-llegada-error")).toHaveText("Este dato es necesario.");
  await expect(page.locator("#p-salida-error")).toHaveText("Este dato es necesario.");
  // Shared error mechanism (change ajustes-formularios-fechas D-7): "Faltan 2 datos" linking both dates.
  await expect(page.locator("form [data-form-errors] [data-resumen]")).toHaveText("Faltan 2 datos:");
  await expect(page.locator("form [data-form-errors] a[data-error-link]")).toHaveText(["llegada", "salida"]);
  await expect(page.locator("#p-llegada")).toBeFocused();
  expect(confirmada()).toBe(1);
  expect(bloques()).toEqual([{ origen: "propuesta", llegada: "2031-05-01", salida: "2031-05-04" }]);
});

test("a Quitar confirmación that fails at the network level shows the role=alert error (axe clean) and changes nothing", async ({ page }) => {
  await editar(page);
  // Fault injection only: the request never reaches the Worker; no response is fabricated.
  await page.route(`**/panel/propuestas/${id}/confirmada`, (route) => route.abort("failed"));
  await seccion(page).getByRole("button", { name: "Quitar confirmación" }).click();
  const alerta = seccion(page).getByRole("alert");
  await expect(alerta).toHaveText("No se pudo confirmar que el cambio se guardara. Revisa tu conexión y recarga la página para ver el estado real.");
  // The shared warning (change ajustes-formularios-fechas D-7): p[data-form-error] in the error colour.
  await expect(alerta.locator("[data-form-error]")).toHaveCSS("color", "rgb(154, 59, 38)");
  await expect(seccion(page)).toHaveAttribute("data-confirmar-reserva", "confirmada");
  await expect(seccion(page).getByRole("button", { name: "Quitar confirmación" })).toBeEnabled();
  expect(await violaciones(page), "edit page, error alert").toEqual([]);
  await page.unroute(`**/panel/propuestas/${id}/confirmada`);
  expect(confirmada()).toBe(1);
  expect(bloques()).toEqual([{ origen: "propuesta", llegada: "2031-05-01", salida: "2031-05-04" }]);
});

test("Quitar confirmación (double-clicked): one POST while the button shows Guardando…; frees the nights on the grid and in the .ics", async ({ page }) => {
  await editar(page);
  const posts: string[] = [];
  page.on("request", (r) => r.url().endsWith(`/panel/propuestas/${id}/confirmada`) && r.method() === "POST" && posts.push(r.postData() ?? ""));
  // Delay only (the request then continues to the real Worker) so the busy state is observable.
  let soltar: () => void = () => {};
  const retenido = new Promise<void>((ok) => (soltar = ok));
  await page.route(`**/panel/propuestas/${id}/confirmada`, async (route) => {
    await retenido;
    await route.continue();
  });
  const boton = seccion(page).getByRole("button", { name: "Quitar confirmación" });
  const respuesta = page.waitForResponse((r) => r.url().endsWith(`/panel/propuestas/${id}/confirmada`));
  await boton.dblclick();
  const ocupado = seccion(page).getByRole("button", { name: "Guardando…" });
  await expect(ocupado).toBeDisabled({ timeout: 200 });
  await expect(seccion(page)).toHaveAttribute("aria-busy", "true");
  soltar();
  const res = await respuesta;
  await page.unroute(`**/panel/propuestas/${id}/confirmada`);
  expect(posts).toEqual([JSON.stringify({ confirmada: false })]);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ id, confirmada: false });
  await expect(seccion(page).locator("[data-estado-reserva]")).toHaveText("Sin confirmar: sus fechas no bloquean el calendario.");
  await expect(seccion(page).getByRole("button", { name: "Confirmar reserva" })).toBeVisible();
  expect(confirmada()).toBe(0);
  expect(bloques()).toEqual([]);
  expect(await ics(page)).not.toContain("DTSTART;VALUE=DATE:20310501");
  await page.goto("/panel/calendario?mes=2031-05");
  for (const d of ["01", "02", "03"]) await expect(page.locator(`[data-mes="2031-05"] [data-fecha="2031-05-${d}"]`)).not.toHaveAttribute("data-origen", /.*/);
});

test("a proposal without dates shows Confirmar reserva disabled with the reason (read-only)", async ({ page }) => {
  // The parity fixture, seeded dateless by the :8787 webServer command (tests/visual/fixtures/propuesta.sql).
  const filas = queryLocal("SELECT id, fechas FROM propuestas WHERE slug = 'paritypropuestafixture01'");
  expect(filas).toHaveLength(1);
  expect(filas[0]?.["fechas"]).toBeNull();
  await page.goto(`/panel/propuestas/${String(filas[0]?.["id"])}/editar`);
  const boton = seccion(page).getByRole("button", { name: "Confirmar reserva" });
  await expect(boton).toBeDisabled();
  await expect(boton).toHaveAttribute("aria-describedby", "confirmar-sin-fechas");
  await expect(page.locator("#confirmar-sin-fechas")).toHaveText(
    "Esta propuesta no tiene fechas de llegada y salida; agrégalas y guarda para poder confirmar la reserva.",
  );
  expect(await violaciones(page), "edit page, disabled with reason").toEqual([]);
});

test("R09-4 'Editing dates of a confirmed proposal': Guardar with 2031-05-02..06 moves the block on the grid and in the .ics, and releases night 01", async ({ page }) => {
  await editar(page);
  await seccion(page).getByRole("button", { name: "Confirmar reserva" }).click();
  await expect(seccion(page)).toHaveAttribute("data-confirmar-reserva", "confirmada");
  expect(bloques()).toEqual([{ origen: "propuesta", llegada: "2031-05-01", salida: "2031-05-04" }]);
  const antes = liberaciones();

  await page.getByLabel("llegada").fill("2031-05-02");
  await page.getByLabel("salida").fill("2031-05-06");
  await guardarForm(page);
  await expect(page.getByLabel("llegada")).toHaveValue("2031-05-02");
  await expect(page.getByLabel("salida")).toHaveValue("2031-05-06");
  await expect(seccion(page)).toHaveAttribute("data-confirmar-reserva", "confirmada");
  expect(confirmada()).toBe(1);
  expect(bloques()).toEqual([{ origen: "propuesta", llegada: "2031-05-02", salida: "2031-05-06" }]);
  // D-17: exactly the freed night (01) is recorded as released.
  expect(liberaciones()).toEqual([...antes, "2031-05-01..2031-05-02"]);

  expect(await nochesPropuesta(page)).toEqual(["2031-05-02", "2031-05-03", "2031-05-04", "2031-05-05"]);
  await expect(page.locator('ul[data-bloqueos-solo-lectura] li[data-llegada="2031-05-02"]')).toContainText("Propuesta confirmada");
  await expect(page.locator('ul[data-bloqueos-solo-lectura] li[data-llegada="2031-05-01"]')).toHaveCount(0);
  const cal = await ics(page);
  expect(cal).toContain("DTSTART;VALUE=DATE:20310502");
  expect(cal).toContain("DTEND;VALUE=DATE:20310506");
  expect(cal).not.toContain("DTSTART;VALUE=DATE:20310501");
});

test("R09-4 'Duplicate is unconfirmed': Duplicar on the confirmed proposal opens an unconfirmed copy with no block", async ({ page }) => {
  await page.goto("/panel/propuestas");
  await page.locator(`[data-propuesta="${slug}"]`).getByRole("button", { name: "Duplicar" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/\d+\/editar$/);
  const copia = Number(page.url().match(/propuestas\/(\d+)\/editar/)![1]);
  expect(copia).not.toBe(id);
  await expect(page.getByLabel("llegada")).toHaveValue("2031-05-02");
  await expect(seccion(page)).toHaveAttribute("data-confirmar-reserva", "sin-confirmar");
  await expect(seccion(page).locator("[data-estado-reserva]")).toHaveText("Sin confirmar: sus fechas no bloquean el calendario.");
  await expect(seccion(page).getByRole("button", { name: "Confirmar reserva" })).toBeEnabled();
  expect(confirmada(copia)).toBe(0);
  expect(bloques(copia)).toEqual([]);
  // The original stays confirmed with its single block; the grid shows only its nights.
  expect(confirmada()).toBe(1);
  expect(bloques()).toEqual([{ origen: "propuesta", llegada: "2031-05-02", salida: "2031-05-06" }]);
  expect(queryLocal("SELECT COUNT(*) AS n FROM bloqueos WHERE origen = 'propuesta' AND llegada LIKE '2031-05-%'")[0]?.["n"]).toBe(1);
  expect(await nochesPropuesta(page)).toEqual(["2031-05-02", "2031-05-03", "2031-05-04", "2031-05-05"]);
});

test("a dateless proposal: adding llegada/salida and Guardar enables Confirmar reserva without a reload; confirming blocks the new nights", async ({ page }) => {
  // Fixture: a copy of this spec's proposal with its dates removed (a legacy dateless proposal; the
  // form itself always requires dates, so the only dateless rows are pre-existing ones).
  await page.goto("/panel/propuestas");
  await page.locator(`[data-propuesta="${slug}"]`).getByRole("button", { name: "Duplicar" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/\d+\/editar$/);
  const sinFechas = Number(page.url().match(/propuestas\/(\d+)\/editar/)![1]);
  queryLocal(`UPDATE propuestas SET fechas = NULL, noches = NULL WHERE id = ${sinFechas}`);
  await page.reload();
  const boton = seccion(page).getByRole("button", { name: "Confirmar reserva" });
  await expect(boton).toBeDisabled();
  await expect(page.locator("#confirmar-sin-fechas")).toBeVisible();
  await expect(page.getByLabel("llegada")).toHaveValue("");

  // A marker on window proves the page is never reloaded between the save and the confirm.
  await page.evaluate(() => ((window as unknown as { __sinRecarga?: number }).__sinRecarga = 1));
  await page.getByLabel("llegada").fill("2031-05-20");
  await page.getByLabel("salida").fill("2031-05-23");
  await guardarForm(page);
  await expect(boton).toBeEnabled();
  await expect(boton).not.toHaveAttribute("aria-describedby", /.*/);
  await expect(page.locator("#confirmar-sin-fechas")).toHaveCount(0);

  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/propuestas/${sinFechas}/confirmada`)),
    boton.click(),
  ]);
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ id: sinFechas, confirmada: true });
  await expect(seccion(page)).toHaveAttribute("data-confirmar-reserva", "confirmada");
  expect(await page.evaluate(() => (window as unknown as { __sinRecarga?: number }).__sinRecarga)).toBe(1);
  expect(confirmada(sinFechas)).toBe(1);
  expect(bloques(sinFechas)).toEqual([{ origen: "propuesta", llegada: "2031-05-20", salida: "2031-05-23" }]);
  expect(await nochesPropuesta(page)).toEqual(["2031-05-02", "2031-05-03", "2031-05-04", "2031-05-05", "2031-05-20", "2031-05-21", "2031-05-22"]);
});
