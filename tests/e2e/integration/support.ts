// Phase 5 integration support (architect-team run cb2-20261126220047). Not a spec file.
// - queryLocal / queryProdSim: read-only SELECTs on the real local D1 of :8787 and of the :8788
//   production simulation (.wrangler/state-prod-sim), issued after the HTTP responses.
// - witness: the selector witness before every action (visible + enabled + tag/role/attribute).
// - workerLog: polls the Worker stdout log captured by the Phase 5 runner (INTEGRATION_WORKER_LOG)
//   for the mail recorder lines; the recorder is the only authorized email mock (P-07).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Locator } from "@playwright/test";
import { todayInMazatlan } from "../../../src/lib/validation/propuesta.ts";

export const ROOT = path.resolve(import.meta.dirname, "../../..");
const WRANGLER = path.join(ROOT, "node_modules/.bin/wrangler");
export const PROD = "http://localhost:8788";
/** Set by the Phase 5 runner when it tees the :8787 Worker stdout; unset in a plain suite run. */
export const WORKER_LOG = process.env["INTEGRATION_WORKER_LOG"] ?? "";

function d1(sql: string, extra: string[]): Record<string, unknown>[] {
  const out = execFileSync(WRANGLER, ["d1", "execute", "DB", "--local", ...extra, "--json", "--command", sql], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, CI: "1" },
  });
  return (JSON.parse(out) as { results: Record<string, unknown>[] }[])[0]?.results ?? [];
}
export const queryLocal = (sql: string) => d1(sql, []);
export const queryProdSim = (sql: string) => d1(sql, ["--persist-to", ".wrangler/state-prod-sim"]);

/** A date offset from today in La Paz (America/Mazatlan), the zone isPropuestaPublic compares in. */
export const inDays = (n: number) =>
  new Date(Date.parse(`${todayInMazatlan(new Date())}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Selector witness (v0.9.32): the located element is the one intended — exactly one match, visible,
 * enabled, the expected tag, and (optionally) a disambiguating attribute — immediately before acting.
 */
export async function witness(loc: Locator, tag: string, attr?: [string, string | RegExp]) {
  await expect(loc).toHaveCount(1);
  await expect(loc).toBeVisible();
  await expect(loc).toBeEnabled();
  expect(await loc.evaluate((e) => e.tagName.toLowerCase())).toBe(tag);
  if (attr) await expect(loc).toHaveAttribute(attr[0], attr[1]);
}

/** Lines of the captured Worker log that mention the solicitud id (mail recorder lines). */
export async function recorderLines(id: string, expected: number, timeoutMs = 15_000): Promise<string[]> {
  const file = process.env["INTEGRATION_WORKER_LOG"];
  if (!file) throw new Error("INTEGRATION_WORKER_LOG is not set: run through the Phase 5 runner");
  const deadline = Date.now() + timeoutMs;
  let lines: string[] = [];
  while (Date.now() < deadline) {
    lines = existsSync(file)
      ? readFileSync(file, "utf8").split("\n").filter((l) => l.includes("mail recorder") && l.includes(`solicitud=${id}`))
      : [];
    if (lines.length >= expected) return lines;
    await new Promise((r) => setTimeout(r, 500));
  }
  return lines;
}

/** Raw HTML minus framework artefacts that are not amounts (same scrub as propuesta-public.spec). */
export const scrubHtml = (raw: string) =>
  raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, "")
    .replace(/unicode-range:[^;}]*/g, "")
    .replace(/\\?"\$\d+/g, "");
