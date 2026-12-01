import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleResenaCrear } from "@/lib/server/panel-resenas";

// POST /panel/resenas/crear — create a review, then translate it (task adm-3.3; design D-7). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-resenas.ts. The same fetch serves the Access certs and the Claude translation (D-9).
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel resenas: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handleResenaCrear(req, env, deps);
}
