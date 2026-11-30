## Context

The approved Casa Blackaller site is static and has no build. It consists of six HTML pages, one global stylesheet (`assets/css/styles.css`, 166 lines), one script (`assets/js/main.js`, 109 lines, 11 self-guarding blocks) and 22 images (`docs/CODEBASE_MAP.md` §1, §3.1, §3.2). The forms are `method="get" action="gracias.html"` and the postcard reads the query string (`docs/ROUTE_MAP.md` §6, §8; `docs/INTEGRATION_MAP.md` §2.3). There is no server, no i18n, no persistence and no email.

This change takes R01–R08 (`requirements/`) to a Next.js 16 App Router app on Cloudflare Workers through `@opennextjs/cloudflare`. Data lives in D1 (Drizzle), anti-spam uses Turnstile, email goes through Resend over `fetch`, and the panel is behind Cloudflare Access. The approved short design is `docs/superpowers/specs/2026-11-27-casa-blackaller-v2-design.md`. The interaction contract is `docs/INTERACTION_INTUITION_MAP.md` (confirmed 2026-11-27, 215 entries, 43 corrected). The architect's binding decisions are in `.architect-team/architect/phase0-decisions.md`. The reference implementation is `/Users/adrianmontiel/codigo200ai/tribumarina` (`T/` below), which supplies the stack versions and the Resend, Turnstile and Wrangler patterns (`requirements/00-contexto.md` §Proyecto de referencia; reuse-fit table `docs/INTEGRATION_MAP.md` §7).

Constraints: `appearance_mode: strict` allows no visual change beyond what the requirements mandate, and principles P-R1..P-R4 and P-01..P-07 bind (`docs/PROJECT_PRINCIPLES.md`).

## Goals / Non-Goals

**Goals:**
- R01–R08 with all 37 acceptance scenarios, each a measurable test (see `coverage-map.json`).
- Pixel parity (≤ 2 %) on 6 pages × 3 viewports against the static site at `6ae98cd`.
- One backend pipeline (`POST /api/solicitud`) shared by every form, including the proposal confirmation.
- Tests against the real backend: local D1, Turnstile test keys, the real Worker. Only email sending may be mocked (P-07).

**Non-Goals:**
- Real client content (video, reviews, CAD, room photos, contact data, legal data). These stay `[placeholder]` (P-02).
- Deploying to the client's real Cloudflare account, and registering the Resend sending domain (OQ-28).
- Redirecting the legacy `.html` URLs (OQ-20).
- Translating path slugs (OQ-23).
- Idempotency keys (OQ-13).
- A nonce-based CSP (risk accepted below).

## Decisions

### Architecture (folders)

```
src/
  middleware.ts                      # edge; matcher ['/'] only; calls src/i18n/negotiate.ts (OQ-9, OQ-27)
  app/
    layout.tsx                       # root: metadataBase, next/font variables, <link> to /assets/css/styles.css, font-map.css
    favicon.ico  icon.png  apple-icon.png  manifest.ts  robots.ts  sitemap.ts   # OQ-21, OQ-27
    [lang]/
      layout.tsx                     # <html lang>, dictionary provider, generateStaticParams es/en/fr/de
      page.tsx                       # inicio
      experiencias/agua/page.tsx     experiencias/tierra/page.tsx
      reservar/page.tsx              # reads ?propuesta=<slug> for prefill (OQ-4)
      gracias/page.tsx               # server read by id; noindex (OQ-2, OQ-18)
      aviso-de-privacidad/page.tsx   # R03 (OQ-23)
      p/[slug]/page.tsx              # R07 public proposal; noindex
    api/solicitud/route.ts           # R05 (only public write endpoint)
    panel/
      layout.tsx                     # requirePanelAccess(); panel header nav; noindex
      page.tsx                       # list + filters + pagination
      solicitudes/[id]/page.tsx      solicitudes/[id]/estado/route.ts
      propuestas/page.tsx            propuestas/nueva/page.tsx   propuestas/[id]/editar/page.tsx
      propuestas/crear/route.ts      propuestas/[id]/route.ts    propuestas/[id]/duplicar/route.ts
      propuestas/[id]/activa/route.ts
      unauthorized.tsx  forbidden.tsx
  components/
    site/   Header MobileMenu Footer LanguageSwitcher Section ReviewsCarousel FloorPlan RoomsTabs
            TimeOfDayGallery ExperienceWorlds PackageCard Stepper InquiryForm Postcard PostcardShare
            Turnstile useReveal
    panel/  PanelHeader SolicitudesTable Filters Pagination EstadoForm PropuestaForm
  i18n/     es.json en.json fr.json de.json  config.ts  negotiate.ts  dictionary.ts
  lib/
    paquetes.ts                      # stable package keys -> dictionary label keys (OQ-10)
    validation/solicitud.ts  validation/propuesta.ts   # zod
    seo.ts                           # canonical + 5 hreflang + og builder
    server/ solicitud.ts turnstile.ts resend.ts email-templates.ts access.ts http.ts env.ts
            honeypot.ts ids.ts
  db/       schema.ts  client.ts  solicitudes.ts  propuestas.ts
migrations/                          # drizzle-kit generate output; applied by wrangler d1 migrations apply
public/
  assets/css/styles.css (byte-identical)  assets/img/* (same names)  assets/video/LEEME.txt
  icons/icon-192.png icon-512.png   _headers
tests/
  unit/        # vitest: pure modules + handler tests against real local D1 (getPlatformProxy)
  e2e/         # Playwright against opennextjs-cloudflare preview / wrangler dev
  visual/      baseline/*.png  parity.spec.ts  capture-baseline.ts
scripts/       serve-static.mjs  generate-icons.ts  check-readme-env.ts  lighthouse.ts
```

### OQ decisions (architect, binding)

