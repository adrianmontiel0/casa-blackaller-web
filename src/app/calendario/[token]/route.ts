import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleCalendarioExport } from "@/lib/server/calendario-export";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";

// GET /calendario/<token>.ics — the token-protected iCalendar export Airbnb imports (task adm-2.5,
// design D-6). A static top-level segment (`[lang]` has dynamicParams = false). GET only; no Access
// guard (Airbnb calls it without a JWT); not in the sitemap. Thin wrapper over
// src/lib/server/calendario-export.ts. noindex also comes from the next.config.ts source /calendario/:path*.
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }): Promise<Response> {
  const { token } = await ctx.params;
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    console.error(`calendario export: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  return handleCalendarioExport(token, env);
}
