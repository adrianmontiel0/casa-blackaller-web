## Why

Reviewing the preview, the owner asked for three changes to the public site chrome (`requirements-ajustes/PENDIENTES.md` items 10, 11 and 12; run `cb5hdr-20261204061949`, `.architect-team/refined-prompts/cb5hdr-20261204061949-header.md`):

- "el header se pierde cuando hago scroll down, quiero que persiga todo, de tal forma que se vuelva fondo sólido para que no se llegue a perder" (item 10);
- "por el reflejo del sol en el atardecer, La casa y Habitaciones casi no se ve" (item 11). Measured in this run on the real hero pixels (design D-9): the ivory nav links reach **1.53:1** ("La casa") and **1.54:1** ("Habitaciones") at 1440×900, and the phone "Menú" button **1.56:1** at 390×844, against the WCAG AA minimum of 4.5:1 for 12 px text;
- "LA CASA y HABITACIONES pareciera ser la misma sección, no sé cómo cambiarlo aquí, no me encantan esos títulos" (item 12).

Items 11 and 12 carry an owner approval gate: options are shown with screenshots before anything is applied, and item 12 is never decided without the owner.

## What Changes

- **Fixed header on every public page (item 10).** The `.hdr` keeps its exact place in the DOM, wrapped in a `.hdr-dock` (in-flow, `display: contents` at the top) and a `.hdr-bar`. While the header's own top edge is at or below the viewport top the page renders exactly as today (state `arriba`). As soon as it would scroll out of view, the dock reserves the measured header height and the bar becomes `position: fixed; top: 0`, spanning the horizontal extent of the header's parent (the whole width on every page, the form column on `/reservar` above 980 px), with a solid ivory `#F6F1EB` background, charcoal `#2A2829` text and a 1 px bottom line (state `solido`). The hero variant switches to its existing dark twins (`isotipo.png` for `isotipo-blanco.png`, same 600×581 file size, and the `btn-ink` look for "Reservar"); no logo file changes. Background, line and logo cross-fade in 0.3 s (0.45 s after the owner amendment of run cb6trans, design D-18); nothing animates under `prefers-reduced-motion`. No shadow, blur, backdrop filter or gradient. The `hero`, `light` and `minimal` (proposal) variants are all fixed; `@media print` removes the dock entirely so the proposal PDF keeps no blank band. Anchor targets get `scroll-margin-top` = header height + 36 px so a section's tab is never hidden. The mobile menu keeps its focus handling and scroll lock and gains Escape-to-close.
- **AA contrast on the hero header at the top (item 11).** Three measured options, each ≥ 4.5:1 on the worst pixel behind every header text item at 1440×900 and 390×844 (design D-10): **A (recommended)** a full-width solid band `rgba(42,30,28,.56)` behind the header only; **B** the existing hero veil raised from `.26` to `.68`; **C** a light solid band `rgba(246,241,235,.58)` with charcoal text and the dark header assets. Every option also shows the inactive language codes of the hero header at full opacity. Framing (`object-position`, zoom) was measured and cannot reach AA (≤ 2.25:1). The owner picks one from screenshots (top and scrolled, both widths); only that one is applied. (Owner amendment, run cb6trans, design D-18: option B at every width, kept after scrolling; no band.)
- **Section names (item 12).** Three alternatives with full es / en / fr / de strings (design D-11): **1 (recommended)** "Espacios" + "Dormir" (two sections, same order); **2** one "La casa" section that contains the rooms (nav and menu lose "Habitaciones", tabs renumbered); **3** "La casa" + "Recámaras" with the gallery moved between them. Shown in the menu and in the sections in the same approval artifact; the chosen one is applied to the nav, the mobile menu and the section tabs (and to the in-section label that repeats the word). The footer has no section links (verified, `src/components/site/Footer.tsx`), so it needs no change. Anchor ids `#casa` / `#habitaciones` never change.
- **Preview without production code.** Options and alternatives are rendered for the screenshots by a capture script that injects the option's CSS / text into the real preview build (design D-12); nothing preview-related ships.
- No new dependency. `public/assets/css/styles.css` stays byte-identical to `6ae98cd`; all overrides live in a new `src/styles/header.css`.

Out of scope (later runs, per the user): item 8 (Stripe, Run 4), "Cómo llegar" map and Drive photos (Run 5), the inactive language codes of the LIGHT header (ink at 60 % opacity, ≈ 3.7:1 on ivory — a pre-existing finding recorded in design D-10, not changed here).

## Capabilities

### New Capabilities
- `header-fijo`: the fixed / solid header on every public page — states, geometry, assets, transitions, anchors, mobile menu, print.
- `header-contraste-hero`: AA contrast of the hero header text at the top state, the three measured options, the approval gate and the contrast tests.
- `nombres-secciones`: the naming / structure alternatives for "La casa" and "Habitaciones", the approval gate and the application in four languages.

### Modified Capabilities
<!-- none: openspec/specs/ holds no archived capability; the header behaviour of the unarchived casa-blackaller-v2-nextjs change is refined here as new requirements. -->

## Impact

- Public chrome: `src/components/site/Header.tsx` (dock + bar wrapper, both isotipo images on the hero variant, colours moved to CSS), `src/components/site/MobileMenu.tsx` (gains the `HeaderDock` client controller and the pure `estadoHeader` / `extensionBarra` functions; Escape closes the menu), new `src/styles/header.css` imported by `src/app/[lang]/layout.tsx` after `forms.css`.
- Item 12 (depending on the chosen alternative): `src/i18n/{es,en,fr,de}.json` (`chrome.nav`, `home.*.tab`, `home.casa.spots[3].title`, `home.rooms.*`); alternatives 2 and 3 also `src/app/[lang]/page.tsx` (section order / nesting), `Header.tsx` and `MobileMenu.tsx` (link list).
- Tests: unit `tests/unit/header-fijo.test.ts`, `tests/unit/header-contraste.test.ts`, `tests/unit/estilos.test.ts` (header.css has no forbidden effect); Playwright `tests/e2e/header-fijo.spec.ts`, `tests/e2e/header-contraste.spec.ts`, `tests/e2e/webkit/header-fijo-webkit.spec.ts`; updated `tests/e2e/shell.spec.ts`, `tests/e2e/home.spec.ts` (labels); visual: new `visual-header` project with owner-approved baselines for the shots item 11 / 12 legitimately change, `tests/visual/parity.spec.ts` skips exactly those shots.
- Docs: `docs/CODEBASE_MAP.md`, `docs/ROUTE_MAP.md`, `docs/DESIGN_MAP.md`, `CHANGELOG.md`.
- Deploy: `npm run deploy:preview` (no migration).
