## ADDED Requirements

### Requirement: Contrast options are measured and shown before anything is applied
Before any item-11 rule is added to the app, the owner SHALL be shown, in one approval artifact, the current hero header and options A, B and C of design D-10 (exact values there), each captured at 1440×900 and 390×844, with the header at the top and after scrolling to `y = 600`, together with the worst-pixel contrast ratio of every header text item measured on that render. The screenshots SHALL be produced by a capture script that injects the option's CSS into the real preview build; no preview switch (query parameter, environment flag, cookie) SHALL be added to the app. Only the option the owner chooses SHALL be implemented, and the choice SHALL be recorded with the owner's words in `.architect-team/approvals/cb5hdr-header.json`.

#### Scenario: Approval artifact content
- **WHEN** the capture script runs against `npm run preview` on :8787
- **THEN** `.architect-team/visual-fidelity/cb5hdr/opciones/` holds, for "hoy", A, B and C, the four images (1440 top, 1440 scrolled, 390 top, 390 scrolled) and a JSON of measured ratios, and every option's worst ratio for every item is ≥ 4.5 while "hoy" shows 1.53 / 1.54 for La casa / Habitaciones

#### Scenario: Nothing preview-related ships
- **WHEN** `src/` is searched after the change for the option names or any preview switch
- **THEN** only the chosen option's rules exist in `src/styles/header.css` and no code reads a preview parameter

### Requirement: The hero header text reaches WCAG AA at the top state
After the chosen option is applied, every header text item rendered over the hero at the top state — the nav links, the language codes and the Menú button — SHALL have a WCAG contrast ratio of at least 4.5:1 against EVERY pixel of the hero behind its text box (its effective colour composited at its opacity), at 1440×900, 834×1194 and 390×844. The treatment SHALL be flat colours only (no gradient, blur, backdrop filter or shadow) and SHALL apply only to the hero variant's `arriba` state.

#### Scenario: Measured on the real render
- **WHEN** `tests/e2e/header-contraste.spec.ts` loads `/es/` at each of the three viewports, makes the header texts transparent, screenshots the viewport and computes the per-pixel ratio inside each text box
- **THEN** the minimum ratio of "La casa", "Habitaciones", "Experiencias", "Cómo llegar", every language code (where visible) and the Menú button (where visible) is ≥ 4.5

#### Scenario: Guarantee independent of the hero frame
- **WHEN** `tests/unit/header-contraste.test.ts` reads the applied option's colours from `src/styles/header.css` and the hero veil from `public/assets/css/styles.css`, and composites them over a pure-white and a pure-black frame
- **THEN** the header text colour reaches ≥ 4.5:1 over both frames

#### Scenario: Only the hero top state is affected
- **WHEN** `/es/reservar` is loaded at 1440×900 and `/es/` is scrolled to `y = 600`
- **THEN** neither shows the item-11 band, veil or tone (computed styles equal to the light header and to the solid bar of the `header-fijo` capability)

#### Scenario: Flat colour only
- **WHEN** `tests/unit/estilos.test.ts` scans `src/styles/header.css`
- **THEN** it finds no `gradient(`, `box-shadow`, `backdrop-filter` or `blur(`

### Requirement: The owner's item-11 choice is applied by width
The hero header's top state SHALL use option A (a flat `rgba(42,30,28,.56)` band as tall as the header, behind the header only) while the nav links are shown (container wider than 980 px), and option B (the hero veil at `rgba(42,30,28,.68)`, no band) where the links collapse and the menu icon shows (container 980 px or narrower), as recorded in `.architect-team/approvals/cb5hdr-header.json`. In the solid state neither the band nor the denser veil SHALL apply.

#### Scenario: Band on desktop, veil on tablet and phone
- **WHEN** `/es/` is loaded at the top at 1440×900
- **THEN** the dock's `::before` is an absolute box at top 0, 96 px tall, `rgba(42, 30, 28, 0.56)`, and the veil is `rgba(42, 30, 28, 0.26)`
- **WHEN** `/es/` is loaded at the top at 834×1194 and at 390×844
- **THEN** there is no band and the veil is `rgba(42, 30, 28, 0.68)`

#### Scenario: Back to the plain veil when solid
- **WHEN** `/es/` is scrolled to `y = 600` at 1440×900, 834×1194 and 390×844
- **THEN** there is no band and the veil is `rgba(42, 30, 28, 0.26)`
