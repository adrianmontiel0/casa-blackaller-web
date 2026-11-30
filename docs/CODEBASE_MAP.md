---
last_mapped: 2026-11-30T07:42:36Z
source: native
codebase: /Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs
commit: 6ae98cdf3ba64227d2269499b448a682e691b486  # HEAD; the casa-blackaller-v2-nextjs work is uncommitted on branch architect-team/casa-blackaller-v2-nextjs at this update
kind: nextjs-16-app-router on Cloudflare Workers (@opennextjs/cloudflare), D1/Drizzle, Turnstile, Resend, Cloudflare Access
baseline_commit: 6ae98cdf3ba64227d2269499b448a682e691b486
baseline_kind: static-site (HTML + CSS + vanilla JS, no build, no dependencies); retired from the tree, kept as the visual-parity source (tests/visual/baseline/, requirements/00-contexto.md, R01)
baseline_last_mapped: 2026-11-27T05:46:00Z
---

# CODEBASE_MAP — Casa Blackaller

This file has two parts. **Part A** maps the shipped Next.js app (openspec change `casa-blackaller-v2-nextjs`; updated 2026-11-30T07:42:36Z by the Phase 8 doc-updater from the working tree). **Part B** is the original map of the static site at `6ae98cd`, kept verbatim. Those files are no longer in the tree, but Part B is still the visual-parity source: `tests/visual/capture-baseline.ts` rebuilds the site from `git archive 6ae98cd`. Its `file:line` citations point at `6ae98cd`. Companion maps: `docs/ROUTE_MAP.md`, `docs/DESIGN_MAP.md`, `docs/INTEGRATION_MAP.md`, `docs/INTERACTION_INTUITION_MAP.md`.

# Part A — Current app (Next.js 16 on Cloudflare Workers)

## A1. Structure

```
package.json               Node >=22.18.0 (native .ts scripts, RD-59); next 16.4.5, @opennextjs/cloudflare 1.20.16, drizzle-orm 0.45.4, zod, nanoid
next.config.ts             images.unoptimized, trailing-slash rewrite for /<lang>/, security headers on /:path*,
                           X-Robots-Tag noindex on gracias, /p/*, /panel, /api; experimental authInterrupts + inlineCss
open-next.config.ts        defineCloudflareConfig() defaults
wrangler.jsonc             top level = local dev; env.preview / env.production (D1 `DB`, R2 `MEDIA`, vars); ids are [placeholder]
cloudflare-env.d.ts        CloudflareEnv bindings/vars/secrets types
drizzle.config.ts          sqlite dialect, schema src/db/schema.ts -> migrations/
migrations/                0000_sudden_black_panther.sql (tables solicitudes, propuestas + indexes) + meta/
.dev.vars.example          local secrets/test keys (Turnstile TEST keys, empty RESEND_API_KEY, SITE_ENV=development, ACCESS_DEV_BYPASS=1)
.env.preview               build-time public values for preview (Turnstile TEST site key)
.env.production.example    build-time public values for production (copy to .env.production, git-ignored)
src/middleware.ts          edge middleware, matcher ["/"]: Accept-Language -> 307 /<lang>/, Vary, security headers
src/app/layout.tsx         root layout; manifest.ts, robots.ts, sitemap.ts, favicon.ico, icon.png, apple-icon.png
src/app/[lang]/            public pages (29 files under src/app in total, see A2)
src/app/api/solicitud/     route.ts: POST /api/solicitud (other methods -> 405 JSON)
src/app/panel/             Access-protected panel pages + route handlers (forbidden.tsx / unauthorized.tsx)
src/components/site/       18 files: the 15 R01 shell components + ExperiencePage, Turnstile, useReveal
src/components/panel/      9 files: PanelHeader, SolicitudesTable, Filters, Pagination, EstadoForm,
                           PropuestaForm, PropuestaActions, PanelUnavailable, panelDb
src/db/                    schema.ts, client.ts, solicitudes.ts, propuestas.ts
src/i18n/                  config.ts, negotiate.ts, dictionary.ts, es/en/fr/de.json (+ panel.json, Spanish only)
src/lib/                   seo.ts, paquetes.ts; server/ (13 modules), validation/ (solicitud, propuesta, panel)
src/styles/                fonts.ts (single next/font declaration), font-map.css
public/assets/             css/styles.css (byte-identical to 6ae98cd), img/ (22 files, same names), video/LEEME.txt
public/icons/              icon-192.png, icon-512.png
public/_headers            Cache-Control: immutable for /_next/static/*, 1 week for /assets/* and /icons/*
scripts/                   check-readme-env.ts, generate-icons.ts, lighthouse.ts, serve-static.mjs
tests/unit/                16 vitest files (+ setup/d1.ts), against the local D1
tests/e2e/                 28 Playwright specs + integration/ (4 journeys + support.ts)
tests/visual/              parity.spec.ts, pages.ts, capture-baseline.ts, baseline/ (18 PNGs), fixtures/propuesta.sql
```

Test inventory (counted 2026-11-30 with `npx vitest list` and `npx playwright test --list`): **187 vitest tests in 16 files**; **312 Playwright tests in 33 files** (project `e2e` 294, including 6 integration-journey tests; project `visual` 18 = 6 pages × 3 viewports).

## A2. Entry points

