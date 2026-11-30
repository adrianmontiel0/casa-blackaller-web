// Security headers (RD-20, OQ-19, R08-2): the single source for every HTML and API response
// (next.config.ts headers()) and for the root language redirect (src/middleware.ts), which Next's
// headers() does not reach. Static CSP: 'unsafe-inline' scripts and styles (statically rendered
// pages, Next's inline bootstrap, the inlined next/font CSS of RD-41) plus Cloudflare Turnstile
// (script, iframe, siteverify). Fonts are self-hosted by next/font, so no Google origin.
// Pure constants: safe in next.config.ts, the edge middleware and tests.

const TURNSTILE = "https://challenges.cloudflare.com";

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${TURNSTILE}`,
  `frame-src ${TURNSTILE}`,
  `connect-src 'self' ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];
