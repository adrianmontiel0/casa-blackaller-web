// @not-prod-safe — creates, edits, reorders, hides and deletes reviews (and seeds visible ones) in the LOCAL :8787 D1 through the panel UI and queryLocal; resets every review in beforeAll/afterAll.
// R10-1, R10-2, R10-3 public side (task adm-6.6; design D-9, D-10, D-11, D-15): reviews managed in
// /panel/resenas through real clicks reach the home carousel in the page language — translated text
// with the "traducido del …" note only when the shown text is a translation, `lang` on text in
// another known language, N slides / N dots / "reseña NN de N" with prev/next wrap and the dots, order
// and visibility from D1 (Ocultar, Mostrar and the edit form's visible switch), and the 10-visible cap refused in the panel. Runs in the serial `estado-publico` project (workers: 1).
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { queryLocal, ROOT } from "../integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);
test.use({ reducedMotion: "reduce" });

/** The preview Worker reads `.dev.vars`: with a key the save translates (automatica), else pendiente. */
const CON_CLAVE = (() => {
  const file = path.join(ROOT, ".dev.vars");
  return existsSync(file) && /^ANTHROPIC_API_KEY=\S+/m.test(readFileSync(file, "utf8"));
})();
const T = "2026-11-30T00:00:00.000Z";
const ORIGINAL = "A quiet, beautiful house by the sea.";
const ORIGINAL_2 = "A quiet, beautiful house by the sea. We loved the light.";
const ES_MANUAL = "Una casa tranquila y hermosa junto al mar.";
const FR_MANUAL = "Une maison calme et belle au bord de la mer.";

function resetear() {
  queryLocal(
    "DELETE FROM resena_traducciones; DELETE FROM resenas; " +
      "UPDATE ajustes SET airbnb_calificacion = NULL, airbnb_resenas = NULL, airbnb_url = NULL, airbnb_resenas_url = NULL, vrbo_calificacion = NULL, vrbo_resenas = NULL, vrbo_url = NULL, vrbo_resenas_url = NULL, sello_superanfitrion = 0, sello_luxe = 0 WHERE id = 1 " +
      "AND (airbnb_calificacion IS NOT NULL OR airbnb_resenas IS NOT NULL OR airbnb_url IS NOT NULL OR airbnb_resenas_url IS NOT NULL OR vrbo_calificacion IS NOT NULL OR vrbo_resenas IS NOT NULL OR vrbo_url IS NOT NULL OR vrbo_resenas_url IS NOT NULL OR sello_superanfitrion = 1 OR sello_luxe = 1);",
  );
}
test.beforeAll(resetear);
test.afterAll(resetear);

const idDe = (nombre: string) => Number(queryLocal(`SELECT id FROM resenas WHERE nombre = '${nombre}'`)[0]?.["id"]);
const traduccion = (id: number, idioma: string) =>
  queryLocal(`SELECT texto, estado FROM resena_traducciones WHERE resena_id = ${id} AND idioma = '${idioma}'`)[0] as { texto: string | null; estado: string } | undefined;

async function crear(page: Page, d: { nombre: string; mes: string; anio: string; texto: string; idioma: string }) {
  await page.goto("/panel/resenas");
  const form = page.getByRole("form", { name: "Nueva reseña" });
  await form.getByLabel("Plataforma").selectOption(d.nombre === "L." ? "vrbo" : "airbnb");
  await form.getByLabel("Iniciales del huésped").fill(d.nombre);
  await form.getByLabel("Mes").selectOption({ label: d.mes });
  await form.getByLabel("Año").selectOption(d.anio);
  await form.getByLabel("texto original").fill(d.texto);
  await form.getByLabel("idioma original").selectOption({ label: d.idioma });
  await form.getByLabel("visible en el sitio").setChecked(true);
  await form.getByRole("button", { name: "Guardar reseña" }).click();
  await expect(form.getByRole("status")).toHaveText("Reseña guardada.", { timeout: 60_000 });
  return idDe(d.nombre);
}
const fila = (page: Page, id: number) => page.locator(`li[data-resena-id="${id}"]`);
const slides = (page: Page) => page.locator("#huespedes figure.slide");
const visible = (page: Page) => page.locator("#huespedes figure.slide:visible");
const dots = (page: Page) => page.locator("#huespedes .dots button");

