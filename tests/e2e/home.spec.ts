// @prod-safe
// Home islands (task 1.4): reviews carousel (R01-2), floor plan (R01-3), rooms tabs (R01-4),
// time-of-day gallery (R01-5), reduced motion (R01-8), reveal after hydration (OQ-26) and the
// postcard Descargar/Compartir actions; SR-IX-01 click-throughs (hero CTA, header anchors, world
// CTAs, every room carousel's prev and dots) and keyboard tabs (ArrowLeft/Right, Home/End, roving
// tabindex). Client-side state only; no mutations.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const visibleCaption = (page: Page) => page.locator("#huespedes figure.slide:visible figcaption");

test("reviews: next ×3 → reseña 04, dot 10 → reseña 10, next wraps (R01-2)", async ({ page }) => {
  await page.goto("/es/");
  await expect(visibleCaption(page)).toContainText("reseña 01 de 10");
  const next = page.getByRole("button", { name: "Reseña siguiente" });
  for (let k = 0; k < 3; k++) await next.click();
  await expect(visibleCaption(page)).toContainText("reseña 04 de 10");
  const dot4 = page.getByRole("button", { name: "Reseña 4", exact: true });
  await expect(dot4).toHaveClass("on");
  await expect(dot4).toHaveAttribute("aria-current", "true");
  await page.getByRole("button", { name: "Reseña 10", exact: true }).click();
  await expect(visibleCaption(page)).toContainText("reseña 10 de 10");
  await next.click();
  await expect(visibleCaption(page)).toContainText("reseña 01 de 10");
  await page.getByRole("button", { name: "Reseña anterior" }).click();
  await expect(visibleCaption(page)).toContainText("reseña 10 de 10");
});

test("floor plan: spot 06 shows Fosa de buceo (R01-3)", async ({ page }) => {
  await page.goto("/es/");
  const plan = page.locator(".planbox");
  const spot6 = plan.getByRole("button", { name: "Fosa de buceo" });
  await expect(spot6).toHaveText("06");
  await spot6.click();
  await expect(page.getByRole("heading", { name: "Fosa de buceo" })).toBeVisible();
  await expect(spot6).toHaveAttribute("aria-pressed", "true");
  await expect(plan.getByRole("button", { name: "Terraza y alberca" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-spot-panel]:visible")).toHaveCount(1);
  await expect(page.locator('[data-spot-panel="0"]')).toBeHidden();
});

// Change medios-la-casa: the four bedrooms of the owner's listing, each with its own photos (R2).
test("rooms: Recámara 4 tab, then Foto siguiente 1 → 2 (R01-4)", async ({ page }) => {
  await page.goto("/es/");
  const tab = page.getByRole("tab", { name: /^Recámara 4/ });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-selected", "true");
  const panel = page.locator('[data-room-panel="3"]');
  await expect(panel).toBeVisible();
  await expect(page.locator("[data-room-panel]:visible")).toHaveCount(1);
  await expect(panel.locator('[data-slide="0"]')).toBeVisible();
  await panel.getByRole("button", { name: "Foto siguiente" }).click();
  await expect(panel.locator('[data-slide="1"]')).toBeVisible();
  await expect(panel.locator('[data-slide="0"]')).toBeHidden();
  await expect(panel.getByRole("button", { name: "Foto 2" })).toHaveClass("on");
  // A real photo, served by the media route, with its own alt text; no placeholder anywhere.
  const img = panel.locator('[data-slide="1"] img');
  await expect(img).toHaveAttribute("alt", /\S/);
  expect(await img.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth > 0, () => false))).toBe(true);
  await expect(page.locator("#habitaciones .ph")).toHaveCount(0);
});

test("gallery: Noche recolours #galeria, Mañana back to ivory (R01-5)", async ({ page }) => {
  await page.goto("/es/");
  const galeria = page.locator("#galeria");
  await page.getByRole("tab", { name: "Noche" }).click();
  expect(await galeria.evaluate((el) => el.style.getPropertyValue("--c"))).toBe("#3A2F33");
  await expect(galeria).toHaveCSS("color", "rgb(246, 241, 235)");
  const night = page.locator('[data-tod-panel="3"]');
  await expect(night).toBeVisible();
  await expect(night.locator("figure img")).toHaveCount(3);
  for (const img of await night.locator("figure img").all()) await expect(img).toBeVisible();
  await page.getByRole("tab", { name: "Mañana" }).click();
  expect(await galeria.evaluate((el) => el.style.getPropertyValue("--c"))).toBe("#F6F1EB");
  await expect(page.getByRole("tab", { name: "Mañana" })).toHaveAttribute("aria-selected", "true");
});

