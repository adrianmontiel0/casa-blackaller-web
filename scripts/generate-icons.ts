// Icon generation (R04-1, RD-35): every icon is drawn from the UNCHANGED public/assets/img/isotipo.png
// (P-06: the logo is only scaled, never edited) on a Playwright Chromium canvas; the ICO container
// around the 16/32/48 PNGs is written by hand. Run: npm run icons:generate
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// apple-icon background: ivory #F6F1EB by user decision (RD-45). The sand theme colour (#E7D2C3) is
// the colour of the isotipo's dot, which would vanish on it. To change it, edit this one constant and
// run `npm run icons:generate`.
const APPLE_ICON_BACKGROUND = "#F6F1EB";
const source = readFileSync(join(root, "public/assets/img/isotipo.png"));

type Icon = { size: number; background: string | null; padding: number };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<!doctype html><title>icons</title>");

/** Draws the isotipo centred (aspect kept) in a square canvas; returns the PNG bytes. */
async function render({ size, background, padding }: Icon): Promise<Buffer> {
  const dataUrl = await page.evaluate(
    async ({ src, size, background, padding }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, size, size);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const box = size * (1 - 2 * padding);
      const scale = Math.min(box / img.naturalWidth, box / img.naturalHeight);
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      return canvas.toDataURL("image/png");
    },
    { src: `data:image/png;base64,${source.toString("base64")}`, size, background, padding },
  );
  return Buffer.from(dataUrl.split(",")[1]!, "base64");
}

/** ICO container (ICONDIR + one ICONDIRENTRY per image) holding PNG-compressed images. */
function ico(images: Array<{ size: number; png: Buffer }>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2); // no palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

const write = (path: string, bytes: Buffer) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), bytes);
  console.log(`${path} (${bytes.length} bytes)`);
};

try {
  // Browser tab icons: transparent, the isotipo almost edge to edge.
  const tab = (size: number) => render({ size, background: null, padding: 0.04 });
  const favicons = [];
  for (const size of [16, 32, 48]) favicons.push({ size, png: await tab(size) });
  write("src/app/favicon.ico", ico(favicons));
  write("src/app/icon.png", await tab(512));
  // apple-icon: 180 px on APPLE_ICON_BACKGROUND (R04 as amended by RD-45).
  write("src/app/apple-icon.png", await render({ size: 180, background: APPLE_ICON_BACKGROUND, padding: 0.18 }));
  // Manifest icons (background not specified by R04): the scaled isotipo alone, dot visible.
  write("public/icons/icon-192.png", await render({ size: 192, background: null, padding: 0.1 }));
  write("public/icons/icon-512.png", await render({ size: 512, background: null, padding: 0.1 }));
} finally {
  await browser.close();
}
