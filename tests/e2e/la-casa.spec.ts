// @prod-safe — read-only: GET navigations, clicks, keys and touch events on the /la-casa tour; no mutations.
// Change medios-la-casa (design D-4, D-5): the /[lang]/la-casa page mirrors the owner's Airbnb tour —
// sections in order with their amenity line and mosaic, an index, the first photo eager and every
// other lazy — and its lightbox (dialog, focus kept inside, Escape, arrows, swipe, counter, alt).
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const dict = (lang: string) => JSON.parse(readFileSync(path.join(process.cwd(), `src/i18n/${lang}.json`), "utf8"));
const ORDEN = ["alberca", "patio", "sala", "cocina", "comedor", "recamara-1", "recamara-2", "recamara-3", "recamara-4", "medio-bano", "balcon-terrazas", "gimnasio", "lavado", "jacuzzi", "exterior", "adicionales"];

const dialogo = (page: Page) => page.locator("dialog.gf-lb[open]");
const contador = (page: Page) => dialogo(page).locator("[data-contador]");

for (const lang of ["es", "en", "fr", "de"]) {
  test(`/${lang}/la-casa renders the tour: title, index and the 16 sections in the Airbnb order`, async ({ page }) => {
    const d = dict(lang);
    expect((await page.goto(`/${lang}/la-casa`))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(d.laCasa.title);
    await expect(page).toHaveTitle(d.meta.laCasa.title);
    const ids = await page.locator("section.lc-sec").evaluateAll((s) => s.map((e) => e.id));
    expect(ids).toEqual(ORDEN);
    const indice = page.getByRole("navigation", { name: d.laCasa.indice }).getByRole("link");
    await expect(indice).toHaveText(ORDEN.map((id, k) => `${d.laCasa.secciones[id].titulo}${String(k + 1).padStart(2, "0")}`));
    for (const id of ORDEN) {
      const s = d.laCasa.secciones[id];
      await expect(page.locator(`#${id} h2`)).toHaveText(s.titulo);
      if (s.linea) await expect(page.locator(`#${id} .linea`)).toHaveText(s.linea);
    }
    // Header "La casa" marks the section this page belongs to; it goes to the home's #casa (change
    // navegacion-home, design D-2), so it is aria-current="true", not "page".
    const casa = page.getByRole("navigation", { name: d.chrome.mainNav }).getByRole("link", { name: d.chrome.nav.casa });
    await expect(casa).toHaveAttribute("aria-current", "true");
    await expect(casa).toHaveAttribute("href", `/${lang}#casa`);
  });
}

test("only the first photo of the page is eager and high priority; every other photo is lazy", async ({ page }) => {
  await page.goto("/es/la-casa");
  const imgs = page.locator(".lc-secciones .gf-celda img");
  // 88 until change navegacion-home removed the two animal photos of "Fotos adicionales" (design D-8).
  expect(await imgs.count()).toBe(86);
  await expect(imgs.first()).toHaveAttribute("loading", "eager");
  await expect(imgs.first()).toHaveAttribute("fetchpriority", "high");
  const resto = await imgs.evaluateAll((list) => list.slice(1).map((i) => i.getAttribute("loading")));
  expect(new Set(resto)).toEqual(new Set(["lazy"]));
  // Each thumbnail reserves its box (width/height and the row's aspect ratio): no layout shift.
  for (const img of await imgs.all()) {
    await expect(img).toHaveAttribute("width", /^\d+$/);
    await expect(img).toHaveAttribute("height", /^\d+$/);
  }
});

test("the index link scrolls to its section below the fixed bar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/es/la-casa");
  await page.getByRole("navigation", { name: "Espacios de la casa" }).getByRole("link", { name: /^Gimnasio/ }).click();
  await expect(page).toHaveURL(/\/es\/la-casa#gimnasio$/);
  await expect(page.locator("#gimnasio h2")).toBeInViewport();
  const [barra, top] = await page.evaluate(() => [document.querySelector(".hdr-bar")!.getBoundingClientRect().bottom, document.querySelector("#gimnasio")!.getBoundingClientRect().top]);
  expect(top).toBeGreaterThanOrEqual(barra - 0.5);
  // The index stays in view beside the sections (sticky on wide screens).
  await expect(page.locator(".lc-indice")).toBeInViewport();
});