test.describe("reduced motion (R01-8)", () => {
  test.use({ reducedMotion: "reduce" });

  test("no animations, no transitions, no hidden reveal", async ({ page }) => {
    await page.goto("/es/");
    await page.getByRole("tab", { name: "Noche" }).click();
    await page.getByRole("button", { name: "Reseña 3", exact: true }).click();
    await expect(visibleCaption(page)).toContainText("reseña 03 de 10");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    const moving = await page.evaluate(() =>
      Array.from(document.querySelectorAll("*"))
        // Unrendered elements such as <source> have no computed style (empty string): no transition.
        .filter((el) => getComputedStyle(el).transitionDuration.split(",").some((d) => d.trim() !== "0s" && d.trim() !== ""))
        .map((el) => el.tagName + "." + el.className),
    );
    expect(moving).toEqual([]);
    expect(await page.evaluate(() => document.querySelectorAll(".reveal").length)).toBe(0);
  });
});

test("reveal is added after hydration and fades postcards in on scroll (OQ-26)", async ({ page }) => {
  await page.goto("/es/");
  await expect(page.locator(".post.reveal")).toHaveCount(4);
  await expect(page.locator(".world.reveal")).toHaveCount(2);
  await page.locator("#postales").scrollIntoViewIfNeeded();
  await page.locator("#postales .posts").scrollIntoViewIfNeeded();
  await expect(page.locator(".post.reveal.in")).toHaveCount(4);
  // Scroll is never captured: the user's scroll position is where they put it.
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(0);
});

test("postcard Descargar keeps the static file name", async ({ page }) => {
  await page.goto("/es/");
  const first = page.locator(".post").first();
  const [download] = await Promise.all([page.waitForEvent("download"), first.getByRole("link", { name: "Descargar" }).click()]);
  expect(download.suggestedFilename()).toBe("postal-terraza.jpg");
  expect(new URL(download.url()).pathname).toBe("/assets/img/terraza-atardecer.jpg");
});

test("postcard Compartir opens the share sheet with title and absolute image URL", async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared: ShareData[] };
    w.__shared = [];
    Object.defineProperty(navigator, "share", {
      value: (data: ShareData) => {
        w.__shared.push(data);
        return Promise.resolve();
      },
    });
  });
  await page.goto("/es/");
  await page.locator(".post").first().getByRole("button", { name: "Compartir" }).click();
  expect(await page.evaluate(() => (window as unknown as { __shared: ShareData[] }).__shared)).toEqual([
    { title: "Atardecer en la terraza · Casa Blackaller", url: `${baseURL}/assets/img/terraza-atardecer.jpg` },
  ]);
});

test("postcard Compartir copies the URL when sharing is unavailable", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  await page.goto("/es/");
  const button = page.locator(".post").nth(1).locator("button[data-share]");
  await expect(button).toHaveText("Compartir");
  await button.click();
  await expect(button).toHaveText("Enlace copiado");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${baseURL}/assets/img/tierra-sierra-san-francisco.jpg`,
  );
});

test("postcard Compartir: a rejected clipboard write shows the manual-copy label, not 'Enlace copiado'", async ({ page }) => {
  // Error path only: no Web Share and a clipboard that rejects (permission denied).
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) },
    });
  });
  await page.goto("/es/");
  const button = page.locator(".post").nth(1).locator("button[data-share]");
  await button.click();
  await expect(button).toHaveText("Copia el enlace manualmente");
  await expect(button).not.toHaveText("Enlace copiado");
});

// SR-IX-01: links that only navigate, clicked and their destination asserted.
test("hero Reservar opens the reservar page", async ({ page }) => {
  await page.goto("/es/");
  await page.locator(".mid").getByRole("link", { name: "Reservar" }).click();
  await expect(page).toHaveURL(/\/es\/reservar$/);
});

// The header's Habitaciones link left with the owner's item-12 choice (D-37). Change medios-la-casa
// (D-10): "La casa" opens the /la-casa tour (asserted in shell.spec.ts and la-casa.spec.ts).
for (const [name, hash] of [["Cómo llegar", "llegar"]] as const) {
  test(`header ${name} scrolls to #${hash} on the home page`, async ({ page }) => {
    await page.goto("/es/experiencias/agua");
    await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`/es#${hash}$`));
    await expect(page.locator(`#${hash}`)).toBeInViewport();
  });
}

