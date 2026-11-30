// Shared definition of the R01-1 parity matrix (RD-33): the same pages, viewports, clock, mask and
// preparation are used to capture the static baselines and to compare the Next app against them.
import type { Page } from "@playwright/test";

export const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 834, height: 1194 },
  { width: 390, height: 844 },
] as const;

/** Slug of the parity proposal (seeded with NULL content columns from task 8.4 on). */
export const PARITY_SLUG = "paritypropuestafixture01";

/** page id → [static path at 6ae98cd, Next path]. */
export const PAGES = {
  inicio: ["/index.html", "/es/"],
  agua: ["/experiencias-agua.html", "/es/experiencias/agua"],
  tierra: ["/experiencias-tierra.html", "/es/experiencias/tierra"],
  reservar: ["/reservar.html", "/es/reservar"],
  gracias: ["/gracias.html", "/es/gracias?id=unknown-id-for-parity00"],
  propuesta: ["/propuesta-privada.html", `/es/p/${PARITY_SLUG}`],
} as const;

export type PageId = keyof typeof PAGES;

export const CLOCK = new Date("2026-11-27T12:00:00-07:00");

export const shotName = (id: PageId, vp: { width: number; height: number }) => `${id}-${vp.width}x${vp.height}.png`;

/** Screenshot options shared by baseline capture and comparison. */
export const SHOT = { fullPage: true, animations: "disabled", caret: "hide", scale: "css" } as const;

/**
 * Bring a loaded page to its settled state: fonts ready, every lazy image near the fold loaded
 * (scrolled through once, then back to the top), and every rendered image decoded.
 * Reduced motion is emulated by the caller, so no reveal/fade state is involved.
 */
export async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 30));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    const imgs = Array.from(document.images).filter((img) => img.getClientRects().length > 0);
    await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => {}))));
  });
  await page.evaluate(() => document.fonts.ready);
}