test("lightbox keyboard flow: Enter opens, arrows page and wrap, Tab stays inside, Escape closes and returns focus", async ({ page }) => {
  await page.goto("/es/la-casa");
  const sala = page.locator("#sala");
  const n = await sala.locator(".gf-celda").count();
  expect(n).toBe(13);
  const primera = sala.locator(".gf-celda").first();
  await primera.scrollIntoViewIfNeeded();
  await primera.focus();
  await expect(primera).toHaveAccessibleName(/^Ampliar foto 1 de 13: /);
  await page.keyboard.press("Enter");
  await expect(dialogo(page)).toBeVisible();
  await expect(dialogo(page)).toHaveAccessibleName("Fotos de Sala");
  await expect(contador(page)).toHaveText(`1 / ${n}`);
  await expect(dialogo(page).getByRole("button", { name: "Cerrar" })).toBeFocused();
  // The caption is the photo's alt, and the photo is the open one.
  const alt1 = (await primera.getAttribute("aria-label"))!.replace(/^Ampliar foto 1 de 13: /, "");
  await expect(dialogo(page).locator("figcaption")).toHaveText(alt1);
  await expect(dialogo(page).locator("img.gf-lb-img")).toHaveAttribute("alt", alt1);
  await page.keyboard.press("ArrowRight");
  await expect(contador(page)).toHaveText(`2 / ${n}`);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(contador(page)).toHaveText(`${n} / ${n}`);
  await page.keyboard.press("ArrowRight");
  await expect(contador(page)).toHaveText(`1 / ${n}`);
  // The open photo really loads from the media route.
  await expect.poll(() => dialogo(page).locator("img.gf-lb-img").evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  // Focus stays inside the modal dialog while tabbing.
  for (const tecla of ["Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(tecla);
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog[open]")), tecla).toBe(true);
  }
  // The buttons work by click too.
  await dialogo(page).getByRole("button", { name: "Foto siguiente" }).click();
  await expect(contador(page)).toHaveText(`2 / ${n}`);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.gf-lb[open]")).toHaveCount(0);
  await expect(primera).toBeFocused();
});

test("lightbox Cerrar button closes it; a one-photo section has no arrows", async ({ page }) => {
  await page.goto("/es/la-casa");
  const celda = page.locator("#jacuzzi .gf-celda");
  await expect(celda).toHaveCount(1);
  await celda.click();
  await expect(contador(page)).toHaveText("1 / 1");
  await expect(dialogo(page).getByRole("button", { name: "Foto siguiente" })).toHaveCount(0);
  await dialogo(page).getByRole("button", { name: "Cerrar" }).click();
  await expect(page.locator("dialog.gf-lb[open]")).toHaveCount(0);
});

test.describe("phone, 390x844", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the index is one scrollable row (not sticky) and a swipe pages the lightbox", async ({ page }) => {
    await page.goto("/es/la-casa");
    const indice = page.locator(".lc-indice");
    expect(await indice.evaluate((e) => getComputedStyle(e).position)).toBe("static");
    expect(await indice.locator("ol").evaluate((e) => getComputedStyle(e).display)).toBe("flex");
    // No horizontal page overflow: the row scrolls inside itself.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.locator("#cocina .gf-celda").first().tap();
    await expect(contador(page)).toHaveText("1 / 9");
    const swipe = (de: number, a: number) =>
      page.locator("dialog.gf-lb[open]").evaluate(
        (el, [x0, x1]) => {
          const t = (x: number) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 400 });
          el.dispatchEvent(new TouchEvent("touchstart", { changedTouches: [t(x0!)], bubbles: true }));
          el.dispatchEvent(new TouchEvent("touchend", { changedTouches: [t(x1!)], bubbles: true }));
        },
        [de, a],
      );
    await swipe(320, 60);
    await expect(contador(page)).toHaveText("2 / 9");
    await swipe(60, 320);
    await expect(contador(page)).toHaveText("1 / 9");
    // A short drag is not a swipe.
    await swipe(200, 180);
    await expect(contador(page)).toHaveText("1 / 9");
  });
});

// Change navegacion-home (design D-2, D-3): the header's La casa goes to the home's #casa, from any
// page; the section's "Ver toda la casa" opens the tour.
test("the home links to the tour: Ver toda la casa, reached from the header La casa on another page", async ({ page }) => {
  await page.goto("/es/");
  await page.locator("[data-ver-casa]").click();
  await expect(page).toHaveURL(/\/es\/la-casa$/);
  await page.goto("/es/reservar");
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "La casa" }).click();
  await expect(page).toHaveURL(/\/es#casa$/);
  await page.locator("[data-ver-casa]").click();
  await expect(page).toHaveURL(/\/es\/la-casa$/);
});
