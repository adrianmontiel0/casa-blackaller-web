## ADDED Requirements

### Requirement: New panel sections are protected by Cloudflare Access
Every page and every route handler under `/panel/calendario`, `/panel/resenas`, `/panel/airbnb` and `/panel/propuestas/<id>/confirmada` SHALL require a valid Cloudflare Access JWT: pages call `requirePanelAccess()` (401/403 panel screens), handlers call `guardPanelRequest()` first (JSON 401/403). Route files SHALL export every method they serve explicitly. The development bypass SHALL keep working only with `ACCESS_DEV_BYPASS=1` and `SITE_ENV=development`.

#### Scenario: Production simulation denies without a JWT
- **WHEN** the production simulation (:8788) receives requests without `Cf-Access-Jwt-Assertion` to `/panel/calendario`, `/panel/resenas`, `/panel/airbnb` and to every new handler path
- **THEN** each answers 401 (or 403 with an invalid token), pages render the Spanish panel denied screen, handlers answer JSON, and no D1 row changes

#### Scenario: Development bypass
- **WHEN** the same pages are opened on the :8787 preview with `ACCESS_DEV_BYPASS=1` and `SITE_ENV=development`
- **THEN** they render with status 200

### Requirement: Panel actions report a failed or refused save without pretending success
Every client action of the new panel sections (block create, edit and delete; import URL save and clear; "Sincronizar ahora"; "Regenerar enlace"; review save, order, visibility and translation actions; the Airbnb form; "Confirmar reserva" and "Quitar confirmación") SHALL change what it displays only after a successful response. When the request is redirected away (as Cloudflare Access does at the edge for an expired session) or answered 401 or 403, the panel SHALL show the `panel.json` message saying that the session expired, the change was not saved, and the owner must reload and sign in again. When the request fails at the network level, the panel SHALL show the `panel.json` message saying that the save could not be confirmed and the page should be reloaded. In both cases the typed values SHALL stay in the form.

#### Scenario: Network failure on a save
- **WHEN** the owner saves a manual block 2031-03-05..2031-03-07 on `/panel/calendario` and the request fails at the network level
- **THEN** the `comun.errorRed` text is shown in an alert, the dates stay in the form, no overlap warning or success state is shown, and D1 has no new block

#### Scenario: Expired session is recognised
- **WHEN** a panel request ends as a redirect response (`opaqueredirect`) or with status 401 or 403
- **THEN** the panel's response classifier reports `sesion` and the component shows `comun.sesionCaducada`, never the generic error or a success state

### Requirement: Panel navigation lists the five sections
The panel header SHALL show, in this order, Solicitudes, Propuestas, Calendario, Reseñas and Airbnb, with the current section marked `aria-current="page"`; all labels SHALL come from `src/i18n/panel.json`. The header SHALL wrap rather than overflow, and `/panel/calendario`, `/panel/resenas` and `/panel/airbnb` SHALL have no horizontal overflow at the project's tablet (834×1194) and phone (390×844) reference viewports.

#### Scenario: Navigate between sections
- **WHEN** the owner clicks "Calendario", then "Reseñas", then "Airbnb" in the header
- **THEN** each click lands on `/panel/calendario`, `/panel/resenas`, `/panel/airbnb` respectively with that link marked current

#### Scenario: No horizontal overflow on tablet and phone
- **WHEN** `/panel/calendario`, `/panel/resenas` and `/panel/airbnb` are opened at 834×1194 and at 390×844
- **THEN** on each page `document.documentElement.scrollWidth` is at most `window.innerWidth` and the five navigation links are visible

### Requirement: Drizzle migrations for the new data
A new Drizzle migration SHALL create `bloqueos` (including the column `tipo_airbnb`, restricted to `reserva`/`no_disponible` and set exactly when `origen='airbnb'`), `liberaciones` (freed-night ranges, with the index `liberaciones_salida_idx`), `ajustes` (one row, id 1, with a random export token), `resenas` and `resena_traducciones`, and add `propuestas.confirmada`. It SHALL contain no table rebuild and SHALL leave every existing `solicitudes` and `propuestas` row unchanged. It SHALL apply with `npm run db:migrate:local` and `wrangler d1 migrations apply DB --remote` (per environment), and it SHALL reach the three local D1 states used by tests.

#### Scenario: Local migration and preview
- **WHEN** `npm run db:migrate:local` and then `npm run preview` run on a clean checkout
- **THEN** both succeed, `/es/` answers 200 and `/panel/calendario` (bypass) answers 200 reading the new tables