| Entry | What it is |
|---|---|
| `src/middleware.ts` | `/` only: negotiates `es`/`en`/`fr`/`de` (default `es`) and answers 307 `Location: /<lang>/` |
| `src/app/[lang]/page.tsx` | Home (hero + numbered sections + footer, same structure as `index.html`) |
| `src/app/[lang]/experiencias/{agua,tierra}/page.tsx` | Experience pages, both rendered by `components/site/ExperiencePage.tsx` |
| `src/app/[lang]/reservar/page.tsx` | Booking request page |
| `src/app/[lang]/gracias/page.tsx` | Postcard read on the server by `?id=` (noindex) |
| `src/app/[lang]/aviso-de-privacidad/page.tsx` | LFPDPPP privacy notice (R03), legal data `[placeholder]` |
| `src/app/[lang]/p/[slug]/page.tsx` | Public unlisted proposal (noindex) |
| `src/app/api/solicitud/route.ts` | The only public write endpoint; thin wrapper over `lib/server/solicitud.ts` |
| `src/app/panel/**` | Panel: solicitudes list/detail/status, propuestas list/new/edit/duplicate/activate (A4) |
| `src/app/{manifest,robots,sitemap}.ts` | Web manifest, robots (allow all + sitemap), sitemap of the 5 public paths × 4 languages |

## A3. Modules with purpose

| Module | Purpose |
|---|---|
| `src/i18n/negotiate.ts`, `config.ts` | `LOCALES = es,en,fr,de`, default `es`; `switchLocaleHref` keeps only the `id` and `propuesta` query keys (no personal data carried) |
| `src/i18n/dictionary.ts` + `*.json` | Every public string; identical key sets; EN/FR/DE carry `"_review": true` |
| `src/lib/seo.ts` | `SITE_URL` from `NEXT_PUBLIC_SITE_URL` (default `https://sitio-pendiente.invalid`), `PUBLIC_PATHS`, canonical/hreflang helpers |
| `src/lib/paquetes.ts` | Stable package keys used by forms and `solicitudes.paquete` |
| `src/lib/validation/*` | zod schemas: inquiry (`ORIGENES`, `IDIOMAS`, `ESTADOS`), proposal, panel filters |
| `src/lib/server/solicitud.ts` | Fixed pipeline: method, same origin, size, JSON, zod, bindings/secrets (503), Turnstile, honeypot, propuesta slug, INSERT, two emails, `correo_error`, 200 `{id}` |
| `src/lib/server/turnstile.ts` | siteverify over injected `fetch` |
| `src/lib/server/resend.ts`, `email-templates.ts` | Resend over `fetch` (no SDK); owner mail in Spanish, guest mail in the guest's language; mail recorder outside production when no key (`mock_testing_authorized`) |
| `src/lib/server/access.ts` | Cloudflare Access guard: RS256 JWT in `Cf-Access-Jwt-Assertion` verified with WebCrypto against the team certs; aud/iss/exp/nbf, 60 s skew; 401 missing / 403 invalid / fail closed; dev bypass only with `SITE_ENV=development` |
| `src/lib/server/panel-solicitudes.ts`, `panel-propuestas.ts` | Testable cores of the panel route handlers |
| `src/lib/server/security-headers.ts` | Single source of CSP, Referrer-Policy, X-Content-Type-Options, Permissions-Policy |
| `src/lib/server/log.ts` | `safeErrorSummary`: strips SQL params, quoted literals, email/phone-shaped tokens |
| `src/lib/server/{env,http,ids,honeypot}.ts` | Env reading, JSON responses / same-origin / body limit, nanoid ids, honeypot check |
| `src/db/schema.ts` | Drizzle: `solicitudes` (nanoid(21) id, origen, idioma, contact fields, dates, huespedes, paquete, propuesta_slug, mensaje, estado, correo_error; 3 CHECKs, 3 indexes) and `propuestas` (autoincrement id, unique nanoid(24) slug, idioma, grupo, fechas/itinerario/conceptos/total JSON, incluye/no_incluye, vigente_hasta, timestamps, activa) |
| `src/components/site/*` | Client islands replacing `main.js` blocks (carousels, tabs, steppers, pick-package, share/print, language switch, mobile menu, reveal) |
| `src/styles/fonts.ts` | Josefin Sans 300, Jost 300/400, Courier Prime 400, Mrs Saint Delafield 400 (not preloaded), self-hosted |

## A4. Data flow

```
Browser form (InquiryForm, invisible Turnstile) --POST JSON--> /api/solicitud
   -> lib/server/solicitud.ts pipeline -> D1 solicitudes INSERT -> Resend x2 -> correo_error
   <- 200 {id}  -> client navigates to /<lang>/gracias?id=<id> -> server reads the row by id -> postcard
Panel (Access JWT on every request) -> panel-solicitudes / panel-propuestas cores -> D1
   propuestas: POST /panel/propuestas/crear, /panel/propuestas/[id] (+ /activa, /duplicar), editar page
Public proposal /<lang>/p/<slug> -> D1 propuestas by slug -> "Confirmar propuesta" -> /<lang>/reservar?propuesta=<slug> (InquiryForm prefilled, origen=propuesta)
```

## A5. Conventions and gotchas (current app)

- **Strict appearance**: `styles.css` is linked byte-identical (sha256 `8cf53aec…6d7a`, same as `6ae98cd`); all Part B CSS facts still hold. Only two assets differ from `6ae98cd`: `grano.png` (lossless, same pixels, RD-52) and `terraza-atardecer.jpg` (lossy re-encode, same name and dimensions, user decision RD-57).
- **Language selector stays `<button>`** (RD-43) because `styles.css` targets `.lang button`; it navigates with client JS.
- **Parity delta rule** (RD-46): mandated new elements (privacy link next to submit) are hidden only in the parity capture and asserted positively in e2e.
- **`[placeholder]` markers** remain in content, wrangler ids/vars, Access vars and legal data; never invented.
- **Secrets** never in the repo: `TURNSTILE_SECRET`, `RESEND_API_KEY` via `wrangler secret put` or `.dev.vars`.
- **Unset `SITE_ENV` counts as production** (no mail recorder, 503 without Resend key, no Access bypass).
- **`MEDIA` (R2)** is bound but unused by the code.

