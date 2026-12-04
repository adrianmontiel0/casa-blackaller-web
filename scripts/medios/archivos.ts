// Change medios-la-casa: the derivatives in the staging directory as R2 objects (key, file, type).
// Shared by scripts/medios/local.ts and scripts/medios/subir.ts.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { analizarClave, TIPOS } from "../../src/lib/medios/claves.ts";

const RAIZ = path.resolve(import.meta.dirname, "../..");
const manifiesto = JSON.parse(readFileSync(path.join(RAIZ, "src/lib/medios/manifest.json"), "utf8")) as {
  fotos: Array<{ id: string }>;
  videos: Array<{ id: string }>;
};
/** Only ids in the manifest are published; anything else left in staging (an earlier selection) is ignored, never deleted. */
const IDS = new Set([...manifiesto.fotos.map((f) => f.id), ...manifiesto.videos.map((v) => v.id)]);

export const STAGING = path.join(RAIZ, ".medios");

export type Objeto = { clave: string; archivo: string; tipo: string };

/** Every derivative of a manifest id under .medios/media, in a stable order; an invalid key fails. */
export function objetosStaging(): Objeto[] {
  const raiz = path.join(STAGING, "media");
  if (!existsSync(raiz)) return [];
  const objetos: Objeto[] = [];
  for (const id of readdirSync(raiz).sort()) {
    if (!IDS.has(id)) continue;
    for (const nombre of readdirSync(path.join(raiz, id)).sort()) {
      if (nombre.endsWith(".tmp") || nombre.includes(".tmp.")) continue;
      const clave = `media/${id}/${nombre}`;
      const partes = analizarClave(clave);
      if (!partes) throw new Error(`archivo inesperado en staging: ${clave}`);
      objetos.push({ clave, archivo: path.join(raiz, id, nombre), tipo: TIPOS[partes.formato] });
    }
  }
  return objetos;
}
