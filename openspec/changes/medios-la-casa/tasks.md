Part B of run cb8llegar-20261204190000 (frontend + media). Every Playwright run used the real Worker on :8787 with its local D1 and local R2 (`MEDIA`, loaded from `.medios/`).

## 1. Media pipeline

- [x] 1.1 Manifest `src/lib/medios/manifest.json` (116 photos + video; final ALL, rupestres, Airbnb tour; privacy exclusions) and `claves.ts` / `fotos.ts`.
- [x] 1.2 `scripts/medios/generar.ts` (sharp + ffmpeg → `.medios/`, git-ignored) and the generated derivatives (1739 objects).
- [x] 1.3 `scripts/medios/local.ts` (local R2, run by the Playwright webServer) and `scripts/medios/subir.ts` (remote, `--env`, `--simular`; NOT run).
- [x] 1.4 `GET /media/[...key]` and `src/lib/server/medios.ts`.
- [x] 1.5 `<Foto>` and `src/styles/medios.css`.

## 2. Home and experiences

- [x] 2.1 Hero DSC08996 (picture, eager, fetchpriority high, AVIF preload).
- [x] 2.2 Floor plan photos; Recámaras, Gimnasio, Fosa as part of the house; "Ver toda la casa".
- [x] 2.3 RoomsTabs: four bedrooms with beds and their photos (variable count); capacity 10.
- [x] 2.4 Gallery "Mañana", Mediodía, Noche; La mesa; bitácora.
- [x] 2.5 Agua loop video (`VideoBucle`); Tierra "La salida a las pinturas" and the Pinturas package photo.
- [x] 2.6 Stay guests ≤ 10 (form + schema), experiences 24; guest house removed in es/en/fr/de.

## 3. `/la-casa`

- [x] 3.1 Page, sections from the Airbnb tour, index, metadata/OG/sitemap; `src/styles/la-casa.css`.
- [x] 3.2 `GaleriaFotos` mosaic/strip and lightbox.
- [x] 3.3 Header and menu links.

## 4. Tests and docs

- [x] 4.1 Unit `medios.test.ts`, `validation.test.ts`.
- [x] 4.2 Playwright `la-casa.spec.ts`, `medios.spec.ts`, `perf/lcp-inicio.spec.ts`, visual `medios-aprobado.spec.ts` (agua / tierra out of the static parity matrix); updated home/shell/header-fijo/lang-switch/seo/stepper/a11y specs.
- [x] 4.3 Re-capture of the approved shots this change alters (listed in the run report).
- [x] 4.4 docs/CODEBASE_MAP.md, ROUTE_MAP.md, INTEGRATION_MAP.md, DESIGN_MAP.md, README.md, CHANGELOG.md.

## 5. Approval and publication

- [ ] 5.1 Owner approval of the captures (Lead's gate).
- [ ] 5.2 Upload to R2 (`npm run medios:subir -- --env preview`) and deploy (Lead).
- [x] 5.3 LCP after the change recorded (see design D-6 and the run report).
