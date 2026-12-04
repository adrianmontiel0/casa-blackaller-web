// @prod-safe — reads the four dictionaries only.
// R02-4 (task 2.2): the four dictionaries share one key set, en/fr/de are flagged as drafts
// pending native review, and every [placeholder] token of es survives verbatim (P-02).
import { describe, expect, it } from "vitest";
import de from "@/i18n/de.json";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import fr from "@/i18n/fr.json";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function flatten(value: Json, prefix = ""): Map<string, Json> {
  const out = new Map<string, Json>();
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      for (const [k, v] of flatten(child as Json, prefix ? `${prefix}.${key}` : key)) out.set(k, v);
    }
  } else {
    out.set(prefix, value);
  }
  return out;
}

const tokens = (text: string) => text.match(/\[[^\]]*\]/g) ?? [];
const interpolations = (text: string) => (text.match(/\{[a-z]+\}/gi) ?? []).sort();

const flatEs = flatten(es as Json);
const others = { en, fr, de } as const;

describe("i18n dictionaries", () => {
  // propuesta-documento-anticipo (Key parity): the document keys exist and the hero / amounts-note keys are gone.
  it("has the proposal document keys and no hero or amounts note", () => {
    for (const dict of [es, en, fr, de]) {
      const flat = flatten(dict as Json);
      expect(flat.has("propuesta.documento.descargarPdf")).toBe(true);
      expect(flat.has("propuesta.heroAlt")).toBe(false);
      expect(flat.has("propuesta.amountsNote")).toBe(false);
    }
  });

  it("es has content and no _review flag", () => {
    expect(flatEs.size).toBeGreaterThan(100);
    expect(flatEs.has("_review")).toBe(false);
  });

  for (const [lang, dict] of Object.entries(others)) {
    const flat = flatten(dict as Json);
    describe(lang, () => {
      it('carries "_review": true', () => expect(flat.get("_review")).toBe(true));

      it("has exactly the es key set (plus _review)", () => {
        const keys = [...flat.keys()].filter((k) => k !== "_review").sort();
        expect(keys).toEqual([...flatEs.keys()].sort());
      });

      it("keeps every [placeholder] token of es in the same key", () => {
        const missing: string[] = [];
        for (const [key, value] of flatEs) {
          if (typeof value !== "string") continue;
          const target = flat.get(key);
          for (const token of tokens(value)) {
            if (typeof target !== "string" || !target.includes(token)) missing.push(`${key}: ${token}`);
          }
        }
        expect(missing).toEqual([]);
      });

      it("keeps the same {interpolation} names in every key", () => {
        const wrong: string[] = [];
        for (const [key, value] of flatEs) {
          if (typeof value !== "string") continue;
          const target = flat.get(key);
          if (typeof target !== "string" || interpolations(target).join() !== interpolations(value).join()) wrong.push(key);
        }
        expect(wrong).toEqual([]);
      });

      it("has no empty values and no emoji", () => {
        for (const [key, value] of flat) {
          if (typeof value !== "string") continue;
          expect(value.trim(), key).not.toBe("");
          expect(value.replace(/[©®]/g, ""), key).not.toMatch(/\p{Extended_Pictographic}/u);
        }
      });
    });
  }
});

// R03 (task 4.1): the privacy notice has the 8 LFPDPPP sections, in this order, in every language.
const PRIVACY_SECTIONS = ["responsable", "datos", "finalidades", "arco", "transferencias", "cookies", "cambios", "contacto"];

describe("privacy notice dictionaries", () => {
  for (const [lang, dict] of Object.entries({ es, ...others })) {
    it(`${lang} has the 8 sections in order, each with a title and body`, () => {
      const privacy = (dict as unknown as { privacy?: { sections?: Record<string, { title: string; body: string[] }> } }).privacy;
      expect(Object.keys(privacy?.sections ?? {})).toEqual(PRIVACY_SECTIONS);
      for (const id of PRIVACY_SECTIONS) {
        const section = privacy!.sections![id]!;
        expect(section.title.trim(), `${lang} ${id}`).not.toBe("");
        expect(section.body.length, `${lang} ${id}`).toBeGreaterThan(0);
      }
      const flat = flatten(dict as Json);
      for (const key of ["privacy.title", "privacy.updated", "meta.privacidad.title", "meta.privacidad.description", "form.consent"]) {
        expect(typeof flat.get(key), `${lang} ${key}`).toBe("string");
      }
    });
  }

  it("every legal datum stays a [placeholder] in es (P-02)", () => {
    const text = JSON.stringify((es as unknown as { privacy: unknown }).privacy);
    for (const token of ["[razón social]", "[domicilio]", "[RFC]", "[correo de privacidad]", "[fecha de última actualización]"]) {
      expect(text).toContain(token);
    }
  });
});
