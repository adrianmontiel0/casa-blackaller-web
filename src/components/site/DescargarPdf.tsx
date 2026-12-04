"use client";

/**
 * "Descargar PDF" on the proposal document (change propuesta-documento-anticipo, design D-8): a
 * Courier text button that opens the browser's print dialog, where the guest saves the page as a
 * PDF; the print layout is src/styles/propuesta-documento.css. The text comes from the proposal's
 * dictionary (`propuesta.documento.descargarPdf`). A button, because it performs an action.
 */
export function DescargarPdf({ texto }: { texto: string }) {
  return (
    <button type="button" className="mono" data-descargar-pdf="" onClick={() => window.print()}>
      {texto}
    </button>
  );
}
