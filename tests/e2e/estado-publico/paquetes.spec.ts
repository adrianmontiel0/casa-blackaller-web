// @not-prod-safe — creates, edits, reorders, hides and deletes packages in the LOCAL :8787 D1 through the panel UI (dev bypass), submits one inquiry, and restores the six seeded packages in beforeAll/afterAll.
// Change paquetes-panel (design D-2, D-4, D-5): /panel/paquetes end to end by real clicks — a refused
// create (inline errors, nothing written), a create with the optional details and an English name,
// Subir, Editar, Ocultar / Mostrar, the in-page two-step Borrar (never a browser dialog) — and the
// public experience pages after each step: only ACTIVE packages, in the panel's order, the details
// line only where captured (the "[duración] · [nivel] · [incluye]" placeholder is gone), the English
// page falling back to Spanish per field, "Solicitar información" preselecting a NEW package and the
// inquiry storing its key, and a world without active packages losing its Paquetes section (the
// request tab then reads 03). Test data is named "… prueba". Lives in estado-publico (serial, after
// e2e and visual): the packages are public state.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { queryLocal } from "../integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);

const SEMILLA = {
  agua: ["Bautismo de buceo", "Pecios y arrecife", "Mar abierto"],
  tierra: ["Sierra de la Laguna", "Pinturas rupestres", "Volcán de las Tres Vírgenes"],
};
const CLAVES = ["bautismo-de-buceo", "pecios-y-arrecife", "mar-abierto", "sierra-de-la-laguna", "pinturas-rupestres", "volcan-tres-virgenes"];
const NOMBRE = "Cañón de prueba";
const CLAVE = "canon-de-prueba";

function restaurar() {
  queryLocal(
    "DELETE FROM paquetes WHERE lower(nombre_es) LIKE '%prueba%'; " +
      CLAVES.map((c, i) => `UPDATE paquetes SET activo = 1, orden = ${(i % 3) + 1} WHERE clave = '${c}';`).join(" "),
  );
}
test.beforeAll(restaurar);
test.afterAll(() => {
  restaurar();
  queryLocal("DELETE FROM solicitudes WHERE nombre = 'Ana Paquete prueba'");
});

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
const nuevoForm = (page: Page) => page.getByRole("form", { name: "Nuevo paquete" });
const lista = (page: Page, mundo: "agua" | "tierra") => page.locator(`ol[data-paquetes="${mundo}"] > li`);
const fila = (page: Page, nombre: string) => page.locator("ol[data-paquetes] > li", { has: page.locator("[data-paquete-nombre]", { hasText: nombre }) });
const tarjetas = (page: Page) => page.locator(".pk .card");
const titulos = (page: Page) => tarjetas(page).locator("h3").allTextContents();
const enPanel = async (page: Page) => {
  await page.goto("/panel/paquetes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Paquetes");
};
const accion = async (page: Page, path: RegExp, click: () => Promise<void>) => {
  const [res] = await Promise.all([page.waitForResponse((r) => path.test(new URL(r.url()).pathname) && r.request().method() !== "GET"), click()]);
  return res;
};

test.beforeEach(({ page }) => {
  // The delete confirmation is in the page: a browser dialog would fail the test.
  page.on("dialog", (d) => {
    throw new Error(`unexpected dialog: ${d.message()}`);
  });
});

