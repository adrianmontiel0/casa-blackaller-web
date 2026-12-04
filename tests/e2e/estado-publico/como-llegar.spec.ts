// @not-prod-safe — saves the "cómo llegar" data (transfer times, Google Maps link, access directions) in the LOCAL :8787 D1 through the panel UI, seeds three test-only proposals by SQL and resets both in beforeAll/afterAll.
// Change como-llegar (design D-1 .. D-7): the home's "Cómo llegar" with its OpenStreetMap drawing,
// the zone (never a pin), the attribution and "Abrir en Google Maps" (a zone search); /panel/ajustes
// "Cómo llegar" with its field errors and a save by real clicks; the home with and without times
// (no placeholder ever); the house's exact location only on a CONFIRMED proposal (page and print /
// PDF), and absent from the HTML and RSC payload of the home, a non-confirmed proposal and an expired
// confirmed one. Test data are obviously fake ("prueba"). Lives in estado-publico (serial, after e2e
// and visual): the ajustes singleton is shared state.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { inDays, queryLocal } from "../integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);

const T = "2026-12-04T12:00:00.000Z";
const CONFIRMADA = "e2ellegarconfirmada00001";
const PENDIENTE = "e2ellegarpendiente000001";
const VENCIDA = "e2ellegarvencidaconf0001";
// The city centre of La Paz (a public place, not the house), labelled as test data.
const MAPA = "https://www.google.com/maps/search/?api=1&query=La+Paz+centro+prueba";
const INDICACIONES = "Texto de prueba.\nSegunda línea de prueba.";
const ZONA = "https://www.google.com/maps/search/?api=1&query=Pedregal%2C+Carretera+a+Pichilingue%2C+La+Paz%2C+B.C.S.";
const LLEGADA_SET =
  "traslado_lap IS NOT NULL OR traslado_sjd IS NOT NULL OR traslado_lto IS NOT NULL OR ubicacion_url IS NOT NULL OR ubicacion_indicaciones IS NOT NULL";

function resetear() {
  queryLocal(
    "UPDATE ajustes SET traslado_lap = NULL, traslado_sjd = NULL, traslado_lto = NULL, ubicacion_url = NULL, ubicacion_indicaciones = NULL " +
      `WHERE id = 1 AND (${LLEGADA_SET}); DELETE FROM propuestas WHERE slug IN ('${CONFIRMADA}', '${PENDIENTE}', '${VENCIDA}');`,
  );
}
const propuesta = (slug: string, grupo: string, confirmada: number, vigente: string) =>
  `('${slug}', 'es', '${grupo}', '{"llegada":"2034-03-10","salida":"2034-03-13"}', 4, 3, '[]', ` +
  `'[{"concepto":"Hospedaje de prueba","monto":1000000,"moneda":"MXN"}]', '{"monto":1000000,"moneda":"MXN"}', '${vigente}', '${T}', '${T}', 1, ${confirmada}, 50)`;

