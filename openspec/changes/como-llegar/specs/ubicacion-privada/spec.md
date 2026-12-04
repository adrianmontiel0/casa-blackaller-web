## ADDED Requirements

### Requirement: Exact location captured in the panel
The `ajustes` singleton SHALL hold the nullable columns `ubicacion_url` and `ubicacion_indicaciones` (migration `0005`). The "Cómo llegar" form SHALL accept as the house's link only an https URL without credentials, port or whitespace, of at most 500 characters, on `google.com` / `www.google.com` with a `/maps` path, on `maps.app.goo.gl`, or on `goo.gl` with a `/maps/` path; and access directions of at most 600 characters with their line breaks kept.

#### Scenario: Not a Google Maps link
- **WHEN** the owner saves `https://example.com/maps/prueba`
- **THEN** the answer is 400 with `fields.mapa = "invalid"`, the form explains the accepted links and nothing is written

### Requirement: Shown only on a confirmed proposal
The exact location SHALL be read from D1 only for a proposal that is confirmada AND still public (active, within its vigencia), and then shown as the last section of the proposal document, "Ubicación y acceso", with the link (new tab, `noopener`) and the directions; in print (the PDF) the section SHALL print with the link's address written out. For any other proposal, and on the home and every other public page, the values SHALL NOT be present in the HTML or in the RSC payload.

#### Scenario: Confirmed proposal
- **WHEN** a guest opens a confirmada, vigente proposal and the link and directions are stored
- **THEN** the document ends with "Ubicación y acceso", the link opens the stored URL in a new tab, and the print rendering shows the address and the directions

#### Scenario: Not confirmed or expired
- **WHEN** a guest opens a proposal that is not confirmada, or a confirmada one whose vigencia has passed
- **THEN** the response (HTML with its inline RSC payload) contains neither the link nor the directions

#### Scenario: Home
- **WHEN** a visitor opens the home in any language while a link and directions are stored
- **THEN** the response contains neither of them
