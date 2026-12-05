// @prod-safe — read-only: GET navigations, scrolling, clicks on links and the menu, print emulation.
// Change header-fijo-contraste-nombres, task 1.5 (capability header-fijo, PEND-10 .. PEND-10.g,
// design D-1 .. D-8). The public header sits in a .hdr-dock > .hdr-bar pair: at the top of the page
// both wrappers are display: contents (the header renders exactly as before); once the header's top
// edge would leave the viewport the dock keeps its slot and the bar is fixed, ivory, charcoal, 1 px
// line. Real Worker on :8787 (P-07); the scroll position is set exactly where a scenario names a
// y value, every control (nav link, menu, Escape, Cerrar) is driven like a user.
// Change navegacion-home (design D-5, the owner's "alternative 3"): on the home the fixed bar stays
// transparent over the hero photo (data-estado="sobre-foto") and turns ivory only once the hero has
// scrolled past it; `pasadaLaFoto` is that scroll position. Every other page is unchanged.
import { expect, test, type Page } from "@playwright/test";

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const IVORY = "rgb(246, 241, 235)";
const INK = "rgb(42, 40, 41)";

/** Opens a page and waits until HeaderDock has mounted (it writes --hdr-h on <html>). */
async function abrir(page: Page, ruta: string) {
  expect((await page.goto(ruta))?.status(), ruta).toBe(200);
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
}

/** Scrolls the document to exactly `y` (no smooth scrolling) and lets one animation frame run. */
async function irA(page: Page, y: number) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Waits until a smooth scroll has settled (scrollY unchanged over two consecutive reads). */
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

const estado = (page: Page) => page.locator(".hdr-dock").getAttribute("data-estado");

/** Scroll position at which the home hero's bottom edge reaches the viewport top (the bar is solid). */
const pasadaLaFoto = (page: Page) => page.evaluate(() => Math.ceil(document.querySelector(".hero")!.getBoundingClientRect().bottom + window.scrollY));

/** Where a scenario scrolls to see the solid bar: past the hero on the home, y 600 elsewhere. */
const ySolida = async (page: Page, ruta: string) => (ruta === "/es/" ? pasadaLaFoto(page) : 600);

async function barraSolida(page: Page) {
  await expect.poll(() => estado(page)).toBe("solido");
  return page.locator(".hdr-bar").evaluate((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      position: cs.position,
      top: r.top,
      left: r.left,
      right: r.right,
      bottom: r.bottom,
      zIndex: cs.zIndex,
      fondo: cs.backgroundColor,
      borde: `${cs.borderBottomWidth} ${cs.borderBottomStyle}`,
      sombra: cs.boxShadow,
      backdrop: cs.backdropFilter,
      imagen: cs.backgroundImage,
      filtro: cs.filter,
    };
  });
}

function esperarSolida(b: Awaited<ReturnType<typeof barraSolida>>) {
  expect(b.position).toBe("fixed");
  expect(b.top).toBe(0);
  expect(b.zIndex).toBe("40");
  expect(b.fondo).toBe(IVORY);
  expect(b.borde).toBe("1px solid");
  expect(b.sombra).toBe("none");
  expect(b.backdrop).toBe("none");
  expect(b.imagen).toBe("none");
  expect(b.filtro).toBe("none");
}

async function wrappersSinCaja(page: Page) {
  await expect.poll(() => estado(page)).toBe("arriba");
  expect(await page.locator(".hdr-dock").evaluate((el) => getComputedStyle(el).display)).toBe("contents");
  expect(await page.locator(".hdr-bar").evaluate((el) => getComputedStyle(el).display)).toBe("contents");
}

