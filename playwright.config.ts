import { defineConfig, devices } from "@playwright/test";

// Playwright against the real Worker: the OpenNext build served by `opennextjs-cloudflare preview`
// (wrangler dev under the hood) on :8787 (RD-17, pattern T/playwright.worker.config.ts).
// Projects:
//   e2e    — user-flow tests in tests/e2e
//   visual — pixel parity against the static-site baselines in tests/visual/baseline (R01-1)
//   visual-propuesta — the approved proposal document against tests/visual/aprobadas (D-9)
//   visual-header — the owner-approved header (fixed bar, item 11, hamburger, item 12) against tests/visual/aprobadas
//   visual-reset — setup: clears leftover public reviews / Airbnb values before e2e and visual (D-15)
//   calendario-global, estado-publico — serial projects for whole-set / public state (D-15)
//   webkit — the empty-date-field check in Safari's engine (change ajustes-formularios-fechas D-12)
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
      // Admin panel (design D-15 item 2): specs that mutate whole-set / singleton state live in their
      // own serial project that starts after e2e has finished.
      testIgnore: ["calendario-global/**", "estado-publico/**", "webkit/**"],
      // Task adm-6.5 (design D-15): home.spec, no-hardcoded-text and a11y assert EMPTY public data.
      dependencies: ["visual-reset"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      // Task adm-2.5 (design D-15 item 2): every spec that regenerates the export token, stores or
      // clears the import URL, runs a sync, or writes prod-sim ajustes. workers: 1 + serial files, and
      // it depends on e2e, so no e2e spec sees a regenerated token, a wiped Airbnb set or an ajustes
      // write on :8788 while its D1 snapshots run.
      name: "calendario-global",
      testDir: "tests/e2e/calendario-global",
      workers: 1,
      dependencies: ["e2e"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      // Task adm-6.5 (design D-15): the scoped public-state reset (visible reviews and their
      // translations, Airbnb columns only WHERE one is set) as its own setup project, so an aborted
      // estado-publico run cannot poison the parity shots or the empty-data e2e specs.
      name: "visual-reset",
      testDir: "tests/visual",
      testMatch: /reset-estado-publico\.setup\.ts$/,
    },
    {
      // Task adm-6.5 (design D-15): R10/R11 flows that make reviews, rating, URL or badges public.
      // workers: 1 runs its files one after the other; after e2e and visual, which need empty data.
      name: "estado-publico",
      testDir: "tests/e2e/estado-publico",
      workers: 1,
      dependencies: ["e2e", "visual"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      // Change ajustes-formularios-fechas (task 4.1, design D-12, RD-F13): Safari's engine, where the
      // native date control painted a phantom date in an empty field. One read-only spec; needs
      // `npx playwright install webkit` once (README).
      name: "webkit",
      testDir: "tests/e2e/webkit",
      dependencies: ["visual-reset"],
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "visual",
      testDir: "tests/visual",
      testMatch: /parity\.spec\.ts$/,
      dependencies: ["visual-reset"],
      // Baselines are captured from the static site at 6ae98cd by tests/visual/capture-baseline.ts.
      // They are never regenerated from the Next app (no --update-snapshots against this project).
      snapshotPathTemplate: "{testDir}/baseline/{arg}{ext}",
      use: { browserName: "chromium", deviceScaleFactor: 1, reducedMotion: "reduce" },
    },
    {
      // Change propuesta-documento-anticipo (task 5.2, design D-9): the proposal document as the owner
      // approved it (gate 4.6). Unlike `visual`, its baselines come from this app: captured ONCE with
      // `npx playwright test --project=visual-propuesta --update-snapshots`, then compared.
      name: "visual-propuesta",
      testDir: "tests/visual",
      testMatch: /propuesta-documento\.spec\.ts$/,
      dependencies: ["visual-reset"],
      snapshotPathTemplate: "{testDir}/aprobadas/{arg}{ext}",
      use: { browserName: "chromium", deviceScaleFactor: 1, reducedMotion: "reduce" },
    },
    {
      // Change header-fijo-contraste-nombres (task 3.3, design D-13 step 3, D-16, D-17): the header as
      // the owner approved it at gate 2.2 (.architect-team/approvals/cb5hdr-header.json): the home
      // shots that left the static parity matrix, the solid bar of home and reservar, the menu open
      // over a scrolled home and the hamburger icon. Baselines come from this app: captured ONCE with
      // `npx playwright test --project=visual-header --update-snapshots`, then compared.
      name: "visual-header",
      testDir: "tests/visual",
      testMatch: /header-aprobado\.spec\.ts$/,
      dependencies: ["visual-reset"],
      snapshotPathTemplate: "{testDir}/aprobadas/{arg}{ext}",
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
        // --test-scheduled (task adm-2.3, design D-4): GET /__scheduled runs the Worker's real
        // `scheduled` export (calendario-global/scheduled-prod-sim.spec.ts).
        "npx wrangler dev --port 8788 --inspector-port 9239 --persist-to .wrangler/state-prod-sim --test-scheduled " +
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
