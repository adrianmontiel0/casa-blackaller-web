import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleEstadoPost } from "@/lib/server/panel-solicitudes";

// POST /panel/solicitudes/[id]/estado — the detail page's status form (R06, task 7.2). Thin
// wrapper: the Access guard and the pipeline live in src/lib/server/panel-solicitudes.ts.
export const dynamic = "force-dynamic";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel estado: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  return handleEstadoPost(req, id, env, { fetch: (input, init) => fetch(input, init) });
}
