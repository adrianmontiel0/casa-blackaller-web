Part A of run cb8llegar-20261204190000 (frontend + its data): every Playwright run used the real Worker on :8787 with its local D1.

## 1. Map

- [x] 1.1 `scripts/mapa-llegar/consulta.overpassql`, `scripts/generar-mapa-llegar.ts` (`--descargar` + offline generation), committed `osm-extract.json` and generated `mapa-llegar.geo.ts`.
- [x] 1.2 `MapaLlegar` (inline SVG, zone ellipse, labels, scale bar, `role="img"` + title/desc) and `src/styles/llegar.css`; isotipo pin and placeholder note removed.
- [x] 1.3 "Abrir en Google Maps" (zone search) and "© OpenStreetMap contributors"; dictionaries es / en / fr / de.

## 2. Data and panel

- [x] 2.1 Migration `0005_como_llegar.sql` and `migracion-0005.test.ts`.
- [x] 2.2 `src/lib/validation/llegada.ts` and `llegada-validacion.test.ts`.
- [x] 2.3 `setDatosLlegada`, `handleAjustesLlegadaGuardar`, `POST /panel/ajustes/llegada`, `panel-ajustes-llegada.test.ts`.
- [x] 2.4 `/panel/ajustes` "Ajustes" with the "Datos de pago" and "Cómo llegar" sections; `LlegadaForm`.

## 3. Public pages

- [x] 3.1 Home: transfer times from `leerDatosPublicos`, shown only when stored; "[tiempo de traslado]" removed from the four dictionaries.
- [x] 3.2 `src/lib/server/ubicacion.ts` (guard before read) and `PropuestaUbicacion` (page and print); `ubicacion-privada.test.ts` (guard, public loader, static scan).

## 4. Tests, docs, approval

- [x] 4.1 Playwright `estado-publico/como-llegar.spec.ts`; `visual-reset` also clears the new columns.
- [x] 4.2 Re-capture of the approved home shots changed by the section (`header-inicio-1440x900`, `-834x1194`, `-390x844`).
- [x] 4.3 docs/CODEBASE_MAP.md, ROUTE_MAP.md, INTEGRATION_MAP.md, DESIGN_MAP.md, README.md, CHANGELOG.md.
- [ ] 4.4 Owner approval of the captures (Lead's gate).
