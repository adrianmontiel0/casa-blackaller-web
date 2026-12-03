## ADDED Requirements

### Requirement: One shared form-error mechanism
Every form SHALL report errors through the shared mechanism of design D-7 (`src/components/forms/ErroresFormulario.tsx`, `src/lib/foco.ts`) and no form SHALL keep its own private error rendering. The forms are: public `InquiryForm` H (`/<lang>/` `#reservar`), R (`/<lang>/reservar`) and X (`/<lang>/experiencias/agua|tierra` `#solicitar`); panel `PropuestaForm` (`/panel/propuestas/nueva`, `/panel/propuestas/<id>/editar`), `BloqueosManager` create and inline edit (`/panel/calendario`), `ResenasManager` review form and each translation editor (`/panel/resenas`), `AirbnbForm` (`/panel/airbnb`), `CalendarioAirbnb` import-URL form (`/panel/calendario`), `EstadoForm` (`/panel/solicitudes/<id>`), and the action alerts of `PropuestaActions` (`/panel/propuestas`, proposal edit page).

#### Scenario: Shared module is the only error renderer
- **WHEN** the reviewer greps `src/components` after the change
- **THEN** every listed component imports from `@/components/forms/ErroresFormulario`, none renders a `role="alert"` element of its own, and `src/components/site/InquiryForm.tsx` no longer defines `ErrorsContext`, `Field` with an inline error or `useInvalid`

### Requirement: Failed submit scrolls to and focuses the first invalid field
When a submit fails with one or more field errors (client constraint or server `400 {fields}`), the page SHALL scroll the first invalid field in document order into the centre of the viewport and focus it. Under `prefers-reduced-motion: reduce` the scroll SHALL be instant (`behavior: "instant"`, never `"auto"`, which would inherit `html{scroll-behavior:smooth}`); otherwise smooth. A repeated failed submit SHALL focus the first invalid field again.

#### Scenario: Proposal missing two dates (the reported case)
- **WHEN** on `/panel/propuestas/nueva` (dev bypass, no login step) at 1440×900 the user fills `grupo` "Familia Prueba errores", picks only `llegada` 2032-05-10, fills `personas` "4", `incluye` "Hospedaje", `no incluye` "Vuelos", "título del día 1" "Llegada", "texto del día 1" "Check-in", "concepto 1" "Estancia", "monto del concepto 1" "1000", leaves `salida` and `válida hasta` empty, scrolls to the bottom and clicks "Guardar"
- **THEN** the server answers 400, `#p-salida` is focused (`toBeFocused`), `#p-salida` is inside the viewport (`toBeInViewport`), and no `propuestas` row with `grupo = 'Familia Prueba errores'` exists (`queryLocal`)

#### Scenario: Reduced motion scrolls instantly
- **WHEN** the same flow runs with `test.use({ reducedMotion: "reduce" })` and the spec records `window.scrollY` in a `requestAnimationFrame` right after the click's response
- **THEN** the first frame after the 400 response already has the final `scrollY` (no intermediate positions), and the unit test of `enfocarCampo` asserts `scrollIntoView` was called with `{ block: "center", behavior: "instant" }` when `matchMedia("(prefers-reduced-motion: reduce)").matches` is true and `"smooth"` otherwise

#### Scenario: First in document order, not first reported
- **WHEN** on `/es/experiencias/tierra` the user leaves `llegada`, `salida`, `nombre` and `correo` of form X empty and clicks "Solicitar información"
- **THEN** `#x-lle` (the first of those fields on screen) is focused, and no `POST /api/solicitud` was sent

### Requirement: Error colour on the field line and the message only
An invalid field SHALL show its bottom line and its message text in the error colour: `#9A3B26` (`rgb(154, 59, 38)`) on light sections and `#E39A7F` (`rgb(227, 154, 127)`) inside `.dark`, from the tokens `--cb-error` of `src/styles/forms.css`. No background colour, icon, emoji or other decoration SHALL be added; the label keeps its colour. The colour SHALL also apply to the textarea line (item 5) and to the date fields, and SHALL persist while the invalid field is focused. `public/assets/css/styles.css` SHALL stay byte-identical to `6ae98cd`.

