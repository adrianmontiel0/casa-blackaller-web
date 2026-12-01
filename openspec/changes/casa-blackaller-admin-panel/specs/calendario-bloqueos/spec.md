## ADDED Requirements

### Requirement: Calendar section shows occupied nights by origin
The panel SHALL provide the page `/panel/calendario` (Access-protected, `noindex`, same sober panel visual system) with a month view of occupied nights. Each occupied night SHALL show its origin as one of `manual`, `airbnb` or `propuesta` (confirmed proposal), distinguished by a text legend and a per-origin cell treatment, with no icons, gradients or emoji. The view SHALL be navigable month by month through the query key `mes=YYYY-MM` and SHALL default to the current month in America/Mazatlan. A missing, malformed, out-of-range or repeated `mes` value SHALL show the current America/Mazatlan month with a successful response, never an error page or an invalid grid.

#### Scenario: Blocks of every origin appear in the month view
- **WHEN** D1 holds a manual block 2031-03-10..2031-03-14, an Airbnb block 2031-03-20..2031-03-22 and a confirmed proposal 2031-03-25..2031-03-27, and the owner opens `/panel/calendario?mes=2031-03`
- **THEN** the nights 10, 11, 12 and 13 are marked `manual`, the nights 20 and 21 are marked `airbnb`, the nights 25 and 26 are marked `propuesta`, and the days 14, 22 and 27 are not marked

#### Scenario: Month navigation
- **WHEN** the owner activates "Mes siguiente" on `/panel/calendario?mes=2031-03`
- **THEN** the URL becomes `/panel/calendario?mes=2031-04` and the April 2031 grid with its blocks is shown

#### Scenario: Invalid month falls back to the current month
- **WHEN** the owner opens `/panel/calendario?mes=abc`, `/panel/calendario?mes=2031-13` or `/panel/calendario?mes=2031-03&mes=2031-04`
- **THEN** each answers 200 and shows the grid of the current America/Mazatlan month

### Requirement: Night semantics with local calendar dates
Every block SHALL cover the nights of the half-open range `[llegada, salida)`: the departure day stays free for a new arrival. A range with `salida <= llegada` SHALL be rejected. Dates SHALL be handled as plain Baja California Sur calendar dates (`YYYY-MM-DD` text, compared as dates), never converted through a time zone once stored, so no date shifts by a day between the panel, D1, the public form and the `.ics`. An imported iCal value that is a date-time in UTC (`…Z`) or with a `TZID` SHALL be converted exactly once, at import, to its America/Mazatlan calendar date; `VALUE=DATE` and floating date-time values SHALL keep the date as written; a `DURATION` without `DTEND` SHALL give the end as start plus duration, and an unparsable or negative duration SHALL make the calendar invalid rather than shorten the stay.

#### Scenario: Departure day stays free
- **WHEN** a manual block 2031-03-10..2031-03-14 exists
- **THEN** the night of 2031-03-13 is occupied and the night of 2031-03-14 is free

#### Scenario: Invalid range rejected
- **WHEN** the owner submits a manual block with llegada 2031-03-14 and salida 2031-03-14 (or earlier)
- **THEN** the handler answers 400 `{error:"validation", fields:{salida:"after_llegada"}}`, the panel shows the error next to the departure field, and D1 is unchanged

#### Scenario: No time-zone shift
- **WHEN** a block 2031-03-10..2031-03-14 is created from a browser whose time zone is UTC+14 or UTC-12
- **THEN** D1 stores exactly `2031-03-10` and `2031-03-14` and the month view marks the same nights

#### Scenario: Imported UTC date-time lands on the local date
- **WHEN** an imported VEVENT has `DTSTART:20310310T030000Z` and `DTEND:20310314T030000Z`
- **THEN** the Airbnb block is 2031-03-09..2031-03-13 (the America/Mazatlan dates of those instants); a `VALUE=DATE` event `20310310`..`20310314` stays 2031-03-10..2031-03-14

### Requirement: Manual blocks can be created, edited and deleted
The owner SHALL be able to create a manual block with a range and an optional internal note (at most 500 characters, for example "Renta WhatsApp – familia López"), edit its range and note, and delete it. Blocks of origin `airbnb` and `propuesta` SHALL be read-only in the panel: they offer no edit or delete control, and the handlers refuse to change them.

#### Scenario: Create a manual block
- **WHEN** the owner enters llegada 2031-03-10, salida 2031-03-14 and the note "Renta WhatsApp – familia López" and saves
- **THEN** a `bloqueos` row with `origen='manual'` and that note exists in D1, and the block appears in `/panel/calendario?mes=2031-03` and in the list of manual blocks with its note

#### Scenario: Edit and delete a manual block
- **WHEN** the owner changes that block's salida to 2031-03-15 and saves, then deletes it
- **THEN** after the edit the night of 2031-03-14 is occupied; after the delete no row with that id exists and the nights are free again

#### Scenario: Airbnb blocks are read-only
- **WHEN** a request tries to update or delete a block whose `origen` is `airbnb` or `propuesta`
- **THEN** the handler answers 409 `{error:"read_only"}` and the row is unchanged; the panel renders no edit or delete control for that block

