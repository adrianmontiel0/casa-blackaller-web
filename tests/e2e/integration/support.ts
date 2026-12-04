// Phase 5 integration support (architect-team run cb2-20261126220047). Not a spec file.
// - queryLocal / queryProdSim: SQL (SELECTs after the HTTP responses, and test-data seeds/cleanups) on
//   the real local D1 of :8787 and of the :8788 production simulation, sent through each running
//   Worker's Local Explorer so it never contends with the Worker's own writes (see d1 below).
// - witness: the selector witness before every action (visible + enabled + tag/role/attribute).
// - workerLog: polls the Worker stdout log captured by the Phase 5 runner (INTEGRATION_WORKER_LOG)
//   for the mail recorder lines; the recorder is the only authorized email mock (P-07).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Locator } from "@playwright/test";
import { todayInMazatlan } from "../../../src/lib/validation/propuesta.ts";

export const ROOT = path.resolve(import.meta.dirname, "../../..");
export const PROD = "http://localhost:8788";
/** Set by the Phase 5 runner when it tees the :8787 Worker stdout; unset in a plain suite run. */
export const WORKER_LOG = process.env["INTEGRATION_WORKER_LOG"] ?? "";

/**
 * SQL on a running Worker's local D1 through wrangler's Local Explorer API
 * (`<base>/cdn-cgi/local/explorer/api/d1/database/<id>/raw`), so it runs INSIDE that Worker's own
 * workerd process and is serialized with the Worker's own D1 writes. A second process
 * (`wrangler d1 execute --local`) writing the same sqlite file fails at once on overlap with
 * `database is locked: SQLITE_BUSY` (no busy wait): either the harness command throws, or the
 * Worker's write fails and a valid POST /api/solicitud answers 500 storage (master review r1 RCA,
 * reproduced with a held write; the Worker log read `solicitud: insert failed: D1_ERROR: database
 * is locked: SQLITE_BUSY`). Synchronous like the CLI it replaces. Multi-statement SQL runs in order;
 * the rows returned are those of the last statement (single SELECTs are the only reads made here).
 */
const EXPLORER_D1 = `
const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const { base, sql } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
const api = base + "/cdn-cgi/local/explorer/api/d1/database";
const list = await (await fetch(api)).json();
const db = (list.result ?? []).find((d) => d.name === "DB");
if (!db) { console.error("no D1 binding DB at " + api + ": " + JSON.stringify(list)); process.exit(1); }
const res = await fetch(api + "/" + encodeURIComponent(db.uuid) + "/raw", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sql }),
});
const body = await res.json();
if (!res.ok || !body.success) { console.error(JSON.stringify(body.errors ?? body)); process.exit(1); }
const last = body.result[body.result.length - 1]?.results ?? { columns: [], rows: [] };
process.stdout.write(JSON.stringify(last.rows.map((r) => Object.fromEntries(last.columns.map((c, i) => [c, r[i]])))));
`;
function d1(base: string, sql: string): Record<string, unknown>[] {
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", EXPLORER_D1], {
    cwd: ROOT,
    encoding: "utf8",
    input: JSON.stringify({ base, sql }),
    timeout: 60_000,
  });
  return JSON.parse(out) as Record<string, unknown>[];
}
export const LOCAL = "http://localhost:8787";
export const queryLocal = (sql: string) => d1(LOCAL, sql);
export const queryProdSim = (sql: string) => d1(PROD, sql);
/** The Stripe-enabled :8790 Worker of the `pago-stripe` project (change pago-propuesta), its own D1. */
export const PAGO = "http://localhost:8790";
export const queryPago = (sql: string) => d1(PAGO, sql);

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
