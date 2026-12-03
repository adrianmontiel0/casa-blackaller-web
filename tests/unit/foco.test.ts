// @prod-safe — pure DOM helpers on minimal fake elements; no I/O.
// src/lib/foco.ts (design D-7, RD-F4; task fx-1.5): "first" means first on screen (document order,
// not object-key order), and focusing a field scrolls it to the centre — instantly under
// prefers-reduced-motion (never "auto", which would inherit html{scroll-behavior:smooth}), smoothly
// otherwise — then focuses it without a second scroll.
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AreaTexto } from "@/components/forms/AreaTexto";
import { AvisoFormulario, lineaResumen, MensajeCampo, propsCampo, ResumenErrores } from "@/components/forms/ErroresFormulario";
import { enfocarCampo, ordenarPorDocumento, type RaizFoco } from "@/lib/foco";

const FOLLOWING = 4; // Node.DOCUMENT_POSITION_FOLLOWING
const PRECEDING = 2; // Node.DOCUMENT_POSITION_PRECEDING

/** Fake elements placed at a document position; compareDocumentPosition follows those positions. */
function documento(posiciones: Record<string, number>) {
  const llamadas: { id: string; scroll?: ScrollIntoViewOptions; focus?: FocusOptions }[] = [];
  const elementos = new Map(
    Object.entries(posiciones).map(([id, pos]) => {
      const el = {
        pos,
        compareDocumentPosition(otro: { pos: number }) {
          return otro.pos > pos ? FOLLOWING : otro.pos < pos ? PRECEDING : 0;
        },
        scrollIntoView: vi.fn((o: ScrollIntoViewOptions) => llamadas.push({ id, scroll: o })),
        focus: vi.fn((o: FocusOptions) => llamadas.push({ id, focus: o })),
      };
      return [id, el];
    }),
  );
  const raiz = { getElementById: (id: string) => elementos.get(id) ?? null } as unknown as RaizFoco;
  return { raiz, llamadas, elementos };
}

const ventana = (reduce: boolean) => ({
  matchMedia: vi.fn((q: string) => ({ matches: reduce && q === "(prefers-reduced-motion: reduce)" })),
});

describe("ordenarPorDocumento", () => {
  it("sorts ids by their elements' document order, not by the input order", () => {
    const { raiz } = documento({ "x-nom": 30, "x-lle": 10, "x-sal": 20, "x-cor": 40 });
    expect(ordenarPorDocumento(["x-nom", "x-cor", "x-sal", "x-lle"], raiz)).toEqual(["x-lle", "x-sal", "x-nom", "x-cor"]);
  });

  it("keeps ids without an element at the end, in their input order", () => {
    const { raiz } = documento({ a: 2, b: 1 });
    expect(ordenarPorDocumento(["fantasma", "a", "otro", "b"], raiz)).toEqual(["b", "a", "fantasma", "otro"]);
  });

  it("an empty list stays empty", () => {
    const { raiz } = documento({});
    expect(ordenarPorDocumento([], raiz)).toEqual([]);
  });
});

