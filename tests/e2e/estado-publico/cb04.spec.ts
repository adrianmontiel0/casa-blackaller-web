// @not-prod-safe — changes only the isolated local Worker’s D1 listing links.
import { expect, test } from "@playwright/test";
import { queryLocal } from "../integration/support";
import es from "../../../src/i18n/es.json" with { type: "json" };
import en from "../../../src/i18n/en.json" with { type: "json" };
import fr from "../../../src/i18n/fr.json" with { type: "json" };
import de from "../../../src/i18n/de.json" with { type: "json" };

test.use({ reducedMotion: "reduce" });
test.setTimeout(90_000);

const airbnb = "https://www.airbnb.mx/rooms/123456";
const vrbo = "https://www.vrbo.com/123456";
const surfaces = [["/", "#reservar"], ["/reservar", ".res"]] as const;
const expiredCopy = /sin precios públicos|no publicamos precios|cada estancia se cotiza|no public prices|we do not publish prices|pas de prix publics|nous ne publions pas de prix|keine öffentlichen Preise|wir veröffentlichen keine Preise|mejor tarifa|ahorro garantizado/i;

// Only fixed test URLs below are accepted as input here.
function listings(a: string | null, v: string | null) {
  const sql = (s: string | null) => s ? `'${s.replaceAll("'", "''")}'` : "NULL";
  queryLocal(`UPDATE ajustes SET airbnb_url=${sql(a)}, vrbo_url=${sql(v)} WHERE id=1;`);
}
test.afterEach(() => listings(null, null));

for (const [state, a, v] of [
  ["none", null, null],
  ["Airbnb", airbnb, null],
  ["VRBO", null, vrbo],
  ["invalid", "https://www.airbnb.mx/calendar/ical/123.ics?token=cb04private", vrbo + "?token=cb04private"],
] as const) {
  test(`CB-04: ${state} — only valid listings, direct booking remains available`, async ({ page }) => {
    listings(a, v);
    for (const [path, selector] of surfaces) {
      const response = await page.goto("/es" + path);
      expect(await response!.text()).not.toContain("cb04private");
      const section = page.locator(selector);
      await expect(section.locator('form button[type="submit"]')).toBeEnabled();
      await expect(section.locator('a[href="#whatsapp"], a[href="#airbnb"], a[href*=".ics"], a[href*="/ical/"]')).toHaveCount(0);
      await expect(section).not.toContainText(/WhatsApp|\[enlace al anuncio\]|\+52 —/);
      await expect(section.getByText(es.reservar.consulta, { exact: true })).toHaveCount(a === airbnb || v === vrbo ? 1 : 0);
      for (const [platform, value, valid] of [["airbnb", a, airbnb], ["vrbo", v, vrbo]] as const) {
        const link = section.locator(`a[data-consulta="${platform}"]`);
        if (value === valid) await expect(link).toHaveAttribute("href", valid);
        else await expect(link).toHaveCount(0);
      }
    }
  });
}

test("CB-04: both listings use localized, clean URLs, even if a review selector was pasted", async ({ page }) => {
  listings(airbnb + "?modal=REVIEWS", vrbo + "/reviews/456");
  for (const [lang, dict] of Object.entries({ es, en, fr, de })) {
    for (const [path, selector] of surfaces) {
      await page.goto("/" + lang + path);
      const section = page.locator(selector);
      await expect(section).not.toContainText(expiredCopy);
      await expect(section.locator("form")).toContainText(dict.form.obligatorios);
      if (path === "/") {
        await expect(section).toContainText(dict.home.book.lead);
        if (lang === "es") await expect(section).toContainText("Confirmamos disponibilidad personalmente. Cuéntanos tus fechas y te respondemos con todo lo necesario.");
        await expect(section.locator("[data-ver-reservar]")).toHaveAttribute("href", "/" + lang + "/reservar");
      } else {
        await expect(section).toContainText(dict.reservar.sideText);
      }
      await expect(section.locator("[data-consulta]")).toHaveCount(2);
      for (const platform of ["airbnb", "vrbo"] as const) {
        const link = section.locator(`a[data-consulta="${platform}"]`);
        await expect(link).toHaveAttribute("href", { airbnb, vrbo }[platform]);
        await expect(link).toHaveAccessibleName(dict.reservar[platform]);
        await expect(link).toHaveAccessibleDescription(dict.sellos.nuevaPestana);
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", /\bnoopener\b/);
        await expect(link).toHaveAttribute("rel", /\bnoreferrer\b/);
      }
    }
  }
});

test("CB-04: La Casa → booking → external tab without a referrer, draft retained on both forms", async ({ page, context }) => {
  listings(airbnb, vrbo);
  await context.route(/^https:\/\/www\.(?:airbnb\.mx|vrbo\.com)\//, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>CB-04 test</title>" }));
  await page.goto("/es/la-casa");
  await page.locator('.lc-cierre a[href="/es/reservar"]').click();
  await expect(page).toHaveURL(/\/es\/reservar$/);
  for (const selector of [".res", "#reservar"]) {
    if (selector === "#reservar") await page.goto("/es/#reservar");
    const section = page.locator(selector);
    const draft = { nombre: "CB04 Prueba", correo: "cb04@example.org", llegada: "2031-06-05", salida: "2031-06-08", mensaje: "CB04 privado" };
    const field = (name: string) => section.locator(`form [name="${name}"]`);
    for (const [name, value] of Object.entries(draft)) await field(name).fill(value);
    const original = page.url();
    for (const [platform, url] of Object.entries({ airbnb, vrbo })) {
      const [tab] = await Promise.all([context.waitForEvent("page"), section.locator(`[data-consulta="${platform}"]`).click()]);
      await tab.waitForLoadState("domcontentloaded");
      expect(tab.url()).toBe(url);
      expect(await tab.evaluate(() => [document.referrer, window.opener])).toEqual(["", null]);
      await tab.close();
      expect(page.url()).toBe(original);
      for (const [name, value] of Object.entries(draft)) await expect(field(name)).toHaveValue(value);
    }
  }
});
