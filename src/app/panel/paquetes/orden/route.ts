import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handlePaquetesOrden } from "@/lib/server/panel-paquetes";

// POST /panel/paquetes/orden — store the order of one world's packages (change paquetes-panel, design D-2). Thin wrapper: the Access
// guard and the pipeline live in src/lib/server/panel-paquetes.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel paquetes: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handlePaquetesOrden(req, env, deps);
}