describe("enfocarCampo", () => {
  it("smooth centre scroll, then focus without scrolling, when motion is allowed", () => {
    const { raiz, llamadas } = documento({ "p-salida": 1 });
    const w = ventana(false);
    expect(enfocarCampo("p-salida", raiz, w)).toBe(true);
    expect(w.matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
    expect(llamadas).toEqual([
      { id: "p-salida", scroll: { block: "center", behavior: "smooth" } },
      { id: "p-salida", focus: { preventScroll: true } },
    ]);
  });

  it("instant centre scroll under prefers-reduced-motion: reduce", () => {
    const { raiz, llamadas } = documento({ "p-salida": 1 });
    expect(enfocarCampo("p-salida", raiz, ventana(true))).toBe(true);
    expect(llamadas).toEqual([
      { id: "p-salida", scroll: { block: "center", behavior: "instant" } },
      { id: "p-salida", focus: { preventScroll: true } },
    ]);
  });

  it("a missing element changes nothing", () => {
    const { raiz, llamadas } = documento({});
    expect(enfocarCampo("nada", raiz, ventana(false))).toBe(false);
    expect(llamadas).toEqual([]);
  });

  it("without matchMedia the scroll is smooth", () => {
    const { raiz, llamadas } = documento({ a: 1 });
    expect(enfocarCampo("a", raiz, {})).toBe(true);
    expect(llamadas[0]).toEqual({ id: "a", scroll: { block: "center", behavior: "smooth" } });
  });
});

// The pure parts of src/components/forms/ErroresFormulario.tsx (design D-7): the ARIA wiring and the
// summary's count line. Rendering, links and focus are user-flow tested where forms adopt them (G2/G3).

const TEXTOS = { faltanUno: "Falta 1 dato:", faltanVarios: "Faltan {n} datos:", revisarUno: "Revisa 1 dato:", revisarVarios: "Revisa {n} datos:" };

describe("propsCampo", () => {
  it("invalid: aria-invalid and the message id first, then the extra description", () => {
    expect(propsCampo("r-lle", "Este dato es necesario.")).toEqual({ "aria-invalid": true, "aria-describedby": "r-lle-error" });
    expect(propsCampo("r-lle", "Este dato es necesario.", "r-lle-formato")).toEqual({ "aria-invalid": true, "aria-describedby": "r-lle-error r-lle-formato" });
  });
  it("valid: neither aria-invalid nor the error id", () => {
    expect(propsCampo("r-tel", null)).toEqual({});
    expect(propsCampo("r-tel", "")).toEqual({});
    expect(propsCampo("r-lle", undefined, "r-lle-formato")).toEqual({ "aria-describedby": "r-lle-formato" });
  });
});

describe("lineaResumen", () => {
  const c = (codigo: string) => ({ codigo });
  it("only missing values: Falta / Faltan", () => {
    expect(lineaResumen([c("required")], TEXTOS)).toBe("Falta 1 dato:");
    expect(lineaResumen([c("required"), c("required")], TEXTOS)).toBe("Faltan 2 datos:");
  });
  it("any other code: Revisa", () => {
    expect(lineaResumen([c("out_of_range")], TEXTOS)).toBe("Revisa 1 dato:");
    expect(lineaResumen([c("invalid"), c("required"), c("required")], TEXTOS)).toBe("Revisa 3 datos:");
  });
});

// Server-rendered markup of the shared pieces (design D-7, D-11).
describe("ErroresFormulario and AreaTexto markup", () => {
  const html = (el: ReturnType<typeof createElement>) => renderToStaticMarkup(el);

  it("MensajeCampo: the message under the control, no role; nothing without a message", () => {
    expect(html(createElement(MensajeCampo, { id: "r-nom", mensaje: "Este dato es necesario." }))).toBe(
      '<p id="r-nom-error" class="mono fld-msg">Este dato es necesario.</p>',
    );
    expect(html(createElement(MensajeCampo, { id: "r-nom", mensaje: null }))).toBe("");
  });

  it("ResumenErrores: the single alert with the warning, the count line and one link per field", () => {
    const out = html(
      createElement(ResumenErrores, {
        campos: [
          { id: "p-salida", etiqueta: "salida", codigo: "required" },
          { id: "p-vigente_hasta", etiqueta: "válida hasta", codigo: "required" },
        ],
        aviso: "No se pudo guardar.",
        textos: TEXTOS,
      }),
    );
    expect(out).toBe(
      '<div role="alert" data-form-errors=""><p data-form-error="" class="mono">No se pudo guardar.</p>' +
        '<div class="mono" data-resumen-linea=""><p data-resumen="">Faltan 2 datos:</p> <a href="#p-salida" data-error-link="">salida</a>, ' +
        '<a href="#p-vigente_hasta" data-error-link="">válida hasta</a></div></div>',
    );
    expect(out.match(/role="alert"/g)).toHaveLength(1);
  });

  it("ResumenErrores: nothing to say renders nothing; a warning alone has no summary line", () => {
    expect(html(createElement(ResumenErrores, { campos: [], aviso: null, textos: TEXTOS }))).toBe("");
    expect(html(createElement(ResumenErrores, { campos: [], aviso: "Sin red.", textos: TEXTOS }))).toBe(
      '<div role="alert" data-form-errors=""><p data-form-error="" class="mono">Sin red.</p></div>',
    );
  });

  it("AvisoFormulario: the same warning look on its own", () => {
    expect(html(createElement(AvisoFormulario, { texto: "Tu sesión del panel caducó." }))).toBe(
      '<div role="alert" data-form-errors=""><p data-form-error="" class="mono">Tu sesión del panel caducó.</p></div>',
    );
    expect(html(createElement(AvisoFormulario, { texto: "" }))).toBe("");
  });

  it("AreaTexto: three rows, the marker, native props kept, error wiring merged", () => {
    const out = html(createElement(AreaTexto, { id: "p-incluye", maxLength: 4000, placeholder: "Lo que la propuesta incluye", value: "Hospedaje", onChange: () => undefined, error: "Este dato es necesario." }));
    expect(out).toContain('id="p-incluye"');
    expect(out).toContain('rows="3"');
    expect(out).toContain('data-area-texto=""');
    expect(out).toContain('maxLength="4000"');
    expect(out).toContain('placeholder="Lo que la propuesta incluye"');
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('aria-describedby="p-incluye-error"');
    expect(out).toContain(">Hospedaje</textarea>");
    const valido = html(createElement(AreaTexto, { id: "r-msg", name: "mensaje", defaultValue: "" }));
    expect(valido).not.toContain("aria-invalid");
    expect(valido).toContain('name="mensaje"');
  });
});
