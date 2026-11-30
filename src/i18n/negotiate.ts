// Root language negotiation (R02-1, OQ-9, RD-22). Pure: no Next or Worker APIs, so the same module
// serves src/middleware.ts and is unit-tested in isolation.
export const LOCALES = ["es", "en", "fr", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";

const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

/**
 * Best supported locale for an `Accept-Language` header: entries ordered by q (ties keep header
 * order), q=0 and `*` ignored, matched on the primary subtag (`fr-CA` → `fr`). Spanish when
 * nothing matches or there is no header.
 */
export function negotiateLocale(header: string | null | undefined): Locale {
  if (!header) return DEFAULT_LOCALE;
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      let q = 1;
      for (const param of params) {
        const [key, value] = param.trim().split("=");
        if (key?.trim().toLowerCase() === "q") {
          const parsed = Number(value?.trim());
          q = Number.isFinite(parsed) && value?.trim() !== "" ? parsed : 0;
        }
      }
      return { primary: tag.trim().toLowerCase().split("-")[0] ?? "", q, index };
    })
    .filter((entry) => entry.q > 0 && entry.primary !== "" && entry.primary !== "*")
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked.map((entry) => entry.primary).find(isLocale) ?? DEFAULT_LOCALE;
}
