## ADDED Requirements

### Requirement: The inquiry endpoint rejects stays that overlap occupied nights
`POST /api/solicitud` SHALL reject an inquiry whose nights `[llegada, salida)` overlap any occupied night (a block of any origin: `manual`, `airbnb`, `propuesta`). The rejection SHALL be 400 `{error:"validation", fields:{llegada:"no_disponible"}}`, nothing SHALL be stored and no email SHALL be sent. The check SHALL run after the Turnstile and honeypot steps and the proposal-slug step, and before the insert. When the inquiry carries `propuesta_slug`, the block of that same proposal SHALL not count against it, and neither SHALL Airbnb's echo of that block (the imported not-available nights that Airbnb repeats from this site's export and that lie within that proposal's dates), so the guest of an already-confirmed proposal is accepted before and after Airbnb echoes it. That exclusion SHALL never exclude any other block: manual blocks, Airbnb reservations and Airbnb not-available nights outside that proposal's dates always count. Nights that Airbnb exports as not available because of the host's Airbnb availability settings (preparation time, advance notice, availability window, minimum-stay gaps) cannot be told apart from other not-available nights and SHALL count as occupied.

#### Scenario: Overlapping arrival rejected
- **WHEN** a manual block 2031-03-10..2031-03-14 exists and a valid inquiry with llegada 2031-03-12 and salida 2031-03-16 is posted
- **THEN** the response is 400 `{error:"validation", fields:{llegada:"no_disponible"}}` and `solicitudes` has no new row

#### Scenario: Arrival on the departure day accepted
- **WHEN** the same block exists and a valid inquiry with llegada 2031-03-14 and salida 2031-03-16 is posted
- **THEN** the response is 200 `{id}` and the row is stored

#### Scenario: A proposal slug never hides other blocks
- **WHEN** a manual block 2031-03-10..2031-03-14 exists and a valid inquiry carrying the slug of an existing confirmed proposal (whose own dates are elsewhere) posts llegada 2031-03-12 and salida 2031-03-16, and `GET /api/disponibilidad?llegada=2031-03-12&salida=2031-03-16&propuesta=<that slug>` is requested
- **THEN** the inquiry answers 400 `{error:"validation", fields:{llegada:"no_disponible"}}` with no new row and the endpoint answers `{"disponible":false}`; the same holds when the block over those nights is an Airbnb block

#### Scenario: Airbnb availability-settings nights count as occupied
- **WHEN** D1 holds only an imported Airbnb not-available block 2031-03-20..2031-03-24 (for example a night closed by Airbnb's advance notice or availability window) and `GET /api/disponibilidad?llegada=2031-03-21&salida=2031-03-23` is requested, and a valid inquiry with those dates is posted
- **THEN** the endpoint answers `{"disponible":false}` and the inquiry answers 400 `{error:"validation", fields:{llegada:"no_disponible"}}` with no new row

#### Scenario: Turnstile still comes before any D1 read
- **WHEN** the handler runs against an unmigrated D1 with the always-fail Turnstile secret
- **THEN** it answers 403 `turnstile` without reading D1

### Requirement: The form shows a clear translated message
The public form SHALL show, next to the arrival field, the message of the dictionary key `form.errors.no_disponible` in the page language (es: "Esas fechas no están disponibles. Prueba con otras o escríbenos."), present in all four dictionaries, and SHALL keep what the guest typed.

#### Scenario: Translated rejection in the form
- **WHEN** a guest on `/es/reservar` submits llegada 2031-03-12 against the block 2031-03-10..2031-03-14
- **THEN** the text "Esas fechas no están disponibles. Prueba con otras o escríbenos." is visible, the URL stays on `/es/reservar`, the typed values remain, and D1 stores nothing

#### Scenario: Other languages
- **WHEN** the same happens on `/en/reservar`
- **THEN** the English value of `form.errors.no_disponible` is shown

### Requirement: The client checks availability before sending
Before posting, `InquiryForm` SHALL ask the same-origin endpoint `GET /api/disponibilidad?llegada=YYYY-MM-DD&salida=YYYY-MM-DD[&propuesta=<slug>]`, which answers `{disponible: boolean}` (no ranges, notes or names; `Cache-Control: no-store`; 400 on invalid dates, and on a `propuesta` that is not 1–64 URL-safe characters `A-Z a-z 0-9 _ -`, an empty `?propuesta=` included). When the form was opened with a proposal (`?propuesta=<slug>`) it SHALL send that slug as `propuesta`, and the endpoint SHALL exclude that proposal's own block and Airbnb's echo of it exactly as the inquiry endpoint does. When it answers `disponible: false` the form SHALL show the same message without posting the inquiry. When the endpoint is unreachable the form SHALL post anyway (the server stays authoritative). The form SHALL take its double-submit guard (and disable the submit button) before waiting for the availability answer, so a repeated submit during that wait starts neither a second check nor a second inquiry; on `disponible: false` it SHALL release the guard and keep the typed values. The existing date fields SHALL be kept; no visual date picker SHALL be added.

#### Scenario: Client blocks before the POST
- **WHEN** a guest enters llegada 2031-03-12 against an occupied night and submits
- **THEN** no request to `/api/solicitud` is made and the message is shown

#### Scenario: A double submit during the availability check sends one inquiry
- **WHEN** a guest enters free dates and clicks submit twice while the availability answer is still pending
- **THEN** the submit button is disabled during the wait, at most one `/api/solicitud` request is made, and the guest reaches `/es/gracias?id=<id>` once

#### Scenario: Availability endpoint contract
- **WHEN** `GET /api/disponibilidad?llegada=2031-03-12&salida=2031-03-16` is requested with the block 2031-03-10..2031-03-14 present
- **THEN** the response is 200 `{"disponible":false}` with `cache-control: no-store`; with llegada 2031-03-14 it is `{"disponible":true}`

#### Scenario: Own confirmed proposal does not block its guest
- **WHEN** a confirmed proposal with slug `<slug>` occupies 2031-03-10..2031-03-14 and a guest opens `/es/reservar?propuesta=<slug>` and submits those dates
- **THEN** the form's pre-check request carries `propuesta=<slug>`, `GET /api/disponibilidad?llegada=2031-03-10&salida=2031-03-14&propuesta=<slug>` answers `{"disponible":true}`, the inquiry is posted and accepted; without `propuesta` the same query answers `{"disponible":false}`

#### Scenario: Airbnb's echo of a confirmed proposal does not block its guest
- **WHEN** a confirmed proposal with slug `<slug>` occupies 2031-03-10..2031-03-14, a later sync has stored Airbnb's echo of it as an Airbnb not-available block 2031-03-10..2031-03-14, and a guest opens `/es/reservar?propuesta=<slug>` and submits those dates
- **THEN** `GET /api/disponibilidad?llegada=2031-03-10&salida=2031-03-14&propuesta=<slug>` answers `{"disponible":true}` and the inquiry is posted and answers 200 `{id}`; an Airbnb reservation over those nights would still answer `{"disponible":false}`

### Requirement: A rejected guest can retry with other dates
After any non-200 answer from `/api/solicitud`, the form SHALL reset the Turnstile widget so a resubmission gets a fresh token.

#### Scenario: Retry after rejection
- **WHEN** a guest is rejected for llegada 2031-03-12 and then changes llegada to 2031-03-14 and submits again
- **THEN** the second submission is accepted and navigates to `/es/gracias?id=<id>`
