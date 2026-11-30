import type { Dictionary } from "@/i18n/dictionary";

// Package catalogue (RD-30, OQ-10). The paquete select of the experience pages submits a stable,
// language-independent key; D1 stores that key; the panel and the owner email show the label from
// the dictionary of the language at hand. Keys follow the card order of each page.

type Mundo = "agua" | "tierra";
type Source = { mundo: Mundo; index: 0 | 1 | 2 } | { mundo: null };

const CATALOGUE = {
  "bautismo-de-buceo": { mundo: "agua", index: 0 },
  "pecios-y-arrecife": { mundo: "agua", index: 1 },
  "mar-abierto": { mundo: "agua", index: 2 },
  "sierra-de-la-laguna": { mundo: "tierra", index: 0 },
  "pinturas-rupestres": { mundo: "tierra", index: 1 },
  "volcan-tres-virgenes": { mundo: "tierra", index: 2 },
  /** The "not sure yet" option shared by both forms (form.aunNoSe). */
  "aun-no-se": { mundo: null },
} as const satisfies Record<string, Source>;

export type PaqueteKey = keyof typeof CATALOGUE;

export const PAQUETE_KEYS = Object.keys(CATALOGUE) as [PaqueteKey, ...PaqueteKey[]];

export const isPaquete = (value: string): value is PaqueteKey => Object.hasOwn(CATALOGUE, value);

/** Keys of one experience page's cards, in card order (without "aun-no-se"). */
export function paquetesDe(mundo: Mundo): PaqueteKey[] {
  return PAQUETE_KEYS.filter((key) => CATALOGUE[key].mundo === mundo);
}

/** The localized label of a package key. */
export function paqueteLabel(key: PaqueteKey, dict: Dictionary): string {
  const source: Source = CATALOGUE[key];
  if (source.mundo === null) return dict.form.aunNoSe;
  const title = dict.experience[source.mundo].packages[source.index]?.title;
  if (!title) throw new Error(`paquetes: no label for ${key}`);
  return title;
}
