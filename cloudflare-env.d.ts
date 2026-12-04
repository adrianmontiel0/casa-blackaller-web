// Bindings, vars and secrets this Worker uses, merged into OpenNext's global CloudflareEnv (RD-14,
// design "Environment variables"). All optional at the type level: the inquiry handler answers 503
// `unavailable` when DB or a required secret is missing (OQ-15). Secrets (TURNSTILE_SECRET,
// RESEND_API_KEY) go through `wrangler secret put`, or `.dev.vars` locally; never the repo.
//
// The project does not depend on @cloudflare/workers-types, so the D1 surface the code calls
// directly (tests and raw statements) is declared here. Drizzle wraps the full runtime binding.
declare global {
  interface D1Result<T = Record<string, unknown>> {
    results: T[];
    success: boolean;
    meta: Record<string, unknown>;
  }
  interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement;
    first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
    run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
    all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
    raw<T = unknown[]>(): Promise<T[]>;
  }
  interface D1Database {
    prepare(query: string): D1PreparedStatement;
    batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
    exec(query: string): Promise<{ count: number; duration: number }>;
  }

  /** The R2 surface the project uses: MEDIA serves the owner's photo and video derivatives (change medios-la-casa). */
  interface R2Range {
    offset?: number;
    length?: number;
    suffix?: number;
  }
  interface R2Object {
    key: string;
    size: number;
    httpEtag: string;
    httpMetadata?: { contentType?: string; cacheControl?: string };
    /** The byte range served when the get asked for one. */
    range?: R2Range;
  }
  interface R2ObjectBody extends R2Object {
    body: ReadableStream;
  }
  interface R2Bucket {
    /** `range` takes the request's headers (its Range header) or an explicit range. */
    get(key: string, options?: { range?: Headers | R2Range }): Promise<R2ObjectBody | null>;
    head(key: string): Promise<R2Object | null>;
    put(key: string, value: ArrayBuffer | ReadableStream | string, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
    delete(key: string): Promise<void>;
  }

  interface CloudflareEnv {
    /** R2 bucket with the owner's media derivatives (photos and video), served by /media/[...key] (change medios-la-casa). */
    MEDIA?: R2Bucket;
    /** D1 database with the solicitudes / propuestas tables (migrations/). */
    DB?: D1Database;
    /** development | preview | production. */
    SITE_ENV?: string;
    /** Turnstile secret (secret). Dev/test: Cloudflare's always-pass test secret. */
    TURNSTILE_SECRET?: string;
    /** Resend API key (secret). Unset outside production → mail recorder, `mock_testing_authorized`. */
    RESEND_API_KEY?: string;
    /** Owner notification recipient (var). */
    OWNER_EMAIL?: string;
    /** Sender address (var); client-pending, `[placeholder]` until the Resend domain exists (OQ-28). */
    FROM_EMAIL?: string;
    /** Sender display name (var). */
    FROM_NAME?: string;
    /** Cloudflare Access team domain, e.g. `<team>.cloudflareaccess.com` (var; [placeholder] until the account exists). */
    ACCESS_TEAM_DOMAIN?: string;
    /** Application audience tag of the Access app protecting /panel (var). */
    ACCESS_AUD?: string;
    /** "1" skips the Access check, only outside production (local dev and tests). */
    ACCESS_DEV_BYPASS?: string;
    /** Absolute site origin (var + build-time), the single source for email links (OQ-17). */
    NEXT_PUBLIC_SITE_URL?: string;
    /**
     * Anthropic API key for review translation (secret, `wrangler secret put ANTHROPIC_API_KEY`, or
     * .dev.vars locally). Unset → translations stay `pendiente` (design D-9).
     */
    ANTHROPIC_API_KEY?: string;
    /** Claude model for review translation (var; default `claude-sonnet-5-5`, design D-9/D-14). */
    ANTHROPIC_MODEL?: string;
    /**
     * Stripe secret key, test mode until the owner says otherwise (secret, Run 4 item 8, design D-10).
     * With STRIPE_WEBHOOK_SECRET it turns on the proposal's card button (`stripeConfigurado`).
     */
    STRIPE_SECRET_KEY?: string;
    /**
     * Signing secret (`whsec_…`) of the Stripe webhook endpoint /api/stripe/webhook (secret,
     * `wrangler secret put STRIPE_WEBHOOK_SECRET --env <env>`, design D-9). No publishable key is
     * needed: Checkout is a server-created session and a redirect.
     */
    STRIPE_WEBHOOK_SECRET?: string;
    /**
     * Stripe API origin override for the Playwright stand-in of api.stripe.com (change pago-propuesta).
     * Honoured only with SITE_ENV=development (src/lib/server/stripe.ts); never set it in wrangler.jsonc.
     */
    STRIPE_API_BASE?: string;
  }

  // Minimal Workers types for the custom entry's `scheduled` handler (src/worker.ts, design D-4):
  // the project does not depend on @cloudflare/workers-types (INTEGRATION_MAP 0.12).
  interface ScheduledController {
    readonly scheduledTime: number;
    readonly cron: string;
    noRetry(): void;
  }
  interface ExecutionContext {
    waitUntil(promise: Promise<unknown>): void;
    passThroughOnException(): void;
  }
}

export {};
