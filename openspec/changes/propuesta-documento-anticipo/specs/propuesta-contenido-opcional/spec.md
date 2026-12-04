## ADDED Requirements

### Requirement: Itinerary, incluye and no incluye are optional on the server
`parsePropuesta` SHALL accept a proposal with zero itinerary days (`itinerario` absent, `null` or `[]`) and with an empty or absent `incluye` / `no_incluye`. A day that is present SHALL still require its `titulo` (`itinerario.<k>.titulo: "required"`); its `texto` SHALL be optional. The 60-day and 4000-character limits SHALL stay. An empty itinerary SHALL be stored as `[]`; an empty (after trim) `incluye` / `no_incluye` SHALL be stored as `NULL`.

#### Scenario: Proposal without itinerary, incluye or no incluye
- **WHEN** `POST /panel/propuestas/crear` (dev bypass) sends a valid proposal with `itinerario: []`, `incluye: ""` and no `no_incluye` key
- **THEN** the answer is 200 `{id, slug, url}` and the row has `itinerario = '[]'`, `incluye IS NULL`, `no_incluye IS NULL` (`queryLocal`)

#### Scenario: A day without title is still refused
- **WHEN** the body has `itinerario: [{titulo: "", texto: "Tarde libre."}]`
- **THEN** the answer is 400 with `fields["itinerario.0.titulo"] = "required"` and nothing is stored

#### Scenario: A titled day without text is accepted
- **WHEN** the body has `itinerario: [{titulo: "Llegada", texto: ""}]`
- **THEN** the answer is 200 and the stored itinerary is `[{"titulo":"Llegada","texto":""}]`

### Requirement: The panel itinerary starts empty and every day can be removed
The proposal form (`/panel/propuestas/nueva`, `/panel/propuestas/<id>/editar`) SHALL render zero itinerary days for a new proposal and for a stored proposal whose itinerary is `NULL` or `[]`, showing only the "itinerario" legend and the "Agregar día" button. "Agregar día" SHALL add a day and move focus to its title field; every day, including the only one, SHALL have its "Quitar día {n}" button, and removing a day SHALL move focus to "Agregar día". Incluye and no incluye SHALL be submittable empty.

#### Scenario: New proposal saved with zero days and empty incluye
- **WHEN** on `/panel/propuestas/nueva` at 1440×900 the user sees no "título del día 1" field, fills grupo "Prueba opcional", picks llegada 2032-08-03 and salida 2032-08-06, personas "2", válida hasta 2032-07-31, "concepto 1" "Estancia", "monto del concepto 1" "1000", leaves incluye and no incluye empty and clicks "Guardar"
- **THEN** the save answers 200, `[data-propuesta-url]` is visible, and the row has `itinerario = '[]'` and `incluye IS NULL`

#### Scenario: Add a day, then remove the last one
- **WHEN** the user clicks "Agregar día"
- **THEN** `getByLabel("título del día 1")` exists and is focused
- **WHEN** the user clicks "Quitar día 1"
- **THEN** no "título del día 1" field exists and the "Agregar día" button is focused; saving stores `itinerario = '[]'`

#### Scenario: Existing proposal without itinerary opens with zero days
- **WHEN** a proposal seeded with `itinerario = NULL` is opened at `/panel/propuestas/<id>/editar`
- **THEN** no day field is rendered and "Agregar día" is visible

### Requirement: Existing proposals and duplication stay compatible
Stored proposals with one or more days SHALL load, save and render unchanged; rows whose itinerary is `NULL` or `[]` SHALL be valid in every reader. Duplicating a proposal SHALL copy `itinerario`, `incluye` and `no_incluye` exactly as stored, including empty values.

#### Scenario: Duplicate of a proposal without itinerary
- **WHEN** a proposal with `itinerario = '[]'` and `incluye IS NULL` is duplicated through `POST /panel/propuestas/<id>/duplicar`
- **THEN** the copy has `itinerario = '[]'` and `incluye IS NULL`, and its edit page renders zero days

### Requirement: Empty sections are absent from the public proposal page
On `/<lang>/p/<slug>` the itinerary section SHALL be rendered only when the proposal has at least one day; the incluye block only when `incluye` is non-empty; the no-incluye block only when `no_incluye` is non-empty; and the section that holds them only when at least one is non-empty. An absent section SHALL leave no heading, label, empty element or gap. A day with an empty text SHALL render its title without an empty paragraph. No template sample day SHALL be rendered for a `NULL` itinerary.

#### Scenario: Proposal without itinerary, incluye or no incluye
- **WHEN** the public page of a proposal with `itinerario = '[]'`, `incluye IS NULL`, `no_incluye IS NULL` is opened at `/es/p/<slug>`
- **THEN** `[data-doc-seccion="itinerario"]` and `[data-doc-seccion="incluye"]` have count 0, the page contains no text "incluye", "no incluye" nor any `.day`, and the conceptos section directly follows the datos section in DOM order

#### Scenario: Only incluye present
- **WHEN** the proposal has `incluye = "Hospedaje"` and `no_incluye IS NULL`
- **THEN** `[data-doc-seccion="incluye"]` shows the label "incluye" with "Hospedaje" and no "no incluye" label
