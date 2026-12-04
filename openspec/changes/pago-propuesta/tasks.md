Stage 1 (frontend) built the payment data and the "forma de pago" section; the owner approved its captures (D-23). Stage 2 (backend) built the card payment and the webhook. Every Playwright run used the real Worker (:8787, and the Stripe-enabled :8790 for `pago-stripe`).

## 1. Stage 1 — payment data and the proposal section

- [x] 1.1 Migration `0003_ajustes_pago.sql` (four nullable `ajustes` columns) and `migracion-0003.test.ts`.
- [x] 1.2 `parseDatosPago` (CLABE control digit, WhatsApp 10–15 digits), `setDatosPago`, `/panel/ajustes` + `POST /panel/ajustes/guardar`, "Ajustes" header link.
- [x] 1.3 `PropuestaFormaPago`: card button predicate, transfer block, folio, WhatsApp link, print rules; dictionaries es / en / fr / de.
- [x] 1.4 `datos-pago.spec.ts` (with and without data) and the owner's approval of the captures.

## 2. Stage 2 — card payment

- [x] 2.1 `src/lib/server/stripe.ts`: `parametrosCheckout`, `crearSesionCheckout` (fetch, Bearer, Idempotency-Key), `stripeApiBase` (override only in development), `verificarFirmaStripe` (Web Crypto, constant time, 300 s, several v1).
- [x] 2.2 `POST /api/propuestas/[slug]/pago` (`handlePagoCheckout`): server-side predicate and anticipo, 303 to Checkout or `?pago=error`.
- [x] 2.3 Notices `?pago=ok|cancelado|error` in the proposal section and the four dictionaries; print hidden.
- [x] 2.4 CSP `form-action 'self' https://checkout.stripe.com` (+ `headers.spec.ts`).

## 3. Stage 2 — webhook

- [x] 3.1 Migration `0004_pagos_stripe.sql` and `migracion-0004.test.ts` (fresh and populated database).
- [x] 3.2 `confirmarPropuesta` extracted from `handlePropuestaConfirmada`; `setConfirmada` takes extra batch statements; panel behaviour unchanged (`panel-confirmada.test.ts`).
- [x] 3.3 `POST /api/stripe/webhook` (`handleStripeWebhook`): signature, paid-only, amount / currency, idempotency, shared confirmation, safe logs.

## 4. Tests, docs, environment

- [x] 4.1 Unit: `stripe.test.ts`, `pago-stripe.test.ts`, `migracion-0004.test.ts`, notices in `propuesta-forma-pago.test.ts`, `avisoPago` in `pago.test.ts`.
- [x] 4.2 Playwright project `pago-stripe` (Worker :8790, api.stripe.com stand-in :8791, generated test secrets) with `pago-tarjeta.spec.ts`; `pago-real.spec.ts` skipped until `.dev.vars` holds `sk_test_…`.
- [x] 4.3 `cloudflare-env.d.ts`, `.dev.vars.example`, README "Pago con tarjeta (Stripe)" (test keys, `wrangler secret put`, webhook URL and event, Access bypass) and migrations note.
- [x] 4.4 docs/ROUTE_MAP.md, CODEBASE_MAP.md, INTEGRATION_MAP.md, DESIGN_MAP.md (approval recorded), CHANGELOG.md.
- [x] 4.5 Gates: lint, tsc, full vitest, Playwright `e2e`, `visual-propuesta`, `estado-publico`, `pago-stripe`; `openspec validate pago-propuesta --strict`.
