// @not-prod-safe — creates, edits, reorders and deletes reviews in the LOCAL D1 through the panel UI (dev bypass); HIDDEN reviews only, cleaned up by name.
// R10 / task adm-5.5 (design D-7, D-9, D-13, D-15): /panel/resenas create, edit, translation states,
// manual translation edit, "Volver a traducir", Subir, editing nombre/Mes/Año/idioma, the two-step delete (and its Cancelar) and axe on
// the row states. Every review this file creates is hidden, so no public page changes (Mostrar, the
// 10-visible cap and the create form's visible switch at the cap: estado-publico, 6.6).
import { readFileSync } from "node:fs";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { queryLocal, ROOT } from "./integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

const PREFIJO = "P. P.";
const ESTADO_PANEL: Record<string, string> = { automatica: "automática", revisada: "revisada", pendiente: "pendiente", desactualizada: "desactualizada" };

function limpiar() {
  queryLocal(`DELETE FROM resena_traducciones WHERE resena_id IN (SELECT id FROM resenas WHERE nombre LIKE '${PREFIJO}%')`);
  queryLocal(`DELETE FROM resenas WHERE nombre LIKE '${PREFIJO}%'`);
}
const idDe = (nombre: string) => Number(queryLocal(`SELECT id FROM resenas WHERE nombre = '${nombre}'`)[0]?.["id"]);
const traducciones = (id: number) =>
  queryLocal(`SELECT idioma, texto, estado FROM resena_traducciones WHERE resena_id = ${id} ORDER BY idioma`) as { idioma: string; texto: string | null; estado: string }[];

test.beforeAll(limpiar);
test.afterAll(limpiar);

async function nueva(page: Page, datos: { nombre: string; mes: string; anio: string; texto: string; idioma: string }) {
  const form = page.getByRole("form", { name: "Nueva reseña" });
  await sinSelectorDeMes(form);
  await form.getByLabel("Plataforma").selectOption("airbnb");
  await form.getByLabel("Iniciales del huésped").fill(datos.nombre);
  await expect(form.locator("[data-iniciales]")).toContainText(datos.nombre);
  await form.getByLabel("Mes").selectOption({ label: datos.mes });
  await form.getByLabel("Año").selectOption(datos.anio);
  await form.getByLabel("texto original").fill(datos.texto);
  await form.getByLabel("idioma original").selectOption({ label: datos.idioma });
  const visible = form.getByLabel("visible en el sitio");
  if (await visible.isEnabled()) await visible.setChecked(false);
  await expect(visible).not.toBeChecked();
  return form;
}
/** R10-D1: month and year are two native <select>s; the form has no input[type=month]. */
async function sinSelectorDeMes(form: Locator) {
  expect(await form.getByLabel("Mes").evaluate((e) => e.tagName)).toBe("SELECT");
  expect(await form.getByLabel("Año").evaluate((e) => e.tagName)).toBe("SELECT");
  await expect(form.locator('input[type="month"]')).toHaveCount(0);
}
const fila = (page: Page, id: number): Locator => page.locator(`li[data-resena-id="${id}"]`);
const GUIAS = (JSON.parse(readFileSync(path.join(ROOT, "src/i18n/panel.json"), "utf8")) as { resenas: { guiaTexto: string; guiaTraduccion: string } }).resenas;
const alto = (l: Locator) => l.evaluate((el) => el.getBoundingClientRect().height);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
async function violaciones(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
}