test.beforeAll(() => {
  resetear();
  queryLocal(
    "INSERT INTO propuestas (slug, idioma, grupo, fechas, personas, noches, itinerario, conceptos, total, vigente_hasta, creado_en, actualizado_en, activa, confirmada, anticipo_pct) VALUES " +
      [propuesta(CONFIRMADA, "Prueba confirmada", 1, inDays(30)), propuesta(PENDIENTE, "Prueba sin confirmar", 0, inDays(30)), propuesta(VENCIDA, "Prueba vencida", 1, inDays(-2))].join(", ") +
      ";",
  );
});
test.afterAll(resetear);

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const axe = async (page: Page, include?: string) => {
  const b = new AxeBuilder({ page }).withTags(TAGS);
  if (include) b.include(include);
  return (await b.analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
};
const llegada = () => queryLocal("SELECT traslado_lap, traslado_sjd, traslado_lto, ubicacion_url, ubicacion_indicaciones FROM ajustes WHERE id = 1")[0];
const form = (page: Page) => page.getByRole("form", { name: "Cómo llegar" });
const campo = (page: Page, label: string) => form(page).getByLabel(label, { exact: true });
const L = {
  lap: "desde el Aeropuerto Internacional de La Paz",
  sjd: "desde el Aeropuerto Internacional de Los Cabos",
  lto: "desde el Aeropuerto de Loreto",
  mapa: "enlace de Google Maps de la casa",
  indicaciones: "indicaciones de acceso",
};
const SECRETOS = [MAPA, "La+Paz+centro+prueba", "Texto de prueba", "Segunda línea de prueba"];

async function guardar(page: Page, status: number) {
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/ajustes/llegada" && r.request().method() === "POST"),
    form(page).getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(res.status()).toBe(status);
}

/**
 * The raw document of a navigation, as the server sent it: the HTML AND the page's RSC payload, which
 * Next inlines in the same response (`self.__next_f.push(...)` script chunks) — asserted present, so
 * a "not contained" check covers both.
 */
async function documento(page: Page, ruta: string): Promise<string> {
  const res = await page.goto(ruta);
  expect(res?.status(), ruta).toBe(200);
  const texto = (await res?.text()) ?? "";
  expect(texto, `${ruta} carries its RSC payload`).toContain("self.__next_f");
  return texto;
}

test("home without times: every airport, no time and no placeholder; the map shows a zone, the attribution and the zone link", async ({ page, context }) => {
  const html = await documento(page, "/es/");
  const sec = page.locator("#llegar");
  await sec.scrollIntoViewIfNeeded();
  for (const [code, nombre] of [
    ["lap", "Aeropuerto Internacional de La Paz"],
    ["sjd", "Aeropuerto Internacional de Los Cabos"],
    ["lto", "Aeropuerto de Loreto"],
  ] as const) {
    const fila = sec.locator(`[data-aeropuerto="${code}"]`);
    await expect(fila).toContainText(nombre);
    await expect(fila.locator("[data-traslado]")).toHaveCount(0);
  }
  expect(html).not.toContain("tiempo de traslado");
  // No [placeholder] token anywhere in the section (P-02 tokens are bracketed).
  expect(await sec.innerHTML()).not.toMatch(/\[[^\]]*\]/);

  const mapa = sec.getByRole("img", { name: "Mapa de la bahía de La Paz", exact: true });
  await expect(mapa).toBeVisible();
  await expect(mapa).toHaveAccessibleDescription(/zona aproximada de Pedregal/);
  // The zone is an outlined, hatched ellipse; there is no pin, marker image or point for the house.
  await expect(mapa.locator('[data-capa="zona"] ellipse')).toHaveCount(1);
  await expect(sec.locator("img")).toHaveCount(0);
  await expect(mapa.locator('[data-capa="costa"]')).toHaveAttribute("d", /^M/);
  await expect(mapa.locator('[data-capa="carretera-pichilingue"]')).toHaveAttribute("d", /^M/);
  await expect(mapa).toContainText("pedregal");

  const osm = sec.getByRole("link", { name: "© OpenStreetMap contributors" });
  await expect(osm).toBeVisible();
  await expect(osm).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");

  // "Abrir en Google Maps": a zone search in a new tab (answered locally: the test never leaves the machine).
  await context.route("https://www.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>maps</title>" }));
  const abrir = sec.getByRole("link", { name: "Abrir en Google Maps" });
  await expect(abrir).toHaveAttribute("href", ZONA);
  await expect(abrir).toHaveAttribute("target", "_blank");
  await expect(abrir).toHaveAttribute("rel", /noopener/);
  const [popup] = await Promise.all([context.waitForEvent("page"), abrir.click()]);
  const url = new URL(popup.url());
  expect(url.origin + url.pathname).toBe("https://www.google.com/maps/search/");
  expect(url.searchParams.get("query")).toBe("Pedregal, Carretera a Pichilingue, La Paz, B.C.S.");
  await popup.close();
  expect(await axe(page, "#llegar"), "#llegar").toEqual([]);
});