async function guardarTraduccion(page: Page, id: number, idioma: string, etiqueta: string, texto: string) {
  const row = fila(page, id);
  const details = row.locator("details[data-traducciones]");
  if (!(await details.evaluate((d) => (d as HTMLDetailsElement).open))) await row.locator("summary", { hasText: "traducciones" }).click();
  const tr = row.locator(`[data-traduccion="${idioma}"]`);
  await tr.getByLabel(etiqueta).fill(texto);
  await tr.getByRole("button", { name: "Guardar traducción" }).click();
  await expect(row.locator(`[data-traduccion="${idioma}"] [data-estado-texto]`)).toHaveText("estado: revisada");
}

test("R10-1: an English review reaches /en/ as the original and /es/ per its translation state", async ({ page }) => {
  const id = await crear(page, { nombre: "E.", mes: "octubre", anio: "2026", texto: ORIGINAL, idioma: "inglés" });
  expect(queryLocal(`SELECT visible, idioma_original FROM resenas WHERE id = ${id}`)).toEqual([{ visible: 1, idioma_original: "en" }]);
  for (const idioma of ["es", "fr", "de"]) expect(traduccion(id, idioma)?.estado).toBe(CON_CLAVE ? "automatica" : "pendiente");

  await page.goto("/en/");
  await expect(slides(page)).toHaveCount(1);
  await expect(dots(page)).toHaveCount(0);
  await expect(page.locator("#huespedes button")).toHaveCount(0);
  const en = visible(page);
  await expect(en.locator("blockquote")).toHaveText(`“${ORIGINAL}”`);
  await expect(en.locator("blockquote")).not.toHaveAttribute("lang", /.*/);
  await expect(en.locator("[data-traducido]")).toHaveCount(0);
  await expect(en.locator("figcaption")).toHaveText("E. · Airbnb · October 2026 · review 01 of 1");

  await page.goto("/es/");
  const es = visible(page);
  await expect(es.locator("figcaption")).toHaveText("E. · Airbnb · octubre de 2026 · reseña 01 de 1");
  if (CON_CLAVE) {
    const texto = traduccion(id, "es")!.texto!;
    await expect(es.locator("blockquote")).toHaveText(`“${texto}”`);
    await expect(es.locator("blockquote")).not.toHaveAttribute("lang", /.*/);
    await expect(es.locator("[data-traducido]")).toHaveText("traducido del inglés");
  } else {
    // Pending translation → the English original, marked as English (WCAG 3.1.2), with no note.
    await expect(es.locator("blockquote")).toHaveText(`“${ORIGINAL}”`);
    await expect(es.locator("blockquote")).toHaveAttribute("lang", "en");
    await expect(es.locator("[data-traducido]")).toHaveCount(0);
    await expect(page.getByText("traducido del inglés")).toHaveCount(0);
  }
});

test("R10-2: manual es/fr translations become revisada and show with the note; an original change makes fr desactualizada", async ({ page }) => {
  const id = idDe("E.");
  await page.goto("/panel/resenas");
  await guardarTraduccion(page, id, "es", "traducción al español", ES_MANUAL);
  await guardarTraduccion(page, id, "fr", "traducción al francés", FR_MANUAL);
  expect(traduccion(id, "es")).toEqual({ texto: ES_MANUAL, estado: "revisada" });
  expect(traduccion(id, "fr")).toEqual({ texto: FR_MANUAL, estado: "revisada" });

  await page.goto("/es/");
  await expect(visible(page).locator("blockquote")).toHaveText(`“${ES_MANUAL}”`);
  await expect(visible(page).locator("blockquote")).not.toHaveAttribute("lang", /.*/);
  await expect(visible(page).locator("[data-traducido]")).toHaveText("traducido del inglés");
  await expect(visible(page).locator("[data-traducido]")).toHaveClass(/\bmono\b/);
  await page.goto("/fr/");
  await expect(visible(page).locator("blockquote")).toHaveText(`« ${FR_MANUAL} »`);
  await expect(visible(page).locator("[data-traducido]")).toHaveText("traduit de l'anglais");
  await expect(visible(page).locator("figcaption")).toHaveText("E. · Airbnb · octobre 2026 · avis 01 sur 1");

  // The original changes: revisada → desactualizada with its text kept; de is regenerated (key) or pendiente.
  const deAntes = traduccion(id, "de")!;
  await page.goto("/panel/resenas");
  const row = fila(page, id);
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar reseña" });
  await edit.getByLabel("texto original").fill(ORIGINAL_2);
  await edit.getByRole("button", { name: "Guardar reseña" }).click();
  await expect(row.locator("[data-resena-texto]")).toHaveText(ORIGINAL_2, { timeout: 60_000 });
  expect(traduccion(id, "fr")).toEqual({ texto: FR_MANUAL, estado: "desactualizada" });
  const de = traduccion(id, "de")!;
  if (CON_CLAVE) {
    expect(de.estado).toBe("automatica");
    expect(de.texto).not.toBe(deAntes.texto);
  } else {
    expect(de).toEqual({ texto: null, estado: "pendiente" });
  }
  await row.locator("summary", { hasText: "traducciones" }).click();
  await expect(row.locator('[data-traduccion="fr"] [data-estado-texto]')).toHaveText("estado: desactualizada");
  // A desactualizada text is still a translation: shown with the note, unchanged.
  await page.goto("/fr/");
  await expect(visible(page).locator("blockquote")).toHaveText(`« ${FR_MANUAL} »`);
  await expect(visible(page).locator("[data-traducido]")).toHaveText("traduit de l'anglais");
  // /en/ shows the new original, no note, no lang.
  await page.goto("/en/");
  await expect(visible(page).locator("blockquote")).toHaveText(`“${ORIGINAL_2}”`);
  await expect(visible(page).locator("blockquote")).not.toHaveAttribute("lang", /.*/);
  await expect(visible(page).locator("[data-traducido]")).toHaveCount(0);
});

