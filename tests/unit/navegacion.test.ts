// @prod-safe — pure functions and the committed dictionaries; no I/O beyond reading src/i18n.
// Change navegacion-home: the "Volver arriba" threshold (design D-4), and the dictionary side of the
// home's sections — "la mesa" gone with the later tabs renumbered (D-6), the bitácora title the
// recommended option (D-7), the experience pages without the "temperatura" annotation (D-10), and
// the new labels in the four languages.
import { describe, expect, it } from "vitest";
import { mostrarVolver } from "@/components/site/VolverArriba";
import de from "@/i18n/de.json";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import fr from "@/i18n/fr.json";

const DICTS = { es, en, fr, de } as const;

describe("mostrarVolver", () => {
  it("with a hero: hidden while its bottom edge is in or below the viewport top, shown once above", () => {
    expect(mostrarVolver(892, 0, 900)).toBe(false);
    expect(mostrarVolver(0, 892, 900)).toBe(false);
    expect(mostrarVolver(-1, 893, 900)).toBe(true);
    expect(mostrarVolver(-4000, 4892, 900)).toBe(true);
  });

  it("without one: shown once the page has scrolled more than one viewport height", () => {
    expect(mostrarVolver(null, 0, 900)).toBe(false);
    expect(mostrarVolver(null, 900, 900)).toBe(false);
    expect(mostrarVolver(null, 901, 900)).toBe(true);
  });
});

describe("home sections in the dictionaries", () => {
  it("no longer carry la mesa; the tabs after experiencias are 05 .. 08 in every language", () => {
    for (const [lang, d] of Object.entries(DICTS)) {
      expect("mesa" in d.home, lang).toBe(false);
      const tabs = [d.home.llegar.tab, d.home.bitacora.tab, d.home.postales.tab, d.home.book.tab].map((t) => t.slice(0, 2));
      expect(tabs, lang).toEqual(["05", "06", "07", "08"]);
      expect(d.home.experiences.tab.slice(0, 2), lang).toBe("04");
    }
  });

  it("the outings section tab no longer says bitácora (owner, D-89b)", () => {
    const esperado: Record<string, string> = { es: "06 — salidas", en: "06 — outings", fr: "06 — sorties", de: "06 — Ausflüge" };
    for (const lang of ["es", "en", "fr", "de"] as const) {
      expect(DICTS[lang].home.bitacora.tab, lang).toBe(esperado[lang]);
    }
  });

  it("bitácora carries the recommended title (option A) in the four languages", () => {
    expect([es, en, fr, de].map((d) => d.home.bitacora.title)).toEqual([
      "Del mar a la sierra.",
      "From the sea to the sierra.",
      "De la mer à la sierra.",
      "Vom Meer bis in die Sierra.",
    ]);
  });

  it("the experience pages carry no 'temperature of this page' annotation", () => {
    for (const [lang, d] of Object.entries(DICTS)) expect("temperature" in d.experience, lang).toBe(false);
  });

  it("Volver arriba and the booking-page link exist and differ per language", () => {
    expect(Object.values(DICTS).map((d) => d.chrome.volverArriba)).toEqual(["Volver arriba", "Back to top", "Retour en haut", "Nach oben"]);
    const ver = Object.values(DICTS).map((d) => d.home.book.verPagina);
    expect(new Set(ver).size).toBe(4);
    for (const v of ver) expect(v.trim().length).toBeGreaterThan(5);
  });
});
