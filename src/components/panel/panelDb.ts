import { getDb, type Db } from "@/db/client";

/** The fixed log line for a missing D1 binding: no request data, no ids, no personal data. */
export const MISSING_DB_LOG = "panel: D1 binding DB is not configured; showing the unavailable screen";

/**
 * The panel's database, or null when the Worker has no `DB` binding (a misconfigured environment).
 * The pages render <PanelUnavailable /> on null instead of crashing on an undefined binding.
 */
export function panelDb(env: { DB?: D1Database }): Db | null {
  if (env.DB) return getDb(env.DB);
  console.error(MISSING_DB_LOG);
  return null;
}
