// @prod-safe — read-only: GET navigations, clicks on links and buttons, scrolling, keyboard.
// Change navegacion-home (openspec/changes/navegacion-home): the header and the menu go to the home's
// sections (smooth unless reduced motion, below the fixed bar), from the home and from every other
// page; each home section offers the entry to its own page; "Volver arriba" appears past the hero and
// takes the reader (and the focus) back to the top; the hero has no dead <video>; "la mesa" is gone;
// the animal photos left /la-casa; the experience switch keeps a fixed order and lost its
// "temperatura" annotation. Real Worker on :8787 (P-07), driven like a user.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const LANGS = ["es", "en", "fr", "de"] as const;
const dict = (lang: string) => JSON.parse(readFileSync(path.join(process.cwd(), `src/i18n/${lang}.json`), "utf8"));

async function abrir(page: Page, ruta: string) {
  expect((await page.goto(ruta))?.status(), ruta).toBe(200);
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
}

/** Waits until a (smooth) scroll has settled: scrollY unchanged over two reads 150 ms apart. */
async function asentar(page: Page) {
  let previo = -1;
  await expect
    .poll(async () => {
      const y = await page.evaluate(() => new Promise<number>((r) => setTimeout(() => r(window.scrollY), 150)));
      const quieto = y === previo;
      previo = y;
      return quieto;
    })
    .toBe(true);
}

/** The section's tab top and heading top against the fixed bar's bottom edge. */
const bajoLaBarra = (page: Page, id: string) =>
  page.evaluate((sel) => {
    const barra = document.querySelector(".hdr-bar")!.getBoundingClientRect().bottom;
    const el = document.querySelector(sel)!;
    const tab = el.querySelector(":scope > .tab")?.getBoundingClientRect().top ?? el.getBoundingClientRect().top;
    return { barra, tab, alto: window.innerHeight };
  }, id);

test.describe("header and menu go to the home's sections (design D-2)", () => {
  for (const lang of LANGS) {
    test(`/${lang}: nav and menu hrefs are the home's section anchors (bare on the home, /${lang}#… elsewhere)`, async ({ page }) => {
      const d = dict(lang);
      const NAV = ["casa", "experiencias", "llegar"];
      const MENU = ["casa", "galeria", "agua", "tierra", "llegar", "reservar"];
      const hrefs = (l: ReturnType<Page["locator"]>) => l.getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      for (const [ruta, prefijo] of [
        [`/${lang}/`, ""],
        [`/${lang}`, ""],
        [`/${lang}/la-casa`, `/${lang}`],
      ] as const) {
        await page.setViewportSize(DESKTOP);
        await abrir(page, ruta);
        const nav = page.getByRole("navigation", { name: d.chrome.mainNav });
        await expect(nav.getByRole("link")).toHaveText([d.chrome.nav.casa, d.chrome.nav.experiencias, d.chrome.nav.llegar]);
        expect(await hrefs(nav), ruta).toEqual(NAV.map((id) => `${prefijo}#${id}`));
        await page.setViewportSize(PHONE);
        await page.getByRole("button", { name: d.chrome.menuOpen }).click();
        const menu = page.getByRole("dialog", { name: d.chrome.menuDialog });
        expect(await hrefs(menu), ruta).toEqual(MENU.map((id) => `${prefijo}#${id}`));
      }
      // Every anchor exists on the home.
      await abrir(page, `/${lang}/`);
      for (const id of ["casa", "galeria", "experiencias", "agua", "tierra", "llegar", "reservar"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
    });
  }

  test("on the home, nav Experiencias scrolls smoothly (same document) to #experiencias, its tab below the bar", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await abrir(page, "/es/");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("smooth");
    const documentos: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "document") documentos.push(r.url());
    });
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Experiencias" }).click();
    await expect(page).toHaveURL(/\/es\/?#experiencias$/);
    // Smooth: an intermediate position is observed before the scroll settles.
    const intermedio = await page.evaluate(() => new Promise<number>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(window.scrollY)))));
    await asentar(page);
    const final = await page.evaluate(() => window.scrollY);
    expect(intermedio).toBeLessThan(final);
    expect(documentos).toEqual([]);
    const r = await bajoLaBarra(page, "#experiencias");
    expect(r.tab).toBeGreaterThanOrEqual(r.barra - 0.5);
    await expect(page.locator("#experiencias h2").first()).toBeInViewport();
  });

  test("under reduced motion the jump is instant (scroll-behavior auto)", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await abrir(page, "/es/");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "La casa" }).click();
    await expect(page).toHaveURL(/\/es\/?#casa$/);
    await asentar(page);
    await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "solido");
    const r = await bajoLaBarra(page, "#casa");
    expect(r.tab).toBeGreaterThanOrEqual(r.barra - 0.5);
    expect(r.tab).toBeLessThan(r.barra + 60);
  });

  for (const desde of ["/es/la-casa", "/es/experiencias/tierra", "/es/reservar"]) {
    test(`from ${desde}, nav La casa opens /es#casa with its tab below the bar`, async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await abrir(page, desde);
      await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "La casa" }).click();
      await expect(page).toHaveURL(/\/es#casa$/);
      await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
      await asentar(page);
      const r = await bajoLaBarra(page, "#casa");
      expect(r.tab).toBeGreaterThanOrEqual(r.barra - 0.5);
      expect(r.tab).toBeLessThan(r.alto);
    });
  }

  test("from /es/la-casa on the phone, the menu's Experiencias · Tierra opens /es#tierra", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await abrir(page, "/es/la-casa");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.getByRole("dialog", { name: "Menú" }).getByRole("link", { name: "Experiencias · Tierra" }).click();
    await expect(page).toHaveURL(/\/es#tierra$/);
    await asentar(page);
    await expect(page.locator("#tierra h3")).toBeInViewport();
    const r = await bajoLaBarra(page, "#tierra");
    expect(r.tab).toBeGreaterThanOrEqual(r.barra - 0.5);
  });

  test("the Reservar button keeps opening the /reservar page (design D-3)", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "/es/");
    await page.locator("header.hdr").getByRole("link", { name: "Reservar" }).click();
    await expect(page).toHaveURL(/\/es\/reservar$/);
  });
});

