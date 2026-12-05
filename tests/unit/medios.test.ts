// Change medios-la-casa: the media manifest, derivative keys, <Foto> markup, the /la-casa mosaic rows,
// the media route handler (fake bucket) and the owner's copy corrections in the four dictionaries.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Foto } from "@/components/site/Foto";
import de from "@/i18n/de.json";
import en from "@/i18n/en.json";
import es from "@/i18n/es.json";
import fr from "@/i18n/fr.json";
import { altoDe, analizarClave, anchosDe, ANCHOS, claveFoto, claveVideo, esIdValido, srcRespaldo, srcsetDe, TIPOS, type FotoDatos } from "@/lib/medios/claves";
import { entradaFoto, foto, MANIFIESTO, video } from "@/lib/medios/fotos";
import { idsDeSeccion, RECAMARAS, SECCIONES_CASA } from "@/lib/medios/la-casa";
import { filasDe, mosaico } from "@/lib/medios/mosaico";
import { servirMedio } from "@/lib/server/medios";

const RAIZ = path.resolve(import.meta.dirname, "../..");
const LOCALES = ["es", "en", "fr", "de"] as const;
const DICTS = { es, en, fr, de };

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

describe("media manifest", () => {
  const ids = MANIFIESTO.fotos.map((f) => f.id);

  it("has unique, URL-safe ids, oriented sizes and a source for every photo", () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of MANIFIESTO.fotos) {
      expect(esIdValido(f.id), f.id).toBe(true);
      expect(f.w, f.id).toBeGreaterThan(0);
      expect(f.h, f.id).toBeGreaterThan(0);
      expect(f.o, f.id).toBe(f.h > f.w ? "v" : "h");
      expect(f.src, f.id).toMatch(/^(final ALL\/|Viaje a Pinturas Rupestres\/|Airbnb-recorrido\/|GX010354\.MP4$)/);
    }
  });

  it("carries a non-empty alt in es, en, fr and de for every photo, never a placeholder", () => {
    for (const f of MANIFIESTO.fotos) {
      for (const l of LOCALES) {
        expect(f.alt[l]?.trim().length ?? 0, `${f.id} ${l}`).toBeGreaterThan(8);
        expect(f.alt[l], `${f.id} ${l}`).not.toMatch(/pendiente|pending|\[|TODO/i);
      }
      // Each language is its own text (at least one differs from Spanish).
      expect(new Set(LOCALES.map((l) => f.alt[l])).size, f.id).toBeGreaterThan(1);
    }
  });

  it("never includes a privacy-excluded photo (street, neighbours, plates)", () => {
    for (const excluida of ["DSC08474", "DSC08508", "DSC08616", "DSC08399"]) {
      expect(MANIFIESTO.excluidas).toContain(excluida);
      expect(MANIFIESTO.fotos.filter((f) => f.src.includes(excluida)), excluida).toEqual([]);
    }
    expect(MANIFIESTO.excluidasRecorrido.length).toBeGreaterThan(0);
    for (const { archivo, motivo } of MANIFIESTO.excluidasRecorrido) {
      expect(motivo.length, archivo).toBeGreaterThan(5);
      expect(MANIFIESTO.fotos.filter((f) => f.src === `Airbnb-recorrido/${archivo}`), archivo).toEqual([]);
    }
    // Change navegacion-home (design D-8): the animal photos of "Fotos adicionales" (whale shark, mobula
    // rays) are excluded from the tour; their files stay with the owner's originals and in R2.
    for (const id of ["ab-93-24-fotos-adicionales", "ab-94-24-fotos-adicionales"]) {
      expect(MANIFIESTO.fotos.map((f) => f.id), id).not.toContain(id);
      expect(MANIFIESTO.excluidasRecorrido.map((e) => e.archivo)).toContain(id.replace(/^ab-/, "") + ".jpg");
    }
    expect(MANIFIESTO.fotos.filter((f) => f.espacio === "Fotos adicionales").map((f) => f.id)).toEqual(["ab-91-24-fotos-adicionales", "ab-92-24-fotos-adicionales"]);
    // No "guesthouse" folder photo (not in the listing tour) and no superseded bedroom layout.
    expect(MANIFIESTO.fotos.filter((f) => /guesthouse|DSC08285|DSC08290|bis\./.test(f.src))).toEqual([]);
  });

  it("resolves every media id referenced in src/ (a typo would 404 in production)", () => {
    const referidos = new Set<string>();
    for (const file of archivos(path.join(RAIZ, "src"))) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/"((?:dsc\d{5}|pr-\d{8}-\d{6}|ab-\d{2}-\d{2}-[a-z0-9-]+|gx010354)(?:-poster)?)"/g)) referidos.add(m[1]!);
    }
    expect(referidos.size).toBeGreaterThan(20);
    for (const id of referidos) {
      if (id === "gx010354") expect(() => video(id, "es")).not.toThrow();
      else expect(() => entradaFoto(id), id).not.toThrow();
    }
    expect(() => entradaFoto("no-existe")).toThrow();
  });

  it("maps the /la-casa sections to the Airbnb tour, in its order, with every tour photo used once", () => {
    const usados = SECCIONES_CASA.flatMap((s) => idsDeSeccion(s.id));
    const recorrido = MANIFIESTO.fotos.filter((f) => f.espacio !== undefined).map((f) => f.id);
    expect([...usados].sort()).toEqual([...recorrido].sort());
    for (const s of SECCIONES_CASA) expect(idsDeSeccion(s.id).length, s.id).toBeGreaterThan(0);
    // Bedrooms: each holds its own bedroom photos and its bathroom (same number in the tour).
    for (const [k, id] of RECAMARAS.entries()) {
      const espacios = new Set(idsDeSeccion(id).map((i) => entradaFoto(i).espacio));
      expect([...espacios], id).toEqual([`Recámara ${k + 1}`, `Baño completo ${k + 1}`]);
    }
    // 88 until change navegacion-home excluded the two animal photos of "Fotos adicionales" (D-8).
    expect(usados.length).toBe(86);
  });

  it("describes the looping video and its poster", () => {
    const v = video("gx010354", "en");
    expect(v.mp4).toBe("/media/gx010354/1080.mp4");
    expect(v.webm).toBe("/media/gx010354/1080.webm");
    expect(v.poster.id).toBe("gx010354-poster");
    const entrada = MANIFIESTO.videos[0]!;
    expect(entrada.duracion).toBeGreaterThanOrEqual(8);
    expect(entrada.duracion).toBeLessThanOrEqual(10);
  });
});