test("panel: the section is in the header, lists both worlds in order; an empty create is refused inline and writes nothing", async ({ page }) => {
  await enPanel(page);
  await expect(page.locator("nav[aria-label='Panel'] a[aria-current='page']")).toHaveText("Paquetes");
  await expect(lista(page, "agua").locator("[data-paquete-nombre]")).toHaveText(SEMILLA.agua);
  await expect(lista(page, "tierra").locator("[data-paquete-nombre]")).toHaveText(SEMILLA.tierra);
  await expect(lista(page, "agua").first()).toContainText("clave: bautismo-de-buceo");
  const form = nuevoForm(page);
  // The English / French / German texts sit in a disclosure that starts closed.
  await expect(form.getByLabel("nombre · inglés")).toBeHidden();
  await form.getByText("Inglés, francés y alemán (opcional)").click();
  await form.getByLabel("nombre · inglés").fill("Only English");
  const res = await accion(page, /^\/panel\/paquetes\/crear$/, () => form.getByRole("button", { name: "Guardar paquete" }).click());
  expect(res.status()).toBe(400);
  await expect(form.locator("#nuevo-nombre_es-error")).toHaveText("Este dato es necesario.");
  await expect(form.locator("#nuevo-descripcion_es-error")).toHaveText("Este dato es necesario.");
  await expect(form.locator("[data-form-errors] [data-resumen]")).toHaveText("Faltan 2 datos:");
  await expect(form.locator("[data-form-errors] a[data-error-link]")).toHaveText(["nombre", "descripción corta"]);
  await expect(form.getByLabel("nombre", { exact: true })).toBeFocused();
  await expect(form.getByLabel("nombre · inglés")).toHaveValue("Only English");
  expect(await axe(page)).toEqual([]);
  expect(queryLocal("SELECT COUNT(*) AS n FROM paquetes")).toEqual([{ n: 6 }]);
});

test("create a Tierra package with details and an English name: last in the panel and on the public page", async ({ page }) => {
  await enPanel(page);
  const form = nuevoForm(page);
  await form.getByLabel("mundo").selectOption({ label: "Tierra" });
  await form.getByLabel("nombre", { exact: true }).fill(NOMBRE);
  await form.getByLabel("descripción corta", { exact: true }).fill("Un recorrido de prueba por el cañón.");
  await form.getByLabel("duración (opcional)", { exact: true }).fill("medio día");
  await form.getByLabel("nivel (opcional)", { exact: true }).fill("principiante");
  await form.getByLabel("incluye (opcional)", { exact: true }).fill("guía y agua");
  await form.getByText("Inglés, francés y alemán (opcional)").click();
  await form.getByLabel("nombre · inglés").fill("Canyon test");
  const res = await accion(page, /^\/panel\/paquetes\/crear$/, () => form.getByRole("button", { name: "Guardar paquete" }).click());
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ clave: CLAVE });
  await expect(form.getByRole("status")).toHaveText("Paquete guardado.");
  await expect(lista(page, "tierra").locator("[data-paquete-nombre]")).toHaveText([...SEMILLA.tierra, NOMBRE]);
  await expect(fila(page, NOMBRE)).toContainText("medio día · principiante · guía y agua");
  expect(queryLocal(`SELECT mundo, activo, orden, nombre_en, nombre_fr, duracion_es, duracion_en FROM paquetes WHERE clave = '${CLAVE}'`)).toEqual([
    { mundo: "tierra", activo: 1, orden: 4, nombre_en: "Canyon test", nombre_fr: null, duracion_es: "medio día", duracion_en: null },
  ]);

  await page.goto("/es/experiencias/tierra");
  expect(await titulos(page)).toEqual([...SEMILLA.tierra, NOMBRE]);
  await expect(tarjetas(page).nth(3).locator("[data-pkg-detalles]")).toHaveText("medio día · principiante · guía y agua");
  await expect(tarjetas(page).nth(3)).toContainText("paquete 04");
  const sinFoto = tarjetas(page).nth(3);
  await expect(sinFoto.locator("img")).toHaveCount(0);
  await expect(sinFoto).not.toContainText(/foto pendiente/i);
  if (process.env.CB06_CAPTURE_DIR) await sinFoto.screenshot({ path: `${process.env.CB06_CAPTURE_DIR}/fixture-sin-foto.png`, style: ".hdr-bar { visibility: hidden !important }" });
  // The seeded packages have no details: no details line at all, and the placeholder is gone.
  for (let i = 0; i < 3; i++) await expect(tarjetas(page).nth(i).locator("[data-pkg-detalles]")).toHaveCount(0);
  expect(await page.locator("body").innerText()).not.toMatch(/\[duración\]|\[nivel\]|\[incluye\]/);

  // English: the English name; description and details fall back to Spanish (never machine-translated).
  await page.goto("/en/experiencias/tierra");
  expect(await titulos(page)).toEqual(["Sierra de la Laguna", "Cave paintings", "Tres Vírgenes volcano", "Canyon test"]);
  await expect(tarjetas(page).nth(3)).toContainText("Un recorrido de prueba por el cañón.");
  await expect(tarjetas(page).nth(3).locator("[data-pkg-detalles]")).toHaveText("medio día · principiante · guía y agua");
  await expect(page.locator('select[name="paquete"] option')).toHaveText(["Sierra de la Laguna", "Cave paintings", "Tres Vírgenes volcano", "Canyon test", "Not sure yet · I would like recommendations"]);
});

