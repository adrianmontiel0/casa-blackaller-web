// vitest D1 harness (RD-37, design "Test harness"; P-07: real backend). Two roles:
// - default export: vitest globalSetup. Creates a fresh state directory for THIS run under
//   .wrangler/state-test/ and applies the Drizzle migrations with wrangler, exactly as development
//   does (`wrangler d1 migrations apply DB --local`). The path reaches the test files through
//   vitest provide/inject. Each run has its own directory, so concurrent runs by other agents in
//   the shared worktree can never wipe or write this run's database. Teardown removes it.
// - getTestD1(): the real local D1 binding (Miniflare) through wrangler's getPlatformProxy over that
//   directory. Tests never touch the dev database in .wrangler/state.
import { execFileSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { inject } from "vitest";
import type { TestProject } from "vitest/node";
import { getPlatformProxy } from "wrangler";

declare module "vitest" {
  export interface ProvidedContext {
    /** `--persist-to` root of this run's migrated test D1 (Miniflare data under `<root>/v3`). */
    d1PersistTo: string;
  }
}

const ROOT = path.resolve(import.meta.dirname, "../../..");
const TEST_STATE_ROOT = path.join(ROOT, ".wrangler/state-test");

export default function setup(project: TestProject): () => void {
  const persistTo = path.join(TEST_STATE_ROOT, `run-${process.pid}-${Date.now()}`);
  execFileSync(
    path.join(ROOT, "node_modules/.bin/wrangler"),
    ["d1", "migrations", "apply", "DB", "--local", "--persist-to", persistTo],
    // CI=1: wrangler skips its interactive "apply N migrations?" confirmation.
    { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, CI: "1" } },
  );
  project.provide("d1PersistTo", persistTo);
  return () => {
    // This run's directory plus every sibling it created (-empty, -fresh-*).
    const base = path.basename(persistTo);
    for (const name of readdirSync(TEST_STATE_ROOT)) {
      if (name === base || name.startsWith(`${base}-`)) rmSync(path.join(TEST_STATE_ROOT, name), { recursive: true, force: true });
    }
  };
}

export type TestD1 = { db: D1Database; dispose: () => Promise<void> };

/** The real local D1 `DB` binding over the migrated test state. Call dispose() in afterAll. */
export async function getTestD1(): Promise<TestD1> {
  return proxyAt(path.join(inject("d1PersistTo"), "v3"));
}

/**
 * A real local D1 that was never migrated (no tables), wiped on each call. Used to drive the
 * handler's 500 `storage` path with a genuine D1 failure instead of a mocked database.
 */
export async function getUnmigratedD1(): Promise<TestD1> {
  const dir = `${inject("d1PersistTo")}-empty`;
  rmSync(dir, { recursive: true, force: true });
  return proxyAt(path.join(dir, "v3"));
}

async function proxyAt(persistPath: string): Promise<TestD1> {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: path.join(ROOT, "wrangler.jsonc"),
    persist: { path: persistPath },
    // Secrets and vars for the handler are passed explicitly by each test, never read from .dev.vars.
    envFiles: [],
    remoteBindings: false,
  });
  return { db: proxy.env.DB, dispose: () => proxy.dispose() };
}

/** Row count of a table (helper for "nothing written" assertions). */
export async function countRows(db: D1Database, table: "solicitudes" | "propuestas", where = "1=1", ...binds: unknown[]): Promise<number> {
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).bind(...binds).first<{ n: number }>();
  return row?.n ?? 0;
}

let freshSeq = 0;
/**
 * A real local D1 migrated from scratch for one test file (exact-count assertions such as the
 * panel's pagination), next to this run's shared database and removed by the run's teardown.
 */
export async function getFreshMigratedD1(): Promise<TestD1> {
  const dir = `${inject("d1PersistTo")}-fresh-${process.pid}-${Date.now()}-${++freshSeq}`;
  execFileSync(
    path.join(ROOT, "node_modules/.bin/wrangler"),
    ["d1", "migrations", "apply", "DB", "--local", "--persist-to", dir],
    { cwd: ROOT, stdio: "ignore", env: { ...process.env, CI: "1" } },
  );
  return proxyAt(path.join(dir, "v3"));
}
