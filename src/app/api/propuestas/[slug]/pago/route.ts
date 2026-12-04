import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handlePagoCheckout } from "@/lib/server/pago-stripe";

// POST /api/propuestas/[slug]/pago — "Pagar anticipo con tarjeta" (change pago-propuesta, design
// D-10). Thin wrapper like /api/solicitud: the pipeline lives in src/lib/server/pago-stripe.ts. The
// other methods reach the same handler for its 405.
export const dynamic = "force-dynamic";

async function handle(req: Request, ctx: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await ctx.params;
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    console.error(`pago: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  return handlePagoCheckout(req, slug, env, { fetch: (input, init) => fetch(input, init) });
}

export { handle as POST, handle as GET, handle as PUT, handle as PATCH, handle as DELETE };
