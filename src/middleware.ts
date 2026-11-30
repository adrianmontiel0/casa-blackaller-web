// Root language negotiation (R02-1, OQ-9, OQ-27): only `/` runs here. Edge runtime middleware on
// OpenNext (proxy.ts is rejected: Node middleware is experimental on @opennextjs/cloudflare).
import { NextResponse, type NextRequest } from "next/server";
import { negotiateLocale } from "@/i18n/negotiate";
import { SECURITY_HEADERS } from "@/lib/server/security-headers";

export function middleware(request: NextRequest) {
  const locale = negotiateLocale(request.headers.get("accept-language"));
  // 307 keeps it temporary so the browser re-negotiates next time. Next's edge adapter needs an absolute
  // URL; OpenNext (normalizeLocationHeader) sends a same-origin one as the relative `/<lang>/` (R02-1).
  const response = NextResponse.redirect(new URL(`/${locale}/`, request.url), 307);
  response.headers.set("Vary", "Accept-Language");
  // R08-2: next.config.ts headers() does not reach this redirect; it gets the same security headers.
  for (const { key, value } of SECURITY_HEADERS) response.headers.set(key, value);
  return response;
}

export const config = { matcher: ["/"] };
