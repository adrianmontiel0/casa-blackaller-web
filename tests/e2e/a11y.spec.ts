// @not-prod-safe — only the two "proposal document" tests at the end write: they create / seed and
// delete their own 2032-11 rows in the LOCAL :8787 D1 (change propuesta-documento-anticipo, task 5.1).
// Accessibility audit, axe-violation axis (interaction-completeness v3.10.0): AxeBuilder (WCAG 2.1 A/AA)
// on every public page in the four languages, the menu dialog, the form error state and the panel
// pages. Everything else is read-only: GET navigations, client-side validation only (no POST). The
// panel pages are reached through the dev Access bypass of the local preview (:8787).
// reducedMotion "reduce": the scroll reveals add nothing (useReveal.tsx), so every section is in the
// scanned tree instead of waiting at opacity 0.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { LOCALES } from "../../src/i18n/negotiate.ts";
import { queryLocal } from "./integration/support";

test.use({ reducedMotion: "reduce" });

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
}

const PUBLIC_PATHS = [
  "/",
  "/la-casa",
  "/experiencias/agua",
  "/experiencias/tierra",
  "/reservar",
  "/reservar?propuesta=paritypropuestafixture01",
  "/gracias",
  "/aviso-de-privacidad",
  "/p/paritypropuestafixture01",
];

for (const lang of LOCALES) {
  test(`axe: no WCAG 2.1 A/AA violation on the ${lang} public pages`, async ({ page }) => {
    for (const path of PUBLIC_PATHS) {
      expect((await page.goto(`/${lang}${path}`))?.status(), `${lang}${path}`).toBe(200);
      expect(await violations(page), `${lang}${path}`).toEqual([]);
    }
  });
}

test.describe("at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("axe: no violation with the menu dialog open", async ({ page }) => {
    await page.goto("/es/");
    await page.getByRole("button", { name: "Menú" }).click();
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });
});

