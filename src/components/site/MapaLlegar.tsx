import type { Dictionary } from "@/i18n/dictionary";
import { MAPA_LLEGAR as M } from "./mapa-llegar.geo";

type Textos = Dictionary["home"]["llegar"];

/** Every stroke is 1 CSS pixel at any size (the drawing scales with the box). */
const LINEA = { vectorEffect: "non-scaling-stroke", strokeWidth: 1, fill: "none" } as const;
const CARBON = "#2A2829";
const VINO = "#5D4A50";

/** The scale bar: ESCALA_KM long, bottom right. */
const ESCALA_KM = 5;
const ESCALA = { x1: 480, x0: 480 - ESCALA_KM / M.kmPorUnidad, y: 386 };

/** Hatch lines (45°, every HATCH units) covering the zone's bounding square; clipped to the ellipse. */
const HATCH = 4.5;
function rayado(): string {
  const r = Math.max(M.zona.rx, M.zona.ry);
  const partes: string[] = [];
  for (let k = -2 * r; k <= 2 * r; k += HATCH) {
    partes.push(`M${M.zona.cx + k - r} ${M.zona.cy + r}L${M.zona.cx + k + r} ${M.zona.cy - r}`);
  }
  return partes.join("");
}

/**
 * The "Cómo llegar" map (change como-llegar, design D-1 .. D-3): an original line drawing of the bay
 * of La Paz projected from OpenStreetMap data (scripts/generar-mapa-llegar.ts → mapa-llegar.geo.ts).
 * No tiles, no external map service, no key. It shows the coastline, the Carretera a Pichilingue, the
 * road from the airport, the airport's runway, the city and the ZONE of Pedregal as a hatched ellipse
 * (deliberately wider than a lot) — never a pin or the house's point. 1 px lines, the site's carbon /
 * wine tones on the `.map` sand ground; no gradient, shadow or blur. One image for assistive
 * technology (`role="img"`, localized title + description); the labels inside are part of it.
 */
export function MapaLlegar({ t }: { t: Textos }) {
  const { zona } = M;
  return (
    <svg
      viewBox={`0 0 ${M.ancho} ${M.alto}`}
      role="img"
      aria-labelledby="mapa-llegar-titulo"
      aria-describedby="mapa-llegar-desc"
      data-mapa-llegar=""
      className="mapa-llegar"
      preserveAspectRatio="xMidYMid slice"
    >
      <title id="mapa-llegar-titulo">{t.mapTitle}</title>
      <desc id="mapa-llegar-desc">{t.mapDesc}</desc>
      <defs>
        <clipPath id="mapa-llegar-zona">
          <ellipse cx={zona.cx} cy={zona.cy} rx={zona.rx} ry={zona.ry} transform={`rotate(${zona.giro} ${zona.cx} ${zona.cy})`} />
        </clipPath>
      </defs>

      <path d={M.costa} stroke={VINO} {...LINEA} data-capa="costa" />
      <path d={M.carretera1} stroke={VINO} strokeDasharray="3 4" {...LINEA} data-capa="carretera-1" />
      <path d={M.carreteraPichilingue} stroke={CARBON} {...LINEA} data-capa="carretera-pichilingue" />
      <path d={M.pista} stroke={CARBON} {...LINEA} data-capa="pista" />

      <g data-capa="zona">
        <path d={rayado()} stroke={CARBON} strokeOpacity={0.55} clipPath="url(#mapa-llegar-zona)" {...LINEA} />
        <ellipse
          cx={zona.cx}
          cy={zona.cy}
          rx={zona.rx}
          ry={zona.ry}
          transform={`rotate(${zona.giro} ${zona.cx} ${zona.cy})`}
          stroke={CARBON}
          strokeDasharray="2 3"
          {...LINEA}
        />
      </g>

      <circle cx={M.laPaz.x} cy={M.laPaz.y} r={2.2} fill={CARBON} />

      {/* Scale bar: ESCALA_KM measured with the projection's km per unit. */}
      <g data-capa="escala" stroke={CARBON}>
        <path d={`M${ESCALA.x0} ${ESCALA.y}H${ESCALA.x1}M${ESCALA.x0} ${ESCALA.y - 3}V${ESCALA.y + 3}M${ESCALA.x1} ${ESCALA.y - 3}V${ESCALA.y + 3}`} {...LINEA} />
      </g>

      {/* Labels: positions are layout (drawing units, chosen against the generated geometry), the texts come from the dictionary. */}
      <g className="mapa-llegar-rotulos" fill={CARBON}>
        <text x={M.laPaz.x + 7} y={M.laPaz.y + 15}>
          {t.mapLaPaz}
        </text>
        <text x={M.aeropuerto.x - 12} y={M.aeropuerto.y + 18} textAnchor="end">
          {t.mapAeropuerto}
        </text>
        <text x={M.pichilingue.x - 18} y={M.pichilingue.y + 12} textAnchor="end">
          {t.mapPichilingue}
        </text>
        <text x={zona.cx + zona.rx + 10} y={zona.cy - 3} data-rotulo="zona">
          {t.mapZona}
        </text>
        <text x={zona.cx + zona.rx + 10} y={zona.cy + 13} fill={VINO}>
          {t.mapZonaNota}
        </text>
        <text x={272} y={118} fill={VINO}>
          {t.mapCarretera}
        </text>
        <text x={24} y={92} fill={VINO}>
          {t.mapBahia}
        </text>
        <text x={494} y={14} fill={VINO} textAnchor="end" className="mapa-llegar-mar">
          {t.mapSea}
        </text>
        <text x={ESCALA.x1} y={ESCALA.y - 8} textAnchor="end">
          {t.mapEscala}
        </text>
      </g>
    </svg>
  );
}
