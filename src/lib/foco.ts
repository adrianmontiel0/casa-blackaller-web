// Focus helpers of the shared form-error mechanism and the date picker (design D-7, RD-F4). Pure DOM
// helpers: the document and the window are parameters (defaulting to the browser's), so the unit
// tests drive them with minimal fakes (tests/unit/foco.test.ts).

/** The part of `document` these helpers use. */
export type RaizFoco = Pick<Document, "getElementById">;
/** The part of `window` these helpers use. */
export type VentanaFoco = { matchMedia?: (consulta: string) => { matches: boolean } };

const SIGUIENTE = 4; // Node.DOCUMENT_POSITION_FOLLOWING

/**
 * The ids in document order of their elements, so "first" is the first field on screen (not the
 * first key of an errors object). Ids with no element keep their input order, after the others.
 */
export function ordenarPorDocumento(ids: readonly string[], raiz: RaizFoco = document): string[] {
  const con: { id: string; el: HTMLElement }[] = [];
  const sin: string[] = [];
  for (const id of ids) {
    const el = raiz.getElementById(id);
    if (el) con.push({ id, el });
    else sin.push(id);
  }
  con.sort((a, b) => (a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & SIGUIENTE ? -1 : 1));
  return [...con.map((c) => c.id), ...sin];
}

/**
 * Scrolls the element to the centre of the viewport and focuses it (design D-7). Under
 * `prefers-reduced-motion: reduce` the scroll is `"instant"` — never `"auto"`, which would inherit
 * `html{scroll-behavior:smooth}` from styles.css — otherwise `"smooth"`. The focus does not scroll
 * again (`preventScroll`). False when there is no such element.
 */
export function enfocarCampo(id: string, raiz: RaizFoco = document, ventana: VentanaFoco = window): boolean {
  const el = raiz.getElementById(id);
  if (!el) return false;
  const reduce = ventana.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  el.scrollIntoView({ block: "center", behavior: reduce ? "instant" : "smooth" });
  el.focus({ preventScroll: true });
  return true;
}
