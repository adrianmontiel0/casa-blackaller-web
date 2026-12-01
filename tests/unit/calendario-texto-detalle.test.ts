// @prod-safe — pure function of the panel copy; no D1, no network, no deployed URL.
// R09-2.b (spec calendario-ical "Stored URL that no longer passes the rule is recorded"; design D-1,
// D-4): the panel shows a recorded sync error detail in Spanish, never the raw code. textoDetalle maps
// each fixed code to its own text and `http_<status>` to the `http` template plus the 403 / 429 hints.
import { describe, expect, it } from "vitest";
import { textoDetalle } from "@/components/panel/CalendarioAirbnb";
import panel from "@/i18n/panel.json";

const d = panel.calendario.sync.detalle;

describe("textoDetalle", () => {
  it("invalid_url → the Spanish text that tells the owner to save an Airbnb URL again", () => {
    expect(textoDetalle("invalid_url")).toBe("La URL guardada no es un enlace de Airbnb permitido (https y dominio de Airbnb). Guárdala de nuevo.");
  });

  it.each(["network", "timeout", "too_large", "invalid_ical", "too_many_redirects"] as const)("fixed code %s → its own panel.json text", (code) => {
    expect(textoDetalle(code)).toBe(d[code]);
    expect(textoDetalle(code)).not.toContain(code);
  });

  it("http_403 → the http template with the status plus the Airbnb-refused hint", () => {
    expect(textoDetalle("http_403")).toBe(
      "Airbnb respondió con el código 403. Airbnb rechazó la petición. Suele ser temporal: espera unos minutos y vuelve a sincronizar; si sigue igual, copia de nuevo el enlace de exportación desde Airbnb.",
    );
  });

  it("http_429 → the http template with the status plus the wait-and-retry hint", () => {
    expect(textoDetalle("http_429")).toBe(
      "Airbnb respondió con el código 429. Airbnb pidió esperar antes de volver a leer el calendario. Vuelve a sincronizar en unos minutos.",
    );
  });

  it("any other http_<status> → the http template alone", () => {
    expect(textoDetalle("http_500")).toBe("Airbnb respondió con el código 500.");
    expect(textoDetalle("http_404")).toBe("Airbnb respondió con el código 404.");
  });

  it("an unknown code, a template key or a malformed http code → empty (the raw code is never shown)", () => {
    for (const code of ["boom", "constructor", "toString", "http", "http403", "http429", "http_12", "http_4031", "HTTP_403"]) expect(textoDetalle(code), code).toBe("");
  });

  it("no detail → empty", () => {
    expect(textoDetalle(null)).toBe("");
    expect(textoDetalle(undefined)).toBe("");
    expect(textoDetalle("")).toBe("");
  });
});
