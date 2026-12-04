## ADDED Requirements

### Requirement: Naming alternatives are shown to the owner and never decided without the owner
The owner SHALL be shown, in the same approval artifact as item 11, alternatives 1, 2 and 3 of design D-11 (names and structure, with their full es / en / fr / de strings), each captured in the desktop nav (1440×900), in the open mobile menu (390×844) and in the `#casa` / rooms area (1440×900 and 390×844). Alternative 1 SHALL be marked as recommended. No naming change SHALL be applied until the owner's choice is recorded with the owner's words in `.architect-team/approvals/cb5hdr-header.json`; the alternatives SHALL use only content that already exists on the site (no invented room names, counts or facts).

#### Scenario: Artifact content
- **WHEN** the capture script renders the three alternatives against `npm run preview`
- **THEN** `.architect-team/visual-fidelity/cb5hdr/opciones/` holds, per alternative, the nav, menu and section images, and the approval artifact lists every changed string in the four languages

#### Scenario: Gate blocks application
- **WHEN** `.architect-team/approvals/cb5hdr-header.json` has no `item12` choice
- **THEN** no task of group 3 changes `chrome.nav`, any `home.*.tab`, `page.tsx` section order or the menu link list

### Requirement: The chosen names are applied consistently in four languages
The chosen alternative SHALL be applied in `src/i18n/es.json`, `en.json`, `fr.json` and `de.json` to the desktop nav, the mobile menu, the section tabs and the in-section label that repeats the word, exactly as listed for it in design D-11; for alternatives 2 and 3 the home section structure / order SHALL change as described there. Anchor ids `#casa` and `#habitaciones` SHALL keep working; every dictionary SHALL keep the same key set (`tests/unit/i18n-keys.test.ts`), and keys that the chosen structure no longer reads SHALL be removed from all four at once.

#### Scenario: Labels in the four languages (alternative 1 shown; the team substitutes the chosen alternative's table)
- **WHEN** `/es/`, `/en/`, `/fr/` and `/de/` are loaded at 1440×900
- **THEN** the first two header nav links read "Espacios" / "Dormir", "Spaces" / "Sleeping", "Espaces" / "Dormir", "Räume" / "Schlafen", and the `#casa` and `#habitaciones` tabs read "02 — espacios" / "03 — dormir" (es) and the D-11 equivalents in en / fr / de

#### Scenario: Mobile menu matches the nav
- **WHEN** the menu is opened at 390×844 in each language
- **THEN** its section links show the same chosen labels, in the same order as the home sections

#### Scenario: Old anchors keep working
- **WHEN** `/es#casa` and `/es#habitaciones` are opened
- **THEN** the page scrolls to the house section and to the rooms block respectively, each below the fixed bar

#### Scenario: No stale label
- **WHEN** the home page and the menu are scanned in es after the change
- **THEN** no nav link, menu link or section tab reads "La casa" / "Habitaciones" unless the chosen alternative keeps that exact label (alternative 2 keeps "La casa"; alternative 3 keeps "La casa")

#### Scenario: Footer needs no change
- **WHEN** `Footer.tsx` is read
- **THEN** it renders no section name, so the footer is unchanged

### Requirement: Alternative 2 is the applied structure
Per the owner's choice (alternative 2 of design D-11, decision D-37), the home page SHALL have one section `#casa` ("La casa") that contains the rooms block after the floor plan, in a transparent wrapper with `id="habitaciones"` on the casa colour `#EFE4DA`; the desktop nav SHALL list La casa · Experiencias · Cómo llegar and the mobile menu SHALL list La casa · Galería · Experiencias · Agua · Experiencias · Tierra · Cómo llegar · Reservar (in each language); the tabs SHALL read 01 … 09 in page order; `chrome.nav.habitaciones` and `home.rooms.tab` SHALL not exist in any dictionary.

#### Scenario: Structure and labels in four languages
- **WHEN** `/es/`, `/en/`, `/fr/` and `/de/` are loaded at 1440×900
- **THEN** the nav shows the three links above in that language, `#casa > #habitaciones` holds the rooms heading, no `section#habitaciones` exists, and the nine tabs match the dictionary (es: "01 — huéspedes", "02 — la casa", "03 — galería" … "09 — reservar")

#### Scenario: Menu order follows the page
- **WHEN** the menu is opened at 390×844 in each language
- **THEN** its links are, in order, La casa, Galería, Experiencias · Agua, Experiencias · Tierra, Cómo llegar, Reservar in that language
