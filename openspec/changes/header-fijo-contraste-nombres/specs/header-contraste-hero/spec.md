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
After the chosen option is applied, every header text item rendered over the hero at the top state — the nav links, the language codes and the menu (hamburger) button — SHALL have a WCAG contrast ratio of at least 4.5:1 against EVERY pixel of the hero behind its text box (its effective colour composited at its opacity), at 1440×900, 1280×800, 834×1112 and 390×844. The treatment SHALL be flat colours only (no gradient, blur, backdrop filter or shadow) and SHALL apply only to the hero that holds the hero header.

#### Scenario: Measured on the real render
- **WHEN** `tests/e2e/header-contraste.spec.ts` loads `/es/` at each of the four viewports, makes the header texts transparent, screenshots the viewport and computes the per-pixel ratio inside each text box
- **THEN** the minimum ratio of "La casa", "Experiencias", "Cómo llegar" and every language code (where visible) and of the menu button and its icon (where visible) is ≥ 4.5

#### Scenario: Guarantee independent of the hero frame
- **WHEN** `tests/unit/header-contraste.test.ts` reads the applied veil colour from `src/styles/header.css` and the header text colour, and composites the veil over a pure-white and a pure-black frame
- **THEN** the header text colour reaches ≥ 4.5:1 over both frames

#### Scenario: Only the home hero is affected
- **WHEN** `/es/reservar` is loaded at 1440×900
- **THEN** it has no hero veil and no band, and its header text is the light header's charcoal

#### Scenario: Flat colour only
- **WHEN** `tests/unit/estilos.test.ts` scans `src/styles/header.css`
- **THEN** it finds no `gradient(`, `box-shadow`, `backdrop-filter` or `blur(`

### Requirement: The owner's item-11 choice is the denser hero veil at every width and in both states
The hero that holds the hero header SHALL show its veil at `rgba(42,30,28,.68)` (option B) at every width, both while the header is at the top (`arriba`) and after scrolling (`solido`); it SHALL never return to the `.26` of `styles.css`, and it SHALL NOT transition. No band SHALL be drawn behind the header (option A removed) and no container-width split SHALL apply, as approved by the owner in run cb6trans ("alternative 2", design D-18, resolving decision D-38).

#### Scenario: Veil at the top, every width
- **WHEN** `/es/` is loaded at the top at 1440×900, 1280×800, 834×1194 and 390×844
- **THEN** the hero veil's computed background is `rgba(42, 30, 28, 0.68)` with no background image and the dock has no `::before` box

#### Scenario: The veil persists after scrolling
- **WHEN** `/es/` is scrolled to `y = 600` at 1440×900, 1280×800, 834×1194 and 390×844, in Chromium (and at 1440×900 in WebKit)
- **THEN** the header is the solid bar, the hero veil is still `rgba(42, 30, 28, 0.68)` and there is no band; at 1440×900 and 390×844 without reduced motion the veil's `transition-duration` is `0s`