test("R10-3: three visible reviews → 3 dots and wrap; Subir and Ocultar are reflected in the carousel", async ({ page }) => {
  const lucia = await crear(page, { nombre: "L.", mes: "marzo", anio: "2025", texto: "Una casa preciosa frente al mar.", idioma: "español" });
  const marc = await crear(page, { nombre: "M.", mes: "enero", anio: "2025", texto: "Todo perfecto, volveremos.", idioma: "español" });
  const emily = idDe("E.");

  await page.goto("/es/");
  await expect(dots(page)).toHaveCount(3);
  await expect(visible(page).locator("figcaption")).toHaveText("E. · Airbnb · octubre de 2026 · reseña 01 de 3");
  const next = page.getByRole("button", { name: "Reseña siguiente" });
  await next.click();
  await expect(visible(page).locator("figcaption")).toHaveText("L. · VRBO · marzo de 2025 · reseña 02 de 3");
  await next.click();
  await expect(visible(page).locator("figcaption")).toHaveText("M. · Airbnb · enero de 2025 · reseña 03 de 3");
  await expect(visible(page).locator("blockquote")).not.toHaveAttribute("lang", /.*/);
  await next.click();
  await expect(visible(page).locator("figcaption")).toHaveText("E. · Airbnb · octubre de 2026 · reseña 01 de 3");
  // Backwards with N = 3 real reviews: 01 wraps to 03, then 02.
  const prev = page.getByRole("button", { name: "Reseña anterior" });
  await prev.click();
  await expect(visible(page).locator("figcaption")).toHaveText("M. · Airbnb · enero de 2025 · reseña 03 de 3");
  await expect(dots(page).nth(2)).toHaveAttribute("aria-current", "true");
  await prev.click();
  await expect(visible(page).locator("figcaption")).toHaveText("L. · VRBO · marzo de 2025 · reseña 02 de 3");
  await expect(visible(page)).toHaveCount(1);

  await page.goto("/panel/resenas");
  await fila(page, lucia).getByRole("button", { name: "Subir" }).click();
  await expect(page.locator("ol[data-resenas] > li").first()).toHaveAttribute("data-resena-id", String(lucia));
  await fila(page, marc).getByRole("button", { name: "Ocultar" }).click();
  await expect(fila(page, marc).locator("[data-resena-estado]")).toHaveText("oculta");
  expect(queryLocal(`SELECT visible FROM resenas WHERE id = ${marc}`)).toEqual([{ visible: 0 }]);

  await page.goto("/es/");
  await expect(dots(page)).toHaveCount(2);
  await expect(visible(page).locator("figcaption")).toHaveText("L. · VRBO · marzo de 2025 · reseña 01 de 2");
  await page.getByRole("button", { name: "Reseña siguiente" }).click();
  await expect(visible(page).locator("figcaption")).toHaveText("E. · Airbnb · octubre de 2026 · reseña 02 de 2");
  await expect(page.locator("#huespedes")).not.toContainText("M.");
  await expect(page.locator("#huespedes")).not.toContainText("Todo perfecto, volveremos.");
  expect(emily).toBeGreaterThan(0);
});

