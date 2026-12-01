// @prod-safe — reads assets from disk and git history and decodes them in a local Chromium; writes nothing.
// RD-52: lossless re-encode of the R01-9 critical-path assets. The served file may differ in bytes
// from the 6ae98cd original, but its decoded RGBA pixels must be identical (same name, same image).
// Decoding happens in Playwright's Chromium (the browser that renders the site), via canvas.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = process.cwd();
const original = (name: string) =>
  execFileSync("git", ["-C", ROOT, "show", `6ae98cd:assets/img/${name}`], { maxBuffer: 64 * 1024 * 1024 });
const served = (name: string) => readFileSync(join(ROOT, "public/assets/img", name));

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
}, 60_000);
afterAll(async () => {
  await browser?.close();
});

/**
 * Decode both images in one Chromium page (canvas, sRGB) and compare the RGBA buffers byte by byte.
 * Only the dimensions and the count of differing bytes come back (a 2000×1334 buffer is too large to
 * return, and crypto.subtle is unavailable on about:blank).
 */
async function compareDecoded(a: Buffer, b: Buffer, mime: string) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      async ([srcA, srcB]) => {
        const decode = async (src: string) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d", { colorSpace: "srgb" })!;
          ctx.drawImage(img, 0, 0);
          return { w: canvas.width, h: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
        };
        const [x, y] = [await decode(srcA!), await decode(srcB!)];
        let diff = x.data.length === y.data.length ? 0 : -1;
        if (diff === 0) for (let k = 0; k < x.data.length; k++) if (x.data[k] !== y.data[k]) diff++;
        return { a: [x.w, x.h], b: [y.w, y.h], bytes: x.data.length, diff };
      },
      [`data:${mime};base64,${a.toString("base64")}`, `data:${mime};base64,${b.toString("base64")}`],
    );
  } finally {
    await page.close();
  }
}

describe("RD-52 lossless re-encode / RD-57 lossy poster", () => {
  it("grano.png decodes to the exact RGBA pixels of the 6ae98cd original", async () => {
    const result = await compareDecoded(original("grano.png"), served("grano.png"), "image/png");
    expect(result.b).toEqual(result.a);
    expect(result.bytes).toBeGreaterThan(0);
    expect(result.diff).toBe(0);
  }, 60_000);

  // RD-57 (user decision): the hero poster is a lighter lossy JPEG of the same photo: same name,
  // same 2000x1334 dimensions, fewer bytes. Visual sameness is bounded by the parity spec (≤ 0.02).
  it("terraza-atardecer.jpg keeps its 2000x1334 dimensions and is smaller than the original (RD-57)", async () => {
    const result = await compareDecoded(original("terraza-atardecer.jpg"), served("terraza-atardecer.jpg"), "image/jpeg");
    expect(result.a).toEqual([2000, 1334]);
    expect(result.b).toEqual(result.a);
    expect(served("terraza-atardecer.jpg").length).toBeLessThan(original("terraza-atardecer.jpg").length);
  }, 60_000);

  it("grano.png is smaller than the original (the reason for RD-52)", () => {
    expect(served("grano.png").length).toBeLessThan(original("grano.png").length);
  });
});
