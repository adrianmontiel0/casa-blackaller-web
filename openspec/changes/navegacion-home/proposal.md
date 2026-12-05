## Why

Run 6 (`cb9nav-20261204220000`, `.architect-team/refined-prompts/cb9nav-20261204220000-navegacion.md`, and the owner's clarification `.architect-team/clarifications/cb9nav-20261204220000-20261204T2300.md`). The owner saw a "play" image on the home that does nothing; wants the header to go to the home's sections, with each section leading to its own page; asked for a way back to the top; still found the header's scroll change too aggressive; found "05 — la mesa" out of place and disliked the "07 — bitácora" title; asked to remove the animal photos from "Fotos adicionales". In the clarification: the experience pages show a "temperatura de esta página" annotation, and the Agua / Tierra buttons swap places on click.

## What Changes

- **Dead play glyph.** The hero's `<video>` pointed at `/assets/video/hero.mp4`, which never existed; WebKit (iPhone Safari) painted its play glyph over the hero for the unplayable autoplay element. The element is removed (no request for the file). `VideoBucle` (Agua's band) never shows native controls or a play glyph: the video stays transparent until it plays and is dropped (poster kept) when autoplay is refused or the sources fail; WebKit's start-playback button is hidden.
- **Header → home sections.** Desktop nav: La casa `#casa`, Experiencias `#experiencias`, Cómo llegar `#llegar`. Phone menu: La casa `#casa`, Galería `#galeria`, Experiencias · Agua `#agua`, Experiencias · Tierra `#tierra`, Cómo llegar `#llegar`, Reservar `#reservar`. Bare hashes on the home, `/<lang>#<section>` from any other page. Smooth scroll (`styles.css`), instant under `prefers-reduced-motion` (new `navegacion.css`); `scroll-margin-top` from `header.css` keeps headings below the bar. Each section offers its page: "Ver toda la casa" (`/la-casa`), "Explorar el agua" / "Explorar la tierra", and a new "Ver la página de reserva" (`/reservar`). The header's Reservar button keeps opening `/reservar`.
- **Volver arriba.** `VolverArriba` on the home (after the hero) and on `/la-casa` (after one viewport): 44 px, ivory, 1 px ink line, bottom right inside the safe-area insets; scrolls to the top (smooth unless reduced motion) and focuses the header. Label in es / en / fr / de.
- **Header "alternative 3".** On the home the fixed bar stays transparent over the hero photo (`data-estado="sobre-foto"`) and turns ivory only once the hero has passed it; colours and opacity fade in 0.7 s ease-in-out (was 0.45 s); no box, height or position change.
- **La mesa removed** (section, dictionary keys); tabs renumbered 05 cómo llegar · 06 salidas · 07 postales · 08 reservar. Its photos stay in the media library (no file deleted).
- **Bitácora title.** Three options prepared; the recommended "Del mar a la sierra." is in the dictionaries.
- **Animal photos excluded** from `/la-casa` (`ab-93-24-fotos-adicionales`, `ab-94-24-fotos-adicionales` moved to `excluidasRecorrido`; files untouched).
- **Experience pages.** The "temperatura de esta página" label and colour strip are removed (key `experience.temperature` deleted); the Agua / Tierra switch keeps a fixed order with the current page as the ink button, `aria-current="page"`. The "Paquetes" section is NOT changed (owner deciding).

## Capabilities

### New Capabilities
- `navegacion-home`: header and menu to the home's sections, section entries to the dedicated pages, fixed experience switch.
- `header-sobre-foto`: the transparent fixed bar over the home hero and its gentler fade.
- `volver-arriba`: the back-to-top control.
- `contenido-home`: no dead hero video, la mesa removed, bitácora title, animal photos excluded, no temperature annotation.

### Modified Capabilities
- None in `openspec/specs/` (empty).

## Impact

- Code: `src/components/site/Header.tsx`, `MobileMenu.tsx` (`estadoHeader`, `HeaderDock`, `enInicio`), `VolverArriba.tsx` (new), `VideoBucle.tsx`, `ExperienceWorlds.tsx`, `ExperiencePage.tsx`, `src/app/[lang]/page.tsx`, `la-casa/page.tsx`, `layout.tsx`, `experiencias/{agua,tierra}/page.tsx`; `src/styles/header.css`, `medios.css`, `navegacion.css` (new); the four dictionaries; `src/lib/medios/manifest.json`.
- Tests: unit `navegacion.test.ts` (new), `header-fijo`, `estilos`, `medios`; Playwright `navegacion-home.spec.ts` (new), `header-fijo`, `header-contraste`, `shell`, `home`, `la-casa`; visual `header-aprobado.spec.ts` (re-captured and new shots, listed in tasks.md) and `medios-aprobado` (Agua / Tierra re-captured: the strip left).
- `public/assets/css/styles.css` unchanged (sha256 `8cf53aec…`); logo and media files unchanged. No new dependency.