for (const [name, world] of [
  ["Explorar el agua", "agua"],
  ["Explorar la tierra", "tierra"],
] as const) {
  test(`${name} opens /es/experiencias/${world}`, async ({ page }) => {
    await page.goto("/es/");
    await page.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`/es/experiencias/${world}$`));
  });
}

// SR-IX-01: each room's own carousel: Foto anterior wraps 1 → 3, each dot shows its photo.
// Change medios-la-casa: each room has as many photos as the owner's listing (5–7), so "last" is n.
for (const room of [0, 1, 2, 3]) {
  test(`room ${room + 1}: Foto anterior wraps to the last photo and every dot selects its photo`, async ({ page }) => {
    await page.goto("/es/");
    await page.locator(`[data-room="${room}"]`).click();
    const panel = page.locator(`[data-room-panel="${room}"]`);
    await expect(panel).toBeVisible();
    const n = await panel.locator("[data-slide]").count();
    expect(n).toBeGreaterThan(1);
    await expect(panel.locator("[data-dot]")).toHaveCount(n);
    await panel.getByRole("button", { name: "Foto anterior" }).click();
    await expect(panel.locator(`[data-slide="${n - 1}"]`)).toBeVisible();
    await expect(panel.getByRole("button", { name: `Foto ${n}`, exact: true })).toHaveClass("on");
    for (const k of Array.from({ length: n }, (_, i) => i)) {
      await panel.getByRole("button", { name: `Foto ${k + 1}`, exact: true }).click();
      await expect(panel.locator(`[data-slide="${k}"]`)).toBeVisible();
      await expect(panel.locator("[data-slide]:visible")).toHaveCount(1);
      await expect(panel.getByRole("button", { name: `Foto ${k + 1}`, exact: true })).toHaveAttribute("aria-current", "true");
    }
    // Interaction gate round 1: this room's own Foto siguiente wraps n → 1.
    await panel.getByRole("button", { name: "Foto siguiente" }).click();
    await expect(panel.locator('[data-slide="0"]')).toBeVisible();
    await expect(panel.getByRole("button", { name: "Foto 1", exact: true })).toHaveClass("on");
  });
}

// WAI-ARIA tabs pattern: arrows move focus and selection (wrapping), Home/End jump; only the
// selected tab is in the Tab order. The floor-plan spots (aria-pressed group) follow the same keys.
for (const [label, item, panelAttr, count, start] of [
  ["rooms", "[data-room]", "data-room-panel", 4, 0],
  ["gallery", "[data-tod]", "data-tod-panel", 4, 2],
  ["floor plan", "[data-spot]", "data-spot-panel", 0, 0],
] as const) {
  test(`${label}: ArrowRight/ArrowLeft/Home/End move focus and selection`, async ({ page }) => {
    await page.goto("/es/");
    const items = page.locator(item);
    const n = count || (await items.count());
    const selectedAttr = label === "floor plan" ? "aria-pressed" : "aria-selected";
    const expectOn = async (k: number) => {
      await expect(items.nth(k)).toBeFocused();
      await expect(items.nth(k)).toHaveAttribute(selectedAttr, "true");
      await expect(items.nth(k)).toHaveAttribute("tabindex", "0");
      await expect(page.locator(`[${panelAttr}="${k}"]`)).toBeVisible();
      for (let j = 0; j < n; j++) if (j !== k) await expect(items.nth(j)).toHaveAttribute("tabindex", "-1");
    };
    await items.nth(start).focus();
    await page.keyboard.press("ArrowRight");
    await expectOn((start + 1) % n);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expectOn((start - 1 + n) % n);
    await page.keyboard.press("End");
    await expectOn(n - 1);
    await page.keyboard.press("ArrowRight");
    await expectOn(0);
    await page.keyboard.press("Home");
    await expectOn(0);
  });
}

// Interaction gate round 1: every per-instance control activated by the user, not one representative.
test("reviews: each of the 10 dots shows its own review", async ({ page }) => {
  await page.goto("/es/");
  for (let k = 1; k <= 10; k++) {
    const dot = page.getByRole("button", { name: `Reseña ${k}`, exact: true });
    await dot.click();
    await expect(visibleCaption(page)).toContainText(`reseña ${String(k).padStart(2, "0")} de 10`);
    await expect(dot).toHaveClass("on");
    await expect(dot).toHaveAttribute("aria-current", "true");
  }
});

