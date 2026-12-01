import { getCloudflareContext } from "@opennextjs/cloudflare";
import { handleDisponibilidad } from "@/lib/server/disponibilidad";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";

// GET /api/disponibilidad — the public form's availability pre-check (task adm-2.8, design D-8).
// Thin wrapper over src/lib/server/disponibilidad.ts; the other methods are routed to the same core
// so they get its 405 JSON with the no-store / noindex headers (pattern of /api/solicitud).
export const dynamic = "force-dynamic";

async function handle(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    console.error(`disponibilidad: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  return handleDisponibilidad(req, env);
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