test("the map is responsive: on a phone it stays inside the section with readable labels", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/es/#llegar");
  const mapa = page.locator("[data-mapa-llegar]");
  await mapa.scrollIntoViewIfNeeded();
  const caja = await mapa.boundingBox();
  expect(caja!.width).toBeGreaterThan(300);
  expect(caja!.x).toBeGreaterThanOrEqual(0);
  expect(caja!.x + caja!.width).toBeLessThanOrEqual(390);
  const fuente = await mapa.locator('[data-rotulo="zona"]').evaluate((el) => (el as SVGTextElement).getBoundingClientRect().height);
  expect(fuente).toBeGreaterThanOrEqual(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.getByRole("link", { name: "Abrir en Google Maps" })).toBeVisible();
});

test("panel: a link that is not Google Maps and too long directions are refused; nothing is written", async ({ page }) => {
  await page.goto("/panel/ajustes");
  await expect(page.getByRole("heading", { level: 2, name: "Cómo llegar" })).toBeVisible();
  for (const label of Object.values(L)) await expect(campo(page, label)).toHaveValue("");
  // A time cannot even be typed past 40 characters (the server refuses it too: unit-tested).
  await campo(page, L.lap).fill("x".repeat(45));
  await expect(campo(page, L.lap)).toHaveValue("x".repeat(40));
  await campo(page, L.lap).fill("");
  await campo(page, L.mapa).fill("https://example.com/maps/prueba");
  await campo(page, L.indicaciones).fill("x".repeat(601));
  await expect(form(page).locator("[data-contador]")).toHaveText("601 de 600 caracteres");
  await guardar(page, 400);
  await expect(form(page).getByText("Pega un enlace de Google Maps que empiece con https:// (google.com/maps, maps.app.goo.gl o goo.gl/maps).")).toBeVisible();
  await expect(form(page).getByText("Escribe como máximo 600 caracteres.")).toBeVisible();
  await expect(campo(page, L.mapa)).toHaveAttribute("aria-invalid", "true");
  await expect(campo(page, L.indicaciones)).toHaveAttribute("aria-invalid", "true");
  await expect(form(page).getByRole("alert")).toContainText("Revisa 2 datos:");
  await expect(campo(page, L.mapa)).toBeFocused();
  expect(await axe(page), "/panel/ajustes with errors").toEqual([]);
  expect(llegada()).toEqual({ traslado_lap: null, traslado_sjd: null, traslado_lto: null, ubicacion_url: null, ubicacion_indicaciones: null });
});

test("panel: saving times, the link and the directions with real clicks; one request per double click", async ({ page }) => {
  await page.goto("/panel/ajustes");
  await campo(page, L.lap).fill("00 min · prueba");
  await campo(page, L.sjd).fill("");
  await campo(page, L.lto).fill("00 h · prueba");
  await campo(page, L.mapa).fill(MAPA);
  await campo(page, L.indicaciones).fill(INDICACIONES);
  await expect(form(page).locator("[data-contador]")).toHaveText(`${[...INDICACIONES].length} de 600 caracteres`);
  let posts = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/panel/ajustes/llegada") posts += 1;
  });
  const respuesta = page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/ajustes/llegada");
  await form(page).getByRole("button", { name: "Guardar" }).dblclick();
  expect((await respuesta).status()).toBe(200);
  await expect(form(page).getByRole("status")).toHaveText("Datos guardados.");
  expect(posts).toBe(1);
  expect(llegada()).toEqual({
    traslado_lap: "00 min · prueba",
    traslado_sjd: null,
    traslado_lto: "00 h · prueba",
    ubicacion_url: MAPA,
    ubicacion_indicaciones: INDICACIONES,
  });
  // The payment form beside it is untouched by this save.
  await expect(page.getByRole("form", { name: "Datos de pago" })).toBeVisible();
});

