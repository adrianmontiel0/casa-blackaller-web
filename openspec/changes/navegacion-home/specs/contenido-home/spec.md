## ADDED Requirements

### Requirement: No dead video
The home hero SHALL NOT render a `<video>` while no hero video exists, and SHALL NOT request `/assets/video/`. A looping video (`VideoBucle`) SHALL never show native controls or a play glyph: it stays invisible over its poster until it plays and is removed, keeping the poster, when playback is refused or its sources fail.

#### Scenario: Home without video
- **WHEN** `/es/` loads
- **THEN** it contains no `video` element and no request to `/assets/video/`

### Requirement: Home sections
The home SHALL NOT show the "la mesa" section in any language; the tabs after "04 — experiencias" SHALL read 05 cómo llegar, 06 salidas, 07 postales, 08 reservar (and their en / fr / de equivalents). The bitácora title SHALL be the recommended option "Del mar a la sierra." (en "From the sea to the sierra.", fr "De la mer à la sierra.", de "Vom Meer bis in die Sierra.").

#### Scenario: Order
- **WHEN** `/fr/` loads
- **THEN** `#mesa` does not exist and `#experiencias` is followed by `#llegar`

### Requirement: Animal photos excluded from the tour
`/<lang>/la-casa` "Fotos adicionales" SHALL NOT show the whale-shark or mobula-ray photos; their manifest entries SHALL be listed in `excluidasRecorrido` with a reason, and no media file SHALL be deleted.

#### Scenario: Two photos left
- **WHEN** `/es/la-casa` loads
- **THEN** `#adicionales` shows the staircase and the hallway only

### Requirement: No mockup annotation on the experience pages
The experience pages SHALL NOT show the "temperatura de esta página" label or its colour strip in any language.

#### Scenario: Gone
- **WHEN** `/es/experiencias/tierra` loads
- **THEN** no element reads "temperatura de esta página" and no `.strip` exists
