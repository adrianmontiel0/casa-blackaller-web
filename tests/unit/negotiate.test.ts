// @prod-safe — pure: Accept-Language negotiation; no network, no storage.
// R02-1 (task 2.1): pure Accept-Language negotiation over es/en/fr/de, Spanish by default.
import { describe, expect, it } from "vitest";
import { negotiateLocale } from "@/i18n/negotiate";

describe("negotiateLocale", () => {
  it("de-DE → de", () => expect(negotiateLocale("de-DE")).toBe("de"));
  it("no header → es", () => {
    expect(negotiateLocale(null)).toBe("es");
    expect(negotiateLocale(undefined)).toBe("es");
    expect(negotiateLocale("")).toBe("es");
  });
  it("fr-CA,en;q=0.8 → fr", () => expect(negotiateLocale("fr-CA,en;q=0.8")).toBe("fr"));
  it("unsupported → es", () => expect(negotiateLocale("pt-BR,ja;q=0.9")).toBe("es"));
  it("honours q values over order", () => expect(negotiateLocale("en;q=0.3,de;q=0.9")).toBe("de"));
  it("skips unsupported languages to the next supported one", () => expect(negotiateLocale("pt-BR,en-US;q=0.7")).toBe("en"));
  it("ignores q=0 and the wildcard", () => {
    expect(negotiateLocale("en;q=0,fr;q=0.5")).toBe("fr");
    expect(negotiateLocale("*")).toBe("es");
  });
  it("is case-insensitive and tolerates spaces", () => expect(negotiateLocale(" EN-gb ; q=0.9 , es;q=0.1")).toBe("en"));
  it("ignores malformed q values", () => expect(negotiateLocale("de;q=abc,fr;q=0.4")).toBe("fr"));
});
