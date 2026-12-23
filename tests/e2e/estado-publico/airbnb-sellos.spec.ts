// @not-prod-safe — saves the Airbnb rating, count, listing URL and badge switches in the LOCAL :8787 D1 through the panel UI; resets reviews and the Airbnb columns in beforeAll/afterAll.
// R11-1, R11-2, R11-5 public side (task adm-6.7; design D-12, D-15; accessible names in visible order
// per the Lead decision on SR-spec-ambiguity-sello-label-in-name, WCAG 2.5.3): values captured in /panel/airbnb
// with real clicks reach the home and /reservar — the rating formatted per language, the count, every
// Airbnb link pointing at the listing, and the approved "Etiqueta editorial B" badges
// (requirements-admin/sellos.html, "En contexto") with their computed styles, accessible names,
// placement, the no-gap rule when one is off, and axe with and without a listing URL. Every Airbnb link
// is clicked: it opens the stored listing in a new tab.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { queryLocal } from "../integration/support";

test.describe.configure({ mode: "serial" });
test.setTimeout(120_000);
test.use({ reducedMotion: "reduce" });

const URL_ANUNCIO = "https://www.airbnb.mx/rooms/123456";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

function resetear() {
  queryLocal(
    "DELETE FROM resena_traducciones; DELETE FROM resenas; " +
      "UPDATE ajustes SET airbnb_calificacion = NULL, airbnb_resenas = NULL, airbnb_url = NULL, airbnb_resenas_url = NULL, vrbo_calificacion = NULL, vrbo_resenas = NULL, vrbo_url = NULL, vrbo_resenas_url = NULL, sello_superanfitrion = 0, sello_luxe = 0 WHERE id = 1 " +
      "AND (airbnb_calificacion IS NOT NULL OR airbnb_resenas IS NOT NULL OR airbnb_url IS NOT NULL OR airbnb_resenas_url IS NOT NULL OR vrbo_calificacion IS NOT NULL OR vrbo_resenas IS NOT NULL OR vrbo_url IS NOT NULL OR vrbo_resenas_url IS NOT NULL OR sello_superanfitrion = 1 OR sello_luxe = 1);",
  );
}
test.beforeAll(resetear);
test.afterAll(resetear);

const ajustes = () =>
  queryLocal("SELECT airbnb_calificacion, airbnb_resenas, airbnb_url, sello_superanfitrion, sello_luxe FROM ajustes WHERE id = 1")[0];

async function guardarAirbnb(page: Page, v: { calificacion?: string; resenas?: string; url?: string; superanfitrion?: boolean; luxe?: boolean }) {
  await page.goto("/panel/airbnb");
  const form = page.getByRole("form", { name: "Airbnb" });
  if (v.calificacion !== undefined) await form.getByLabel("calificación (de 0 a 5, por ejemplo 4.98)").fill(v.calificacion);
  if (v.resenas !== undefined) await form.getByLabel("número de reseñas").fill(v.resenas);
  if (v.url !== undefined) await form.getByLabel("URL del anuncio en Airbnb").fill(v.url);
  for (const [nombre, on] of [["Superanfitrión", v.superanfitrion], ["Airbnb Luxe", v.luxe]] as const) {
    if (on === undefined) continue;
    const sw = form.getByRole("switch", { name: nombre });
    if ((await sw.isChecked()) !== on) await sw.click();
    await expect(sw).toBeChecked({ checked: on });
  }
  const [res] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === "/panel/airbnb/guardar"),
    form.getByRole("button", { name: "Guardar" }).click(),
  ]);
  expect(res.status()).toBe(200);
  await expect(form.getByText("Datos guardados.")).toBeVisible();
  return res;
}

/** The form shows the saved values (spec airbnb-sellos "Save valid data"): the inputs and both switches. */
async function formMuestra(page: Page, v: { calificacion: string; resenas: string; url: string; superanfitrion: boolean; luxe: boolean }) {
  const form = page.getByRole("form", { name: "Airbnb" });
  await expect(form.getByLabel("calificación (de 0 a 5, por ejemplo 4.98)")).toHaveValue(v.calificacion);
  await expect(form.getByLabel("número de reseñas")).toHaveValue(v.resenas);
  await expect(form.getByLabel("URL del anuncio en Airbnb")).toHaveValue(v.url);
  await expect(form.getByRole("switch", { name: "Superanfitrión" })).toBeChecked({ checked: v.superanfitrion });
  await expect(form.getByRole("switch", { name: "Airbnb Luxe" })).toBeChecked({ checked: v.luxe });
}

