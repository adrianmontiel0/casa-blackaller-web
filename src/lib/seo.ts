import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/i18n/config";

// SEO helpers (RD-23): canonical, hreflang alternates and the public page list, all absolute from
// NEXT_PUBLIC_SITE_URL (OQ-17), the single source of the site origin.

/**
 * Origin of the site. The client's domain is still unknown (client-pending, P-02): until
 * NEXT_PUBLIC_SITE_URL is set, the reserved `.invalid` placeholder origin is used, which can never
 * resolve to a real site.
 */
export const SITE_URL = (process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://sitio-pendiente.invalid").replace(/\/+$/, "");


/** Public pages (indexable, in the sitemap with alternates). gracias, p/* and /panel never are. */
export const PUBLIC_PATHS = ["/", "/la-casa", "/experiencias/agua", "/experiencias/tierra", "/reservar", "/aviso-de-privacidad"] as const;
export type PublicPath = (typeof PUBLIC_PATHS)[number];

/** Absolute URL of a page in a language; the language root is `/<lang>/` (the R02 form). */
export function localizedUrl(lang: Locale, path: PublicPath): string {
  return `${SITE_URL}/${lang}${path === "/" ? "/" : path}`;
}

/** hreflang map: the 4 languages plus x-default → Spanish (R02-3). */
export function languageAlternates(path: PublicPath): Record<Locale | "x-default", string> {
  const entries = LOCALES.map((lang) => [lang, localizedUrl(lang, path)] as const);
  return { ...Object.fromEntries(entries), "x-default": localizedUrl(DEFAULT_LOCALE, path) } as Record<
    Locale | "x-default",
    string
  >;
}

/** `alternates` for a public page's generateMetadata: canonical plus the 5 hreflang links. */
export function pageAlternates(lang: Locale, path: PublicPath): NonNullable<Metadata["alternates"]> {
  return { canonical: localizedUrl(lang, path), languages: languageAlternates(path) };
}

const OG_LOCALES: Record<Locale, string> = { es: "es_MX", en: "en_US", fr: "fr_FR", de: "de_DE" };

/** Open Graph for a page in its language with an absolute image URL (R04-2, OQ-17). */
export function openGraph(
  lang: Locale,
  { title, description, image, url }: { title: string; description: string; image: string; url?: string },
): NonNullable<Metadata["openGraph"]> {
  return {
    type: "website",
    siteName: "Casa Blackaller",
    locale: OG_LOCALES[lang],
    title,
    description,
    images: [{ url: `${SITE_URL}${image}` }],
    ...(url ? { url } : {}),
  };
}
