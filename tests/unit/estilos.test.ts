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

describe("CB-01 public brand", () => {
  const css = leer("src/styles/marca.css").replace(/\/\*[\s\S]*?\*\//g, "");

  it("limits monochrome treatment to the dark variant and preserves placeholder contrast", () => {
    expect(css).toContain(".marca-oscura{filter:brightness(0) invert(16%)}");
    expect(css.match(/filter:/g)).toHaveLength(1);
    expect(css).toContain(".cb .ph .iso{opacity:1}");
    expect(css).toMatch(/\.mnav \.marca-oscura\{position:absolute;[^}]*width:44px;height:auto/);
  });

  it("keeps the brand rules out of the admin layout", () => {
    expect(leer("src/app/[lang]/layout.tsx")).toContain('import "@/styles/marca.css";');
    expect(leer("src/app/panel/layout.tsx")).not.toContain("marca.css");
  });
});

// Change header-fijo-contraste-nombres, task 1.1 (design D-1, D-3, D-5 .. D-7, P-04): the fixed
// header's own sheet. Flat colours only, every rule scoped to the public header dock (the anchor
// offset aside), and imported after forms.css by the public layout only.
describe("src/styles/header.css (design D-1, D-3)", () => {
  const css = leer("src/styles/header.css");
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, "");

  it("has no gradient, shadow, backdrop filter or blur", () => {
    expect(sinComentarios).not.toMatch(/gradient\(/i);
    expect(sinComentarios).not.toMatch(/box-shadow/i);
    expect(sinComentarios).not.toMatch(/backdrop-filter/i);
    expect(sinComentarios).not.toMatch(/blur\(/i);
    expect(sinComentarios).not.toMatch(/(^|[;{\s])filter\s*:/i);
  });

  it("scopes every selector under .hdr-dock except the anchor offset and the item-11 hero veil", () => {
    // The one item-11 rule that must reach the hero around the dock (design D-17, owner amendment
    // cb6trans), named exactly.
    const hero = new Set(['.hero:has(> .hdr-dock[data-variante="hero"]) .veil']);
    const selectores = [...sinComentarios.matchAll(/([^{}@]+)\{[^{}]*\}/g)]
      .map((m) => m[1]!.trim())
      .flatMap((s) => s.split(","))
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    expect(selectores.length).toBeGreaterThan(10);
    for (const s of selectores) {
      if (s === ":where(.cb) [id]" || hero.has(s)) continue;
      expect(s, s).toMatch(/^\.hdr-dock\b|^\.hdr-bar$/);
    }
  });

  it("declares both states, the solid look and the hero dark assets", () => {
    expect(sinComentarios).toMatch(/\.hdr-dock,\s*\.hdr-bar\s*\{\s*display:\s*contents\s*\}/);
    expect(sinComentarios).toMatch(
      /\.hdr-dock\[data-estado="solido"\] > \.hdr-bar\s*\{[^}]*position:fixed;top:0;left:var\(--hdr-izq,0px\);right:var\(--hdr-der,0px\);z-index:40;background-color:#F6F1EB;border-bottom:1px solid rgba\(42,40,41,\.15\);color:#2A2829/,
    );
    expect(sinComentarios).toMatch(/\.hdr-dock\[data-estado="solido"\] \.lang button:not\(\.on\)\s*\{\s*opacity:\.7\s*\}/);
    expect(sinComentarios).toMatch(/\[data-variante="hero"\]\[data-estado="solido"\] \[data-iso="oscuro"\]\s*\{\s*opacity:1\s*\}/);
    expect(sinComentarios).toMatch(/\[data-variante="hero"\]\[data-estado="solido"\] \.btn-sand\s*\{\s*background:#2A2829;color:#F6F1EB\s*\}/);
    expect(sinComentarios).toMatch(/\[data-variante="hero"\]\[data-estado="solido"\] \.btn-sand:hover\s*\{\s*background:#5D4A50\s*\}/);
  });

  it("fades bar and text in 0.7 s, swaps the marks at midpoint and respects reduced motion", () => {
    expect(sinComentarios).toMatch(/\.hdr-dock \.hdr-bar\s*\{[^}]*transition:background-color \.7s ease-in-out,border-bottom-color \.7s ease-in-out,color \.7s ease-in-out\}/);
    expect(sinComentarios).toMatch(/\.hdr-dock \.hdr\s*\{\s*transition:color \.7s ease-in-out\s*\}/);
    const marks = "opacity .7s steps(1,jump-start) .35s";
    expect(sinComentarios).toContain(".hdr-dock [data-iso]{transition:" + marks + "}");
    const duraciones = [...sinComentarios.matchAll(/transition:([^;}]+)/g)].map((m) => m[1]!.trim()).filter((t) => t !== "none");
    expect(duraciones).toHaveLength(3);
    for (const t of duraciones) {
      if (t === marks) continue;
      for (const parte of t.split(",")) expect(parte, t).toMatch(/ \.7s ease-in-out$/);
    }
    expect(sinComentarios).toMatch(/@starting-style\s*\{[^@]*background-color:transparent/);
    expect(sinComentarios).toMatch(/@media \(prefers-reduced-motion:reduce\)\s*\{[^@]*transition:none/);
  });

  it("hamburger: 44 x 44 px, no pill, no border, currentColor", () => {
    expect(sinComentarios).toMatch(/\.hdr-dock \[data-menu-open\]\s*\{width:44px;height:44px;padding:0;border:0;border-radius:0;background:none;color:inherit;/);
  });

  it("item 11: veil B at every width and in both states, no band, no width split, hero codes at full opacity", () => {
    // Owner amendment cb6trans ("alternative 2", resolves D-38): the band (option A) is gone, the
    // denser veil is not limited to the top state nor to a container width, and it does not transition.
    expect(sinComentarios).toMatch(/(^|\})\s*\.hero:has\(> \.hdr-dock\[data-variante="hero"\]\) \.veil\{background-color:rgba\(42,30,28,\.68\)\}/);
    expect(sinComentarios).not.toMatch(/::before/);
    expect(sinComentarios).not.toMatch(/@container/);
    expect(sinComentarios).not.toMatch(/\.veil\{[^}]*transition/);
    expect(sinComentarios.match(/\.veil\{/g)).toHaveLength(1);
    expect(sinComentarios).toMatch(/\.hdr-dock\[data-variante="hero"\]\[data-estado="arriba"\] \.lang button:not\(\.on\),\.hdr-dock\[data-variante="hero"\]\[data-estado="sobre-foto"\] \.lang button:not\(\.on\)\{opacity:1\}/);
  });

  it("alternative 3 (navegacion-home D-5): sobre-foto is the fixed bar without the ivory look", () => {
    const regla = sinComentarios.match(/\.hdr-dock\[data-estado="sobre-foto"\] > \.hdr-bar\{([^}]*)\}/);
    expect(regla?.[1]).toBe("display:block;position:fixed;top:0;left:var(--hdr-izq,0px);right:var(--hdr-der,0px);z-index:40");
    expect(sinComentarios).not.toMatch(/\[data-estado="sobre-foto"\][^{]*\{[^}]*(background|border-bottom:|color:#2A2829)/);
  });

  it("offsets anchors by the header height plus the tab and removes the dock in print", () => {
    expect(sinComentarios).toMatch(/:where\(\.cb\) \[id\]\s*\{\s*scroll-margin-top:calc\(var\(--hdr-h,97px\) \+ 36px\)\s*\}/);
    expect(sinComentarios).toMatch(/@media print\s*\{\s*\.hdr-dock\s*\{\s*display:none!important\s*\}\s*\}/);
  });

  it("is imported after forms.css by the public layout only", () => {
    const publico = leer("src/app/[lang]/layout.tsx");
    const formularios = publico.indexOf('import "@/styles/forms.css";');
    const header = publico.indexOf('import "@/styles/header.css";');
    expect(formularios).toBeGreaterThan(-1);
    expect(header).toBeGreaterThan(formularios);
    expect(leer("src/app/panel/layout.tsx")).not.toContain("header.css");
  });
});
