// @prod-safe — read-only: GET navigations and screenshots of /es/.
// Change header-fijo-contraste-nombres, task 3.1 / 5.2 (capability header-contraste-hero "Measured on
// the real render", PEND-11, design D-9 / D-17, owner choice D-33 / D-34 amended in run cb6trans,
// "alternative 2": option B, the .68 hero veil, at every width and in both states; no band). The method
// of measure-contrast.mjs as a test: the poster is decoded, the box of every visible hero header text
// item is read (the text range for links and language codes, the whole 44 px button and the icon for
// the menu), the item texts / icon are made transparent (layout unchanged), the viewport is
// screenshotted, the pixels inside each box are decoded through a canvas, and the WCAG ratio is computed
// per pixel against the item's EFFECTIVE colour (its opacity composited over that pixel). The gate is
// the worst pixel. Real Worker (P-07).
import { expect, test, type Page } from "@playwright/test";

test.use({ deviceScaleFactor: 1, reducedMotion: "reduce" });

type Item = { label: string; color: string; opacity: number; box: { x: number; y: number; w: number; h: number } };

/**
 * `y` > 0 (change navegacion-home, design D-5, D-13): the page is scrolled there first, with the bar
 * fixed and still transparent over the photo (`sobre-foto`). The real render is measured: the hero's
 * own logo, heading, tagline and button fade out before they reach the bar, so behind the header text
 * there is only the photo and its .68 veil.
 */