test("Subir moves the new package above Volcán; the public order follows", async ({ page }) => {
  await enPanel(page);
  const res = await accion(page, /^\/panel\/paquetes\/orden$/, () => fila(page, NOMBRE).getByRole("button", { name: "Subir" }).click());
  expect(res.status()).toBe(200);
  const orden = ["Sierra de la Laguna", "Pinturas rupestres", NOMBRE, "Volcán de las Tres Vírgenes"];
  await expect(lista(page, "tierra").locator("[data-paquete-nombre]")).toHaveText(orden);
  await expect(lista(page, "agua").locator("[data-paquete-nombre]")).toHaveText(SEMILLA.agua);
  await page.goto("/es/experiencias/tierra");
  expect(await titulos(page)).toEqual(orden);
});

test("Solicitar información preselects the new package; the inquiry stores its key", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const select = page.locator('select[name="paquete"]');
  const card = tarjetas(page).filter({ hasText: NOMBRE });
  await card.getByRole("button", { name: "Solicitar información" }).click();
  await expect(select).toHaveValue(CLAVE);
  expect(await select.evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.textContent)).toBe(NOMBRE);
  await expect(card).toHaveClass(/\bon\b/);
  await expect(page.locator("#solicitar")).toBeInViewport();
  const form = page.locator("#solicitar form");
  await form.getByLabel("llegada").fill("2033-02-10");
  await form.getByLabel("salida").fill("2033-02-12");
  await form.getByLabel("nombre").fill("Ana Paquete prueba");
  await form.getByLabel("correo").fill("delivered@resend.dev");
  await form.getByRole("button", { name: "Solicitar información" }).click();
  await expect(page).toHaveURL(/\/es\/gracias\?id=[A-Za-z0-9_-]{21}$/);
  const id = new URL(page.url()).searchParams.get("id");
  expect(queryLocal(`SELECT origen, paquete FROM solicitudes WHERE id = '${id}'`)).toEqual([{ origen: "experiencias-tierra", paquete: CLAVE }]);
  // The panel shows the package's Spanish name for that request.
  await page.goto(`/panel/solicitudes/${id}`);
  await expect(page.locator("main, body").getByText(NOMBRE, { exact: true })).toBeVisible();
});

test("Editar renames it (the key stays); Ocultar removes it from the public page, Mostrar brings it back in place", async ({ page }) => {
  await enPanel(page);
  await fila(page, NOMBRE).getByRole("button", { name: "Editar" }).click();
  const editar = page.getByRole("form", { name: "Editar paquete" });
  await expect(editar.getByLabel("nombre", { exact: true })).toHaveValue(NOMBRE);
  await expect(editar.locator("details[data-traducciones-paquete]")).toHaveAttribute("open", "");
  await editar.getByLabel("nombre", { exact: true }).fill("Cañón grande de prueba");
  const res = await accion(page, /^\/panel\/paquetes\/\d+$/, () => editar.getByRole("button", { name: "Guardar paquete" }).click());
  expect(res.status()).toBe(200);
  const renombrada = fila(page, "Cañón grande de prueba");
  await expect(renombrada).toContainText(`clave: ${CLAVE}`);

  await accion(page, /^\/panel\/paquetes\/\d+$/, () => renombrada.getByRole("button", { name: "Ocultar" }).click());
  await expect(renombrada.locator("[data-paquete-estado]")).toHaveText("oculto");
  await expect(renombrada).toHaveAttribute("data-activo", "0");
  await page.goto("/es/experiencias/tierra");
  expect(await titulos(page)).toEqual(SEMILLA.tierra);
  await expect(page.locator(`select[name="paquete"] option[value="${CLAVE}"]`)).toHaveCount(0);

  await enPanel(page);
  await accion(page, /^\/panel\/paquetes\/\d+$/, () => fila(page, "Cañón grande de prueba").getByRole("button", { name: "Mostrar" }).click());
  await expect(fila(page, "Cañón grande de prueba").locator("[data-paquete-estado]")).toHaveText("visible");
  await page.goto("/es/experiencias/tierra");
  expect(await titulos(page)).toEqual(["Sierra de la Laguna", "Pinturas rupestres", "Cañón grande de prueba", "Volcán de las Tres Vírgenes"]);
});

