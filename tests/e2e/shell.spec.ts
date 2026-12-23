// @prod-safe
// Shell chrome (task 1.3): mobile menu (R01-6), assets kept byte-identical (DESIGN_MAP §9), hero
// poster fallback, language-preserving navigation, no-JS rendering, booking anchors,
// gracias actions and the propuesta template. Read-only: GET navigations and client-side state only.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test.describe("mobile menu at 390 px (R01-6)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Menú opens the menu and locks scroll; Cerrar closes it", async ({ page }) => {
    await page.goto("/es/");
    const menu = page.locator("[data-menu]");
    await expect(menu).toBeHidden();
    await page.getByRole("button", { name: "Menú" }).click();
    await expect(menu).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    await page.getByRole("button", { name: "Cerrar" }).click();
    await expect(menu).toBeHidden();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  });

  test("opening the menu moves focus into the dialog; Cerrar returns it to Menú", async ({ page }) => {
    await page.goto("/es/");
    const trigger = page.getByRole("button", { name: "Menú" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Menú" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cerrar" })).toBeFocused();
    await dialog.getByRole("button", { name: "Cerrar" }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("a menu link closes the menu and keeps the language", async ({ page }) => {
    await page.goto("/es/");
    await page.getByRole("button", { name: "Menú" }).click();
    await page.locator("[data-menu]").getByRole("link", { name: "Experiencias · Agua" }).click();
    await expect(page).toHaveURL(/\/es\/?#agua$/);
    await expect(page.locator("[data-menu]")).toBeHidden();
  });

  // Change header-fijo-contraste-nombres (owner choice D-37, design D-11 alternative 2): the rooms
  // live inside "La casa", so the menu has no Habitaciones link; its links follow the page order.
  test("the menu lists the section links in page order, without Habitaciones", async ({ page }) => {
    await page.goto("/es/");
    await page.getByRole("button", { name: "Menú" }).click();
    const menu = page.locator("[data-menu]");
    await expect(menu.getByRole("link")).toHaveText(["La casa", "Galería", "Experiencias · Agua", "Experiencias · Tierra", "Cómo llegar", "Reservar"]);
    await expect(menu.getByRole("link", { name: "Habitaciones" })).toHaveCount(0);
  });

  // Interaction gate round 1: every other menu link, each with its own destination. Change
  // navegacion-home (design D-2): every menu link goes to its section of the home.
  for (const [name, url, section] of [
    ["La casa", /\/es\/?#casa$/, "#casa"],
    ["Galería", /\/es\/?#galeria$/, "#galeria"],
    ["Experiencias · Tierra", /\/es\/?#tierra$/, "#tierra"],
    ["Cómo llegar", /\/es\/?#llegar$/, "#llegar"],
    ["Reservar", /\/es\/?#reservar$/, "#reservar"],
  ] as const) {
    test(`menu link ${name} closes the menu and opens its destination`, async ({ page }) => {
      await page.goto("/es/");
      await page.getByRole("button", { name: "Menú" }).click();
      const menu = page.locator("[data-menu]");
      await menu.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(url);
      await expect(menu).toBeHidden();
      expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
      await expect(page.locator(section)).toBeInViewport();
    });
  }
});

/** RD-52: re-encoded losslessly for Lighthouse; same name, same decoded pixels, fewer bytes. */
const REENCODED = new Set(["grano.png"]);
/** RD-57: the hero poster, re-encoded lossy (user decision): same name and dimensions, fewer bytes, parity-bounded. */
const LOSSY = new Set(["terraza-atardecer.jpg"]);

test("every image keeps its name and bytes (DESIGN_MAP §9; RD-52: grano.png keeps its pixels; RD-57: the poster keeps name and size)", async ({ page }) => {
  const map = readFileSync(join(process.cwd(), "docs/DESIGN_MAP.md"), "utf8");
  const rows = [...map.matchAll(/^\| `([^`]+)` \| [^|]+ \| `([0-9a-f]{64})` \|/gm)];
  expect(rows.length).toBe(23);
  const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
  for (const [, name, registered] of rows) {
    const path = name!.includes("/") ? `/${name}` : `/assets/img/${name}`;
    // Asset-resolution check (allowed direct request): the served bytes must be the registered ones.
    const res = await page.request.get(path);
    expect(res.status(), path).toBe(200);
    const served = await res.body();
    if (LOSSY.has(name!)) {
      const original = execFileSync("git", ["show", `6ae98cd:assets/img/${name}`], { maxBuffer: 1 << 26 });
      expect(sha(original), `${path} original`).toBe(registered);
      expect(served.length, `${path} smaller`).toBeLessThan(original.length);
      const dims = await page.evaluate(async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }, `data:image/jpeg;base64,${served.toString("base64")}`);
      expect(dims, `${path} dimensions`).toEqual([2000, 1334]);
      continue;
    }
    if (!REENCODED.has(name!)) {
      expect(sha(served), path).toBe(registered);
      continue;
    }
    // The registered bytes are the 6ae98cd original; the served file must decode to the same RGBA.
    const original = execFileSync("git", ["show", `6ae98cd:assets/img/${name}`], { maxBuffer: 1 << 26 });
    expect(sha(original), `${path} original`).toBe(registered);
    expect(served.length, `${path} smaller`).toBeLessThan(original.length);
    const result = await page.evaluate(
      async ([a, b]) => {
        const decode = async (src: string) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        };
        const [x, y] = [await decode(a!), await decode(b!)];
        let diff = x.length === y.length ? 0 : -1;
        if (diff === 0) for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) diff++;
        return { bytes: x.length, diff };
      },
      [`data:image/png;base64,${original.toString("base64")}`, `data:image/png;base64,${served.toString("base64")}`],
    );
    expect(result.bytes, path).toBe(220 * 220 * 4);
    expect(result.diff, `${path} decoded pixels`).toBe(0);
  }
});

// Change medios-la-casa (D-11): the poster is the owner's DSC08996 from R2 as a <picture>. Change
// navegacion-home (design D-1): the hero has no <video> while hero.mp4 does not exist (WebKit painted
// a dead play glyph for it), and the page never requests the missing file.
test("the hero shows the poster and no video element while hero.mp4 is missing", async ({ page }) => {
  const pedidos: string[] = [];
  page.on("request", (r) => pedidos.push(r.url()));
  const poster = page.waitForResponse((r) => /\/media\/dsc08996\/\d+\.(avif|webp|jpg)$/.test(r.url()));
  await page.goto("/es/");
  expect((await poster).status()).toBe(200);
  const img = page.locator("#inicio picture.foto img.bg");
  await expect(img).toHaveAttribute("loading", "eager");
  await expect(img).toHaveAttribute("fetchpriority", "high");
  expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  await expect(page.locator("#inicio video")).toHaveCount(0);
  await expect(page.locator("video")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  expect(pedidos.filter((u) => u.includes("/assets/video/"))).toEqual([]);
});

// Phase 7 change (03:54:42Z, R01-9 loading only): the LCP poster is preloaded with high priority, the
// photos below the fold load lazily, and the above-the-fold hero images stay eager.
test("the hero poster is preloaded first and below-the-fold photos load lazily (R01-9)", async ({ page }) => {
  await page.goto("/es/");
  // Change medios-la-casa (D-11): the preload is the hero's AVIF srcset from R2.
  const preload = page.locator('head link[rel="preload"][as="image"][imagesrcset*="/media/dsc08996/"]');
  await expect(preload).toHaveCount(1);
  await expect(preload).toHaveAttribute("fetchpriority", "high");
  await expect(preload).toHaveAttribute("type", "image/avif");
  for (const src of ["casa-fachada.jpg", "comedor-anochecer.jpg", "isotipo.png"]) {
    await expect(page.locator(`main img[src="/assets/img/${src}"], body img[src="/assets/img/${src}"]`).first(), src).toHaveAttribute("loading", "lazy");
  }
  for (const img of ["#inicio .mid img", "#inicio header img"]) {
    expect(await page.locator(img).first().getAttribute("loading"), img).toBeNull();
  }
});

test.describe("hero logo loading (R01-9, RD-52)", () => {
  test.use({ viewport: { width: 412, height: 823 } });

  test("the hero logo reserves its box before decode, rendering unchanged", async ({ page }) => {
    // Hold the logo response so the first layout happens before the image has any intrinsic size.
    let release: () => void = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route("**/assets/img/logo-vertical-blanco.png", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/es/", { waitUntil: "domcontentloaded" });
    const logo = page.locator("#inicio .mid img").first();
    const h1 = page.locator("#inicio h1");
    await expect(logo).toHaveAttribute("src", "/assets/img/logo-vertical-blanco.png");
    await expect(logo).toHaveAttribute("width", "1400");
    await expect(logo).toHaveAttribute("height", "1099");
    expect(await logo.getAttribute("style")).toBe("width:clamp(170px, 16cqw, 240px);height:auto");
    // Layout offset, not boundingBox: .fade animates translateY(8px) -> none, which is not a shift.
    const top = () => h1.evaluate((el: HTMLElement) => el.offsetTop);
    const before = await top();
    release();
    await expect.poll(() => logo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(1400);
    expect(await logo.evaluate((i: HTMLImageElement) => i.naturalHeight)).toBe(1099);
    const box = (await logo.boundingBox())!;
    expect(box.width).toBeCloseTo(170, 0);
    expect(Math.abs(box.height - (170 * 1099) / 1400)).toBeLessThanOrEqual(1);
    expect(await top()).toBe(before);
  });
});

test("header links keep the current language", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  await page.locator("header").getByRole("link", { name: "Reservar" }).click();
  await expect(page).toHaveURL(/\/es\/reservar$/);
  // The logo link is used from tierra: on reservar at 1440 px the static design collapses it to
  // 0x0 (flex shrink in the 7/12 column), reproduced for parity and recorded as an appearance proposal.
  await page.goto("/es/experiencias/tierra");
  await page.getByRole("link", { name: "Casa Blackaller — inicio" }).click();
  await expect(page).toHaveURL(/\/es$/);
  // Change navegacion-home (design D-2): the nav goes to the home's sections, in the same language;
  // "Ver toda la casa" in #casa opens the /la-casa tour.
  await page.locator("header nav").getByRole("link", { name: "Experiencias" }).click();
  await expect(page).toHaveURL(/\/es\/?#experiencias$/);
  await page.locator("header nav").getByRole("link", { name: "La casa" }).click();
  await expect(page).toHaveURL(/\/es\/?#casa$/);
  await page.locator("#casa").getByRole("link", { name: "Ver toda la casa" }).click();
  await expect(page).toHaveURL(/\/es\/la-casa$/);
  await expect(page.getByRole("heading", { level: 1, name: "La casa" })).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the home renders every section visibly from the server", async ({ page }) => {
    await page.goto("/es/");
    for (const id of ["inicio", "huespedes", "casa", "habitaciones", "galeria", "experiencias", "llegar", "bitacora", "postales", "reservar"]) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    await expect(page.locator("footer")).toBeVisible();
    await expect(page.locator(".reveal")).toHaveCount(0);
    for (const post of await page.locator(".post").all()) {
      await post.scrollIntoViewIfNeeded();
      await expect(post).toBeVisible();
      expect(await post.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    }
  });
});

test("the mobile booking anchor reaches a real form without reloading or offering placeholder links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/es/");
  await page.locator("[data-menu-open]").click();
  const documents: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "document") documents.push(r.url());
  });
  await page.locator("[data-menu]").getByRole("link", { name: "Reservar" }).click();
  await expect(page).toHaveURL(/\/es\/?#reservar$/);
  await expect(page.locator("#reservar form")).toBeVisible();
  await expect(page.locator('a[href="#whatsapp"], a[href="#airbnb"]')).toHaveCount(0);
  expect(documents).toEqual([]);
  await page.locator("[data-ver-reservar]").click();
  await expect(page).toHaveURL(/\/es\/reservar$/);
  await expect(page.locator('a[href="#whatsapp"], a[href="#airbnb"]')).toHaveCount(0);
});

test.describe("gracias", () => {
  test("Descargar postal prints, Compartir shares the home URL, Volver goes home; no footer", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __calls: unknown[] };
      w.__calls = [];
      window.print = () => void w.__calls.push("print");
      Object.defineProperty(navigator, "share", {
        value: (data: ShareData) => {
          w.__calls.push(data);
          return Promise.resolve();
        },
      });
    });
    await page.goto("/es/gracias");
    await expect(page.getByText("solicitud recibida")).toBeVisible();
    await expect(page.locator("footer")).toHaveCount(0);
    await page.getByRole("button", { name: "Descargar postal" }).click();
    await page.getByRole("button", { name: "Compartir" }).click();
    const calls = await page.evaluate(() => (window as unknown as { __calls: unknown[] }).__calls);
    expect(calls).toEqual(["print", { title: "Casa Blackaller", url: `${baseURL}/es/` }]);
    await page.getByRole("link", { name: "Volver a la casa" }).click();
    await expect(page).toHaveURL(/\/es$/);
  });
});

test("the private proposal renders its template without the Reservar CTA", async ({ page }) => {
  await page.goto("/es/p/paritypropuestafixture01");
  await expect(page.getByText("propuesta privada · enlace no listado")).toBeVisible();
  await expect(page.locator("header").getByRole("link", { name: "Reservar" })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.getByRole("link", { name: "Confirmar propuesta" }).click();
  // Task 8.5: Confirmar carries the slug to the reservar prefill.
  await expect(page).toHaveURL(/\/es\/reservar\?propuesta=paritypropuestafixture01$/);
});

test("footer 'aviso de privacidad' opens the R03 notice in the page language (task 4.3)", async ({ page }) => {
  await page.goto("/es/");
  await page.locator("footer").getByRole("link", { name: "aviso de privacidad" }).click();
  await expect(page).toHaveURL(/\/es\/aviso-de-privacidad$/);
  await expect(page.getByRole("heading", { level: 1, name: "Aviso de privacidad" })).toBeVisible();
});

test("language selector marks the current language and opens the same page in another one (task 2.4)", async ({ page }) => {
  await page.goto("/es/");
  const footerGroup = page.locator("footer").getByRole("group", { name: "Idioma" });
  await expect(footerGroup.getByRole("button", { name: "español" })).toHaveAttribute("aria-pressed", "true");
  await expect(footerGroup.getByRole("button", { name: "español" })).toHaveClass("on");
  await expect(footerGroup.getByRole("button", { name: "english" })).toHaveAttribute("aria-pressed", "false");
  const headerGroup = page.locator("header").getByRole("group", { name: "Idioma" });
  await expect(headerGroup.getByRole("button", { name: "es", exact: true })).toHaveAttribute("aria-pressed", "true");
  await footerGroup.getByRole("button", { name: "english" }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  const enFooter = page.locator("footer").getByRole("group", { name: "Language" });
  await expect(enFooter.getByRole("button", { name: "english" })).toHaveAttribute("aria-pressed", "true");
  await expect(enFooter.getByRole("button", { name: "english" })).toHaveClass("on");
  await expect(enFooter.getByRole("button", { name: "español" })).toHaveAttribute("aria-pressed", "false");
});

// SR-IX-01: the experience intro switch links to the other world.
for (const [from, name, to] of [
  ["agua", "Tierra", "tierra"],
  ["tierra", "Agua", "agua"],
] as const) {
  test(`the ${from} intro switch ${name} opens /es/experiencias/${to}`, async ({ page }) => {
    await page.goto(`/es/experiencias/${from}`);
    await page.locator(".switch").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/es/experiencias/${to}$`));
    await expect(page.locator(".switch [aria-current=page]")).toHaveText(name);
    // Change navegacion-home (design D-10): the order is fixed, Agua then Tierra, on both pages.
    await expect(page.locator(".switch a")).toHaveText(["Agua", "Tierra"]);
  });
}
