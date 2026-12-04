## ADDED Requirements

### Requirement: Proposal writes are refused on occupied nights
The server SHALL refuse, with `409`, creating a proposal (`POST /panel/propuestas/crear`), saving it (`POST /panel/propuestas/<id>`), confirming it (`POST /panel/propuestas/<id>/confirmada` with `confirmada: true`) and reactivating it (`POST /panel/propuestas/<id>/activa` with `activa: true`) when any night of its range `[llegada, salida)` is occupied by a manual block, an Airbnb event (`reserva` or `no_disponible`) or another confirmed proposal, using the occupancy model of `src/lib/server/disponibilidad.ts` (`bloqueosEntre` + the `nochesOcupadas` rule). Nothing SHALL be written on a refusal. For save, confirm and reactivate the proposal's own confirmed block and Airbnb's echo of it SHALL NOT count. Unconfirming, deactivating and duplicating SHALL never be refused for occupancy. An invalid body SHALL still answer its 400 validation errors before any occupancy check.

#### Scenario: Create on a manual block is refused
- **WHEN** a manual block 2032-06-10..2032-06-14 exists and the panel creates a valid proposal 2032-06-08..2032-06-12
- **THEN** the answer is 409, no `propuestas` row with that grupo exists, and the block is unchanged

#### Scenario: Saving a confirmed proposal over its own block is allowed
- **WHEN** a proposal confirmed for 2032-06-20..2032-06-23 (its `propuesta` block plus an Airbnb `no_disponible` echo 2032-06-20..2032-06-23) is saved with the same dates and a new grupo
- **THEN** the answer is 200 and the grupo is stored

#### Scenario: Confirm is refused when another confirmed proposal holds the nights
- **WHEN** proposal A is confirmed for 2032-06-24..2032-06-27 and proposal B (unconfirmed, 2032-06-26..2032-06-28) is confirmed
- **THEN** B's confirm answers 409, B stays `confirmada = 0` and has no block

#### Scenario: Reactivate is refused; deactivate, unconfirm and duplicate are not
- **WHEN** an inactive proposal 2032-06-08..2032-06-12 is reactivated while the manual block 2032-06-10..2032-06-14 exists
- **THEN** the answer is 409 and `activa` stays 0
- **WHEN** the same proposal is duplicated
- **THEN** the answer is 200 and the copy exists

#### Scenario: Validation errors come first
- **WHEN** the create body overlaps the block but has no `grupo`
- **THEN** the answer is 400 `{error:"validation"}` with `fields.grupo = "required"`

### Requirement: The refusal names the nights, the source and how to free them
A 409 refusal SHALL answer `{error: "ocupada", fields: {<campo>: "ocupada"}, choques: [...]}` where `<campo>` is `llegada` for create / save and `fechas` for confirm / reactivate, and each choque is `{origen, tipoAirbnb, primera, ultima, noches, propuesta}`: one per occupying row and run of consecutive nights, `primera` / `ultima` the first and last occupied night (inclusive), `propuesta` = `{id, grupo}` only for `origen = "propuesta"`, else `null`. No note, uid or guest data SHALL appear. The panel text SHALL state, per choque, the night or nights, the source (bloqueo manual, Airbnb, propuesta confirmada #<id> with its grupo) and how to free them (quitar o acortar el bloqueo en Calendario; liberarlas en el calendario de Airbnb y sincronizar; quitar la confirmación de esa propuesta), from `panel.json` `propuestas.choques`.

#### Scenario: Payload of a two-source clash
- **WHEN** a manual block 2032-06-10..2032-06-14 and an Airbnb `reserva` 2032-06-15..2032-06-17 exist and a proposal 2032-06-12..2032-06-16 is created
- **THEN** the 409 body has `choques` = `[{origen:"manual",tipoAirbnb:null,primera:"2032-06-12",ultima:"2032-06-13",noches:2,propuesta:null},{origen:"airbnb",tipoAirbnb:"reserva",primera:"2032-06-15",ultima:"2032-06-15",noches:1,propuesta:null}]`

#### Scenario: Text of a confirmed-proposal clash
- **WHEN** `textoChoques` receives one choque `{origen:"propuesta", primera:"2032-06-24", ultima:"2032-06-26", noches:3, propuesta:{id:41, grupo:"Familia Norte"}}`
- **THEN** the text names the nights from 24 to 26 June 2032, "#41", "Familia Norte" and the instruction to remove that proposal's confirmation

### Requirement: The panel shows the refusal through the shared error mechanism
In `PropuestaForm` a 409 SHALL mark `#p-llegada` invalid (`aria-invalid="true"`, error colour), show the composed text as its field message, show the summary "Revisa 1 dato:" with the link "llegada", and focus `#p-llegada` (run-1 mechanism). No public URL SHALL be shown. `ConfirmarReserva` and the list's "Reactivar" SHALL show the composed text as their `AvisoFormulario` warning.

#### Scenario: Typed dates over a block in the form
- **WHEN** on `/panel/propuestas/nueva` with the manual block 2032-06-10..2032-06-14 seeded, the user fills a complete proposal, types llegada "2032-06-08" and salida "2032-06-12" and clicks "Guardar"
- **THEN** the response is 409, `#p-llegada` is focused and has `aria-invalid="true"`, `#p-llegada-error` contains "bloqueo manual" and "Calendario", `[data-form-errors] a[data-error-link]` has text "llegada", `[data-propuesta-url]` is absent and no row with that grupo exists

#### Scenario: Confirm refused on the edit page
- **WHEN** on the edit page of proposal B of "Confirm is refused…" the user clicks "Confirmar reserva"
- **THEN** a `[role="alert"]` in the reserva section contains "#<id of A>" and the section still reads "Sin confirmar"
