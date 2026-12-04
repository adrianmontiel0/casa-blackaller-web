// @not-prod-safe — upserts its own fixture row (slug aprobadapropuestafixture) in the LOCAL :8787 D1
// through queryLocal; the page itself is only read.
// Change propuesta-documento-anticipo (task 5.2, design D-9, RD-P15): the proposal document as the
// owner approved it at gate 4.6 (.architect-team/approvals/cb4prop-appearance.json). Captured ONCE
// from this app with `npx playwright test --project=visual-propuesta --update-snapshots` into
// tests/visual/aprobadas/, then compared on every run (maxDiffPixelRatio 0.02): 3 viewports on screen
// plus the print rendering (print media emulated). Fonts ready, animations disabled, clock pinned.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { queryLocal } from "../e2e/integration/support";
import { CLOCK, SHOT, VIEWPORTS, settle } from "./pages.ts";

const SLUG = "aprobadapropuestafixture";

test.beforeAll(() => {
  queryLocal(readFileSync(path.join(import.meta.dirname, "fixtures/propuesta-aprobada.sql"), "utf8"));
  expect(queryLocal(`SELECT activa, confirmada, anticipo_pct FROM propuestas WHERE slug = '${SLUG}'`)).toEqual([
    { activa: 1, confirmada: 0, anticipo_pct: 50 },
  ]);
});

for (const vp of VIEWPORTS) {
  test(`approved document at ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.clock.install({ time: CLOCK });
    expect((await page.goto(`/es/p/${SLUG}`, { waitUntil: "load" }))?.status()).toBe(200);
    await expect(page.locator("[data-propuesta-doc]")).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(`propuesta-documento-${vp.width}x${vp.height}.png`, {
      ...SHOT,
      maxDiffPixelRatio: 0.02,
      timeout: 30_000,
    });
  });
}

test("approved document, print rendering", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install({ time: CLOCK });
  expect((await page.goto(`/es/p/${SLUG}`, { waitUntil: "load" }))?.status()).toBe(200);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("[data-doc-logo]")).toBeVisible();
  await expect(page.locator("[data-descargar-pdf]")).toBeHidden();
  await settle(page);
  await expect(page).toHaveScreenshot("propuesta-documento-print.png", { ...SHOT, maxDiffPixelRatio: 0.02, timeout: 30_000 });
});