async function violaciones(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
}

const css = (loc: Locator, props: string[]) =>
  loc.evaluate((el, ps) => {
    const s = getComputedStyle(el);
    return Object.fromEntries(ps.map((p) => [p, s.getPropertyValue(p)]));
  }, props);

// The listing is a genuinely external third party (airbnb.mx): its document is the only thing
// answered locally, so a click proves where the link goes without loading Airbnb. The site itself
// (pages, D1, Worker) stays real.
test.beforeEach(async ({ context }) => {
  await context.route(`${URL_ANUNCIO}*`, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Airbnb</title>" }));
});

/** The link's attributes, then a real click: a new tab opens on the stored listing URL and the site page stays. */
async function enlaceAirbnb(loc: Locator) {
  await expect(loc).toHaveAttribute("href", URL_ANUNCIO);
  await expect(loc).toHaveAttribute("target", "_blank");
  await expect(loc).toHaveAttribute("rel", /(^|\s)noopener(\s|$)/);
  const page = loc.page();
  const antes = page.url();
  const [pestana] = await Promise.all([page.context().waitForEvent("page"), loc.click()]);
  await pestana.waitForLoadState("domcontentloaded");
  expect(pestana.url()).toBe(URL_ANUNCIO);
  // rel=noopener: the new tab has no handle back to the site.
  expect(await pestana.evaluate(() => window.opener)).toBeNull();
  await pestana.close();
  expect(page.url()).toBe(antes);
}

test("R11-1/R11-2: rating, count, links and both badges from the panel on /es/, /es/reservar and /en/", async ({ page }) => {
  // Typed with a decimal comma: the server normalizes it, and the form then shows the saved "4.98".
  const res = await guardarAirbnb(page, { calificacion: "4,98", resenas: "132", url: URL_ANUNCIO, superanfitrion: true, luxe: true });
  expect(await res.json()).toMatchObject({ calificacion: "4.98", resenas: 132, url: URL_ANUNCIO, superanfitrion: true, luxe: true });
  const guardados = { calificacion: "4.98", resenas: "132", url: URL_ANUNCIO, superanfitrion: true, luxe: true };
  await formMuestra(page, guardados);
  await page.reload();
  await formMuestra(page, guardados);
  expect(ajustes()).toEqual({ airbnb_calificacion: 498, airbnb_resenas: 132, airbnb_url: URL_ANUNCIO, sello_superanfitrion: 1, sello_luxe: 1 });

  await page.goto("/es/");
  const bloque = page.locator("#huespedes");
  await expect(bloque.getByText("4,98", { exact: true })).toBeVisible();
  await expect(bloque.locator(".review-rating")).toHaveText("4,98 / 5");
  await expect(bloque.getByText("132 reseñas")).toBeVisible();
  const sa = page.getByRole("link", { name: "Airbnb Superanfitrión", exact: true });
  const lx = page.getByRole("link", { name: "Airbnb Luxe", exact: true });
  await enlaceAirbnb(sa);
  await enlaceAirbnb(lx);
  await enlaceAirbnb(bloque.getByRole("link", { name: "Ver anuncio en Airbnb" }));
  await enlaceAirbnb(page.locator("#reservar").getByRole("link", { name: "Ver en Airbnb" }));
  await expect(page.locator('a[href="#airbnb"]')).toHaveCount(0);
  // Placement: below the rating lines, before the listing link.
  const fila = bloque.locator("[data-sellos]");
  expect(await fila.evaluate((el) => [el.previousElementSibling?.className, el.nextElementSibling?.textContent])).toEqual(["small", "Ver anuncio en Airbnb"]);

  // Design B "Etiqueta editorial", "En contexto" values (sellos.html).
  for (const sello of [sa, lx]) {
    await expect(sello.locator("img, svg")).toHaveCount(0);
    // (`display: inline-block` is blockified to `block` as a flex item of the badge row, CSS Display 3.)
    // P-04: no gradient or logo image behind the badge (background-image none).
    expect(await css(sello, ["border-top-width", "border-top-style", "text-align", "padding", "text-decoration-line", "background-image"])).toEqual({
      "border-top-width": "1px",
      "border-top-style": "solid",
      "text-align": "left",
      padding: "10px 14px 8px",
      "text-decoration-line": "none",
      "background-image": "none",
    });
    const [k, w] = [sello.locator("span").nth(0), sello.locator("span").nth(1)];
    const ck = await css(k, ["font-family", "text-transform", "line-height", "font-size", "text-decoration-line"]);
    expect(ck["font-family"]).toMatch(/^"?Courier Prime/);
    expect(ck).toMatchObject({ "text-transform": "uppercase", "line-height": "normal", "font-size": "10px", "text-decoration-line": "none" });
    const cw = await css(w, ["font-family", "font-weight", "text-transform", "margin", "font-size", "text-decoration-line"]);
    expect(cw["font-family"]).toMatch(/^"?Josefin Sans/);
    expect(cw).toMatchObject({ "font-weight": "300", "text-transform": "uppercase", margin: "6px 0px 8px", "font-size": "16px", "text-decoration-line": "none" });
  }
  await expect(sa.locator("span")).toHaveText(["Airbnb", "Superanfitrión"]);
  await expect(lx.locator("span")).toHaveText(["Airbnb", "Luxe"]);
  expect(await css(sa, ["background-color", "border-top-color", "color"])).toEqual({
    "background-color": "rgba(0, 0, 0, 0)",
    "border-top-color": "rgb(42, 40, 41)",
    color: "rgb(42, 40, 41)",
  });
  expect(await css(lx, ["background-color", "color", "border-top-color"])).toEqual({
    "background-color": "rgb(42, 40, 41)",
    color: "rgb(246, 241, 235)",
    "border-top-color": "rgb(42, 40, 41)",
  });

  await page.goto("/es/reservar");
  const tarjeta = page.getByRole("link", { name: /^también estamos en/ });
  await enlaceAirbnb(tarjeta);
  await expect(tarjeta.locator("span").nth(2)).toHaveText("Ver anuncio en Airbnb");
  await enlaceAirbnb(page.getByRole("link", { name: "Airbnb Superanfitrión", exact: true }));
  await enlaceAirbnb(page.getByRole("link", { name: "Airbnb Luxe", exact: true }));
  await expect(page.locator('a[href="#airbnb"]')).toHaveCount(0);
  // Beside the card: the card and the badge row share one column wrapper (one grid cell).
  expect(await tarjeta.evaluate((el) => el.nextElementSibling?.hasAttribute("data-sellos") && el.parentElement?.style.flexDirection)).toBe("column");

  await page.goto("/en/");
  await expect(page.locator("#huespedes").getByText("4.98", { exact: true })).toBeVisible();
  await expect(page.locator("#huespedes").getByText("132 reviews")).toBeVisible();
  const superhost = page.getByRole("link", { name: "Airbnb Superhost", exact: true });
  await enlaceAirbnb(superhost);
  await expect(superhost.locator("span").nth(1)).toHaveText("Superhost");
});

test("R11-D1: the badges in context at the three reference viewports (no overflow; screenshots for the visual reconciliation)", async ({ page }, info) => {
  for (const [w, h] of [[1440, 900], [834, 1194], [390, 844]] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const [ruta, nombre, zona] of [["/es/", "inicio", "#huespedes .rev > div:first-child"], ["/es/reservar", "reservar", "[data-sellos]"]] as const) {
      await page.goto(ruta);
      const sellos = page.locator("[data-sellos] [data-sello]");
      await expect(sellos).toHaveCount(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${ruta} ${w}`).toBe(true);
      for (const box of await Promise.all((await sellos.all()).map((s) => s.boundingBox()))) {
        expect(box!.x + box!.width).toBeLessThanOrEqual(w);
      }
      const objetivo = nombre === "reservar" ? page.locator(zona).locator("xpath=..") : page.locator(zona);
      const archivo = info.outputPath(`sellos-${nombre}-${w}x${h}.png`);
      await objetivo.screenshot({ path: archivo });
      await info.attach(`sellos-${nombre}-${w}x${h}`, { path: archivo, contentType: "image/png" });
    }
  }
});

test("R11-2: Superanfitrión off → gone from /es/ and /es/reservar, Luxe stays, no empty slot", async ({ page }) => {
  await guardarAirbnb(page, { superanfitrion: false });
  expect(ajustes()).toMatchObject({ sello_superanfitrion: 0, sello_luxe: 1, airbnb_url: URL_ANUNCIO });
  for (const ruta of ["/es/", "/es/reservar"]) {
    await page.goto(ruta);
    await expect(page.getByRole("link", { name: "Airbnb Superanfitrión", exact: true })).toHaveCount(0);
    await expect(page.getByText("Superanfitrión", { exact: true })).toHaveCount(0);
    await enlaceAirbnb(page.getByRole("link", { name: "Airbnb Luxe", exact: true }));
    const fila = page.locator("[data-sellos]");
    await expect(fila.locator("[data-sello]")).toHaveCount(1);
    expect(await fila.evaluate((el) => el.children.length)).toBe(1);
    const [f, s] = [await fila.boundingBox(), await fila.locator("[data-sello]").boundingBox()];
    expect(Math.round(s!.x)).toBe(Math.round(f!.x));
  }
});

test("R11-5: axe on /es/ and /es/reservar with both badges and a URL, then with the URL cleared", async ({ page }) => {
  await guardarAirbnb(page, { superanfitrion: true });
  for (const ruta of ["/es/", "/es/reservar"]) {
    await page.goto(ruta);
    await expect(page.getByRole("link", { name: "Airbnb Superanfitrión", exact: true })).toBeVisible();
    expect(await violaciones(page), ruta).toEqual([]);
  }

  await guardarAirbnb(page, { url: "" });
  expect(ajustes()).toMatchObject({ airbnb_url: null, sello_superanfitrion: 1, sello_luxe: 1 });
  for (const ruta of ["/es/", "/es/reservar"]) {
    await page.goto(ruta);
    await expect(page.getByRole("img", { name: "Airbnb Superanfitrión", exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: "Airbnb Luxe", exact: true })).toBeVisible();
    await expect(page.locator("[data-sello]")).toHaveCount(2);
    await expect(page.locator("a[data-sello]")).toHaveCount(0);
    expect(await violaciones(page), ruta).toEqual([]);
    const enlaces = page.locator('a[href="#airbnb"]');
    await expect(enlaces).toHaveCount(1);
    for (const a of await enlaces.all()) await expect(a).not.toHaveAttribute("target", /.*/);
  }
});

test("R11-4/R11-1.b: rating, count and URL emptied in the panel → only badges remain and /reservar keeps its no-URL value", async ({ page }) => {
  // Start from stored values so the flow proves the transition, not a default.
  await guardarAirbnb(page, { calificacion: "4.98", resenas: "132", url: URL_ANUNCIO, superanfitrion: true, luxe: true });
  await page.goto("/es/");
  await expect(page.locator("#huespedes").getByText("4,98", { exact: true })).toBeVisible();

  const res = await guardarAirbnb(page, { calificacion: "", resenas: "", url: "" });
  expect(await res.json()).toMatchObject({ calificacion: null, resenas: null, url: null });
  await formMuestra(page, { calificacion: "", resenas: "", url: "", superanfitrion: true, luxe: true });
  expect(ajustes()).toMatchObject({ airbnb_calificacion: null, airbnb_resenas: null, airbnb_url: null });

  await page.goto("/es/");
  const bloque = page.locator("#huespedes");
  await expect(bloque.getByText("[ — ]", { exact: true })).toHaveCount(0);
  await expect(bloque.getByText("4,98", { exact: true })).toHaveCount(0);
  await expect(bloque.locator("p.small, [data-carousel], a")).toHaveCount(0);
  await expect(bloque.getByText("Calificación real de Airbnb · pendiente")).toHaveCount(0);
  await expect(bloque.getByText("[n] reseñas verificadas")).toHaveCount(0);
  await expect(bloque.getByText("132 reseñas")).toHaveCount(0);

  await page.goto("/es/reservar");
  const tarjeta = page.getByRole("link", { name: /^también estamos en/ });
  await expect(tarjeta).toHaveAttribute("href", "#airbnb");
  await expect(tarjeta.locator("span").nth(2)).toHaveText("[enlace al anuncio]");
  await expect(tarjeta.locator("span").nth(2)).toBeVisible();
});
