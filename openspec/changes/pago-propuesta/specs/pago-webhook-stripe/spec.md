## ADDED Requirements

### Requirement: Signed webhook only
`POST /api/stripe/webhook` SHALL verify the raw body against `Stripe-Signature` (`t=…,v1=…`): HMAC-SHA256 of `"<t>.<body>"` with `STRIPE_WEBHOOK_SECRET`, constant-time comparison, any of several `v1` accepted, `|now − t| ≤ 300 s`. A missing, malformed, stale or wrong signature SHALL answer `400 {error:"signature"}` and write nothing. Without the secret or the DB binding it SHALL answer 503; other methods 405; bodies above 256 KiB 413; a signed non-JSON body 400. Logs SHALL never contain the secret, a signature, the key, an email or the payload.

#### Scenario: Invalid signature
- **WHEN** a body is posted with a signature made with another secret, or 301 s old, or without the header
- **THEN** the answer is 400 and `propuestas`, `bloqueos` and `pagos_stripe` are unchanged

### Requirement: Confirmation only for a paid session of the current anticipo
Only `checkout.session.completed` with `payment_status = "paid"` SHALL be processed; any other event or an unpaid session SHALL answer 200 and write nothing. The session's `amount_total` SHALL equal the current anticipo (`montosAnticipo`) and both the session currency and the proposal total SHALL be MXN; otherwise the payment SHALL be recorded in `pagos_stripe` with `monto_distinto` / `moneda_distinta`, the proposal SHALL not be confirmed, and the answer SHALL be 200.

#### Scenario: Paid and matching
- **WHEN** a correctly signed paid session of 300 000 centavos MXN arrives for a proposal whose anticipo is 300 000 MXN
- **THEN** the answer is `200 {recibido:true}`, `propuestas.confirmada = 1`, exactly one `bloqueos` row origen `propuesta` covers its dates, and `pagos_stripe` holds one row `resultado = 'confirmada'`

#### Scenario: Unpaid
- **WHEN** the session's `payment_status` is `unpaid`
- **THEN** the answer is 200 and nothing is written

#### Scenario: Amount mismatch
- **WHEN** `amount_total` is one centavo off, or the owner changed the percentage after the session was created
- **THEN** the proposal stays unconfirmed with no `bloqueos` row and `pagos_stripe.resultado = 'monto_distinto'`

#### Scenario: Not MXN
- **WHEN** the session currency is `usd`, or the proposal total is in USD
- **THEN** the proposal stays unconfirmed and `pagos_stripe.resultado = 'moneda_distinta'`

### Requirement: Idempotent and atomic
The `pagos_stripe` row (event id primary key, session id unique) SHALL be inserted in the same D1 batch as the confirmation. A repeated event or a new event for the same session SHALL answer 200 and change nothing; concurrent deliveries SHALL confirm once.

#### Scenario: Repeated event
- **WHEN** the same signed event is delivered again, and then with a new event id for the same session
- **THEN** each answer is 200, there is still one `bloqueos` row and one `pagos_stripe` row, and `actualizado_en` is unchanged

#### Scenario: Concurrent deliveries
- **WHEN** three deliveries of one event run at once
- **THEN** all answer 200 and there is one confirmation, one `bloqueos` row and one `pagos_stripe` row

### Requirement: Shared confirmation with the panel
The confirmation SHALL go through `confirmarPropuesta`, the same function the panel's "Confirmar reserva" uses: proposal exists, has dates, and no night is taken by a manual block, an Airbnb event or another confirmed proposal (own block and Airbnb echo excluded). The panel's answers SHALL stay 404 / 400 / 409 / 200. For the webhook an already confirmada proposal SHALL be recorded `ya_confirmada`, occupied nights `ocupada`, a dateless proposal `sin_fechas` and an unknown id `sin_propuesta`, all answered 200 without confirming. A session without proposal metadata SHALL be ignored. Vigencia SHALL not be re-checked (a payment made while the button was offered confirms).

#### Scenario: Dates taken before the webhook
- **WHEN** a manual block covers a night of the proposal when the paid event arrives
- **THEN** the proposal is not confirmed and `pagos_stripe.resultado = 'ocupada'`

#### Scenario: Panel unchanged
- **WHEN** the panel confirms over an occupied night
- **THEN** it still answers 409 `ocupada` with the clashes and writes nothing