| OQ | Decision | Alternatives rejected |
|---|---|---|
| OQ-1 | `solicitudes.id` is a random 21-character URL-safe string PK (nanoid). No sequential id. | Autoincrement integer (guessable, would expose gracias postcards). |
| OQ-2 | The postcard keeps the correo/teléfono line (parity). Compartir on gracias shares the home URL. | Dropping correo/teléfono (breaks parity); sharing the gracias URL (leaks PII). |
| OQ-3 | `InquiryForm` takes an `origen` prop; `idioma` comes from the route param. | Hidden inputs in each page (duplicated markup). |
| OQ-4 | Confirmar propuesta → `/[lang]/reservar?propuesta=<slug>`, with llegada/salida/huéspedes prefilled and hidden `origen=propuesta` + `propuesta_slug`. | A form on the proposal page (strict appearance: no design for it). |
| OQ-5 | Asset URLs are root-absolute (`/assets/img/...`). og:image and share URLs are absolute via `metadataBase`. | Relative paths (break under `/[lang]/...`). |
| OQ-6 | Env names: `TURNSTILE_SECRET`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `FROM_EMAIL`, `FROM_NAME`, `OWNER_EMAIL`, `RESEND_API_KEY` (R05 names); new `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ACCESS_DEV_BYPASS`, `SITE_ENV`, `NEXT_PUBLIC_SITE_URL`. | T's `TURNSTILE_SECRET_KEY` (R05 names `TURNSTILE_SECRET`). |
| OQ-7 | Every panel mutation is a route handler under `/panel/**` that calls the Access guard first. Nothing panel lives under `/api`. Route handlers are chosen over Server Actions so the R06-1 test can address them by stable URL. | Server Actions (build-generated ids are not addressable by the R06-1 test); `/api/panel/*` (outside the Access path). |
| OQ-8 | One build per environment. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is inlined at build: preview builds with the test key, deploy with the production key. | Runtime `/api/config` (T pattern, `docs/INTEGRATION_MAP.md` §7): an extra request before the widget renders. |
| OQ-9 | `src/middleware.ts` (edge) with matcher `['/']` only. Negotiation lives in a pure unit-tested module. `proxy.ts` is rejected (Node middleware is experimental on OpenNext). Evidence and fallback are below. | `proxy.ts`; T's rewrites (unprefixed Spanish, contradicts R02). |
| OQ-10 | `paquete` is stored as a stable key (`bautismo-de-buceo`, `pecios-y-arrecife`, `mar-abierto`, `sierra-de-la-laguna`, `pinturas-rupestres`, `volcan-tres-virgenes`, `aun-no-se`). The label comes from the dictionary for each language. | Storing the localized label (unstable across languages). |
| OQ-11 | The API accepts huéspedes 1–24. The home field is optional and empty → null. UI maxima (reservar 16, experiences 24) are kept for parity. | A single UI max (visual and behaviour change). |
| OQ-12 | JSON body with `turnstileToken` and honeypot `sitio_web`. A filled honeypot gets 200 `{id: random plausible}`. Gracias renders `[placeholders]` for an unknown id. | 400 on honeypot (tells bots they were caught). |
| OQ-13 | Success is 200 `{id}`. No idempotency key; the disabled submit button guards against double submit. | T's `idempotencyKey` (not required). |
| OQ-14 | Drizzle on D1 (`drizzle-orm/d1`). drizzle-kit generates SQL into `migrations/`, applied with `wrangler d1 migrations apply`. No `D1Like` seam. | T's raw-SQL `d1.ts` and `D1Like` (R05 mandates Drizzle). |
| OQ-15 | A missing binding or secret → 503 `{error:"unavailable"}`. A failed insert → 500 `{error:"storage"}`. The client shows the generic inline error. | Throwing (opaque 500). |
| OQ-16 | `sendEmail` returns `{ok, error}`. With no key outside production, both sends go to the mail recorder and `correo_error="mock_testing_authorized"` is stored. "2 llamadas registradas" is asserted in a vitest handler test with an injected fetch recorder against real local D1 (Miniflare via `wrangler getPlatformProxy`). | T's early-return dry run (records no call). |
| OQ-17 | `NEXT_PUBLIC_SITE_URL` is the single source for `metadataBase`, the owner-email panel link, the proposal public URL and the email image (`/assets/img/isotipo.png`). | Deriving it from the request host (wrong behind previews and emails). |
| OQ-18 | The postmark date comes from `creado_en`, formatted es-MX as today's date was. Stay dates are raw ISO. Parity tests pin the clock and mask `[data-today]`. | Formatting stay dates (parity risk). |
| OQ-19 | Static CSP in `next.config.ts` `headers()`. script-src/frame-src allow `https://challenges.cloudflare.com`; `style-src 'self' 'unsafe-inline'`; `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com`. `next/font` self-hosting removes the need for fonts.googleapis.com/gstatic (`font-src 'self' data:`). Turnstile is invisible. | Nonce CSP (forces dynamic rendering of every page; see Risks). |
| OQ-20 | No legacy `.html` redirects. | `_redirects` file (not requested). |
| OQ-21 | `app/robots.ts`, plus per-page noindex, plus `X-Robots-Tag: noindex` on `/api`, `/panel`, gracias and `p/*`. | Static `robots.txt` (T pattern, not applicable). |
| OQ-22 | Limits: nombre 120, correo 254, telefono 40, mensaje 2000. `propuesta_slug` is checked against `propuestas`; an unknown slug → 400 field error. | Unbounded strings. |
| OQ-23 | Privacy route is `/[lang]/aviso-de-privacidad`. Slugs are not translated (experiencias/agua etc. are the same in every language). | Translated slugs (R02-2 allows them but they add a mapping layer). |
| OQ-24 | The Access JWT is verified with WebCrypto RS256 against `https://<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs`, checking aud/iss/exp/nbf. Keys come through an injected fetch. The bypass applies only when `ACCESS_DEV_BYPASS=1` AND `SITE_ENV !== "production"`. | jose (WebCrypto suffices); trusting the edge alone (R06 requires server verification). |
| OQ-25 | Turnstile language follows the route. Verification fails closed. A siteverify outage → generic error. | Fail-open. |
| OQ-26 | `.reveal` is added by `useReveal` after hydration, never in server markup. The four home postcards lose their server-side reveal class (visible without JS). | Server-rendered `.reveal` (invisible content without JS; CLS). |
| OQ-27 | `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`, `app/manifest.ts`; 192/512 icons in `public/icons/`. Per-page theme-color is kept. The middleware matcher is only `'/'`. | Icons only in `public/` (R04 asks for Next conventions). |
| OQ-28 | The sending domain and `FROM_EMAIL` stay `[placeholder]` in the README (client-pending). Preview relies on the mock path. | Inventing a domain (P-02). |
| OQ-29 | Each page keeps exactly the language selectors it has today. On a proposal the footer selector changes chrome only. | Adding selectors where the design has none (strict appearance). |