test("R10-3: Mostrar on a hidden review (2 visible) shows it: 200, row and counter update, D1 visible=1, back in the carousel", async ({ page }) => {
  const marc = idDe("M.");
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 2 }]);
  await page.goto("/panel/resenas");
  await expect(page.locator("[data-contador-visibles]")).toHaveText("2 de 10 visibles");
  const row = fila(page, marc);
  await expect(row).toHaveAttribute("data-visible", "0");
  await expect(row.locator("[data-resena-estado]")).toHaveText("oculta");
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === `/panel/resenas/${marc}`),
    row.getByRole("button", { name: "Mostrar" }).click(),
  ]);
  expect(res.status()).toBe(200);
  expect(JSON.parse(res.request().postData() ?? "{}")).toMatchObject({ visible: true, nombre: "M.", fecha: "2025-01" });
  await expect(row).toHaveAttribute("data-visible", "1");
  await expect(row.locator("[data-resena-estado]")).toHaveText("visible");
  await expect(row.getByRole("button", { name: "Ocultar" })).toBeVisible();
  await expect(row.getByRole("alert")).toHaveCount(0);
  await expect(page.locator("[data-contador-visibles]")).toHaveText("3 de 10 visibles");
  expect(queryLocal(`SELECT visible FROM resenas WHERE id = ${marc}`)).toEqual([{ visible: 1 }]);

  await page.goto("/es/");
  await expect(dots(page)).toHaveCount(3);
  await expect(visible(page).locator("figcaption")).toHaveText("L. · VRBO · marzo de 2025 · reseña 01 de 3");
  await page.getByRole("button", { name: "Reseña anterior" }).click();
  await expect(visible(page).locator("figcaption")).toHaveText("M. · Airbnb · enero de 2025 · reseña 03 de 3");
  await expect(visible(page).locator("blockquote")).toHaveText("“Todo perfecto, volveremos.”");

  // Back to 2 visible for the cap test below (Ocultar, through the panel).
  await page.goto("/panel/resenas");
  await fila(page, marc).getByRole("button", { name: "Ocultar" }).click();
  await expect(fila(page, marc).locator("[data-resena-estado]")).toHaveText("oculta");
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 2 }]);
});

test("R10-3: the edit form's visible switch shows a hidden review (Editar → Guardar reseña) and hides it again", async ({ page }) => {
  const marc = idDe("M.");
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 2 }]);
  await page.goto("/panel/resenas");
  const row = fila(page, marc);
  await row.getByRole("button", { name: "Editar" }).click();
  let edit = row.getByRole("form", { name: "Editar reseña" });
  const casilla = () => edit.getByLabel("visible en el sitio");
  await expect(casilla()).toBeEnabled();
  await expect(casilla()).not.toBeChecked();
  await expect(edit.getByText("Ya hay 10 reseñas visibles: se guardará oculta.")).toHaveCount(0);
  await casilla().check();
  const [on] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === `/panel/resenas/${marc}`, { timeout: 60_000 }),
    edit.getByRole("button", { name: "Guardar reseña" }).click(),
  ]);
  expect(on.status()).toBe(200);
  expect(JSON.parse(on.request().postData() ?? "{}")).toMatchObject({ visible: true, nombre: "M.", fecha: "2025-01" });
  await expect(row.getByRole("form", { name: "Editar reseña" })).toHaveCount(0);
  await expect(row).toHaveAttribute("data-visible", "1");
  await expect(row.locator("[data-resena-estado]")).toHaveText("visible");
  await expect(page.locator("[data-contador-visibles]")).toHaveText("3 de 10 visibles");
  expect(queryLocal(`SELECT visible FROM resenas WHERE id = ${marc}`)).toEqual([{ visible: 1 }]);
  await page.goto("/es/");
  await expect(dots(page)).toHaveCount(3);
  await expect(page.locator("#huespedes")).toContainText("Todo perfecto, volveremos.");

  // Unchecking the switch in the edit form hides it again.
  await page.goto("/panel/resenas");
  await fila(page, marc).getByRole("button", { name: "Editar" }).click();
  edit = fila(page, marc).getByRole("form", { name: "Editar reseña" });
  await expect(casilla()).toBeChecked();
  await casilla().uncheck();
  const [off] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === `/panel/resenas/${marc}`, { timeout: 60_000 }),
    edit.getByRole("button", { name: "Guardar reseña" }).click(),
  ]);
  expect(off.status()).toBe(200);
  expect(JSON.parse(off.request().postData() ?? "{}")).toMatchObject({ visible: false });
  await expect(fila(page, marc)).toHaveAttribute("data-visible", "0");
  await expect(fila(page, marc).locator("[data-resena-estado]")).toHaveText("oculta");
  await expect(page.locator("[data-contador-visibles]")).toHaveText("2 de 10 visibles");
  expect(queryLocal(`SELECT visible FROM resenas WHERE id = ${marc}`)).toEqual([{ visible: 0 }]);
  await page.goto("/es/");
  await expect(dots(page)).toHaveCount(2);
  await expect(page.locator("#huespedes")).not.toContainText("Todo perfecto, volveremos.");
});

