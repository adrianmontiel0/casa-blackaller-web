import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleSolicitud } from "@/lib/server/solicitud";

// POST /api/solicitud — the only public write endpoint (R05; RD-12 extends
// T/src/app/api/reservas/route.ts). Thin wrapper: the bindings and secrets come from OpenNext; the
// pipeline lives in src/lib/server/solicitud.ts. The other methods are routed to the same handler
// so they get its 405 JSON with the no-store / noindex headers.
export const dynamic = "force-dynamic";

async function handle(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    console.error(`solicitud: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  return handleSolicitud(req, env, { fetch: (input, init) => fetch(input, init) });
}

export { handle as POST, handle as GET, handle as PUT, handle as PATCH, handle as DELETE };