### Requirement: Wrangler configuration for cron and translation
`wrangler.jsonc` SHALL declare the hourly cron for every environment and the var `ANTHROPIC_MODEL` (value `claude-sonnet-5-5`) in the top level, `env.preview` and `env.production`. `ANTHROPIC_API_KEY` SHALL be set only with `wrangler secret put ANTHROPIC_API_KEY` (or the git-ignored `.dev.vars` locally) and SHALL never appear in a tracked file with a value.

#### Scenario: Config pins
- **WHEN** `tests/unit/config.test.ts` reads the normalised config of the three blocks
- **THEN** each has `ANTHROPIC_MODEL` non-empty, `triggers.crons` `["0 * * * *"]`, and no `ANTHROPIC_API_KEY`

### Requirement: Outbound calls are server-side and the browser CSP is unchanged
The Airbnb iCal fetch and the Anthropic call SHALL run only in the Worker, with a timeout, and the browser SHALL need no new origin: the Content-Security-Policy SHALL stay byte-identical.

#### Scenario: CSP unchanged
- **WHEN** `/panel/calendario`, `/panel/resenas`, `/panel/airbnb` and `/es/` load with all new features used
- **THEN** the `content-security-policy` header equals the existing pinned string and the browser reports no CSP violation

### Requirement: Spanish README for the extended panel
`README.md` SHALL extend "Puesta en marcha en Cloudflare" with the Anthropic key (where to get it and `wrangler secret put ANTHROPIC_API_KEY`), the Cron Trigger, and the Access email-code login with the note that the free plan covers up to 50 users, and SHALL state the Workers plan rule: start on Cloudflare Workers Free (10 ms CPU per Cron Trigger or HTTP request, which a single listing's feed of about 10–60 events is expected to fit, while the 2000-event worst case and the server-rendered home may not), monitor CPU time and error 1102 in Cloudflare and the panel's "última sincronización" timestamp, and upgrade to Workers Paid (USD 5/month) if the limits are hit; and SHALL add a step-by-step section "Conectar el calendario con Airbnb" (export from Airbnb → paste in the panel; copy the panel URL → import in Airbnb), including the warning that Airbnb refreshes imported calendars every few hours and that last-minute rentals must also be blocked in Airbnb, and the Airbnb availability settings: nights Airbnb closes through its availability window, advance notice or preparation time also close the site's form, so the section SHALL tell the owner to set the availability window to "Todas las fechas futuras" and to review advance notice and preparation time.

#### Scenario: README check passes
- **WHEN** `npm test` runs (vitest plus `scripts/check-readme-env.ts`)
- **THEN** it passes with the new sections present, every backticked environment name declared, and the "Puesta en marcha" steps 1–6 intact

### Requirement: Repository hygiene and documentation currency
`.gitignore` SHALL contain `.superpowers/`. `CHANGELOG.md` SHALL describe this change, and the affected `docs/` maps (CODEBASE_MAP, ROUTE_MAP, INTEGRATION_MAP, DESIGN_MAP) SHALL reflect the new routes, tables, entry point and badges.

#### Scenario: Hygiene
- **WHEN** the change is complete
- **THEN** `.gitignore` lists `.superpowers/`, CHANGELOG has an entry for R09–R12, and every map's freshness frontmatter is at or after the last commit of the change

### Requirement: The full suite is green and no secret is in the repository
Playwright (e2e, visual parity and the new public-state project), vitest, `npm run lint` and `npx tsc --noEmit` SHALL pass, including the existing visual parity. No secret value SHALL be tracked, and `ACCESS_DEV_BYPASS` SHALL remain effective only with `SITE_ENV=development`.

#### Scenario: Suite green
- **WHEN** `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run test:e2e` run on the final tree
- **THEN** all pass, including the 18 visual parity shots

#### Scenario: No secrets tracked
- **WHEN** the tracked files are scanned for `ANTHROPIC_API_KEY=`, `RESEND_API_KEY=` and `TURNSTILE_SECRET=` followed by a non-empty value other than the official Turnstile test secrets
- **THEN** no match is found; the only tracked assignments of `ACCESS_DEV_BYPASS` are in `.dev.vars.example` and in the production-simulation server command of `playwright.config.ts` (where `SITE_ENV=production` makes it inert), and the unit test of `src/lib/server/access.ts` shows the bypass ignored for `preview`, `production` and an unset `SITE_ENV`