#### Scenario: Light section colours
- **WHEN** on `/es/reservar` the user clicks "Enviar solicitud" with every field empty
- **THEN** `#r-nom`, `#r-cor`, `#r-lle`, `#r-sal` have computed `border-bottom-color` `rgb(154, 59, 38)`, their messages `#r-nom-error` … have computed `color` `rgb(154, 59, 38)` and `background-color` `rgba(0, 0, 0, 0)`, and their labels keep `rgb(42, 40, 41)`

#### Scenario: Dark section colours
- **WHEN** on `/es/experiencias/agua` the user submits form X empty
- **THEN** `#x-nom` has computed `border-bottom-color` `rgb(227, 154, 127)` and `#x-nom-error` computed `color` `rgb(227, 154, 127)`

#### Scenario: Stylesheet untouched
- **WHEN** the unit suite hashes `public/assets/css/styles.css`
- **THEN** its SHA-256 equals the one recorded in `docs/CODEBASE_MAP.md` (`8cf53aec…6d7a`, the `6ae98cd` file)

### Requirement: Error summary with links, the form's single alert
After a failed submit the form SHALL show, directly above its submit row, one `<div role="alert" data-form-errors>` that is the form's ONLY `role="alert"`. It SHALL contain, when there are field errors, a line `[data-resumen]` with the count — "Falta 1 dato:" / "Faltan {n} datos:" when every error is a missing value, otherwise "Revisa 1 dato:" / "Revisa {n} datos:" (public text from `form.resumen.*` in the page language; panel from `comun.resumen.*`) — followed by one link per invalid field, in document order, whose text is the field's label and whose `href` is `#<field id>`; activating a link SHALL scroll to and focus that field (same motion rule). Field messages SHALL NOT carry `role="alert"`. The summary SHALL disappear after a successful submit and be recomputed on each failed one.

#### Scenario: "Faltan 2 datos" with links
- **WHEN** the proposal flow of "Proposal missing two dates" fails
- **THEN** `[data-form-errors]` has `role="alert"` and is the only `[role="alert"]` in the form; `[data-resumen]` reads "Faltan 2 datos:"; it holds exactly two `a[data-error-link]` with texts "salida" and "válida hasta" in that order and `href` `#p-salida` and `#p-vigente_hasta`
- **WHEN** the user clicks the "válida hasta" link
- **THEN** `#p-vigente_hasta` is focused and in the viewport, and no navigation happened (the link click is handled in place)

#### Scenario: Mixed codes use "Revisa"
- **WHEN** on `/es/reservar` the user fills `nombre` "Ana", `correo` "no-es-correo", leaves the dates empty and submits
- **THEN** `[data-resumen]` reads "Revisa 3 datos:" with links "correo", "llegada", "salida"

#### Scenario: Summary in English
- **WHEN** on `/en/reservar` the user leaves only `name` empty, picks the dates 2032-04-03..2032-04-06 and fills a valid email, and submits
- **THEN** `[data-resumen]` reads the en `form.resumen.faltanUno` text and its single link text is the en `form.nombre` label

#### Scenario: Summary cleared on success
- **WHEN** after the failed attempt above the user fills the missing name and submits again
- **THEN** `[data-form-errors]` is gone and the page navigates to `/en/gracias?id=…`

### Requirement: ARIA wiring of invalid fields
Every invalid control SHALL have `aria-invalid="true"` and an `aria-describedby` that includes `<id>-error`, the id of its visible message (keeping any other description such as the date format hint); valid controls SHALL have neither `aria-invalid` nor the error id in `aria-describedby`.

#### Scenario: Wiring on the public and panel forms
- **WHEN** form R is submitted empty on `/es/reservar`
- **THEN** `#r-lle` has `aria-invalid="true"` and its `aria-describedby` contains `r-lle-error`, the element `#r-lle-error` exists with the es `form.errors.required` text, and `#r-tel` (optional, empty) has no `aria-invalid`
- **WHEN** on `/panel/airbnb` the user saves rating "5,3"
- **THEN** the rating input has `aria-invalid="true"`, `aria-describedby` containing its `-error` id, the message shows the panel `out_of_range` text in `rgb(154, 59, 38)`, and the summary reads "Revisa 1 dato:" with one link to the rating field

