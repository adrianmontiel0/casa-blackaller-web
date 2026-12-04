## ADDED Requirements

### Requirement: Wrangler environments and OpenNext scripts
`wrangler.jsonc` SHALL declare:
- `main: .open-next/worker.js` and the `ASSETS` binding;
- compatibility flags `nodejs_compat` and `global_fetch_strictly_public`;
- a D1 binding `DB` with `migrations_dir: "migrations"`;
- an R2 binding `MEDIA` (prepared, unused);
- vars `SITE_ENV`, `OWNER_EMAIL`, `FROM_EMAIL`, `FROM_NAME`, `NEXT_PUBLIC_SITE_URL`, `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`.

It SHALL also declare the environments `preview` and `production`, each repeating its own D1/R2 bindings and vars. `package.json` MUST provide the scripts `preview` (`opennextjs-cloudflare build && opennextjs-cloudflare preview`) and `deploy` (`opennextjs-cloudflare build && opennextjs-cloudflare deploy`), plus `db:generate`, `db:migrate:local`, `test` and `test:e2e`. Secrets (`TURNSTILE_SECRET`, `RESEND_API_KEY`) MUST never be in `wrangler.jsonc`. `.dev.vars.example` documents the local values (Turnstile test secret, `ACCESS_DEV_BYPASS=1`, `SITE_ENV=development`).

#### Scenario: Local preview runs the full suite
- **WHEN** `npm run preview` starts the site with OpenNext and wrangler locally (local D1 migrated, Turnstile test keys), and `npm run test:e2e` runs the full Playwright suite against it
- **THEN** the preview serves `/es/` with 200 and every Playwright test passes, with no test skipped except email delivery when `RESEND_API_KEY` is absent (`mock_testing_authorized`)

### Requirement: Security and cache headers
Every HTML and API response SHALL carry these headers, set in `next.config.ts` `headers()`:
- `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com; frame-ancestors 'none'`. Fonts are self-hosted by `next/font`, OQ-19.
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Content-Type-Options: nosniff`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`

`public/_headers` MUST give `/_next/static/*` `Cache-Control: public, max-age=31536000, immutable` and give `/assets/*` and `/icons/*` a long `max-age` (604800 or more).

#### Scenario: Headers on /es/ and Turnstile still works
- **WHEN** `GET /es/` is requested on the local preview
- **THEN** the response has `Content-Security-Policy` containing `https://challenges.cloudflare.com` in `script-src` and `frame-src`, `Referrer-Policy`, `X-Content-Type-Options: nosniff` and `Permissions-Policy`
- **AND** the R05 reservar-to-gracias flow passes under these headers with zero CSP violation reports in the browser console

#### Scenario: Long cache on static assets
- **WHEN** `GET /assets/img/isotipo.png` and a `/_next/static/` chunk are requested on the preview
- **THEN** their `Cache-Control` max-age is at least 604800 and 31536000 respectively

### Requirement: README setup guide and client-pending list
`README.md` SHALL contain a section "Puesta en marcha en Cloudflare" with numbered steps that a person without context can follow:
1. Create D1 and run the migrations (`wrangler d1 create`, `wrangler d1 migrations apply DB --remote --env <env>`).
2. Create the Turnstile widget in Invisible mode and copy its keys.
3. Configure Cloudflare Access for `/panel` with the authorized emails, and copy the team domain and AUD.
4. Register the domain in Resend and add its SPF, DKIM and DMARC records in Cloudflare DNS.
5. Load secrets and vars (`wrangler secret put TURNSTILE_SECRET`, `RESEND_API_KEY`, per environment).
6. Connect the domain.

It MUST also list the client-pending items: video, 10 real reviews and the Airbnb rating, the floor plan CAD, room photos (originals > 10 MB on their Drive), contact data, transfer times, final package content, legal review of the privacy notice, and native review of the EN/FR/DE translations. Sending domain and `FROM_EMAIL` stay `[placeholder]` (OQ-28).

#### Scenario: README is followable
- **WHEN** a reviewer without project context follows only "Puesta en marcha en Cloudflare" in a fresh Cloudflare account (dry run, checklist)
- **THEN** every step names the exact command or dashboard path and the exact variable or secret name used by the code (`DB`, `MEDIA`, `TURNSTILE_SECRET`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `RESEND_API_KEY`, `OWNER_EMAIL`, `FROM_EMAIL`, `FROM_NAME`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `SITE_ENV`, `NEXT_PUBLIC_SITE_URL`), and a script check confirms each name in the README exists in `wrangler.jsonc`, `cloudflare-env.d.ts` or `.dev.vars.example`
