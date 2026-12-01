// @prod-safe — pure: locale href rewriting; no network, no storage.
// R02-2 (task 2.4): the language selector keeps the page and the gracias `?id`.
import { describe, expect, it } from "vitest";
import { switchLocaleHref } from "@/i18n/config";

describe("switchLocaleHref", () => {
  it("swaps only the locale segment", () => {
    expect(switchLocaleHref("/es/experiencias/agua", "", "en")).toBe("/en/experiencias/agua");
    expect(switchLocaleHref("/fr/reservar", "", "de")).toBe("/de/reservar");
  });
  it("maps the language roots to /<lang>/", () => {
    expect(switchLocaleHref("/es", "", "fr")).toBe("/fr/");
    expect(switchLocaleHref("/es/", "", "de")).toBe("/de/");
  });
  it("keeps ?id on gracias and drops every other query key", () => {
    expect(switchLocaleHref("/es/gracias", "?id=abc123", "en")).toBe("/en/gracias?id=abc123");
    expect(switchLocaleHref("/es/gracias", "?nombre=Ana&id=x1&correo=a%40b.c", "fr")).toBe("/fr/gracias?id=x1");
    expect(switchLocaleHref("/es/reservar", "?nombre=Ana", "en")).toBe("/en/reservar");
  });
  it("keeps proposal slugs untouched", () => {
    expect(switchLocaleHref("/es/p/AbC_123-xyz", "", "de")).toBe("/de/p/AbC_123-xyz");
  });
  it("keeps the non-personal ?propuesta slug on the Confirmar form (R02-2, R07-2)", () => {
    expect(switchLocaleHref("/es/reservar", "?propuesta=AbC_123-xyz", "en")).toBe("/en/reservar?propuesta=AbC_123-xyz");
    expect(switchLocaleHref("/es/reservar", "?nombre=Ana&propuesta=s1&correo=a%40b.c", "fr")).toBe("/fr/reservar?propuesta=s1");
  });
});
