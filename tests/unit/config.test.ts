// @prod-safe — reads configuration files only.
// deploy-security-docs "Wrangler environments and OpenNext scripts" (task 9.1, RD-13): wrangler.jsonc
// parsed by wrangler itself, per environment, plus the package scripts and the build env files.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { unstable_readConfig } from "wrangler";
import nextConfig from "../../next.config";
import { SECURITY_HEADERS } from "@/lib/server/security-headers";
import { middleware } from "@/middleware";

const ROOT = path.resolve(import.meta.dirname, "../..");
const CONFIG = path.join(ROOT, "wrangler.jsonc");
const VAR_NAMES = ["SITE_ENV", "OWNER_EMAIL", "FROM_EMAIL", "FROM_NAME", "NEXT_PUBLIC_SITE_URL", "ACCESS_TEAM_DOMAIN", "ACCESS_AUD", "ANTHROPIC_MODEL"];
const SECRETS = ["TURNSTILE_SECRET", "RESEND_API_KEY", "ANTHROPIC_API_KEY"];
const read = (env?: "preview" | "production") => unstable_readConfig({ config: CONFIG, ...(env ? { env } : {}) }, { hideWarnings: true });
const scripts = (JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;
const envFile = (name: string) => Object.fromEntries(
  readFileSync(path.join(ROOT, name), "utf8")
    .split("\n")
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);

describe.each([
  ["top level", undefined, "development"],
  ["preview", "preview", "preview"],
  ["production", "production", "production"],
] as const)("wrangler.jsonc %s", (_label, env, siteEnv) => {
  const c = read(env);
  const vars = c.vars as Record<string, unknown>;

  it("runs the custom entry (wrapping the OpenNext worker) with ASSETS and the compatibility flags", () => {
    // adm-2.3 (design D-4): src/worker.ts wraps .open-next/worker.js and adds `scheduled`.
    expect(c.main).toMatch(/src\/worker\.ts$/);
    expect(c.assets?.binding).toBe("ASSETS");
    expect(c.compatibility_flags).toEqual(expect.arrayContaining(["nodejs_compat", "global_fetch_strictly_public"]));
  });

  it("declares the hourly Cron Trigger (inherited top-level triggers, adm-2.3)", () => {
    expect(c.triggers?.crons).toEqual(["0 * * * *"]);
  });

  it("binds D1 DB with the migrations folder and R2 MEDIA", () => {
    const db = c.d1_databases.find((d: { binding: string }) => d.binding === "DB");
    expect(db?.migrations_dir).toBe("migrations");
    // Each value is a [placeholder] until its Cloudflare resource exists (preview: created 2026-12-02).
    expect(db?.database_id).toMatch(/^(\[placeholder\]|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/);
    expect(c.r2_buckets.some((b: { binding: string; bucket_name?: string }) => b.binding === "MEDIA" && !!b.bucket_name)).toBe(true);
  });

  it("declares every var, SITE_ENV explicitly, and no secret or dev bypass", () => {
    for (const name of VAR_NAMES) expect(typeof vars[name] === "string" && (vars[name] as string).length > 0, name).toBe(true);
    expect(vars["SITE_ENV"]).toBe(siteEnv);
    // Admin panel (task adm-1.6, design D-14): the translation model is a var in every block (vars are
    // not inherited); its key is a secret (`wrangler secret put ANTHROPIC_API_KEY`), never a var.
    expect(vars["ANTHROPIC_MODEL"]).toBe("claude-sonnet-5-5");
    expect(vars).not.toHaveProperty("ANTHROPIC_API_KEY");
    expect(vars).not.toHaveProperty("ACCESS_DEV_BYPASS");
    for (const s of SECRETS) expect(vars).not.toHaveProperty(s);
  });
});

describe("deployed environments", () => {
  const top = read();
  for (const env of ["preview", "production"] as const) {
    const c = read(env);
    const vars = c.vars as Record<string, string>;
    it(`${env}: own worker and database, placeholders or real Cloudflare values`, () => {
      expect(c.name).not.toBe(env === "preview" ? read("production").name : undefined);
      expect(c.d1_databases[0]?.database_name).toBeTruthy();
      // The reserved .invalid placeholder until the environment has an address (preview: its workers.dev URL).
      expect(new URL(vars["NEXT_PUBLIC_SITE_URL"]!).hostname).toMatch(env === "preview" ? /(\.invalid|\.workers\.dev)$/ : /\.invalid$/);
      expect(vars["FROM_EMAIL"]).toBe("[placeholder]");
      // Access: a [placeholder] until the environment's Access application exists, then its real values.
      expect(vars["ACCESS_TEAM_DOMAIN"]).toMatch(/^(\[placeholder\]|[a-z0-9-]+\.cloudflareaccess\.com)$/);
      expect(vars["ACCESS_AUD"]).toMatch(/^(\[placeholder\]|[0-9a-f]{64})$/);
      expect(vars["OWNER_EMAIL"]).toMatch(/^(\[placeholder\]|[^@\s]+@resend\.dev)$/);
      expect(c.routes ?? []).toEqual([]);
      expect(c.account_id).toBeUndefined();
    });
  }
  it("preview and production use different workers and databases", () => {
    const p = read("preview");
    const prod = read("production");
    expect(p.name).not.toBe(prod.name);
    expect(p.d1_databases[0]?.database_name).not.toBe(prod.d1_databases[0]?.database_name);
    expect(top.name).toBeTruthy();
  });
  it("never mentions the dev bypass or a secret in wrangler.jsonc", () => {
    const raw = readFileSync(CONFIG, "utf8").replace(/\/\/.*$/gm, "");
    expect(raw).not.toMatch(/ACCESS_DEV_BYPASS|TURNSTILE_SECRET|RESEND_API_KEY|ANTHROPIC_API_KEY/);
  });
});

describe("package scripts", () => {
  it("builds preview and production with their env files and deploys per environment", () => {
    expect(scripts["preview"]).toMatch(/--env-file=\.env\.preview .*opennextjs-cloudflare build && opennextjs-cloudflare preview/);
    expect(scripts["deploy"]).toMatch(/--env-file=\.env\.production .*opennextjs-cloudflare build && opennextjs-cloudflare deploy --env production$/);
    expect(scripts["deploy:preview"]).toMatch(/--env-file=\.env\.preview .*opennextjs-cloudflare build && opennextjs-cloudflare deploy --env preview$/);
  });
  it("runs the README check with the unit tests, and the Playwright suite", () => {
    expect(scripts["test"]).toBe("vitest run && node scripts/check-readme-env.ts");
    expect(scripts["test:e2e"]).toMatch(/^playwright test/);
    expect(scripts["db:generate"]).toBeTruthy();
    expect(scripts["db:migrate:local"]).toBe("wrangler d1 migrations apply DB --local");
  });
});

describe("build env files", () => {
  it(".dev.vars.example declares an empty ANTHROPIC_API_KEY (task adm-1.6)", () => {
    expect(envFile(".dev.vars.example")["ANTHROPIC_API_KEY"]).toBe("");
  });
  it(".env.preview carries the Turnstile test site key and no secret", () => {
    const e = envFile(".env.preview");
    expect(e["NEXT_PUBLIC_TURNSTILE_SITE_KEY"]).toBe("1x00000000000000000000AA");
    for (const s of SECRETS) expect(e).not.toHaveProperty(s);
  });
  it(".env.production.example documents the production key as a placeholder", () => {
    expect(existsSync(path.join(ROOT, ".env.production.example"))).toBe(true);
    const e = envFile(".env.production.example");
    expect(e["NEXT_PUBLIC_TURNSTILE_SITE_KEY"]).toBe("[placeholder]");
    for (const s of SECRETS) expect(e).not.toHaveProperty(s);
  });
});

describe("security headers: one source for pages, API and the root redirect (9.2)", () => {
  it("next.config.ts applies exactly SECURITY_HEADERS to every path", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    expect(rules.find((r) => r.source === "/:path*")?.headers).toEqual(SECURITY_HEADERS);
    expect(SECURITY_HEADERS.map((h) => h.key)).toEqual([
      "Content-Security-Policy",
      "Referrer-Policy",
      "X-Content-Type-Options",
      "Permissions-Policy",
    ]);
  });

  it("private surfaces carry X-Robots-Tag noindex, the .ics export included (adm-2.5, design D-6)", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const noindex = rules.filter((r) => r.headers.some((h) => h.key === "X-Robots-Tag" && h.value === "noindex")).map((r) => r.source);
    expect(noindex).toEqual(["/:lang/gracias", "/:lang/p/:slug*", "/panel", "/panel/:path*", "/api/:path*", "/calendario/:path*"]);
  });

  it("the middleware's 307 from / carries the same headers", () => {
    const res = middleware(new NextRequest("http://localhost:8787/", { headers: { "accept-language": "de-DE,de;q=0.9" } }));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toMatch(/\/de\/$/);
    expect(res.headers.get("vary")).toBe("Accept-Language");
    for (const { key, value } of SECURITY_HEADERS) expect(res.headers.get(key), key).toBe(value);
  });
});
