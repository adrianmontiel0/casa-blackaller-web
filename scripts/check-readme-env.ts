// README consistency check (tasks 3.5 and 4.5; task 9.3 / R08-3: the Cloudflare setup guide, the
// env/binding names it uses really exist, the client-pending list). Exits 1 listing every missing
// item. Runs with `npm test`. Usage: node scripts/check-readme-env.ts
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readme = readFileSync(join(root, "README.md"), "utf8");
const scripts = (JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;

const section = (title: string) => {
  const start = readme.search(new RegExp(`^## ${title}\\s*$`, "m"));
  if (start < 0) return null;
  const rest = readme.slice(start + 1);
  const next = rest.search(/^## /m);
  return next < 0 ? rest : rest.slice(0, next);
};

const failures: string[] = [];
// 3.5: the icon regeneration command is documented and really exists.
if (!scripts["icons:generate"]) failures.push('package.json has no "icons:generate" script');
const iconos = section("Iconos");
if (!iconos) failures.push('README has no "## Iconos" section');
else if (!iconos.includes("npm run icons:generate")) failures.push('"## Iconos" does not document `npm run icons:generate`');
// 4.5: a lawyer must review the privacy notice before publishing (R03).
if (!/revisión legal/i.test(readme)) failures.push('README does not mention the "revisión legal" of the privacy notice');

// 9.3 / R08-3: the Cloudflare setup guide, env/binding names that really exist, client-pending list.
const read = (f: string) => {
  try {
    return readFileSync(join(root, f), "utf8");
  } catch {
    return "";
  }
};
// Script-only variables (read by a script under scripts/ through process.env, never by the Worker,
// e.g. MEDIOS_ORIGENES of `npm run medios:generar`) are real too: they count as known when that
// script really reads them (change paquetes-panel, decision log D-99).
const scriptsLeidas = (readdirSync(join(root, "scripts"), { recursive: true }) as string[])
  .filter((f) => /\.(ts|mjs|js)$/.test(f))
  .flatMap((f) => [...read(join("scripts", f)).matchAll(/process\.env(?:\[\s*["'`]|\.)([A-Z][A-Z0-9_]+)/g)].map((m) => m[1]!));
const known = [read("wrangler.jsonc"), read("cloudflare-env.d.ts"), read(".dev.vars.example"), read(".env.preview"), read(".env.production.example"), ...scriptsLeidas].join("\n");
const REQUIRED_NAMES = [
  "DB",
  "MEDIA",
  "TURNSTILE_SECRET",
  "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
  "RESEND_API_KEY",
  "OWNER_EMAIL",
  "FROM_EMAIL",
  "FROM_NAME",
  "ACCESS_TEAM_DOMAIN",
  "ACCESS_AUD",
  "SITE_ENV",
  "NEXT_PUBLIC_SITE_URL",
];
const guide = section("Puesta en marcha en Cloudflare");
if (!guide) failures.push('README has no "## Puesta en marcha en Cloudflare" section');
else {
  for (const name of REQUIRED_NAMES) if (!new RegExp(`\`${name}\``).test(guide)) failures.push(`the setup guide does not name \`${name}\``);
  const steps: [number, RegExp[], string][] = [
    [1, [/wrangler d1 create/, /wrangler d1 migrations apply DB --remote --env/], "D1 and its migrations"],
    [2, [/Turnstile/, /Invisible/i], "the Turnstile widget in Invisible mode"],
    [3, [/Access/, /\/panel/, /AUD/], "Cloudflare Access for /panel"],
    [4, [/Resend/, /SPF/, /DKIM/, /DMARC/], "the Resend domain with SPF, DKIM and DMARC"],
    [5, [/wrangler secret put TURNSTILE_SECRET/, /wrangler secret put RESEND_API_KEY/], "the secrets"],
    [6, [/dominio/i, /NEXT_PUBLIC_SITE_URL/], "connecting the domain"],
  ];
  for (const [n, patterns, what] of steps) {
    const step = new RegExp(`^${n}\\. [\\s\\S]*?(?=^${n + 1}\\. |^## |(?![\\s\\S]))`, "m").exec(guide)?.[0] ?? "";
    if (!step) failures.push(`the setup guide has no numbered step ${n} (${what})`);
    else for (const p of patterns) if (!p.test(step)) failures.push(`step ${n} (${what}) does not mention ${p}`);
  }
  // reviewer-g9 (9.3): which TURNSTILE_SECRET each environment gets, and the `wrangler d1 create`
  // prompt that would write a top-level binding instead of env.preview / env.production.
  const stepText = (n: number) => new RegExp(`^${n}\\. [\\s\\S]*?(?=^${n + 1}\\. |^## |(?![\\s\\S]))`, "m").exec(guide)?.[0] ?? "";
  const step5 = stepText(5);
  if (!/1x0000000000000000000000000000000AA/.test(step5) || !/preview/.test(step5))
    failures.push("step 5 does not give the preview TURNSTILE_SECRET value (the always-pass test secret 1x0000000000000000000000000000000AA)");
  if (!/production[\s\S]{0,300}(Secret Key|clave secreta)[\s\S]{0,120}paso 2|paso 2[\s\S]{0,300}production/i.test(step5))
    failures.push("step 5 does not say production takes the real Secret Key from step 2");
  const step1 = stepText(1);
  if (!/responde\s+(\*\*)?[«“"]?no\b/i.test(step1) || !/env\.preview/.test(step1) || !/env\.production/.test(step1))
    failures.push('step 1 does not tell the reader to answer "no" to the wrangler config prompt and paste the ids into env.preview / env.production');
  if (!/SITE_ENV[\s\S]{0,400}(producción|production)[\s\S]{0,400}503/.test(guide)) failures.push("the guide does not explain the SITE_ENV / RESEND_API_KEY fail-closed rule (503)");
}
// Every env/binding-like name written in backticks anywhere in the README must exist in the config.
for (const m of readme.matchAll(/`([A-Z][A-Z0-9_]{1,})`/g)) {
  const name = m[1]!;
  if (/^(ASSETS|DNS|SPF|DKIM|DMARC|TXT|MX|CNAME|AUD|URL|HTML|CSS|JS|CAD)$/.test(name)) continue;
  if (!new RegExp(`\\b${name}\\b`).test(known)) failures.push(`README names \`${name}\`, which is not in wrangler.jsonc, cloudflare-env.d.ts, the env examples or read by a script under scripts/`);
}
const pending = section("Pendiente del cliente");
if (!pending) failures.push('README has no "## Pendiente del cliente" section');
else {
  const items: [RegExp, string][] = [
    [/video/i, "video"],
    [/10 reseñas/i, "10 real reviews"],
    [/calificación/i, "Airbnb rating"],
    [/CAD/, "floor plan CAD"],
    [/fotos de las habitaciones[\s\S]*10 MB|10 MB[\s\S]*fotos de las habitaciones/i, "room photos (> 10 MB)"],
    [/datos de contacto/i, "contact data"],
    [/tiempos de traslado/i, "transfer times"],
    [/paquetes/i, "final package content"],
    [/revisión legal/i, "legal review"],
    [/EN\/FR\/DE|inglés, francés y alemán/i, "native review of EN/FR/DE"],
    [/FROM_EMAIL/, "sending domain / FROM_EMAIL"],
  ];
  for (const [re, what] of items) if (!re.test(pending)) failures.push(`the client-pending list does not mention: ${what}`);
}
if (!/"_review": true/.test(readme)) failures.push('README does not explain the translation drafts ("_review": true)');

if (failures.length) {
  console.error(`check-readme-env: ${failures.length} failed\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("check-readme-env passed");
