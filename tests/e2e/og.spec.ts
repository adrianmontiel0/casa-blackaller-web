// @prod-safe
// R04-2 (task 3.3): og:title, og:description and an absolute og:image in the page language on every
// public page in the 4 languages; origin = NEXT_PUBLIC_SITE_URL (env-driven, RD-42). Read-only GETs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { LOCALES } from "../../src/i18n/negotiate.ts";
import { SITE_URL } from "../../src/lib/seo.ts";

const ORIGIN = new URL(SITE_URL).origin;
const PAGES: Array<[path: string, metaKey: string, image: string]> = [
  ["/", "home", "/assets/img/terraza-atardecer.jpg"],
  ["/experiencias/agua", "agua", "/assets/img/agua-tortuga.jpg"],
  ["/experiencias/tierra", "tierra", "/assets/img/tierra-sierra-san-francisco.jpg"],
  ["/reservar", "reservar", "/assets/img/silla-tejida.jpg"],
  ["/aviso-de-privacidad", "privacidad", "/assets/img/terraza-atardecer.jpg"],
];

for (const lang of LOCALES) {
  const meta = JSON.parse(readFileSync(join(process.cwd(), "src/i18n", `${lang}.json`), "utf8")).meta;
  for (const [path, key, image] of PAGES) {
    test(`/${lang}${path} has og tags in its language and an absolute og:image (R04-2)`, async ({ page }) => {
      await page.goto(`/${lang}${path}`);
      const og = (property: string) => page.locator(`head meta[property="${property}"]`);
      await expect(og("og:title")).toHaveAttribute("content", meta[key].title);
      await expect(og("og:description")).toHaveAttribute("content", meta[key].description);
      await expect(og("og:image")).toHaveAttribute("content", `${ORIGIN}${image}`);
      if (!/localhost|127\.0\.0\.1/.test(ORIGIN)) await expect(og("og:image")).toHaveAttribute("content", /^https:\/\//);
    });
  }
}