### Requirement: Non-field warnings use the same treatment
Warnings that belong to no field — session expired (`comun.sesionCaducada`), network failure (`comun.errorRed`), refusal / save error (`comun.rechazo`, `form.errors.generic`, `propuestas.form.errors.generic`, `no_disponible` stays a field error on `llegada`), and row-action alerts (proposal duplicate / activate / confirm, review show / hide / order / delete, block delete, Airbnb sync and import) — SHALL render through the shared `AvisoFormulario`: inside the form's `[data-form-errors]` (or, for a row action, beside the row) as `<p data-form-error>` with `role="alert"` on its container, the error colour, and no icon. Existing texts SHALL not change.

#### Scenario: Expired session on a panel save
- **WHEN** `panel-formularios.spec.ts` opens `/panel/airbnb` on :8787 (dev bypass) and re-routes only the save `POST /panel/airbnb/guardar` unchanged to the :8788 production simulation (`route.continue({ url: PROD + "/panel/airbnb/guardar" })`, the pattern of `panel-calendario.spec.ts`), whose real Access guard answers 401, then clicks "Guardar"
- **THEN** the response status is 401, `[data-form-error]` shows exactly the `comun.sesionCaducada` text in computed colour `rgb(154, 59, 38)` inside the form's only `role="alert"` element, the typed values stay in the inputs, and the :8787 `ajustes` row is unchanged (`queryLocal`)

#### Scenario: Network failure on a proposal save
- **WHEN** on `/panel/propuestas/nueva` the spec aborts `POST /panel/propuestas/crear` with `page.route(…, r => r.abort())` and clicks "Guardar" with a complete form
- **THEN** `[data-form-errors] [data-form-error]` shows the `propuestas.form.errors.generic` text in the error colour and no field is marked invalid

#### Scenario: Public generic failure keeps its selector and text
- **WHEN** the existing `form-states.spec.ts` failure cases run (forced 429 / 500 / 503 on `/api/solicitud`)
- **THEN** `form [data-form-error]` has the es `form.errors.generic` text, now in `rgb(154, 59, 38)`, and every typed value is kept

### Requirement: Request-status form reports failures in place
`EstadoForm` on `/panel/solicitudes/<id>` SHALL, with JavaScript, send the same form-urlencoded `estado` through `enviarPanel` with `Accept: application/json`, and `POST /panel/solicitudes/<id>/estado` SHALL then answer `200 {"id","estado"}` instead of the 303; without that `Accept` value (no-JS form post) it SHALL keep answering 303 exactly as today. Success SHALL show the `detail.estadoGuardado` status text and the refreshed value; any failure SHALL show the matching `AvisoFormulario` warning without leaving the page.

#### Scenario: Save the status with JavaScript
- **WHEN** `panel-flow.spec.ts` (dev bypass) opens a seeded request's `/panel/solicitudes/<id>`, chooses `respondida` in "Cambiar estado" and clicks "Guardar"
- **THEN** the URL stays `/panel/solicitudes/<id>`, `role="status"` shows the `detail.estadoGuardado` text, `[data-estado-actual]` shows `respondida`, and `queryLocal` reads `estado = 'respondida'`

#### Scenario: JSON answer only when asked
- **WHEN** `tests/unit/panel-data.test.ts` posts `estado=respondida` to `handleEstadoPost` with and without `Accept: application/json`
- **THEN** it answers `200` with body `{"id":"<id>","estado":"respondida"}` in the first case and `303` with the same `Location` as today in the second; a bad `estado` answers 400 in both

#### Scenario: Status refused in place
- **WHEN** the spec aborts the status POST with `page.route(…, r => r.abort())` and clicks "Guardar"
- **THEN** `[data-form-error]` inside the status form shows the `comun.errorRed` text in the error colour, the page did not navigate, and the stored `estado` is unchanged
