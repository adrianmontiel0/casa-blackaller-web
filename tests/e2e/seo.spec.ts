// @prod-safe
// R02-3 / R02-5 (task 2.5): canonical + exactly 5 absolute hreflang alternates on every public page,
// sitemap with the 24 public URLs (change medios-la-casa adds /la-casa) and nothing private, robots pointing to it, and noindex (meta and
// X-Robots-Tag) on gracias and proposals. The origin is NEXT_PUBLIC_SITE_URL (env-driven; the
// default is the reserved placeholder origin in src/lib/seo.ts). Read-only GETs.
import { expect, test } from "@playwright/test";
import { LOCALES } from "../../src/i18n/negotiate.ts";
import { SITE_URL } from "../../src/lib/seo.ts";

const ORIGIN = new URL(SITE_URL).origin;
const PAGES = ["/", "/la-casa", "/experiencias/agua", "/experiencias/tierra", "/reservar", "/aviso-de-privacidad"];
const url = (lang: string, path: string) => `${ORIGIN}/${lang}${path === "/" ? "/" : path}`;

for (const lang of LOCALES) {
  for (const path of PAGES) {
    test(`/${lang}${path} declares canonical and 5 absolute hreflang alternates (R02-3)`, async ({ page }) => {
      await page.goto(`/${lang}${path === "/" ? "/" : path}`);
      const alternates = await page
        .locator('head link[rel="alternate"][hreflang]')
        .evaluateAll((links) => links.map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")] as const));
      expect(alternates.map(([h]) => h).sort()).toEqual(["de", "en", "es", "fr", "x-default"]);
      const byLang = Object.fromEntries(alternates);
      for (const code of LOCALES) expect(byLang[code]).toBe(url(code, path));
      expect(byLang["x-default"]).toBe(byLang["es"]);
      for (const [, href] of alternates) {
        expect(new URL(href ?? "").origin).toBe(ORIGIN);
        if (!/localhost|127\.0\.0\.1/.test(ORIGIN)) expect(href).toMatch(/^https:\/\//);
      }
      await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", url(lang, path));
    });
  }
}

test("sitemap lists the 24 public URLs with alternates and nothing private (R02-5)", async ({ request }) => {
  // The sitemap is a machine-read file, not a UI surface: fetched directly.
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const expected = LOCALES.flatMap((lang) => PAGES.map((p) => url(lang, p)));
  expect(locs.sort()).toEqual(expected.sort());
  expect(locs.filter((l) => /gracias|\/p\/|panel/.test(l ?? ""))).toEqual([]);
  expect(xml.match(/hreflang="x-default"/g)?.length).toBe(24);
});

test("robots.txt points to the sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
});

for (const path of ["/es/gracias?id=x", "/es/p/paritypropuestafixture01"]) {
  test(`${path} is noindex in the header and the meta (R02-5)`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(0);
  });
}