# Part B — Baseline static site at `6ae98cd` (retired; original map, verbatim)


Native mapping (cartographer plugin absent). Citations are `file:line` against commit `6ae98cd`. Companion maps: `docs/ROUTE_MAP.md` (pages, components, interactions, forms, links) and `docs/DESIGN_MAP.md` (tokens, type, spacing, viewports).

### Prior context from MemPalace

No prior context found. No per-workspace palace exists (`<workspace>/.mempalace` absent), so there was nothing to search. Clean-room map.

## 1. Structure

```
index.html                 420 lines  Home (10 numbered sections + hero + footer)
experiencias-agua.html     157        Water experiences (blue palette)
experiencias-tierra.html   157        Land experiences (earth palette)
reservar.html               98        Booking request (split layout)
gracias.html                74        Confirmation "postcard" (reads query string)
propuesta-privada.html      95        Private proposal template (prices; noindex)
assets/css/styles.css      166        The whole visual system (one global sheet)
assets/js/main.js          109        All behaviour (one IIFE, 11 blocks)
assets/img/                22 files   3 logos, 2 isotipos, grain texture (6 PNGs) + 16 JPG photos (2000 px long side)
assets/video/LEEME.txt                Instruction only; hero.mp4 does NOT exist
robots.txt                            Disallows /propuesta-privada.html and /gracias.html
README.md                  56         Project doc (visual system, pending list, client rules)
.gitignore                            .DS_Store, node_modules/
requirements/              R01..R08   Migration requirements (context, not code)
```

Per-file facts:

- All six HTML files share an identical `<head>` pattern (charset, viewport, title, description, og:title/description/image with RELATIVE image path, `theme-color #E7D2C3`, `icon` = `assets/img/isotipo.png`, a `preconnect` to fonts.googleapis.com only, the Google Fonts stylesheet, `assets/css/styles.css`, `assets/js/main.js` with `defer`) — e.g. `index.html:3-17`.
- Google Fonts URL (all pages, line 14): `family=Courier+Prime & Josefin+Sans:wght@300;400 & Jost:wght@300;400;500 & Mrs+Saint+Delafield & display=swap`.
- `gracias.html:8` and `propuesta-privada.html:8` carry `<meta name="robots" content="noindex, nofollow">`; the other four do not.
- Single root wrapper on every page: `<body><div class="cb">…</div></body>` (`index.html:19,418`). `.cb` is the size container for all container queries and `cqw` units.
- Assets referenced (grep over html/css): every file under `assets/img/` is referenced except `logo-vertical.png` (unused). `grano.png` is referenced only from CSS (`styles.css:19,20,21,32,67,87,94,110,135,154`).
- Image inventory (dimensions via `file`): `agave-atardecer 2000x1334`, `agua-buzo 2000x1750`, `agua-pecio 2000x1750`, `agua-tortuga 2000x1750`, `busto-noche 2000x1334`, `casa-fachada 2000x1494`, `comedor-amanecer 2000x1334`, `comedor-anochecer 2000x1334`, `comedor-noche 1334x2000 (portrait)`, `escultura-contraluz 2000x1334`, `silla-tejida 2000x1334`, `sillas-amanecer 2000x1334`, `terraza-atardecer 2000x1334`, `tierra-mural-rupestre 2000x934`, `tierra-pinturas-rupestres 2000x934`, `tierra-sierra-san-francisco 2000x934`, `grano.png 220x220 RGBA`, `isotipo.png 600x581`, `isotipo-blanco.png 600x581`, `logo-horizontal.png 1400x335`, `logo-vertical.png 1400x1099`, `logo-vertical-blanco.png 1400x1099`.

## 2. Entry points

| Entry | What it is |
|---|---|
| `index.html` | Home; `#inicio` hero + sections `#huespedes #casa #habitaciones #galeria #experiencias #mesa #llegar #bitacora #postales #reservar` + footer |
| `experiencias-agua.html`, `experiencias-tierra.html` | Experience pages; `#solicitar` is the only id'd section |
| `reservar.html` | Booking; GET form to `gracias.html` |
| `gracias.html` | Form target; fills postal from `location.search` |
| `propuesta-privada.html` | Unlisted private proposal (not linked from any page; `noindex` meta AND listed in `robots.txt` Disallow, see gotcha 14) |
| `assets/js/main.js` | Loaded `defer` by every page; each block self-guards (activates only if its markup exists) (`main.js:1-2`) |
| `assets/css/styles.css` | Loaded by every page; no per-page CSS |

No bundler, no package.json, no tests, no service worker, no manifest.

## 3. Modules with purpose

### 3.1 `assets/css/styles.css` — every block group

