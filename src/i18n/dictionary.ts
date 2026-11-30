// Dictionary loader (RD-21). Server-only by convention: client islands receive the strings they
// need as props, so the four JSON files never ship to the browser.
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import de from "./de.json";
import en from "./en.json";
import es from "./es.json";
import fr from "./fr.json";

export type Dictionary = typeof es;

// en/fr/de carry "_review": true (drafts pending native review); the shape is es's.
const DICTIONARIES: Record<Locale, Dictionary> = { es, en, fr, de };

export function getDictionary(lang: Locale): Dictionary {
  // generateMetadata runs before the [lang] layout's 404 for an unknown first segment (/pt/...):
  // answer 404 here too instead of throwing on an undefined dictionary.
  if (!isLocale(lang)) notFound();
  return DICTIONARIES[lang];
}