async function medir(page: Page, y = 0) {
  expect((await page.goto("/es/", { waitUntil: "networkidle" }))?.status()).toBe(200);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
  await page.evaluate(async () => {
    const i = new Image();
    i.src = "/assets/img/terraza-atardecer.jpg";
    await i.decode();
  });
  await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "arriba");
  if (y > 0) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
    await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "sobre-foto");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  const items: Item[] = await page.evaluate(() => {
    const out: Item[] = [];
    const vis = (el: Element | null): el is HTMLElement => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
    const caja = (r: DOMRect) => ({ x: r.x, y: r.y, w: r.width, h: r.height });
    const texto = (el: Element) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return caja(r.getBoundingClientRect());
    };
    const item = (label: string, el: HTMLElement, box: Item["box"]) =>
      out.push({ label, color: getComputedStyle(el).color, opacity: Number(getComputedStyle(el).opacity), box });
    document.querySelectorAll<HTMLElement>(".hero .hdr .links a").forEach((a) => vis(a) && item(a.textContent!, a, texto(a)));
    const menu = document.querySelector<HTMLElement>(".hero .hdr [data-menu-open]");
    if (vis(menu)) {
      item("menu button (44 px box)", menu, caja(menu.getBoundingClientRect()));
      item("menu icon (3 lines)", menu, caja(menu.querySelector("svg")!.getBoundingClientRect()));
    }
    document.querySelectorAll<HTMLElement>(".hero .hdr .lang button").forEach((b) => vis(b) && item(`lang ${b.textContent}`, b, texto(b)));
    return out;
  });
  await page.addStyleTag({
    content:
      ".hero .hdr .links a,.hero .hdr [data-menu-open],.hero .hdr .lang button{color:transparent!important;border-color:transparent!important;text-decoration-color:transparent!important}",
  });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const vp = page.viewportSize()!;
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: vp.width, height: 160 } });
  const ratios = await page.evaluate(
    async ({ b64, items }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext("2d")!;
      g.drawImage(img, 0, 0);
      const lin = (v: number) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const L = (r: number, gg: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
      return items.map((it) => {
        const x = Math.max(0, Math.floor(it.box.x));
        const y = Math.max(0, Math.floor(it.box.y));
        const w = Math.max(1, Math.ceil(it.box.x + it.box.w) - x);
        const h = Math.max(1, Math.ceil(it.box.y + it.box.h) - y);
        const d = g.getImageData(x, y, w, h).data;
        const m = (it.color.match(/\d+(\.\d+)?/g) ?? []).map(Number);
        let peor = Infinity;
        for (let i = 0; i < d.length; i += 4) {
          const e = [0, 1, 2].map((j) => it.opacity * m[j]! + (1 - it.opacity) * d[i + j]!) as [number, number, number];
          const a = L(...e);
          const b = L(d[i]!, d[i + 1]!, d[i + 2]!);
          peor = Math.min(peor, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
        }
        return { label: it.label, peor: Math.round(peor * 100) / 100 };
      });
    },
    { b64: png.toString("base64"), items },
  );
  return ratios;
}

const VELO = "rgba(42, 30, 28, 0.68)";
const veloYBanda = (page: Page) =>
  page.evaluate(() => {
    const veil = getComputedStyle(document.querySelector(".hero .veil")!);
    const dock = getComputedStyle(document.querySelector(".hdr-dock")!, "::before");
    const hero = getComputedStyle(document.querySelector(".hero")!, "::before");
    return { velo: veil.backgroundColor, imagen: veil.backgroundImage, banda: dock.content, heroAntes: hero.content };
  });

const ENLACES = ["La casa", "Experiencias", "Cómo llegar"];
const IDIOMAS = ["lang es", "lang en", "lang fr", "lang de"];
const MENU = ["menu button (44 px box)", "menu icon (3 lines)"];

for (const [vp, esperados] of [
  [{ width: 1440, height: 900 }, [...ENLACES, ...IDIOMAS]],
  [{ width: 1280, height: 800 }, [...ENLACES, ...IDIOMAS]],
  [{ width: 834, height: 1112 }, [...MENU, ...IDIOMAS]],
  [{ width: 390, height: 844 }, MENU],
] as const) {
  test(`hero header at the top, ${vp.width}x${vp.height}, option B (veil .68, no band): every text item >= 4.5 on its worst pixel`, async ({ page }) => {
    await page.setViewportSize(vp);
    const ratios = await medir(page);
    test.info().annotations.push({ type: "ratios", description: JSON.stringify(ratios) });
    // The treatment measured is the approved one: the flat .68 veil, no band behind the header.
    expect(await veloYBanda(page)).toEqual({ velo: VELO, imagen: "none", banda: "none", heroAntes: "none" });
    // Exactly the items visible at this width are measured (no item silently missing).
    expect(ratios.map((r) => r.label).sort()).toEqual([...esperados].sort());
    for (const r of ratios) expect(r.peor, r.label).toBeGreaterThanOrEqual(4.5);
  });
}

// Change navegacion-home (design D-5, "alternative 3"): while the bar is fixed and transparent over the
// photo, every header item keeps >= 4.5 on its worst pixel, at a third and at two thirds of the way
// through the hero (the bar is over the photo in both).
for (const [vp, esperados] of [
  [{ width: 1440, height: 900 }, [...ENLACES, ...IDIOMAS]],
  [{ width: 390, height: 844 }, MENU],
] as const) {
  for (const parte of [1 / 3, 2 / 3]) {
    test(`hero header fixed over the photo (sobre-foto) at ${Math.round(parte * 100)} % of the hero, ${vp.width}x${vp.height}: every text item >= 4.5`, async ({ page }) => {
      await page.setViewportSize(vp);
      // The hero's height at this width (clamp(640px, 62cqw, 900px)) minus the bar, as a scroll target.
      expect((await page.goto("/es/"))?.status()).toBe(200);
      const [fin, cubre] = await page.evaluate(() => [document.querySelector(".hero")!.getBoundingClientRect().bottom, document.querySelector("header.hdr")!.getBoundingClientRect().height + 1]);
      const ratios = await medir(page, Math.round((fin - cubre) * parte));
      test.info().annotations.push({ type: "ratios", description: JSON.stringify(ratios) });
      expect(ratios.map((r) => r.label).sort()).toEqual([...esperados].sort());
      for (const r of ratios) expect(r.peor, r.label).toBeGreaterThanOrEqual(4.5);
    });
  }
}

for (const vp of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`${vp.width}x${vp.height}: the veil is .68 at the top and stays .68 after scrolling; no band in either state`, async ({ page }) => {
    await page.setViewportSize(vp);
    // Motion allowed, so a veil transition (if one were declared) would show in the computed style.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect((await page.goto("/es/"))?.status()).toBe(200);
    await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
    await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "arriba");
    expect(await veloYBanda(page)).toEqual({ velo: VELO, imagen: "none", banda: "none", heroAntes: "none" });
    // Change navegacion-home (design D-5): the bar turns solid once the hero has passed it.
    const fin = await page.evaluate(() => Math.ceil(document.querySelector(".hero")!.getBoundingClientRect().bottom + window.scrollY));
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), fin);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(fin);
    await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "solido");
    // The bar has finished its 0.7 s fade (its background is the solid ivory) before reading.
    await expect.poll(() => page.locator(".hdr-bar").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(246, 241, 235)");
    expect(await veloYBanda(page)).toEqual({ velo: VELO, imagen: "none", banda: "none", heroAntes: "none" });
    // The veil never transitions: there is no change to animate.
    expect(await page.locator(".hero .veil").evaluate((e) => getComputedStyle(e).transitionDuration)).toBe("0s");
  });
}