test("Borrar respects Cancelar, protects history and deletes an independent package", async ({ page }) => {
  await enPanel(page);
  const f = fila(page, "Cañón grande de prueba");
  await f.getByRole("button", { name: "Borrar" }).click();
  await expect(f.getByRole("status")).toContainText("¿Borrar «Cañón grande de prueba»?");
  expect(await axe(page)).toEqual([]);
  await f.getByRole("button", { name: "Cancelar" }).click();
  await expect(f.getByRole("button", { name: "Editar" })).toBeVisible();
  expect(queryLocal(`SELECT COUNT(*) AS n FROM paquetes WHERE clave = '${CLAVE}'`)).toEqual([{ n: 1 }]);

  await f.getByRole("button", { name: "Borrar" }).click();
  const confirmar = () => accion(page, /^\/panel\/paquetes\/\d+$/, () => f.getByRole("button", { name: "Sí, borrar" }).click());
  expect((await confirmar()).status()).toBe(409);
  await expect(f).toContainText("Este paquete tiene temporadas o solicitudes");
  expect(queryLocal(`SELECT COUNT(*) AS n FROM paquetes WHERE clave = '${CLAVE}'`)).toEqual([{ n: 1 }]);
  queryLocal(`DELETE FROM solicitudes WHERE nombre = 'Ana Paquete prueba' AND paquete = '${CLAVE}'`);
  const res = await confirmar();
  expect(res.request().method()).toBe("DELETE");
  expect(res.status()).toBe(200);
  await expect(lista(page, "tierra").locator("[data-paquete-nombre]")).toHaveText(SEMILLA.tierra);
  expect(queryLocal(`SELECT COUNT(*) AS n FROM paquetes WHERE clave = '${CLAVE}'`)).toEqual([{ n: 0 }]);
  await page.goto("/es/experiencias/tierra");
  expect(await titulos(page)).toEqual(SEMILLA.tierra);
});

test("a world without active packages hides its Paquetes section; the request tab becomes 03 and the form keeps 'Aún no sé'", async ({ page }) => {
  queryLocal("UPDATE paquetes SET activo = 0 WHERE mundo = 'agua'");
  try {
    await page.goto("/es/experiencias/agua");
    await expect(page.locator(".pk")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Paquetes" })).toHaveCount(0);
    await expect(page.locator(".tab", { hasText: "paquetes" })).toHaveCount(0);
    await expect(page.locator("#solicitar .tab")).toHaveText("agua · 03 solicitar");
    await expect(page.locator('select[name="paquete"] option')).toHaveText(["Aún no sé · quiero recomendaciones"]);
    if (process.env.CB06_CAPTURE_DIR) await page.locator("#solicitar").screenshot({ path: `${process.env.CB06_CAPTURE_DIR}/fixture-sin-paquetes.png`, style: ".hdr-bar { visibility: hidden !important }" });
    await page.goto("/en/experiencias/agua");
    await expect(page.locator("#solicitar .tab")).toHaveText("water · 03 request");
    await enPanel(page);
    await expect(page.locator('section[data-mundo="agua"]')).toContainText("Agua");
    await expect(lista(page, "agua").locator("[data-paquete-estado]")).toHaveText(["oculto", "oculto", "oculto"]);
  } finally {
    queryLocal("UPDATE paquetes SET activo = 1 WHERE mundo = 'agua'");
  }
  await page.goto("/es/experiencias/agua");
  await expect(page.locator("#solicitar .tab")).toHaveText("agua · 04 solicitar");
  expect(await titulos(page)).toEqual(SEMILLA.agua);
});
