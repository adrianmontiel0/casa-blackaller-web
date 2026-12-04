## ADDED Requirements

### Requirement: Every textarea is the shared auto-growing field
Every `<textarea>` of the app SHALL be rendered by the shared `AreaTexto` component (`src/components/forms/AreaTexto.tsx`): public `InquiryForm` `mensaje` (`#h-msg`, `#r-msg`, `#x-msg`); panel `PropuestaForm` `incluye` (`#p-incluye`), `no_incluye` (`#p-no_incluye`) and every itinerary text (`#p-itinerario-<k>-texto`); `ResenasManager` review text (`#<prefijo>-texto`) and every translation (`#tr-<id>-<idioma>`); `BloqueosManager` block note (`#nb-nota`, `#b<id>-nota`). Each SHALL keep its current `id`, `name`, label, `maxLength` and value handling.

#### Scenario: Only shared textareas
- **WHEN** the reviewer greps `src/components` and `src/app` for `<textarea`
- **THEN** the only match is inside `src/components/forms/AreaTexto.tsx`, and every listed field renders with `data-area-texto`

### Requirement: Starts at one line, grows to a maximum, then scrolls
An empty textarea SHALL be one text line tall, the height of the other fields (`rows="1"`, computed height 48.8 px ± 1 px; changed from three lines / 96 px with the user's approval on 2026-12-03, because an empty three-line box with only a bottom line read as a gap in the form). While the content needs more lines it SHALL grow to fit them, up to twelve lines (computed `max-height` 309 px); beyond that it SHALL keep that height and scroll (`overflow-y: auto`, `data-al-maximo` present). Deleting text SHALL shrink it back, never below one line. A field that opens with stored long text (editing) SHALL open at its content height. The manual resize handle SHALL be removed (`resize: none`).

#### Scenario: Grows and then scrolls in the itinerary
- **WHEN** on `/panel/propuestas/nueva` (dev bypass, no login step) at 1440×900 the spec measures `#p-itinerario-0-texto`, then types 6 lines (`"línea\n"` × 6), then 20 lines
- **THEN** the empty height is 48.8 ± 1 px; after 6 lines the height is greater than the empty height and `scrollHeight <= clientHeight + 1` (no scrollbar); after 20 lines the height is 309 ± 2 px, `data-al-maximo` is present and `scrollHeight > clientHeight`
- **WHEN** the user then selects all and deletes
- **THEN** the height returns to 48.8 ± 1 px

#### Scenario: Opens at content height when editing
- **WHEN** a spec seeds a proposal whose `incluye` has 5 lines and opens `/panel/propuestas/<id>/editar`
- **THEN** `#p-incluye` is taller than 96 px and shows all 5 lines without a scrollbar

#### Scenario: Public message at rest is one line
- **WHEN** `/es/reservar` loads at 1440×900
- **THEN** `#r-msg` has computed height 48.8 ± 1 px, `resize` `none`, and the visual parity shot of `reservar` keeps passing with the documented textarea mask (the box held at the baseline's 96 px, content masked)

### Requirement: Looks like a field, with a clear focus state
Every textarea SHALL keep the site's 1 px bottom line (`rgba(42,40,41,.35)` on light sections, `rgba(246,241,235,.4)` in `.dark`) and, on focus, SHALL show the same focus state as single-line fields: the line in the text colour and 2 px thick (`border-bottom-color: currentColor` + `box-shadow: inset 0 -1px 0 currentColor`), on light and dark sections alike, with the caret visible. Single-line inputs, selects and date fields SHALL show the same focus state (this also makes the focus visible inside `.dark`, where today it never changes). An invalid textarea SHALL use the error line colour of `errores-formulario` also while focused.

#### Scenario: Focus on a light section
- **WHEN** on `/es/reservar` the user clicks `#r-msg`
- **THEN** its computed `border-bottom-color` is `rgb(42, 40, 41)` and `box-shadow` contains `inset` and `-1px`; clicking `#r-nom` gives `#r-nom` the same two values

#### Scenario: Focus on a dark section
- **WHEN** on `/es/experiencias/tierra` the user clicks `#x-msg`
- **THEN** its computed `border-bottom-color` is `rgb(246, 241, 235)` (unfocused it is `rgba(246, 241, 235, 0.4)`) and `box-shadow` contains `inset`

#### Scenario: Error state matches other fields
- **WHEN** on `/panel/propuestas/nueva` the user saves with `incluye` empty and then focuses `#p-incluye`
- **THEN** `#p-incluye` has `aria-invalid="true"` and computed `border-bottom-color` `rgb(154, 59, 38)` both before and while focused, and the summary links to it with its label "incluye"

### Requirement: Faint guide text inside every textarea
Every textarea SHALL show a faint placeholder guide from the dictionaries: the public forms keep their existing `form.placeholderMensajeInicio`, `form.placeholderMensajeReservar`, `form.placeholderMensajeExperiencia` texts; the panel uses new `panel.json` keys — itinerary text "Llegada, check-in y cena en la terraza…", incluye, no incluye, review text, translation and block note guides that describe what to write without stating facts about the house (P-02). The placeholder colour SHALL be `rgba(42, 40, 41, 0.45)` on light sections (the existing `rgba(246, 241, 235, 0.55)` stays inside `.dark`).

#### Scenario: Panel guide texts present and faint
- **WHEN** `/panel/propuestas/nueva` and `/panel/calendario` load (dev bypass)
- **THEN** `#p-itinerario-0-texto` has the placeholder "Llegada, check-in y cena en la terraza…", `#p-incluye`, `#p-no_incluye` and `#nb-nota` have their non-empty `panel.json` placeholders, and the computed `::placeholder` colour of `#p-incluye` (read through `getComputedStyle(el, "::placeholder").color`) is `rgba(42, 40, 41, 0.45)`

#### Scenario: Review and translation guides
- **WHEN** `panel-resenas.spec.ts` uses its own review with a Spanish original and an English translation (`Prueba panel Ana`; no other spec creates or deletes a review while that file runs, because a changed review set makes the server refuse its Subir / Bajar) and opens `/panel/resenas`, opens the translations `details` and the edit form
- **THEN** the review `texto original` textarea and the `traducción al inglés` textarea both have their non-empty `panel.json` placeholders, both grow when 8 lines are typed, nothing is saved, and the spec deletes its review in `afterAll`

#### Scenario: Public guides in four languages
- **WHEN** `/fr/reservar` loads
- **THEN** `#r-msg` has the fr `form.placeholderMensajeReservar` placeholder and `no-hardcoded-text.spec.ts` keeps passing on `/en/reservar`
