import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/server/http";
import { safeErrorSummary } from "@/lib/server/log";
import { handleStripeWebhook } from "@/lib/server/pago-stripe";

// POST /api/stripe/webhook — Stripe's signed notification (change pago-propuesta, design D-9). The
// only path that confirms a proposal from a card payment. Thin wrapper: verification, idempotency and
// the shared confirmation live in src/lib/server/pago-stripe.ts. Public by design (Stripe cannot pass
// Cloudflare Access): the HMAC signature is its authentication.
export const dynamic = "force-dynamic";

async function handle(req: Request): Promise<Response> {
  let env: CloudflareEnv;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch (err) {
    // 503 makes Stripe retry later.
    console.error(`stripe webhook: no Cloudflare context: ${safeErrorSummary(err)}`);
    return json(503, { error: "unavailable" });
  }
  return handleStripeWebhook(req, env, {});
}

export { handle as POST, handle as GET, handle as PUT, handle as PATCH, handle as DELETE };