### Requirement: Overlapping manual blocks are accepted with a visible warning
A manual block whose nights overlap any other block (any origin) SHALL be saved, and the panel SHALL show a visible warning naming the overlap. The overlap check SHALL consider only other blocks: editing a block SHALL never report an overlap with itself or with Airbnb's echo of that same block, whether the edit keeps or changes the range and whether Airbnb echoed the block alone or merged with an adjacent not-available range. A not-available Airbnb night outside the block's previous range, and any Airbnb reservation, SHALL still be reported.

#### Scenario: Overlap warning
- **WHEN** a manual block 2031-03-10..2031-03-14 exists and the owner saves a second manual block 2031-03-12..2031-03-16
- **THEN** both rows exist in D1, the handler answers 200 with `empalme: true`, and the panel shows the warning text from `panel.json` (`calendario.avisoEmpalme`)

#### Scenario: Editing a lone block shows no warning
- **WHEN** a manual block 2031-03-01..2031-03-03 overlaps no other block and the owner changes its salida to 2031-03-04 and saves
- **THEN** the handler answers 200 with `empalme: false` and the panel shows no overlap warning

#### Scenario: Note-only edit of an echoed block shows no warning
- **WHEN** a manual block 2031-03-01..2031-03-03 has its echo as an Airbnb not-available block 2031-03-01..2031-03-03, no other block overlaps, and the owner changes only its note and saves
- **THEN** the handler answers 200 with `empalme: false`, the panel shows no overlap warning, and the echo row is still stored (no nights were freed)

#### Scenario: Moving a block onto a genuine Airbnb not-available night warns
- **WHEN** a manual block 2031-03-01..2031-03-03 exists, an Airbnb not-available block 2031-03-05..2031-03-07 exists, and the owner changes the manual block's salida to 2031-03-06 and saves
- **THEN** the handler answers 200 with `empalme: true` and the panel shows the overlap warning

### Requirement: Confirmed proposals occupy their dates
The proposal detail surface (the edit page `/panel/propuestas/<id>/editar`, the only per-proposal page) SHALL offer "Confirmar reserva" and, once confirmed, "Quitar confirmación". Confirming SHALL mark the proposal confirmed and make its `[llegada, salida)` nights occupied (in the calendar, in the `.ics` export and for the public form); removing the confirmation SHALL free them. A proposal without dates SHALL NOT be confirmable. Duplicating a confirmed proposal SHALL produce an unconfirmed copy. Confirming an already-confirmed proposal, or unconfirming an unconfirmed one, SHALL succeed with no further change. Saving new dates on a confirmed proposal SHALL move its occupied nights to the new dates, and saving a confirmed proposal without dates SHALL be rejected by the same date validation that applies to every proposal.

#### Scenario: Confirm and unconfirm
- **WHEN** the owner activates "Confirmar reserva" on a proposal with fechas 2031-05-01..2031-05-04
- **THEN** `propuestas.confirmada` is 1, a `bloqueos` row with `origen='propuesta'` covers those nights, `/panel/calendario?mes=2031-05` marks the nights 1–3 as `propuesta`, and the button reads "Quitar confirmación"; **WHEN** the owner then activates "Quitar confirmación" **THEN** `confirmada` is 0, the row is gone and the nights are free

#### Scenario: Dateless proposal cannot be confirmed
- **WHEN** a confirmation request targets a proposal whose `fechas` is NULL
- **THEN** the handler answers 400 `{error:"validation", fields:{fechas:"required"}}` and nothing changes

#### Scenario: Duplicate is unconfirmed
- **WHEN** the owner duplicates a confirmed proposal
- **THEN** the copy has `confirmada = 0` and no `bloqueos` row

#### Scenario: Editing dates of a confirmed proposal
- **WHEN** a confirmed proposal 2031-05-01..2031-05-04 is saved with fechas 2031-05-02..2031-05-06
- **THEN** its `bloqueos` row covers 2031-05-02..2031-05-06 in the same write

#### Scenario: Repeated confirmation is idempotent
- **WHEN** "Confirmar reserva" is requested twice for the same proposal with fechas 2031-05-01..2031-05-04 (a double click, a second tab or a retried request)
- **THEN** both requests answer 200 `{id, confirmada:true}`, exactly one `bloqueos` row with `origen='propuesta'` exists for it, and repeating `{confirmada:false}` also answers 200 each time

#### Scenario: Saving a confirmed proposal without dates is rejected
- **WHEN** a confirmed proposal is saved from its edit form with empty llegada and salida
- **THEN** the update handler answers the existing 400 `{error:"validation", fields:{…, llegada:"required", salida:"required"}}` that applies to every proposal, the form shows the "required" error under llegada and salida, and the proposal (still `confirmada = 1`) and its `bloqueos` row are unchanged

