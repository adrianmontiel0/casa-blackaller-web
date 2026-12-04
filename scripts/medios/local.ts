// Change medios-la-casa (design D-2): loads the staging derivatives into the LOCAL R2 bucket MEDIA
// (Miniflare state in .wrangler/state, the one `npm run preview` / wrangler dev and Playwright use),
// with the same Content-Type and Cache-Control the remote upload sets. Objects already present with
// the same size are skipped. Never touches a remote bucket. Without a staging directory (machine
// without the owner's originals) it warns and exits 0. Usage: node scripts/medios/local.ts
import { readFileSync, statSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { CACHE_INMUTABLE } from "../../src/lib/medios/claves.ts";
import { objetosStaging } from "./archivos.ts";

type R2Local = {
  head(key: string): Promise<{ size: number } | null>;
  put(key: string, value: Uint8Array, options: { httpMetadata: { contentType: string; cacheControl: string } }): Promise<unknown>;
};

const objetos = objetosStaging();
if (objetos.length === 0) {
  console.warn("medios: no hay .medios/media (corre `node scripts/medios/generar.ts`); el R2 local queda como está");
  process.exit(0);
}
const proxy = await getPlatformProxy<{ MEDIA: R2Local }>({ persist: true });
try {
  let subidos = 0;
  for (const o of objetos) {
    const tam = statSync(o.archivo).size;
    const actual = await proxy.env.MEDIA.head(o.clave);
    if (actual && actual.size === tam) continue;
    await proxy.env.MEDIA.put(o.clave, new Uint8Array(readFileSync(o.archivo)), { httpMetadata: { contentType: o.tipo, cacheControl: CACHE_INMUTABLE } });
    subidos++;
  }
  console.log(`medios: ${subidos} objetos cargados en el R2 local, ${objetos.length - subidos} ya estaban (${objetos.length} en total)`);
} finally {
  await proxy.dispose();
}
