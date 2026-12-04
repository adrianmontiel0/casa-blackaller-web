// Change medios-la-casa (design D-1, D-3): derivatives of the owner's photos and video from the
// committed manifest (src/lib/medios/manifest.json) into the git-ignored staging directory
// .medios/media/<id>/<width>.<avif|webp|jpg> (video: .medios/media/<id>/<height>.<mp4|webm>).
// - Photos: EXIF orientation applied (sharp .rotate()), resized only (no filters, no colour edits;
//   the sources are sRGB), every metadata block stripped (EXIF incl. GPS, XMP, IPTC, ICC: sharp's
//   default output keeps none), widths from ANCHOS capped at the original's width.
// - Video: trimmed to `duracion` s from `inicio`, 1080p, H.264 High CRF 26 capped at 3.5 Mbit/s +
//   VP9 WebM constrained to 3 Mbit/s (≈ 4 MB for 9 s), no audio
//   track, +faststart, metadata dropped; the poster is a frame of the source taken by ffmpeg.
// Read-only on the originals (MEDIOS_ORIGENES, default ../medios-originales next to the repo). Existing
// outputs are skipped unless --forzar. Usage:
//   node scripts/medios/generar.ts [--forzar] [--solo id1,id2]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp, { type Sharp } from "sharp";
import { anchosDe, claveFoto, claveVideo, FORMATOS_FOTO, type FormatoFoto } from "../../src/lib/medios/claves.ts";

const RAIZ = path.resolve(import.meta.dirname, "../..");
export const STAGING = path.join(RAIZ, ".medios");
const ORIGENES = process.env["MEDIOS_ORIGENES"] ?? new URL("../../../medios-originales", import.meta.url).pathname;

type Foto = { id: string; src: string; w: number; h: number; cuadro?: number };
type Video = { id: string; src: string; inicio: number; duracion: number; alto: number };
const manifiesto = JSON.parse(readFileSync(path.join(RAIZ, "src/lib/medios/manifest.json"), "utf8")) as { fotos: Foto[]; videos: Video[] };

const args = process.argv.slice(2);
const forzar = args.includes("--forzar");
const soloArg = args[args.indexOf("--solo") + 1];
const solo = args.includes("--solo") && soloArg ? new Set(soloArg.split(",")) : null;

/** Write through a temporary name so an interrupted run never leaves a truncated derivative. */
function escribir(destino: string, datos: Buffer) {
  mkdirSync(path.dirname(destino), { recursive: true });
  const tmp = `${destino}.tmp`;
  writeFileSync(tmp, datos);
  renameSync(tmp, destino);
}

const CODIFICAR: Record<FormatoFoto, (s: Sharp) => Sharp> = {
  avif: (s) => s.avif({ quality: 52, effort: 5, chromaSubsampling: "4:2:0" }),
  webp: (s) => s.webp({ quality: 78, effort: 5 }),
  jpg: (s) => s.jpeg({ quality: 80, mozjpeg: true, progressive: true }),
};

async function fuenteDe(f: Foto): Promise<Buffer> {
  const ruta = path.join(ORIGENES, f.src);
  if (f.cuadro === undefined) return readFileSync(ruta);
  // A video poster: one PNG frame at `cuadro` seconds, full resolution, no colour conversion.
  return execFileSync("ffmpeg", ["-v", "error", "-ss", String(f.cuadro), "-i", ruta, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"], {
    maxBuffer: 256 * 1024 * 1024,
  });
}

let hechos = 0;
let saltados = 0;
const resumen: Record<string, number> = {};
for (const f of manifiesto.fotos) {
  if (solo && !solo.has(f.id)) continue;
  const anchos = anchosDe(f.w);
  const salidas = anchos.flatMap((a) => FORMATOS_FOTO.map((fmt) => ({ a, fmt, ruta: path.join(STAGING, claveFoto(f.id, a, fmt)) })));
  if (!forzar && salidas.every((s) => existsSync(s.ruta))) {
    saltados++;
    for (const s of salidas) resumen[path.relative(STAGING, s.ruta)] = statSync(s.ruta).size;
    continue;
  }
  const base = sharp(await fuenteDe(f), { failOn: "none", limitInputPixels: false }).rotate();
  const { info } = await base.clone().raw().toBuffer({ resolveWithObject: true });
  // Posters are taken at the video's resolution and scaled to the manifest width; photos must match it.
  if (f.cuadro === undefined && (info.width !== f.w || info.height !== f.h)) {
    throw new Error(`${f.id}: el original orientado mide ${info.width}x${info.height}, el manifiesto dice ${f.w}x${f.h}`);
  }
  for (const s of salidas) {
    const datos = await CODIFICAR[s.fmt](base.clone().resize({ width: s.a, withoutEnlargement: true })).toBuffer();
    escribir(s.ruta, datos);
    resumen[path.relative(STAGING, s.ruta)] = datos.length;
  }
  hechos++;
  console.log(`foto ${f.id}: ${anchos.join("/")} × ${FORMATOS_FOTO.join("/")}`);
}

for (const v of manifiesto.videos) {
  if (solo && !solo.has(v.id)) continue;
  const fuente = path.join(ORIGENES, v.src);
  const comunes = ["-v", "error", "-y", "-ss", String(v.inicio), "-t", String(v.duracion), "-i", fuente, "-an", "-sn", "-dn", "-map_metadata", "-1", "-vf", `scale=-2:${v.alto},format=yuv420p`];
  const mp4 = path.join(STAGING, claveVideo(v.id, v.alto, "mp4"));
  const webm = path.join(STAGING, claveVideo(v.id, v.alto, "webm"));
  mkdirSync(path.dirname(mp4), { recursive: true });
  if (forzar || !existsSync(mp4)) {
    execFileSync("ffmpeg", [...comunes, "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-maxrate", "3500k", "-bufsize", "7000k", "-profile:v", "high", "-movflags", "+faststart", `${mp4}.tmp.mp4`]);
    renameSync(`${mp4}.tmp.mp4`, mp4);
  }
  if (forzar || !existsSync(webm)) {
    execFileSync("ffmpeg", [...comunes, "-c:v", "libvpx-vp9", "-crf", "36", "-b:v", "3000k", "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", `${webm}.tmp.webm`]);
    renameSync(`${webm}.tmp.webm`, webm);
  }
  resumen[path.relative(STAGING, mp4)] = statSync(mp4).size;
  resumen[path.relative(STAGING, webm)] = statSync(webm).size;
  console.log(`video ${v.id}: ${v.duracion} s desde ${v.inicio} s, ${v.alto}p mp4 + webm, sin audio`);
}

if (!solo) writeFileSync(path.join(STAGING, "resumen.json"), JSON.stringify(resumen, null, 2));
console.log(`listo: ${hechos} fotos generadas, ${saltados} ya existían; ${Object.keys(resumen).length} archivos en ${path.relative(RAIZ, STAGING)}/`);
