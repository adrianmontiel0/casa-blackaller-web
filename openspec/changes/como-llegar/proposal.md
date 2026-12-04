## Why

Run 5, part A (`.architect-team/refined-prompts/cb8llegar-20261204190000-llegar-medios.md`): the home's "Cómo llegar" still showed a map placeholder ("mapa · placeholder (estilo arena sobre Google Maps / Mapbox)"), the isotipo as a pin, and "[tiempo de traslado]" beside each airport. The owner asked for an original map drawn from OpenStreetMap data with the zone (never the house's point), a "Abrir en Google Maps" link to the zone, transfer times captured in the panel and shown only when present, and the house's exact location (Google Maps link + access directions) shown only on a confirmed proposal, page and PDF. es / en / fr / de.

## What Changes

- **Map.** `scripts/generar-mapa-llegar.ts` fetches `scripts/mapa-llegar/consulta.overpassql` once from the Overpass API into the committed `scripts/mapa-llegar/osm-extract.json` (coastline, MEX 11 Carretera La Paz–Pichilingue, MEX 1, the LAP runway, the La Paz city node, the way "Camino del Pedregal"), then projects (equirectangular) and simplifies (Douglas–Peucker) it into the generated `src/components/site/mapa-llegar.geo.ts`. `MapaLlegar` draws it as an inline SVG: 1 px lines, carbon / wine on the `.map` sand box, the Pedregal zone as a hatched, dashed ellipse (3.2 × 2.1 km), a 5 km scale bar, localized labels, `role="img"` with a localized title and description. No tiles, no runtime map service, no key. The isotipo pin and the placeholder note are gone.
- **Attribution and zone link.** Under the map: "Abrir en Google Maps" (`https://www.google.com/maps/search/?api=1&query=Pedregal, Carretera a Pichilingue, La Paz, B.C.S.`, new tab, `noopener`) and "© OpenStreetMap contributors" linking to the OSM copyright page.
- **Transfer times.** Migration `0005` adds `traslado_lap`, `traslado_sjd`, `traslado_lto` (nullable). `/panel/ajustes` gains a "Cómo llegar" form (`POST /panel/ajustes/llegada`, behind Access); the home shows each airport always and its time only when captured. "[tiempo de traslado]" is removed from the four dictionaries.
- **Exact location.** Migration `0005` also adds `ubicacion_url` (https Google Maps link: google.com/maps, maps.app.goo.gl, goo.gl/maps) and `ubicacion_indicaciones` (multiline, ≤ 600). `src/lib/server/ubicacion.ts` reads them ONLY for a confirmada proposal that is still public; the proposal document then ends with "Ubicación y acceso" (printed with the link's address). The home's public loader never selects them.
- **Panel page.** `/panel/ajustes` is titled "Ajustes" with two sections: "Datos de pago" (unchanged form) and "Cómo llegar".

## Capabilities

### New Capabilities
- `como-llegar-mapa`: the OSM-derived map, the zone, the attribution and the zone link.
- `como-llegar-traslados`: transfer times captured in the panel and shown on the home.
- `ubicacion-privada`: the house's exact location, captured in the panel, shown only on confirmed proposals.

### Modified Capabilities
- None in `openspec/specs/`.

## Impact

- Code: `src/components/site/MapaLlegar.tsx`, `src/components/site/mapa-llegar.geo.ts` (generated), `src/components/site/PropuestaUbicacion.tsx`, `src/components/panel/LlegadaForm.tsx`, `src/lib/validation/llegada.ts`, `src/lib/server/ubicacion.ts`, `src/app/panel/ajustes/llegada/route.ts`, `src/styles/llegar.css` (new); `src/db/schema.ts`, `src/db/ajustes.ts`, `src/lib/server/panel-ajustes.ts`, `src/lib/server/datos-publicos.ts`, `src/app/[lang]/page.tsx`, `src/app/[lang]/p/[slug]/page.tsx`, `src/app/panel/ajustes/page.tsx`, `src/styles/propuesta-documento.css`, the four public dictionaries and `panel.json`.
- Data: migration `0005_como_llegar.sql` (five additive nullable columns; apply remotely BEFORE deploying, the home's loader selects the new columns).
- Tests: unit `llegada-validacion`, `panel-ajustes-llegada`, `ubicacion-privada`, `migracion-0005`; Playwright `estado-publico/como-llegar.spec.ts`; the approved home shots `header-inicio-*` re-captured (the section changed).
- Licence: map data © OpenStreetMap contributors, ODbL 1.0 (attribution on the page and in the generated file).
- `public/assets/css/styles.css` unchanged. No new dependency.
