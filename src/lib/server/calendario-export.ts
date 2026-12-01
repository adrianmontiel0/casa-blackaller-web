import { getAjustes } from "@/db/ajustes";
import { exportables } from "@/db/bloqueos";
import { escribirIcal } from "@/lib/calendario/ical";
import { json } from "./http";
import { withDb } from "./panel-http";

// GET /calendario/<token>.ics (task adm-2.5; design D-6, AD-15): the export Airbnb imports. Public
// (Airbnb calls it without an Access JWT), protected only by the random token. The param must match
// TOKEN_ICS_RE, else 404; the token must equal ajustes.ical_export_token, else 404 (no calendar data
// either way). Only manual and proposal blocks are exported, never Airbnb's (no echo, R09), and only
// id + range reach the writer (no note, name, group or proposal data). The token is never logged.

export const TOKEN_ICS_RE = /^([A-Za-z0-9_-]{32,64})\.ics$/;

export const ICS_HEADERS = {
  "Content-Type": "text/calendar; charset=utf-8",
  "Cache-Control": "private, max-age=0, no-store",
  "X-Robots-Tag": "noindex",
} as const;

/** Length-independent comparison so the response time does not reveal a matching prefix. */
function iguales(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

const noEncontrado = () => json(404, { error: "not_found" });

export async function handleCalendarioExport(rawToken: string, env: Pick<CloudflareEnv, "DB">, now: () => Date = () => new Date()): Promise<Response> {
  const m = TOKEN_ICS_RE.exec(rawToken);
  if (!m) return noEncontrado();
  const token = m[1]!;
  return withDb(
    env,
    async (db) => {
      const ajustes = await getAjustes(db);
      if (!iguales(token, ajustes.ical_export_token)) return noEncontrado();
      const bloques = await exportables(db);
      return new Response(escribirIcal(bloques, { dtstamp: now() }), { status: 200, headers: ICS_HEADERS });
    },
    "calendario export",
  );
}
