import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/server/security-headers";

// Casa Blackaller v2 (openspec casa-blackaller-v2-nextjs).
// - images.unoptimized: <img> output stays identical to the static site (RD-19, pattern T/next.config.ts).
// - trailing slashes: the language root is served at `/<lang>/` (the R01/R02 form: `GET /es/` 200,
//   `Location: /<lang>/`) through a rewrite instead of Next's default 308 to `/<lang>` (that hop cost
//   ~610 ms of the R01-9 mobile LCP). Deeper paths keep the canonical no-slash form via a 308.
// - authInterrupts: unauthorized()/forbidden() for the /panel Access guard (design Risks, group 7).
const nextConfig: NextConfig = {
  images: { unoptimized: true },
  // RD-44: `next build` type-checks tsconfig.build.json (no tests/ or scripts/); `tsc --noEmit` on
  // tsconfig.json remains the full gate.
  typescript: { tsconfigPath: "tsconfig.build.json" },
  // Keep `next dev` from writing an AGENTS.md into the repo.
  agentRules: false,
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [{ source: "/:lang/:rest+/", destination: "/:lang/:rest+", permanent: true }];
  },
  // OQ-21 / RD-19: private surfaces are never indexed, whatever their HTML says.
  // RD-20 / OQ-19 (task 9.2, R08-2): security headers on every HTML and API response, from the
  // single source src/lib/server/security-headers.ts (also used by the root redirect in
  // src/middleware.ts). Long caching of static files: public/_headers.
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex" }];
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/:lang/gracias", headers: noindex },
      { source: "/:lang/p/:slug*", headers: noindex },
      { source: "/panel", headers: noindex },
      { source: "/panel/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
      // Admin panel (task adm-2.5, design D-6): the token-protected .ics export is never indexed (its
      // handler also sets X-Robots-Tag; this keeps any other response under /calendario covered).
      { source: "/calendario/:path*", headers: noindex },
    ];
  },
  async rewrites() {
    return { beforeFiles: [{ source: "/:lang/", destination: "/:lang" }], afterFiles: [], fallback: [] };
  },
  experimental: {
    authInterrupts: true,
    // R01-9: Next's own CSS (next/font @font-face + font-map.css, ~1.5 KB) is inlined instead of a
    // second render-blocking request; styles.css stays a linked, byte-identical file (RD-1).
    inlineCss: true,
  },
};

export default nextConfig;
