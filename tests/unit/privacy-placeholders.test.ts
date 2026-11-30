// @prod-safe — reads the dictionaries only.
// Carry-forward (tcv-g1, g34): every legal datum of the privacy notice stays a [placeholder] in all
// four languages until the client provides it and a lawyer reviews the text (P-02, R03, R08).
import { describe, expect, it } from "vitest";
import de from "@/i18n/de.json";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import fr from "@/i18n/fr.json";

const LEGAL_TOKENS = [
  "[razón social]",
  "[domicilio]",
  "[RFC]",
  "[correo de privacidad]",
  "[plazo de respuesta]",
  "[fecha de última actualización]",
  "[detalle de cookies técnicas por confirmar]",
];

const strings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];

describe.each([["es", es], ["en", en], ["fr", fr], ["de", de]] as const)("privacy.* in %s", (_lang, dict) => {
  const text = strings((dict as { privacy: unknown }).privacy).join("\n");

  it("keeps every legal datum as its [placeholder]", () => {
    for (const token of LEGAL_TOKENS) expect(text, token).toContain(token);
  });

  it("contains no real-looking legal or contact data", () => {
    const outside = text.replace(/\[[^\]]*\]/g, "");
    expect(outside).not.toMatch(/[^\s@]+@[^\s@]+\.[a-z]{2,}/i); // email
    expect(outside).not.toMatch(/\b[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}\b/); // RFC
    expect(outside).not.toMatch(/\+?\d[\d\s().-]{6,}\d/); // phone-shaped
    expect(outside).not.toMatch(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/); // dates
    expect(outside).not.toMatch(/\b\d+\s*(días|days|jours|Tage)\b/i); // response time
  });
});
