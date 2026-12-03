## ADDED Requirements

### Requirement: Every date field uses the site's own picker
Every date field SHALL be the shared picker of design D-1/D-2 and no `input[type="date"]` SHALL remain in the app: public `InquiryForm` forms H (`#h-lle`, `#h-sal`), R (`#r-lle`, `#r-sal`) and X (`#x-lle`, `#x-sal`); panel `BloqueosManager` create (`#nb-llegada`, `#nb-salida`) and inline edit (`#b<id>-llegada`, `#b<id>-salida`); panel `PropuestaForm` (`#p-llegada`, `#p-salida` as one range, `#p-vigente_hasta` single). Each field SHALL keep its current `id`, `name` (public) and label text, SHALL be `input[type="text"]` with `role="combobox"`, `aria-haspopup="dialog"`, `aria-expanded`, `inputmode="none"` and `data-campo-fecha`, and its value SHALL be exactly `YYYY-MM-DD` or empty, so the bodies posted to `/api/solicitud`, `/panel/calendario/bloqueos[/<id>]` and `/panel/propuestas/crear|<id>` are the same as today for the same dates.

#### Scenario: No native date input anywhere
- **WHEN** Playwright (Chromium, 1440×900) loads `/es/`, `/es/reservar`, `/es/experiencias/agua`, `/es/experiencias/tierra`, and, through the local dev Access bypass (`ACCESS_DEV_BYPASS=1`, `SITE_ENV=development` on :8787, no login step), `/panel/calendario?mes=2032-05` and `/panel/propuestas/nueva`
- **THEN** `page.locator('input[type="date"]')` has count 0 on every page, and every field listed above has `type="text"`, `role="combobox"`, `inputmode="none"` and its original `id`

#### Scenario: Same submit payload as the native control
- **WHEN** on `/es/reservar` (no login) the user fills `nombre` "Ana Prueba" and `correo` a unique test address, opens `#r-lle`, picks 2032-04-03 then 2032-04-06 in the calendar and clicks "Enviar solicitud"
- **THEN** the observed (not modified) `POST /api/solicitud` request (`page.waitForRequest`) carries `"llegada":"2032-04-03"` and `"salida":"2032-04-06"`, the page navigates to `/es/gracias?id=…`, and `queryLocal` finds that `solicitudes` row with those two values

#### Scenario: Typed ISO dates still work
- **WHEN** a spec runs `getByLabel("llegada", { exact: true }).fill("2032-04-10")` on `/es/reservar`
- **THEN** `#r-lle` has value `2032-04-10` and the form submits it unchanged; the existing fill steps of `form-states.spec.ts`, `email-language.spec.ts`, `panel-calendario.spec.ts` and `propuesta-create.spec.ts` keep passing unedited

### Requirement: Range calendar layout and look
The range picker SHALL show one inline calendar region (`[data-calendario]`, `role="dialog"`, `aria-modal="false"`, `aria-label` from the dictionary) as the grid row directly below the two fields, with two months side by side only when the region's own content box is wide enough for every day button to be at least 40 px wide (2 × 7 × 40 px plus the 36 px gap between the months, 596 px) and the `.cb` container is wider than 760 px, and one month otherwise (so the narrow form column of the experience pages and the home form show one month at desktop widths). It SHALL use Josefin Sans 300 for month titles, Courier Prime for weekdays and day numbers, charcoal `#2A2829` / ivory `#F6F1EB`, 1 px lines, and SHALL have no `box-shadow`, gradient, `backdrop-filter`, emoji or icon image. Previous / next month, "Borrar fechas" and "Listo" SHALL be text buttons from the dictionaries.

#### Scenario: Two months on desktop, one on mobile
- **WHEN** on `/es/reservar` at 1440×900 the user clicks `#r-lle`
- **THEN** `[data-calendario]` is visible below `#r-sal`, contains exactly 2 visible `[role="grid"]`, and `#r-lle` has `aria-expanded="true"`
- **WHEN** the same at 390×844
- **THEN** exactly 1 `[role="grid"]` is visible, and clicking "mes siguiente" shows the following single month
- **WHEN** on `/es/experiencias/agua` at 1024×768 or 1440×900 the user clicks `#x-lle`
- **THEN** exactly 1 `[role="grid"]` is visible, every visible day button is at least 40 px wide, each weekday header's text stays inside its own column, and the keyboard focus moved with the arrow keys and Page Down always stays on a visible day

#### Scenario: Site look, no forbidden effects
- **WHEN** the calendar is open on `/es/reservar` at 1440×900
- **THEN** the region's computed `box-shadow` is `none`, `background-image` is `none`, `backdrop-filter` is `none`, `border-top-width` is `1px` with style `solid`; month titles' computed `font-family` starts with `"Josefin Sans"` at weight `300`; day buttons' `font-family` starts with `"Courier Prime"`; the region contains no `img` and no `svg`

