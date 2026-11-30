import { defineConfig, devices } from "@playwright/test";

// Playwright against the real Worker: the OpenNext build served by `opennextjs-cloudflare preview`
// (wrangler dev under the hood) on :8787 (RD-17, pattern T/playwright.worker.config.ts).
// Projects:
//   e2e    — user-flow tests in tests/e2e
//   visual — pixel parity against the static-site baselines in tests/visual/baseline (R01-1)
// webServers: the preview on :8787 and the production simulation on :8788 (task 7.5, R06-1).
const PORT = 8787;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  outputDir: "test-results/artifacts",
  fullyParallel: false,
  workers: 2,
  forbidOnly: !!process.env["CI"],
  retries: 0,
  // Baselines come only from the static site (tests/visual/capture-baseline.ts), never from this app.
  updateSnapshots: "none",
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    {
      name: "e2e",
      testDir: "tests/e2e",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "visual",
      testDir: "tests/visual",
      testMatch: /parity\.spec\.ts$/,
      // Baselines are captured from the static site at 6ae98cd by tests/visual/capture-baseline.ts.
      // They are never regenerated from the Next app (no --update-snapshots against this project).
      snapshotPathTemplate: "{testDir}/baseline/{arg}{ext}",
      use: { browserName: "chromium", deviceScaleFactor: 1, reducedMotion: "reduce" },
    },
  ],
  webServer: [
    {
      // RD-47: the preview Worker always starts with a migrated local D1. Task 8.4: the parity proposal
      // fixture is seeded before the Worker starts (no concurrent writer).
      command:
        "npm run db:migrate:local && " +
        "CI=1 npx wrangler d1 execute DB --local --file tests/visual/fixtures/propuesta.sql && " +
        "npm run preview",
      url: `${baseURL}/es/`,
      reuseExistingServer: !process.env["CI"],
      timeout: 600_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      // Task 7.5 (backend-inquiry): production simulation for R06-1. The same OpenNext build as
      // :8787 (it waits for that server, which builds first), served by wrangler dev with
      // SITE_ENV=production so ACCESS_DEV_BYPASS=1 is inert. Its own persisted D1, migrated before
      // start, so two workerd processes never share one sqlite file. Access vars stay placeholders.
      command:
        `until curl -sf ${baseURL}/es/ >/dev/null; do sleep 2; done && ` +
        "CI=1 npx wrangler d1 migrations apply DB --local --persist-to .wrangler/state-prod-sim && " +
        "npx wrangler dev --port 8788 --inspector-port 9239 --persist-to .wrangler/state-prod-sim " +
        "--var SITE_ENV:production --var ACCESS_DEV_BYPASS:1 " +
        "--var 'ACCESS_TEAM_DOMAIN:[placeholder]' --var 'ACCESS_AUD:[placeholder]'",
      url: "http://localhost:8788/es/",
      reuseExistingServer: !process.env["CI"],
      timeout: 600_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
});