test("validation: an empty texto is refused inline and nothing is written", async ({ page }) => {
  await page.goto("/panel/resenas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reseñas");
  await expect(page.locator("nav[aria-label='Panel'] a[aria-current='page']")).toHaveText("Reseñas");
  const visibles = Number(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")[0]?.["n"]);
  await expect(page.locator("[data-contador-visibles]")).toHaveText(`${visibles} de 10 visibles`);
  await expect(page.getByText("El sitio muestra hasta 10 reseñas.", { exact: false })).toBeVisible();
  const form = await nueva(page, { nombre: `${PREFIJO} V.`, mes: "marzo", anio: "2025", texto: "", idioma: "español" });
  const [res] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/panel/resenas/crear")), form.getByRole("button", { name: "Guardar reseña" }).click()]);
  expect(res.status()).toBe(400);
  await expect(form.locator("#nueva-texto-error")).toHaveText("Este dato es necesario.");
  // Shared error mechanism (change ajustes-formularios-fechas D-7) on the shared textarea.
  await expect(form.locator("#nueva-texto-error")).not.toHaveAttribute("role", /.*/);
  await expect(form.getByRole("alert")).toHaveCount(1);
  await expect(form.locator("[data-form-errors] [data-resumen]")).toHaveText("Falta 1 dato:");
  await expect(form.locator("[data-form-errors] a[data-error-link]")).toHaveText(["texto original"]);
  await expect(form.getByLabel("texto original")).toBeFocused();
  await expect(form.getByLabel("texto original")).toHaveAttribute("data-area-texto", "");
  await expect(form.getByLabel("Iniciales del huésped")).toHaveValue(`${PREFIJO} V.`);
  expect(queryLocal(`SELECT id FROM resenas WHERE nombre = '${PREFIJO} V.'`)).toEqual([]);
});

test("create a hidden English review: listed last, translations rows with the states the panel shows", async ({ page }) => {
  await page.goto("/panel/resenas");
  const form = await nueva(page, { nombre: `${PREFIJO} E.`, mes: "octubre", anio: "2026", texto: "A quiet, beautiful house by the sea.", idioma: "inglés" });
  let soltar: () => void = () => {};
  const retenido = new Promise<void>((ok) => (soltar = ok));
  await page.route("**/panel/resenas/crear", async (route) => {
    await retenido;
    await route.continue();
  });
  await form.getByRole("button", { name: "Guardar reseña" }).click();
  await expect(form.getByRole("button", { name: "Guardando y traduciendo…" })).toBeDisabled({ timeout: 200 });
  soltar();
  await expect(form.getByRole("status")).toHaveText("Reseña guardada.", { timeout: 40_000 });
  await page.unroute("**/panel/resenas/crear");

  const id = idDe(`${PREFIJO} E.`);
  expect(id).toBeGreaterThan(0);
  expect(queryLocal(`SELECT nombre, fecha, texto, idioma_original, visible FROM resenas WHERE id = ${id}`)).toEqual([
    { nombre: `${PREFIJO} E.`, fecha: "2026-10", texto: "A quiet, beautiful house by the sea.", idioma_original: "en", visible: 0 },
  ]);
  const filas = traducciones(id);
  expect(filas.map((f) => f.idioma)).toEqual(["de", "es", "fr"]);

  const ultimo = page.locator("ol[data-resenas] > li").last();
  await expect(ultimo).toHaveAttribute("data-resena-id", String(id));
  await expect(ultimo).toContainText(`${PREFIJO} E.`);
  await expect(ultimo.locator("[data-resena-fecha]")).toHaveText("octubre 2026");
  await expect(ultimo.locator("[data-resena-estado]")).toHaveText("oculta");
  await ultimo.locator("summary", { hasText: "traducciones" }).click();
  for (const f of filas) {
    await expect(ultimo.locator(`[data-traduccion="${f.idioma}"] [data-estado-texto]`)).toHaveText(`estado: ${ESTADO_PANEL[f.estado]}`);
  }
});

test("edit the original text; manual French translation becomes revisada; Volver a traducir on German", async ({ page }) => {
  const id = idDe(`${PREFIJO} E.`);
  await page.goto("/panel/resenas");
  const row = fila(page, id);
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar reseña" });
  await expect(edit.getByLabel("Mes")).toHaveValue("10");
  await expect(edit.getByLabel("Año")).toHaveValue("2026");
  await edit.getByLabel("texto original").fill("A quiet, beautiful house by the sea. We loved it.");
  await edit.getByRole("button", { name: "Guardar reseña" }).click();
  await expect(row.locator("[data-resena-texto]")).toHaveText("A quiet, beautiful house by the sea. We loved it.", { timeout: 40_000 });
  expect(queryLocal(`SELECT texto, visible FROM resenas WHERE id = ${id}`)).toEqual([{ texto: "A quiet, beautiful house by the sea. We loved it.", visible: 0 }]);

  await row.locator("summary", { hasText: "traducciones" }).click();
  const fr = row.locator('[data-traduccion="fr"]');
  await fr.getByLabel("traducción al francés").fill("Une maison calme et belle au bord de la mer.");
  await fr.getByRole("button", { name: "Guardar traducción" }).click();
  await expect(row.locator('[data-traduccion="fr"] [data-estado-texto]')).toHaveText("estado: revisada");
  await expect(row.locator('[data-traduccion="fr"]').getByLabel("traducción al francés")).toHaveValue("Une maison calme et belle au bord de la mer.");
  expect(traducciones(id).find((f) => f.idioma === "fr")).toEqual({ idioma: "fr", texto: "Une maison calme et belle au bord de la mer.", estado: "revisada" });

  // "Volver a traducir" starts from a state the click visibly changes: the owner's own German text
  // (revisada) goes back to automatica (with a key) or to pendiente (no key, text kept).
  const DE_MANUAL = "Ein ruhiges, schönes Haus am Meer.";
  await row.locator('[data-traduccion="de"]').getByLabel("traducción al alemán").fill(DE_MANUAL);
  await row.locator('[data-traduccion="de"]').getByRole("button", { name: "Guardar traducción" }).click();
  await expect(row.locator('[data-traduccion="de"] [data-estado-texto]')).toHaveText("estado: revisada");
  expect(traducciones(id).find((f) => f.idioma === "de")).toEqual({ idioma: "de", texto: DE_MANUAL, estado: "revisada" });

  const de = row.locator('[data-traduccion="de"]');
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith(`/panel/resenas/${id}/traducciones/de/retraducir`), { timeout: 40_000 }),
    de.getByRole("button", { name: "Volver a traducir" }).click(),
  ]);
  expect(res.status()).toBe(200);
  const filaDe = traducciones(id).find((f) => f.idioma === "de")!;
  expect(filaDe.estado).not.toBe("revisada");
  if (filaDe.estado === "automatica") expect(filaDe.texto).not.toBe(DE_MANUAL);
  else expect(filaDe).toEqual({ idioma: "de", texto: DE_MANUAL, estado: "pendiente" });
  expect((await res.json()) as unknown).toEqual({ idioma: "de", estado: filaDe.estado });
  await expect(row.locator('[data-traduccion="de"] [data-estado-texto]')).toHaveText(`estado: ${ESTADO_PANEL[filaDe.estado]}`);
  await expect(row.locator('[data-traduccion="de"]')).toHaveAttribute("data-estado", filaDe.estado);
  expect(traducciones(id).find((f) => f.idioma === "fr")?.estado).toBe("revisada");
});

