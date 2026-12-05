## ADDED Requirements

### Requirement: Experience pages show the active packages from D1
`/<lang>/experiencias/agua` and `/tierra` SHALL render, on every request, the ACTIVE packages of their world from D1 in `orden`. Each text SHALL be the page language's when captured, else the Spanish one (no machine translation). The details line SHALL show only the details captured, joined by " · ", and SHALL NOT render at all when none is; the "[duración] · [nivel] · [incluye]" placeholder SHALL NOT appear. A D1 failure SHALL be logged and treated as no packages.

#### Scenario: Seeded packages after migration 0006
- **WHEN** a visitor opens either experience page after migration 0006
- **THEN** it shows the same three packages, titles and texts as before in every language, without a details line

#### Scenario: English fallback
- **WHEN** a package has an English name only and the visitor opens the English page
- **THEN** the card shows the English name and the Spanish description and details

### Requirement: World without active packages
When a world has no active package its page SHALL omit the Paquetes section, the request section's tab SHALL read "<mundo> · 03 …" in the page language (instead of 04), and the paquete select SHALL offer only "Aún no sé".

#### Scenario: All Agua packages hidden
- **WHEN** every Agua package is hidden
- **THEN** `/es/experiencias/agua` has no "Paquetes" heading and its request tab reads "agua · 03 solicitar"

### Requirement: Solicitar preselects any package and the inquiry validates it against D1
"Solicitar información" on a card SHALL select that package's key in the form, for new packages too. `POST /api/solicitud` SHALL accept a paquete that is `aun-no-se` or the key of a D1 package (hidden ones included) of the form's world, and refuse any other well-formed key with 400 `{paquete: "unknown"}` without storing; a malformed key SHALL be refused by validation. The six original keys SHALL keep working. The emails and the request detail SHALL show the package's D1 name (guest language with the Spanish fallback; Spanish for the owner), else the dictionary label of an original key, else the key.

#### Scenario: New package requested
- **WHEN** a visitor clicks "Solicitar información" on a package created in the panel and submits the form
- **THEN** the select shows that package, the request stores its key and the panel detail shows its Spanish name