test("axe: no violation in the reservar inline-error state", async ({ page }) => {
  await page.goto("/es/reservar");
  await page.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(page.getByLabel("correo")).toHaveAttribute("aria-invalid", "true");
  // Change ajustes-formularios-fechas (task 4.2, design D-7): the error summary is on screen — the
  // form's single role=alert with the count line and one link per invalid field.
  const form = page.locator("form.fgrid");
  const resumen = form.locator("[data-form-errors]");
  await expect(resumen).toBeVisible();
  await expect(resumen).toHaveAttribute("role", "alert");
  await expect(form.locator('[role="alert"]')).toHaveCount(1);
  await expect(resumen.locator("p[data-resumen]")).toBeVisible();
  await expect(resumen.locator("a[data-error-link]").first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

// Change ajustes-formularios-fechas (task 4.2, design D-4, D-12): the site's own date picker, open.
// Read-only: dates are typed or clicked in the calendar and nothing is submitted; the only request is
// the public GET /api/disponibilidad of the occupied nights.

/** Waits until React has hydrated the date fields (a click before that hits server HTML). */
async function hidratado(page: Page) {
  await page.waitForFunction(() => {
    const campo = document.querySelector("input[data-campo-fecha]");
    return campo !== null && Object.keys(campo).some((k) => k.startsWith("__reactProps"));
  });
}

/**
 * Opens the range picker from its arrival field with a typed range 2032-04-03 → 2032-04-06 (so the
 * scan covers selected endpoints and in-range nights) and checks the grid semantics axe relies on:
 * only the opener is expanded, every month grid is multiselectable, selected cells are gridcells.
 */
async function abrirRango(page: Page, scope: string, lle: string, sal: string) {
  await hidratado(page);
  const form = page.locator(scope);
  await form.locator(`#${sal}`).fill("2032-04-06");
  await form.locator(`#${lle}`).fill("2032-04-03");
  await form.locator(`#${lle}`).click();
  const cal = page.locator(`#${lle}-calendario`);
  await expect(cal).toBeVisible();
  await expect(cal).toHaveAttribute("role", "dialog");
  await expect(form.locator(`#${lle}`)).toHaveAttribute("aria-expanded", "true");
  await expect(form.locator(`#${sal}`)).toHaveAttribute("aria-expanded", "false");
  // Two month grids are rendered (forms.css hides the second at 760 px or less or in a narrow region, out of the a11y tree).
  const grids = cal.locator('table[role="grid"]');
  expect(await grids.count()).toBe(2);
  for (const g of await grids.all()) await expect(g).toHaveAttribute("aria-multiselectable", "true");
  // 03, 04, 05 and 06: both ends and the nights between.
  await expect(cal.locator('[role="gridcell"][aria-selected="true"]')).toHaveCount(4);
  await expect(cal.locator('[aria-selected]:not([role="gridcell"])')).toHaveCount(0);
  return cal;
}

test("axe: no violation with the date picker open on /es/reservar (light)", async ({ page }) => {
  await page.goto("/es/reservar");
  await abrirRango(page, "form.fgrid", "r-lle", "r-sal");
  expect(await violations(page)).toEqual([]);
  // Opened from the departure field instead: now only that field is expanded.
  await page.keyboard.press("Escape");
  await page.locator("#r-sal").click();
  await expect(page.locator("#r-lle-calendario")).toBeVisible();
  await expect(page.locator("#r-sal")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#r-lle")).toHaveAttribute("aria-expanded", "false");
  expect(await violations(page), "opened from salida").toEqual([]);
});

test("axe: no violation with the date picker open on /en/experiencias/agua (dark)", async ({ page }) => {
  await page.goto("/en/experiencias/agua");
  const cal = await abrirRango(page, "#solicitar form", "x-lle", "x-sal");
  await expect(cal.locator("xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' dark ')][1]")).toHaveCount(1);
  expect(await violations(page)).toEqual([]);
});

test.describe("at 390 px, the picker", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("axe: no violation with the one-month picker open on /es/reservar", async ({ page }) => {
    await page.goto("/es/reservar");
    const cal = await abrirRango(page, "form.fgrid", "r-lle", "r-sal");
    let visibles = 0;
    for (const g of await cal.getByRole("grid").all()) if (await g.isVisible()) visibles++;
    expect(visibles).toBe(1);
    expect(await violations(page)).toEqual([]);
  });
});

test("axe: no violation on the panel proposal form with the error summary", async ({ page }) => {
  await page.goto("/panel/propuestas/nueva");
  await hidratado(page);
  // An empty proposal is refused by the server (400, nothing stored): the summary shows the fields.
  const [res] = await Promise.all([
    page.waitForResponse((x) => x.url().endsWith("/panel/propuestas/crear") && x.request().method() === "POST"),
    page.getByRole("button", { name: "Guardar", exact: true }).click(),
  ]);
  expect(res.status()).toBe(400);
  const form = page.locator("form").filter({ has: page.locator("#p-grupo") });
  const resumen = form.locator("[data-form-errors]");
  await expect(resumen).toHaveAttribute("role", "alert");
  await expect(form.locator('[role="alert"]')).toHaveCount(1);
  await expect(resumen.locator("p[data-resumen]")).toBeVisible();
  expect(await resumen.locator("a[data-error-link]").count()).toBeGreaterThan(0);
  expect(await violations(page)).toEqual([]);
  // The single-date picker (válida hasta) open on the same page.
  await page.locator("#p-vigente_hasta").click();
  await expect(page.locator("#p-vigente_hasta-calendario")).toBeVisible();
  await expect(page.locator("#p-vigente_hasta")).toHaveAttribute("aria-expanded", "true");
  for (const g of await page.locator("#p-vigente_hasta-calendario").getByRole("grid").all()) {
    await expect(g).not.toHaveAttribute("aria-multiselectable", /.*/);
  }
  expect(await violations(page), "vigente_hasta picker open").toEqual([]);
});

test("axe: no violation with the date picker open on /panel/calendario", async ({ page }) => {
  await page.goto("/panel/calendario");
  await hidratado(page);
  await page.locator("#nb-llegada").click();
  const cal = page.locator("#nb-llegada-calendario");
  await expect(cal).toBeVisible();
  await expect(page.locator("#nb-llegada")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#nb-salida")).toHaveAttribute("aria-expanded", "false");
  for (const g of await cal.getByRole("grid").all()) await expect(g).toHaveAttribute("aria-multiselectable", "true");
  expect(await violations(page)).toEqual([]);
});

test("axe: no violation on the panel list, a detail, the proposal list and the proposal form", async ({ page }) => {
  await page.goto("/panel");
  expect(await violations(page), "/panel").toEqual([]);
  // A row no concurrent spec deletes: every e2e cleanup removes only requests whose arrival lies in
  // its own 2031 / 2032 month window (RCA .architect-team/rca/cb3form-a11y-detalle-404-20261203.json).
  const fila = page
    .locator("[data-solicitudes] tbody tr")
    .filter({ hasNot: page.locator("td[data-col=fechas]", { hasText: /203[12]-/ }) })
    .first();
  await fila.locator("td[data-col=nombre] a").click();
  await expect(page).toHaveURL(/\/panel\/solicitudes\/[A-Za-z0-9_-]{21}/);
  expect(await violations(page), "detail").toEqual([]);
  await page.goto("/panel/propuestas");
  expect(await violations(page), "/panel/propuestas").toEqual([]);
  await page.getByRole("link", { name: "Nueva propuesta" }).click();
  await expect(page).toHaveURL(/\/panel\/propuestas\/nueva$/);
  expect(await violations(page), "/panel/propuestas/nueva").toEqual([]);
});

// Task adm-7.2: the three admin sections (R09, R10, R11), reached through the panel nav the way the
// owner moves between them. Read-only: no form is submitted. Their interactive states need rows and
// writes, so they are scanned (same tags) inside the serial specs that own that data:
// panel-calendario.spec (manual-block row, edit, field-error and delete-confirm states, create-form
// errors), panel-resenas.spec (review rows, open translations, edit form, field errors, delete
// confirm) and calendario-global/calendario-airbnb.spec (Regenerar enlace and Quitar URL confirm
// states, import-URL field error).
test("axe: no violation on the calendar, reviews and Airbnb panel pages", async ({ page }) => {
  expect((await page.goto("/panel/calendario"))?.status()).toBe(200);
  expect(await violations(page), "/panel/calendario").toEqual([]);
  const nav = page.getByRole("navigation", { name: "Panel" });
  for (const [name, url] of [
    ["Reseñas", "/panel/resenas"],
    ["Airbnb", "/panel/airbnb"],
  ] as const) {
    const link = nav.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", url);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    expect(await violations(page), url).toEqual([]);
  }
});

// Change propuesta-documento-anticipo (task 5.1, design D-6, D-7, D-12): axe on a populated proposal
// document (every section: itinerary, conceptos, incluye / no incluye, anticipo with a saldo date) in
// the four route languages, and on the panel form showing the occupancy refusal after "Agregar día".
// Window 2032-11, own rows only (grupo prefix + window), cleaned before and after.
test.describe("proposal document and occupancy refusal", () => {
  test.describe.configure({ mode: "serial" });
  const PREFIJO = "E2E A11y";
  const T = "2026-12-03T00:00:00.000Z";
  const limpiar = () =>
    queryLocal(
      `DELETE FROM propuestas WHERE grupo LIKE '${PREFIJO}%' AND fechas LIKE '%"2032-11-%';` +
        "DELETE FROM bloqueos WHERE origen = 'manual' AND nota = 'a11y e2e' AND llegada LIKE '2032-11-%';",
    );
  test.beforeAll(() => {
    limpiar();
  });
  test.afterAll(() => {
    limpiar();
  });

  test("axe: no violation on a populated proposal document in every route language", async ({ page, request, baseURL }) => {
    // Test data setup only: the real guarded create route (dev bypass).
    const res = await request.post("/panel/propuestas/crear", {
      headers: { Origin: baseURL! },
      data: {
        grupo: `${PREFIJO} documento`,
        idioma: "en",
        llegada: "2032-11-04",
        salida: "2032-11-07",
        personas: 6,
        vigente_hasta: "2032-09-30",
        itinerario: [
          { titulo: "Arrival", texto: "Check-in from 15:00.\nDinner on the terrace." },
          { titulo: "Departure", texto: "" },
        ],
        conceptos: [
          { concepto: "Stay · 3 nights", monto: 6000, moneda: "MXN" },
          { concepto: "Transfers", monto: 4000, moneda: "MXN" },
        ],
        incluye: "Stay",
        no_incluye: "Flights",
        anticipo_pct: 30,
        saldo_fecha: "2032-09-20",
      },
    });
    expect(res.status(), await res.text()).toBe(200);
    const { slug } = (await res.json()) as { slug: string };
    for (const lang of LOCALES) {
      expect((await page.goto(`/${lang}/p/${slug}`))?.status(), lang).toBe(200);
      const doc = page.locator("[data-propuesta-doc]");
      await expect(doc).toBeVisible();
      for (const s of ["datos", "itinerario", "conceptos", "incluye", "anticipo"]) {
        await expect(doc.locator(`[data-doc-seccion="${s}"]`), `${lang} ${s}`).toBeVisible();
      }
      expect(await violations(page), `/${lang}/p/<slug>`).toEqual([]);
    }
  });

  test("axe: no violation on the proposal form showing the occupancy refusal", async ({ page }) => {
    queryLocal(
      "INSERT INTO bloqueos (origen, llegada, salida, nota, tipo_airbnb, creado_en, actualizado_en) " +
        `VALUES ('manual', '2032-11-20', '2032-11-24', 'a11y e2e', NULL, '${T}', '${T}');`,
    );
    const grupo = `${PREFIJO} formulario`;
    await page.goto("/panel/propuestas/nueva");
    await hidratado(page);
    const fill = async (loc: ReturnType<Page["locator"]>, value: string) => {
      await expect(loc).toBeVisible();
      await expect(loc).toBeEnabled();
      await loc.fill(value);
    };
    await fill(page.getByLabel("grupo"), grupo);
    await fill(page.locator("#p-llegada"), "2032-11-18");
    await fill(page.locator("#p-salida"), "2032-11-22");
    await fill(page.getByLabel("personas"), "4");
    await fill(page.locator("#p-vigente_hasta"), "2032-09-30");
    const addDia = page.getByRole("button", { name: "Agregar día" });
    await expect(addDia).toBeVisible();
    await expect(addDia).toHaveAttribute("type", "button");
    await addDia.click();
    await fill(page.getByLabel("título del día 1"), "Llegada");
    await fill(page.getByLabel("texto del día 1"), "Cena en la terraza.");
    await fill(page.getByLabel("concepto 1", { exact: true }), "Estancia");
    await fill(page.getByLabel("monto del concepto 1"), "10000");
    const guardar = page.getByRole("button", { name: "Guardar", exact: true });
    await expect(guardar).toHaveAttribute("type", "submit");
    const [res] = await Promise.all([
      page.waitForResponse((x) => x.url().endsWith("/panel/propuestas/crear") && x.request().method() === "POST"),
      guardar.click(),
    ]);
    expect(res.status()).toBe(409);
    await expect(page.locator("#p-llegada")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#p-llegada-error")).toContainText("bloqueo manual");
    const resumen = page.locator("[data-form-errors]");
    await expect(resumen).toHaveAttribute("role", "alert");
    await expect(resumen.locator("a[data-error-link]")).toHaveText(["llegada"]);
    expect(Number(queryLocal(`SELECT COUNT(*) AS n FROM propuestas WHERE grupo = '${grupo}'`)[0]?.["n"])).toBe(0);
    expect(await violations(page)).toEqual([]);
  });
});
