// Claude translation over fetch (design D-9; resenas spec "Automatic translation with the Claude API
// on save"). No SDK, the same plain-fetch client shape as ./resend.ts and ./turnstile.ts: the fetch
// is injected, the key is the Wrangler secret ANTHROPIC_API_KEY and the model the var
// ANTHROPIC_MODEL. traducir never throws: without a key it answers `no_key` before any network call,
// and every failure (network, 25 s timeout, non-2xx, empty or truncated answer) is
// `{ ok: false, error }`, so the caller keeps the translation `pendiente` and the save is never
// blocked. Logs carry the error code or safeErrorSummary only, never the key or the review text.
import type { IdiomaResena } from "@/lib/validation/resena";
import type { Idioma } from "@/lib/validation/solicitud";
import { safeErrorSummary } from "./log";

export const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_VERSION = "2023-06-01";
export const MODELO_POR_DEFECTO = "claude-sonnet-5-5";
export const TRADUCCION_TIMEOUT_MS = 25_000;
/** A review is at most 2000 characters; 4096 output tokens covers its longest translation. */
const MAX_TOKENS = 4096;

export type AnthropicEnv = Pick<CloudflareEnv, "ANTHROPIC_API_KEY" | "ANTHROPIC_MODEL">;
export type AnthropicDeps = { fetch: typeof fetch };

export type PeticionTraduccion = { texto: string; origen: IdiomaResena; destino: Idioma };

/** Why a translation did not happen. `http_<status>` carries the API's status (401 bad key, 429, 529 …). */
export type ErrorTraduccion = "no_key" | "network" | "timeout" | "empty" | `http_${number}`;
export type ResultadoTraducir = { ok: true; texto: string } | { ok: false; error: ErrorTraduccion };

const NOMBRE_IDIOMA: Record<IdiomaResena, string> = {
  es: "Spanish",
  en: "English",
  fr: "French",
  de: "German",
  otro: "its original language (identify it yourself)",
};

/** The fixed system prompt of design D-9 (English). */
export function promptSistema(origen: IdiomaResena, destino: Idioma): string {
  const source = NOMBRE_IDIOMA[origen];
  const target = NOMBRE_IDIOMA[destino];
  return (
    `You are a professional literary translator. Translate the guest review the user sends from ${source} into ${target}. ` +
    `Translate faithfully and naturally, as a native ${target} speaker would write it. ` +
    "Do not add, remove, summarise, explain, correct or soften anything; keep names, numbers, emphasis and line breaks. " +
    "Reply with the translation only, without quotes or comments."
  );
}

const modeloDe = (env: AnthropicEnv) => env.ANTHROPIC_MODEL?.trim() || MODELO_POR_DEFECTO;

/** The Messages API request for one translation (pure; the key must already be known to be set). */
export function peticionTraduccion(p: PeticionTraduccion, env: AnthropicEnv): { url: string; init: RequestInit } {
  return {
    url: ANTHROPIC_URL,
    init: {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY ?? "",
        "anthropic-version": ANTHROPIC_VERSION,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: modeloDe(env),
        max_tokens: MAX_TOKENS,
        system: promptSistema(p.origen, p.destino),
        messages: [{ role: "user", content: p.texto }],
      }),
      signal: AbortSignal.timeout(TRADUCCION_TIMEOUT_MS),
    },
  };
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The translation in a Messages API answer: the concatenation of its `text` blocks, trimmed; null
 * when it is empty, malformed, or cut off by `max_tokens` (a truncated text is not a faithful
 * translation, so it must not be stored).
 */
export function textoDeRespuesta(body: unknown): string | null {
  if (!esObjeto(body) || !Array.isArray(body.content) || body.stop_reason === "max_tokens") return null;
  const texto = body.content
    .filter((b): b is { type: "text"; text: string } => esObjeto(b) && b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("")
    .trim();
  return texto === "" ? null : texto;
}

/** A thrown fetch: the AbortSignal.timeout fires a `TimeoutError`; anything else is the network. */
export const clasificarFallo = (err: unknown): "timeout" | "network" =>
  err instanceof Error && err.name === "TimeoutError" ? "timeout" : "network";

const fallo = (error: ErrorTraduccion, p: PeticionTraduccion, detalle?: string): ResultadoTraducir => {
  console.error(`anthropic: translation ${p.origen}->${p.destino} failed: ${error}${detalle ? ` (${detalle})` : ""}`);
  return { ok: false, error };
};

/** Translates one review text into one site language (design D-9). Never throws. */
export async function traducir(p: PeticionTraduccion, env: AnthropicEnv, deps: AnthropicDeps): Promise<ResultadoTraducir> {
  if (!env.ANTHROPIC_API_KEY?.trim()) return { ok: false, error: "no_key" };
  const { url, init } = peticionTraduccion(p, env);
  let res: Response;
  try {
    res = await deps.fetch(url, init);
  } catch (err) {
    return fallo(clasificarFallo(err), p, safeErrorSummary(err));
  }
  if (!res.ok) {
    // The body is not read: an error answer may echo request details.
    await res.body?.cancel().catch(() => undefined);
    return fallo(`http_${res.status}`, p);
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch (err) {
    return fallo(clasificarFallo(err) === "timeout" ? "timeout" : "empty", p, safeErrorSummary(err));
  }
  const texto = textoDeRespuesta(body);
  return texto === null ? fallo("empty", p) : { ok: true, texto };
}
