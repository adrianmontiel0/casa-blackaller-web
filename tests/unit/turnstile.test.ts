// @prod-safe — read-only calls to Cloudflare siteverify with Cloudflare's published test secrets.
// inquiry-api "Turnstile verified server-side before any effect" (task 5.3) against the REAL
// siteverify (P-07), plus the honeypot predicate and the id generator (OQ-1, OQ-12).
import { describe, expect, it } from "vitest";
import { isHoneypotFilled } from "@/lib/server/honeypot";
import { newId, newSlug } from "@/lib/server/ids";
import { SITEVERIFY_URL, verifyTurnstile } from "@/lib/server/turnstile";

const PASS_SECRET = "1x0000000000000000000000000000000AA";
const FAIL_SECRET = "2x0000000000000000000000000000000AA";
/** The token Cloudflare's test site key 1x00000000000000000000AA hands to the browser. */
const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

type Call = { url: string; body: Record<string, string> };

/** Real network fetch that also records what was sent (no response is faked). */
function recordingFetch(calls: Call[]): typeof fetch {
  return async (input, init) => {
    const body: Record<string, string> = {};
    if (init?.body instanceof FormData) for (const [k, v] of init.body) body[k] = String(v);
    calls.push({ url: String(input), body });
    return fetch(input, init);
  };
}

describe("verifyTurnstile (real siteverify)", () => {
  it("passes with the always-pass test secret and sends secret, token and remote ip", async () => {
    const calls: Call[] = [];
    expect(await verifyTurnstile(recordingFetch(calls), PASS_SECRET, TEST_TOKEN, "203.0.113.7")).toBe(true);
    expect(calls).toEqual([{ url: SITEVERIFY_URL, body: { secret: PASS_SECRET, response: TEST_TOKEN, remoteip: "203.0.113.7" } }]);
  });

  it("fails with the always-fail test secret", async () => {
    expect(await verifyTurnstile(fetch, FAIL_SECRET, TEST_TOKEN, null)).toBe(false);
  });

  it("fails closed on an empty token without any network call", async () => {
    const calls: Call[] = [];
    expect(await verifyTurnstile(recordingFetch(calls), PASS_SECRET, "", null)).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("fails closed on a non-2xx answer (siteverify 400 for an invalid secret)", async () => {
    const statuses: number[] = [];
    const f: typeof fetch = async (input, init) => {
      const res = await fetch(input, init);
      statuses.push(res.status);
      return res;
    };
    expect(await verifyTurnstile(f, "not-a-secret", TEST_TOKEN, null)).toBe(false);
    expect(statuses).toEqual([400]);
  });

  it("fails closed on a network error (connection refused)", async () => {
    const refused: typeof fetch = (_input, init) => fetch("http://127.0.0.1:9/", init);
    expect(await verifyTurnstile(refused, PASS_SECRET, TEST_TOKEN, null)).toBe(false);
  });
});

describe("honeypot", () => {
  it("is filled only by a non-blank value", () => {
    expect(isHoneypotFilled("")).toBe(false);
    expect(isHoneypotFilled("   ")).toBe(false);
    expect(isHoneypotFilled("http://spam.example")).toBe(true);
  });
});

describe("ids", () => {
  it("generates distinct 21-char URL-safe ids and 24-char slugs", () => {
    const ids = Array.from({ length: 200 }, () => newId());
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{21}$/);
    expect(new Set(ids).size).toBe(ids.length);
    expect(newSlug()).toMatch(/^[A-Za-z0-9_-]{24}$/);
  });
});
