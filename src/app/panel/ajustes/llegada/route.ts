import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleAjustesLlegadaGuardar } from "@/lib/server/panel-ajustes";

// POST /panel/ajustes/llegada — the "cómo llegar" data: airport transfer times (home) and the house's
// private location, shown only on confirmed proposals (change como-llegar, design D-4, D-5). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-ajustes.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel ajustes llegada: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handleAjustesLlegadaGuardar(req, env, deps);
}
