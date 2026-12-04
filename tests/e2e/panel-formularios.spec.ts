// @not-prod-safe — seeds blocks / proposals and saves proposals in the LOCAL D1 (dev bypass); deletes only its own rows (2032-05).
// Change ajustes-formularios-fechas, task 3.5: every panel scenario of selector-fechas,
// errores-formulario and campos-texto-largo, through the UI only, against the real Worker on :8787
// (ACCESS_DEV_BYPASS=1, SITE_ENV=development: no login step) and, for the expired session, the
// real Access guard of the :8788 production simulation (P-07). Owns the month window 2032-05; the
// review textareas are covered in panel-resenas.spec.ts on that file's own reviews. Fault injection only as an abort (never a fabricated body).
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { todayInMazatlan } from "../../src/lib/fechas.ts";
import { PROD, queryLocal, ROOT } from "./integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(90_000);

type Panel = {
  comun: { sesionCaducada: string; fechas: Record<string, string>; resumen: Record<string, string> };
  propuestas: { form: { guiaTexto: string; guiaIncluye: string; guiaNoIncluye: string; errors: Record<string, string> } };
  calendario: { bloqueos: { guiaNota: string } };
  airbnb: { errors: { out_of_range: string } };
};
const P = JSON.parse(readFileSync(path.join(ROOT, "src/i18n/panel.json"), "utf8")) as Panel;
const F = P.comun.fechas;
const ERROR = "rgb(154, 59, 38)";
const T = "2026-12-03T00:00:00.000Z";
const SLUG = "e2eFormularios2032may";
const GRUPOS = ["Familia Prueba fechas", "Familia Prueba errores", "Familia Prueba red", "Familia Prueba crecer"];

function limpiar() {
  queryLocal(
    "DELETE FROM bloqueos WHERE llegada LIKE '2032-05-%';" +
      `DELETE FROM propuestas WHERE slug = '${SLUG}' OR grupo IN (${GRUPOS.map((g) => `'${g}'`).join(", ")});`,
  );
}
test.beforeAll(limpiar);
test.afterAll(limpiar);

/** Test data setup only: manual blocks A (05-04..07) and B (05-12..15), a confirmed proposal 05-20..23 with its block. */
function sembrar() {
  queryLocal(
    `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2032-05-04', '2032-05-07', 'A', '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, nota, creado_en, actualizado_en) VALUES ('manual', '2032-05-12', '2032-05-15', 'B', '${T}', '${T}');` +
      `INSERT INTO propuestas (slug, idioma, grupo, fechas, incluye, confirmada, creado_en, actualizado_en) VALUES ('${SLUG}', 'es', NULL, '{"llegada":"2032-05-20","salida":"2032-05-23"}', 'uno\ndos\ntres\ncuatro\ncinco', 1, '${T}', '${T}');` +
      `INSERT INTO bloqueos (origen, llegada, salida, propuesta_id, creado_en, actualizado_en) SELECT 'propuesta', '2032-05-20', '2032-05-23', id, '${T}', '${T}' FROM propuestas WHERE slug = '${SLUG}';`,
  );
}
const idPropuesta = () => Number(queryLocal(`SELECT id FROM propuestas WHERE slug = '${SLUG}'`)[0]?.["id"]);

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

async function libres(r: Locator, fechas: string[]) {
  for (const f of fechas) {
    await expect(dia(r, f), f).not.toHaveAttribute("aria-disabled", /.*/);
    await expect(dia(r, f), f).not.toHaveAttribute("data-ocupada", /.*/);
  }
}
async function tachadas(r: Locator, fechas: string[]) {
  for (const f of fechas) {
    await expect(dia(r, f), f).toHaveAttribute("aria-disabled", "true");
    await expect(dia(r, f), f).toHaveCSS("text-decoration-line", "line-through");
    await expect(dia(r, f), f).toHaveAttribute("aria-label", new RegExp(F.ocupada as string));
  }
}
const mayo = (...dias: number[]) => dias.map((d) => `2032-05-${String(d).padStart(2, "0")}`);

const borde = (l: Locator) => l.evaluate((el) => getComputedStyle(el).borderBottomColor);
const alto = (l: Locator) => l.evaluate((el) => el.getBoundingClientRect().height);

