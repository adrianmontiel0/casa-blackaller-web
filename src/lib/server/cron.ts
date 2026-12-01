import { sincronizarAirbnb, type ResultadoSincronizacion, type SyncDeps } from "./calendario-sync";
import { safeErrorSummary } from "./log";

// The hourly Cron Trigger's core (design D-4; wrangler.jsonc `triggers.crons: ["0 * * * *"]`). The
// custom entry src/worker.ts calls it from `scheduled` through `ctx.waitUntil`. There is no OpenNext
// request context on this path, so `env` and `deps.fetch` arrive explicitly. It runs the same sync as
// "Sincronizar ahora"; `sin_url` (no URL stored: nothing to do, nothing recorded) and `descartado`
// (the URL changed while fetching) are ignored. It never throws: a scheduled failure is logged
// (never the URL, whose `?s=` part is a secret) and the failure itself is what the sync records.

export type CronEnv = Pick<CloudflareEnv, "DB" | "SITE_ENV">;

export async function handleScheduled(_controller: ScheduledController, env: CronEnv, deps: SyncDeps): Promise<void> {
  if (!env.DB) {
    console.error("cron: no DB binding, sync skipped");
    return;
  }
  let r: ResultadoSincronizacion;
  try {
    r = await sincronizarAirbnb({ DB: env.DB, SITE_ENV: env.SITE_ENV }, deps);
  } catch (err) {
    console.error(`cron: sync failed: ${safeErrorSummary(err)}`);
    return;
  }
  if (r.resultado === "error") console.error(`cron: sync recorded error ${r.detalle}`);
}
