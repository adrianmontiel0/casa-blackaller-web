## ADDED Requirements

### Requirement: Owner facts on the home
The home SHALL describe one residence with four bedrooms, each with a full bathroom and its own terrace, and SHALL NOT mention a guest house in any language. The floor plan SHALL show "Recámaras" and "Gimnasio" with photos, and the dive pit as part of the house. The bedroom tabs SHALL be "Recámara 1" (1 cama queen), "Recámara 2" and "Recámara 3" (2 camas matrimoniales + 1 sofá cama), "Recámara 4" (1 cama king), each with its own photos (as many as exist, no placeholder) and the house capacity "10 huéspedes".

#### Scenario: Bedroom 3
- **WHEN** the visitor selects "Recámara 3"
- **THEN** its own photos show with a carousel and the line "2 camas matrimoniales + 1 sofá cama"

### Requirement: Stay guests at most 10
A stay inquiry (origin inicio, reservar or propuesta) SHALL accept 1–10 guests; the forms SHALL not offer more. Experience inquiries SHALL keep their 1–24 people.

#### Scenario: Eleven guests
- **WHEN** a stay inquiry is posted with 11 guests
- **THEN** it is refused with `huespedes: out_of_range` and nothing is written

### Requirement: Agua loop video
The Agua band SHALL show the divers' video muted, looping and inline, created only when the band comes near the viewport and paused when it leaves; before that, and always under prefers-reduced-motion, it SHALL show its poster and load no video byte.

#### Scenario: Before scroll
- **WHEN** `/es/experiencias/agua` loads and the visitor has not scrolled
- **THEN** no request for the video is made

### Requirement: Tierra trip strip
`/[lang]/experiencias/tierra` SHALL show "La salida a las pinturas" with the 15 trip photos in a horizontal strip that opens the lightbox, all lazily loaded.

#### Scenario: Strip
- **WHEN** the visitor clicks the third photo
- **THEN** the lightbox shows "3 / 15"