test.describe("top of the page: wrappers without a box (PEND-10.a)", () => {
  for (const vp of [DESKTOP, PHONE]) {
    for (const ruta of ["/es/", "/es/reservar"]) {
      test(`${ruta} at ${vp.width}: arriba, display contents, .hdr box as without wrappers`, async ({ page }) => {
        await page.setViewportSize(vp);
        await abrir(page, ruta);
        await wrappersSinCaja(page);
        const conWrappers = await page.locator("header.hdr").evaluate((el) => el.getBoundingClientRect().toJSON());
        // The same header with both wrappers taken out of the DOM (header put back in their place).
        // header.css scopes its rules as `.hdr-dock …` descendants (dark isotipo stacking, menu icon), so
        // the dock's class and state move to <html>, the one ancestor that cannot become
        // display: contents (the root computes to block): every scoped rule still applies, only the
        // two wrapper boxes are gone.
        const sinWrappers = await page.evaluate(() => {
          const dock = document.querySelector<HTMLElement>(".hdr-dock")!;
          const hdr = dock.querySelector<HTMLElement>("header.hdr")!;
          const raiz = document.documentElement;
          raiz.classList.add("hdr-dock");
          raiz.dataset["variante"] = dock.dataset["variante"];
          raiz.dataset["estado"] = "arriba";
          dock.replaceWith(hdr);
          return hdr.getBoundingClientRect().toJSON();
        });
        for (const k of ["x", "y", "width", "height"] as const) {
          expect(Math.abs(conWrappers[k] - sinWrappers[k]), k).toBeLessThanOrEqual(0.5);
        }
      });
    }
  }
});

test.describe("solid fixed bar after scrolling (PEND-10.b)", () => {
  test.use({ reducedMotion: "reduce" });
  for (const vp of [DESKTOP, PHONE]) {
    for (const ruta of ["/es/", "/es/experiencias/agua"]) {
      test(`${ruta} at ${vp.width}: solido once scrolled (past the hero on the home), arriba again at y 0`, async ({ page }) => {
        await page.setViewportSize(vp);
        await abrir(page, ruta);
        await irA(page, await ySolida(page, ruta));
        esperarSolida(await barraSolida(page));
        const visibles = vp.width > 980 ? page.locator("header.hdr nav.links a") : page.locator("header.hdr [data-menu-open]");
        expect(await visibles.count()).toBeGreaterThan(0);
        for (const el of await visibles.all()) {
          await expect(el).toBeVisible();
          expect(await el.evaluate((e) => getComputedStyle(e).color)).toBe(INK);
        }
        // Inactive language codes (desktop only; hidden at 390) are ink at 70 % on the bar: 5.20:1.
        for (const b of await page.locator("header.hdr .lang button:not(.on)").all()) {
          if (!(await b.isVisible())) continue;
          expect(await b.evaluate((e) => getComputedStyle(e).opacity)).toBe("0.7");
        }
        await irA(page, 0);
        await wrappersSinCaja(page);
      });
    }
  }

  test("a mouse-wheel scroll down keeps the bar transparent over the photo, then turns it solid", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "/es/");
    await page.mouse.move(720, 450);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await expect.poll(() => estado(page)).toBe("sobre-foto");
    await page.mouse.wheel(0, 1200);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
    esperarSolida(await barraSolida(page));
  });
});

