// @prod-safe — reads stylesheets, layouts and one git object; writes nothing.
// Task fx-1.3 (design D-9, RD-1, RD-F6): public/assets/css/styles.css stays byte-identical to the
// static site at 6ae98cd, and the change's own src/styles/forms.css (loaded after it from both
// layouts) carries the confirmed error tokens and no forbidden effect (P-04: no shadow other than the
// inset focus line, no gradient, no backdrop filter).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const raiz = path.resolve(import.meta.dirname, "../..");
const leer = (f: string) => readFileSync(path.join(raiz, f), "utf8");
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");

describe("styles.css byte identity (RD-1)", () => {
  it("public/assets/css/styles.css hashes like the 6ae98cd file", () => {
    const actual = sha(readFileSync(path.join(raiz, "public/assets/css/styles.css")));
    const original = sha(execFileSync("git", ["show", "6ae98cd:assets/css/styles.css"], { cwd: raiz }));
    expect(actual).toBe(original);
    expect(actual).toBe("8cf53aecb6473caeb7e6d0b9d3eb33f149695ffb3ce01bcbc16dade7cf7f6d7a");
  });
});

describe("src/styles/forms.css (design D-9)", () => {
  const css = leer("src/styles/forms.css");
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, "");

  it("declares the confirmed error tokens, light and .dark", () => {
    expect(sinComentarios).toMatch(/\.cb\s*\{[^}]*--cb-error:\s*#9A3B26/i);
    expect(sinComentarios).toMatch(/\.dark\s*\{[^}]*--cb-error:\s*#E39A7F/i);
  });

  it("has no box-shadow other than the inset 1px focus line", () => {
    const sombras = [...sinComentarios.matchAll(/box-shadow\s*:\s*([^;}]+)/g)].map((m) => m[1]!.trim());
    expect(sombras.length).toBeGreaterThan(0);
    for (const s of sombras) expect(s, s).toMatch(/^(none|inset 0 -1px 0 (currentColor|var\(--cb-error\)))$/);
  });

  it("has no gradient and no backdrop filter", () => {
    expect(sinComentarios).not.toMatch(/gradient/i);
    expect(sinComentarios).not.toMatch(/backdrop-filter/i);
    expect(sinComentarios).not.toMatch(/filter\s*:/i);
  });

  it("carries the textarea, date field and calendar rules", () => {
    expect(sinComentarios).toMatch(/\.fld textarea\s*\{[^}]*min-height:\s*48\.8px[^}]*max-height:\s*309px[^}]*resize:\s*none/);
    expect(sinComentarios).toMatch(/\.fld textarea\[data-al-maximo\]\s*\{[^}]*overflow-y:\s*auto/);
    expect(sinComentarios).toMatch(/::placeholder\s*\{[^}]*rgba\(42,\s*40,\s*41,\s*\.45\)/);
    expect(sinComentarios).toMatch(/input\[data-campo-fecha\]\s*\{[^}]*min-height:\s*48\.8px/);
    expect(sinComentarios).toMatch(/@container\s+cb\s*\(max-width:\s*760px\)/);
    // The region is its own container: one month when two cannot give each day 40 px (2 x 7 x 40 + 36).
    expect(sinComentarios).toMatch(/\.cal\s*\{[^}]*container:\s*cal\s*\/\s*inline-size/);
    expect(sinComentarios).toMatch(/@container\s+cal\s*\(max-width:\s*595\.98px\)\s*\{[^@]*\.cal-mes \+ \.cal-mes\s*\{\s*display:\s*none/);
    expect(sinComentarios).toMatch(/line-through/);
  });

  it("is imported next to font-map.css in both layouts", () => {
    for (const f of ["src/app/[lang]/layout.tsx", "src/app/panel/layout.tsx"]) {
      const src = leer(f);
      const fuentes = src.indexOf('import "@/styles/font-map.css";');
      const formularios = src.indexOf('import "@/styles/forms.css";');
      expect(fuentes, f).toBeGreaterThan(-1);
      expect(formularios, f).toBeGreaterThan(fuentes);
    }
  });
});
