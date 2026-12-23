// @not-prod-safe — isolated local D1 fixtures only. Never a source of production content.
import { expect, test, type Page } from "@playwright/test";
import { queryLocal } from "../integration/support";

test.describe.configure({ mode: "serial" });
test.use({ reducedMotion: "reduce", trace: process.env.CB03_CAPTURE ? "off" : "retain-on-failure" });
test.setTimeout(120_000);

const AIR = "https://www.airbnb.mx/rooms/123456";
const VRBO = "https://www.vrbo.com/123456";
const PRIVATE = "Testpersona Privada";
const PRE = "CB03 TEST";
const VIEWPORTS = [[375, 812], [390, 844], [768, 1024], [1440, 900], [1920, 1080]] as const;
const stamp = "2026-01-01T00:00:00.000Z";

function reset() {
  queryLocal(`DELETE FROM resena_traducciones WHERE resena_id IN (SELECT id FROM resenas WHERE texto LIKE '${PRE}%');
    DELETE FROM resenas WHERE texto LIKE '${PRE}%';
    UPDATE ajustes SET airbnb_url=NULL, airbnb_resenas_url=NULL, airbnb_calificacion=NULL, airbnb_resenas=NULL,
    vrbo_url=NULL, vrbo_resenas_url=NULL, vrbo_calificacion=NULL, vrbo_resenas=NULL, sello_superanfitrion=0, sello_luxe=0 WHERE id=1;`);
}
test.beforeAll(reset);
test.afterAll(reset);

async function capture(page: Page, name: string) {
  if (!process.env.CB03_CAPTURE) return;
  const path = `.architect-team/evidence/CB-03/${name}.png`;
  await page.evaluate(() => document.fonts.ready.then(() => true));
  if (name === "sin-datos") await page.screenshot({ path });
  // Element captures span several screens. Exclude the fixed page chrome from
  // this section-only crop, without changing its dimensions or the live checks.
  else await page.locator("#huespedes").screenshot({ path, style: ".hdr-bar, .volver-arriba { visibility: hidden !important; }" });
}

