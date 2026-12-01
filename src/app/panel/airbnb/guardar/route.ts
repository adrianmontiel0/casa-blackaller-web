import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleAirbnbGuardar } from "@/lib/server/panel-airbnb";

// POST /panel/airbnb/guardar — the Airbnb rating, review count, listing URL and badge switches
// (task adm-4.1; design D-7). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-airbnb.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel airbnb: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handleAirbnbGuardar(req, env, deps);
}
