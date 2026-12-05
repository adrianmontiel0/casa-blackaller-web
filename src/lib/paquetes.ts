import type { Dictionary } from "@/i18n/dictionary";

// Package keys (RD-30, OQ-10; change paquetes-panel, design D-1, D-5). The paquete select of the
// experience pages submits a stable, language-independent key; D1 stores that key in
// `solicitudes.paquete`. Since change paquetes-panel the packages themselves live in the D1 table
// `paquetes` (edited in /panel/paquetes; `clave` is the key) and migration 0006 seeded the six
// original packages under the keys below. This module stays free of zod and drizzle so the
// validation, the email templates and the panel can share it:
//   - the key format (CLAVE_RE) and the shared "not sure yet" option (AUN_NO_SE);
//   - LEGACY: the six original keys and their dictionary labels, the fallback label of a stored
//     request whose package was later deleted in the panel (backward compatibility).

/** The "not sure yet" option shared by both experience forms (form.aunNoSe); never a D1 package. */
export const AUN_NO_SE = "aun-no-se";

/** A stable package key: a lowercase ASCII slug of at most CLAVE_MAX characters. */
export const CLAVE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const CLAVE_MAX = 80;
export const esClave = (v: string): boolean => v.length <= CLAVE_MAX && CLAVE_RE.test(v);

type Mundo = "agua" | "tierra";

/** The six packages of the original site, in card order: the keys migration 0006 seeded. */
const LEGACY = {
  "bautismo-de-buceo": { mundo: "agua", index: 0 },
  "pecios-y-arrecife": { mundo: "agua", index: 1 },
  "mar-abierto": { mundo: "agua", index: 2 },
  "sierra-de-la-laguna": { mundo: "tierra", index: 0 },
  "pinturas-rupestres": { mundo: "tierra", index: 1 },
  "volcan-tres-virgenes": { mundo: "tierra", index: 2 },
} as const satisfies Record<string, { mundo: Mundo; index: 0 | 1 | 2 }>;

export type PaqueteLegacy = keyof typeof LEGACY;

/** The six original keys (seeded by migration 0006), then AUN_NO_SE. */
export const PAQUETE_KEYS = [...(Object.keys(LEGACY) as PaqueteLegacy[]), AUN_NO_SE] as const;

export const isPaquete = (value: string): value is PaqueteLegacy | typeof AUN_NO_SE => value === AUN_NO_SE || Object.hasOwn(LEGACY, value);

/** The original keys of one world, in their original card order. */
export function paquetesDe(mundo: Mundo): PaqueteLegacy[] {
  return (Object.keys(LEGACY) as PaqueteLegacy[]).filter((key) => LEGACY[key].mundo === mundo);
}

/** The dictionary label of an original key or AUN_NO_SE (the fallback when D1 has no such package). */
export function paqueteLabel(key: PaqueteLegacy | typeof AUN_NO_SE, dict: Dictionary): string {
  if (key === AUN_NO_SE) return dict.form.aunNoSe;
  const source = LEGACY[key];
  const title = dict.experience[source.mundo].packages[source.index]?.title;
  if (!title) throw new Error(`paquetes: no label for ${key}`);
  return title;
}

/**
 * The label of any stored key: `nombres` (the D1 package's name in this language, already resolved
 * with the Spanish fallback) when the package exists, else the dictionary label of an original key,
 * else the key itself (a deleted panel package; its key is a readable slug of its name).
 */
export function etiquetaPaquete(key: string, dict: Dictionary, nombre?: string | null): string {
  if (nombre) return nombre;
  return isPaquete(key) ? paqueteLabel(key, dict) : key;
}
