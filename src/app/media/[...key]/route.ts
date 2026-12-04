import { getCloudflareContext } from "@opennextjs/cloudflare";
import { servirMedio } from "@/lib/server/medios";

// GET /media/<id>/<n>.<ext> — the owner's photo and video derivatives from the R2 bucket MEDIA
// (change medios-la-casa, design D-2). A static top-level segment beside [lang]; thin wrapper over
// src/lib/server/medios.ts (key validation, 404 never cached, immutable caching, ETag, byte ranges).
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ key: string[] }> };

async function responder(request: Request, ctx: Ctx): Promise<Response> {
  const { key } = await ctx.params;
  let env: CloudflareEnv | undefined;
  try {
    env = (await getCloudflareContext({ async: true })).env;
  } catch {
    env = undefined;
  }
  return servirMedio(`media/${key.join("/")}`, request, env?.MEDIA);
}

export const GET = responder;
export const HEAD = responder;
