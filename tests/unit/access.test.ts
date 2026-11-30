// @prod-safe — pure: WebCrypto keys generated in the test; no network, no database.
// panel-solicitudes "Cloudflare Access JWT verified on every panel request" (task 7.1, OQ-24):
// the RS256 guard with a test RSA key served by the injected certs fetch (as the spec mandates).
import { beforeAll, describe, expect, it } from "vitest";
import { guardPanelRequest, verifyAccess, type AccessEnv } from "@/lib/server/access";

const DOMAIN = "team.example.cloudflareaccess.com";
const AUD = "aud-test-123";
const NOW = new Date("2026-11-27T20:00:00Z");
const nowS = Math.floor(NOW.getTime() / 1000);
let domainSeq = 0;

type Keys = { privateKey: CryptoKey; jwk: JsonWebKey & { kid: string } };
let good: Keys;
let other: Keys;

async function makeKeys(kid: string): Promise<Keys> {
  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const jwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
  return { privateKey: pair.privateKey, jwk: { ...jwk, kid, alg: "RS256", use: "sig" } };
}

const b64url = (data: string | Uint8Array) =>
  Buffer.from(typeof data === "string" ? new TextEncoder().encode(data) : data).toString("base64url");

async function sign(payload: Record<string, unknown>, opts: { key?: CryptoKey; kid?: string; alg?: string } = {}): Promise<string> {
  const header = b64url(JSON.stringify({ alg: opts.alg ?? "RS256", kid: opts.kid ?? "k1", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", opts.key ?? good.privateKey, new TextEncoder().encode(`${header}.${body}`));
  return `${header}.${body}.${b64url(new Uint8Array(sig))}`;
}

/** A fresh team domain per test, so the per-isolate certs cache never leaks between cases. */
const freshEnv = (over: Partial<AccessEnv> = {}): AccessEnv => ({
  ACCESS_TEAM_DOMAIN: `t${++domainSeq}.${DOMAIN}`,
  ACCESS_AUD: AUD,
  SITE_ENV: "production",
  ...over,
});

const claims = (env: AccessEnv, over: Record<string, unknown> = {}) => ({
  aud: [AUD],
  iss: `https://${env.ACCESS_TEAM_DOMAIN}`,
  exp: nowS + 600,
  nbf: nowS - 10,
  iat: nowS - 10,
  email: "ana@example.com",
  ...over,
});

type Certs = { calls: string[]; fetch: typeof fetch };
/** The injected certs fetch: serves the JWKS for any domain, records each call. */
function certs(keys: () => JsonWebKey[], status = 200): Certs {
  const c: Certs = { calls: [], fetch: async () => new Response() };
  c.fetch = async (input) => {
    c.calls.push(String(input));
    return new Response(JSON.stringify({ keys: keys(), public_cert: {}, public_certs: [] }), { status });
  };
  return c;
}

const headers = (token?: string) => new Headers(token === undefined ? {} : { "Cf-Access-Jwt-Assertion": token });

beforeAll(async () => {
  [good, other] = await Promise.all([makeKeys("k1"), makeKeys("k1")]);
});

describe("verifyAccess", () => {
  it("accepts a valid RS256 token and fetches the team certs once", async () => {
    const env = freshEnv();
    const c = certs(() => [good.jwk]);
    const r = await verifyAccess(headers(await sign(claims(env))), env, { fetch: c.fetch, now: () => NOW });
    expect(r).toEqual({ ok: true, email: "ana@example.com", bypass: false });
    expect(c.calls).toEqual([`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`]);
  });

  it("accepts aud given as a single string", async () => {
    const env = freshEnv();
    const r = await verifyAccess(headers(await sign(claims(env, { aud: AUD }))), env, { fetch: certs(() => [good.jwk]).fetch, now: () => NOW });
    expect(r.ok).toBe(true);
  });

  it("rejects wrong aud, wrong iss, expired, not-yet-valid and bad signature with 403", async () => {
    const cases: [string, string, (env: AccessEnv) => Promise<string>][] = [
      ["wrong aud", "aud", async (env) => sign(claims(env, { aud: ["otra-aud"] }))],
      ["wrong iss", "iss", async (env) => sign(claims(env, { iss: "https://otro.cloudflareaccess.com" }))],
      ["expired (beyond the 60 s skew)", "exp", async (env) => sign(claims(env, { exp: nowS - 120 }))],
      ["not yet valid (beyond the 60 s skew)", "nbf", async (env) => sign(claims(env, { nbf: nowS + 120 }))],
      ["no exp", "exp", async (env) => sign(claims(env, { exp: undefined }))],
      ["bad signature", "signature", async (env) => sign(claims(env), { key: other.privateKey })],
      ["alg HS256", "alg", async (env) => sign(claims(env), { alg: "HS256" })],
      ["alg none", "alg", async (env) => (await sign(claims(env), { alg: "none" })).replace(/\.[^.]+$/, ".")],
      ["unknown kid", "unknown_kid", async (env) => sign(claims(env), { kid: "k-unknown" })],
      ["malformed: 2 parts", "malformed", async () => "abc.def"],
      ["malformed: bad json", "malformed", async () => `${b64url("{nope")}.${b64url("{}")}.${b64url("x")}`],
      ["malformed: garbage", "malformed", async () => "not-a-jwt"],
    ];
    for (const [name, reason, make] of cases) {
      const env = freshEnv();
      const r = await verifyAccess(headers(await make(env)), env, { fetch: certs(() => [good.jwk]).fetch, now: () => NOW });
      expect(r, name).toEqual({ ok: false, status: 403, reason });
    }
  });

  it("answers 401 when the header is missing or empty", async () => {
    for (const h of [headers(), headers("")]) {
      const r = await verifyAccess(h, freshEnv(), { fetch: certs(() => [good.jwk]).fetch, now: () => NOW });
      expect(r).toMatchObject({ ok: false, status: 401 });
    }
  });

  it("fails closed when the certs cannot be fetched", async () => {
    const env = freshEnv();
    const token = await sign(claims(env));
    const broken: typeof fetch = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await verifyAccess(headers(token), env, { fetch: broken, now: () => NOW })).toMatchObject({ ok: false, status: 403 });
    const env2 = freshEnv();
    expect(
      await verifyAccess(headers(await sign(claims(env2))), env2, { fetch: certs(() => [good.jwk], 500).fetch, now: () => NOW }),
    ).toMatchObject({ ok: false, status: 403 });
  });

  it("fails closed without ACCESS_TEAM_DOMAIN or ACCESS_AUD, without fetching", async () => {
    for (const over of [{ ACCESS_TEAM_DOMAIN: undefined }, { ACCESS_AUD: undefined }]) {
      const env = freshEnv();
      const token = await sign(claims(env));
      const c = certs(() => [good.jwk]);
      expect(await verifyAccess(headers(token), { ...env, ...over }, { fetch: c.fetch, now: () => NOW })).toMatchObject({ ok: false, status: 403 });
      expect(c.calls).toHaveLength(0);
    }
  });

  it("caches the certs per isolate and refetches once for an unknown kid", async () => {
    const env = freshEnv();
    let served: JsonWebKey[] = [good.jwk];
    const c = certs(() => served);
    const deps = { fetch: c.fetch, now: () => NOW };
    expect((await verifyAccess(headers(await sign(claims(env))), env, deps)).ok).toBe(true);
    expect((await verifyAccess(headers(await sign(claims(env))), env, deps)).ok).toBe(true);
    expect(c.calls).toHaveLength(1);
    // Key rotation: a new kid appears; the cached set misses it and is refreshed once.
    const rotated = await makeKeys("k2");
    served = [good.jwk, rotated.jwk];
    expect((await verifyAccess(headers(await sign(claims(env), { key: rotated.privateKey, kid: "k2" })), env, deps)).ok).toBe(true);
    expect(c.calls).toHaveLength(2);
  });

  it("applies the dev bypass only with ACCESS_DEV_BYPASS=1 and SITE_ENV development (RD-49)", async () => {
    const deps = { fetch: certs(() => [good.jwk]).fetch, now: () => NOW };
    expect(await verifyAccess(headers(), freshEnv({ ACCESS_DEV_BYPASS: "1", SITE_ENV: "development" }), deps)).toEqual({
      ok: true,
      email: null,
      bypass: true,
    });
    // RD-49: development only; preview is a deployed environment.
    for (const SITE_ENV of ["preview", "production", undefined, "staging"]) {
      expect(await verifyAccess(headers(), freshEnv({ ACCESS_DEV_BYPASS: "1", SITE_ENV }), deps), String(SITE_ENV)).toMatchObject({
        ok: false,
        status: 401,
      });
    }
    expect(await verifyAccess(headers(), freshEnv({ ACCESS_DEV_BYPASS: "0", SITE_ENV: "development" }), deps)).toMatchObject({
      ok: false,
      status: 401,
    });
  });
});

describe("certs cache and clock", () => {
  it("refetches the certs once the 1 h cache has expired", async () => {
    const env = freshEnv();
    const c = certs(() => [good.jwk]);
    const at = (ms: number) => new Date(NOW.getTime() + ms);
    const verifyAt = async (ms: number) => {
      const t = at(ms);
      const s = Math.floor(t.getTime() / 1000);
      return verifyAccess(headers(await sign(claims(env, { exp: s + 600, nbf: s - 10 }))), env, { fetch: c.fetch, now: () => t });
    };
    expect((await verifyAt(0)).ok).toBe(true);
    expect(c.calls).toHaveLength(1);
    expect((await verifyAt(30 * 60_000)).ok).toBe(true);
    expect(c.calls).toHaveLength(1);
    expect((await verifyAt(61 * 60_000)).ok).toBe(true);
    expect(c.calls).toHaveLength(2);
  });

  it("tolerates 60 s of clock skew on exp and nbf", async () => {
    const ok = async (over: Record<string, unknown>) => {
      const env = freshEnv();
      return verifyAccess(headers(await sign(claims(env, over))), env, { fetch: certs(() => [good.jwk]).fetch, now: () => NOW });
    };
    expect((await ok({ exp: nowS - 30 })).ok).toBe(true);
    expect(await ok({ exp: nowS - 61 })).toMatchObject({ ok: false, reason: "exp" });
    expect((await ok({ nbf: nowS + 30 })).ok).toBe(true);
    expect(await ok({ nbf: nowS + 61 })).toMatchObject({ ok: false, reason: "nbf" });
  });

  it("caps forced refetches for unknown kids at one per 5 minutes per team domain", async () => {
    const env = freshEnv();
    const c = certs(() => [good.jwk]);
    const deps = (t: Date) => ({ fetch: c.fetch, now: () => t });
    expect((await verifyAccess(headers(await sign(claims(env))), env, deps(NOW))).ok).toBe(true);
    expect(c.calls).toHaveLength(1);
    for (const kid of ["k-x", "k-y", "k-z"]) {
      expect(await verifyAccess(headers(await sign(claims(env), { kid })), env, deps(NOW))).toMatchObject({ ok: false, reason: "unknown_kid" });
    }
    expect(c.calls).toHaveLength(2);
    const later = new Date(NOW.getTime() + 5 * 60_000 + 1000);
    const s = Math.floor(later.getTime() / 1000);
    await verifyAccess(headers(await sign(claims(env, { exp: s + 600, nbf: s - 10 }), { kid: "k-w" })), env, deps(later));
    expect(c.calls).toHaveLength(3);
  });
});

describe("guardPanelRequest", () => {
  const req = (token?: string) =>
    new Request("http://localhost:8787/panel/solicitudes/x/estado", { method: "POST", headers: headers(token) });

  it("returns a no-store, noindex 401 / 403 response, or null when access is granted", async () => {
    const env = freshEnv();
    const deps = { fetch: certs(() => [good.jwk]).fetch, now: () => NOW };
    const r401 = await guardPanelRequest(req(), env, deps);
    expect(r401?.status).toBe(401);
    expect(await r401?.json()).toEqual({ error: "unauthorized" });
    expect(r401?.headers.get("cache-control")).toBe("no-store");
    expect(r401?.headers.get("x-robots-tag")).toBe("noindex");
    const r403 = await guardPanelRequest(req("not-a-jwt"), env, deps);
    expect(r403?.status).toBe(403);
    expect(await r403?.json()).toEqual({ error: "forbidden" });
    expect(await guardPanelRequest(req(await sign(claims(env))), env, deps)).toBeNull();
  });
});
