import { SITE_URL } from "@/lib/seo";

// Environment of the inquiry handler (OQ-6, OQ-15, design "Environment variables"). A missing
// binding or secret makes the endpoint answer 503 `unavailable` before any effect.

export type SolicitudEnv = Pick<
  CloudflareEnv,
  "DB" | "TURNSTILE_SECRET" | "RESEND_API_KEY" | "OWNER_EMAIL" | "FROM_EMAIL" | "FROM_NAME" | "SITE_ENV" | "NEXT_PUBLIC_SITE_URL"
>;

export type ReadyEnv = {
  db: D1Database;
  turnstileSecret: string;
  /** Absent outside production → mail recorder (`mock_testing_authorized`). */
  resendApiKey: string | undefined;
  ownerEmail: string;
  fromEmail: string;
  fromName: string;
  siteEnv: string;
  /** Absolute origin, no trailing slash (OQ-17). */
  siteUrl: string;
};

/** Absolute site origin without a trailing slash (OQ-17): the env var, else the seo.ts default. */
export const siteUrlOf = (env: Pick<CloudflareEnv, "NEXT_PUBLIC_SITE_URL">) =>
  (env.NEXT_PUBLIC_SITE_URL || SITE_URL).replace(/\/+$/, "");

/** The brand name is the sender name unless FROM_NAME says otherwise. */
const DEFAULT_FROM_NAME = "Casa Blackaller";

/** Environments where the mail recorder may stand in for Resend (P-07). Anything else, including
 *  an unset SITE_ENV, is treated as production: fail closed. */
export const NON_PRODUCTION_ENVS: readonly string[] = ["development", "preview"];
export const isNonProduction = (siteEnv: string | undefined) => siteEnv !== undefined && NON_PRODUCTION_ENVS.includes(siteEnv);

export function readSolicitudEnv(env: SolicitudEnv): ReadyEnv | null {
  const siteEnv = env.SITE_ENV || "production";
  if (!env.DB || !env.TURNSTILE_SECRET || !env.OWNER_EMAIL || !env.FROM_EMAIL) return null;
  if (!isNonProduction(siteEnv) && !env.RESEND_API_KEY) return null;
  return {
    db: env.DB,
    turnstileSecret: env.TURNSTILE_SECRET,
    resendApiKey: env.RESEND_API_KEY || undefined,
    ownerEmail: env.OWNER_EMAIL,
    fromEmail: env.FROM_EMAIL,
    fromName: env.FROM_NAME || DEFAULT_FROM_NAME,
    siteEnv,
    siteUrl: siteUrlOf(env),
  };
}
