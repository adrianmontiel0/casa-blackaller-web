import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handlePropuestaActiva } from "@/lib/server/panel-propuestas";

// POST /panel/propuestas/[id]/activa — deactivate / reactivate (task 8.2). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-propuestas.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel propuestas: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handlePropuestaActiva(req, id, env, deps);
}
