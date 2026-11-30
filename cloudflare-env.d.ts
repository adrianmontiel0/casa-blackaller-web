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

  /** The R2 surface the project may use (MEDIA is prepared, not used yet). */
  interface R2Bucket {
    get(key: string): Promise<unknown>;
    put(key: string, value: ArrayBuffer | ReadableStream | string): Promise<unknown>;
    delete(key: string): Promise<void>;
  }

  interface CloudflareEnv {
    /** R2 bucket for client media (video, room photos); prepared, unused (R08). */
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
  }
}

export {};