describe("derivative keys", () => {
  it("builds media/<id>/<width>.<ext> keys and their URLs", () => {
    expect(claveFoto("dsc08996", 1200, "avif")).toBe("media/dsc08996/1200.avif");
    expect(claveVideo("gx010354", 1080, "mp4")).toBe("media/gx010354/1080.mp4");
    expect(() => claveFoto("../x", 480, "jpg")).toThrow();
    expect(TIPOS.avif).toBe("image/avif");
    expect(TIPOS.jpg).toBe("image/jpeg");
  });

  it("caps the widths at the original and never upscales", () => {
    expect(anchosDe(7952)).toEqual([...ANCHOS]);
    expect(anchosDe(2560)).toEqual([480, 800, 1200, 1800, 2400]);
    expect(anchosDe(1920)).toEqual([480, 800, 1200, 1800]);
    expect(anchosDe(300)).toEqual([300]);
    expect(altoDe(7952, 5304, 1200)).toBe(800);
  });

  it("accepts only well-formed keys in the route", () => {
    expect(analizarClave("media/dsc08996/1200.avif")).toEqual({ id: "dsc08996", tamano: 1200, formato: "avif" });
    expect(analizarClave("media/gx010354/1080.mp4")?.formato).toBe("mp4");
    for (const mala of ["media/../x/1.jpg", "media/dsc08996/1200.png", "otra/dsc08996/1200.jpg", "media/dsc08996/0.jpg", "media/DSC/1200.jpg", "media/dsc08996/1200.jpg/x"]) {
      expect(analizarClave(mala), mala).toBeNull();
    }
  });
});

