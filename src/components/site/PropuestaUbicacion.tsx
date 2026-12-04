import type { Dictionary } from "@/i18n/dictionary";
import type { UbicacionPrivada } from "@/lib/server/ubicacion";

/** OBS-1: keep the line breaks the owner types in the directions. */
const PRE_LINE = { whiteSpace: "pre-line" } as const;

/**
 * "Ubicación y acceso" of a CONFIRMED proposal (change como-llegar, design D-5 .. D-7): the house's
 * Google Maps link and the access directions captured in /panel/ajustes. The page passes a value
 * only when `ubicacionDePropuesta` allowed it (confirmada and still public); anything else renders
 * nothing. Each part shows only when captured. Print: the link stays, with its address written
 * out (a sheet of paper cannot be clicked), and the directions print as typed.
 */
export function PropuestaUbicacion({ ubicacion, t }: { ubicacion: UbicacionPrivada | null; t: Dictionary["propuesta"]["ubicacion"] }) {
  if (!ubicacion || (!ubicacion.mapa && !ubicacion.indicaciones)) return null;
  return (
    <section data-doc-seccion="ubicacion">
      <h2 className="disp">{t.titulo}</h2>
      {ubicacion.mapa && (
        <div data-ubicacion-dato="mapa">
          <p className="mono">{t.mapa}</p>
          <p className="small">
            <a className="lnk" href={ubicacion.mapa} target="_blank" rel="noopener noreferrer" data-ubicacion-mapa="">
              {t.abrir}
            </a>
            <span data-ubicacion-url="">{ubicacion.mapa}</span>
          </p>
        </div>
      )}
      {ubicacion.indicaciones && (
        <div data-ubicacion-dato="indicaciones">
          <p className="mono">{t.indicaciones}</p>
          <p className="small" style={PRE_LINE} data-ubicacion-indicaciones="">
            {ubicacion.indicaciones}
          </p>
        </div>
      )}
    </section>
  );
}