test("Subir moves a review above the previous one (order stored in D1)", async ({ page }) => {
  await page.goto("/panel/resenas");
  const form = await nueva(page, { nombre: `${PREFIJO} A.`, mes: "enero", anio: "2025", texto: "Una casa tranquila.", idioma: "español" });
  await form.getByRole("button", { name: "Guardar reseña" }).click();
  await expect(form.getByRole("status")).toHaveText("Reseña guardada.", { timeout: 40_000 });
  const emily = idDe(`${PREFIJO} E.`);
  const ana = idDe(`${PREFIJO} A.`);
  await expect(page.locator("ol[data-resenas] > li").last()).toHaveAttribute("data-resena-id", String(ana));
  await fila(page, ana).getByRole("button", { name: "Subir" }).click();
  await expect(page.locator("ol[data-resenas] > li").last()).toHaveAttribute("data-resena-id", String(emily));
  const orden = queryLocal(`SELECT id, orden FROM resenas WHERE id IN (${emily}, ${ana})`) as { id: number; orden: number }[];
  const o = Object.fromEntries(orden.map((r) => [r.id, r.orden]));
  expect(o[ana]).toBeLessThan(o[emily]!);
  const ids = await page.locator("ol[data-resenas] > li").evaluateAll((els) => els.map((e) => Number(e.getAttribute("data-resena-id"))));
  expect(ids.indexOf(ana)).toBe(ids.indexOf(emily) - 1);
});

test("Bajar moves it back; Cancelar closes the edit form without saving", async ({ page }) => {
  await page.goto("/panel/resenas");
  const emily = idDe(`${PREFIJO} E.`);
  const ana = idDe(`${PREFIJO} A.`);
  await fila(page, ana).getByRole("button", { name: "Bajar" }).click();
  await expect(page.locator("ol[data-resenas] > li").last()).toHaveAttribute("data-resena-id", String(ana));
  const o = Object.fromEntries((queryLocal(`SELECT id, orden FROM resenas WHERE id IN (${emily}, ${ana})`) as { id: number; orden: number }[]).map((r) => [r.id, r.orden]));
  expect(o[emily]).toBeLessThan(o[ana]!);

  const row = fila(page, ana);
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar reseña" });
  await edit.getByLabel("texto original").fill("Texto que no se guarda.");
  let peticiones = 0;
  page.on("request", (r) => r.url().endsWith(`/panel/resenas/${ana}`) && peticiones++);
  await edit.getByRole("button", { name: "Cancelar" }).click();
  await expect(row.getByRole("form", { name: "Editar reseña" })).toHaveCount(0);
  await expect(row.locator("[data-resena-texto]")).toHaveText("Una casa tranquila.");
  expect(peticiones).toBe(0);
  expect(queryLocal(`SELECT texto FROM resenas WHERE id = ${ana}`)).toEqual([{ texto: "Una casa tranquila." }]);
});

