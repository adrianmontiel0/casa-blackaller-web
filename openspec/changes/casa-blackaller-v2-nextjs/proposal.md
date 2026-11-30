## Why

Casa Blackaller's approved site is six static HTML pages with one global stylesheet and one script (`docs/CODEBASE_MAP.md` §1). Its forms are GET links to `gracias.html` that store nothing and email no one (`docs/ROUTE_MAP.md` §8), it ships in Spanish only, and the private proposal is a hand-edited HTML template. The owner needs real inquiries (Turnstile + D1 + Resend), four languages, a private panel and private proposals with prices. All of this needs a server, and the approved design must not change at all (`requirements/00-contexto.md`, `appearance_mode: strict`).

## What Changes

- **BREAKING (URLs)**: the six `*.html` pages become a Next.js 16 App Router app on Cloudflare Workers (`@opennextjs/cloudflare`) under `/es/`, `/en/`, `/fr/`, `/de/`. `/` redirects by `Accept-Language` (Spanish by default). Legacy `.html` URLs are not redirected (OQ-20).
- Visual parity with the static site at commit `6ae98cd`: no more than 2 % pixel difference per page and viewport (R01). `assets/css/styles.css` stays the global sheet. `assets/js/main.js` becomes React state in client components, and fades move to a `useReveal` hook that respects `prefers-reduced-motion`.
- Shared shell components (Header, MobileMenu, Footer, LanguageSwitcher, Section, ReviewsCarousel, FloorPlan, RoomsTabs, TimeOfDayGallery, ExperienceWorlds, PackageCard, Stepper, InquiryForm, Postcard, PostcardShare).
- Every text lives in `src/i18n/{es,en,fr,de}.json`, with identical key sets. EN/FR/DE carry `"_review": true`. SEO covers canonical URLs, 5 hreflang, `app/sitemap.ts`, `app/robots.ts`, and `noindex` on gracias, proposals and the panel (R02).
- New privacy-notice page `/[lang]/aviso-de-privacidad` with the 8 LFPDPPP sections. All legal data stays `[placeholder]`. The page is linked from every footer and beside every form (R03).
- Favicons, the manifest and absolute `og:image` per page, using Next metadata file conventions (R04).
- New `POST /api/solicitud` endpoint. It validates with Zod, verifies Turnstile before any effect, applies a honeypot, stores the inquiry in D1 (Drizzle), sends two Resend emails over `fetch` and records `correo_error` (R05 backend).
- `InquiryForm` now really submits: invisible Turnstile, a sending state, inline errors that keep what the guest typed, and package preselection. On success it goes to `/[lang]/gracias?id=<id>`, and the postcard is read from the server by id (R05 frontend).
- New private panel `/panel` behind Cloudflare Access, with JWT verification on every request and a dev-only bypass. It lists inquiries with filters, newest-first order and pagination, and shows a detail view with a status change (R06).
- New private proposals stored in D1 (`propuestas`). The panel can create, edit, duplicate and deactivate them. The public page is `/[lang]/p/[slug]` with an unguessable slug. An expired or inactive proposal shows no prices. "Confirmar propuesta" reuses the R05 flow (R07).
- New `wrangler.jsonc` with `preview` and `production` environments, D1 and R2 (R2 prepared, not required). Adds security headers (CSP allowing Turnstile, Referrer-Policy, X-Content-Type-Options, Permissions-Policy), long caching for static assets, and a README section "Puesta en marcha en Cloudflare" plus the client-pending list (R08).
- The static HTML files and `assets/js/main.js` are removed only after the parity suite passes. Baseline screenshots are kept in `tests/visual/baseline/`.

## Capabilities

### New Capabilities
- `site-shell-parity`: the Next.js app shell, its shared components, interactive islands, reveal motion, performance budget, and pixel parity with the static site (R01).
- `i18n-routing`: the four prefixed locales, root language negotiation, dictionaries with identical keys, the language switcher, canonical/hreflang, sitemap and robots (R02).
- `privacy-notice`: the LFPDPPP privacy notice in four languages and the links to it (R03).
- `metadata-icons`: favicon, icons, web manifest, theme colour, `metadataBase` and per-page Open Graph (R04).
- `inquiry-api`: `POST /api/solicitud`, covering validation, Turnstile, honeypot, D1 persistence, the two Resend emails and `correo_error` (R05 backend).
- `inquiry-forms`: `InquiryForm` on every page (submit states, errors, package preselect, Turnstile widget) and the gracias postcard read by id (R05 frontend).
- `panel-solicitudes`: the Access-protected `/panel` for inquiries, with list, filters, pagination, detail and status change (R06).
- `propuestas-privadas`: proposal storage, panel management and the public unlisted proposal page with its confirmation flow (R07).
- `deploy-security-docs`: Wrangler environments, OpenNext scripts, security and cache headers, and the setup README (R08).

### Modified Capabilities
- (none: `openspec/specs/` is empty; this is the first change)

## Impact

- **Code**: new `package.json`, `next.config.ts`, `open-next.config.ts`, `wrangler.jsonc`, `drizzle.config.ts`, `src/**`, `migrations/**`, `public/**`, `tests/**`, `scripts/**`. The root `*.html` files and `assets/js/main.js` are removed at the end of group 1, and `assets/**` moves to `public/assets/**` under the same file names.
- **APIs**: `POST /api/solicitud`. Panel route handlers live under `/panel/**` only (OQ-7).
- **Data**: D1 database `casa-blackaller` with the tables `solicitudes` and `propuestas` (Drizzle migrations in `migrations/`). An R2 bucket binding is prepared.
- **Dependencies**: next 16.4.5, react/react-dom ^19.2.0, @opennextjs/cloudflare 1.20.16, wrangler 4.159.0, zod ^3.25.76, drizzle-orm 0.45.4, drizzle-kit 0.31.11, nanoid 6.0.2, typescript ^5.8.3, vitest ^4.1.10, @playwright/test ^1.65.0, lighthouse 13.6.0 (dev). Rejected: jose, pixelmatch/odiff, Resend SDK, sharp (see design.md Reuse Decisions).
- **External systems**: Cloudflare Workers, D1, R2, Turnstile, Access; Resend (sending domain, SPF/DKIM/DMARC records in Cloudflare DNS: client-pending `[placeholder]`).
- **Principles**: P-01..P-07 and P-R1..P-R4 bind every task (see `principles-verdicts.json`).