**OQ-9 evidence (from the architect).** In Next 16.4.5, `middleware.md` says the convention is deprecated and renamed to `proxy.js`, `proxy.md:255` says Proxy runs on the Node.js runtime, and `build/analysis/get-page-static-info.js:265-323` still accepts a middleware file. In @opennextjs/cloudflare 1.20.16, `dist/cli/build/build.js:69` warns "Node.js middleware support is experimental in cloudflare", and `dist/cli/build/utils/middleware.js` treats edge middleware as the normal path. This is **not verified by a build**: task 2.1 must prove that `middleware.ts` compiles to edge with `opennextjs-cloudflare build` and passes the R02-1 redirect test. **Fallback**: a Worker-level redirect for `/` in a custom worker entry (an OpenNext `worker.ts` wrapper) running the same pure negotiation module.

**Turnstile test-key note (OQ-25 detail).** The mandated development site key `1x00000000000000000000AA` is Cloudflare's "always passes" key. To keep pixel parity, the widget is rendered with `appearance: "interaction-only"` in a zero-size container, so it never shows a box while it passes non-interactively. The production widget is created in Invisible mode (README step 2). The 403 path is tested with an empty or garbage token against the real Worker, and in the handler test with Cloudflare's official always-fail test secret `2x0000000000000000000000000000000AA`.

### Data model (Drizzle, `src/db/schema.ts`)

`solicitudes` (R05 §Backend, plus `correo_error`):

| column | type | rule |
|---|---|---|
| id | TEXT PK | nanoid(21) (OQ-1) |
| creado_en | TEXT NOT NULL | ISO-8601 UTC |
| origen | TEXT NOT NULL | CHECK in (inicio, reservar, experiencias-agua, experiencias-tierra, propuesta) |
| idioma | TEXT NOT NULL | CHECK in (es, en, fr, de) |
| nombre | TEXT NOT NULL | ≤ 120 |
| correo | TEXT NOT NULL | ≤ 254 |
| telefono | TEXT NULL | ≤ 40 |
| llegada | TEXT NOT NULL | ISO date |
| salida | TEXT NOT NULL | ISO date, > llegada |
| huespedes | INTEGER NULL | 1–24 |
| paquete | TEXT NULL | stable key (OQ-10) |
| propuesta_slug | TEXT NULL | references `propuestas.slug` (checked in the handler) |
| mensaje | TEXT NULL | ≤ 2000 |
| estado | TEXT NOT NULL DEFAULT 'nueva' | CHECK in (nueva, respondida, confirmada, descartada) |
| correo_error | TEXT NULL | `mock_testing_authorized`, or `owner:<reason>;guest:<reason>` |

Indexes: `(creado_en DESC)`, `(estado, creado_en)`, `(origen, creado_en)`.

`propuestas` (R07 §Detalle):

| column | type | rule |
|---|---|---|
| id | INTEGER PK autoincrement | panel-internal |
| slug | TEXT UNIQUE NOT NULL | nanoid(24) |
| idioma | TEXT NOT NULL | es, en, fr or de |
| grupo | TEXT NULL | |
| fechas | TEXT (JSON) NULL | `{llegada, salida}` ISO dates; rendered per idioma |
| personas | INTEGER NULL | |
| noches | INTEGER NULL | derived from fechas (read-only in form) |
| itinerario | TEXT (JSON) NULL | `[{titulo, texto}]` |
| conceptos | TEXT (JSON) NULL | `[{concepto, monto (integer centavos), moneda: MXN or USD}]` |
| total | TEXT (JSON) NULL | `{monto, moneda}`; prefilled with the sum when the monedas match |
| incluye, no_incluye | TEXT NULL | |
| vigente_hasta | TEXT NULL | ISO date; compared in America/Mazatlan |
| creado_en, actualizado_en | TEXT NOT NULL | ISO-8601 |
| activa | INTEGER NOT NULL DEFAULT 1 | boolean |

A NULL content column renders the template's `[placeholder]` on the public page (P-02). The parity fixture uses this to reproduce `propuesta-privada.html`.

### Environment variables

| name | kind | where | dev/test value |
|---|---|---|---|
| `DB` | D1 binding | wrangler.jsonc (per env) | local Miniflare D1 |
| `MEDIA` | R2 binding (prepared) | wrangler.jsonc | local R2 |
| `TURNSTILE_SECRET` | secret | `wrangler secret put` / `.dev.vars` | `1x0000000000000000000000000000000AA` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | build-time | `.env.preview` / `.env.production` | `1x00000000000000000000AA` |
| `RESEND_API_KEY` | secret | `wrangler secret put` / `.dev.vars` (optional) | unset → `mock_testing_authorized` |
| `OWNER_EMAIL`, `FROM_EMAIL`, `FROM_NAME` | var | wrangler.jsonc | `delivered@resend.dev`, `[placeholder]`, `Casa Blackaller` |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | var | wrangler.jsonc | `[placeholder]` |
| `ACCESS_DEV_BYPASS` | var | `.dev.vars` only | `1` (inert when `SITE_ENV=production`) |
| `SITE_ENV` | var | wrangler.jsonc | `development` / `preview` / `production` |
| `NEXT_PUBLIC_SITE_URL` | build-time + var | `.env.*` and wrangler.jsonc | `http://localhost:8787` |

### Test harness (P-07: real backend; only email may be mocked)

