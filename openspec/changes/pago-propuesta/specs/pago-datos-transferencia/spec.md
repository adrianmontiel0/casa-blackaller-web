## ADDED Requirements

### Requirement: Payment data captured in the panel
The `ajustes` singleton SHALL hold four nullable columns `pago_banco`, `pago_beneficiario`, `pago_clabe`, `pago_whatsapp` (migration `0003`, additive). `/panel/ajustes` "Datos de pago", behind Access and linked from the panel header, SHALL save them through `POST /panel/ajustes/guardar`: bank ≤ 80 and beneficiary ≤ 120 characters, CLABE 18 digits with a valid control digit, WhatsApp 10–15 digits with country code; an empty field SHALL be stored `NULL`, never replaced by an invented value.

#### Scenario: Invalid CLABE refused
- **WHEN** the owner saves CLABE `012345678901234567` (wrong control digit)
- **THEN** the answer is 400 with `fields.clabe = "invalid"`, the form shows the control-digit message and nothing is written

#### Scenario: Valid data normalised
- **WHEN** the owner saves CLABE `012 345 67890123456 8` and WhatsApp `+52 33 1234 5678`
- **THEN** D1 stores `012345678901234568` and `523312345678`

### Requirement: Transfer and WhatsApp parts of the proposal
The proposal document SHALL show the transfer block only when bank, beneficiary and CLABE are all set, with the folio `CB-` + the id in 4 digits as reference and the anticipo as amount, and the WhatsApp button only when a number is set, with the message "Hola, envío comprobante de la propuesta <folio>" in the proposal's language. With no part to show the section SHALL not render. Buttons SHALL not print; the transfer data SHALL.

#### Scenario: Without data
- **WHEN** no payment data is stored and Stripe is not configured
- **THEN** the proposal has no `[data-doc-seccion="forma-pago"]`

#### Scenario: With data next to the card button
- **WHEN** Stripe is configured and bank, beneficiary and CLABE are stored
- **THEN** the section shows the card button and the transfer block with the folio and the anticipo
