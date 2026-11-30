import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit and handler tests (design "Test harness"). Pure modules run in node. The D1 harness
// (tests/unit/setup/d1.ts, RD-37) migrates a test-only local D1 once per run (globalSetup); handler
// and schema tests reach it through wrangler's getPlatformProxy (real Miniflare D1, P-07).
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/unit/**/*.test.ts"],
    globalSetup: ["tests/unit/setup/d1.ts"],
    // The D1-backed files share one test database and assert exact row counts ("nothing written"),
    // so files run one at a time; tests inside a file are sequential already.
    fileParallelism: false,
    // Handler tests call the real Turnstile siteverify and boot Miniflare.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    passWithNoTests: true,
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
});