test("R10-3: with 10 visible the 11th (Mostrar) is refused in the panel with the limit message; the carousel shows 10", async ({ page }) => {
  // 2 visible (L., E.) + 8 seeded visible = 10.
  const valores = Array.from({ length: 8 }, (_, k) => `('airbnb', 'Huésped ${k + 1}', '2024-0${k + 1}', 'Reseña de prueba ${k + 1}.', 'es', 1, ${100 + k}, '${T}', '${T}')`).join(", ");
  queryLocal(`INSERT INTO resenas (plataforma, nombre, fecha, texto, idioma_original, visible, orden, creado_en, actualizado_en) VALUES ${valores};`);
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 10 }]);
  const marc = idDe("M.");

  await page.goto("/panel/resenas");
  await expect(page.locator("[data-contador-visibles]")).toHaveText("10 de 10 visibles");
  // At the cap the create form's visible switch is unchecked and disabled, with the reason.
  const nueva = page.getByRole("form", { name: "Nueva reseña" });
  await expect(nueva.getByLabel("visible en el sitio")).toBeDisabled();
  await expect(nueva.getByLabel("visible en el sitio")).not.toBeChecked();
  await expect(nueva.getByText("Ya hay 10 reseñas visibles: se guardará oculta.")).toBeVisible();
  const row = fila(page, marc);
  // The edit form of a HIDDEN review: its visible switch is disabled and unchecked, with the reason.
  await row.getByRole("button", { name: "Editar" }).click();
  const edit = row.getByRole("form", { name: "Editar reseña" });
  await expect(edit.getByLabel("visible en el sitio")).toBeDisabled();
  await expect(edit.getByLabel("visible en el sitio")).not.toBeChecked();
  await expect(edit.getByText("Ya hay 10 reseñas visibles: se guardará oculta.")).toBeVisible();
  await edit.getByRole("button", { name: "Cancelar" }).click();
  await expect(row.getByRole("form", { name: "Editar reseña" })).toHaveCount(0);
  // The edit form of a VISIBLE review keeps its switch enabled (it may be hidden at the cap).
  const luciaRow = fila(page, idDe("L."));
  await luciaRow.getByRole("button", { name: "Editar" }).click();
  const editLucia = luciaRow.getByRole("form", { name: "Editar reseña" });
  await expect(editLucia.getByLabel("visible en el sitio")).toBeEnabled();
  await expect(editLucia.getByLabel("visible en el sitio")).toBeChecked();
  await expect(editLucia.getByText("Ya hay 10 reseñas visibles: se guardará oculta.")).toHaveCount(0);
  await editLucia.getByRole("button", { name: "Cancelar" }).click();
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === `/panel/resenas/${marc}`),
    row.getByRole("button", { name: "Mostrar" }).click(),
  ]);
  expect(res.status()).toBe(400);
  expect(await res.json()).toEqual({ error: "validation", fields: { visible: "max_visibles" } });
  await expect(row.getByRole("alert")).toHaveText("Ya hay 10 reseñas visibles. Oculta una antes de mostrar otra.");
  // The shared warning (change ajustes-formularios-fechas D-7): p[data-form-error] in the error colour.
  await expect(row.getByRole("alert").locator("[data-form-error]")).toHaveCSS("color", "rgb(154, 59, 38)");
  expect(queryLocal(`SELECT visible FROM resenas WHERE id = ${marc}`)).toEqual([{ visible: 0 }]);
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 10 }]);

  await page.goto("/es/");
  await expect(dots(page)).toHaveCount(10);
  await expect(visible(page).locator("figcaption")).toHaveText("L. · VRBO · marzo de 2025 · reseña 01 de 10");
  const next = page.getByRole("button", { name: "Reseña siguiente" });
  for (let k = 0; k < 3; k++) await next.click();
  await expect(visible(page).locator("figcaption")).toContainText("reseña 04 de 10");
  for (let k = 1; k <= 10; k++) {
    const dot = page.getByRole("button", { name: `Reseña ${k}`, exact: true });
    await dot.click();
    await expect(visible(page).locator("figcaption")).toContainText(`reseña ${String(k).padStart(2, "0")} de 10`);
    await expect(dot).toHaveClass("on");
    await expect(dot).toHaveAttribute("aria-current", "true");
  }
  await next.click();
  await expect(visible(page).locator("figcaption")).toContainText("reseña 01 de 10");
  await page.getByRole("button", { name: "Reseña anterior" }).click();
  await expect(visible(page).locator("figcaption")).toHaveText("H. · Airbnb · agosto de 2024 · reseña 10 de 10");
});

