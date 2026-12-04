// @prod-safe — read-only: GET navigations of /es/ and performance entries; no mutations.
// Change medios-la-casa (design D-6): the home hero's Largest Contentful Paint must not get worse
// when the hero poster moves from /assets/img/terraza-atardecer.jpg to the R2 derivatives of
// DSC08996 (<picture> AVIF/WebP/JPG, eager, fetchpriority=high, preload). Same method before and
// after: Chromium, a fresh context per run, cache disabled, CDP network + CPU throttling, LCP read
// from a buffered PerformanceObserver after load, median of RUNS. Host 127.0.0.1 (RD-39: the preview
// compresses responses only when the host is not "localhost").
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Browser } from "@playwright/test";

const URL_INICIO = "http://127.0.0.1:8787/es/";
const RUNS = 5;

/** Profiles: desktop (1440x900, DPR 1, cable-like network) and phone (390x844, DPR 3, slow 4G, CPU 4x). */
const PERFILES = {
  escritorio: {
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    red: { latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 },
    cpu: 1,
  },
  movil: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    red: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
    cpu: 4,
  },
} as const;

/**
 * Medians measured with this file on HEAD 1ae0f53 before the change (hero = the poster
 * terraza-atardecer.jpg, 2000 px JPG, 111 KB): desktop 560/532/516/528/512 ms, phone
 * 2916/2916/2912/2924/2920 ms. The "after" numbers are recorded in
 * openspec/changes/medios-la-casa/design.md.
 */
export const LCP_ANTES_MS: Record<keyof typeof PERFILES, number> = { escritorio: 528, movil: 2916 };
/** Run-to-run noise allowance on a local Worker: 10 % of the baseline. */
const TOLERANCIA = 1.1;

/**
 * `lcp`: the browser's Largest Contentful Paint and its element. `hero`: when the hero photo itself
 * finished arriving (resource timing responseEnd of the hero's current source), so the comparison
 * holds even when Chromium picks another element as the largest paint (after the change it reports
 * the logo: the hero <img> sits under the full-viewport veil).
 */
type Medida = { lcp: number; elemento: string; hero: number; heroSrc: string };

async function medir(browser: Browser, perfil: (typeof PERFILES)[keyof typeof PERFILES]): Promise<Medida> {
  const context = await browser.newContext({
    viewport: perfil.viewport,
    deviceScaleFactor: perfil.deviceScaleFactor,
    isMobile: perfil.isMobile,
    hasTouch: perfil.isMobile,
  });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, ...perfil.red });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: perfil.cpu });
    await page.goto(URL_INICIO, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    return await page.evaluate(
      () =>
        new Promise<Medida>((resolve) => {
          new PerformanceObserver((list) => {
            const entries = list.getEntries() as Array<PerformanceEntry & { element?: Element | null; url?: string }>;
            const last = entries[entries.length - 1];
            const el = last?.element;
            const nombre = el ? `${el.tagName.toLowerCase()} ${(el as HTMLImageElement).currentSrc || last?.url || ""}` : (last?.url ?? "");
            // The hero photo: the <img class="bg"> (after) or the video poster (before).
            const img = document.querySelector<HTMLImageElement>("#inicio img.bg");
            const heroSrc = img?.currentSrc || document.querySelector<HTMLVideoElement>("#inicio video.bg")?.poster || "";
            const recurso = heroSrc ? (performance.getEntriesByName(heroSrc)[0] as PerformanceResourceTiming | undefined) : undefined;
            resolve({ lcp: last?.startTime ?? Number.POSITIVE_INFINITY, elemento: nombre, hero: recurso?.responseEnd ?? Number.POSITIVE_INFINITY, heroSrc });
          }).observe({ type: "largest-contentful-paint", buffered: true });
        }),
    );
  } finally {
    await context.close();
  }
}

const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

test.describe.configure({ mode: "serial" });

for (const [nombre, perfil] of Object.entries(PERFILES) as Array<[keyof typeof PERFILES, (typeof PERFILES)[keyof typeof PERFILES]]>) {
  test(`hero LCP on ${nombre} is not worse than before the change`, async ({ browser }) => {
    test.setTimeout(180_000);
    const medidas: Medida[] = [];
    for (let k = 0; k < RUNS; k++) medidas.push(await medir(browser, perfil));
    const resultado = {
      perfil: nombre,
      url: URL_INICIO,
      runs: medidas,
      medianaMs: Math.round(mediana(medidas.map((m) => m.lcp))),
      heroMedianaMs: Math.round(mediana(medidas.map((m) => m.hero))),
    };
    const dir = path.resolve(import.meta.dirname, "../../test-results/lcp");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, `${nombre}.json`), JSON.stringify(resultado, null, 2));
    console.log(
      `LCP ${nombre}: mediana ${resultado.medianaMs} ms · ${medidas.map((m) => Math.round(m.lcp)).join(", ")} · ${medidas[0]?.elemento} · hero recibido ${resultado.heroMedianaMs} ms (${medidas[0]?.heroSrc})`,
    );
    const antes = LCP_ANTES_MS[nombre];
    if (antes > 0) {
      expect(resultado.medianaMs).toBeLessThanOrEqual(Math.round(antes * TOLERANCIA));
      // The hero photo itself also arrives within the old LCP (which was the hero poster's paint).
      expect(resultado.heroMedianaMs).toBeLessThanOrEqual(Math.round(antes * TOLERANCIA));
    }
  });
}
