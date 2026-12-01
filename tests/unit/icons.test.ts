// @prod-safe — reads the generated icon files and checks their bytes and SHA-256; writes nothing.
// R04-1 (task 3.1): icons generated from the unchanged isotipo.png (P-06). Checks the real bytes:
// PNG signature + IHDR dimensions, the ICO container header and entries, and the source's SHA-256.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path));
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngSize(buf: Buffer) {
  expect(buf.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  expect(buf.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/**
 * RGBA of pixel (0,0) of an 8-bit RGBA PNG. For the first pixel of the first scanline every PNG filter
 * (None, Sub, Up, Average, Paeth) predicts 0, so the stored bytes are the pixel itself.
 */
function cornerPixel(buf: Buffer) {
  expect(buf[24]).toBe(8); // bit depth
  expect(buf[25]).toBe(6); // colour type RGBA
  const idat: Buffer[] = [];
  for (let at = 8; at < buf.length; ) {
    const length = buf.readUInt32BE(at);
    const type = buf.subarray(at + 4, at + 8).toString("ascii");
    if (type === "IDAT") idat.push(buf.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  return [...raw.subarray(1, 5)];
}

describe("icons", () => {
  it("leaves isotipo.png byte-identical (DESIGN_MAP §9)", () => {
    expect(createHash("sha256").update(read("public/assets/img/isotipo.png")).digest("hex")).toBe(
      "5a32f654b9c634da98db0dcb9a355c2969cf50d05c515beb4c7b92d106937f09",
    );
  });

  for (const [path, size] of [
    ["src/app/apple-icon.png", 180],
    ["src/app/icon.png", 512],
    ["public/icons/icon-192.png", 192],
    ["public/icons/icon-512.png", 512],
  ] as const) {
    it(`${path} is a ${size}x${size} PNG`, () => expect(pngSize(read(path))).toEqual({ width: size, height: size }));
  }

  it("apple-icon.png sits on ivory #F6F1EB (RD-45, user decision; the isotipo dot is the sand colour)", () => {
    expect(cornerPixel(read("src/app/apple-icon.png"))).toEqual([0xf6, 0xf1, 0xeb, 255]);
  });

  it("favicon.ico is an ICO container of PNG images 16, 32 and 48", () => {
    const ico = read("src/app/favicon.ico");
    expect([...ico.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
    const count = ico.readUInt16LE(4);
    expect(count).toBe(3);
    const sizes: number[] = [];
    for (let i = 0; i < count; i++) {
      const entry = 6 + i * 16;
      const width = ico[entry] || 256;
      const bytes = ico.readUInt32LE(entry + 8);
      const offset = ico.readUInt32LE(entry + 12);
      const png = ico.subarray(offset, offset + bytes);
      expect(pngSize(png)).toEqual({ width, height: ico[entry + 1] || 256 });
      sizes.push(width);
    }
    expect(sizes).toEqual([16, 32, 48]);
  });

  it("package.json has the icons:generate script", () => {
    const scripts = JSON.parse(read("package.json").toString()).scripts as Record<string, string>;
    expect(scripts["icons:generate"]).toBe("node scripts/generate-icons.ts");
  });
});
