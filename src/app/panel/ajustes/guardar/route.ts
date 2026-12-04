import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleAjustesPagoGuardar } from "@/lib/server/panel-ajustes";

// POST /panel/ajustes/guardar — the payment data shown in the proposals' "forma de pago" section
// (Run 4 item 8, design D-2, D-3). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-ajustes.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel ajustes: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handleAjustesPagoGuardar(req, env, deps);
}
