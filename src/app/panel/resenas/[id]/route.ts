import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleResena } from "@/lib/server/panel-resenas";

// POST /panel/resenas/[id] edits a review (then translates); DELETE removes it with its translations (task adm-3.3; design D-7). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-resenas.ts. The same fetch serves the Access certs and the Claude translation (D-9).
export const dynamic = "force-dynamic";

async function core(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel resenas: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handleResena(req, id, env, deps);
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  return core(req, ctx);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  return core(req, ctx);
}