test.describe("each home section offers its own page (design D-3)", () => {
  test.use({ viewport: DESKTOP, reducedMotion: "reduce" });
  for (const [seccion, nombre, destino] of [
    ["#casa", "Ver toda la casa", /\/es\/la-casa$/],
    ["#agua", "Explorar el agua", /\/es\/experiencias\/agua$/],
    ["#tierra", "Explorar la tierra", /\/es\/experiencias\/tierra$/],
    ["#reservar", "Ver la página de reserva", /\/es\/reservar$/],
  ] as const) {
    test(`${seccion}: "${nombre}" opens its page`, async ({ page }) => {
      await abrir(page, "/es/");
      await page.locator(seccion).getByRole("link", { name: nombre }).click();
      await expect(page).toHaveURL(destino);
    });
  }
});

test.describe("Volver arriba (design D-4)", () => {
  const boton = (page: Page, nombre = "Volver arriba") => page.getByRole("button", { name: nombre });

  for (const vp of [DESKTOP, PHONE]) {
    test(`home ${vp.width}: hidden over the hero, shown past it, bottom right; click scrolls to the top and focuses the header`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await abrir(page, "/es/");
      const el = page.locator("[data-volver-arriba]");
      await expect(el).toBeHidden();
      await expect(el).toHaveAttribute("tabindex", "-1");
      const fin = await page.evaluate(() => Math.ceil(document.querySelector(".hero")!.getBoundingClientRect().bottom));
      await page.mouse.move(vp.width / 2, vp.height / 2);
      await page.mouse.wheel(0, fin + 400);
      await asentar(page);
      await expect(boton(page)).toBeVisible();
      // Site style: 44 px square, ivory, 1 px line, no shadow / gradient / radius; 20 px from the edges.
      const s = await boton(page).evaluate((b) => {
        const cs = getComputedStyle(b);
        const r = b.getBoundingClientRect();
        return { w: r.width, h: r.height, der: innerWidth - r.right, abajo: innerHeight - r.bottom, fondo: cs.backgroundColor, borde: cs.borderTopWidth, sombra: cs.boxShadow, imagen: cs.backgroundImage, radio: cs.borderTopLeftRadius, backdrop: cs.backdropFilter, position: cs.position };
      });
      expect(s).toEqual({ w: 44, h: 44, der: 20, abajo: 20, fondo: "rgb(246, 241, 235)", borde: "1px", sombra: "none", imagen: "none", radio: "0px", backdrop: "none", position: "fixed" });
      await boton(page).click();
      await asentar(page);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expect(page.locator("header.hdr")).toBeFocused();
      await expect(el).toBeHidden();
      // The next Tab continues from the header's first link.
      await page.keyboard.press("Tab");
      const enfocado = await page.evaluate(() => document.activeElement?.closest("header.hdr") !== null);
      expect(enfocado).toBe(true);
    });
  }

  test("keyboard: Enter on the button returns to the top instantly under reduced motion", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await abrir(page, "/es/");
    await page.evaluate(() => window.scrollTo({ top: 3000, behavior: "instant" }));
    await expect(boton(page)).toBeVisible();
    await boton(page).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator("header.hdr")).toBeFocused();
  });

  test("/la-casa: shown after one viewport of scrolling; works", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await abrir(page, "/es/la-casa");
    await expect(page.locator("[data-volver-arriba]")).toBeHidden();
    await page.mouse.move(720, 450);
    await page.mouse.wheel(0, 2000);
    await expect(boton(page)).toBeVisible();
    await boton(page).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  for (const lang of LANGS) {
    test(`/${lang}: its accessible name is the dictionary's label`, async ({ page }) => {
      const etiqueta = dict(lang).chrome.volverArriba;
      await page.setViewportSize(DESKTOP);
      await abrir(page, `/${lang}/`);
      await page.evaluate(() => window.scrollTo({ top: 2500, behavior: "instant" }));
      await expect(boton(page, etiqueta)).toBeVisible();
    });
  }
});

