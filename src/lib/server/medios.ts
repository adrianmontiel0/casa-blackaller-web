// Change medios-la-casa (design D-2): serves one derivative from the R2 bucket MEDIA. Only keys of the
// form media/<id>/<n>.<avif|webp|jpg|mp4|webm> reach R2 (src/lib/medios/claves.ts analizarClave);
// everything else, and every missing object, is a 404 that is never cached. Found objects are
// immutable (a changed crop gets a new id), carry their ETag (If-None-Match → 304) and answer byte
// ranges (Safari needs 206 to play video).
import { analizarClave, CACHE_INMUTABLE, TIPOS } from "@/lib/medios/claves";

const NO_CACHE = { "Cache-Control": "no-store" };

function noEncontrado(): Response {
  return new Response("not found", { status: 404, headers: { ...NO_CACHE, "Content-Type": "text/plain; charset=utf-8" } });
}

/** `GET`/`HEAD` of a media key against a bucket (absent bucket → 503). */
export async function servirMedio(clave: string, request: Request, bucket: R2Bucket | undefined): Promise<Response> {
  const partes = analizarClave(clave);
  if (!partes) return noEncontrado();
  if (!bucket) return new Response("unavailable", { status: 503, headers: NO_CACHE });
  const rango = request.headers.get("range");
  const esVideo = partes.formato === "mp4" || partes.formato === "webm";
  let objeto: R2ObjectBody | null;
  try {
    objeto = await bucket.get(clave, rango && esVideo ? { range: request.headers } : undefined);
  } catch {
    // R2 rejects an unsatisfiable range; report the size so the client can retry.
    const cabeza = await bucket.head(clave);
    if (!cabeza) return noEncontrado();
    return new Response(null, { status: 416, headers: { ...NO_CACHE, "Content-Range": `bytes */${cabeza.size}` } });
  }
  if (!objeto) return noEncontrado();
  const headers = new Headers({
    "Content-Type": TIPOS[partes.formato],
    "Cache-Control": CACHE_INMUTABLE,
    ETag: objeto.httpEtag,
    "Accept-Ranges": esVideo ? "bytes" : "none",
  });
  if (request.headers.get("if-none-match") === objeto.httpEtag) {
    objeto.body.cancel().catch(() => {});
    return new Response(null, { status: 304, headers });
  }
  const parcial = rango && esVideo && objeto.range && (objeto.range.offset ?? 0) + (objeto.range.length ?? objeto.size) <= objeto.size;
  if (parcial && objeto.range) {
    const inicio = objeto.range.offset ?? 0;
    const largo = objeto.range.length ?? objeto.size - inicio;
    headers.set("Content-Range", `bytes ${inicio}-${inicio + largo - 1}/${objeto.size}`);
    headers.set("Content-Length", String(largo));
    return new Response(request.method === "HEAD" ? null : objeto.body, { status: 206, headers });
  }
  headers.set("Content-Length", String(objeto.size));
  if (request.method === "HEAD") objeto.body.cancel().catch(() => {});
  return new Response(request.method === "HEAD" ? null : objeto.body, { status: 200, headers });
}