| Lines | Group | Purpose |
|---|---|---|
| 3 | `body` | margin 0, background `#F6F1EB` |
| 4-8 | `.cb` base | `container-type:inline-size` (the container for every `@container` and `cqw`), Jost 300, ink `#2A2829`, ivory bg, antialiased, `overflow:hidden`; `box-sizing:border-box` for descendants; `img` block + max-width 100%; `a` inherits colour via `:where(.cb) a` (zero specificity); `p` margin 0 |
| 9-16 | Typography | `.disp` (Josefin Sans 300, +.01em), `.h1/.h2/.h3` (clamp sizes), `.mono` (Courier Prime 13px), `.script` (Mrs Saint Delafield), `.lead`, `.small` |
| 17-19 | Layout helpers | `.pad` (fluid side padding), `.wrap` (max 1320 centred), `.grain` (UNUSED in HTML) |
| 20 | `.sec` | Section: `background-color:var(--c)` + grain texture, vertical padding `clamp(80px,9cqw,148px)`, 1.4s colour transition |
| 21-25 | `.tab` | The "cut with tab": absolutely-positioned label tab above the section (`bottom:100%`), `::before/::after` radial-gradient inverse corners (20 px) that use `var(--c)`, `.dot` 7 px |
| 26-30 | Buttons / links | `.btn` base + `.btn-ink`, `.btn-sand`, `.btn-line`; `.lnk` underlined text link |
| 31-33 | Media | `.photo` (cover, r3), `.ph` placeholder block (sand-brown with grain, `.iso` watermark) |
| 34-40 | Header | `.hdr` flex row; `.hdr .links`; `.lang` + `.lang button(.on)`; `.only-m` (hidden by default) |
| 41-47 | Forms | `.fld` (label+input underline style), textarea, focus state (underline only; see gotcha 30), `.fgrid` 2-col grid, `.full` |
| 48-50 | Motion + chip | `.fade` + `@keyframes fadeIn`; `.chip` pill |
| 51-52 | Global container queries | `<=980`: hide `.hdr .links`, show `.only-m`, `.hide-t` (unused); `<=760`: `.hero{min-height:780px}` (DEAD, see gotchas), `.fgrid` 1 col, `.hide-m`, `.tab` shrinks to 32 px / 20 px padding |
| 54-58 | Hero | `.hero` (+`.bg`, `.veil`, `.mid`, `.bot`) |
| 59-64 | Reviews | `.rev` grid 4fr/8fr, `.arrows` (48 px round buttons), `.dots` (8 px, `.on` opacity .8) |
| 65-70 | La casa + plan | `.casa` grid 5fr/7fr; `.plan` grid 8fr/4fr; `.planbox` 16/10 with SVG; `.spot` 40 px round hotspot (`.on` filled plum) |
| 71-75 | Rooms | `.rooms` grid 4fr/8fr; `.rlist` tab list (`.on` opacity 1); `.rstage` 3/2 |
| 76-83 | Time-of-day tabs | `.tod` line with markers `.m`, labels `.t`; `@container <=560` shrinks label to 10 px / .06em |
| 84-85 | Gallery | `.gal` 7fr/5fr, 2 rows, `.a` spans both rows |
| 86-90 | Worlds | `.exp` 2-col, `.world` card with `--w`, `.img` 4/3, list with hairlines |
| 91-94 | Mesa / llegar / air / map | `.mesa` 7fr/5fr; `.llegar` 5fr/7fr; `.air` airport rows; `.map` 5/4 sand box |
| 95-99 | Instagram + postcards | `.ig` 6-col; `.ig figure` 4/5; `.posts` 4-col; `.post` polaroid card with shadow; `.post .img` 3/2 |
| 100 | `.book` | 5fr/7fr booking block on home |
| 101-103 | Index container queries | `<=1100`: `.ig` 3 col, `.posts` 2 col; `<=980`: `.casa .mesa .llegar .book .rev .plan .rooms` single column; `<=760`: `.exp` 1 col, `.gal` stacked (a 4/5, b/c 3/2), `.ig` 2 col, `.posts` 1 col, `.hero .bot .hide-m{display:none}` (DEAD: hero `.bot` contains only `<p class="mono">desliza</p>`; no element matches), `.spot` 34 px |
| 105-112 | Experience pages | `.intro` 7fr/5fr, `.band` 5fr/7fr, `.pts/.pt` 3-up points, `.pk` 3-up package grid, `.card` (`--k`, `.on` outline, `.img` 4/3) |
| 113-114 | `.stepper` (1st copy) | counter row (44 px round buttons) |
| 115-116 | `.dark` fields | light underline/placeholder for dark sections |
| 117-120 | `.switch`, `.strip` | Agua/Tierra switch, 10 px palette strip (max 420 px) |
| 121-122 | Experience container queries | `<=980`: `.intro .band` 1 col, `.pk` 1 col; `<=760`: `.pts` 1 col |
| 124-131 | Reservar | `.res` grid 5fr/7fr min-height 1400; `.side` (photo + `.veil` + `.txt`); `.stepper` (2nd, identical copy, 129-130); `<=980`: 1 col, `.side` 4/5 and `order:-1` |
| 133-141 | Gracias postcard | `.stage`, `.front` (rotated photo), `.back` (rotated card, 3-col grid with `.rule`), `.stamp` (perforated mask), `.pm` postmark, `.addr`; `<=760`: `.back` 1 col, rule hidden, `.front` 86% |
| 143-149 | Propuesta | `.meta` 4-col, `.day` 3-col rows, `.price` rows, `.two` 7fr/5fr; `<=980`: `.two` 1 col, `.meta` 2 col; `<=760`: `.day` 1 col |
| 151 | `[hidden]` | `display:none!important` (what makes JS `hidden` toggling beat inline `display:flex`) |
| 152 | `html{scroll-behavior:smooth}` | smooth anchors |
| 153 | `.hero video.bg` | duplicate of `.hero .bg` (55) for `<video>` |
| 154-156 | Mobile menu | `.mnav` fixed full-screen overlay, z-index 50, ivory + grain; links Josefin 34 px; `.close` right-aligned |
| 157-160 | Select/date | `.dark .fld select`, option colour, `input[type=date]` min-height 47, `.dark` date `color-scheme:dark` |
| 161-162 | `.reveal` / `.in` | opacity+`translate` (NOT `transform`) fade-in, 1.2s |
| 163 | `button.lnk` | re-asserts link font on `<button>` |
| 164 | `:focus-visible` | 1 px currentColor outline, offset 4 px; never applies to form fields (`.fld input,textarea,select{outline:none}` at `:43` has higher specificity), see gotcha 30 |
| 165 | Reduced motion | `*{animation:none!important;transition:none!important}`, `.reveal` forced visible |
| 166 | Print | hides `.hdr`, `.cb > footer`, `.btn`; `.sec` background none |