test.describe("content changes (design D-1, D-6, D-7, D-8, D-10)", () => {
  test.use({ viewport: DESKTOP, reducedMotion: "reduce" });

  test("the home has no video element and never requests /assets/video/", async ({ page }) => {
    const pedidos: string[] = [];
    page.on("request", (r) => pedidos.push(r.url()));
    await abrir(page, "/es/");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("video")).toHaveCount(0);
    expect(pedidos.filter((u) => u.includes("/assets/video/"))).toEqual([]);
  });

  for (const lang of LANGS) {
    test(`/${lang}: no "la mesa" section; experiencias is followed by cómo llegar; bitácora shows its new title`, async ({ page }) => {
      const d = dict(lang);
      await abrir(page, `/${lang}/`);
      await expect(page.locator("#mesa")).toHaveCount(0);
      const ids = await page.locator("section.sec[id]").evaluateAll((s) => s.map((e) => e.id));
      expect(ids.slice(ids.indexOf("experiencias"), ids.indexOf("experiencias") + 2)).toEqual(["experiencias", "llegar"]);
      await expect(page.locator("#bitacora h2")).toHaveText(d.home.bitacora.title);
      await expect(page.locator("#llegar > .tab .mono")).toHaveText(d.home.llegar.tab);
    });
  }

  test("/la-casa Fotos adicionales: no animal photo left", async ({ page }) => {
    await abrir(page, "/es/la-casa");
    const alts = await page.locator("#adicionales img").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("alt") ?? ""));
    expect(alts.length).toBe(2);
    for (const a of alts) expect(a).not.toMatch(/tiburón|mantarraya|ballena|buzo/i);
  });

  for (const [desde, actual] of [
    ["agua", "Agua"],
    ["tierra", "Tierra"],
  ] as const) {
    test(`/es/experiencias/${desde}: switch Agua then Tierra, ${actual} current; no 'temperatura' annotation`, async ({ page }) => {
      await abrir(page, `/es/experiencias/${desde}`);
      const sw = page.locator(".switch a");
      await expect(sw).toHaveText(["Agua", "Tierra"]);
      await expect(page.locator(".switch [aria-current=page]")).toHaveText(actual);
      await expect(page.locator(".switch [aria-current=page]")).toHaveClass(/btn-ink/);
      await expect(page.getByText("temperatura de esta página")).toHaveCount(0);
      await expect(page.locator(".strip")).toHaveCount(0);
      // Clicking the other world keeps the same order on the next page.
      const otro = actual === "Agua" ? "Tierra" : "Agua";
      await page.locator(".switch").getByRole("link", { name: otro, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`/es/experiencias/${otro.toLowerCase()}$`));
      await expect(page.locator(".switch a")).toHaveText(["Agua", "Tierra"]);
      await expect(page.locator(".switch [aria-current=page]")).toHaveText(otro);
    });
  }
});