### Requirement: Freed nights are not held by Airbnb's echo of the export
Airbnb's own iCal export repeats, as not-available nights, the nights it imported from this site's `.ics`, so they return to the site as `origen='airbnb'` blocks. Deleting a manual block, changing its range, removing a proposal's confirmation or changing a confirmed proposal's dates SHALL, in the same write, record as freed only the nights that stop being occupied — the whole range on a delete or an unconfirmation, and on a range change only the nights of the previous range outside the new one (an extension or a note-only edit frees nothing) — and remove the freed nights from every imported Airbnb not-available block that overlaps them — deleting a block that lies inside the range and keeping, as stored blocks, the parts of a longer one that fall outside it (Airbnb merges the echoes of adjacent exported ranges into one event) — so the freed nights are free for public guests and on the panel grid at once. Later syncs SHALL NOT re-import not-available nights inside a freed range while it is in force, and a freed range SHALL end at the first successful sync whose calendar has no not-available night over it, 48 hours after it was recorded, or once it is in the past, whichever comes first; after that, not-available nights over those dates are imported as usual. The owner documentation SHALL state that, while a freed range is in force, a not-available night added in Airbnb over it does not reach the site's form. Imported Airbnb reservations, and imported events whose kind cannot be recognised, SHALL never be removed or suppressed this way. The panel SHALL state that Airbnb itself may keep freed nights blocked until it re-reads the calendar.

#### Scenario: Deleting a block removes its echo
- **WHEN** a manual block 2031-03-20..2031-03-24 exists together with its echo (an `origen='airbnb'` not-available block 2031-03-20..2031-03-24) and the owner deletes the manual block
- **THEN** after that one request neither row exists, `GET /api/disponibilidad?llegada=2031-03-20&salida=2031-03-24` answers `{"disponible":true}`, and a later sync within 48 hours of a calendar that still lists 2031-03-20..2031-03-24 as `Airbnb (Not available)` creates no block for those nights

#### Scenario: Unconfirming removes the echo
- **WHEN** a confirmed proposal 2031-05-01..2031-05-04 has its echo as an Airbnb not-available block and the owner activates "Quitar confirmación"
- **THEN** the proposal block and the echo are both gone and the nights 2031-05-01..2031-05-03 are free

#### Scenario: Airbnb reservations are never suppressed
- **WHEN** the range 2031-03-20..2031-03-24 has been freed and a sync imports an event with `SUMMARY:Reserved` for 2031-03-21..2031-03-23
- **THEN** that Airbnb block is created and the nights of 2031-03-21 and 2031-03-22 are occupied

#### Scenario: Deleting one of two adjacent blocks frees its nights from a merged echo
- **WHEN** manual blocks 2031-03-10..2031-03-14 and 2031-03-14..2031-03-18 exist together with one Airbnb not-available block 2031-03-10..2031-03-18 (Airbnb's merged echo of both) and the owner deletes the first manual block
- **THEN** after that one request `GET /api/disponibilidad?llegada=2031-03-10&salida=2031-03-14` answers `{"disponible":true}`, the panel grid shows the nights 10–13 free, and an Airbnb not-available block 2031-03-14..2031-03-18 remains together with the second manual block

#### Scenario: Shrinking a block whose echo is merged shows no warning
- **WHEN** manual blocks 2031-03-01..2031-03-03 and 2031-03-03..2031-03-05 exist together with one Airbnb not-available block 2031-03-01..2031-03-05, and the owner changes the first block's salida to 2031-03-02 and saves
- **THEN** the handler answers 200 with `empalme: false`, the panel shows no overlap warning, and an Airbnb not-available block 2031-03-03..2031-03-05 remains

#### Scenario: Editing a block whose echo exists shows no warning
- **WHEN** a manual block 2031-03-01..2031-03-03 has its echo as an Airbnb not-available block 2031-03-01..2031-03-03, no other block overlaps, and the owner changes its salida to 2031-03-04 and saves
- **THEN** the handler answers 200 with `empalme: false`, the echo row stays stored and no freed range is recorded (extending the block frees no night), and the panel shows no overlap warning

#### Scenario: Moving a block frees only the nights it leaves
- **WHEN** a manual block 2031-03-10..2031-03-14 has its echo as an Airbnb not-available block 2031-03-10..2031-03-14 and the owner changes the block to 2031-03-12..2031-03-16
- **THEN** in the same write a freed range 2031-03-10..2031-03-12 is recorded, the echo is trimmed to 2031-03-12..2031-03-14, and `GET /api/disponibilidad?llegada=2031-03-10&salida=2031-03-12` answers `{"disponible":true}`

#### Scenario: A freed range ends when Airbnb drops the echo
- **WHEN** the range 2031-03-20..2031-03-24 has been freed, a sync then fetches a calendar with no not-available night over it, and a later sync fetches a calendar listing 2031-03-21..2031-03-23 as `Airbnb (Not available)`
- **THEN** the first sync deletes the freed range, and the later sync creates an Airbnb not-available block 2031-03-21..2031-03-23, so those nights are occupied

#### Scenario: A freed range expires after 48 hours
- **WHEN** a freed range 2031-03-20..2031-03-24 was recorded more than 48 hours ago and a sync fetches a calendar that still lists 2031-03-20..2031-03-24 as `Airbnb (Not available)`
- **THEN** the sync deletes the freed range and creates the Airbnb not-available block 2031-03-20..2031-03-24
