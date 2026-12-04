## Why

Run 4, item 8 of the owner's list (`.architect-team/refined-prompts/cb7pago-20261204170000-pago.md`): the proposal document needs a way to pay the anticipo of item 9. The owner asked, verbatim: Stripe Checkout (test mode, MXN, card only, the fee absorbed by the house) for the anticipo; the booking confirmed ONLY by a signed, idempotent webhook that reuses the existing confirmation flow; the card button hidden when the proposal is expired or confirmed. Bank transfer with bank, beneficiary, CLABE and the folio as reference, and a WhatsApp button "Hola, envío comprobante de la propuesta [folio]". Julián captures the bank data and the WhatsApp number in the panel; when they are missing the section is not shown. es / en / fr / de. Unit tests of the webhook (invalid signature, repeated event, unpaid session) and Playwright for Stripe test mode and the transfer with and without data. The owner approved the stage-1 captures before the payment backend was built (decision D-23).

## What Changes

- **Payment data in the panel (stage 1).** Migration `0003` adds four nullable columns to the `ajustes` singleton (`pago_banco`, `pago_beneficiario`, `pago_clabe`, `pago_whatsapp`); `/panel/ajustes` "Datos de pago" (sixth panel header link) validates the CLABE control digit and the WhatsApp length and saves through `POST /panel/ajustes/guardar` behind Access.
- **"Forma de pago" section of the proposal (stage 1).** After the anticipo section: the card button (only with Stripe configured, vigente, not confirmada, anticipo > 0 in MXN), the transfer block (only with bank + beneficiary + CLABE; reference = folio `CB-####`; amount = the anticipo), the WhatsApp receipt button (only with a number). A confirmada proposal shows "Reserva confirmada." in place of the card button. Buttons never print.
- **Card payment (stage 2).** `POST /api/propuestas/[slug]/pago` re-checks the button's predicate on the server, computes the anticipo in centavos from the stored total and percentage, creates a Stripe Checkout Session over `fetch` (form-encoded, Bearer key, Idempotency-Key, no Node SDK) and answers 303 to Checkout; any refusal or Stripe failure answers 303 back to the proposal with `?pago=error`. The return URLs `?pago=ok` / `?pago=cancelado` only show a notice in the proposal's language; `ok` says the payment is being processed and never confirms.
- **Webhook (stage 2).** `POST /api/stripe/webhook` verifies `Stripe-Signature` (HMAC-SHA256 through Web Crypto, constant-time, 300 s tolerance, several `v1` accepted) and confirms the proposal only for a paid `checkout.session.completed` whose amount and currency equal the current anticipo in MXN. Migration `0004` creates `pagos_stripe` (event id primary key, unique session id); the payment row is written in the same D1 batch as the confirmation, so a repeated or concurrent delivery is a no-op. The confirmation write is extracted from the panel's `handlePropuestaConfirmada` into `confirmarPropuesta` and shared, so a card payment blocks the dates exactly like "Confirmar reserva" (and refuses the same occupied nights).
- **CSP.** `form-action` also allows `https://checkout.stripe.com`, because CSP3 applies it to the redirect that follows the card form's POST.
- **Environment.** Secrets `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (no publishable key); `STRIPE_API_BASE` exists only for the Playwright stand-in of api.stripe.com and is honoured only with `SITE_ENV=development`.

## Capabilities

### New Capabilities
- `pago-datos-transferencia`: payment data captured in /panel/ajustes and the proposal's transfer and WhatsApp parts.
- `pago-tarjeta-stripe`: the card button, the checkout endpoint, the Stripe request and the return notices.
- `pago-webhook-stripe`: signature verification, idempotency, amount checks and the shared confirmation.

### Modified Capabilities
- None in `openspec/specs/` (empty). The CSP line of the in-flight change `casa-blackaller-v2-nextjs` (`deploy-security-docs`) is updated in place.

## Impact

- Code: `src/lib/server/stripe.ts`, `src/lib/server/pago-stripe.ts`, `src/lib/server/confirmacion.ts` (new); `src/app/api/propuestas/[slug]/pago/route.ts`, `src/app/api/stripe/webhook/route.ts` (new); `src/db/schema.ts`, `src/db/propuestas.ts`, `src/lib/server/panel-propuestas.ts`, `src/lib/server/http.ts`, `src/lib/server/security-headers.ts`, `src/lib/pago.ts`, `src/components/site/PropuestaFormaPago.tsx`, `src/app/[lang]/p/[slug]/page.tsx`, `src/styles/propuesta-documento.css`, the four public dictionaries, `cloudflare-env.d.ts`.
- Data: migrations `0003_ajustes_pago.sql`, `0004_pagos_stripe.sql` (additive; apply remotely before deploying).
- Tests: unit `stripe`, `pago-stripe`, `migracion-0004`, notices in `propuesta-forma-pago`; Playwright project `pago-stripe` (its own Worker on :8790 with a local api.stripe.com stand-in on :8791) and the skipped-until-keys real Stripe spec.
- Owner actions: Stripe test keys and webhook, the two `wrangler secret put`, an Access Bypass for `/api/stripe/webhook` on the preview.
- `public/assets/css/styles.css` unchanged. No new dependency.