#### Scenario: Dark section variant
- **WHEN** on `/es/experiencias/agua` (`#solicitar` is `.dark`) the user picks 2032-04-03..2032-04-06 and reopens the calendar from `#x-lle`
- **THEN** the day 2032-04-03 has computed `background-color` `rgb(246, 241, 235)` and `color` `rgb(42, 40, 41)`, and the region's `border-top-color` is `rgba(246, 241, 235, 0.4)`

### Requirement: Range selection semantics
Selection SHALL follow the half-open nights `[llegada, salida)`: the first pick from `llegada` sets the arrival and the second sets the departure, which SHALL be after the arrival; picking a day on or before the arrival during the departure step SHALL restart with that day as the arrival. After the departure is chosen the region SHALL close and focus SHALL move to the departure field. "Borrar fechas" SHALL empty both fields; "Listo" SHALL close the region. A `role="status"` line SHALL say which date is being chosen and, once both are set, the number of nights.

#### Scenario: Pick a range with the mouse
- **WHEN** on `/es/` (form H in `#reservar`) the user clicks `#h-lle`, clicks "mes siguiente" until the April 2032 grid shows, clicks `[data-fecha="2032-04-03"]`
- **THEN** the status line reads "Elige la fecha de salida"
- **WHEN** the user clicks `[data-fecha="2032-04-06"]`
- **THEN** `#h-lle` = `2032-04-03`, `#h-sal` = `2032-04-06`, `[data-calendario]` is hidden and `#h-sal` is focused

#### Scenario: Earlier day restarts the range
- **WHEN** with arrival 2032-04-10 chosen and the departure step active the user clicks 2032-04-08
- **THEN** `#h-lle` = `2032-04-08`, `#h-sal` is empty and the status line reads "Elige la fecha de salida"

#### Scenario: Clear
- **WHEN** both dates are set and the user opens the calendar and clicks "Borrar fechas"
- **THEN** `#h-lle` and `#h-sal` have value `""` and show their guide texts

### Requirement: Keyboard and screen-reader operation
The calendar SHALL follow the WAI-ARIA date-grid model: `ArrowDown` or `Alt+ArrowDown` on a field opens it with focus on the selected day (else today in America/Mazatlan); arrows move ±1 / ±7 days; `Home` / `End` move to the start / end of the week (Monday first); `PageUp` / `PageDown` move ±1 month and `Shift+PageUp` / `Shift+PageDown` ±1 year, clamping the day to the month length and changing the visible months as needed; `Enter` / `Space` choose; `Escape` closes and returns focus to the field that opened it; Tab inside the region visits previous month, next month, the focused day, "Borrar fechas", "Listo". Exactly one day button per region SHALL have `tabindex="0"`. Day buttons SHALL sit in `role="gridcell"` cells of a `role="grid"` labelled by its month title; each SHALL have an accessible name with the full localized date (`Intl` `dateStyle: "full"` in the page language), `aria-selected="true"` when chosen or inside the range, `aria-current="date"` for today, and `aria-disabled="true"` plus the dictionary word for "occupied" when not selectable.

#### Scenario: Keyboard-only range in English
- **WHEN** on `/en/reservar` the user Tabs to `#r-lle`, presses `ArrowDown`, then `Shift+PageDown` / `PageDown` until focus is in the grid labelled "April 2032", moves with the arrow keys to April 3, presses `Enter`, presses `ArrowRight` three times and `Enter`
- **THEN** before the first `Enter` the focused button's accessible name is "Saturday, April 3, 2032"; afterwards `#r-lle` = `2032-04-03`, `#r-sal` = `2032-04-06` and `#r-sal` is focused

#### Scenario: Escape returns focus
- **WHEN** the calendar was opened from `#r-sal` with `Alt+ArrowDown` and the user presses `Escape`
- **THEN** `[data-calendario]` is hidden, `#r-sal` has `aria-expanded="false"`, is focused, and its value is unchanged

#### Scenario: Month and year steps clamp the day
- **WHEN** `tests/unit/fechas.test.ts` calls `moverFoco` with `PageDown` from 2032-01-31 and 2031-01-31, and with `Shift+PageDown` from 2032-02-29
- **THEN** the results are 2032-02-29, 2031-02-28 and 2033-02-28; `Home` / `End` from 2032-04-07 (Wednesday) give 2032-04-05 and 2032-04-11