describe("<Foto>", () => {
  const f: FotoDatos = foto("dsc08996", "es");

  it("renders AVIF and WebP sources and a JPG img with srcset, sizes, width/height and lazy loading", () => {
    const html = renderToStaticMarkup(createElement(Foto, { foto: f, sizes: "100vw" }));
    expect(html).toContain('<picture class="foto" data-foto="dsc08996">');
    expect(html).toContain(`<source type="image/avif" srcSet="${srcsetDe(f, "avif")}" sizes="100vw"/>`);
    expect(html).toContain(`<source type="image/webp" srcSet="${srcsetDe(f, "webp")}" sizes="100vw"/>`);
    expect(srcsetDe(f, "jpg")).toBe(
      "/media/dsc08996/480.jpg 480w, /media/dsc08996/800.jpg 800w, /media/dsc08996/1200.jpg 1200w, /media/dsc08996/1800.jpg 1800w, /media/dsc08996/2400.jpg 2400w",
    );
    expect(html).toContain(`src="${srcRespaldo(f)}"`);
    expect(srcRespaldo(f)).toBe("/media/dsc08996/1200.jpg");
    expect(html).toContain('width="1200" height="800"');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain("fetchPriority");
    expect(html).toContain(`alt="${f.alt}"`);
  });

  it("makes the hero eager and high priority", () => {
    const html = renderToStaticMarkup(createElement(Foto, { foto: f, sizes: "100vw", className: "bg", prioridad: true }));
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchPriority="high"');
    expect(html).toContain('class="bg"');
  });

  it("keeps a static file as the plain <img> it was", () => {
    const html = renderToStaticMarkup(createElement(Foto, { foto: { src: "/assets/img/casa-fachada.jpg", alt: "Fachada" }, sizes: "50vw" }));
    expect(html).toBe('<img class="photo" src="/assets/img/casa-fachada.jpg" alt="Fachada" loading="lazy"/>');
  });
});

describe("/la-casa mosaic rows", () => {
  it("never leaves a lone photo in a row of a multi-photo section and keeps every photo", () => {
    for (let n = 1; n <= 20; n++) {
      const filas = filasDe(n);
      expect(filas.reduce((a, b) => a + b, 0), String(n)).toBe(n);
      for (const k of filas) expect(k).toBeLessThanOrEqual(3);
      if (n > 1) expect(filas.every((k) => k >= 2), String(n)).toBe(true);
    }
    expect(filasDe(4)).toEqual([2, 2]);
    expect(filasDe(6)).toEqual([2, 2, 2]);
    expect(filasDe(13)).toEqual([2, 3, 3, 3, 2]);
  });

  it("gives each photo a sizes hint and its place in the section", () => {
    const fotos = idsDeSeccion("sala").map((i) => foto(i, "es"));
    const celdas = mosaico(fotos).flat();
    expect(celdas.map((c) => c.indice)).toEqual(fotos.map((_, k) => k));
    for (const c of celdas) expect(c.sizes).toMatch(/^\(min-width: 980px\) \d+vw, \d+vw$/);
  });
});

