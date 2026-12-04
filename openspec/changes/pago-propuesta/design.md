## Context

Run `cb7pago-20261204170000`, stage 2 (backend) on top of the approved stage 1 (payment data, "forma de pago" section). Binding decisions D-2..D-10 in `.architect-team/refined-prompts/cb7pago-20261204170000-pago.md`, D-11..D-24 (and this stage's D-25 onward) in `.architect-team/decisions-log/cb7pago-20261204170000.md`.

Existing pieces reused: `handlePropuestaConfirmada` + `setConfirmada` (one D1 batch: `confirmada = 1` and the `bloqueos` row origen `propuesta`), `choquesDePropuesta` (occupied-night refusal), `ejecutarLote` (the project's D1 batch helper), `isPropuestaPublic`, `montosAnticipo`, `puedePagarConTarjeta` / `stripeConfigurado` (stage 1), the `json` / `readBody` / `sameOrigin` helpers, `safeErrorSummary`, and the thin route-wrapper pattern of `/api/solicitud`. External APIs are called with `fetch` and injected `deps.fetch` (pattern of `turnstile.ts`, `anthropic.ts`).

## Goals / Non-Goals

**Goals:** a card payment that can never confirm without Stripe's signed notice; one confirmation rule for the panel and the webhook; idempotency under repeated and concurrent deliveries; nothing invented when data or keys are missing.

**Non-Goals:** OXXO / SPEI through Stripe (D-11, card only); refunds; a panel view of `pagos_stripe` (the table and the Stripe dashboard are the record for now); exchange rates for USD proposals (D-5).

## Decisions

- **D-9 Webhook verification with Web Crypto.** `crypto.subtle` HMAC-SHA256 over `"<t>.<raw body>"` keyed with the `whsec_…` string; every `v1` compared in constant time; `|now − t| ≤ 300 s`. No Node SDK (Workers runtime, no dependency). Alternative: the `stripe` npm package's `constructEventAsync` — rejected: a large dependency for ~30 lines.
- **D-9 Idempotency in D1.** `pagos_stripe(event_id PK, session_id UNIQUE, propuesta_id, monto, moneda, resultado, creado_en)`. A read first answers a repeat with 200; the insert runs in the same `ejecutarLote` batch as the confirmation (`setConfirmada(..., extra)`), so two concurrent deliveries cannot both confirm: the second batch fails on the UNIQUE index, rolls back, and is answered 200. `resultado` (added to the briefed columns) keeps a refusal visible: `confirmada`, `ya_confirmada`, `monto_distinto`, `moneda_distinta`, `ocupada`, `sin_fechas`, `sin_propuesta`.
- **D-9 Shared confirmation.** `confirmarPropuesta(db, id, now, extra)` in `src/lib/server/confirmacion.ts` = existence → dates → `choquesDePropuesta` (own block excluded) → `setConfirmada` batch. The panel maps its results to the same 404 / 400 / 409 / 200 as before; the webhook records the refusal and answers 200 (Stripe stops retrying; the owner resolves by hand).
- **D-9 Amount check against the CURRENT anticipo.** `amount_total` must equal `montosAnticipo(total, anticipo_pct).anticipo.monto` and both the session currency and the proposal total must be MXN; otherwise `monto_distinto` / `moneda_distinta`, not confirmed.
- **D-9 Paid after expiry.** The webhook does not re-check vigencia or activa: the guest paid while the button was offered; the payment is authoritative and the panel can still unconfirm.
- **D-10 Checkout Session.** Form body: `mode=payment`, `payment_method_types[0]=card`, one line `Anticipo propuesta CB-####` in `mxn` for the anticipo, `metadata[propuesta_id]`, `metadata[folio]`, `client_reference_id`, `locale` = route language, `success_url` / `cancel_url` = `<request origin>/<lang>/p/<slug>?pago=ok|cancelado`. The origin comes from the request (correct on preview, production and local). `Idempotency-Key = cb-pago-<id>-<centavos>-<lang>-<actualizado_en ms>-<hour>`: a double submit within the hour reuses one session; any edit or the next hour gets a new one (Stripe compares parameters per key, so nothing time-varying is sent).
- **D-10 Notices.** `?pago=ok` replaces the card button with "being processed … confirmed once Stripe notifies us" (prevents a second charge while the webhook travels); `cancelado` / `error` show above the button. A confirmada proposal shows only its note. Notices are `role="status"`, ruled like the transfer rows, hidden in print.
- **CSP form-action.** `'self' https://checkout.stripe.com` — the repo already documents (INTEGRATION_MAP 0.6, round 10) that Chromium enforces `form-action` on the redirect after a form POST; the Playwright spec proves the redirect now reaches Checkout.
- **Test harness.** Stripe is switched on only in a dedicated Worker on :8790 (same build, own D1 `.wrangler/state-pago`, `--var` values generated per checkout into a git-ignored file); `STRIPE_API_BASE` points it at a node stand-in of api.stripe.com on :8791; Chromium's Fetch domain answers checkout.stripe.com (Playwright's `page.route` does not see redirect targets). Switching Stripe on in :8787 would add the card button to every proposal document of the other projects and their approved baselines.

## Risks / Trade-offs

- [Stripe cannot reach the webhook behind Cloudflare Access] → README step: an Access Bypass application for `/api/stripe/webhook`; the HMAC signature is the endpoint's authentication.
- [Owner edits the amount after a guest opened Checkout] → payment kept as `monto_distinto`, not confirmed; the owner sees it in Stripe and confirms or refunds by hand.
- [Dates taken between payment and webhook] → `ocupada`, not confirmed, same rule as the panel; logged with event and proposal id.
- [Real Stripe round trip not run] → `pago-real.spec.ts` runs when `.dev.vars` holds `sk_test_…`; until then the request shape is pinned by unit tests and the stand-in.

## Migration Plan

Apply `0003` and `0004` with `wrangler d1 migrations apply DB --remote --env <env>` before deploying (both additive). Then load the two secrets. Rollback: remove the secrets (the button disappears; the webhook answers 503); the tables can stay.
