// Change medios-la-casa (design D-2): uploads the staging derivatives to a REMOTE R2 bucket with
// `wrangler r2 object put`, setting Content-Type and Cache-Control "public, max-age=31536000,
// immutable" on every object. Run by the Lead after the owner approves; never by tests.
//   node scripts/medios/subir.ts --env preview [--simular]
//   --env dev        → casa-blackaller-media-dev       (top-level binding, no --env flag for wrangler)
//   --env preview    → casa-blackaller-media-preview   (what deploy:preview reads, D-33)
//   --env production → casa-blackaller-media
// --simular prints the commands without running them. Concurrency 4; stops on the first failure.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { CACHE_INMUTABLE } from "../../src/lib/medios/claves.ts";
import { objetosStaging, type Objeto } from "./archivos.ts";

const BUCKETS = { dev: "casa-blackaller-media-dev", preview: "casa-blackaller-media-preview", production: "casa-blackaller-media" } as const;
type Entorno = keyof typeof BUCKETS;

const args = process.argv.slice(2);
const pedido = args.includes("--env") ? args[args.indexOf("--env") + 1] : undefined;
if (!pedido || !(pedido in BUCKETS)) {
  console.error("uso: node scripts/medios/subir.ts --env <dev|preview|production> [--simular]");
  process.exit(2);
}
const entorno = pedido as Entorno;
const simular = args.includes("--simular");
const bucket = BUCKETS[entorno];
// The bucket must still be the one wrangler.jsonc binds as MEDIA for that environment.
const config = readFileSync(path.resolve(import.meta.dirname, "../../wrangler.jsonc"), "utf8");
if (!config.includes(`"bucket_name": "${bucket}"`)) {
  console.error(`wrangler.jsonc ya no declara el bucket ${bucket}; revisa BUCKETS en este script`);
  process.exit(2);
}

function comando(o: Objeto): string[] {
  return [
    "wrangler", "r2", "object", "put", `${bucket}/${o.clave}`,
    "--file", o.archivo,
    "--content-type", o.tipo,
    "--cache-control", CACHE_INMUTABLE,
    "--remote",
    ...(entorno === "dev" ? [] : ["--env", entorno]),
  ];
}

const objetos = objetosStaging();
if (objetos.length === 0) {
  console.error("no hay .medios/media: corre primero `node scripts/medios/generar.ts`");
  process.exit(1);
}

// Retries a failed put (network blips) with backoff before giving up.
async function subirConReintentos(o: Objeto, intentos = 5): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      return await subir(o);
    } catch (e) {
      if (i >= intentos) throw e;
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
}

function subir(o: Objeto): Promise<void> {
  return new Promise((resolve, reject) => {
    const hijo = spawn("npx", comando(o), { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    hijo.stderr.on("data", (d: Buffer) => (err += d.toString()));
    hijo.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${o.clave}: wrangler salió con ${code}\n${err}`))));
  });
}

// `--desde N` resumes an interrupted upload, skipping the first N objects (stable order).
const desde = args.includes("--desde") ? Number(args[args.indexOf("--desde") + 1]) || 0 : 0;
let siguiente = desde;
let hechos = desde;
async function trabajador() {
  while (siguiente < objetos.length) {
    const o = objetos[siguiente++]!;
    await subirConReintentos(o);
    hechos++;
    if (hechos % 50 === 0 || hechos === objetos.length) console.log(`${hechos}/${objetos.length}`);
  }
}

if (simular) {
  // Printed, never run (no process.exit here: a piped stdout would lose its tail).
  for (const o of objetos) console.log(["npx", ...comando(o)].map((p) => (/\s/.test(p) ? JSON.stringify(p) : p)).join(" "));
  console.log(`(simulación) ${objetos.length} objetos → ${bucket}`);
} else {
  await Promise.all(Array.from({ length: 4 }, trabajador));
  console.log(`listo: ${objetos.length} objetos en ${bucket}`);
}