### 3.2 `assets/js/main.js` — every behaviour block (single IIFE, `'use strict'`)

| Lines | Block | Selector contract | Behaviour |
|---|---|---|---|
| 5-6 | Setup | — | `$$` = querySelectorAll→array; `reduce` = `matchMedia('(prefers-reduced-motion: reduce)')` evaluated ONCE at load |
| 8-19 | Carousels | `[data-carousel]` with `[data-slide]`, `[data-dot]`, `[data-prev]`, `[data-next]` | Per-carousel index `i` starting 0; `go(n)` wraps modulo; sets `hidden` on non-current slides; toggles `.on` + `aria-current="true/false"` on dots. Used by reviews (10 slides) and each room panel (3 slides, 4 independent carousels) |
| 21-36 | Generic tabs | buttons `[data-KEY]`, panels `[data-KEY-panel]` | Click: toggles `.on` on buttons, sets `aria-selected` if `role="tab"` else `aria-pressed`; shows only the panel whose value matches (`hidden`). Optional `onPick(b)` |
| 37-38 | `tabs('spot')`, `tabs('room')` | floor-plan spots (`aria-pressed`), room list (`role=tab` → `aria-selected`) | no extra effect |
| 39-45 | `tabs('tod', …)` | `data-tod` + `data-bg` + `data-fg`, closest `[data-gallery]` | Sets `--c` custom property on the section to `data-bg` and inline `color` to `data-fg` (1.4s colour transition via `.sec`) |
| 47-57 | Steppers | `[data-stepper]` (`data-min` default 1, `data-max` default 99) with `<output>`, `<input>`, `[data-step=±1]` | value = clamp(min, max, (+input.value || min) + step); writes `input.value` and `output.textContent` |
| 59-68 | Pick package | `[data-pick-pkg]` | Sets `select[name="paquete"].value` to the attribute text; toggles `.on` on the `[data-pkg]` card that contains the button; `#solicitar.scrollIntoView({behavior: reduce?'auto':'smooth'})` |
| 70-78 | Share | `[data-share]` (value = relative URL or empty), `[data-title]` (title falls back to `document.title` when absent/empty) | URL = `new URL(share, location.href).href` or `location.href` if empty; `navigator.share({title,url})` (rejection swallowed) else `navigator.clipboard.writeText(url)` and the button text becomes "Enlace copiado" (never reverts); silent no-op when neither API exists |
| 79 | Print | `[data-print]` | `window.print()` |
| 81-88 | Language selector | each `.lang` group | VISUAL ONLY: toggles `.on` and `aria-pressed` within that group. Groups are not synchronised with each other; nothing persists or navigates (`TODO` at line 81) |
| 90-93 | Mobile menu | `[data-menu]`, `[data-menu-open]`, `[data-menu-close]`, `[data-menu] a` | Open: `menu.hidden=false; body.style.overflow='hidden'`. Close (button OR any link inside the menu): `hidden=true; overflow=''`. No Escape handler, no focus trap |
| 95-98 | Confirmation fill | `[data-q]`, `[data-today]` | `URLSearchParams(location.search)`; for each `[data-q=key]` with a non-empty value sets `textContent` (keeps the bracket placeholder otherwise); `[data-today]` = `toLocaleDateString('es-MX',{day:'2-digit',month:'short',year:'numeric'})` |
| 100-108 | Reveal | `.sec h2, .sec figure, .post, .card, .world` (also matches the 10 review slides, 9 `hidden` at load, the 12 gallery figures, 9 of them inside the hidden panels 0/1/3 (panel 2 ships visible), and the #casa/#mesa/#bitacora figures; so `.reveal` is applied to display:none elements and their fade occurs on first show; inferred from the selector, not executed) | Only if `!reduce` and `IntersectionObserver` exists: adds `.reveal`, observes with `rootMargin:'0px 0px -8% 0px'`, adds `.in` once then unobserves |

### 3.3 HTML page modules (see ROUTE_MAP for full trees)

Shared fragments repeated verbatim per page (no templating): mobile menu block (`index.html:20-24`, same lines 20-24 in every page), header (hero variant `index.html:29-39`; light variant e.g. `experiencias-agua.html:26-36`), footer (`index.html:391-417`), `<form class="fgrid" …>`.

## 4. Data flow

```
Visitor fills a form
   index.html#reservar  <form action="gracias.html" method="get">   (index.html:378)
   reservar.html        <form action="gracias.html" method="get">   (reservar.html:52)
   experiencias-agua    <form action="gracias.html" method="get">   (experiencias-agua.html:115)  + hidden origen=experiencias-agua
   experiencias-tierra  <form action="gracias.html" method="get">   (experiencias-tierra.html:115) + hidden origen=experiencias-tierra
        │  native GET submit (no JS, no validation script; HTML5 `required`/type only)
        ▼
gracias.html?nombre=…&correo=…&telefono=…&huespedes=…&llegada=YYYY-MM-DD&salida=YYYY-MM-DD&mensaje=…[&paquete=…&origen=…]
        │  main.js:95-97  URLSearchParams → for each [data-q="<param>"] set textContent
        ▼
Postal (gracias.html:41-63)
   data-q=nombre (x2: lines 44, 57), correo (58), telefono (58), llegada (59), salida (59), huespedes (60)
   data-today (55) = client-side today, es-MX
   Unused params (sent but never displayed): mensaje, paquete, origen
```

Facts to preserve:

- NOTHING is persisted or sent anywhere: the only "backend" is the URL query string. README item 9 (`README.md:42`) says forms must later be connected to a real endpoint while keeping the `gracias.html?nombre=…&llegada=…` redirect.
- Per-form field sets differ (see ROUTE_MAP "Forms"): only the experience forms send `origen` and `paquete`; only reservar and experience forms use the stepper (hidden `huespedes`); the home form uses a plain `<input type=number min=1>`.
- Values are rendered raw: dates arrive as ISO `YYYY-MM-DD` (placeholder text says `[dd/mm]`), and empty params leave the `[bracket]` placeholder visible.
- Package pre-selection flow (experience pages): card button `data-pick-pkg="<exact option text>"` → `select[name=paquete].value` → scroll to `#solicitar` → submitted as `paquete=`. The select option values are the option text (no `value=` attributes).
- Stepper value flow: `+/-` → hidden `input[name=huespedes].value` + `<output>` text → submitted.
- Navigation data flow is plain `<a href>` between `.html` files (see ROUTE_MAP "Outbound links").

## 5. Conventions

- **Container queries, not media queries**, for all layout: `.cb{container-type:inline-size}` (`styles.css:4`). Breakpoints on the container width: **1100** (`:101`), **980** (`:51,102,121,131,148`), **760** (`:52,103,122,141,149`), **560** (`:83`, only `.tod button .t`). Fluid sizes use `cqw` (1cqw = 1% of `.cb` width). The only `@media` rules are `prefers-reduced-motion` and `print` (`:165-166`).
- **Section cuts**: every content section except (a) the home page's first section, `<section class="hero" id="inicio">` (`index.html:26`; not a `.sec`, no `--c`, no `.tab`; `styles.css:54` `.hero{...background-color:#3A2F33}`, children video, `.veil`, header, `.mid`, `.bot`; the first tabbed `.sec` is `index.html:51-52`), and (b) the header-carrying first section of the non-home pages (agua, tierra, gracias, propuesta) and reservar's `<main class="sec">` (which start with `<header class="hdr pad wrap">`, no tab) is `<section class="sec" style="--c:<bg>">` and its first child is `<div class="tab"><span class="dot"></span><span class="mono">NN — name</span></div>`. `--c` drives the section background, the tab background and the tab's inverse-corner gradients (so tab and section are visually one shape). Tabs hang above the section (`bottom:100%`) and sit on the previous section's colour; `left:clamp(20px,6cqw,96px)`. `.world` cards use a smaller inline `left:28px` tab with their own `--c` (`index.html:258,265`).
- **Per-element custom properties**: `--c` (section/tab colour), `--w` (world card colour, `index.html:257,264`), `--k` (package card colour, `experiencias-*.html:82…`).
- **Inline styles are used heavily** (spacing, flex layouts, colours `#5D4A50`, opacity, font-size overrides with `clamp()` and `cqw`). Most gaps/column layouts are inline, NOT in the stylesheet. A faithful port must carry the inline values over verbatim (see DESIGN_MAP "Inline override catalogue").
- **State by attribute**: visibility via the `hidden` attribute (made absolute by `[hidden]{display:none!important}`), active state via `.on` class, ARIA via `aria-pressed` (spots, lang) / `aria-selected` (`role=tab`: rooms, tod) / `aria-current` (dots, switch).
- **Data-attribute behaviour hooks**: `data-carousel/slide/dot/prev/next`, `data-spot(-panel)`, `data-room(-panel)`, `data-tod(-panel)/data-bg/data-fg`, `data-gallery`, `data-stepper/min/max/step`, `data-pick-pkg`, `data-pkg`, `data-share/title`, `data-print`, `data-menu(-open/-close)`, `data-q`, `data-today`.
- **Placeholder convention**: anything unknown is written `[in brackets]` (client rule: never invent data). Examples: `[ — ]`, `[n] reseñas verificadas`, `[nombre del huésped] · [mes, año]`, `[tiempo de traslado]`, `[correo de reservaciones]`, `[WhatsApp +52 —]`, `@[instagram]`, `@[cuenta de instagram]`, `[duración] · [nivel] · [incluye]`, `[monto]`, `[Nombre]`.
- **Placeholder visuals**: `.ph` boxes with `isotipo` watermark and text "… · pendiente" stand in for missing photos.
- **Copy language**: Spanish, lower-case mono labels (Courier Prime) with `·` and `—` separators; headings end with a full stop.
- **Motion**: only fades and colour transitions; `.fade` (1.6s), `.reveal` (1.2s), `.sec` colour (1.4s), buttons (.5s), spots (.6s), rooms (.5s), tod markers (1s). Never scroll-jacking. Reduced-motion kills all (`styles.css:165`).
- **Fonts**: `Jost` body (300/400/500), `Josefin Sans` display (`.disp`, 300/400 loaded), `Courier Prime` labels, `Mrs Saint Delafield` script. Fonts are only requested from Google (README substitutes "Minimal" with Josefin Sans).
- **Image conventions**: photos use `.photo` (cover, radius 3) inside a wrapper that owns the `aspect-ratio`; below-the-fold images in tabs/postcards have `loading="lazy"`.

## 6. Gotchas

1. **Duplicate `.stepper` rules.** Identical blocks at `styles.css:113-114` and `129-130`. Harmless but the port must not diverge; keep one.
2. **Dead hero rule at <=760.** `@container (max-width:760px){.hero{min-height:780px}}` (`:52`) is overridden by the LATER `.hero{min-height:clamp(640px,62cqw,900px)}` at `:54` (same specificity). Measured: the hero is 640 px tall at 390 and 834 viewports, 893 px at 1440. A port that "honours" 780 would break parity.
3. **`x-*` ids are duplicated across pages.** `experiencias-agua.html` and `experiencias-tierra.html` both use `#solicitar`, `#x-pkg`, `#x-pp`, `#x-lle`, `#x-sal`, `#x-nom`, `#x-cor`, `#x-msg`. Unique within a page; just keep them page-scoped (and `#x-pp` is referenced by `aria-labelledby` on `<output>` at line 118). `reservar.html` uses `r-*` and `index.html` uses `h-*` prefixes. Note `index.html#reservar` (section id) and the `reservar.html` page are different things; no link targets `index.html#reservar`.
4. **Language selector is visual only** (`main.js:81-88`, `TODO` comment). `.lang` groups (3 on index/agua/tierra/reservar: menu, header, footer; 2 on gracias: menu + header, no footer; 2 on propuesta-privada: menu + footer, no header group and the menu has no opener) are NOT synchronised; each toggles only its own `.on`/`aria-pressed`. Header/menu labels are `es en fr de`, footer labels are `español english français deutsch`. The `<html lang>` is always `es`. Language buttons have no `type` attribute and no `lang`/`hreflang` wiring.
5. **Placeholder anchors that go nowhere.** `href="#whatsapp"` (`index.html:373`, `experiencias-agua.html:124`, `experiencias-tierra.html:124`, `reservar.html:63`, `propuesta-privada.html:61`), `href="#airbnb"` (`index.html:58,374`, `reservar.html:64`), `href="#instagram"` (`index.html:320`), `href="#privacidad"` (every page footer: `index.html:415`, `experiencias-agua.html:152`, `experiencias-tierra.html:152`, `reservar.html:93`, `propuesta-privada.html:90`). None of these ids exist in the DOM; they only jump to top/no-op. README says to replace `#whatsapp` with `https://wa.me/52XXXXXXXXXX` (`README.md:39`). Do not invent targets; R03 covers `#privacidad`.
6. **`[bracket]` placeholders must be preserved** verbatim (client rule, `requirements/00-contexto.md`). The postal `[Nombre] [correo] [teléfono] [dd/mm] [n] [fecha]` are intentional fallbacks when the query is empty (`gracias.html:44,55,57-60`).
7. **No-JS / reveal pitfall.** `index.html:345,349,353,357` ship `.post.reveal` in the HTML. `.reveal` starts at `opacity:0` (`styles.css:161`); it only becomes visible via `main.js` (IntersectionObserver) or reduced motion. With JS disabled or without IntersectionObserver those four postcards stay invisible. The other revealed elements get `.reveal` only from JS (so they are visible without JS).
8. **`.reveal` overrides `.card` transition.** `.card{transition:transform .8s}` (`:110`) is overridden by the later `.reveal{transition:opacity,translate}` (`:161`) on cards, so the `.8s` transform transition never runs once JS has added `.reveal`.
9. **Reveal uses the `translate` property, not `transform`**, deliberately, so the inline `transform:rotate(...)` on `.post` (`index.html:345…`) survives. (The `.front/.back` rotations are NOT governed by this: the reveal selector `.sec h2, .sec figure, .post, .card, .world` (`main.js:102`) never matches them; see gotcha 29.) Keep `translate`. The selector also matches hidden carousel slides and tab-panel figures (see 3.2 Reveal); a `useReveal` hook must handle elements that are `hidden` at load.
10. **`hidden` + inline `display`.** Several panels carry inline `display:flex`/`grid` (`data-spot-panel`, slides). Only `[hidden]{display:none!important}` (`:151`) makes them hide. A port using conditional rendering is fine; a port toggling a class must keep `!important`.
11. **Tab replays animation.** `.gal.fade` has `animation:fadeIn 1.6s`. Because the panel goes `display:none`→block on each time-of-day switch, the fade replays every switch.
12. **Hero header is shrink-to-fit.** `.hero` is a flex column and `.hdr.wrap` has `margin:0 auto`, so the hero header does NOT stretch: measured width 1035 px at 1440 (not 1320) and 551/339 px at 834/390 (`styles.css:34,18,54`). The hero `.bot` avoids this with inline `width:100%` (`index.html:46`). Other pages' headers are 1320/834/390 wide, except `reservar.html`: its header sits inside `main.sec`, the right column of `.res` (`7fr` of 12, `styles.css:124`), so at 1440 it is about 840 px wide, not 1320; at 834/390 the grid collapses to one column (`:131`, <=980) and 834/390 hold. Reproduce this exactly.
13. **Active-link bug on tierra.** In `experiencias-tierra.html:28` the underlined "Experiencias" nav link points to `experiencias-agua.html` (identical header copy-pasted from agua). Both experience pages underline "Experiencias" (`style="border-bottom:1px solid currentColor;padding-bottom:6px"`); no other page underlines any nav link.
14. **`robots.txt` vs noindex.** `robots.txt` disallows `/propuesta-privada.html` and `/gracias.html`. Disallow + `noindex` is contradictory for crawlers (they cannot read the meta tag); README says propuesta is "fuera del menú y de robots.txt" (`README.md:16`), which reads as not-listed but the file lists it. Flag for R07/R08; do not change here.
15. **Missing video.** `<video … poster=terraza-atardecer.jpg><source src="assets/video/hero.mp4">` (`index.html:27`) — the file does not exist; the poster shows. `.hero` background fallback `#3A2F33`, veil `rgba(42,30,28,.26)` on top.
16. **Mobile menu is a `role="dialog"` without focus management.** `.mnav` is `position:fixed; inset:0; z-index:50` (`:154`). Measured: it covers exactly the viewport (900/1194/844 px) even though `.cb` has `container-type:inline-size`. Body scroll is locked via inline `overflow:hidden` on `<body>`.
17. **`.lang` buttons use `Courier Prime` inside Jost context; `.lang button.on` is underlined, others opacity .6.**
18. **`share` copy-link fallback** permanently rewrites the button text to "Enlace copiado" (never restored) (`main.js:76`); `gracias.html:67` `data-share=""` shares the current `location.href` including query string (contains personal data).
19. **`reduce` is evaluated once** at script load (`main.js:6`); toggling the OS setting while the page is open does not update JS-driven behaviour (CSS media query does update).
20. **Scrollbar width affects cqw.** `.cb` width is the body width; with classic (non-overlay) scrollbars every `cqw` value is computed on viewport minus scrollbar. Parity tests must fix scrollbar behaviour (hide scrollbars / headless overlay).
21. **Stepper edge cases.** `min = +data-min || 1`, `max = +data-max || 99` (`main.js:50`); a `data-min="0"` would silently become 1. `reservar` max 16, experiencias max 24; initial value 2 for all (`output` text and hidden input).
22. **Pick-package matching** relies on exact option text equality (`select.value = text`); `Aún no sé · quiero recomendaciones` is a 4th option with no card. Card `data-pkg="1"` ships with `.on` (outline) and the matching `<option selected>`.
23. **Fonts: no `gstatic` preconnect**, `display=swap`, relative `og:image` paths (README item 14 asks for absolute URLs later).
24. **Unused CSS/classes:** `.grain` (`:19`), `.hide-t` (`:51`), the rule `.hero .bot .hide-m` (`styles.css:103`; the only `.hide-m` elements are the header `.lang` groups: `index.html:36`, agua/tierra `:33`, `reservar.html:43`, `gracias.html:33`), `.btn-sand:hover` fine; asset `logo-vertical.png` never referenced.
25. **Print:** `@media print` hides `.hdr`, `.cb > footer`, `.btn` (so "Descargar postal" itself disappears when printing) (`:166`).
26. **Tab geometry is sensitive.** `.tab` inverse corners are 20 px radial-gradients with a 0.5 px AA band (`transparent 19.5px, var(--c) 20px`, `:23-24`); the tab only works if the section above it ends with a different colour. Changing grain/transition would show seams.
27. **`reservar.html` footer** sits inside `.cb` after `.res` (not inside `<main>`); `main.sec` has `padding-top:0` and contains the page `<header>`. `.res` min-height 1400 at >980.
28. **`gracias.html` has NO footer and no `.tab`**; `propuesta-privada.html` header has no nav/menu button/lang/CTA (just logo + chip) even though the mobile menu markup exists in the page.

29. **Postcard back rotation depends on motion setting (parity gotcha).** `.back` is `<article class="back fade">` (`gracias.html:41`): `.fade{animation:fadeIn 1.6s ease both}` (`styles.css:48`) ends on `transform:none` (`:49`) with fill-mode `both`, so in normal motion the end keyframe overrides `.back{transform:rotate(1.2deg)}` (`styles.css:135`) and the back card ends UN-rotated; it is rotated 1.2deg only under `prefers-reduced-motion: reduce` (`animation:none!important`, `styles.css:165`). `.front` has no `.fade` and keeps its -4deg. (Derived from reading the CSS; no browser run.) A port that replaces `.fade` with a different entrance (React state, `useReveal` using `translate`) changes the rendered result; the parity baseline for `gracias` depends on the motion setting.
30. **Form-field focus indicator is effectively absent (cascade facts).** (a) The global `:focus-visible{outline:1px solid currentColor;outline-offset:4px}` (`styles.css:164`, specificity 0,1,0) never applies to form fields because `.fld input,.fld textarea,.fld select{...outline:none...}` (`:43`, 0,1,1) beats it. (b) Inside `.dark` (the agua/tierra `#solicitar` forms, `experiencias-agua.html:108-125`, `experiencias-tierra.html:108-125`) the focus underline never changes: `.dark .fld input,.dark .fld textarea{border-bottom-color:rgba(246,241,235,.4)}` (`:115`, 0,2,1) has the same specificity as `.fld input:focus,.fld textarea:focus{border-bottom-color:#2A2829}` (`:45`) and comes later, so it wins. (c) `select` has no focus rule at all (`.dark .fld select` at `:157` only styles it). Net: experience-form text, date, textarea and select fields show no visible focus indicator; light-section forms (home, reservar) rely solely on the `#2A2829` underline change. A port that reorders rules or moves to CSS Modules would silently change this; it bears on the R01 Lighthouse Accessibility criterion. Replicate or deliberately fix (with sign-off).

## 7. Git / freshness inputs

- HEAD `6ae98cd` ("Sitio estático inicial de Casa Blackaller"), single commit. Worktree is clean for tracked files; `requirements/` and `.architect-team/` are untracked per the task context.
- Update mode: `git diff --name-only 6ae98cd..HEAD` over `*.html`, `assets/`.
