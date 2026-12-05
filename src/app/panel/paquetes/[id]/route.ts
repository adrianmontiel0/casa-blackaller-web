import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handlePaquete } from "@/lib/server/panel-paquetes";

// POST /panel/paquetes/[id] edits a package (also Ocultar / Mostrar); DELETE removes it (change
// paquetes-panel, design D-2). Thin wrapper: the Access guard and the pipeline live in
// src/lib/server/panel-paquetes.ts.
export const dynamic = "force-dynamic";

async function core(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // Without a context there is no way to verify Access: fail closed.
    console.error(`panel paquetes: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  const deps = { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init) };
  return handlePaquete(req, id, env, deps);
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  return core(req, ctx);
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  return core(req, ctx);
}
