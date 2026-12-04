// @prod-safe — read-only: GET navigations and screenshots of /es/.
// Change header-fijo-contraste-nombres, task 3.1 (capability header-contraste-hero "Measured on the
// real render", PEND-11, design D-9 / D-17, owner choice D-33 / D-34: option A where the nav links
// show, option B where the menu icon shows). The method of measure-contrast.mjs as a test: the poster
// is decoded, the box of every visible hero header text item is read (the text range for links and
// language codes, the whole 44 px button and the icon for the menu), the item texts / icon are made
// transparent (layout unchanged), the viewport is screenshotted, the pixels inside each box are
// decoded through a canvas, and the WCAG ratio is computed per pixel against the item's EFFECTIVE
// colour (its opacity composited over that pixel). The gate is the worst pixel. Real Worker (P-07).
import { expect, test, type Page } from "@playwright/test";

test.use({ deviceScaleFactor: 1, reducedMotion: "reduce" });

type Item = { label: string; color: string; opacity: number; box: { x: number; y: number; w: number; h: number } };

async function medir(page: Page) {
  expect((await page.goto("/es/", { waitUntil: "networkidle" }))?.status()).toBe(200);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
  await page.evaluate(async () => {
    const i = new Image();
    i.src = "/assets/img/terraza-atardecer.jpg";
    await i.decode();
  });
  await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "arriba");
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

for (const [vp, opcion, esperados] of [
  [{ width: 1440, height: 900 }, "A (band)", ["La casa", "Experiencias", "Cómo llegar", "lang es", "lang en", "lang fr", "lang de"]],
  [{ width: 834, height: 1194 }, "B (veil)", ["menu button (44 px box)", "menu icon (3 lines)", "lang es", "lang en", "lang fr", "lang de"]],
  [{ width: 390, height: 844 }, "B (veil)", ["menu button (44 px box)", "menu icon (3 lines)"]],
] as const) {
  test(`hero header at the top, ${vp.width}x${vp.height}, option ${opcion}: every text item >= 4.5 on its worst pixel`, async ({ page }) => {
    await page.setViewportSize(vp);
    const ratios = await medir(page);
    test.info().annotations.push({ type: "ratios", description: JSON.stringify(ratios) });
    // Exactly the items visible at this width are measured (no item silently missing).
    expect(ratios.map((r) => r.label).sort()).toEqual([...esperados].sort());
    for (const r of ratios) expect(r.peor, r.label).toBeGreaterThanOrEqual(4.5);
  });
}
