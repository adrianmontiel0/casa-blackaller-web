import type { MetadataRoute } from "next";
import { LOCALES } from "@/i18n/config";
import { languageAlternates, localizedUrl, PUBLIC_PATHS } from "@/lib/seo";

// R02-5 / OQ-21: every public page in the 4 languages, each with its hreflang alternates.
// gracias, p/* and /panel are private and never listed.
export default function sitemap(): MetadataRoute.Sitemap {
  return LOCALES.flatMap((lang) =>
    PUBLIC_PATHS.map((path) => ({ url: localizedUrl(lang, path), alternates: { languages: languageAlternates(path) } })),
  );
}