test.describe("dates: the site's own picker in the panel", () => {
  test.beforeAll(sembrar);

  test("no native date input; every date field is an empty combobox with its guide (calendario, nueva)", async ({ page }) => {
    await page.goto("/panel/calendario?mes=2032-05");
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    for (const [id, guia] of [
      ["nb-llegada", F.guiaLlegada],
      ["nb-salida", F.guiaSalida],
    ] as const) {
      const c = page.locator(`#${id}`);
      await expect(c).toHaveAttribute("type", "text");
      await expect(c).toHaveAttribute("role", "combobox");
      await expect(c).toHaveAttribute("inputmode", "none");
      await expect(c).toHaveAttribute("aria-haspopup", "dialog");
      await expect(c).toHaveAttribute("data-campo-fecha", "");
      await expect(c).toHaveValue("");
      await expect(c).toHaveAttribute("placeholder", guia as string);
    }
    // The honest empty state: saving with both dates empty marks llegada and focuses it.
    const form = page.locator("form[data-nuevo-bloqueo]");
    await form.getByRole("button", { name: "Bloquear fechas" }).click();
    await expect(page.locator("#nb-llegada-error")).toHaveText("Este dato es necesario.");
    await expect(page.locator("#nb-llegada")).toBeFocused();
    await expect(form.locator("[data-resumen]")).toHaveText(P.comun.resumen.faltanVarios!.replace("{n}", "2"));

    await page.goto("/panel/propuestas/nueva");
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    for (const [id, guia] of [
      ["p-llegada", F.guiaLlegada],
      ["p-salida", F.guiaSalida],
      ["p-vigente_hasta", F.guiaVigencia],
    ] as const) {
      const c = page.locator(`#${id}`);
      await expect(c).toHaveAttribute("type", "text");
      await expect(c).toHaveAttribute("role", "combobox");
      await expect(c).toHaveAttribute("inputmode", "none");
      await expect(c).toHaveValue("");
      await expect(c).toHaveAttribute("placeholder", guia as string);
    }
  });

  test("block edit excludes only the block being edited; the create form strikes both", async ({ page }) => {
    await page.goto("/panel/calendario?mes=2032-05");
    const fila = page.locator('ul[data-bloqueos-manuales] li[data-llegada="2032-05-04"]');
    await fila.getByRole("button", { name: "Editar" }).click();
    const edit = fila.getByRole("form", { name: "Editar" });
    const llegada = edit.locator("input[data-campo-fecha]").first();
    const id = (await llegada.getAttribute("id"))!;
    expect(id).toMatch(/^b\d+-llegada$/);
    await llegada.click();
    const r = region(page, id);
    await expect(r).toBeVisible();
    await expect(r.locator('[data-mes="2032-05"]')).toBeVisible();
    await libres(r, mayo(4, 5, 6));
    await tachadas(r, mayo(12, 13, 14));
    await expect(r.getByText(F.leyendaOcupadas as string)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(r).toBeHidden();
    await expect(llegada).toBeFocused();
    await edit.getByRole("button", { name: "Cancelar" }).click();

    const nueva = await abrirEnMes(page, "nb-llegada", "2032-05");
    await tachadas(nueva, mayo(4, 5, 6, 12, 13, 14));
    await libres(nueva, mayo(3, 7, 11, 15));
    // Choosing a struck night does nothing.
    await dia(nueva, "2032-05-05").click({ force: true });
    await expect(page.locator("#nb-llegada")).toHaveValue("");
  });

  test("an existing proposal's edit excludes its own block; nueva strikes the same nights", async ({ page }) => {
    await page.goto(`/panel/propuestas/${idPropuesta()}/editar`);
    await expect(page.locator("#p-llegada")).toHaveValue("2032-05-20");
    await page.locator("#p-llegada").click();
    const r = region(page, "p-llegada");
    await expect(r.locator('[data-mes="2032-05"]')).toBeVisible();
    await libres(r, mayo(20, 21, 22));
    await tachadas(r, mayo(4, 12));

    await page.goto("/panel/propuestas/nueva");
    const n = await abrirEnMes(page, "p-llegada", "2032-05");
    await tachadas(n, mayo(20, 21, 22));
  });

  test("vigente_hasta: single picker, nothing struck, value round-trips with the range", async ({ page }) => {
    await page.goto("/panel/propuestas/nueva");
    const r = await abrirEnMes(page, "p-vigente_hasta", "2032-05");
    await expect(r).toHaveAttribute("aria-label", F.dialogoFecha as string);
    await expect(r.locator('[aria-disabled="true"]')).toHaveCount(0);
    await dia(r, "2032-05-31").click();
    await expect(page.locator("#p-vigente_hasta")).toHaveValue("2032-05-31");
    await expect(r).toBeHidden();
    await expect(page.locator("#p-vigente_hasta")).toBeFocused();

    await page.getByLabel("grupo").fill("Familia Prueba fechas");
    const rango = await abrirEnMes(page, "p-llegada", "2032-05");
    await dia(rango, "2032-05-24").click();
    await expect(rango.getByRole("status")).toHaveText(F.eligeSalida as string);
    await dia(rango, "2032-05-27").click();
    await expect(rango).toBeHidden();
    await expect(page.locator("#p-salida")).toBeFocused();
    await expect(page.locator("#p-llegada")).toHaveValue("2032-05-24");
    await expect(page.locator("#p-salida")).toHaveValue("2032-05-27");
    await expect(page.getByLabel("noches")).toHaveValue("3");
    // A complete proposal besides the scenario's fields (incluye, no incluye and the day are optional since item 4).
    await page.getByLabel("personas").fill("4");
    await page.getByLabel("incluye", { exact: true }).fill("Hospedaje");
    await page.getByLabel("no incluye").fill("Vuelos");
    await page.getByRole("button", { name: "Agregar día" }).click();
    await page.getByLabel("título del día 1").fill("Llegada");
    await page.getByLabel("texto del día 1").fill("Check-in");
    await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
    await page.getByLabel("monto del concepto 1").fill("1000");
    const [res] = await Promise.all([
      page.waitForResponse((x) => x.url().endsWith("/panel/propuestas/crear") && x.request().method() === "POST"),
      page.getByRole("button", { name: "Guardar", exact: true }).click(),
    ]);
    expect(res.status()).toBe(200);
    await expect(page.locator("[data-propuesta-url]")).toBeVisible();
    const fila = queryLocal("SELECT id, vigente_hasta, fechas FROM propuestas WHERE grupo = 'Familia Prueba fechas'");
    expect(fila).toHaveLength(1);
    expect(fila[0]?.["vigente_hasta"]).toBe("2032-05-31");
    expect(JSON.parse(String(fila[0]?.["fechas"]))).toEqual({ llegada: "2032-05-24", salida: "2032-05-27" });

    await page.goto(`/panel/propuestas/${String(fila[0]?.["id"])}/editar`);
    await expect(page.locator("#p-llegada")).toHaveValue("2032-05-24");
    await expect(page.locator("#p-salida")).toHaveValue("2032-05-27");
    await expect(page.locator("#p-vigente_hasta")).toHaveValue("2032-05-31");
  });
});

/** Fills the proposal form completely except what `sin` names. */
async function llenarPropuesta(page: Page, grupo: string, sin: string[] = []) {
  await page.getByLabel("grupo").fill(grupo);
  if (!sin.includes("llegada")) await page.locator("#p-llegada").fill("2032-05-08");
  if (!sin.includes("salida")) await page.locator("#p-salida").fill("2032-05-10");
  if (!sin.includes("personas")) await page.getByLabel("personas").fill("4");
  if (!sin.includes("vigente_hasta")) await page.locator("#p-vigente_hasta").fill("2032-05-31");
  if (!sin.includes("incluye")) await page.getByLabel("incluye", { exact: true }).fill("Hospedaje");
  await page.getByLabel("no incluye").fill("Vuelos");
  await page.getByRole("button", { name: "Agregar día" }).click();
  await page.getByLabel("título del día 1").fill("Llegada");
  await page.getByLabel("texto del día 1").fill("Check-in");
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("1000");
}

/** "Proposal missing two dates" (the reported case): only llegada picked, salida and válida hasta empty. */
async function faltanDos(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/panel/propuestas/nueva");
  await page.getByLabel("grupo").fill("Familia Prueba errores");
  const r = await abrirEnMes(page, "p-llegada", "2032-05");
  await dia(r, "2032-05-10").click();
  await page.getByLabel("personas").fill("4");
  await page.getByLabel("incluye", { exact: true }).fill("Hospedaje");
  await page.getByLabel("no incluye").fill("Vuelos");
  await page.getByRole("button", { name: "Agregar día" }).click();
  await page.getByLabel("título del día 1").fill("Llegada");
  await page.getByLabel("texto del día 1").fill("Check-in");
  await page.getByLabel("concepto 1", { exact: true }).fill("Estancia");
  await page.getByLabel("monto del concepto 1").fill("1000");
  await expect(page.locator("#p-llegada")).toHaveValue("2032-05-10");
  await expect(page.locator("#p-salida")).toHaveValue("");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
}

test.describe("errors: summary, focus and warnings", () => {
  test("'Faltan 2 datos': 400, salida focused in view, links in order, a link focuses in place", async ({ page }) => {
    await faltanDos(page);
    const [res] = await Promise.all([
      page.waitForResponse((x) => x.url().endsWith("/panel/propuestas/crear") && x.request().method() === "POST"),
      page.getByRole("button", { name: "Guardar", exact: true }).click(),
    ]);
    expect(res.status()).toBe(400);
    await expect(page.locator("#p-salida")).toBeFocused();
    await expect(page.locator("#p-salida")).toBeInViewport();
    const form = page.locator("form").filter({ has: page.locator("#p-grupo") });
    const resumen = form.locator("[data-form-errors]");
    await expect(resumen).toHaveAttribute("role", "alert");
    await expect(form.locator('[role="alert"]')).toHaveCount(1);
    await expect(resumen.locator("[data-resumen]")).toHaveText("Faltan 2 datos:");
    const links = resumen.locator("a[data-error-link]");
    await expect(links).toHaveText(["salida", "válida hasta"]);
    await expect(links.nth(0)).toHaveAttribute("href", "#p-salida");
    await expect(links.nth(1)).toHaveAttribute("href", "#p-vigente_hasta");
    await expect(resumen).toHaveCSS("color", ERROR);
    await expect(page.locator("#p-salida")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#p-salida")).toHaveAttribute("aria-describedby", /(^| )p-salida-error( |$)/);
    expect(await borde(page.locator("#p-salida"))).toBe(ERROR);
    await expect(page.locator("#p-llegada")).not.toHaveAttribute("aria-invalid", /.*/);
    expect(queryLocal("SELECT id FROM propuestas WHERE grupo = 'Familia Prueba errores'")).toEqual([]);

    const antes = page.url();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await links.nth(1).click();
    await expect(page.locator("#p-vigente_hasta")).toBeFocused();
    await expect(page.locator("#p-vigente_hasta")).toBeInViewport();
    expect(page.url()).toBe(antes);
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("the scroll to the first invalid field is instant (no intermediate positions)", async ({ page }) => {
      await faltanDos(page);
      const inicio = await page.evaluate(() => window.scrollY);
      // Sample scrollY on every animation frame from the click until 2.5 s later.
      await page.evaluate(() => {
        const w = window as unknown as { __ys: number[] };
        w.__ys = [];
        const t0 = performance.now();
        const paso = () => {
          w.__ys.push(window.scrollY);
          if (performance.now() - t0 < 2500) requestAnimationFrame(paso);
        };
        requestAnimationFrame(paso);
      });
      const [res] = await Promise.all([
        page.waitForResponse((x) => x.url().endsWith("/panel/propuestas/crear") && x.request().method() === "POST"),
        page.getByRole("button", { name: "Guardar", exact: true }).click(),
      ]);
      expect(res.status()).toBe(400);
      await expect(page.locator("#p-salida")).toBeFocused();
      await page.waitForTimeout(2700);
      const ys = await page.evaluate(() => (window as unknown as { __ys: number[] }).__ys);
      const final = await page.evaluate(() => window.scrollY);
      expect(final).not.toBe(inicio);
      expect(ys.at(-1)).toBe(final);
      expect([...new Set(ys)].sort((a, b) => a - b)).toEqual([inicio, final].sort((a, b) => a - b));
      await expect(page.locator("#p-salida")).toBeInViewport();
    });
  });

  // Item 4 made incluye optional, so a still-required field (personas) carries this check.
  test("personas missing keeps the error line also while focused; the summary links it by its label", async ({ page }) => {
    await page.goto("/panel/propuestas/nueva");
    await llenarPropuesta(page, "Familia Prueba errores", ["personas"]);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    const personas = page.locator("#p-personas");
    await expect(personas).toHaveAttribute("aria-invalid", "true");
    await expect(personas).toBeFocused();
    expect(await borde(personas)).toBe(ERROR);
    await page.locator("#p-grupo").focus();
    expect(await borde(personas)).toBe(ERROR);
    await personas.click();
    await expect(personas).toBeFocused();
    expect(await borde(personas)).toBe(ERROR);
    await expect(page.locator("#p-personas-error")).toHaveCSS("color", ERROR);
    await expect(page.locator("[data-form-errors] a[data-error-link]")).toHaveText(["personas"]);
    await expect(page.locator("[data-form-errors] [data-resumen]")).toHaveText("Falta 1 dato:");
    expect(queryLocal("SELECT id FROM propuestas WHERE grupo = 'Familia Prueba errores'")).toEqual([]);
  });

  test("a network failure on the proposal save shows the generic warning in the error colour, no field invalid", async ({ page }) => {
    await page.goto("/panel/propuestas/nueva");
    await llenarPropuesta(page, "Familia Prueba red");
    await page.route("**/panel/propuestas/crear", (r) => r.abort());
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    const aviso = page.locator("[data-form-errors] [data-form-error]");
    await expect(aviso).toHaveText(P.propuestas.form.errors["generic"]!);
    await expect(aviso).toHaveCSS("color", ERROR);
    await expect(page.locator('form [aria-invalid="true"]')).toHaveCount(0);
    await expect(page.locator("[data-form-errors] [data-resumen]")).toHaveCount(0);
    await expect(page.getByLabel("grupo")).toHaveValue("Familia Prueba red");
    expect(queryLocal("SELECT id FROM propuestas WHERE grupo = 'Familia Prueba red'")).toEqual([]);
  });

  test("Airbnb rating out of range: ARIA wiring, message colour, 'Revisa 1 dato' with one link", async ({ page }) => {
    await page.goto("/panel/airbnb");
    const form = page.getByRole("form", { name: "Airbnb" });
    const calificacion = page.locator("#airbnb-calificacion");
    await calificacion.fill("5,3");
    const [res] = await Promise.all([
      page.waitForResponse((x) => x.url().endsWith("/panel/airbnb/guardar")),
      form.getByRole("button", { name: "Guardar" }).click(),
    ]);
    expect(res.status()).toBe(400);
    await expect(calificacion).toHaveAttribute("aria-invalid", "true");
    await expect(calificacion).toHaveAttribute("aria-describedby", /(^| )airbnb-calificacion-error( |$)/);
    await expect(page.locator("#airbnb-calificacion-error")).toHaveText(P.airbnb.errors.out_of_range);
    await expect(page.locator("#airbnb-calificacion-error")).toHaveCSS("color", ERROR);
    await expect(page.locator("#airbnb-calificacion-error")).not.toHaveAttribute("role", /.*/);
    await expect(form.locator("[data-resumen]")).toHaveText("Revisa 1 dato:");
    await expect(form.locator("a[data-error-link]")).toHaveCount(1);
    await expect(form.locator("a[data-error-link]")).toHaveAttribute("href", "#airbnb-calificacion");
    await expect(calificacion).toBeFocused();
  });

  test("an expired session on the Airbnb save (a real 401 on :8788) shows sesionCaducada as the form's only alert", async ({ page }) => {
    const antes = queryLocal("SELECT * FROM ajustes");
    await page.goto("/panel/airbnb");
    // No fabricated response: the POST goes on, unchanged, to the production simulation, whose real
    // Access guard refuses it (pattern of panel-calendario.spec.ts).
    await page.route("**/panel/airbnb/guardar", (r) => r.continue({ url: `${PROD}/panel/airbnb/guardar` }));
    const form = page.getByRole("form", { name: "Airbnb" });
    await page.locator("#airbnb-resenas").fill("12");
    const [res] = await Promise.all([
      page.waitForResponse((x) => x.request().method() === "POST" && x.url().endsWith("/panel/airbnb/guardar")),
      form.getByRole("button", { name: "Guardar" }).click(),
    ]);
    expect(res.status()).toBe(401);
    const aviso = form.locator("[data-form-error]");
    await expect(aviso).toHaveText(P.comun.sesionCaducada);
    await expect(aviso).toHaveCSS("color", ERROR);
    await expect(form.locator('[role="alert"]')).toHaveCount(1);
    await expect(form.locator('[role="alert"] [data-form-error]')).toHaveCount(1);
    await expect(page.locator("#airbnb-resenas")).toHaveValue("12");
    expect(queryLocal("SELECT * FROM ajustes")).toEqual(antes);
  });
});

test.describe("long texts: the shared auto-growing textarea", () => {
  test.beforeAll(() => {
    limpiar();
    sembrar();
  });

  test("panel guides are present and faint (nueva, calendario)", async ({ page }) => {
    await page.goto("/panel/propuestas/nueva");
    await page.getByRole("button", { name: "Agregar día" }).click();
    await expect(page.locator("#p-itinerario-0-texto")).toHaveAttribute("placeholder", "Llegada, check-in y cena en la terraza…");
    await expect(page.locator("#p-incluye")).toHaveAttribute("placeholder", P.propuestas.form.guiaIncluye);
    await expect(page.locator("#p-no_incluye")).toHaveAttribute("placeholder", P.propuestas.form.guiaNoIncluye);
    expect(P.propuestas.form.guiaIncluye.length).toBeGreaterThan(0);
    expect(await page.locator("#p-incluye").evaluate((el) => getComputedStyle(el, "::placeholder").color)).toBe("rgba(42, 40, 41, 0.45)");
    for (const id of ["p-incluye", "p-no_incluye", "p-itinerario-0-texto"]) {
      await expect(page.locator(`#${id}`)).toHaveAttribute("data-area-texto", "");
      await expect(page.locator(`#${id}`)).toHaveCSS("resize", "none");
    }
    await page.goto("/panel/calendario?mes=2032-05");
    await expect(page.locator("#nb-nota")).toHaveAttribute("placeholder", P.calendario.bloqueos.guiaNota);
    await expect(page.locator("#nb-nota")).toHaveAttribute("data-area-texto", "");
  });

  test("the itinerary text grows, caps at 12 lines and scrolls, then shrinks back", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/panel/propuestas/nueva");
    await page.getByRole("button", { name: "Agregar día" }).click();
    const area = page.locator("#p-itinerario-0-texto");
    const vacio = await alto(area);
    expect(Math.abs(vacio - 48.8)).toBeLessThanOrEqual(1);
    await area.click();
    await page.keyboard.type("línea\n".repeat(6));
    const seis = await alto(area);
    expect(seis).toBeGreaterThan(vacio);
    expect(await area.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    await expect(area).not.toHaveAttribute("data-al-maximo", /.*/);
    await page.keyboard.type("línea\n".repeat(14));
    expect(Math.abs((await alto(area)) - 309)).toBeLessThanOrEqual(2);
    await expect(area).toHaveAttribute("data-al-maximo", "");
    expect(await area.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(area).toHaveCSS("overflow-y", "auto");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Delete");
    await expect(area).toHaveValue("");
    expect(Math.abs((await alto(area)) - 48.8)).toBeLessThanOrEqual(1);
  });

  test("editing opens a stored 5-line incluye at its content height", async ({ page }) => {
    await page.goto(`/panel/propuestas/${idPropuesta()}/editar`);
    const incluye = page.locator("#p-incluye");
    await expect(incluye).toHaveValue("uno\ndos\ntres\ncuatro\ncinco");
    expect(await alto(incluye)).toBeGreaterThan(96);
    expect(await incluye.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  });
});
