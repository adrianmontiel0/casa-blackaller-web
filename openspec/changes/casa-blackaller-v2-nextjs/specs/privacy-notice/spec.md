## ADDED Requirements

### Requirement: Privacy notice page in four languages
The site SHALL serve `/[lang]/aviso-de-privacidad` in es, en, fr and de with the LFPDPPP structure. The page MUST have exactly these 8 sections, in this order, each a heading with a stable id: responsable (`#responsable`), datos recabados (`#datos`), finalidades (`#finalidades`), derechos ARCO y cómo ejercerlos (`#arco`), transferencias (`#transferencias`), uso de cookies y tecnologías similares (`#cookies`), cambios al aviso (`#cambios`), and contacto (`#contacto`). Every legal datum (company name, address, RFC, contact email, dates) MUST be a `[placeholder]` from the dictionaries (P-02). The README MUST state that a lawyer must review the notice before publishing.

#### Scenario: Eight sections in every language
- **WHEN** `/es/aviso-de-privacidad`, `/en/aviso-de-privacidad`, `/fr/aviso-de-privacidad` and `/de/aviso-de-privacidad` are loaded
- **THEN** each page has the 8 section headings with ids `responsable`, `datos`, `finalidades`, `arco`, `transferencias`, `cookies`, `cambios` and `contacto`, each with non-empty text from that language's dictionary

### Requirement: Same visual system with a comfortable measure
The privacy page SHALL use the existing stylesheet classes (`.sec`, `.pad.wrap`, `.disp`, `.mono`, `.small`) with no new visual language. Body text MUST be limited to a reading measure of about 68 characters (`max-width: 68ch`).

#### Scenario: Readable measure
- **WHEN** `/es/aviso-de-privacidad` is rendered at 1440×900
- **THEN** the computed `max-width` of the notice body container is `68ch` or less and it uses the site fonts

### Requirement: Privacy link in every footer and beside every form
Every page footer SHALL link "aviso de privacidad" to `/[lang]/aviso-de-privacidad`. This replaces the static `#privacidad` anchor. Every inquiry form (inicio, reservar, agua, tierra, and the proposal-prefilled reservar form) MUST show, beside its submit row, the localized text "Al enviar aceptas el aviso de privacidad", linking to the same page. The gracias page has no footer and no form, so it has no privacy link (parity, see `inquiry-forms`).

#### Scenario: Footer link from home
- **WHEN** on `/es/` the user clicks "aviso de privacidad" in the footer
- **THEN** the privacy page loads with status 200 and its title heading is visible

#### Scenario: Every form shows the link
- **WHEN** `/es/`, `/es/reservar`, `/es/experiencias/agua` and `/es/experiencias/tierra` are loaded
- **THEN** each inquiry form contains a link with text "Al enviar aceptas el aviso de privacidad" (the localized dictionary value) whose href is `/es/aviso-de-privacidad`
