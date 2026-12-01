// @prod-safe — no D1 and no write anywhere; the only outbound calls are translation requests to the real Anthropic API (invalid key, or the live test when ANTHROPIC_API_KEY is set).
// Claude translation client (task adm-3.1, src/lib/server/anthropic.ts; design D-9; resenas spec
// "Automatic translation with the Claude API on save", "Translation failure never blocks the save").
// The Anthropic API is NEVER simulated (P-07, coverage R10-5): the request shape and the answer
// parsing are pure functions tested as such; every traducir() call below is either refused before
// the network (no key, proved with a call-recording fetch) or goes to the real api.anthropic.com.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ANTHROPIC_URL,
  ANTHROPIC_VERSION,
  MODELO_POR_DEFECTO,
  TRADUCCION_TIMEOUT_MS,
  clasificarFallo,
  peticionTraduccion,
  promptSistema,
  textoDeRespuesta,
  traducir,
} from "@/lib/server/anthropic";

const ORIGINAL = "A quiet, beautiful house by the sea.";
const KEY = process.env.ANTHROPIC_API_KEY;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("peticionTraduccion: the request of design D-9", () => {
  it("POSTs to the Messages API with the key, version 2023-06-01 and the default model", () => {
    const { url, init } = peticionTraduccion({ texto: ORIGINAL, origen: "en", destino: "es" }, { ANTHROPIC_API_KEY: "k-123" });
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(ANTHROPIC_URL).toBe(url);
    expect(init.method).toBe("POST");
    const headers = new Headers(init.headers);
    expect(headers.get("x-api-key")).toBe("k-123");
    expect(headers.get("anthropic-version")).toBe("2023-06-01");
    expect(ANTHROPIC_VERSION).toBe("2023-06-01");
    expect(headers.get("content-type")).toBe("application/json");
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toEqual({
      model: "claude-sonnet-5-5",
      max_tokens: 4096,
      system: promptSistema("en", "es"),
      messages: [{ role: "user", content: ORIGINAL }],
    });
    expect(MODELO_POR_DEFECTO).toBe("claude-sonnet-5-5");
    expect(TRADUCCION_TIMEOUT_MS).toBe(25_000);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("takes the model from ANTHROPIC_MODEL, and the default when it is empty", () => {
    const con = peticionTraduccion({ texto: "x", origen: "es", destino: "en" }, { ANTHROPIC_API_KEY: "k", ANTHROPIC_MODEL: "claude-otro" });
    expect((JSON.parse(String(con.init.body)) as { model: string }).model).toBe("claude-otro");
    const vacio = peticionTraduccion({ texto: "x", origen: "es", destino: "en" }, { ANTHROPIC_API_KEY: "k", ANTHROPIC_MODEL: "  " });
    expect((JSON.parse(String(vacio.init.body)) as { model: string }).model).toBe("claude-sonnet-5-5");
  });
});

describe("promptSistema: the fixed faithful-translation prompt", () => {
  it("names source and target languages in English", () => {
    expect(promptSistema("en", "fr")).toBe(
      "You are a professional literary translator. Translate the guest review the user sends from English into French. " +
        "Translate faithfully and naturally, as a native French speaker would write it. " +
        "Do not add, remove, summarise, explain, correct or soften anything; keep names, numbers, emphasis and line breaks. " +
        "Reply with the translation only, without quotes or comments.",
    );
    expect(promptSistema("de", "es")).toContain("from German into Spanish");
  });

  it("asks the model to identify the language of an 'otro' original", () => {
    expect(promptSistema("otro", "de")).toContain("from its original language (identify it yourself) into German");
  });
});

describe("textoDeRespuesta: a translation is a non-empty, complete text answer", () => {
  it("concatenates the text blocks", () => {
    expect(textoDeRespuesta({ content: [{ type: "text", text: "Una casa " }, { type: "text", text: "tranquila." }], stop_reason: "end_turn" })).toBe(
      "Una casa tranquila.",
    );
  });

  it("keeps inner line breaks and trims the outer whitespace", () => {
    expect(textoDeRespuesta({ content: [{ type: "text", text: "\n Línea uno.\nLínea dos. \n" }] })).toBe("Línea uno.\nLínea dos.");
  });

  it("refuses an empty, whitespace-only, malformed or truncated answer", () => {
    expect(textoDeRespuesta({ content: [] })).toBeNull();
    expect(textoDeRespuesta({ content: [{ type: "text", text: "   " }] })).toBeNull();
    expect(textoDeRespuesta({})).toBeNull();
    expect(textoDeRespuesta(null)).toBeNull();
    expect(textoDeRespuesta({ content: "texto" })).toBeNull();
    expect(textoDeRespuesta({ content: [{ type: "tool_use", id: "x" }] })).toBeNull();
    expect(textoDeRespuesta({ content: [{ type: "text", text: "Una casa" }], stop_reason: "max_tokens" })).toBeNull();
  });
});

describe("clasificarFallo: thrown fetch errors", () => {
  it("separates the 25 s timeout from any other network failure", () => {
    expect(clasificarFallo(new DOMException("The operation was aborted due to timeout", "TimeoutError"))).toBe("timeout");
    expect(clasificarFallo(new TypeError("fetch failed"))).toBe("network");
    expect(clasificarFallo("x")).toBe("network");
  });
});

describe("traducir", () => {
  it("returns no_key without any network call when the key is missing or blank", async () => {
    const llamadas: unknown[] = [];
    const deps = {
      fetch: ((...args: unknown[]) => {
        llamadas.push(args);
        throw new Error("no network call expected");
      }) as typeof fetch,
    };
    for (const env of [{}, { ANTHROPIC_API_KEY: "" }, { ANTHROPIC_API_KEY: "   " }]) {
      expect(await traducir({ texto: ORIGINAL, origen: "en", destino: "es" }, env, deps)).toEqual({ ok: false, error: "no_key" });
    }
    expect(llamadas).toEqual([]);
  });

  it("with an invalid key, the real API answers 401 and traducir fails without logging the key or the text", async () => {
    const errores: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errores.push(args.map(String).join(" "));
    });
    const r = await traducir({ texto: ORIGINAL, origen: "en", destino: "es" }, { ANTHROPIC_API_KEY: "invalid" }, { fetch });
    expect(r).toEqual({ ok: false, error: "http_401" });
    expect(errores).toHaveLength(1);
    expect(errores[0]).toMatch(/^anthropic: /);
    expect(errores[0]).not.toContain("invalid");
    expect(errores[0]).not.toContain(ORIGINAL);
  });

  it.runIf(KEY)("live: translates an English review into Spanish", async () => {
    const r = await traducir({ texto: ORIGINAL, origen: "en", destino: "es" }, { ANTHROPIC_API_KEY: KEY, ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL }, { fetch });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.texto.trim().length).toBeGreaterThan(0);
    expect(r.texto).not.toBe(ORIGINAL);
  });
});