### Requirement: Occupied nights are struck through and not selectable
Nights occupied by any block (manual, Airbnb, confirmed proposal) SHALL render with `text-decoration-line: line-through`, reduced opacity and `aria-disabled="true"`, and choosing them SHALL do nothing, on the public site and in the panel. A range SHALL NOT span an occupied night: during the departure step every day after the first occupied night following the arrival SHALL be disabled, and that first occupied night SHALL be selectable as the departure (check-out morning) and announced with the dictionary text for "only as departure". On `/reservar?propuesta=<slug>` the proposal's own nights and Airbnb's echo of them SHALL NOT be occupied. In the panel, a manual block being edited SHALL NOT see its own nights as occupied, and an existing proposal being edited SHALL NOT see its own block's nights as occupied. A legend line SHALL explain the strike-through. If the public occupancy cannot be loaded, the calendar SHALL still work with nothing struck and show the dictionary note `fechas.sinDisponibilidad`.

#### Scenario: Public form strikes blocked nights
- **WHEN** `form-fechas-publico.spec.ts` seeds with `queryLocal` a manual block 2032-04-10..2032-04-14 and an Airbnb `no_disponible` block 2032-04-20..2032-04-22, then on `/es/reservar` opens `#r-lle` and navigates to April 2032
- **THEN** days 2032-04-10, 11, 12, 13, 20 and 21 have `aria-disabled="true"`, computed `text-decoration-line` `line-through`, and accessible names containing the es `form.fechas.ocupada` text; days 2032-04-09, 14 and 22 are enabled; clicking 2032-04-11 leaves `#r-lle` empty

#### Scenario: Departure may be the first occupied night, not beyond
- **WHEN** with the same seed the user picks arrival 2032-04-07
- **THEN** 2032-04-10 is enabled and its accessible name contains the es `form.fechas.soloSalida` text, 2032-04-11 and every later day of the month are `aria-disabled="true"`, and picking 2032-04-10 sets `#r-sal` = `2032-04-10`

#### Scenario: Own proposal's nights are free when confirming it
- **WHEN** the spec seeds a confirmed proposal (slug `e2eFechas2032abr`, fechas 2032-04-24..2032-04-27), its `propuesta` block and an Airbnb `no_disponible` echo 2032-04-24..2032-04-27, and opens `/es/reservar?propuesta=e2eFechas2032abr`
- **THEN** the fields start with `2032-04-24` / `2032-04-27`, and in the calendar nights 24, 25 and 26 are enabled; on `/es/reservar` without the parameter the same nights are struck through

#### Scenario: Availability unavailable
- **WHEN** the spec aborts `GET /api/disponibilidad?desde=*` with `page.route(…, r => r.abort())` and opens the calendar on `/es/reservar`
- **THEN** no day is struck, the es `form.fechas.sinDisponibilidad` text is visible inside `[data-calendario]`, and a range can still be chosen

#### Scenario: Panel block form excludes only the block being edited
- **WHEN** `panel-formularios.spec.ts` (dev bypass) seeds manual blocks A 2032-05-04..2032-05-07 and B 2032-05-12..2032-05-15, opens `/panel/calendario?mes=2032-05`, clicks "Editar" in `li[data-llegada="2032-05-04"]` and opens that row's llegada calendar at May 2032
- **THEN** nights 4–6 are enabled and nights 12–14 are struck through; in `form[data-nuevo-bloqueo]` the calendar strikes both 4–6 and 12–14

#### Scenario: Panel proposal edit excludes its own block
- **WHEN** the spec seeds a confirmed proposal with fechas 2032-05-20..2032-05-23 and its `propuesta` block, opens `/panel/propuestas/<id>/editar` and opens `#p-llegada`'s calendar at May 2032
- **THEN** nights 20–22 are enabled; on `/panel/propuestas/nueva` the same nights are struck through

### Requirement: Occupied-nights source shared by the public site and the panel
`GET /api/disponibilidad` SHALL additionally accept `desde=YYYY-MM-DD&hasta=YYYY-MM-DD[&propuesta=<slug>]` and answer `200 {"ocupadas":[…]}` with the sorted occupied nights of `[desde, hasta)` and nothing else (no origins, notes, names or ranges), with the same `Cache-Control: no-store` and `X-Robots-Tag: noindex` headers. Invalid or missing dates SHALL answer `400 {"error":"validation","fields":{…}}` with `required` / `invalid`; `hasta <= desde` → `fields.hasta = "after_llegada"`; a span over 400 days → `fields.hasta = "out_of_range"`; a malformed slug → `fields.propuesta = "invalid"`. Requests without `desde` SHALL behave exactly as before (`{disponible}`). The nights SHALL be computed by one pure function `nochesOcupadas(filas, desde, hasta, exclusiones)` in `src/lib/validation/bloqueo.ts`, which the panel pages also apply to the rows they read server-side, and whose answer for every night `n` SHALL equal `hayEmpalme(db, n, n + 1 day, exclusiones)`.