// Change ajustes-formularios-fechas (campos-texto-largo): the review and translation textareas. It
// lives here, on this file's own reviews, because any review created or deleted by a spec on the
// other worker changes the full set that Subir / Bajar send, and the server then refuses the reorder
// (RCA .architect-team/rca/master-fix-r1-resenas-conjunto-20261203.json). Nothing is saved.
test("review and translation textareas: guides present, both grow with 8 lines", async ({ page }) => {
  // Ana: a Spanish original with an English translation row, created and deleted by this file.
  const id = idDe(`${PREFIJO} A.`);
  const textoAntes = queryLocal(`SELECT texto FROM resenas WHERE id = ${id}`);
  await page.goto("/panel/resenas");
  const row = fila(page, id);
  await row.locator("summary", { hasText: "traducciones" }).click();
  const tr = page.locator(`#tr-${id}-en`);
  await expect(tr).toBeVisible();
  await expect(tr).toHaveAttribute("placeholder", GUIAS.guiaTraduccion);
  await expect(tr).toHaveAttribute("data-area-texto", "");
  const trAntes = await alto(tr);
  await tr.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("\nlínea".repeat(8));
  expect(await alto(tr)).toBeGreaterThan(trAntes);

  await row.getByRole("button", { name: "Editar" }).click();
  const texto = page.locator(`#r${id}-texto`);
  await expect(texto).toHaveAttribute("placeholder", GUIAS.guiaTexto);
  await expect(texto).toHaveAttribute("data-area-texto", "");
  const antes = await alto(texto);
  await texto.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.type("\nlínea".repeat(8));
  expect(await alto(texto)).toBeGreaterThan(antes);
  await row.getByRole("form", { name: "Editar reseña" }).getByRole("button", { name: "Cancelar" }).click();
  expect(queryLocal(`SELECT texto FROM resenas WHERE id = ${id}`)).toEqual(textoAntes);
});

test("edit nombre, Mes/Año and idioma original of a hidden review: row, date, language and D1 follow; translation targets follow the language", async ({ page }) => {
  const ana = idDe(`${PREFIJO} A.`);
  await page.goto("/panel/resenas");
  const row = fila(page, ana);
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar reseña" });
  await sinSelectorDeMes(edit);
  await expect(edit.getByLabel("Iniciales del huésped")).toHaveValue(`${PREFIJO} A.`);
  await expect(edit.getByLabel("Mes")).toHaveValue("01");
  await expect(edit.getByLabel("Año")).toHaveValue("2025");
  await expect(edit.getByLabel("idioma original")).toHaveValue("es");
  await expect(edit.getByLabel("visible en el sitio")).not.toBeChecked();
  await edit.getByLabel("Plataforma").selectOption("vrbo");
  await edit.getByLabel("Iniciales del huésped").fill(`${PREFIJO} A. M.`);
  await edit.getByLabel("Mes").selectOption({ label: "febrero" });
  await edit.getByLabel("Año").selectOption("2024");
  await edit.getByLabel("idioma original").selectOption({ label: "francés" });
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === `/panel/resenas/${ana}`, { timeout: 40_000 }),
    edit.getByRole("button", { name: "Guardar reseña" }).click(),
  ]);
  expect(res.status()).toBe(200);
  expect(JSON.parse(res.request().postData() ?? "{}")).toMatchObject({
    nombre: `${PREFIJO} A. M.`,
    fecha: "2024-02",
    texto: "Una casa tranquila.",
    idioma_original: "fr",
    visible: false,
  });
  await expect(row.getByRole("form", { name: "Editar reseña" })).toHaveCount(0);
  await expect(row).toContainText(`${PREFIJO} A. M.`);
  await expect(row.locator("[data-resena-fecha]")).toHaveText("febrero 2024");
  await expect(row).toContainText("febrero 2024 · francés · VRBO · oculta");
  await expect(row.locator("[data-resena-estado]")).toHaveText("oculta");
  expect(queryLocal(`SELECT nombre, fecha, texto, idioma_original, visible FROM resenas WHERE id = ${ana}`)).toEqual([
    { nombre: `${PREFIJO} A. M.`, fecha: "2024-02", texto: "Una casa tranquila.", idioma_original: "fr", visible: 0 },
  ]);
  expect(traducciones(ana).map((f) => f.idioma)).toEqual(["de", "en", "es"]);
  // The saved values come back into the edit form.
  await row.getByRole("button", { name: "Editar" }).click();
  const otra = row.getByRole("form", { name: "Editar reseña" });
  await expect(otra.getByLabel("Iniciales del huésped")).toHaveValue(`${PREFIJO} A. M.`);
  await expect(otra.getByLabel("Mes")).toHaveValue("02");
  await expect(otra.getByLabel("Año")).toHaveValue("2024");
  await expect(otra.getByLabel("idioma original")).toHaveValue("fr");
  await otra.getByRole("button", { name: "Cancelar" }).click();
});

