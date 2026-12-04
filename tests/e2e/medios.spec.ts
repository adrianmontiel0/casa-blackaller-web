// @prod-safe — read-only: GET navigations, scrolling and clicks; no mutations.
// Change medios-la-casa (design D-2, D-7, D-8, D-11): every image a page requests is answered (no 404,
// the R2 derivatives come from the media route with immutable caching), the Agua band's video loads
// nothing before it is scrolled near and never plays under reduced motion, the Tierra strip opens its
// lightbox, and the home shows the owner's photos where the proposal placed them.
import { expect, test, type Page, type Response } from "@playwright/test";

/** Scroll the whole page (lazy images load), back to the top, and wait for the network to settle. */
async function recorrer(page: Page) {
  await page.evaluate(async () => {
    const paso = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += paso) {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForLoadState("networkidle");
}

for (const ruta of ["/es/", "/es/la-casa", "/es/experiencias/agua", "/es/experiencias/tierra", "/en/la-casa"]) {
  test(`${ruta}: every image request is answered 200 and every rendered photo decodes`, async ({ page }) => {
    const imagenes: Response[] = [];
    page.on("response", (r) => {
      if (r.request().resourceType() === "image") imagenes.push(r);
    });
    await page.goto(ruta);
    await recorrer(page);
    const fallidas = imagenes.filter((r) => r.status() !== 200).map((r) => `${r.status()} ${r.url()}`);
    expect(fallidas).toEqual([]);
    const medios = imagenes.filter((r) => new URL(r.url()).pathname.startsWith("/media/"));
    expect(medios.length).toBeGreaterThan(0);
    for (const r of medios) {
      expect(r.headers()["cache-control"], r.url()).toBe("public, max-age=31536000, immutable");
      expect(r.headers()["content-type"], r.url()).toMatch(/^image\/(avif|webp|jpeg)$/);
    }
    // Every rendered <picture> photo (hidden slides and tabs never load) is whole once reached.
    const visibles = page.locator("picture.foto img").filter({ visible: true });
    expect(await visibles.count()).toBeGreaterThan(0);
    for (const img of await visibles.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { message: await img.getAttribute("src") ?? "" }).toBe(true);
    }
  });
}

test("a missing or malformed media key is a 404 that is not cached", async ({ page }) => {
  for (const ruta of ["/media/dsc00000/1200.avif", "/media/dsc08996/1200.gif", "/media/dsc08996/999999.jpg"]) {
    // Asset-resolution check (allowed direct request): the route's answer for keys nobody renders.
    const res = await page.request.get(ruta);
    expect(res.status(), ruta).toBe(404);
    // The handler sends no-store; the Next/OpenNext layer widens it to its own no-cache set.
    expect(res.headers()["cache-control"], ruta).toMatch(/no-store/);
    expect(res.headers()["cache-control"], ruta).not.toMatch(/immutable|max-age=[1-9]/);
  }
});

test("Agua: the band video loads nothing before scroll, then plays muted in a loop", async ({ page }) => {
  const video: string[] = [];
  page.on("request", (r) => {
    if (/\/media\/gx010354\/1080\.(mp4|webm)$/.test(r.url())) video.push(r.url());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/es/experiencias/agua");
  await page.waitForLoadState("networkidle");
  const caja = page.locator("[data-video-bucle]");
  await expect(caja).toHaveAttribute("data-video-bucle", "poster");
  await expect(caja.locator("video")).toHaveCount(0);
  expect(video).toEqual([]);
  await caja.scrollIntoViewIfNeeded();
  await expect(caja).toHaveAttribute("data-video-bucle", "video");
  const v = caja.locator("video");
  await expect(v).toHaveJSProperty("muted", true);
  await expect(v).toHaveJSProperty("loop", true);
  await expect(v).toHaveAttribute("playsinline", "");
  await expect(v).toHaveAttribute("preload", "none");
  await expect.poll(() => v.evaluate((e: HTMLVideoElement) => !e.paused && e.readyState >= 2), { timeout: 15_000 }).toBe(true);
  expect(video.length).toBeGreaterThan(0);
  // The served file has no audio track (Chromium exposes audio presence through this flag).
  expect(await v.evaluate((e: HTMLVideoElement & { webkitAudioDecodedByteCount?: number }) => e.webkitAudioDecodedByteCount ?? 0)).toBe(0);
  // Scrolled away, it pauses.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => v.evaluate((e: HTMLVideoElement) => e.paused)).toBe(true);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("Agua: the poster stays and no video is ever created", async ({ page }) => {
    const video: string[] = [];
    page.on("request", (r) => {
      if (/\/media\/gx010354\/1080\./.test(r.url())) video.push(r.url());
    });
    await page.goto("/es/experiencias/agua");
    const caja = page.locator("[data-video-bucle]");
    await caja.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await expect(caja).toHaveAttribute("data-video-bucle", "poster");
    await expect(caja.locator("video")).toHaveCount(0);
    await expect(caja.locator("img")).toBeVisible();
    expect(video).toEqual([]);
  });
});

test("Tierra: La salida a las pinturas shows 15 photos in a strip that opens the lightbox", async ({ page }) => {
  await page.goto("/es/experiencias/tierra");
  const salida = page.locator("#salida");
  await expect(salida.getByRole("heading", { name: "La salida a las pinturas." })).toBeVisible();
  const tira = salida.getByRole("region", { name: "La salida a las pinturas · fotos" });
  await expect(tira.locator(".gf-celda")).toHaveCount(15);
  for (const img of await tira.locator("img").all()) await expect(img).toHaveAttribute("loading", "lazy");
  await tira.locator(".gf-celda").nth(2).click();
  await expect(page.locator("dialog.gf-lb[open] [data-contador]")).toHaveText("3 / 15");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.gf-lb[open]")).toHaveCount(0);
  // The Pinturas rupestres package card shows the red-and-black deer from R2.
  await expect(page.locator('[data-pkg="1"] picture.foto[data-foto="pr-20250406-124317"] img')).toHaveAttribute("alt", /venado grande en rojo y negro/);
});

test("home: owner photos in the planned slots, gimnasio spot, Mañana tab, rooms without placeholders", async ({ page }) => {
  await page.goto("/es/");
  await expect(page.locator('#inicio picture.foto[data-foto="dsc08996"]')).toHaveCount(1);
  const plan = page.locator(".planbox");
  await plan.getByRole("button", { name: "05 Gimnasio" }).click();
  await expect(page.locator('[data-spot-panel="4"] picture.foto[data-foto="dsc08385"]')).toBeVisible();
  await plan.getByRole("button", { name: "06 Fosa de buceo" }).click();
  await expect(page.locator('[data-spot-panel="5"] p.small')).toHaveText("Parte de la casa: práctica antes de salir al mar.");
  await expect(page.locator('[data-spot-panel="5"] picture.foto')).toBeVisible();
  await page.getByRole("tab", { name: "Mañana" }).click();
  await expect(page.locator('[data-tod-panel="0"] picture.foto')).toHaveCount(3);
  await expect(page.getByRole("tab", { name: "Amanecer" })).toHaveCount(0);
  for (const [k, camas] of ["1 cama queen", "2 camas matrimoniales + 1 sofá cama", "2 camas matrimoniales + 1 sofá cama", "1 cama king"].entries()) {
    await expect(page.locator(`[data-room="${k}"] .camas`)).toHaveText(camas);
  }
  await expect(page.locator("#habitaciones")).toContainText("la casa · 10 huéspedes");
  await expect(page.locator("#habitaciones .ph, #galeria [data-tod-panel='0'] .ph")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/casa de huéspedes/i);
});