#### Scenario: Nights mode on the real Worker
- **WHEN** `api-disponibilidad.spec.ts` (its existing 2031-11 seed: manual 10..14, confirmed proposal `e2eDisponibilidad2031nov` + echo 20..24, Airbnb `no_disponible` 26..29) requests `GET /api/disponibilidad?desde=2031-11-01&hasta=2031-12-01`
- **THEN** the status is 200, `cache-control` contains `no-store`, and the body is exactly `{"ocupadas":["2031-11-10","2031-11-11","2031-11-12","2031-11-13","2031-11-20","2031-11-21","2031-11-22","2031-11-23","2031-11-26","2031-11-27","2031-11-28"]}`
- **WHEN** the same request adds `&propuesta=e2eDisponibilidad2031nov`
- **THEN** the list no longer contains 2031-11-20, 21, 22 or 23

#### Scenario: Validation and unchanged legacy mode
- **WHEN** it requests `?desde=2031-11-01&hasta=2033-01-01`, `?desde=2031-11-31&hasta=2031-12-01` and `?desde=2031-11-05&hasta=2031-11-05`
- **THEN** each answers 400 with `fields.hasta = "out_of_range"`, `fields.desde = "invalid"` and `fields.hasta = "after_llegada"` respectively
- **WHEN** it requests `?llegada=2031-11-11&salida=2031-11-12`
- **THEN** the body is `{"disponible":false}` exactly as before

#### Scenario: Pure expansion matches the SQL predicate
- **WHEN** `tests/unit/noches-ocupadas.test.ts` seeds the test D1 with manual, Airbnb `reserva`, Airbnb `no_disponible` (one echo inside a proposal block, one partly outside it) and proposal blocks in one month
- **THEN** for every night of that month, with no exclusion, with `excluirBloqueoId` and with `excluirPropuestaId`, `nochesOcupadas(filas, …).includes(n)` equals `await hayEmpalme(db, n, sumarDias(n, 1), exclusiones)`

### Requirement: Date fields start empty with guide text
No date field SHALL have an initial value unless it holds real data (a stored record being edited, or the proposal being confirmed). Empty fields SHALL show a guide text from the dictionaries as placeholder: arrival "Elige la fecha de llegada", departure "Elige la fecha de salida", panel `vigente_hasta` "Elige hasta qué día vale", with en/fr/de equivalents on the public site. No browser engine SHALL show a date in an empty field.

#### Scenario: Empty with guide text in Chromium
- **WHEN** `/es/reservar`, `/es/`, `/es/experiencias/tierra`, `/panel/calendario` and `/panel/propuestas/nueva` load
- **THEN** every date field has `inputValue() === ""` and the guide placeholder above; on `/en/reservar` `#r-lle` has the en `form.fechas.guiaLlegada` placeholder

#### Scenario: WebKit shows no phantom date
- **WHEN** the `webkit` Playwright project (`devices["Desktop Safari"]`, `tests/e2e/webkit/fecha-vacia.spec.ts`, read-only, dev bypass for the panel) loads `/es/reservar` and `/panel/calendario`
- **THEN** `#r-lle` and `#nb-llegada` have `type="text"`, `inputValue() === ""` and the guide placeholders; `page.locator('input[type="date"]')` has count 0; and clicking "Bloquear fechas" with both dates empty shows "Este dato es necesario." for llegada with the field focused — the honest empty state, never a painted date
- **WHEN** the WebKit browser cannot be installed in the environment
- **THEN** the run reports the WebKit check as not executed, and the Chromium scenario is the only evidence

### Requirement: Single-date picker for the proposal validity
`PropuestaForm` `vigente_hasta` SHALL use the single-date picker: the same inline region, look, month count and keyboard model as the range picker, one pick sets the value `YYYY-MM-DD`, the region closes and focus returns to `#p-vigente_hasta`; no night is struck (validity is not a stay).

#### Scenario: Choose a validity date
- **WHEN** on `/panel/propuestas/nueva` (dev bypass) the user clicks `#p-vigente_hasta`, navigates to May 2032 and clicks 2032-05-31
- **THEN** `#p-vigente_hasta` = `2032-05-31`, the region is hidden, the field is focused, and no day in the region has `aria-disabled="true"`

#### Scenario: Saved value round-trips
- **WHEN** the user then fills `grupo` "Familia Prueba fechas", picks the range 2032-05-24..2032-05-27, fills "título del día 1" and "texto del día 1", "concepto 1" "Estancia" and "monto del concepto 1" "1000", and clicks "Guardar"
- **THEN** the proposal is saved (the public URL is shown) and `queryLocal` finds `vigente_hasta = '2032-05-31'` and `fechas` `{"llegada":"2032-05-24","salida":"2032-05-27"}`; reopening `/panel/propuestas/<id>/editar` shows the same three values
