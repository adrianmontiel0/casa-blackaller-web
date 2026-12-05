Run cb9nav-20261204220000 (frontend). Every Playwright run used the real Worker on :8787 (`npm run preview`) with its local D1 and local R2 media.

## 1. Video and play glyph

- [x] 1.1 Confirm the cause in WebKit (iPhone 13 emulation) and Chromium: `#inicio video.bg` with a 404 source, `networkState` 3, `readyState` 0; WebKit paints a play glyph.
- [x] 1.2 Remove the hero `<video>`; harden `VideoBucle` (invisible until `playing`, dropped on refusal / failed sources, WebKit start-playback button hidden).

## 2. Navigation

- [x] 2.1 Header and menu links to the home's sections (bare hashes on the home, `/<lang>#…` elsewhere); ids `#agua` / `#tierra`; reduced-motion scroll guard in `navegacion.css`.
- [x] 2.2 Section entries: "Ver la página de reserva" in `#reservar`; existing casa / agua / tierra entries kept.
- [x] 2.3 `VolverArriba` on the home and `/la-casa`; `chrome.volverArriba` in four languages.
- [x] 2.4 Experience switch in fixed order; temperature label and strip removed (`experience.temperature` deleted).

## 3. Header "alternative 3"

- [x] 3.1 `estadoHeader` with the `sobre-foto` state; `HeaderDock` measures the hero; `header.css` sobre-foto rules and 0.7 s ease-in-out.
- [x] 3.2 Hero content fade under the transparent bar (`opacidadBajoBarra`, D-13).
- [x] 3.3 Contrast measured in the `sobre-foto` state (`header-contraste.spec.ts`).

## 4. Content

- [x] 4.1 "05 — la mesa" removed (section, `home.mesa` in four languages); tabs renumbered 05..08.
- [x] 4.2 Bitácora: three title options (design D-7), option A in the dictionaries.
- [x] 4.3 Animal photos `ab-93`, `ab-94` moved to `excluidasRecorrido`.

## 5. Tests, baselines, docs

- [x] 5.1 Unit: `navegacion.test.ts` (new), `header-fijo`, `estilos`, `medios`. Playwright: `navegacion-home.spec.ts` (new), `header-fijo`, `header-contraste`, `shell`, `home`, `la-casa`, `lang-switch`.
- [x] 5.2 Baselines re-captured in `tests/visual/aprobadas/`: `header-inicio-1440x900`, `header-inicio-834x1194`, `header-inicio-390x844`, `header-solido-inicio-1440x900`, `header-solido-inicio-390x844`, `medios-agua-1440x900`, `medios-agua-834x1194`, `medios-agua-390x844`, `medios-tierra-1440x900`, `medios-tierra-834x1194`, `medios-tierra-390x844`; new `header-sobre-foto-inicio-1440x900`, `header-sobre-foto-inicio-390x844`. `tests/visual/baseline/` untouched.
- [x] 5.3 docs/CODEBASE_MAP.md, ROUTE_MAP.md, INTEGRATION_MAP.md, DESIGN_MAP.md, README.md, CHANGELOG.md.
- [ ] 5.4 Owner approval of the captures and of the bitácora title (Lead's gate).