test("floor plan: each of the 6 spots shows its own panel", async ({ page }) => {
  await page.goto("/es/");
  const plan = page.locator(".planbox");
  const titles = ["Terraza y alberca", "Sala", "Comedor y cocina", "Recámaras", "Gimnasio", "Fosa de buceo"];
  for (const [k, title] of titles.entries()) {
    const spot = plan.locator(`[data-spot="${k}"]`);
    // WCAG 2.5.3 label in name: the visible number starts the accessible name (axe, round 2).
    await expect(spot).toHaveAccessibleName(`0${k + 1} ${title}`);
    await spot.click();
    await expect(spot).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-spot-panel]:visible")).toHaveCount(1);
    await expect(page.locator(`[data-spot-panel="${k}"] h3`)).toHaveText(title);
  }
});

test("gallery: Noche, then Mediodía, then Atardecer each recolour #galeria", async ({ page }) => {
  await page.goto("/es/");
  const galeria = page.locator("#galeria");
  await page.getByRole("tab", { name: "Noche" }).click();
  expect(await galeria.evaluate((el) => el.style.getPropertyValue("--c"))).toBe("#3A2F33");
  const noon = page.getByRole("tab", { name: "Mediodía" });
  await noon.click();
  await expect(noon).toHaveAttribute("aria-selected", "true");
  expect(await galeria.evaluate((el) => el.style.getPropertyValue("--c"))).toBe("#EFE4DA");
  await expect(page.locator('[data-tod-panel="1"]')).toBeVisible();
  const sunset = page.getByRole("tab", { name: "Atardecer" });
  await sunset.click();
  await expect(sunset).toHaveAttribute("aria-selected", "true");
  expect(await galeria.evaluate((el) => el.style.getPropertyValue("--c"))).toBe("#E7D2C3");
  await expect(page.locator('[data-tod-panel="2"]')).toBeVisible();
  await expect(page.locator('[data-tod-panel="3"]')).toBeHidden();
});

const POSTCARDS = [
  ["postal-terraza.jpg", "/assets/img/terraza-atardecer.jpg", "Atardecer en la terraza"],
  ["postal-sierra.jpg", "/assets/img/tierra-sierra-san-francisco.jpg", "Sierra de San Francisco"],
  ["postal-mar.jpg", "/assets/img/agua-tortuga.jpg", "Tortuga marina"],
  ["postal-detalle.jpg", "/assets/img/silla-tejida.jpg", "Silla tejida al atardecer"],
] as const;

test("postcards: each Descargar downloads its own image under its static name", async ({ page }) => {
  await page.goto("/es/");
  for (const [k, [file, photo]] of POSTCARDS.entries()) {
    const link = page.locator(".post").nth(k).getByRole("link", { name: "Descargar" });
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    expect(download.suggestedFilename()).toBe(file);
    expect(new URL(download.url()).pathname).toBe(photo);
  }
});

test("postcards: each Compartir shares its own title and image", async ({ page, baseURL }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared: ShareData[] };
    w.__shared = [];
    Object.defineProperty(navigator, "share", {
      value: (data: ShareData) => {
        w.__shared.push(data);
        return Promise.resolve();
      },
    });
  });
  await page.goto("/es/");
  for (const k of POSTCARDS.keys()) await page.locator(".post").nth(k).getByRole("button", { name: "Compartir" }).click();
  expect(await page.evaluate(() => (window as unknown as { __shared: ShareData[] }).__shared)).toEqual(
    POSTCARDS.map(([, photo, alt]) => ({ title: `${alt} · Casa Blackaller`, url: `${baseURL}${photo}` })),
  );
});

