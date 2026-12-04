// @prod-safe — reads two stylesheets; no I/O beyond that.
// Change header-fijo-contraste-nombres, task 3.1 (capability header-contraste-hero "Guarantee
// independent of the hero frame", design D-10 / D-17, owner choice D-33 / D-34). The applied
// treatments are flat colours composited over whatever frame the hero shows (today the poster, later
// the client video): wide widths (links shown) get option A, the dark band over the hero veil; narrow
// widths (menu icon) get option B, the denser veil. Over a pure-white and a pure-black frame, the
// ivory header text must stay at or above WCAG AA 4.5:1. Colours are read from the CSS itself, so a
// change of any value is re-checked here.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const raiz = path.resolve(import.meta.dirname, "../..");
const sinComentarios = (f: string) => readFileSync(path.join(raiz, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const header = sinComentarios("src/styles/header.css");
const estilos = sinComentarios("public/assets/css/styles.css");

type Rgb = [number, number, number];
const rgba = (texto: string): [Rgb, number] => {
  const m = texto.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
  if (!m) throw new Error(`no rgba in ${texto}`);
  return [[Number(m[1]), Number(m[2]), Number(m[3])], Number(m[4])];
};
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const sobre = (fondo: Rgb, [c, a]: [Rgb, number]): Rgb => fondo.map((v, i) => a * c[i]! + (1 - a) * v) as Rgb;
const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const L = ([r, g, b]: Rgb) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contraste = (a: Rgb, b: Rgb) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);

const BLANCO: Rgb = [255, 255, 255];
const NEGRO: Rgb = [0, 0, 0];

// Values as written in the stylesheets.
const veloBase = rgba(estilos.match(/\.hero \.veil\{[^}]*background:([^;}]+)/)![1]!);
const banda = rgba(header.match(/\.hero > \.hdr-dock\[data-variante="hero"\]\[data-estado="arriba"\]::before\{[^}]*background-color:([^;}]+)/)![1]!);
const veloB = rgba(header.match(/@container \(max-width:980px\)\s*\{[^@]*?\.veil\{background-color:([^;}]+)\}/)![1]!);
const texto = hex(header.match(/\.hdr-dock\[data-variante="hero"\] \.hdr\{color:(#[0-9A-Fa-f]{6})\}/)![1]!);

describe("item 11 values read from the CSS", () => {
  it("are the approved ones", () => {
    expect(veloBase).toEqual([[42, 30, 28], 0.26]);
    expect(banda).toEqual([[42, 30, 28], 0.56]);
    expect(veloB).toEqual([[42, 30, 28], 0.68]);
    expect(texto).toEqual([246, 241, 235]);
  });
});

describe("option A (container > 980 px): band over the hero veil", () => {
  const fondo = (marco: Rgb) => sobre(sobre(marco, veloBase), banda);
  it("ivory text >= 4.5 over a pure-white frame", () => {
    const r = contraste(texto, fondo(BLANCO));
    expect(r).toBeGreaterThanOrEqual(4.5);
    expect(r).toBeCloseTo(4.89, 1);
  });
  it("ivory text >= 4.5 over a pure-black frame", () => {
    expect(contraste(texto, fondo(NEGRO))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("option B (container <= 980 px): the denser veil replaces the .26 one", () => {
  const fondo = (marco: Rgb) => sobre(marco, veloB);
  it("ivory text >= 4.5 over a pure-white frame", () => {
    const r = contraste(texto, fondo(BLANCO));
    expect(r).toBeGreaterThanOrEqual(4.5);
    expect(r).toBeCloseTo(4.98, 1);
  });
  it("ivory text >= 4.5 over a pure-black frame", () => {
    expect(contraste(texto, fondo(NEGRO))).toBeGreaterThanOrEqual(4.5);
  });
});
