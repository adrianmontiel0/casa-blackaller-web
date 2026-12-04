## ADDED Requirements

### Requirement: Card button only for a payable proposal
The card button SHALL render only when `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are both set, the proposal is public (`isPropuestaPublic`), not confirmada, and its anticipo is greater than zero in MXN. It SHALL be a native form POST to `/api/propuestas/<slug>/pago` carrying the route language in a hidden `lang` field.

#### Scenario: Expired or confirmed
- **WHEN** a proposal is expired or confirmada
- **THEN** no card button is rendered

### Requirement: Checkout endpoint re-checks and computes on the server
`POST /api/propuestas/[slug]/pago` SHALL answer 405 to other methods, 403 to a cross-origin or Origin-less request, 413 above 16 KiB, 404 for an unknown or malformed slug, and SHALL re-check the button's predicate; a proposal that fails it, a missing DB binding, or a Stripe failure SHALL answer `303` to `<origin>/<lang>/p/<slug>?pago=error` without creating a session. The anticipo SHALL be computed from the stored total and `anticipo_pct` with `montosAnticipo`; no amount SHALL be read from the request. On success it SHALL answer `303` to the session's `url`.

#### Scenario: Payable proposal
- **WHEN** the button of a vigente proposal with total 1 000 000 centavos MXN at 30 % is pressed in English
- **THEN** exactly one `POST /v1/checkout/sessions` is sent with `Authorization: Bearer <key>`, an `Idempotency-Key`, and the body `mode=payment`, `payment_method_types[0]=card`, `line_items[0][price_data][currency]=mxn`, `unit_amount=300000`, product name `Anticipo propuesta CB-####`, `metadata[propuesta_id]`, `metadata[folio]`, `client_reference_id`, `locale=en`, `success_url=<origin>/en/p/<slug>?pago=ok`, `cancel_url=…?pago=cancelado`, and the browser lands on Checkout

#### Scenario: Not payable
- **WHEN** the endpoint is called for an expired, inactive, confirmada, USD or total-less proposal, or with a Stripe key missing
- **THEN** the answer is 303 to `?pago=error` and no Stripe request is made

#### Scenario: Forged amount ignored
- **WHEN** the form body adds `amount=1&unit_amount=1`
- **THEN** the Stripe request still carries the server-computed anticipo

### Requirement: Return notices never confirm
The proposal page SHALL read `?pago=ok|cancelado|error` and show a `role="status"` notice in the proposal's language (es / en / fr / de). `ok` SHALL say the payment is being processed and the booking will be confirmed once Stripe notifies the site, and SHALL replace the card button; `cancelado` and `error` SHALL show above the card button. A confirmada proposal SHALL show "Reserva confirmada." and no notice. Visiting a return URL SHALL write nothing.

#### Scenario: Return from Checkout
- **WHEN** the guest returns to `/en/p/<slug>?pago=ok` before the webhook
- **THEN** the notice "Your card payment is being processed. …" is shown, there is no card button and the proposal is still not confirmada

### Requirement: Checkout redirect allowed by the CSP
The `Content-Security-Policy` `form-action` directive SHALL be `'self' https://checkout.stripe.com`.

#### Scenario: Redirect reaches Checkout
- **WHEN** the card form is submitted in Chromium
- **THEN** the browser navigates to `https://checkout.stripe.com/c/pay/<session>`

### Requirement: Stripe API base override only in development
`STRIPE_API_BASE` SHALL be honoured only when `SITE_ENV` is `development`; every other environment SHALL call `https://api.stripe.com`.

#### Scenario: Preview ignores the override
- **WHEN** `STRIPE_API_BASE` is set with `SITE_ENV=preview`
- **THEN** the session request goes to `https://api.stripe.com/v1/checkout/sessions`