// Change header-fijo-contraste-nombres, task 3.2 (capability nombres-secciones, PEND-12 / PEND-12.a,
// owner choice D-37 = design D-11 alternative 2): one section "La casa" with the rooms inside, after
// the floor plan, on the casa colour; no Habitaciones link in the nav or the menu; later tabs
// renumbered 03 .. 09; the anchors #casa and #habitaciones keep working below the fixed bar.
test.describe("section names: La casa holds the rooms (nombres-secciones)", () => {
  const dict = (lang: string) => JSON.parse(readFileSync(path.join(process.cwd(), `src/i18n/${lang}.json`), "utf8"));
  // Change navegacion-home (design D-6): "05 — la mesa" left the home; the later tabs are 05 .. 08.
  const TABS = ["reviews", "casa", "gallery", "experiences", "llegar", "bitacora", "postales", "book"] as const;
  const IDS = ["huespedes", "casa", "galeria", "experiencias", "llegar", "bitacora", "postales", "reservar"] as const;

  test("es strings are the approved ones", () => {
    const es = dict("es");
    expect(TABS.map((k) => es.home[k].tab)).toEqual([
      "01 — huéspedes",
      "02 — la casa",
      "03 — galería",
      "04 — experiencias",
      "05 — cómo llegar",
      "06 — salidas",
      "07 — postales",
      "08 — reservar",
    ]);
    for (const lang of ["es", "en", "fr", "de"]) {
      const d = dict(lang);
      expect(d.chrome.nav.habitaciones, lang).toBeUndefined();
      expect(d.home.rooms.tab, lang).toBeUndefined();
    }
  });

  for (const lang of ["es", "en", "fr", "de"]) {
    test(`/${lang}/ at 1440: nav without the rooms link, tabs 01-08 in page order, rooms inside #casa`, async ({ page }) => {
      const d = dict(lang);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`/${lang}/`);
      await expect(page.locator("header nav.links a")).toHaveText([d.chrome.nav.casa, d.chrome.nav.experiencias, d.chrome.nav.llegar]);
      await expect(page.locator("header nav.links a[href$='#habitaciones']")).toHaveCount(0);
      for (const [k, key] of TABS.entries()) await expect(page.locator(`#${IDS[k]} > .tab .mono`)).toHaveText(d.home[key].tab);
      // Every section's tab (the footer's own "hasta pronto" tab is not a section tab).
      await expect(page.locator("section.sec > .tab .mono")).toHaveCount(TABS.length);
      // Sections in document order; the rooms block (with its heading) inside #casa, on its colour.
      const orden = await page.evaluate((ids) => ids.map((id) => document.getElementById(id)!.getBoundingClientRect().top + window.scrollY), [...IDS]);
      expect([...orden].sort((a, b) => a - b)).toEqual(orden);
      const rooms = page.locator("#casa > #habitaciones");
      await expect(rooms).toHaveCount(1);
      await expect(rooms.getByRole("heading", { name: d.home.rooms.title })).toBeVisible();
      await expect(page.locator("section#habitaciones")).toHaveCount(0);
      expect(await page.locator("#casa").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(239, 228, 218)");
      expect(await rooms.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    });

    test(`/${lang}/ at 390: the menu shows the same labels, in the order of the home sections`, async ({ page }) => {
      const d = dict(lang);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/${lang}/`);
      await page.locator("header [data-menu-open]").click();
      const menu = page.locator("[data-menu]");
      await expect(menu).toBeVisible();
      const n = d.chrome.nav;
      await expect(menu.getByRole("link")).toHaveText([n.casa, n.galeria, n.experienciasAgua, n.experienciasTierra, n.llegar, n.reservar]);
      // Change navegacion-home (design D-2): every menu link is a section of the home, in page order.
      const hrefs = await menu.getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
      // On the home itself they are bare hashes (same-document scroll at /<lang> and /<lang>/).
      expect(hrefs).toEqual(["casa", "galeria", "agua", "tierra", "llegar", "reservar"].map((id) => `#${id}`));
    });
  }

  for (const [ancla, objetivo] of [
    ["casa", "#casa > .tab"],
    ["habitaciones", "#habitaciones h2"],
  ] as const) {
    test(`old anchor /es#${ancla} lands on its block, below the fixed bar`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/es#${ancla}`);
      await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
      await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "solido");
      await expect(page.locator(objetivo)).toBeInViewport();
      const [barra, top] = await page.evaluate((sel) => [document.querySelector(".hdr-bar")!.getBoundingClientRect().bottom, document.querySelector(sel)!.getBoundingClientRect().top], objetivo);
      expect(top).toBeGreaterThanOrEqual(barra - 0.5);
    });
  }

  test("no stale label: no nav link, menu link or tab reads Habitaciones in es", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/es/");
    const textos = await page.locator("header nav.links a, [data-menu] a, .sec > .tab .mono").allTextContents();
    expect(textos.length).toBeGreaterThan(10);
    for (const t of textos) expect(t.toLowerCase(), t).not.toContain("habitaciones");
  });
});