test.describe("geometry at the switch (PEND-10)", () => {
  test.use({ reducedMotion: "reduce", viewport: DESKTOP });

  test("no jump between y 0 and y 1 on /es/", async ({ page }) => {
    await abrir(page, "/es/");
    const medir = () =>
      page.evaluate(() => {
        const h = document.querySelector("header.hdr")!.getBoundingClientRect();
        const mid = document.querySelector(".hero .mid")!.getBoundingClientRect();
        return { left: h.left, width: h.width, top: h.top, mid: mid.top + window.scrollY };
      });
    const a0 = await medir();
    await irA(page, 1);
    await expect.poll(() => estado(page)).toBe("sobre-foto");
    const a1 = await medir();
    expect(Math.abs(a1.left - a0.left)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(a1.width - a0.width)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(a1.top - a0.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(a1.mid - a0.mid)).toBeLessThanOrEqual(0.5);
  });

  test("reservar at 1440: the bar spans the form column, from its left edge to the viewport's right edge", async ({ page }) => {
    await abrir(page, "/es/reservar");
    await irA(page, 600);
    const b = await barraSolida(page);
    esperarSolida(b);
    const columna = await page.locator("main").evaluate((el) => el.getBoundingClientRect().left);
    const ancho = await page.evaluate(() => document.documentElement.clientWidth);
    expect(columna).toBeGreaterThan(0);
    expect(Math.abs(b.left - columna)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(b.right - ancho)).toBeLessThanOrEqual(0.5);
  });
});

test.describe("reservar on the phone keeps the photo first (PEND-10)", () => {
  test.use({ reducedMotion: "reduce", viewport: PHONE });

  test("arriba while the header is below the photo, solido once its slot passes the top, form unmoved", async ({ page }) => {
    await abrir(page, "/es/reservar");
    const slot = await page.locator("header.hdr").evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(slot).toBeGreaterThan(200);
    const formulario = () => page.locator("main form").first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    const antes = await formulario();
    await irA(page, 200);
    expect(await estado(page)).toBe("arriba");
    await irA(page, Math.ceil(slot) + 40);
    esperarSolida(await barraSolida(page));
    expect(Math.abs((await formulario()) - antes)).toBeLessThanOrEqual(0.5);
  });
});

test.describe("every public page has the fixed bar (PEND-10)", () => {
  test.use({ reducedMotion: "reduce", viewport: DESKTOP });
  for (const ruta of ["/es/experiencias/tierra", "/es/gracias?id=unknown-id-for-parity00", "/es/aviso-de-privacidad", "/es/p/paritypropuestafixture01"]) {
    test(`${ruta}: fixed at top 0, solid ivory at y 400 (or the page's last scroll position if shorter)`, async ({ page }) => {
      await abrir(page, ruta);
      // gracias is 1200 px tall (min-height of its only section, no footer): at 900 px its scroll
      // ends at 300, which is already past the header's slot.
      const maximo = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      expect(maximo).toBeGreaterThanOrEqual(ruta.startsWith("/es/gracias") ? 300 : 400);
      await irA(page, Math.min(400, maximo));
      esperarSolida(await barraSolida(page));
    });
  }
});

test.describe("hero assets switch with the state (PEND-10.c)", () => {
  test.use({ reducedMotion: "reduce", viewport: DESKTOP });

  test("white isotipo and sand Reservar at the top; dark isotipo and ink Reservar when solid", async ({ page }) => {
    await abrir(page, "/es/");
    const header = page.locator("header.hdr");
    const blanco = header.locator('img[data-iso="blanco"]');
    const oscuro = header.locator('img[data-iso="oscuro"]');
    const reservar = header.getByRole("link", { name: "Reservar" });
    const opacidad = (l: typeof blanco) => l.evaluate((e) => getComputedStyle(e).opacity);
    await expect(blanco).toHaveAttribute("src", "/assets/img/isotipo-blanco.png");
    await expect(oscuro).toHaveAttribute("src", "/assets/img/isotipo.png");
    await expect(oscuro).toHaveAttribute("alt", "");
    await expect(oscuro).toHaveAttribute("aria-hidden", "true");
    expect(await opacidad(blanco)).toBe("1");
    expect(await opacidad(oscuro)).toBe("0");
    expect(await reservar.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(231, 210, 195)");
    // Same box: the dark twin sits exactly on the white one.
    const [cb, co] = [await blanco.boundingBox(), await oscuro.boundingBox()];
    expect(co).toEqual(cb);

    await irA(page, await pasadaLaFoto(page));
    await expect.poll(() => estado(page)).toBe("solido");
    await expect.poll(() => opacidad(oscuro)).toBe("1");
    expect(await opacidad(blanco)).toBe("0");
    await expect.poll(() => oscuro.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(600);
    expect(await reservar.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(42, 40, 41)");
    expect(await reservar.evaluate((e) => getComputedStyle(e).color)).toBe(IVORY);
    await expect(header.getByRole("link", { name: "Casa Blackaller — inicio" })).toHaveCount(1);
  });
});

test.describe("motion (PEND-10.f)", () => {
  test.use({ viewport: DESKTOP });

  test("the switch transitions in 0.7 s ease-in-out without reduced motion (owner amendment navegacion-home)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await abrir(page, "/es/");
    await irA(page, await pasadaLaFoto(page));
    await expect.poll(() => estado(page)).toBe("solido");
    // Background, 1 px line and text colour of the bar, the header text colour, and the isotipo
    // cross-fade: every one 0.7 s ease-in-out. Nothing that moves the box transitions.
    const barra = await page.locator(".hdr-bar").evaluate((e) => [getComputedStyle(e).transitionProperty, getComputedStyle(e).transitionDuration, getComputedStyle(e).transitionTimingFunction]);
    expect(barra).toEqual(["background-color, border-bottom-color, color", "0.7s, 0.7s, 0.7s", "ease-in-out, ease-in-out, ease-in-out"]);
    const hdr = await page.locator("header.hdr").evaluate((e) => [getComputedStyle(e).transitionProperty, getComputedStyle(e).transitionDuration]);
    expect(hdr).toEqual(["color", "0.7s"]);
    for (const iso of ['img[data-iso="blanco"]', 'img[data-iso="oscuro"]']) {
      const t = await page.locator(iso).evaluate((e) => [getComputedStyle(e).transitionProperty, getComputedStyle(e).transitionDuration]);
      expect(t, iso).toEqual(["opacity", "0.7s"]);
    }
  });

  test("nothing transitions under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await abrir(page, "/es/");
    await irA(page, await pasadaLaFoto(page));
    await expect.poll(() => estado(page)).toBe("solido");
    for (const sel of [".hdr-bar", "header.hdr", 'img[data-iso="blanco"]', 'img[data-iso="oscuro"]']) {
      const d = await page.locator(sel).evaluate((e) => getComputedStyle(e).transitionDuration);
      for (const v of d.split(", ")) expect(v, sel).toBe("0s");
    }
  });
});

test.describe("anchors land below the bar (PEND-10.e)", () => {
  test.use({ reducedMotion: "reduce" });

  /** Top of the section's tab and the bar's bottom edge, after scrolling has settled. */
  const bajoLaBarra = async (page: Page, seccion: string) => {
    await asentar(page);
    await expect.poll(() => estado(page)).toBe("solido");
    return page.evaluate((id) => {
      const barra = document.querySelector(".hdr-bar")!.getBoundingClientRect();
      const tab = document.querySelector(`${id} > .tab`)!.getBoundingClientRect();
      const h2 = document.querySelector(`${id} h2`)?.getBoundingClientRect();
      return { barra: barra.bottom, tab: tab.top, h2: h2 ? { top: h2.top, bottom: h2.bottom } : null, alto: window.innerHeight };
    }, seccion);
  };

  // Change medios-la-casa (D-10): "La casa" now opens /la-casa; the desktop anchor path is exercised
  // on the nav's other section link, Cómo llegar.
  test("desktop nav Cómo llegar: the #llegar tab and heading are fully below the bar", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "/es/");
    const link = page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Cómo llegar" });
    await expect(link).toHaveAttribute("href", /#llegar$/);
    await link.click();
    await expect(page).toHaveURL(/\/es\/?#llegar$/);
    const r = await bajoLaBarra(page, "#llegar");
    expect(r.tab).toBeGreaterThanOrEqual(r.barra - 0.5);
    expect(r.h2!.top).toBeGreaterThanOrEqual(r.barra);
    expect(r.h2!.bottom).toBeLessThanOrEqual(r.alto);
  });

  // The menu's Habitaciones link left with the owner's item-12 choice (alternative 2, D-37); the
  // phone menu path is exercised on the next section link, Galería, whose tab sits above it.
  test("phone menu Galería: the #galeria tab is below the bar", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await abrir(page, "/es/");
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await page.locator("[data-menu]").getByRole("link", { name: "Galería", exact: true }).click();
    await expect(page).toHaveURL(/\/es\/?#galeria$/);
    await expect(page.locator("[data-menu]")).toBeHidden();
    const r = await bajoLaBarra(page, "#galeria");
    expect(r.tab).toBeGreaterThanOrEqual(r.barra - 0.5);
  });

  test("from agua, Cómo llegar opens /es#llegar with its tab below the bar", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "/es/experiencias/agua");
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Cómo llegar" }).click();
    await expect(page).toHaveURL(/\/es\/?#llegar$/);
    await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
    const r = await bajoLaBarra(page, "#llegar");
    expect(r.tab).toBeGreaterThanOrEqual(r.barra - 0.5);
  });
});

test.describe("mobile menu from the fixed bar (PEND-10.d)", () => {
  test.use({ viewport: PHONE });

  test("keyboard opens it at y 1500; Escape closes it, unlocks scroll and returns focus without scrolling", async ({ page }) => {
    await abrir(page, "/es/");
    await irA(page, 1500);
    await expect.poll(() => estado(page)).toBe("solido");
    const trigger = page.getByRole("button", { name: "Menú" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.locator("[data-menu]");
    await expect(menu).toBeVisible();
    expect(await menu.boundingBox()).toEqual({ x: 0, y: 0, width: PHONE.width, height: PHONE.height });
    await expect(menu.getByRole("button", { name: "Cerrar" })).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    expect(await page.evaluate(() => window.scrollY)).toBe(1500);

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
    expect(await page.evaluate(() => window.scrollY)).toBe(1500);
  });

  test("Cerrar still closes it and returns focus to Menú", async ({ page }) => {
    await abrir(page, "/es/");
    await irA(page, 1500);
    const trigger = page.getByRole("button", { name: "Menú" });
    await trigger.click();
    const menu = page.locator("[data-menu]");
    await expect(menu).toBeVisible();
    await menu.getByRole("button", { name: "Cerrar" }).click();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(1500);
  });

  test("Escape does nothing while the menu is closed", async ({ page }) => {
    await abrir(page, "/es/");
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-menu]")).toBeHidden();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  });
});

test.describe("print (PEND-10.g)", () => {
  test.use({ reducedMotion: "reduce", viewport: DESKTOP });

  test("a scrolled proposal prints with no dock and the content where it starts from y 0", async ({ page }) => {
    const ruta = "/es/p/paritypropuestafixture01";
    const inicioDelDocumento = () => page.locator("[data-propuesta-doc]").evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    await abrir(page, ruta);
    await page.emulateMedia({ media: "print" });
    const desdeArriba = await inicioDelDocumento();
    await page.emulateMedia({ media: "screen" });
    await irA(page, 400);
    await expect.poll(() => estado(page)).toBe("solido");
    await page.emulateMedia({ media: "print" });
    expect(await page.locator(".hdr-dock").evaluate((el) => getComputedStyle(el).display)).toBe("none");
    expect(await inicioDelDocumento()).toBe(desdeArriba);
  });
});

test.describe("item 11: the .68 hero veil in both states, no band (header-contraste-hero, owner amendment cb6trans)", () => {
  test.use({ reducedMotion: "reduce" });
  const banda = (page: Page) => page.locator(".hdr-dock").evaluate((el) => getComputedStyle(el, "::before").content);
  const velo = (page: Page) => page.locator(".hero .veil").evaluate((el) => getComputedStyle(el).backgroundColor);

  for (const vp of [DESKTOP, { width: 1280, height: 800 }, { width: 834, height: 1194 }, PHONE]) {
    test(`${vp.width}: veil .68 and no band at the top; still .68 and no band when solid`, async ({ page }) => {
      await page.setViewportSize(vp);
      await abrir(page, "/es/");
      expect(await velo(page)).toBe("rgba(42, 30, 28, 0.68)");
      expect(await banda(page)).toBe("none");
      let visibles = 0;
      for (const b of await page.locator("header.hdr .lang button:not(.on)").all()) {
        if (!(await b.isVisible())) continue;
        visibles++;
        expect(await b.evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
      }
      // The language group shows from 834 up (the three inactive codes); it is hidden on the phone.
      expect(visibles).toBe(vp.width >= 834 ? 3 : 0);
      await irA(page, await pasadaLaFoto(page));
      esperarSolida(await barraSolida(page));
      expect(await velo(page)).toBe("rgba(42, 30, 28, 0.68)");
      expect(await banda(page)).toBe("none");
      visibles = 0;
      for (const b of await page.locator("header.hdr .lang button:not(.on)").all()) {
        if (!(await b.isVisible())) continue;
        visibles++;
        expect(await b.evaluate((e) => getComputedStyle(e).opacity)).toBe("0.7");
      }
      // The language group shows from 834 up (the three inactive codes); it is hidden on the phone.
      expect(visibles).toBe(vp.width >= 834 ? 3 : 0);
    });
  }

  test("a light page shows neither band nor veil change", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "/es/reservar");
    expect(await banda(page)).toBe("none");
    await expect(page.locator(".hero .veil")).toHaveCount(0);
    expect(await page.locator("header.hdr").evaluate((e) => getComputedStyle(e).color)).toBe(INK);
  });
});

test.describe("hamburger menu icon (design D-16, owner D-35 / D-36)", () => {
  test.use({ reducedMotion: "reduce", viewport: PHONE });

  test("three 1.5 px lines, 22 px wide, 44 x 44 px target, no pill; ivory over the hero, ink on the bar", async ({ page }) => {
    await abrir(page, "/es/");
    const boton = page.locator("header.hdr [data-menu-open]");
    await expect(boton).toHaveAccessibleName("Abrir menú");
    await expect(boton).toHaveText("");
    const caja = (await boton.boundingBox())!;
    expect([caja.width, caja.height]).toEqual([44, 44]);
    const estilo = () =>
      boton.evaluate((b) => {
        const cs = getComputedStyle(b);
        return { color: cs.color, borde: cs.borderTopWidth, fondo: cs.backgroundColor, radio: cs.borderTopLeftRadius };
      });
    expect(await estilo()).toEqual({ color: IVORY, borde: "0px", fondo: "rgba(0, 0, 0, 0)", radio: "0px" });
    const icono = boton.locator("svg");
    await expect(icono).toHaveAttribute("aria-hidden", "true");
    expect(await icono.evaluate((svg) => [svg.getBoundingClientRect().width, svg.querySelector("path")!.getAttribute("d"), getComputedStyle(svg.querySelector("path")!).strokeWidth, getComputedStyle(svg.querySelector("path")!).stroke])).toEqual([
      22,
      "M0 0.75H22M0 7H22M0 13.25H22",
      "1.5px",
      IVORY,
    ]);
    await irA(page, await pasadaLaFoto(page));
    esperarSolida(await barraSolida(page));
    expect((await estilo()).color).toBe(INK);
    expect(await icono.evaluate((svg) => getComputedStyle(svg.querySelector("path")!).stroke)).toBe(INK);
  });

  test("tapping the icon opens the menu; Cerrar (text) returns focus to the icon", async ({ page }) => {
    await abrir(page, "/es/");
    const boton = page.getByRole("button", { name: "Abrir menú" });
    await boton.click();
    const menu = page.getByRole("dialog", { name: "Menú" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("button", { name: "Cerrar" })).toHaveText("Cerrar");
    await menu.getByRole("button", { name: "Cerrar" }).click();
    await expect(menu).toBeHidden();
    await expect(boton).toBeFocused();
  });
});

// Change navegacion-home (design D-5, the owner's "alternative 3", replacing run cb6trans's
// "alternative 2"): the header stays transparent over the hero photo while it scrolls, and turns
// ivory only once the hero has passed the bar, when what is behind it is already the ivory page.
test.describe("alternative 3: transparent over the photo, ivory after the hero (navegacion-home D-5)", () => {
  test.use({ reducedMotion: "reduce" });

  const barra = (page: Page) =>
    page.locator(".hdr-bar").evaluate((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { position: cs.position, top: r.top, alto: r.height, fondo: cs.backgroundColor, borde: cs.borderBottomColor };
    });

  for (const vp of [DESKTOP, PHONE]) {
    test(`${vp.width}: arriba -> sobre-foto (fixed, transparent, ivory text, white isotipo, no layout shift) -> solido -> back`, async ({ page }) => {
      await page.setViewportSize(vp);
      await abrir(page, "/es/");
      const fin = await pasadaLaFoto(page);
      const altoArriba = await page.locator("header.hdr").evaluate((e) => e.getBoundingClientRect().height);
      const mid = () => page.locator(".hero .mid").evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
      const mid0 = await mid();
      // Halfway through the hero: fixed at the top, transparent, every hero colour kept.
      await irA(page, Math.round(fin / 2));
      await expect.poll(() => estado(page)).toBe("sobre-foto");
      const b = await barra(page);
      expect(b.position).toBe("fixed");
      expect(b.top).toBe(0);
      expect(b.fondo).toBe("rgba(0, 0, 0, 0)");
      expect(b.borde).toBe("rgba(0, 0, 0, 0)");
      // The bar is the header plus its 1 px bottom line (transparent here, ivory-ruled when solid).
      expect(Math.abs(b.alto - (altoArriba + 1))).toBeLessThanOrEqual(0.5);
      expect(await page.locator("header.hdr").evaluate((e) => getComputedStyle(e).color)).toBe(IVORY);
      expect(await page.locator('img[data-iso="blanco"]').evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
      expect(await page.locator('img[data-iso="oscuro"]').evaluate((e) => getComputedStyle(e).opacity)).toBe("0");
      expect(await page.locator(".hero .veil").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgba(42, 30, 28, 0.68)");
      // The dock keeps the header's slot: nothing in the hero moves.
      expect(Math.abs((await mid()) - mid0)).toBeLessThanOrEqual(0.5);
      // Just before the hero's bottom edge reaches the bar's bottom edge: still transparent.
      const cubre = await page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue("--hdr-h")));
      await irA(page, fin - Math.ceil(cubre) - 2);
      await expect.poll(() => estado(page)).toBe("sobre-foto");
      // Past it: the ivory bar, same height.
      await irA(page, fin);
      esperarSolida(await barraSolida(page));
      expect(Math.abs((await barra(page)).alto - b.alto)).toBeLessThanOrEqual(0.5);
      // Back up over the photo: transparent again, then the header in its slot at the top.
      await irA(page, Math.round(fin / 2));
      await expect.poll(() => estado(page)).toBe("sobre-foto");
      expect((await barra(page)).fondo).toBe("rgba(0, 0, 0, 0)");
      await irA(page, 0);
      await wrappersSinCaja(page);
    });
  }

  test("a light page is solid as soon as its header would leave the viewport (never sobre-foto)", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await abrir(page, "/es/la-casa");
    const vistos = new Set<string | null>();
    for (const y of [50, 150, 400]) {
      await irA(page, y);
      vistos.add(await estado(page));
    }
    expect(vistos.has("sobre-foto")).toBe(false);
    esperarSolida(await barraSolida(page));
  });
});