- **Unit and handler tests (vitest ^4.1.10)** live in `tests/unit`. Pure modules: negotiate, i18n keys, zod schemas, seo, paquetes, access with an injected certs fetch, and email templates. Handler tests call `handleSolicitud(request, env, deps)` with `env.DB` from `wrangler.getPlatformProxy({ persist: { path: ".wrangler/state-test" } })`, which is real local D1 (Miniflare) after `wrangler d1 migrations apply DB --local --persist-to .wrangler/state-test` in `globalSetup`. Turnstile goes to the real siteverify with the test secrets. `deps.fetch` is a recorder that passes every non-Resend URL through to the network and records Resend calls. That is the only mock, and it is used only when `RESEND_API_KEY` is absent (`mock_testing_authorized`).
- **E2E (@playwright/test ^1.65.0)** lives in `tests/e2e`, with `playwright.config.ts` extended from `T/playwright.worker.config.ts`. It uses two `webServer` entries. The first runs `npm run preview` on :8787 (`opennextjs-cloudflare preview`, `.dev.vars` with the Turnstile test secret, `ACCESS_DEV_BYPASS=1`, `SITE_ENV=development`, local D1 migrated first). The second runs `wrangler dev .open-next/worker.js --port 8788 --var SITE_ENV:production --var ACCESS_DEV_BYPASS:1` for the R06-1 production simulation. D1 assertions use `wrangler d1 execute DB --local --json --command "<sql>"` (pattern of `T/e2e-worker/submit.spec.ts`). Site key `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`.
- **Visual parity** is in `tests/visual`. `capture-baseline.ts` runs `git archive 6ae98cd` into `tests/visual/.static-6ae98cd/` (gitignored), serves it with `scripts/serve-static.mjs` (node:http), and captures inicio (`/index.html`), agua, tierra, reservar, gracias (`/gracias.html`, no query) and propuesta (`/propuesta-privada.html`) at 1440×900, 834×1194 and 390×844. It writes `tests/visual/baseline/<page>-<w>x<h>.png`. `parity.spec.ts` captures `/es/`, `/es/experiencias/agua`, `/es/experiencias/tierra`, `/es/reservar`, `/es/gracias?id=unknown-id-for-parity00` and `/es/p/<parity fixture slug>` (a proposal seeded directly in D1 with NULL content columns so the template's placeholders render). It compares with `toHaveScreenshot({ fullPage: true, maxDiffPixelRatio: 0.02, animations: "disabled", mask: [page.locator("[data-today]")] })`, after `await page.evaluate(() => document.fonts.ready)` and `page.clock.install({ time: new Date("2026-11-27T12:00:00-07:00") })`, with `snapshotPathTemplate: "tests/visual/baseline/{arg}{ext}"`. Baseline capture uses the same clock, mask and font wait.
- **Lighthouse (R01-9)**: `scripts/lighthouse.ts` launches Playwright's chromium with `--remote-debugging-port`, runs `lighthouse` 13.6.0 (mobile defaults) on `/es/`, and fails when Performance < 85, Accessibility < 95 or CLS ≥ 0.1.

### Visual-parity method details
- `styles.css` moves byte-identical to `public/assets/css/styles.css` and is linked once from the root layout (`<link rel="stylesheet" href="/assets/css/styles.css">`), so its 10 `url(../img/grano.png)` references still resolve to `/assets/img/grano.png`. Inline styles in the static markup are carried verbatim (`docs/DESIGN_MAP.md` §5).
- `next/font/google` declares the four families with `variable` names (`--font-josefin`, `--font-jost`, `--font-courier`, `--font-script`). `next/font` generates hashed family names, so `src/styles/font-map.css`, loaded after `styles.css`, re-declares only the 6 `font-family` declarations of `styles.css`, with the same selectors, the original family first and the `var(--font-*)` next. Example: `'Jost', var(--font-jost), system-ui, sans-serif`. No other value changes (`docs/DESIGN_MAP.md` §1.4).
- `images.unoptimized: true` keeps `<img>` output identical (pattern `T/next.config.ts:6`).
- Known mandated text deltas (R07 note text, R03 privacy link next to forms) are within the 2 % budget. If one exceeds it on a viewport, the delta is reported and requires an explicit user decision; it is never a silent baseline update.

## Risks / Trade-offs

- [Edge `middleware.ts` may fail to build on OpenNext 1.20.16] → Task 2.1 proves it first. Fallback: a custom worker entry wrapping `.open-next/worker.js` that redirects `/` using the same `negotiate.ts`.
- [`'unsafe-inline'` in script-src is weaker than a nonce CSP] → Accepted: the pages are statically renderable and a nonce would force dynamic rendering and hurt the R01-9 budget. `frame-ancestors 'none'`, `object-src 'none'` and `base-uri 'self'` limit the impact.
- [Per-environment builds mean preview and production artifacts differ] → Both are built by the same scripts from the same commit. The README documents `.env.preview` / `.env.production`.
- [The mandated visible test site key could show a widget] → `appearance: "interaction-only"` plus the parity suite as the gate.
- [Next `unauthorized()`/`forbidden()` need `experimental.authInterrupts`] → Enabled in `next.config.ts`. If it is unsupported on OpenNext, the panel layout returns a Response via a route-level guard, and route handlers return 401/403 directly. R06-1 tests the status codes either way.
- [Server time vs. pinned browser clock on gracias] → `[data-today]` is masked in parity captures.
- [Proposal parity depends on the fixture reproducing the template] → The fixture is seeded with NULL content so the placeholders render exactly. Real proposals are verified by R07-1 functionally, not by pixels.
- [nanoid 6 requires Node ^22 for tooling; the `.ts` scripts need native type stripping] → `engines.node >=22.18.0` in `package.json` (RD-59). The Worker runtime uses `crypto.getRandomValues`.
- [The Lighthouse score varies between runs] → Median of 5 runs on the local preview (RD-52; it was 3 until group 6).

## Migration Plan

1. Group 1 scaffolds Next alongside the static files, captures baselines from `6ae98cd`, ports the shell, and passes the parity suite. Only then are the root `*.html` and `assets/js/main.js` deleted, and `assets/` moves to `public/assets/` (same names).
2. Groups 2–4 add i18n, metadata and privacy, re-running parity after each group.
3. Groups 5–8 go backend first inside each both-layer group (5 before 6; the Access guard and data layer before the panel screens in 7 and 8).
4. Group 9 adds wrangler environments, headers and the README. Deployment to the client account is manual, following the README.
5. Rollback: the static site stays reachable at tag/commit `6ae98cd`. Any static host can serve it again.

## Open Questions

- None blocking. Client-pending content (video, reviews, CAD, photos, contact, transfer times, package content, legal review, native translation review, sending domain) stays `[placeholder]` and is listed in the README (R08).

## Reuse Decisions

Versions to pin (from `T/package.json:20-53`, read in this session): `next` 16.4.5, `@opennextjs/cloudflare` 1.20.16, `wrangler` 4.159.0, `react`/`react-dom` ^19.2.0, `zod` ^3.25.76, `vitest` ^4.1.10, `@playwright/test` ^1.65.0, `typescript` ^5.8.3, `@types/react` ^19.2.0, `@types/node` ^22.16.5, `eslint-config-next` 16.4.5. New, confirmed with `npm view` on 2026-11-27: `drizzle-orm` 0.45.4 (published 2026-10-08), `drizzle-kit` 0.31.11 (2026-09-21), `nanoid` 6.0.2 (2026-10-05, ESM, node ^22), `lighthouse` 13.6.0 (2026-10-27). All are more than two weeks old.

| # | Module / file group / dependency | Rung | Source cited | Rejected rungs (why) |
|---|---|---|---|---|
| RD-1 | Global stylesheet `assets/css/styles.css` → `public/assets/css/styles.css` linked from the root layout (byte-identical), plus `src/styles/font-map.css` for the next/font family names | reuse | `assets/css/styles.css`; `docs/CODEBASE_MAP.md` §3.1 | extend/compose: any edit breaks strict parity; build-new (CSS Modules): R01 allows it only "con valores idénticos", which is a risk without benefit |
| RD-2 | Images and video folder `public/assets/img/*`, `public/assets/video/LEEME.txt` | reuse | `assets/img/`; `docs/DESIGN_MAP.md` §9 (SHA-256 registry) | extend: renaming or re-encoding breaks R01 and email links |
| RD-3 | Shell and page components (`src/components/site/*`, `src/app/[lang]/**/page.tsx`) | extend | `index.html`, `experiencias-agua.html`, `experiencias-tierra.html`, `reservar.html`, `gracias.html`, `propuesta-privada.html`; `docs/ROUTE_MAP.md` §2–§7 | reuse as-is: static HTML cannot take dictionaries or data; build-new: would re-design what is approved |
| RD-4 | Interactive islands (carousel, floor plan, rooms, gallery, menu, stepper, package pick, share, print) | extend | `assets/js/main.js` (11 blocks); `docs/CODEBASE_MAP.md` §3.2; `docs/ROUTE_MAP.md` §9 | reuse as-is: imperative DOM script conflicts with React hydration (R01 asks to replace it) |
| RD-5 | `useReveal` hook | extend | `assets/js/main.js` reveal block; `assets/css/styles.css:165` (reduced-motion rule) | build-new: the CSS classes `.reveal`/`.in` already exist |
| RD-6 | `src/lib/server/turnstile.ts` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/server/turnstile.ts` (23 lines; `docs/INTEGRATION_MAP.md` §7 "as-is") | reuse as-is: secret renamed to `TURNSTILE_SECRET` (OQ-6); build-new: unnecessary |
| RD-7 | `src/components/site/Turnstile.tsx` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/src/components/site/reservar/Turnstile.tsx` | reuse as-is: renders a visible Tailwind box and supports 2 locales; R05 needs invisible and 4 languages |
| RD-8 | `src/lib/server/resend.ts` (`sendEmail` returns `{ok, error}`, mail recorder outside production) | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/server/resend.ts` | reuse as-is: returns boolean only and records no call in dry run (OQ-16); Resend SDK rejected: 00-contexto mandates `fetch`, no SDK |
| RD-9 | `escapeHtml` in `src/lib/server/email-templates.ts` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/server/email-templates.ts` (`escapeHtml`) | build-new: an existing self-contained helper fits |
| RD-10 | Owner and guest email templates (postcard tone, 4 languages, strings from dictionaries) | build-new | pattern only: `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/server/email-templates.ts` (`layout`, `ownerEmail`, `customerEmail`) | extend: T's templates depend on its `Order` type, brand colours, prices and 2 locales; compose/reuse: no public interface fits ivory/sand, no prices, 4 languages |
| RD-11 | Handler pipeline `src/lib/server/solicitud.ts` plus `src/lib/server/http.ts` (`sameOrigin`, `MAX_BODY_BYTES`, `json` with no-store/noindex, error vocabulary) | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/server/reservations.ts` (`sameOrigin`, `MAX_BODY_BYTES`, `json`, `IntakeDeps`, step order) | reuse as-is: T answers 201 with folio, requires an idempotency key, has no honeypot, handles es/en only |
| RD-12 | Route wrapper `src/app/api/solicitud/route.ts` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/src/app/api/reservas/route.ts` | build-new: same shape (`force-dynamic`, `getCloudflareContext`, 503) |
| RD-13 | `wrangler.jsonc` (preview and production envs, D1 `DB`, R2 `MEDIA`) | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/wrangler.jsonc` | reuse as-is: T has `env.dev` and no R2 |
| RD-14 | `cloudflare-env.d.ts` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/cloudflare-env.d.ts` | reuse as-is: `DB` typed as `D1Like`, other secret names |
| RD-15 | `.dev.vars.example` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/.dev.vars.example` | reuse as-is: renamed secret, plus the Access bypass and `SITE_ENV` |
| RD-16 | `open-next.config.ts` | reuse | `/Users/adrianmontiel/codigo200ai/tribumarina/open-next.config.ts` | extend: nothing to change |
| RD-17 | `playwright.config.ts` (two webServers, local D1 migrate, test secret) and the D1 assertion helper `tests/e2e/helpers/d1.ts` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/playwright.worker.config.ts`; `/Users/adrianmontiel/codigo200ai/tribumarina/e2e-worker/submit.spec.ts` | reuse as-is: other database and variable names, plus the production-simulation server |
| RD-18 | `public/_headers` (long cache) | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/public/_headers` | reuse as-is: target paths are `/assets/*` and `/icons/*` |
| RD-19 | `next.config.ts` `X-Robots-Tag` and `images.unoptimized` | extend | `/Users/adrianmontiel/codigo200ai/tribumarina/next.config.ts` | reuse as-is: adds `/panel`, gracias, `p/*`; T's locale rewrites are removed (contradict R02) |
| RD-20 | Security headers (CSP, Referrer-Policy, X-Content-Type-Options, Permissions-Policy) in `next.config.ts` | build-new | none: `docs/INTEGRATION_MAP.md` §7 "Security headers … no counterpart" | extend/compose/reuse: no existing module sets them |
| RD-21 | i18n helpers `src/i18n/config.ts`, `dictionary.ts` (4 prefixed locales, JSON dictionaries, `switchLocaleHref`) | build-new | pattern only: `/Users/adrianmontiel/codigo200ai/tribumarina/src/i18n/config.ts` | extend: written for 2 locales with an unprefixed default and `.ts` dictionaries (`docs/INTEGRATION_MAP.md` §7 "pattern-only") |
| RD-22 | `src/middleware.ts` plus `src/i18n/negotiate.ts` | build-new | none: T has no middleware (`docs/INTEGRATION_MAP.md` §7 "Locale routing mechanism") | extend T rewrites: the opposite of R02; reuse a library such as `@formatjs/intl-localematcher`/`negotiator`: a 30-line pure matcher over 4 locales does not justify 2 dependencies |
| RD-23 | SEO builder `src/lib/seo.ts`, `app/sitemap.ts`, `app/robots.ts` | build-new | pattern only: `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/seo/metadata.ts`, `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/seo/urls.ts`, `/Users/adrianmontiel/codigo200ai/tribumarina/src/app/sitemap.ts` | extend: hard-coded T domain, page list, closed 2-locale return types (`docs/INTEGRATION_MAP.md` §7, K-17) |
| RD-24 | Drizzle schema and data access `src/db/*`, `migrations/`, `drizzle.config.ts`; deps `drizzle-orm` 0.45.4 and `drizzle-kit` 0.31.11 | build-new | compared: `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/server/d1.ts` (raw prepared SQL, `D1Like`) and `/Users/adrianmontiel/codigo200ai/tribumarina/migrations/0001_reservation_requests.sql` | extend T `d1.ts`: raw SQL; R05 mandates "D1 (con Drizzle ORM)" and "Migraciones con Drizzle". Reuse `T/src/test/sqlite-d1.ts`: implements `D1Like`, not Drizzle's D1 driver (OQ-14). Only the idea "store the email outcome after the insert" carries over |
| RD-25 | Unguessable ids `src/lib/server/ids.ts`; dep `nanoid` 6.0.2 | build-new (dependency) | compared: `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/server/stripe.ts:114-119` (`randomToken`, 24 URL-safe characters, Web Crypto, no modulo bias since 256 % 64 = 0) | reuse `randomToken`: technically sufficient, but R07 names "nanoid de 20+ caracteres" explicitly; nanoid is 1 small ESM dependency, Workers-compatible, with the same alphabet |
| RD-26 | Access guard `src/lib/server/access.ts` (WebCrypto RS256, injected certs fetch) | build-new | none: `docs/INTEGRATION_MAP.md` §7 "Access JWT verification … no counterpart"; style from T `IntakeDeps` injected fetch and `SITE_ENV` (`T/wrangler.jsonc`) | dep `jose` rejected: WebCrypto `crypto.subtle.importKey('jwk')` + `verify('RSASSA-PKCS1-v1_5')` suffices on Workers; a library adds surface for 1 algorithm |
| RD-27 | Honeypot `src/lib/server/honeypot.ts` | build-new | none: `docs/INTEGRATION_MAP.md` §7 "Honeypot … no counterpart" | extend/compose/reuse: no module exists in either repo |
| RD-28 | Zod schemas `src/lib/validation/*` | compose | `zod` ^3.25.76 (T dep); `fieldErrors` pattern `/Users/adrianmontiel/codigo200ai/tribumarina/src/lib/booking/schema.ts` | extend T schema: T's order model; build-new validator: zod is mandated by R05 |
| RD-29 | Fonts via `next/font/google` (4 families) | compose | pattern `/Users/adrianmontiel/codigo200ai/tribumarina/src/app/[locale]/layout.tsx` | reuse as-is: T loads 2 other families |
| RD-30 | Package catalogue `src/lib/paquetes.ts` (stable keys ↔ dictionary labels) | build-new | options of `experiencias-agua.html` / `experiencias-tierra.html` (`docs/ROUTE_MAP.md` §8 Form X) | extend: the static option text is the Spanish label, not a key (OQ-10) |
| RD-31 | Panel screens `src/app/panel/**`, `src/components/panel/*` | compose | the `styles.css` classes (`.mono`, `.disp`, `.btn`, `.fld`, `.fgrid`); `docs/DESIGN_MAP.md` §2 | build-new styling: R06 demands the same visual system; reuse a UI kit: violates P-04 / strict appearance |
| RD-32 | Public proposal page `src/app/[lang]/p/[slug]/page.tsx` | extend | `propuesta-privada.html`; `docs/ROUTE_MAP.md` §7 | build-new: the template is the approved design |
| RD-33 | Visual parity harness `tests/visual/*` | compose | `@playwright/test` `toHaveScreenshot` with `maxDiffPixelRatio: 0.02` | deps `pixelmatch` / `odiff` rejected: Playwright's comparator already measures the ≤ 2 % ratio |
| RD-34 | Static baseline server `scripts/serve-static.mjs` (node:http, about 30 lines) | build-new | none in repo | deps `http-server`/`serve` rejected: one more dependency for a 30-line test helper; `wrangler dev` asset serving rejected: adds Worker routing semantics to the "original static site" baseline |
| RD-35 | Icon generation `scripts/generate-icons.ts` (Playwright chromium canvas → PNG; ICO container written by hand around the 32 px PNG) | compose | `@playwright/test` (already pinned); source image `assets/img/isotipo.png` | dep `sharp` rejected: native binary for a one-off script; `next/og` `ImageResponse` rejected: cannot emit `favicon.ico` and gives no deterministic committed files |
| RD-36 | Lighthouse runner `scripts/lighthouse.ts`; dev dep `lighthouse` 13.6.0 | build-new (dependency) | none in either repo | PageSpeed Insights API rejected: needs a public URL; `@lhci/cli` rejected: a server/CI framework, heavier than one programmatic run; manual DevTools rejected: not repeatable |
| RD-37 | vitest D1 harness `tests/unit/setup/d1.ts` | compose | `wrangler` `getPlatformProxy` (wrangler 4.159.0) and `wrangler d1 migrations apply --local` (`/Users/adrianmontiel/codigo200ai/tribumarina/playwright.worker.config.ts`) | reuse `T/src/test/sqlite-d1.ts`: `D1Like` seam rejected (OQ-14) |

### Reuse/deviation decisions added during implementation (Phase 3, group 1)

- **RD-38 Font weights.** `next/font` loads only the weights `styles.css` actually renders (Josefin Sans 300; Jost 300/400; Courier Prime 400; Mrs Saint Delafield 400). Josefin 400 and Jost 500 are referenced by no rule (DESIGN_MAP §8 #3); loading them cost Lighthouse performance with zero pixel change (computed fonts identical on all 6 pages). `font-map.css` covers the 16 rules that name a family (6 `font-family` longhands + 10 `font:` shorthands).
- **RD-39 Lighthouse host.** `scripts/lighthouse.ts` measures `http://127.0.0.1:8787`, not `localhost`: `@opennextjs/aws` `cloudflare-node.js` forces `Content-Encoding: identity` only when the host is exactly `localhost` (a wrangler-dev workaround), which ships the HTML uncompressed (84 KB vs 13.7 KB) in a way no deployed Worker does. Margin is thin (Perf median 86 vs 85, A11y 95 vs 95): the gate is re-run after every group that adds client JS to the home and in task 3.4.
- **RD-40 vite devDependency.** `vite ^8.3.7` is pinned explicitly as the required peer of vitest 4 (npm 10 did not install it implicitly).
- **RD-3 / RD-33 coverage confirmed.** `src/components/site/ExperiencePage.tsx` (shared agua/tierra template) falls under RD-3; `tests/visual/pages.ts` (single capture/compare matrix) under RD-33.
- **RD-41 inline Next CSS.** `next.config.ts` `experimental.inlineCss: true` inlines Next's own ~1.5 KB CSS (next/font `@font-face` + `font-map.css`) to remove a second render-blocking request (R01-9 Lighthouse; zero pixel change). `styles.css` stays a linked byte-identical file and precedes it. Compatible with CSP `style-src 'unsafe-inline'` (OQ-19). Lighthouse Perf margin is now 0 (median 85): every later group touching head/home re-runs the gate.
- **RD-42 SITE_URL default.** `src/lib/seo.ts` reads `NEXT_PUBLIC_SITE_URL`; unset default is `https://sitio-pendiente.invalid` (reserved TLD; a `[placeholder]` cannot be a hostname). Real domain is set per env in group 9 / README.
- **Sequencing note.** sitemap lists `/<lang>/aviso-de-privacidad` (R02-5, 20 entries); those URLs 404 until task 4.2, whose tests must extend hreflang/no-hardcoded-text lists to aviso.
- **RD-43 Language selector stays `<button>`.** The switcher options navigate via client JS instead of being `<a>` links, because `styles.css` targets `.lang button` (strict appearance / byte-identical stylesheet). Without JavaScript the selector does nothing; every page remains reachable through the root `Accept-Language` redirect and the sitemap/hreflang alternates. Spec R02 wording amended from "link" to "navigate".
- **RD-44 Build tsconfig.** `tsconfig.build.json` extends `tsconfig.json` and excludes `tests/**` and `scripts/**`; `next.config.ts` sets `typescript.tsconfigPath` to it, so an app build never depends on another teammate's TDD-red test. `npx tsc --noEmit` on the full `tsconfig.json` still type-checks tests and remains a gate.
- **RD-45 apple-icon background (user decision 2026-11-27).** `apple-icon.png` (180 px) is rendered on ivory `#F6F1EB` instead of R04's sand `#E7D2C3`, because the isotipo's dot is exactly `#E7D2C3` and vanishes on sand. The logo file is untouched (P-06). Manifest `theme_color` stays `#E7D2C3`.
- **RD-46 Parity scope for mandated form deltas.** R03 mandates the consent link beside every submit row; it wraps and grows 11 of 18 shots by 33–40 px. The parity capture hides only `form.fgrid a[href$="/aviso-de-privacidad"]` (per-test `addStyleTag` in `tests/visual/parity.spec.ts`, documented as the R03 delta); threshold 0.02 and baselines unchanged. Proof: with that element hidden all 18 shots equal group 1. The hidden element is covered positively by `tests/e2e/privacy.spec.ts` (present, visible, href, mono note style, inside `div.full`). Later mandated form deltas (group 6) follow the same rule: hide only the mandated element, prove the rest pixel-equal, assert it positively in e2e.
- **Build lock.** Teammates sharing the worktree take `mkdir .build.lock` (worktree root, gitignored; NOT under .architect-team/, which the CT6 deletion guard protects) before any `next build`/`opennextjs-cloudflare build`/preview-serving Playwright run and `rm -rf .build.lock` after; if it exists, wait.
- **RD-47 Group 5 implementation notes (Lead-confirmed).** Dev email vars (`OWNER_EMAIL=delivered@resend.dev`, `FROM_EMAIL=[placeholder]`, `FROM_NAME`) live in `wrangler.jsonc` top-level `vars`; secrets/test keys in `.dev.vars.example` and gitignored `.dev.vars`; per-env values are group 9's. `src/db/solicitudes.ts` and `src/db/propuestas.ts` are sanctioned by RD-24. Test D1 persists to `.wrangler/state-test/v3` (Miniflare layout). `cloudflare-env.d.ts` declares a minimal `D1Database`. ORIGENES/ESTADOS live in `src/lib/validation/solicitud.ts` (client-safe). Guest email `reply_to` = OWNER_EMAIL; owner email always Spanish. The API spec migrates local D1 in `beforeAll`; Playwright `webServer` also runs `npm run db:migrate:local` before preview (added with groups 3–4).
- **RD-48 Proposal create endpoint.** `POST /panel/propuestas/crear` (`src/app/panel/propuestas/crear/route.ts`) instead of `POST /panel/propuestas`, because Next forbids a `route.ts` and a `page.tsx` (the list, 8.3) in the same segment. It stays under the Access-protected `/panel` path (OQ-7). Proposals table has 16 columns (spec/tasks "17" was a count error; the named list is authoritative).
- **RD-49 Testable route cores.** `src/lib/server/panel-solicitudes.ts` and `src/lib/server/panel-propuestas.ts` hold the panel route handlers' logic behind thin `route.ts` wrappers, the same split as RD-11/RD-12. Access dev bypass is honoured ONLY when `SITE_ENV === "development"` (not `preview`, which is a deployed environment).
- **RD-50 No-JS form notice.** Turnstile requires JavaScript, so without JS the inquiry form cannot succeed. Each InquiryForm renders a `<noscript>` line in the existing `.mono` note style (dictionary key `form.noscript`, 4 languages) saying the form needs JavaScript. It is invisible whenever JS runs, so parity and the strict appearance rule are unaffected. The no-JS POST still goes to `/api/solicitud` (no personal data in URLs).
- **RD-51 Panel strings and shared fonts.** Panel UI is Spanish-only; its strings live in `src/i18n/panel.json` (not in the 4 public dictionaries), keeping `react/jsx-no-literals`. `src/styles/fonts.ts` is the single `next/font` declaration (RD-29/RD-38) shared by the `[lang]` and `panel` layouts. Local `.dev.vars` (and the example) set `ACCESS_DEV_BYPASS=1`; it is honoured only with `SITE_ENV=development` (RD-49).
- **RD-52 Lighthouse stabilisation.** (1) Lossless re-encode of the pre-LCP non-logo asset `grano.png` (lossless PNG optimiser). The poster `terraza-atardecer.jpg` was also considered for a lossless `jpegtran` pass, but the shipped file is byte-identical to 6ae98cd (sha256 110e4bc1…b179): it was not re-encoded. Acceptance: `grano.png` decodes to the exact RGBA pixels of the 6ae98cd original and is smaller; the poster decodes identically because it is the original file; file names unchanged; logo/isotipo files are never touched (P-06). `tests/unit/asset-reencode.test.ts` asserts pixel identity for both files and the size reduction for `grano.png` only. (2) The R01-9 gate is the median of 5 runs (was 3) on 127.0.0.1 (RD-39). A smaller-resolution poster derivative was rejected (visible change under strict appearance); accepting 84 was rejected (below R01-9).
- **RD-53 Log sanitiser.** `src/lib/server/log.ts` (`safeErrorSummary`) is the single server-side error summariser: it never logs a query error object, strips `params:` tails and quoted literals (single and double) and email/phone-shaped tokens, and caps length. All server `console.*` calls use it or log fixed strings, statuses or ids only.
- **RD-54 Proposal headings from data.** The template's fixed headings ("Buceo en el Mar de Cortés.", "Cuatro días, a buen ritmo.") would mislabel land or shorter proposals. On `/[lang]/p/[slug]` the `<h1>` renders the stored `grupo` and the itinerary `<h2>` renders a dictionary pattern with the day count (`propuesta.itinerarioDias`, e.g. "4 días."), in the proposal's idioma. When the field is NULL (the parity fixture), the original template text is shown, so parity is unchanged. No new column, no invented copy beyond the count pattern.
- **RD-55 Single security-header source.** `src/lib/server/security-headers.ts` exports `SECURITY_HEADERS`, used by `next.config.ts` `headers()` and by the root redirect in `src/middleware.ts`, so the 307 also carries the four headers.
- **RD-56 Accessibility e2e.** `tests/e2e/a11y.spec.ts` with the dev dependency `@axe-core/playwright@4.14.1` (exact pin) runs axe against the rendered public and panel pages; reuse-as-is of the standard axe engine (build-new rejected: re-implementing WCAG rules). Test-only; nothing ships to the browser.
- **RD-57 Poster re-encode (user decision 2026-11-30).** The hero poster `terraza-atardecer.jpg` is re-encoded lossy to a lighter JPEG of the same photo, same dimensions and file name, chosen so it is visually indistinguishable (parity shots stay ≤ 0.02 and are expected to stay near their current ratios; report per-shot deltas) and the R01-9 Lighthouse median clears 85 with margin on two consecutive 5-run gates. Supersedes RD-52's "terraza stays byte-identical" for this one file only; every other asset stays byte-identical (grano pixel-identical per RD-52); logo/isotipo never touched. The original stays in git history at 6ae98cd and is the parity baseline source.
- **RD-58 Honest share/copy fallback copy.** The postcard "Compartir" and the panel "Copiar" show a fallback label (`home.postales.copyFailed` "Copia el enlace manualmente" in 4 languages; panel `propuestas.list.copiaManual` "Copia manual") only when the clipboard write is rejected. This is an error-path state that never renders on the happy path, so the approved static appearance is unchanged; it replaces the static `main.js` behaviour of reporting "Enlace copiado" without checking the write. Mandated by review findings (CopyButton 8.3, PostcardShare SR-MR1-01) under the rule "never claim what didn't happen"; same class as RD-50.
- **RD-59 Node floor 22.18 for native .ts scripts.** `npm test` (`node scripts/check-readme-env.ts`), `lighthouse`, `icons:generate` and `baseline:capture` run `.ts` files directly with `node`. Type stripping is on by default only from Node 22.18.0; on 22.0–22.17 these scripts fail with `ERR_UNKNOWN_FILE_EXTENSION`. So `engines.node` is `>=22.18.0` (was `>=22`) and the README states Node 22.18 o superior. Alternative rejected: running the scripts through `tsx` as a loader, which would add a new dev dependency for something the pinned Node floor already does natively.
