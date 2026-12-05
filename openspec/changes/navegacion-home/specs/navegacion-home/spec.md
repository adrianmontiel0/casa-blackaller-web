## ADDED Requirements

### Requirement: Header and menu go to the home's sections
The desktop nav SHALL link La casa, Experiencias and Cómo llegar to the home's `#casa`, `#experiencias` and `#llegar`; the phone menu SHALL link La casa, Galería, Experiencias · Agua, Experiencias · Tierra, Cómo llegar and Reservar to `#casa`, `#galeria`, `#agua`, `#tierra`, `#llegar` and `#reservar`, in es, en, fr and de. On the home (opened as `/<lang>` or `/<lang>/`) the hrefs SHALL be bare hashes so the browser scrolls in the same document; on every other page they SHALL be `/<lang>#<section>`. The scroll SHALL be smooth, and instant under `prefers-reduced-motion: reduce`. The section's tab and heading SHALL land below the fixed bar.

#### Scenario: Same-document smooth scroll on the home
- **WHEN** a visitor on `/es/` clicks the nav's "Experiencias"
- **THEN** no document is requested, the URL ends in `#experiencias`, the page scrolls smoothly and the "04 — experiencias" tab ends below the bar

#### Scenario: From a sub-page
- **WHEN** a visitor on `/es/la-casa` clicks the nav's "La casa"
- **THEN** `/es#casa` opens with the "02 — la casa" tab below the bar

#### Scenario: Reduced motion
- **WHEN** reduced motion is requested
- **THEN** `html` computes `scroll-behavior: auto` and the jump is instant

### Requirement: Each home section offers its page
The home's "La casa" section SHALL link "Ver toda la casa" to `/<lang>/la-casa`; the Agua and Tierra worlds SHALL link to their experience pages; the "Reservar" section SHALL link "Ver la página de reserva" to `/<lang>/reservar`. The header's Reservar button SHALL keep opening `/<lang>/reservar`.

#### Scenario: Entries
- **WHEN** the visitor clicks "Ver toda la casa", "Explorar el agua", "Explorar la tierra" or "Ver la página de reserva" on `/es/`
- **THEN** `/es/la-casa`, `/es/experiencias/agua`, `/es/experiencias/tierra` or `/es/reservar` opens

### Requirement: Fixed order of the experience switch
On both experience pages the switch SHALL show Agua then Tierra, the current page as the ink button with `aria-current="page"` in its fixed position.

#### Scenario: No swap
- **WHEN** the visitor on `/es/experiencias/agua` clicks "Tierra"
- **THEN** `/es/experiencias/tierra` shows the switch still as Agua, Tierra with Tierra current
