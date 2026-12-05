## ADDED Requirements

### Requirement: Paquetes section in the panel
The panel header SHALL list "Paquetes" (`/panel/paquetes`) after "Ajustes". The page SHALL require panel access and list the packages of Agua and of Tierra, each world in its public order, hidden ones included and marked "oculto", each with its stable key.

#### Scenario: Owner opens the section
- **WHEN** the owner opens `/panel/paquetes`
- **THEN** the header marks "Paquetes" as current and both worlds list their packages in `orden`

### Requirement: Package fields and validation
A package SHALL have a world (agua | tierra), a Spanish name (1–80) and short description (1–400, line breaks allowed), and optional Spanish duración (≤ 60), nivel (≤ 60) and incluye (≤ 200); each of the five texts MAY also be captured in English, French and German with the same caps. One-line fields SHALL refuse line breaks; every field SHALL refuse control characters. Empty optional texts SHALL be stored as NULL. A refused save SHALL write nothing and answer 400 with one code per field, shown next to the field and in the form's error summary, focusing the first invalid field.

#### Scenario: Missing Spanish name and description
- **WHEN** the owner saves a new package with only an English name
- **THEN** the response is 400 `{nombre_es: "required", descripcion_es: "required"}`, both messages show, the summary reads "Faltan 2 datos:", the name field has focus and no row is written

### Requirement: Create, edit, reorder, hide and delete
Creating SHALL append the package at the end of its world with a stable key derived once from the Spanish name (lowercase ASCII slug, a numeric suffix when taken, never `aun-no-se`); editing SHALL keep the key; moving a package to the other world SHALL place it last there. Subir / Bajar SHALL store the full order of one world (a partial or foreign set is refused without writing). Ocultar / Mostrar SHALL toggle `activo`. Borrar SHALL ask for confirmation inside the page (no browser dialog) and delete only after "Sí, borrar"; requests that chose the package keep its key.

#### Scenario: Two-step delete
- **WHEN** the owner clicks Borrar, then Cancelar, then Borrar and "Sí, borrar"
- **THEN** the first confirmation changes nothing; the second sends one DELETE, the package leaves the list and D1

### Requirement: Guard-first panel cores
`POST /panel/paquetes/crear`, `POST|DELETE /panel/paquetes/[id]` and `POST /panel/paquetes/orden` SHALL answer in this order: 401/403 without panel access, 405 for other methods, 403 cross-origin, 413 over 16 KiB, 400 invalid JSON, 400 validation, 404 unknown id, 503 without the DB binding, 500 `storage` on a D1 failure (logged without submitted values).

#### Scenario: Request without access
- **WHEN** any of the cores is called in production without an Access token
- **THEN** it answers 401 and writes nothing
