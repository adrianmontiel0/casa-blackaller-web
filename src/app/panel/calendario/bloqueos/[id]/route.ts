import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleBloqueo } from "@/lib/server/panel-calendario";

// POST (edit) / DELETE /panel/calendario/bloqueos/[id] (task adm-2.4, design D-7). Both exports enter
// the same core through the guard-first preamble; the core branches on the method afterwards.
export const dynamic = "force-dynamic";

async function handle(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel calendario: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handleBloqueo(req, id, env, deps);
}

export { handle as POST, handle as DELETE };
