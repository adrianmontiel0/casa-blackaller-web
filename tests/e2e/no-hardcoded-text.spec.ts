// @prod-safe
// R02-4 (task 2.3): every user-visible string comes from the dictionaries. Each public page rendered
// in English must not contain any Spanish-only dictionary value (an es value that differs from its
// en value), in visible text, hidden panels, alt / aria-label / placeholder or the document title.
// Read-only GETs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
const load = (lang: string) => JSON.parse(readFileSync(join(process.cwd(), "src/i18n", `${lang}.json`), "utf8")) as Json;
function flatten(value: Json, prefix = "", out = new Map<string, string>()) {
  if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) flatten(v as Json, prefix ? `${prefix}.${k}` : k, out);
  } else if (typeof value === "string") out.set(prefix, value);
  return out;
}

const es = flatten(load("es"));
const en = flatten(load("en"));
// Spanish-only values, with {interpolations} split out so templates are matched by their fixed parts.
const spanishOnly = [...es]
  .filter(([key, value]) => value !== en.get(key))
  .flatMap(([key, value]) => value.split(/\{[a-z]+\}/i).map((part) => [key, part.trim()] as const))
  .map(([key, part]) => [key, part.replace(/\[[^\]]*\]/g, " ").trim()] as const)
  .filter(([, part]) => part.length > 3);

const PAGES = [
  "/en/",
  "/en/experiencias/agua",
  "/en/experiencias/tierra",
  "/en/reservar",
  "/en/aviso-de-privacidad",
  "/en/gracias?id=x",
  "/en/p/paritypropuestafixture01",
];

const enDict = load("en") as { form: { enviar: string; fechas: Record<string, string>; resumen: Record<string, string> } };

/**
 * Change ajustes-formularios-fechas (task 4.2, design D-12): on /en/reservar the picker and the error
 * summary must be on screen when the page is scanned, so their strings (dialog name, month buttons,
 * day names, status line, legend, summary line) are checked in English. Client-side only: the empty
 * submit is refused by the form's own constraints before any request.
 */
async function mostrarSelectorYResumen(page: Page) {
  await page.waitForFunction(() => {
    const campo = document.querySelector("input[data-campo-fecha]");
    return campo !== null && Object.keys(campo).some((k) => k.startsWith("__reactProps"));
  });
  const form = page.locator("form.fgrid");
  await form.getByRole("button", { name: enDict.form.enviar, exact: true }).click();
  const resumen = form.locator("[data-form-errors]");
  await expect(resumen).toBeVisible();
  await expect(resumen.locator("[data-resumen]")).toBeVisible();
  await form.locator("#r-lle").click();
  const cal = page.locator("#r-lle-calendario");
  await expect(cal).toBeVisible();
  await expect(cal).toHaveAttribute("aria-label", enDict.form.fechas.dialogoRango!);
  await expect(cal.getByRole("button", { name: enDict.form.fechas.mesSiguiente!, exact: true })).toBeVisible();
  await expect(cal.getByRole("status")).toHaveText(enDict.form.fechas.eligeLlegada!);
  await expect(resumen).toBeVisible();
}

for (const path of PAGES) {
  test(`${path} renders no Spanish-only dictionary text`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    if (path === "/en/reservar") await mostrarSelectorYResumen(page);
    // A private proposal's body is in its stored idioma on every route (R07-4); only its chrome
    // (menu, header, footer) follows the route language, so only the chrome is scanned there.
    const chromeOnly = path.includes("/p/");
    // Change propuesta-documento-anticipo (task 5.1, design D-7): the document's encabezado is a
    // section, not a <header>, so the chrome-only scan never reaches the proposal body.
    if (chromeOnly) {
      await expect(page.locator("[data-propuesta-doc]")).toHaveCount(1);
      await expect(page.locator('[data-doc-seccion="encabezado"]')).not.toHaveJSProperty("tagName", "HEADER");
      await expect(page.locator("[data-propuesta-doc] header")).toHaveCount(0);
    }
    const rendered = await page.evaluate((chromeOnly) => {
      const parts: string[] = [document.title];
      const roots = chromeOnly ? Array.from(document.querySelectorAll("header, footer, [data-menu]")) : [document.body];
      for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement?.tagName;
        if (parent === "SCRIPT" || parent === "STYLE" || parent === "NOSCRIPT") continue;
        parts.push(node.textContent ?? "");
      }
      }
      const scope = chromeOnly ? "header [alt], header [aria-label], footer [alt], footer [aria-label]" : "[alt],[aria-label],[placeholder],[title]";
      for (const el of Array.from(document.querySelectorAll(scope))) {
        for (const attr of ["alt", "aria-label", "placeholder", "title"]) {
          const value = el.getAttribute(attr);
          if (value) parts.push(value);
        }
      }
      for (const option of Array.from(document.querySelectorAll("option"))) parts.push(option.textContent ?? "");
      return parts.join("\n");
    }, chromeOnly);
    // [placeholder] tokens stay verbatim (Spanish) in every language (P-02), so text inside brackets
    // is not UI text: strip it before looking for leaks. A leaked label outside brackets still fails.
    const uiText = rendered.replace(/\[[^\]]*\]/g, " ");
    const leaks = spanishOnly.filter(([, part]) => uiText.includes(part)).map(([key, part]) => `${key}: ${part}`);
    expect(leaks).toEqual([]);
  });
}