describe("media route handler", () => {
  type Obj = { body: ReadableStream; size: number; httpEtag: string; key: string; range?: { offset?: number; length?: number } };
  const datos = new Uint8Array(1000).fill(7);
  const bucket = {
    async get(key: string, options?: { range?: Headers | { offset?: number; length?: number } }): Promise<Obj | null> {
      if (key !== "media/dsc08996/1200.avif" && key !== "media/gx010354/1080.mp4") return null;
      let offset = 0;
      let length = datos.length;
      const r = options?.range instanceof Headers ? options.range.get("range") : null;
      const m = r ? /bytes=(\d+)-(\d+)?/.exec(r) : null;
      if (m) {
        offset = Number(m[1]);
        length = (m[2] ? Number(m[2]) : datos.length - 1) - offset + 1;
      }
      return { key, size: datos.length, httpEtag: '"e1"', body: new Blob([datos.slice(offset, offset + length)]).stream(), ...(m ? { range: { offset, length } } : {}) };
    },
    async head() {
      return null;
    },
    async put() {},
    async delete() {},
  } as unknown as R2Bucket;
  const req = (headers: Record<string, string> = {}, method = "GET") => new Request("http://x/media/x", { method, headers });

  it("serves a derivative with its type, immutable caching and ETag", async () => {
    const r = await servirMedio("media/dsc08996/1200.avif", req(), bucket);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/avif");
    expect(r.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(r.headers.get("etag")).toBe('"e1"');
    expect((await r.arrayBuffer()).byteLength).toBe(1000);
  });

  it("answers 404 (never cached) for a missing object or a malformed key, 503 without the bucket", async () => {
    for (const clave of ["media/dsc09999/1200.avif", "media/../etc/1.jpg", "media/dsc08996/1200.gif"]) {
      const r = await servirMedio(clave, req(), bucket);
      expect(r.status, clave).toBe(404);
      expect(r.headers.get("cache-control"), clave).toBe("no-store");
    }
    expect((await servirMedio("media/dsc08996/1200.avif", req(), undefined)).status).toBe(503);
  });

  it("answers 304 to a matching If-None-Match and 206 to a video byte range", async () => {
    expect((await servirMedio("media/dsc08996/1200.avif", req({ "if-none-match": '"e1"' }), bucket)).status).toBe(304);
    const r = await servirMedio("media/gx010354/1080.mp4", req({ range: "bytes=0-99" }), bucket);
    expect(r.status).toBe(206);
    expect(r.headers.get("content-range")).toBe("bytes 0-99/1000");
    expect(r.headers.get("content-length")).toBe("100");
    expect(r.headers.get("accept-ranges")).toBe("bytes");
  });
});

describe("owner corrections in the dictionaries", () => {
  it("never mentions a guest house in any language", () => {
    for (const l of LOCALES) {
      expect(JSON.stringify(DICTS[l]), l).not.toMatch(/casa de huéspedes|guest ?house|maison d[’']h[ôo]tes|maison d[’']amis|gästehaus/i);
    }
  });

  it("states the dive pit is part of the house, not of the development", () => {
    expect(es.home.casa.spots[5]?.text).toMatch(/casa/);
    for (const l of LOCALES) {
      const d = DICTS[l];
      expect(JSON.stringify([d.home.casa.spots[5], d.experience.agua.bandLead, d.experience.agua.points]), l).not.toMatch(/residencial|residence|résidence|Anlage/);
    }
  });

  it("names four bedrooms with their beds and a house capacity of 10", () => {
    for (const l of LOCALES) {
      const r = DICTS[l].home.rooms;
      expect(r.names, l).toHaveLength(4);
      expect(r.camas, l).toHaveLength(4);
      expect(r.features, l).toHaveLength(4);
      expect(r.capacity, l).toMatch(/\b10\b/);
      expect(JSON.stringify(r), l).not.toMatch(/\[(n|cama|baño|vista|terraza|nombre|bed|bath|view|lit|Bett)\]|pendiente|pending|à venir|folgt/);
    }
    expect(es.home.rooms.camas).toEqual(["1 cama queen", "2 camas matrimoniales + 1 sofá cama", "2 camas matrimoniales + 1 sofá cama", "1 cama king"]);
  });

  it("has a title for every /la-casa section in every language", () => {
    for (const l of LOCALES) for (const s of SECCIONES_CASA) expect(DICTS[l].laCasa.secciones[s.id].titulo.length, `${l} ${s.id}`).toBeGreaterThan(2);
  });
});
