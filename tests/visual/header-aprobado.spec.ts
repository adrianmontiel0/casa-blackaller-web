// @prod-safe — read-only: GET navigations, scrolling, opening the menu, screenshots.
// Change header-fijo-contraste-nombres (task 3.3, design D-13 step 3, D-16, D-17): the header as the
// owner approved it at gate 2.2 (.architect-team/approvals/cb5hdr-header.json: the hamburger icon,
// item 12 alternative 2) and amended in run cb6trans (item 11 "alternative 2": the .68 hero veil at
// every width and after scrolling, no band). Captured from this app with
// `npx playwright test --project=visual-header --update-snapshots` into tests/visual/aprobadas/, then
// compared on every run (maxDiffPixelRatio 0.02). Reduced motion, clock pinned, fonts ready. Run
// cb6trans re-captured only header-inicio-1440x900 (band -> veil) and header-solido-inicio-1440x900
// (the hero strip below the bar stays .68); every other shot is pixel-identical and was kept.
// Shots: the three home shots that left the static parity matrix (full page, top state); the solid
// bar of home and reservar at 1440 and 390 after scrollTo(0, 600); the menu open over a scrolled home
// at 390; the hamburger at 390 over the hero (top) and on the solid bar.
// Change navegacion-home (design D-5 "alternative 3", D-6, D-7, D-9): the home bar stays transparent over
// the photo, so the home's solid shots scroll to where the hero has passed the bar (y 600 at 390, the
// hero's bottom at 1440), and two shots pin the transparent fixed bar over the photo (y 300). The three
// full-page home shots were re-captured (la mesa removed, tabs renumbered, bitácora title, section
// entries); the list of re-captured files is in openspec/changes/navegacion-home/tasks.md.
import { expect, test, type Page } from "@playwright/test";
import { CLOCK, SHOT, VIEWPORTS, settle } from "./pages.ts";

const OPCIONES = { maxDiffPixelRatio: 0.02, animations: "disabled", caret: "hide", scale: "css", timeout: 30_000 } as const;

async function abrir(page: Page, ruta: string) {
  await page.clock.install({ time: CLOCK });
  expect((await page.goto(ruta, { waitUntil: "load" }))?.status()).toBe(200);
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--hdr-h") !== "");
  await settle(page);
}

async function bajar(page: Page, y: number, estado: "solido" | "sobre-foto" = "solido") {
  await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
  await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", estado);
  // The dark isotipo (lazy) and any image now in view are decoded before the shot.
  await page.evaluate(async () => {
    const imgs = Array.from(document.images).filter((img) => img.getClientRects().length > 0);
    await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => {}))));
  });
}

for (const vp of VIEWPORTS) {
  test(`home at the top, full page, ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await abrir(page, "/es/");
    await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "arriba");
    await expect(page).toHaveScreenshot(`header-inicio-${vp.width}x${vp.height}.png`, {
      ...SHOT,
      ...OPCIONES,
      mask: [page.locator("[data-today]")],
    });
  });
}

for (const vp of [VIEWPORTS[0], VIEWPORTS[2]]) {
  for (const [id, ruta] of [
    ["inicio", "/es/"],
    ["reservar", "/es/reservar"],
  ] as const) {
    test(`${id} with the solid bar (y 600, or past the hero on the home), ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await abrir(page, ruta);
      const y = id === "inicio" ? await page.evaluate(() => Math.max(600, Math.ceil(document.querySelector(".hero")!.getBoundingClientRect().bottom))) : 600;
      await bajar(page, y);
      await expect(page).toHaveScreenshot(`header-solido-${id}-${vp.width}x${vp.height}.png`, { ...OPCIONES, mask: [page.locator("[data-today]")] });
    });
  }
}

for (const vp of [VIEWPORTS[0], VIEWPORTS[2]]) {
  test(`home with the fixed bar transparent over the photo after scrollTo(0, 300), ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await abrir(page, "/es/");
    await bajar(page, 300, "sobre-foto");
    await expect(page).toHaveScreenshot(`header-sobre-foto-inicio-${vp.width}x${vp.height}.png`, OPCIONES);
  });
}

test.describe("phone, 390x844", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("menu open over a scrolled home", async ({ page }) => {
    await abrir(page, "/es/");
    await bajar(page, 600);
    await page.getByRole("button", { name: "Abrir menú" }).click();
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeVisible();
    await expect(page).toHaveScreenshot("header-menu-abierto-390x844.png", OPCIONES);
  });

  test("hamburger over the hero at the top", async ({ page }) => {
    await abrir(page, "/es/");
    await expect(page.locator(".hdr-dock")).toHaveAttribute("data-estado", "arriba");
    await expect(page).toHaveScreenshot("header-hamburguesa-arriba-390.png", { ...OPCIONES, clip: { x: 0, y: 0, width: 390, height: 120 } });
  });

  test("hamburger on the solid bar", async ({ page }) => {
    await abrir(page, "/es/");
    await bajar(page, 600);
    await expect(page).toHaveScreenshot("header-hamburguesa-solido-390.png", { ...OPCIONES, clip: { x: 0, y: 0, width: 390, height: 120 } });
  });
});
