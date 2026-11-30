import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handlePropuestaCreate } from "@/lib/server/panel-propuestas";

// POST /panel/propuestas/crear — create a proposal (task 8.2; RD-48 moved it out of the list page segment). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-propuestas.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel propuestas: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handlePropuestaCreate(req, env, deps);
}