test("axe: no violation with review rows, the open translations, the edit form, field errors and the delete confirm", async ({ page }) => {
  const id = idDe(`${PREFIJO} E.`);
  await page.goto("/panel/resenas");
  const row = fila(page, id);
  await expect(row).toBeVisible();
  expect(await violaciones(page), "rows").toEqual([]);
  await row.locator("summary", { hasText: "traducciones" }).click();
  await expect(row.locator('[data-traduccion="fr"]').getByLabel("traducción al francés")).toBeVisible();
  expect(await violaciones(page), "translations open").toEqual([]);

  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar reseña" });
  await expect(edit).toBeVisible();
  expect(await violaciones(page), "edit form").toEqual([]);
  // A refused edit (empty texto, 400, nothing written): the field-error state.
  await edit.getByLabel("texto original").fill("");
  await edit.getByRole("button", { name: "Guardar reseña" }).click();
  await expect(edit.getByLabel("texto original")).toHaveAttribute("aria-invalid", "true");
  expect(await violaciones(page), "edit error").toEqual([]);
  await edit.getByRole("button", { name: "Cancelar" }).click();

  // The create form's field errors (refused, nothing written).
  const form = page.getByRole("form", { name: "Nueva reseña" });
  await form.getByRole("button", { name: "Guardar reseña" }).click();
  await expect(form.getByLabel("Iniciales del huésped")).toHaveAttribute("aria-invalid", "true");
  expect(await violaciones(page), "create errors").toEqual([]);

  await row.getByRole("button", { name: "Borrar" }).click();
  await expect(row.getByText("¿Borrar esta reseña y sus traducciones?")).toBeVisible();
  expect(await violaciones(page), "delete confirm").toEqual([]);
  expect(queryLocal(`SELECT texto FROM resenas WHERE id = ${id}`)).toEqual([{ texto: "A quiet, beautiful house by the sea. We loved it." }]);
});

test("Cancelar in the two-step delete keeps the review; no request is sent", async ({ page }) => {
  const id = idDe(`${PREFIJO} E.`);
  await page.goto("/panel/resenas");
  const row = fila(page, id);
  let peticiones = 0;
  page.on("request", (r) => new URL(r.url()).pathname === `/panel/resenas/${id}` && peticiones++);
  await row.getByRole("button", { name: "Borrar" }).click();
  await expect(row.getByText("¿Borrar esta reseña y sus traducciones?")).toBeVisible();
  await row.getByRole("button", { name: "Cancelar" }).click();
  await expect(row.getByText("¿Borrar esta reseña y sus traducciones?")).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Confirmar borrado" })).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Borrar" })).toBeVisible();
  await expect(row.getByRole("button", { name: "Editar" })).toBeVisible();
  expect(peticiones).toBe(0);
  expect(queryLocal(`SELECT id FROM resenas WHERE id = ${id}`)).toHaveLength(1);
  expect(traducciones(id)).toHaveLength(3);
});

test("two-step delete removes the review and its translations", async ({ page }) => {
  const id = idDe(`${PREFIJO} E.`);
  await page.goto("/panel/resenas");
  const row = fila(page, id);
  await row.getByRole("button", { name: "Borrar" }).click();
  await expect(row.getByText("¿Borrar esta reseña y sus traducciones?")).toBeVisible();
  expect(queryLocal(`SELECT id FROM resenas WHERE id = ${id}`)).toHaveLength(1);
  await row.getByRole("button", { name: "Confirmar borrado" }).click();
  await expect(page.locator(`li[data-resena-id="${id}"]`)).toHaveCount(0);
  expect(queryLocal(`SELECT id FROM resenas WHERE id = ${id}`)).toEqual([]);
  expect(traducciones(id)).toEqual([]);
});
