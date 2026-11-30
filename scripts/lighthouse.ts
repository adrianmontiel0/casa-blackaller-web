// R01-9 performance budget (RD-36): Lighthouse 13.6.0 with its default mobile form factor and
// simulated throttling against /es/ on the local OpenNext preview (npm run preview), 5 runs (RD-52),
// median per metric. Fails when Performance < 85, Accessibility < 95 or CLS >= 0.1.
// Usage: npm run lighthouse [-- <url>]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

// RD-39 (design.md): 127.0.0.1, not "localhost": @opennextjs/aws (overrides/wrappers/cloudflare-node.js) forces
// `Content-Encoding: identity` on Worker responses when the hostname is exactly "localhost" (a
// wrangler-dev workaround, workers-sdk#8004), which ships the HTML uncompressed only locally. Under
// any other host the same preview gzips the document as the deployed Worker does.
const url = process.argv[2] ?? "http://127.0.0.1:8787/es/";
const RUNS = 5; // RD-52: median of 5 (was 3; the score swung 84-86 on identical code)
const PORT = 9333;
const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "tests", "visual", ".lighthouse");

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

type Run = { performance: number; accessibility: number; cls: number; lcp: number; tbt: number };
const runs: Run[] = [];

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] });
try {
  for (let k = 1; k <= RUNS; k++) {
    const result = await lighthouse(url, {
      port: PORT,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance", "accessibility"],
    });
    if (!result) throw new Error("Lighthouse returned no result");
    const { lhr } = result;
    if (lhr.runtimeError) throw new Error(`Lighthouse runtime error: ${lhr.runtimeError.message}`);
    const run: Run = {
      performance: Math.round((lhr.categories["performance"]?.score ?? 0) * 100),
      accessibility: Math.round((lhr.categories["accessibility"]?.score ?? 0) * 100),
      cls: lhr.audits["cumulative-layout-shift"]?.numericValue ?? Number.POSITIVE_INFINITY,
      lcp: lhr.audits["largest-contentful-paint"]?.numericValue ?? Number.POSITIVE_INFINITY,
      tbt: lhr.audits["total-blocking-time"]?.numericValue ?? Number.POSITIVE_INFINITY,
    };
    runs.push(run);
    writeFileSync(join(outDir, `run-${k}.json`), JSON.stringify(lhr, null, 2));
    console.log(`run ${k}: ${JSON.stringify(run)}`);
  }
} finally {
  await browser.close();
}

const result = {
  url,
  formFactor: "mobile (Lighthouse default, simulated throttling)",
  runs,
  median: {
    performance: median(runs.map((r) => r.performance)),
    accessibility: median(runs.map((r) => r.accessibility)),
    cls: median(runs.map((r) => r.cls)),
    lcp: median(runs.map((r) => r.lcp)),
    tbt: median(runs.map((r) => r.tbt)),
  },
};
writeFileSync(join(outDir, "summary.json"), JSON.stringify(result, null, 2));
console.log(`median: ${JSON.stringify(result.median)}`);

const failures = [
  result.median.performance < 85 && `Performance ${result.median.performance} < 85`,
  result.median.accessibility < 95 && `Accessibility ${result.median.accessibility} < 95`,
  !(result.median.cls < 0.1) && `CLS ${result.median.cls} >= 0.1`,
].filter(Boolean);
if (failures.length) {
  console.error(`R01-9 FAILED: ${failures.join("; ")}`);
  process.exit(1);
}
console.log("R01-9 passed");