test("R10-3: creating an 11th visible review from a stale tab (form loaded at 9, cap reached in another tab) is refused under the switch; nothing is written", async ({ page, context }) => {
  // resenas spec, "Eleventh visible review rejected" — the create path. Starts at 10 visible (test above).
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 10 }]);
  const huesped = idDe("Huésped 8");
  // Tab A: Ocultar one review (10 → 9); the create form's visible switch becomes enabled and checked.
  await page.goto("/panel/resenas");
  await fila(page, huesped).getByRole("button", { name: "Ocultar" }).click();
  await expect(page.locator("[data-contador-visibles]")).toHaveText("9 de 10 visibles");
  const nueva = page.getByRole("form", { name: "Nueva reseña" });
  const casilla = nueva.getByLabel("visible en el sitio");
  await expect(casilla).toBeEnabled();
  await expect(casilla).toBeChecked();
  await expect(nueva.getByText("Ya hay 10 reseñas visibles: se guardará oculta.")).toHaveCount(0);

  // Tab B: Mostrar it again (9 → 10). Tab A still shows the form as loaded at 9.
  const otra = await context.newPage();
  await otra.goto("/panel/resenas");
  await fila(otra, huesped).getByRole("button", { name: "Mostrar" }).click();
  await expect(otra.locator("[data-contador-visibles]")).toHaveText("10 de 10 visibles");
  await otra.close();
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 10 }]);

  // Tab A: a new review saved as visible is refused with the limit message under the switch.
  await nueva.getByLabel("Plataforma").selectOption("airbnb");
  await nueva.getByLabel("Iniciales del huésped").fill("P. V.");
  await nueva.getByLabel("Mes").selectOption({ label: "mayo" });
  await nueva.getByLabel("Año").selectOption("2025");
  await nueva.getByLabel("texto original").fill("Reseña enviada desde una pestaña vieja.");
  await nueva.getByLabel("idioma original").selectOption({ label: "español" });
  await expect(casilla).toBeChecked();
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/resenas/crear"),
    nueva.getByRole("button", { name: "Guardar reseña" }).click(),
  ]);
  expect(res.status()).toBe(400);
  expect(JSON.parse(res.request().postData() ?? "{}")).toMatchObject({ visible: true, nombre: "P. V.", fecha: "2025-05" });
  expect(await res.json()).toEqual({ error: "validation", fields: { visible: "max_visibles" } });
  await expect(nueva.locator("#nueva-visible-error")).toHaveText("Ya hay 10 reseñas visibles. Oculta una antes de mostrar otra.");
  await expect(casilla).toHaveAttribute("aria-invalid", "true");
  await expect(casilla).toHaveAttribute("aria-describedby", "nueva-visible-error");
  // Shared error mechanism (change ajustes-formularios-fechas D-7): summary with one link, focus on it.
  await expect(nueva.locator("[data-form-errors] [data-resumen]")).toHaveText("Revisa 1 dato:");
  await expect(nueva.locator("[data-form-errors] a[data-error-link]")).toHaveText(["visible en el sitio"]);
  await expect(nueva.locator("#nueva-visible-error")).not.toHaveAttribute("role", /.*/);
  await expect(nueva.getByRole("status")).toHaveCount(0);
  // The typed values are kept; D1 is unchanged.
  await expect(nueva.getByLabel("Iniciales del huésped")).toHaveValue("P. V.");
  await expect(nueva.getByLabel("texto original")).toHaveValue("Reseña enviada desde una pestaña vieja.");
  expect(queryLocal("SELECT id FROM resenas WHERE nombre = 'P. V.'")).toEqual([]);
  expect(queryLocal("SELECT COUNT(*) AS n FROM resenas WHERE visible = 1")).toEqual([{ n: 10 }]);
});
