// @not-prod-safe — writes ajustes.ical_import_url and the sync_* columns of the :8788 prod-sim D1 (reset to NULL before and after); the only :8788 ajustes writer (design D-15).
// The Worker's real `scheduled` export (task adm-2.3; design D-4): the production simulation runs with
// `wrangler dev --test-scheduled`, so GET /__scheduled invokes src/worker.ts `scheduled`, which runs
// handleScheduled through ctx.waitUntil with the real env and fetch. Serial calendario-global project:
// it runs after every e2e spec, so the :8788 denial snapshots never see these writes.
import { expect, test } from "@playwright/test";
import { PROD, queryProdSim } from "../integration/support";

test.describe.configure({ mode: "serial" });

const RESET =
  "UPDATE ajustes SET ical_import_url = NULL, sync_ultima_en = NULL, sync_ultimo_resultado = NULL, sync_ultimo_detalle = NULL, sync_ultimos_eventos = NULL WHERE id = 1";
const sync = () =>
  queryProdSim("SELECT sync_ultima_en, sync_ultimo_resultado, sync_ultimo_detalle, sync_ultimos_eventos FROM ajustes WHERE id = 1")[0];
const airbnbCount = () => Number(queryProdSim("SELECT COUNT(*) AS n FROM bloqueos WHERE origen = 'airbnb'")[0]?.["n"]);
/** Passes the production host rule of design D-5; nothing accepts connections on port 1. */
const URL_SIN_SERVIDOR = "https://www.airbnb.com:1/calendar/ical/0.ics";

test.beforeAll(() => {
  // .wrangler/state-prod-sim persists across runs and the server may be reused: start clean.
  queryProdSim(RESET);
});
test.afterAll(() => {
  queryProdSim(RESET);
});

test("with no URL stored, the scheduled run records nothing", async ({ request }) => {
  const res = await request.get(`${PROD}/__scheduled?cron=0+*+*+*+*`);
  expect(res.status()).toBe(200);
  // The sync runs in ctx.waitUntil; with no URL it returns sin_url without writing. Give it time to
  // have written if it (wrongly) were going to, then assert nothing was recorded.
  await expect
    .poll(() => sync(), { timeout: 5_000, intervals: [1_000, 1_000, 1_000, 1_000] })
    .toEqual({ sync_ultima_en: null, sync_ultimo_resultado: null, sync_ultimo_detalle: null, sync_ultimos_eventos: null });
  await new Promise((r) => setTimeout(r, 2_000));
  expect(sync()).toEqual({ sync_ultima_en: null, sync_ultimo_resultado: null, sync_ultimo_detalle: null, sync_ultimos_eventos: null });
});

test("with an Airbnb-host URL nobody answers on, the scheduled run records error network|timeout and changes no block", async ({ request }) => {
  test.setTimeout(60_000);
  const antes = airbnbCount();
  queryProdSim(`UPDATE ajustes SET ical_import_url = '${URL_SIN_SERVIDOR}' WHERE id = 1`);
  const res = await request.get(`${PROD}/__scheduled?cron=0+*+*+*+*`);
  expect(res.status()).toBe(200);
  await expect.poll(() => sync()?.["sync_ultimo_resultado"], { timeout: 30_000 }).toBe("error");
  expect(String(sync()?.["sync_ultimo_detalle"])).toMatch(/^(network|timeout)$/);
  expect(String(sync()?.["sync_ultima_en"])).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  expect(airbnbCount()).toBe(antes);
});