async function home(page: Page, lang = "es") {
  // Repeating an identical fragment navigation gives no HTTP response or new D1 read.
  const route = `/${lang}/#huespedes`;
  const response = page.url().endsWith(route)
    ? await page.reload({ waitUntil: "domcontentloaded" })
    : await page.goto(route, { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  // The HTML response includes Next's server-component payload, not just visible content.
  const html = await response!.text();
  expect(html).not.toContain(PRIVATE);
  expect(html).not.toContain("CB03 TEST pending");
  expect(html).not.toContain("CB03 TEST hidden");
  expect(html).not.toContain("SECRET_TEST");
  expect(await page.content()).not.toContain(PRIVATE);
}

test("CB03: pending, metrics only, VRBO only and fallback links", async ({ page }) => {
  queryLocal(`INSERT INTO resenas (nombre,fecha,texto,idioma_original,visible,orden,creado_en,actualizado_en,plataforma)
    VALUES ('${PRIVATE}','2026-01','CB03 TEST pending','en',1,1,'${stamp}','${stamp}',NULL),
    ('${PRIVATE}','2026-01','CB03 TEST hidden','en',0,2,'${stamp}','${stamp}','airbnb');`);
  await home(page);
  const section = page.locator("#huespedes");
  await expect(section).toBeEmpty();
  await capture(page, "sin-datos");
  queryLocal(`UPDATE ajustes SET vrbo_url='${VRBO}', vrbo_resenas_url='${VRBO}#reviews', vrbo_calificacion=975, vrbo_resenas=1,
    airbnb_url='${AIR}', airbnb_calificacion=498, airbnb_resenas=12 WHERE id=1;`);
  await home(page);
  await expect(section.locator("[data-carousel]")).toHaveCount(0);
  await expect(section.locator(".review-rating")).toHaveText(["4,98 / 5", "9,75 / 10"]);
  await capture(page, "solo-metricas");
  queryLocal(`UPDATE ajustes SET airbnb_url=NULL,airbnb_calificacion=NULL,airbnb_resenas=NULL WHERE id=1;
    INSERT INTO resenas (nombre,fecha,texto,idioma_original,visible,orden,creado_en,actualizado_en,plataforma,url)
    VALUES ('${PRIVATE}','2026-03','CB03 TEST VRBO','en',1,4,'${stamp}','${stamp}','vrbo','${VRBO}?token=SECRET_TEST');`);
  await home(page);
  await expect(section.locator("[data-plataforma]")).toHaveCount(1);
  await expect(section.locator("figcaption")).toContainText("T. P. · VRBO");
  await expect(section.locator("button")).toHaveCount(0);
  const source = section.locator("[data-origen]");
  await expect(source).toHaveAttribute("href", VRBO + "#reviews");
  await expect(source).toHaveText("Ver reseñas en VRBO");
  await capture(page, "una-vrbo");
  // Only intercept the third-party destination. Our own Worker and D1 stay live.
  await page.context().route(VRBO + "*", (route) => route.fulfill({ contentType: "text/html", body: "<title>CB03 TEST</title>" }));
  for (const link of [source, section.locator("[data-plataforma] a").first(), section.locator("[data-plataforma] a").last()]) {
    const href = await link.getAttribute("href");
    const [external] = await Promise.all([page.context().waitForEvent("page"), link.click()]);
    await external.waitForLoadState("domcontentloaded");
    expect(external.url()).toBe(href);
    expect(await external.evaluate(() => window.opener)).toBeNull();
    await external.close();
  }
  queryLocal("UPDATE ajustes SET vrbo_resenas_url=NULL WHERE id=1;");
  await home(page);
  await expect(source).toHaveAttribute("href", VRBO);
  await expect(source).toHaveText("Ver anuncio en VRBO");
  queryLocal("UPDATE ajustes SET vrbo_url=NULL,vrbo_calificacion=NULL,vrbo_resenas=NULL WHERE id=1;");
  await home(page);
  await expect(source).toHaveCount(0);
  await expect(section.locator("[data-plataforma]")).toHaveCount(0);
});

for (const lang of ["es", "en", "fr", "de"] as const) {
  test(`CB03 ${lang}: both platforms, keyboard and five screen sizes`, async ({ page }) => {
    reset();
    queryLocal(`UPDATE ajustes SET vrbo_url='${VRBO}',vrbo_resenas_url='${VRBO}#reviews',vrbo_calificacion=975,vrbo_resenas=1,
      airbnb_url='${AIR}',airbnb_resenas_url='${AIR}?modal=REVIEWS',airbnb_calificacion=498,airbnb_resenas=12 WHERE id=1;
      INSERT INTO resenas (nombre,fecha,texto,idioma_original,visible,orden,creado_en,actualizado_en,plataforma,url,iniciales)
      VALUES ('${PRIVATE}','2026-03','CB03 TEST VRBO ${"texto largo ".repeat(80)}','es',1,2,'${stamp}','${stamp}','vrbo',NULL,NULL),
      ('${PRIVATE}','2026-03','CB03 TEST Airbnb','es',1,1,'${stamp}','${stamp}','airbnb','${AIR}?review_id=77','A. M.');
      INSERT INTO resena_traducciones (resena_id,idioma,texto,estado,actualizado_en)
      SELECT id,'fr','CB03 TEST traduction','revisada','${stamp}' FROM resenas WHERE texto='CB03 TEST Airbnb';`);
    const trace = lang === "es" && process.env.CB03_CAPTURE;
    if (trace) await page.context().tracing.start({ screenshots: true, snapshots: true, sources: true });
    await home(page, lang);
    const region = page.locator("#huespedes");
    const active = region.locator("[data-slide]:visible");
    const next = region.locator("[data-next]");
    const counts = { es: ["12 reseñas", "1 reseña"], en: ["12 reviews", "1 review"], fr: ["12 avis", "1 avis"], de: ["12 Bewertungen", "1 Bewertung"] };
    await expect(region.locator(".small")).toHaveText(counts[lang]);
    await expect(region.locator(".review-rating")).toHaveText(lang === "en" ? ["4.98 / 5", "9.75 / 10"] : ["4,98 / 5", "9,75 / 10"]);
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await expect(active.locator("figcaption")).toContainText("A. M. · Airbnb");
      await expect(active.locator("[data-origen]")).toHaveAttribute("href", AIR + "?review_id=77");
      await expect(active.locator("[data-origen]")).toHaveAttribute("rel", "noopener noreferrer");
      await expect(active.locator("[data-traducido]")).toHaveCount(lang === "fr" ? 1 : 0);
      await expect(active.locator("blockquote")).toContainText(lang === "fr" ? "CB03 TEST traduction" : "CB03 TEST Airbnb");
      if (lang === "es" && (width === 390 || width === 1440)) await capture(page, `${width}-airbnb`);
      const pos = () => next.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      const before = await pos();
      await next.press("ArrowRight");
      await expect(active.locator("figcaption")).toContainText("T. P. · VRBO");
      await expect(active.locator("[data-origen]")).toHaveAttribute("href", VRBO + "#reviews");
      expect(Math.abs((await pos()) - before)).toBeLessThan(2);
      expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (lang === "es" && (width === 390 || width === 1440)) await capture(page, `${width}-vrbo`);
      await next.press("ArrowLeft");
      await expect(active.locator("figcaption")).toContainText("A. M. · Airbnb");
    }
    if (trace) await page.context().tracing.stop({ path: ".architect-team/frontend-e2e/CB03-publico-trace.zip" });
  });
}
