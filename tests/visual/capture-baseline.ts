// Captures the 18 R01-1 parity baselines from the ORIGINAL static site (task 1.2).
// 1. `git archive 6ae98cd` → tests/visual/.static-6ae98cd/ (gitignored), so later deletions of the
//    root static files never affect the baselines.
// 2. Serves it with scripts/serve-static.mjs.
// 3. Captures inicio, agua, tierra, reservar, gracias and propuesta at 1440x900, 834x1194 and
//    390x844 with the pinned clock, reduced motion, fonts ready and [data-today] masked.
// Usage: npm run baseline:capture
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
// @ts-expect-error -- plain node:http helper written as .mjs so it also runs standalone (RD-34); typed below.
import { serveStatic as serveStaticUntyped } from "../../scripts/serve-static.mjs";
import { CLOCK, PAGES, SHOT, VIEWPORTS, settle, shotName, type PageId } from "./pages.ts";

const serveStatic = serveStaticUntyped as (dir: string, port: number) => Promise<import("node:http").Server>;

const COMMIT = "6ae98cd";
const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..", "..");
const staticDir = join(here, ".static-6ae98cd");
const baselineDir = join(here, "baseline");
const PORT = 8790;

rmSync(staticDir, { recursive: true, force: true });
mkdirSync(staticDir, { recursive: true });
const archive = execFileSync("git", ["-C", repo, "archive", COMMIT], { maxBuffer: 256 * 1024 * 1024 });
execFileSync("tar", ["-x", "-C", staticDir], { input: archive });
mkdirSync(baselineDir, { recursive: true });

const server = await serveStatic(staticDir, PORT);
const browser = await chromium.launch();
try {
  for (const vp of VIEWPORTS) {
    for (const id of Object.keys(PAGES) as PageId[]) {
      const context = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.clock.install({ time: CLOCK });
      await page.goto(`http://localhost:${PORT}${PAGES[id][0]}`, { waitUntil: "load" });
      await settle(page);
      const path = join(baselineDir, shotName(id, vp));
      await page.screenshot({ ...SHOT, path, mask: [page.locator("[data-today]")] });
      console.log(`baseline ${path}`);
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
