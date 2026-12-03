"use client";

import { Fragment, useEffect, useRef, type MouseEvent } from "react";
import { fmt } from "@/i18n/config";
import { enfocarCampo, ordenarPorDocumento } from "@/lib/foco";

// The one form-error mechanism of every form (change ajustes-formularios-fechas, design D-7, RD-F3):
// field wiring (`propsCampo`), the field message (`MensajeCampo`, NOT an alert), the form's single
// `role="alert"` summary with links (`ResumenErrores`), the non-field warning (`AvisoFormulario`) and
// the focus of the first invalid field after each failed submit (`useEnfocarPrimerError`). Every text
// arrives as a prop (ESLint react/jsx-no-literals); the colours come from src/styles/forms.css.

/** One invalid field: its control id, its label text and its error code (`required`, `invalid`, …). */
export type CampoError = { id: string; etiqueta: string; codigo: string };

/** The summary lines, from `form.resumen` (public, page language) or `comun.resumen` (panel). */
export type TextosResumen = { faltanUno: string; faltanVarios: string; revisarUno: string; revisarVarios: string };

/** The id of a field's visible message. */
export const idMensaje = (id: string) => `${id}-error`;

/**
 * ARIA wiring of a control (design D-7): when `error` is set, `aria-invalid="true"` and an
 * `aria-describedby` naming `<id>-error` followed by `describedBy` (e.g. a format hint); otherwise
 * only `describedBy`, never the error id.
 */
export function propsCampo(id: string, error?: string | null, describedBy?: string): { "aria-invalid"?: true; "aria-describedby"?: string } {
  if (error) return { "aria-invalid": true, "aria-describedby": [idMensaje(id), describedBy].filter(Boolean).join(" ") };
  return describedBy ? { "aria-describedby": describedBy } : {};
}

/** The field message under the control, in the error colour. No `role`: the summary is the one alert. */
export function MensajeCampo({ id, mensaje }: { id: string; mensaje?: string | null }) {
  if (!mensaje) return null;
  return (
    <p id={idMensaje(id)} className="mono fld-msg">
      {mensaje}
    </p>
  );
}

/** "Falta 1 dato:" / "Faltan {n} datos:" when every code is `required`, else "Revisa 1 dato:" / "Revisa {n} datos:". */
export function lineaResumen(campos: readonly Pick<CampoError, "codigo">[], textos: TextosResumen): string {
  const n = campos.length;
  const faltan = campos.every((c) => c.codigo === "required");
  if (faltan) return n === 1 ? textos.faltanUno : fmt(textos.faltanVarios, { n });
  return n === 1 ? textos.revisarUno : fmt(textos.revisarVarios, { n });
}

/** The fields in document order of their controls (first on screen first). */
function enOrden(campos: readonly CampoError[]): CampoError[] {
  if (typeof document === "undefined") return [...campos];
  const porId = new Map(campos.map((c) => [c.id, c]));
  return ordenarPorDocumento(campos.map((c) => c.id)).map((id) => porId.get(id)!);
}

/** Scrolls to and focuses the linked field in place (no navigation, same motion rule). */
function alLink(e: MouseEvent<HTMLAnchorElement>, id: string) {
  e.preventDefault();
  enfocarCampo(id);
}

/** The warning paragraph, shared by the summary and the standalone notice. */
function ParrafoAviso({ texto }: { texto: string }) {
  return (
    <p data-form-error="" className="mono">
      {texto}
    </p>
  );
}

/**
 * The form's ONE `role="alert"` (design D-7), placed by the form directly above its submit row and
 * rendered only when there is something to say: the non-field warning `aviso` as `p[data-form-error]`
 * and/or the summary — the count line `p[data-resumen]` (shown inline, forms.css), then one
 * `a[data-error-link]` per invalid field (`href="#<id>"`, text = its label) in document order, comma
 * separated. A link click scrolls to and focuses its field.
 */
export function ResumenErrores({ campos, aviso, textos }: { campos: readonly CampoError[]; aviso?: string | null; textos: TextosResumen }) {
  if (campos.length === 0 && !aviso) return null;
  const orden = enOrden(campos);
  return (
    <div role="alert" data-form-errors="">
      {aviso && <ParrafoAviso texto={aviso} />}
      {orden.length > 0 && (
        <div className="mono" data-resumen-linea="">
          <p data-resumen="">{lineaResumen(orden, textos)}</p>
          {orden.map((c, i) => (
            <Fragment key={c.id}>
              {i === 0 ? " " : ", "}
              <a href={`#${c.id}`} data-error-link="" onClick={(e) => alLink(e, c.id)}>
                {c.etiqueta}
              </a>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A non-field warning on its own (design D-7): row-action alerts (proposal duplicate / activate /
 * confirm, review actions, block delete, Airbnb sync / import) and forms without field errors. The
 * same look as the summary's warning: `div[role="alert"][data-form-errors] > p[data-form-error]`.
 * Inside a form that also has field errors, pass the warning as `ResumenErrores` `aviso` instead, so
 * the form keeps a single alert. Nothing is rendered without a text.
 */
export function AvisoFormulario({ texto }: { texto?: string | null }) {
  if (!texto) return null;
  return (
    <div role="alert" data-form-errors="">
      <ParrafoAviso texto={texto} />
    </div>
  );
}

/**
 * After each failed submit (`intento` grows by one per submit), scrolls to and focuses the first
 * invalid field in document order (design D-7). `intento` 0 (no submit yet) does nothing; a repeated
 * failure refocuses. `campos` are ids or objects with an `id`.
 */
export function useEnfocarPrimerError(campos: readonly (string | { id: string })[], intento: number): void {
  const actuales = useRef(campos);
  useEffect(() => {
    actuales.current = campos;
  });
  useEffect(() => {
    if (intento === 0) return;
    const ids = actuales.current.map((c) => (typeof c === "string" ? c : c.id));
    const primero = ordenarPorDocumento(ids)[0];
    if (primero) enfocarCampo(primero);
  }, [intento]);
}