test("home with times: the captured times show, the empty one shows the airport alone; no exact location in HTML or RSC", async ({ page }) => {
  for (const lang of ["es", "en"] as const) {
    const html = await documento(page, `/${lang}/`);
    const sec = page.locator("#llegar");
    await expect(sec.locator('[data-aeropuerto="lap"] [data-traslado]')).toHaveText("00 min · prueba");
    await expect(sec.locator('[data-aeropuerto="lto"] [data-traslado]')).toHaveText("00 h · prueba");
    await expect(sec.locator('[data-aeropuerto="sjd"]')).toBeVisible();
    await expect(sec.locator('[data-aeropuerto="sjd"] [data-traslado]')).toHaveCount(0);
    for (const s of SECRETOS) expect(html, `${lang} HTML + RSC ${s}`).not.toContain(s);
  }
});

test("a confirmed proposal shows the exact location on the page and in print (PDF)", async ({ page, context }) => {
  await page.goto(`/es/p/${CONFIRMADA}`);
  const sec = page.locator('[data-doc-seccion="ubicacion"]');
  await expect(sec.getByRole("heading", { level: 2, name: "Ubicación y acceso" })).toBeVisible();
  const enlace = sec.getByRole("link", { name: "Abrir la ubicación en Google Maps" });
  await expect(enlace).toHaveAttribute("href", MAPA);
  await expect(enlace).toHaveAttribute("target", "_blank");
  await expect(enlace).toHaveAttribute("rel", /noopener/);
  await expect(sec.locator("[data-ubicacion-indicaciones]")).toHaveText(INDICACIONES);
  // Line breaks are kept on screen (two visual lines).
  const alto = await sec.locator("[data-ubicacion-indicaciones]").evaluate((el) => el.getClientRects()[0]!.height / parseFloat(getComputedStyle(el).lineHeight));
  expect(Math.round(alto)).toBe(2);
  // Last section of the document, after "forma de pago" (the confirmation note).
  const orden = await page.locator("[data-propuesta-doc] [data-doc-seccion]").evaluateAll((els) => els.map((e) => e.getAttribute("data-doc-seccion")));
  expect(orden.slice(-2)).toEqual(["forma-pago", "ubicacion"]);
  await expect(sec.locator("[data-ubicacion-url]")).toBeHidden();
  expect(await axe(page), "confirmed proposal with location").toEqual([]);

  await context.route("https://www.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>maps</title>" }));
  const [popup] = await Promise.all([context.waitForEvent("page"), enlace.click()]);
  expect(popup.url()).toBe(MAPA);
  await popup.close();

  // Print (Descargar PDF opens the browser's print): the section prints with the address written out.
  await page.emulateMedia({ media: "print" });
  await expect(sec).toBeVisible();
  await expect(sec.locator("[data-ubicacion-url]")).toBeVisible();
  await expect(sec.locator("[data-ubicacion-url]")).toHaveText(MAPA);
  await expect(sec.locator("[data-ubicacion-indicaciones]")).toBeVisible();
  const pdf = await page.pdf({ format: "A4" });
  expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
  await page.emulateMedia({ media: "screen" });
});

test("a non-confirmed proposal and an expired confirmed one never carry the location, not even in HTML or RSC", async ({ page }) => {
  for (const slug of [PENDIENTE, VENCIDA]) {
    const html = await documento(page, `/es/p/${slug}`);
    await expect(page.locator('[data-doc-seccion="ubicacion"]')).toHaveCount(0);
    for (const s of SECRETOS) expect(html, `${slug} HTML + RSC ${s}`).not.toContain(s);
  }
  await expect(page.locator("[data-propuesta-no-disponible]")).toBeVisible();
});

test("clearing the times in the panel leaves every airport without a time and no placeholder", async ({ page }) => {
  await page.goto("/panel/ajustes");
  await campo(page, L.lap).fill("");
  await campo(page, L.lto).fill("");
  await guardar(page, 200);
  expect(llegada()).toMatchObject({ traslado_lap: null, traslado_sjd: null, traslado_lto: null });
  const html = await documento(page, "/es/");
  await expect(page.locator("#llegar [data-traslado]")).toHaveCount(0);
  await expect(page.locator("#llegar [data-aeropuerto]")).toHaveCount(3);
  expect(html).not.toContain("tiempo de traslado");
});
