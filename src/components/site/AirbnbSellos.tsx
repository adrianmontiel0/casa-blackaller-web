import type { CSSProperties } from "react";
import type { Dictionary } from "@/i18n/dictionary";

/**
 * Airbnb badges (R11, design D-12, AD-22): the approved direction B "Etiqueta editorial" of
 * requirements-admin/sellos.html, at the size of its "En contexto" block (`.ctx .badges .tag`) plus
 * the base `.tag` rules it does not override (left-aligned text, name margin 6px 0 8px). A 1px
 * rectangle in the text colour; "Airbnb" in Courier Prime (`.mono`) small spaced capitals; the name in
 * Josefin Sans 300 (`.disp`) spaced capitals. Superanfitrión is outline, Luxe filled charcoal with
 * ivory text. No logo, icon or gradient (P-04); styles.css untouched (inline styles over `.mono`/`.disp`).
 * A badge that is off is not rendered; with both off nothing is rendered (no wrapper, no gap).
 * With a listing URL each badge is a link (new tab); without one it is `<span role="img">` so its
 * `aria-label` is permitted (ARIA 1.2) and the name is read once.
 */
type SellosText = Dictionary["sellos"];

const TAG: CSSProperties = {
  border: "1px solid currentColor",
  padding: "10px 14px 8px",
  display: "inline-block",
  textAlign: "left",
  // Required on the <a>: without it the default link underline would propagate to both lines.
  textDecoration: "none",
};
const LUXE: CSSProperties = { background: "#2A2829", color: "#F6F1EB", borderColor: "#2A2829" };
// lineHeight "normal": the reference `.tag .k` inherits the body's normal line height, not `.mono`'s 1.5.
const KICKER: CSSProperties = { display: "block", fontSize: 10, letterSpacing: ".2em", textTransform: "uppercase", opacity: 0.75, lineHeight: "normal" };
const NAME: CSSProperties = { display: "block", fontSize: 16, letterSpacing: ".14em", textTransform: "uppercase", margin: "6px 0 8px", lineHeight: 1 };

function Sello({ kicker, nombre, label, url, style }: { kicker: string; nombre: string; label: string; url: string | null; style: CSSProperties }) {
  const contenido = (
    <>
      <span className="mono" style={KICKER}>
        {kicker}
      </span>
      {/* A word break between the two lines for text extraction (visible text "Airbnb Luxe", WCAG
          2.5.3 label-in-name); whitespace between two block boxes renders nothing. */}{" "}
      <span className="disp" style={NAME}>
        {nombre}
      </span>
    </>
  );
  return url ? (
    <a href={url} target="_blank" rel="noopener" aria-label={label} data-sello="" style={style}>
      {contenido}
    </a>
  ) : (
    <span role="img" aria-label={label} data-sello="" style={style}>
      {contenido}
    </span>
  );
}

/** `href`/`target`/`rel` of every Airbnb link (R11, D-12): the stored listing in a new tab, or today's `#airbnb`. */
export const airbnbHref = (url: string | null) => (url ? { href: url, target: "_blank", rel: "noopener" } : { href: "#airbnb" });

export function AirbnbSellos({ t, url, superanfitrion, luxe }: { t: SellosText; url: string | null; superanfitrion: boolean; luxe: boolean }) {
  if (!superanfitrion && !luxe) return null;
  return (
    <div data-sellos="" style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 6 }}>
      {superanfitrion && <Sello kicker={t.kicker} nombre={t.superanfitrion} label={t.superanfitrionLabel} url={url} style={TAG} />}
      {luxe && <Sello kicker={t.kicker} nombre={t.luxe} label={t.luxeLabel} url={url} style={{ ...TAG, ...LUXE }} />}
    </div>
  );
}
