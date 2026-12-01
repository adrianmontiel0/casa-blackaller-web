import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleBloqueoCrear } from "@/lib/server/panel-calendario";

// POST /panel/calendario/bloqueos — create a manual block (task adm-2.4, design D-7). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-calendario.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel calendario: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handleBloqueoCrear(req, env, deps);
}
