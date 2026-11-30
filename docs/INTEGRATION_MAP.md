---
last_synthesized: 2026-11-30T08:04:55Z  # Phase 8 doc-updater currency update (section 0 added; docs/ROUTE_MAP.md:N citations re-anchored +40); sections 1-12 are the Phase -1C synthesis of 2026-11-27T06:00:50Z
synthesis_ts: 2026-11-27T06:00:50Z
run_id: cb2-20261126220047
phase: "-1C"
codebases: [casa-blackaller-web]
reference_projects: [tribumarina]
commit: 6ae98cd
source_drafts:
  - .architect-team/integration-drafts/explorer-A.md
  - .architect-team/integration-drafts/explorer-B.md
  - .architect-team/integration-drafts/explorer-C.md
confirmation_pass: pending   # not run by the synthesizer; see section 12
---

# INTEGRATION_MAP — Casa Blackaller (static site today, Next.js on Cloudflare Workers as target)

Path conventions. Paths without a prefix are relative to the workspace
`/Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs`.
`T/` means the read-only reference project `/Users/adrianmontiel/codigo200ai/tribumarina`.
`R05:9` means `requirements/R05-formularios.md` line 9 (same for `R01`..`R08`, `00-contexto.md`).
`[A]`, `[B]`, `[C]` mark a finding carried by only that explorer draft; unmarked findings appear in two or three drafts.

Status of every statement about the target: nothing in sections 4 to 10 is built. Those sections set the requirement text against the current markup and against code that exists in `T`.

Evidence basis. The union of the three drafts is the floor. Where drafts disagreed, or cited different lines for the same fact, the synthesizer re-read the source file and the result is recorded in section 11. Statements of absence that rest on an explorer's search are labelled as such: a search shows the pattern was not found where the explorer looked, nothing more.

## 0. Status after `casa-blackaller-v2-nextjs` (as shipped)

Added 2026-11-30T07:30:56Z by the Phase 8 doc-updater from the working tree. **The target in sections 4 to 10 is now built**, on branch `architect-team/casa-blackaller-v2-nextjs` (uncommitted when this was written). It is **not deployed**: no Cloudflare account exists, and every database id, Access value, sending domain and site domain is still `[placeholder]`. Sections 2 and 3 describe the static site at `6ae98cd`, which is retired from the tree and kept only as the visual-parity source. The sentence above that says "nothing in sections 4 to 10 is built" is the original synthesis text and no longer holds.

| Boundary | As shipped | Source |
|---|---|---|
| Browser → Worker, pages | Next.js 16 App Router on one Worker (`@opennextjs/cloudflare`), routes `/<lang>/…` | `docs/ROUTE_MAP.md` Part A |
| Browser → Worker, `/` | Edge middleware, 307 by `Accept-Language` (default `es`), security headers on the redirect | `src/middleware.ts` |
| Browser → Worker, inquiry | `POST /api/solicitud` JSON, the only public write; pipeline method → origin → size → JSON → zod → bindings (503) → Turnstile → honeypot → propuesta slug → INSERT (500) → 2 emails → `correo_error` → 200 `{id}` | `src/lib/server/solicitud.ts` |
| Browser → Turnstile | Invisible widget; CSP allows only `https://challenges.cloudflare.com` (script, frame, connect) | `src/components/site/Turnstile.tsx`, `src/lib/server/security-headers.ts` |
| Worker → Turnstile | siteverify over `fetch`, fail closed | `src/lib/server/turnstile.ts` |
| Worker → D1 (`DB`) | Drizzle; tables `solicitudes`, `propuestas`; migration `migrations/0000_sudden_black_panther.sql` | `src/db/` |
| Worker → Resend | HTTP API over `fetch` (no SDK); owner mail in Spanish, guest mail in the guest's language; outside production without a key, a mail recorder (`mock_testing_authorized`); in production without a key, 503 | `src/lib/server/resend.ts`, `email-templates.ts` |
| Cloudflare Access → Worker | `Cf-Access-Jwt-Assertion` RS256 verified on every `/panel/**` request against `https://<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs`; dev bypass only with `SITE_ENV=development` | `src/lib/server/access.ts` |
| Gracias postcard | Server read by `?id=` (nanoid(21)); no personal data in URLs | `src/app/[lang]/gracias/page.tsx` |
| Fonts | Self-hosted by `next/font`; no Google origin at runtime | `src/styles/fonts.ts` |
| R2 (`MEDIA`) | Bound in every environment, unused by the code | `wrangler.jsonc`, `cloudflare-env.d.ts` |
| Deployment | `wrangler.jsonc` top level (local), `env.preview`, `env.production`; build-time public values from `.env.preview` / `.env.production` via `node --env-file`; secrets via `wrangler secret put` | `package.json` scripts, README "Puesta en marcha en Cloudflare" |

How the section 10 open questions were settled in code. Each was checked against the file named; the rest are in `openspec/changes/casa-blackaller-v2-nextjs/design.md`:

- OQ-1: the id is nanoid(21) (`src/db/schema.ts`).
- OQ-4: "Confirmar propuesta" links to `/<lang>/reservar?propuesta=<slug>`, and the form sends `origen=propuesta` and `propuesta_slug` (`src/app/[lang]/p/[slug]/page.tsx`, `InquiryForm.tsx`).
- OQ-7: every panel mutation is a POST under `/panel/**` (`docs/ROUTE_MAP.md` Part A; RD-48).
- OQ-8: build-time `.env.*` files are loaded by the npm scripts.
- OQ-9: Edge `src/middleware.ts` with `matcher: ["/"]`.
- OQ-10: `paquete` stores a stable key (`src/lib/paquetes.ts`).
- OQ-11: `huespedes` is 1 to 24 or null.
- OQ-13: success is 200 `{id}`.
- OQ-14: Drizzle.
- OQ-15: missing bindings or secrets answer 503, a failed insert 500.
- OQ-16: the recorder stores `mock_testing_authorized`.
- OQ-17: `NEXT_PUBLIC_SITE_URL` is the single origin source.
- OQ-19: static CSP with Turnstile.
- OQ-20: legacy `.html` URLs are not redirected.
- OQ-21: robots allows all, with `noindex` meta and `X-Robots-Tag` on gracias, `/p/*`, `/panel` and `/api`.
- OQ-23: `/aviso-de-privacidad`, slugs not translated.
- OQ-24: `src/lib/server/access.ts`.
- OQ-28: the sending domain and the site domain stay `[placeholder]`.

## 1. Overview

There is one codebase: a static site of six HTML pages, one stylesheet (`assets/css/styles.css`) and one script (`assets/js/main.js`), with no build, no backend, no data store, no queue, no auth, no contract file and no deployment configuration. "Cross-codebase" boundaries today are therefore page to page, page to browser API, and page to third-party origin. The only data flow is four `<form method="get">` submissions into the query string of `gracias.html`, read back by `main.js:96-97`. The only third-party origin contacted at runtime is `fonts.googleapis.com`. Everything else that looks like an integration (WhatsApp, Airbnb, Instagram, privacy notice, map, Instagram feed, hero video, language selector) is a placeholder with no working target.

The target (R01 to R08) turns that into a single Cloudflare Worker (Next.js App Router through `@opennextjs/cloudflare`) with one D1 database and three outbound dependencies: Turnstile `siteverify`, the Resend HTTP API, and the Cloudflare Access key set. The four GET forms plus the proposal's "Confirmar propuesta" link become one `POST /api/solicitud`; the query-string postcard becomes a server read by id; `/panel` appears behind Cloudflare Access. The reference project `T` has reusable modules for Turnstile, Resend, the route wrapper and the deployment shape, and has no counterpart for Drizzle, the Access JWT check, a honeypot, a CSP, or `Accept-Language` middleware.

## 2. Current boundaries (as built)

### 2.1 Summary

| Boundary class | Present today | Evidence |
|---|---|---|
| HTTP/RPC calls to a backend | None found | `main.js` read in full (109 lines) by all three explorers and by the synthesizer: no `fetch`, XHR, `sendBeacon`, WebSocket. `docs/ROUTE_MAP.md:496-498` states the same |
| Shared data stores | None | no DB; no `localStorage`, `sessionStorage` or cookie use in `main.js`. The query string of `gracias.html` is the only data carrier (`main.js:96-97`) |
| Queues | None | none required by the target either |
| Contract files (OpenAPI, proto, types) | None | the only contracts are implicit: form `name` attributes, `data-q` keys, `data-*` hooks, anchor ids |
| Auth | None | `docs/ROUTE_MAP.md:486-488`. Private pages rely on `noindex` plus `robots.txt` (`gracias.html:8`, `propuesta-privada.html:8`, `robots.txt:2-3`) |
| Deployment config | None in the repo | tracked files are 6 HTML, 1 CSS, 1 JS, 22 images, `assets/video/LEEME.txt`, `robots.txt`, `README.md`, `.gitignore`; no `package.json`, `wrangler.*`, `Procfile`, `.env*`, CI, Docker or `_headers` |
| Third-party origins | Exactly one: Google Fonts | line 14 of every page |
| Scripts per page | Exactly one, `assets/js/main.js`, `defer` | line 16 of every page |

### 2.2 Navigation (page to page)

All internal URLs are relative with no leading slash (`index.html#casa`, `assets/img/...`), so the site works from any sub-path or from `file://`.

Shared chrome:

| Element | file:line | Targets |
|---|---|---|
| Mobile menu, 7 links | line 22 of all six pages | `index.html#casa`, `index.html#habitaciones`, `index.html#galeria`, `experiencias-agua.html`, `experiencias-tierra.html`, `index.html#llegar`, `reservar.html` |
| Header nav, 4 links | `index.html:31`; `experiencias-agua.html:28`; `experiencias-tierra.html:28`; `reservar.html:38`; `gracias.html:28` | `index.html#casa`, `index.html#habitaciones`, `experiencias-agua.html` (label "Experiencias"), `index.html#llegar` |
| Header logo | `index.html:34`; `experiencias-agua.html:31`; `experiencias-tierra.html:31`; `reservar.html:41`; `gracias.html:31`; `propuesta-privada.html:27` | `index.html` |
| Header "Reservar" | `index.html:37`; `experiencias-agua.html:34`; `experiencias-tierra.html:34`; `reservar.html:44`; `gracias.html:34` | `reservar.html` |

Exceptions and quirks:

- `propuesta-privada.html:26-29`: the header has only the logo link and the chip "propuesta privada · enlace no listado". No nav, no `[data-menu-open]` button, no language group, no "Reservar". The hidden menu markup still exists at `:20-24` (including a `.lang` group at `:23`) but nothing can open it. The footer does carry a language group (`:84-85`: label `idioma` and the `español / english / français / deutsch` buttons), so on this page the footer is the only reachable selector (section 2.8).
- `gracias.html` has no footer (the file ends at `:71-74`), so it has no privacy link.
- On `experiencias-tierra.html:28` the header "Experiencias" link points to `experiencias-agua.html` (copied header). Existing behaviour, recorded as gotcha 13 in `docs/CODEBASE_MAP.md`; the run decision is to preserve it (`.architect-team/decisions.jsonl`, entry "tierra page 'Experiencias' nav link points to agua page").

Page-specific links:

| Source file:line | Target |
|---|---|
| `index.html:44` hero "Reservar" | `reservar.html` |
| `index.html:262` "Explorar el agua" | `experiencias-agua.html` |
| `index.html:269` "Explorar la tierra" | `experiencias-tierra.html` |
| `experiencias-agua.html:45` switch "Tierra" | `experiencias-tierra.html` |
| `experiencias-tierra.html:45` switch "Agua" | `experiencias-agua.html` |
| `gracias.html:68` "Volver a la casa" | `index.html` |
| `propuesta-privada.html:61` "Confirmar propuesta" | `reservar.html` (a plain link: no form, no proposal identity, no data) |
| the four forms (submit) | `gracias.html?<query>` (section 2.3) |

Anchor targets that exist in `index.html`: `#inicio` :26, `#huespedes` :51, `#casa` :102, `#habitaciones` :170, `#galeria` :224, `#experiencias` :249, `#mesa` :275, `#llegar` :288, `#bitacora` :315, `#postales` :334, `#reservar` :366. Only `#casa`, `#habitaciones`, `#galeria` and `#llegar` are linked from the chrome [C]. `#solicitar` exists at `experiencias-agua.html:108` and `experiencias-tierra.html:108` and is reached only by script (`main.js:65-66`), never by an `href`.

Reachability:

- `gracias.html` has no inbound `<a>`; it is reached only through the four form `action`s.
- `propuesta-privada.html` has no inbound link from any page; its only other mention is `robots.txt:2`.
- `robots.txt:1-3` disallows both pages for all user agents; both carry `<meta name="robots" content="noindex, nofollow">` (`gracias.html:8`, `propuesta-privada.html:8`). The proposal is "private" only by obscurity: there is no access control [B].

### 2.3 The GET to `gracias.html` query-string contract (the only data contract today)

Producers: four forms, all `<form class="fgrid" action="gracias.html" method="get">`, native submit, no JS submit handler, HTML5 validation only.

| Form | file:line | Query keys in DOM order (the browser emits them in this order) | Hidden / fixed values |
|---|---|---|---|
| H, home | `index.html:378-387` | `nombre, correo, telefono, huespedes, llegada, salida, mensaje` | none; no `origen` |
| R, reservar | `reservar.html:52-61` | `nombre, correo, telefono, huespedes, llegada, salida, mensaje` | hidden `huespedes` initial `2` (`:56`); no `origen` |
| X-agua | `experiencias-agua.html:115-125` | `origen, paquete, huespedes, llegada, salida, nombre, correo, mensaje` | `origen=experiencias-agua` (`:115`); hidden `huespedes=2` (`:118`); no `telefono` control |
| X-tierra | `experiencias-tierra.html:115-125` | same as X-agua | `origen=experiencias-tierra` (`:115`); hidden `huespedes=2` (`:118`); no `telefono` control |

Exact parameter names emitted, and no others: `nombre`, `correo`, `telefono`, `huespedes`, `llegada`, `salida`, `mensaje`, `paquete`, `origen`.

Consumer: `gracias.html` plus `main.js:96-97`. The script builds `new URLSearchParams(location.search)` and, for each `[data-q="<key>"]`, sets `textContent` when the value is non-empty; otherwise the bracket placeholder stays.

| `data-q` key | file:line | Placeholder left when the param is absent or empty |
|---|---|---|
| `nombre` (twice) | `gracias.html:44`, `:57` | `[Nombre]`, `[nombre]` |
| `correo` | `gracias.html:58` | `[correo]` |
| `telefono` | `gracias.html:58` | `[teléfono]` |
| `llegada` | `gracias.html:59` | `[dd/mm]` |
| `salida` | `gracias.html:59` | `[dd/mm]` |
| `huespedes` | `gracias.html:60` | `[n]` |
| (`data-today`, not a request parameter) | `gracias.html:55` | `[fecha]`; filled client-side with `toLocaleDateString('es-MX', {day:'2-digit', month:'short', year:'numeric'})`, `main.js:98` |

Properties of this contract that the target must consciously keep or change:

1. Sent but never displayed: `mensaje`, `paquete`, `origen` (no `data-q` for them in `gracias.html`).
2. Values are written with `textContent` (`main.js:97`), so there is no HTML injection; but the page is a pure function of the URL, so any URL with these params renders a postcard [A].
3. Personal data (name, email, phone, dates, free-text message) travels in the URL, therefore in browser history, in any `Referer`, and in logs. R05 removes this: "la URL no trae datos personales" (`R05:21`).
4. "Compartir" on the postcard shares that URL: `gracias.html:67` has `data-share=""`, so `main.js:73` falls back to `location.href`, and the full query string with the guest's email and phone goes to the share sheet or the clipboard.
5. Dates are shown raw as ISO `YYYY-MM-DD` although the placeholder reads `[dd/mm]`.
6. `if (v)` at `main.js:97` means an empty value keeps the bracket placeholder. Form H can send `huespedes=` empty; forms X never send `telefono`. After a real submit from H the postcard can show `[n] huéspedes`, and after X it always shows `[teléfono]`.
7. No cross-field rule: `salida` before `llegada` is accepted today.
8. Nothing is persisted or emailed. `README.md:42` (item 9) records this as pending and asks to keep the redirect to `gracias.html?nombre=…&llegada=…`. R05 supersedes that with `/[lang]/gracias?id=<id>`.

### 2.4 External origins

| Origin | Where | Notes |
|---|---|---|
| `https://fonts.googleapis.com`: `preconnect` plus stylesheet `css2?family=Courier+Prime&family=Josefin+Sans:wght@300;400&family=Jost:wght@300;400;500&family=Mrs+Saint+Delafield&display=swap` | line 14 of all six pages (for example `index.html:14`, `gracias.html:14`) | Live, the only real third-party request; render-blocking stylesheet with `display=swap`. That stylesheet in turn pulls font files from Google's font host at runtime (browser behaviour; that host is not named in the source and has no `preconnect`). Families are consumed by name at `styles.css:4` (Jost), `:9` (Josefin Sans), `:13` and `:42` (Courier Prime), `:14` (Mrs Saint Delafield), `:155` (Josefin Sans). No `@import` or `@font-face` in `styles.css`; its only `url()` is `../img/grano.png` (10 occurrences) [B] |

No analytics, maps, embeds, CDNs or social SDKs. Things that look external and are not:

| Item | Where | State |
|---|---|---|
| Map in `#llegar` | `index.html:300-311` (`.map` box with an inline SVG; label `mapa · placeholder (estilo arena sobre Google Maps / Mapbox)` at `:310`) | No map provider is loaded. The real map is a README pending item (`README.md:40`) and is not in R01 to R08 |
| Instagram "feed" | `index.html:322-329` | Six fixed local photos; no embed or API. `README.md:44` lists the real feed as pending |
| Footer contact block | for example `reservar.html:82-84`, `propuesta-privada.html:79-81`, `index.html:404-406` | Plain text placeholders `[correo de reservaciones]`, `[WhatsApp +52 —]`, `@[instagram]`; not links |

### 2.5 Placeholder anchors (dead boundaries reserved for real contact data)

No element with `id="whatsapp"`, `id="airbnb"`, `id="instagram"` or `id="privacidad"` exists on any page (explorer searches over the six HTML files; consistent with the synthesizer's read of five of the six files in full and lines 20-154 of `experiencias-tierra.html`). A click only appends the hash. `README.md:39` tells the maintainer to search for the first three.

| Anchor | Occurrences (file:line) | Intended real boundary |
|---|---|---|
| `#whatsapp` | `index.html:373`; `reservar.html:63`; `experiencias-agua.html:124`; `experiencias-tierra.html:124`; `propuesta-privada.html:61` | `https://wa.me/52XXXXXXXXXX` per `README.md:39`; the number is not provided |
| `#airbnb` | `index.html:58` (reviews); `index.html:374`; `reservar.html:64` | Airbnb listing URL; not provided |
| `#instagram` | `index.html:320` | Instagram account; not provided |
| `#privacidad` | `index.html:415`; `reservar.html:93`; `experiencias-agua.html:152`; `experiencias-tierra.html:152`; `propuesta-privada.html:90` (not on `gracias.html`, which has no footer) | Privacy notice page; does not exist (`README.md:46`); becomes the R03 page |

Run decision already logged (`.architect-team/decisions.jsonl`, entry "#whatsapp/#airbnb/#instagram placeholder anchors"): keep the three as placeholders (P-02 forbids inventing contact data; `00-contexto.md:11`), and `#privacidad` becomes the R03 page.

### 2.6 Browser-API boundaries (download, share, print)

| Feature | file:line | Contract |
|---|---|---|
| Postcard download | `index.html:348, 352, 356, 360` | `<a href download>`: `assets/img/terraza-atardecer.jpg` to `postal-terraza.jpg`; `tierra-sierra-san-francisco.jpg` to `postal-sierra.jpg`; `agua-tortuga.jpg` to `postal-mar.jpg`; `silla-tejida.jpg` to `postal-detalle.jpg`. Same-origin download of the 2000 px JPG. The `download` attribute is honoured only for same-origin files, which matters if images ever move to R2 on another host [B] |
| Postcard share (home) | the same four lines, `data-share="assets/img/<file>.jpg" data-title="…"`; handler `main.js:71-78` | URL = `new URL(data-share, location.href).href` (the absolute URL of the IMAGE); title = `data-title` or `document.title` (`main.js:74`). `navigator.share({title, url})` with the rejection swallowed (`main.js:75`); else `navigator.clipboard.writeText(url)` and the button text becomes the hard-coded Spanish string `Enlace copiado` (`main.js:76`); with neither API there is no branch and nothing happens |
| Share (gracias) | `gracias.html:67`, `data-share=""`, `data-title="Casa Blackaller"` | Empty attribute means `location.href`, which today includes the personal-data query string. In the target it would share `/[lang]/gracias?id=…` (section 10, OQ-2) |
| Print, labelled "Descargar postal" | `gracias.html:66` `data-print`; `main.js:79` `window.print()` | It is the print dialog, not a file download. Print rules at `styles.css:166` hide `.hdr`, `.cb > footer` and `.btn` and drop section backgrounds |

### 2.7 Video source

`index.html:27`: `<video class="bg" autoplay muted loop playsinline preload="metadata" poster="assets/img/terraza-atardecer.jpg" aria-hidden="true">` with `<source src="assets/video/hero.mp4" type="video/mp4">`. The file is absent: `assets/video/` contains only `LEEME.txt`, which specifies H.264, 1920 px, no audio, under 8 MB ideally (`assets/video/LEEME.txt:1`) and says the poster shows meanwhile (`:2`). Result today: one failed request (described as a 404 by draft B and by `docs/ROUTE_MAP.md:506`; no explorer ran a browser) and the poster is shown. Decision logged: the parity baseline uses the poster.

### 2.8 Language selector (a boundary that does not exist yet)

`.lang` button groups are visual only: `main.js:82-88` toggles `.on` and `aria-pressed` within the clicked group, and the comment at `main.js:81` carries the TODO. No navigation, no persistence; `<html lang="es">` is fixed on every page.

Full inventory of the groups (`class="lang"`; each of the six files was re-read at the cited lines). Menu and header groups use the short labels `es / en / fr / de`; the header group has class `lang hide-m`; footer groups use the long labels `español / english / français / deutsch` under the label `idioma`.

| Page | Menu group | Header group | Footer group |
|---|---|---|---|
| `index.html` | `:23` | `:36` | `:410` |
| `reservar.html` | `:23` | `:43` | `:88` |
| `experiencias-agua.html` | `:23` | `:33` | `:147` |
| `experiencias-tierra.html` | `:23` | `:33` | `:147` |
| `gracias.html` | `:23` | `:33` | none: the page has no footer (the file ends at `:71-74`) |
| `propuesta-privada.html` | `:23`, inside the menu that nothing can open (section 2.2) | none: the header is logo plus chip only (`:26-29`) | `:85` (label at `:84`) |

So two pages do not have both selectors: `gracias.html` has a header selector and no footer selector, and `propuesta-privada.html` has a footer selector and no reachable header selector. This matters for `R02:13` ("El selector del encabezado y del pie lleva a la misma página en el otro idioma") under strict appearance: the rule can only apply to the selectors each page actually has, and adding the missing one would change the approved markup (OQ-29).

### 2.9 Crawler and metadata boundary

- `robots.txt:1-3`: `User-agent: *`, `Disallow: /propuesta-privada.html`, `Disallow: /gracias.html`. No `Sitemap:` line; no `sitemap.xml` in the repo.
- `og:image` is a relative path on line 11 of every page (`index.html:11`, `experiencias-agua.html:11`, `experiencias-tierra.html:11`, `reservar.html:11`, `gracias.html:11`, `propuesta-privada.html:11`). No canonical, no hreflang. `README.md:47` (item 14) lists absolute `og:image`, `sitemap.xml` and multi-size favicons as pending.
- Favicon is `assets/img/isotipo.png`: `<link rel="icon" type="image/png" href="assets/img/isotipo.png">` on line 13 of all six pages (re-read on each). It is a single PNG with a relative href; there is no `favicon.ico`, no Apple touch icon, no sized icons and no web manifest in the repo (tracked-file list, section 2.1). Replaced in the target by TB-17 (section 4.2).
- Theme colour: `<meta name="theme-color" content="#E7D2C3">` on line 12 of all six pages (re-read on each). The same value is what `R04:5` asks for as the manifest `theme_color` and as the background of `apple-icon.png` (TB-17).

### 2.10 In-page contracts that feed the forms

- Package pre-selection: card button `data-pick-pkg="<exact option text>"` at `experiencias-agua.html:88, 95, 102` and `experiencias-tierra.html:88, 95, 102`; `main.js:60-68` sets `select[name="paquete"].value`, toggles `.on` on the `[data-pkg]` card that contains the button, and scrolls to `#solicitar`. Matching is by exact string equality with the Spanish option text; a mismatch leaves the select silently on its previous value.
- Stepper: `[data-stepper]` with `data-min` / `data-max` and `[data-step]` buttons; `main.js:48-57` clamps and writes both the hidden `input[name=huespedes]` and the `<output>`.

## 3. Per-form data contracts (current)

| Field `name` | H `index.html` | R `reservar.html` | X `experiencias-agua.html` / `experiencias-tierra.html` |
|---|---|---|---|
| `nombre` | text, `required` (`:379`) | text, `required` (`:53`) | text, `required` (`:121`) |
| `correo` | email, `required` (`:380`) | email, `required` (`:54`) | email, `required` (`:122`) |
| `telefono` | tel, optional (`:381`) | tel, optional (`:55`) | absent |
| `huespedes` | `type=number min="1"`, no max, no `value`, not required, placeholder `2` (`:382`): can be submitted EMPTY | hidden input fed by a stepper, initial `2`, `data-min="1" data-max="16"` (`:56`) | hidden input fed by a stepper, initial `2`, `data-min="1" data-max="24"` (`:118`) |
| `llegada` | date, `required` (`:383`) | date, `required` (`:57`) | date, `required` (`:119`) |
| `salida` | date, `required` (`:384`) | date, `required` (`:58`) | date, `required` (`:120`) |
| `mensaje` | textarea, optional, no length limit (`:385`) | textarea, optional (`:59`) | textarea, optional (`:123`) |
| `paquete` | absent | absent | `<select>` whose options have no `value` attribute, so the wire value is the Spanish label text (`:116`) |
| `origen` (hidden) | absent | absent | `experiencias-agua` (`experiencias-agua.html:115`) / `experiencias-tierra` (`experiencias-tierra.html:115`) |

Wire format of dates: ISO `YYYY-MM-DD` from `type="date"`.

`paquete` values, exact strings:

- agua (`experiencias-agua.html:116`): `Bautismo de buceo`, `Pecios y arrecife` (selected by default), `Mar abierto`, `Aún no sé · quiero recomendaciones`.
- tierra (`experiencias-tierra.html:116`): `Sierra de la Laguna`, `Pinturas rupestres` (selected by default), `Volcán de las Tres Vírgenes`, `Aún no sé · quiero recomendaciones`.

The proposal page has no form at all: "Confirmar propuesta" is a link (`propuesta-privada.html:61`).

## 4. Target boundaries (R01 to R08), mapped to the elements they replace

### 4.1 Route mapping

| Current | Target | Source |
|---|---|---|
| `index.html` | `/[lang]/` | `R02:8` |
| `experiencias-agua.html`, `experiencias-tierra.html` | `/[lang]/experiencias/agua`, `/[lang]/experiencias/tierra` ("o su slug traducido") | `R02:19`; `R05:29` |
| `reservar.html` | `/[lang]/reservar` | `R05:28` |
| `gracias.html?nombre=…` | `/[lang]/gracias?id=<id>` | `R05:21` |
| `propuesta-privada.html` | `/[lang]/p/[slug]` | `R07:10` |
| `#privacidad` | privacy page in 4 languages; the route name is not fixed by R03 | `R03:5, 11` |
| (new) | `/api/solicitud` (or a Server Action), `/panel`, `/panel/solicitudes/<id>` | `R05:8, 13`; `R06:5` |
| `/` | redirect by `Accept-Language`, default `es` | `R02:9, 18` |
| `robots.txt` | Next robots plus per-page noindex | decision log, entry "robots.txt lists propuesta-privada.html" |
| `index.html#casa` style links | `/[lang]#casa` [C] | `R02:8` |
| `<link rel="icon" … href="assets/img/isotipo.png">` (line 13 of every page) | `/favicon.ico`, must answer 200 | `R04:5, 9` |
| (new; no Apple touch icon today) | `/apple-icon.png` (180 px, sand background `#E7D2C3`), must answer 200 | `R04:5, 9` |
| (new; no manifest today). Nearest current element: `<meta name="theme-color" content="#E7D2C3">` (line 12 of every page) | `/manifest.webmanifest` with `theme_color` `#E7D2C3`, must answer 200 | `R04:5, 9` |
| (new) | `icon.png` and the 192 px and 512 px icons, all derived from `isotipo.png`. R04 names the files and sizes but not their URLs, and has no acceptance check for them (OQ-27) | `R04:5` |

The four icon and manifest rows are root-level routes with no language prefix, produced by Next's metadata file conventions (`R04:5`). INFERRED, as for `/panel` in section 5.2: the `Accept-Language` redirect of `R02:9` must leave them alone, otherwise the `R04:9` check (200) cannot pass.

### 4.2 Boundary map

| # | Target boundary | Requirement | Current element it replaces |
|---|---|---|---|
| TB-1 | Browser `fetch` POST to `/api/solicitud` (or Server Action) | `R05:8, 19`; `R07:12` | The four `<form action="gracias.html" method="get">` (`index.html:378`, `reservar.html:52`, `experiencias-agua.html:115`, `experiencias-tierra.html:115`) plus the plain link `propuesta-privada.html:61`, which becomes a fifth source (`origen=propuesta`) |
| TB-2 | Server-side validation with Zod | `R05:9` | HTML5 `required` / `type` only |
| TB-3 | Browser loads the Turnstile script; Worker calls `siteverify` | `R05:10, 19`; `00-contexto.md:21, 27` | Nothing (no anti-spam). Adds a third-party origin, `challenges.cloudflare.com` |
| TB-4 | Worker to D1 table `solicitudes` (Drizzle) | `R05:11`; `00-contexto.md:20, 26` | Nothing; the query string was the only "store" (`main.js:96-97`) |
| TB-5 | Worker to Resend, `POST https://api.resend.com/emails`, two emails | `R05:12-16`; `00-contexto.md:22, 28, 35` | Nothing (`README.md:42`); the footer placeholder `[correo de reservaciones]` is the nearest current element [B]. Depends on TB-18 (sender domain) and, for the guest email's image, on TB-19 |
| TB-6 | Navigate to `/[lang]/gracias?id=<id>`; postcard filled by a server read from D1 | `R05:21` | `gracias.html?nombre=…` plus `main.js:96-97` plus the `data-q` spans (`gracias.html:44, 57-60`) |
| TB-7 | Cloudflare Access to Worker: `Cf-Access-Jwt-Assertion` verified on `/panel` and its endpoints | `R06:5, 11`; `00-contexto.md:23, 29` | Nothing (no auth today) |
| TB-8 | Panel reads and updates `solicitudes`; panel CRUD on `propuestas` | `R06:6-7`; `R07:8-9` | Nothing / the hand-duplicated HTML file (`README.md:45`) |
| TB-9 | Public `/[lang]/p/[slug]` reads `propuestas` | `R07:10-11` | The static `propuesta-privada.html` and its bracket placeholders (`:31`, `:34-37`, `:46`, `:54-55`, `:59-60`) |
| TB-10 | Locale routing `/es /en /fr /de` and a `/` redirect by `Accept-Language` in middleware | `R02:8-9, 13, 18` | The visual-only `.lang` buttons (`main.js:82-88`) and the `.html` hrefs |
| TB-11 | Fonts through `next/font/google` (self-hosted at build) | `R01:12` | The Google Fonts `<link>` on line 14 of every page. Removes the runtime third-party font origin |
| TB-12 | Privacy page per language, linked from the footer and beside each form | `R03:5, 11, 16` | `href="#privacidad"` on 5 pages |
| TB-13 | `app/sitemap.ts`, robots, absolute `og:image`, `metadataBase`, canonical, hreflang | `R02:14-15, 20, 22`; `R04:6, 10` | `robots.txt:1-3`; relative `og:image` on line 11 of each page. The icon and manifest half of R04 (`R04:5, 9`) is TB-17 |
| TB-14 | `/assets/video/hero.mp4` under `/public` with the same poster; images under `/public/assets/img` with the same names | `R01:13-14` | `index.html:27`; `assets/img/*` |
| TB-15 | Security headers: CSP allowing Turnstile and the own domain, `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy`; long cache for statics | `R08:6` | None |
| TB-16 | Deployment: one Worker (OpenNext) with assets, D1, R2 prepared, `preview` and `production` environments | `R08:5`; `00-contexto.md:19-20` | "Publish the folder" (`README.md:5`). The out-of-repo setup steps that go with it (`R08:8-13`) are in section 8.2; the mail-domain and site-domain steps are TB-18 |
| TB-17 | Browser (and OS / installers) to Worker: icon and manifest routes. `favicon.ico`, `icon.png`, `apple-icon.png` (180 px, sand background `#E7D2C3`), 192 px and 512 px icons, and a manifest with `theme_color` `#E7D2C3`, all derived from `isotipo.png` through Next's metadata file conventions. `/favicon.ico`, `/apple-icon.png` and `/manifest.webmanifest` must answer 200 | `R04:5, 9` | The single icon link on line 13 of every page (`<link rel="icon" type="image/png" href="assets/img/isotipo.png">`) and the `theme-color` meta on line 12 of every page (`#E7D2C3`). No `favicon.ico`, Apple icon, sized icons or manifest exist today (`README.md:47` lists multi-size favicons as pending) |
| TB-18 | Deployment boundary outside the repo: the sending domain registered in Resend, with the SPF, DKIM and DMARC records Resend asks for added in Cloudflare DNS; and the site domain connected to the Worker | `R08:11, 13`; consumed by `R05:15` (`FROM_EMAIL`) and `R04:6` (`metadataBase` "con el dominio") | Nothing: no domain is recorded anywhere in the repo (section 8.1) and no mail is sent today. The domain itself is client-pending (P-02) |
| TB-19 | Mail client to Worker asset origin: the guest email carries the isotipo (`R05:14`), which an HTML email can only reference by absolute URL on the public site | `R05:14` | The isotipo is used today only inside pages, by relative path (`assets/img/isotipo.png`: favicon line 13 of every page; `gracias.html:48, 54`). No email exists |
| n/a | `#whatsapp`, `#airbnb`, `#instagram` | `00-contexto.md:11`; R08 pending list (`R08:14`) | Stay placeholders: contact data is client-pending |

Effect on external origins. R01 moves fonts to `next/font/google` (`R01:12`), which self-hosts them, so the runtime dependency on `fonts.googleapis.com` (section 2.4) disappears and the only third-party browser origin left is `challenges.cloudflare.com`. The R08 CSP therefore has to allow that origin for script and frame and nothing else external.

### 4.3 Target data contract per form: `POST /api/solicitud` (derived from `R05:9-10`) against today's forms

| Target field | Rule in R05 | H `index.html:378` | R `reservar.html:52` | X `experiencias-*.html:115` | Proposal `propuesta-privada.html:61` |
|---|---|---|---|---|---|
| `nombre` | required | yes | yes | yes | no form today |
| `correo` | required | yes | yes | yes | no form today |
| `llegada`, `salida` | required; `salida > llegada`; the error is reported on field `salida` (`R05:25`) | yes, no cross check | yes, no cross check | yes, no cross check | no form today |
| `huespedes` | 1 to 24 | number input, may be EMPTY, no max | stepper 1 to 16 | stepper 1 to 24 | no form today |
| `telefono` | optional, length limit (the limit is not specified) | yes | yes | no control; stays absent | no form today |
| `mensaje` | optional, length limit (the limit is not specified) | yes | yes | yes | no form today |
| `paquete` | optional | no | no | yes; today the value is the Spanish option text | no |
| `origen` | one of `inicio`, `reservar`, `experiencias-agua`, `experiencias-tierra`, `propuesta` | NOT sent today; the target must inject `inicio` | NOT sent today; the target must inject `reservar` | hidden; the two values already equal the enum members exactly | must send `propuesta` |
| `idioma` | one of `es`, `en`, `fr`, `de` | no source today; comes from the `[lang]` route segment | same | same | same |
| `propuesta_slug` | optional | no | no | no | from the `[slug]` route (`R07:12`) |
| Turnstile token | verified "antes de cualquier efecto" (`R05:10`) | new | new | new | new |
| Honeypot | filled means 200, no row, no email (`R05:10, 27`) | new; must be visually absent (appearance is strict, `requirements/README.md:13`) | new | new | new |

Field names for the Turnstile token and the honeypot are not specified by R05. `T` uses `turnstileToken` inside a JSON envelope (`T/src/lib/server/reservations.ts:78-85`) [C].

Responses fixed by R05: `200 { id }` on success (`R05:24`); `400` with a field error keyed `salida` (`R05:25`); `403` on an invalid Turnstile token (`R05:26`); `200` with no side effects when the honeypot is filled (`R05:27`). Then the client navigates to `/[lang]/gracias?id=<id>` (`R05:21`). The form keeps what was typed and shows the error inline (`R05:19, 30`).

Gaps between today's forms and that contract (each needs a design decision; none is answered by the requirements; all are tracked in section 10):

| Gap | Evidence |
|---|---|
| `origen` is absent on forms H and R; the values `inicio`, `reservar`, `propuesta` do not exist in any markup today. `InquiryForm` has to take `origen` as a prop | `index.html:378-387`, `reservar.html:52-61` |
| `idioma`, the Turnstile token and the honeypot have no current field | all four forms |
| Home `huespedes` may be empty and has no max; reservar caps at 16, experiences at 24; the API range is 1 to 24. UI maxima can stay as they are for parity (`R01:23`) | `index.html:382`, `reservar.html:56`, `experiencias-*.html:118` |
| `paquete` wire value is the Spanish label. With four languages the stored value must be a stable key or the localized label. The pre-selection contract (`data-pick-pkg` equals option value) must survive: `R05:29` asserts the select shows "Pinturas rupestres" on `/es/` | `experiencias-*.html:116`, `main.js:62-63` |
| The proposal has no form; "Confirmar propuesta" is a link to `reservar.html`. `R07:16` says "clic en Confirmar propuesta y enviar", so some form surface has to appear, and under strict appearance its placement needs an explicit decision | `propuesta-privada.html:61` |
| R05 names "Turnstile invisible" (`R05:19`); the reference widget in `T` renders a visible box (`T/src/components/site/reservar/Turnstile.tsx:97`) | section 7 |

### 4.4 Target data stores (D1)

`solicitudes` (`R05:11, 16`): `id, creado_en, origen, idioma, nombre, correo, telefono, llegada, salida, huespedes, paquete, propuesta_slug, mensaje, estado` (`nueva` default, `respondida`, `confirmada`, `descartada`) plus `correo_error`. Mapping from current query keys to columns is one to one for `nombre, correo, telefono, llegada, salida, huespedes, paquete, mensaje, origen`; `idioma`, `propuesta_slug`, `id`, `creado_en`, `estado`, `correo_error` are new.

`propuestas` (`R07:8`): `id, slug (nanoid of 20+ characters), idioma, grupo, fechas, personas, noches, itinerario (days with title and text), conceptos (concept + amount + currency), total, incluye, no_incluye, vigente_hasta, creado_en, actualizado_en, activa`. They map onto the placeholders of the static template: `[nombre del grupo]` (`propuesta-privada.html:31`); fechas, personas, noches, válida hasta (`:34-37`); itinerary days (`:46`); price rows and total (`:54-55`); incluye / no incluye (`:59-60`) [C].

`solicitudes.propuesta_slug` references `propuestas.slug` [B].

Access matrix. All readers and writers are inside the single Worker; no second codebase shares the database.

| Component | `solicitudes` | `propuestas` |
|---|---|---|
| `POST /api/solicitud` | INSERT; then UPDATE `correo_error` | INFERRED [C]: may need a read to validate `propuesta_slug` |
| `/[lang]/gracias?id=` | SELECT by id: name, dates, guests only (`R05:21`) | none |
| `/panel` list and `/panel/solicitudes/<id>` | SELECT with filters by `estado` and `origen`, order by date, pagination; UPDATE `estado` (`R06:6-7`) | INSERT, UPDATE, duplicate, deactivate (`R07:9`) |
| `/[lang]/p/[slug]` | none directly; its "Confirmar propuesta" goes through TB-1 (`R07:12`) | SELECT by slug; expired or inactive renders without prices (`R07:11, 17`) |
| Migrations | Drizzle (`R05:11`), applied locally with `wrangler d1 migrations apply --local` (`00-contexto.md:26`) | same |

### 4.5 Target emails

Owner notice to `OWNER_EMAIL` with all fields plus `origen` and `idioma`, `reply_to` the guest, and a link to `/panel/solicitudes/<id>` (`R05:13`). Guest confirmation in the guest's language, simple HTML in the postcard tone (isotipo, ivory/sand) with "Confirmamos disponibilidad personalmente", no prices (`R05:14`; `R05:31` asserts English subject and body on `/en/reservar`). Sender from `FROM_EMAIL` plus `FROM_NAME` (`R05:15`). A failed send keeps the row and records `correo_error` (`R05:16`).

The owner email is the one place the public flow hands a URL into the protected area (`/panel/solicitudes/<id>`). The link must be absolute, so the handler needs the site origin; no variable for the site origin is listed in `R05:15` (OQ-17).

The guest email is a second consumer of the site origin (TB-19). `R05:14` requires it to carry the isotipo. An email's HTML cannot use a relative path, so the image is an absolute URL on the Worker's asset origin, fetched by the recipient's mail client at reading time, with no auth and from outside the site. Two consequences: the email template needs the same site origin as the owner link, and the asset path it points at becomes a public contract that must stay stable after the email is sent (a renamed or removed file breaks the image in mail already delivered). The precedent in `T` is exactly this shape: `T/src/lib/server/email-templates.ts:112` has `<img src="${SITE}/icon-512.png" …>` with `SITE` hard-coded at `:27`. Which file the email points at (`/assets/img/isotipo.png` kept under `/public` by `R01:13`, or one of the R04 icon files) is not fixed by the requirements (OQ-17).

Sender domain (TB-18). `FROM_EMAIL` (`R05:15`) is an address on a domain that `R08:11` requires to be registered in Resend, with the SPF, DKIM and DMARC records Resend asks for added in Cloudflare DNS. That registration is done outside the repo and is a precondition of both sends; the domain is not known here (P-02). See sections 8.2 and 9.2.

### 4.6 Target postcard read

The server reads "nombre, fechas, huéspedes" by id (`R05:21`). Mapping from today's `data-q` spans: `nombre` (`gracias.html:44, 57`), `llegada` / `salida` (`:59`), `huespedes` (`:60`) are covered; `correo` and `telefono` (`:58`) are on today's postcard and are NOT in R05's list (OQ-2). `data-today` (`gracias.html:55`) is the visitor's clock in `es-MX` today; in the target the natural source is `creado_en`, formatted per language (OQ-18).

### 4.7 Target auth across boundaries

| Flow | Issuer | Carried as | Verified by |
|---|---|---|---|
| Turnstile | widget in the browser (site key `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `R05:15`) | field in the POST body | Worker calls `siteverify` with `TURNSTILE_SECRET`, before any effect (`R05:10`) |
| Resend | none | `Authorization: Bearer RESEND_API_KEY` | Resend. The `from` address (`FROM_EMAIL`, `R05:15`) must belong to the sending domain registered in Resend with its SPF, DKIM and DMARC records in Cloudflare DNS, configured outside the repo (`R08:11`; TB-18) |
| Access | Cloudflare Access at the edge, configured outside the repo (`R08:10`) | header `Cf-Access-Jwt-Assertion` | Worker, on every `/panel` request and endpoint, against the configured team domain and AUD (`R06:5`). Dev: `ACCESS_DEV_BYPASS=1`, inert in production (`00-contexto.md:29`; `R06:5`) |
| Public private-pages | none | unguessable slug (nanoid 20+, `R07:8`) / `id` in the URL | lookup in D1; `noindex`, out of the sitemap (`R02:15, 22`; `R07:10, 18`) |
| Public site and `/api/solicitud` | none | no auth | the only gate is Turnstile plus honeypot [C] |

Access flow: browser, Access login at the edge, Access adds the signed JWT header, Worker checks signature, `aud`, issuer and expiry, handler. Verification needs the team's public signing keys, fetched by the Worker from the team domain's certs endpoint. UNTRACED: that URL, the algorithm, the claim checks and the environment variable names for team domain and AUD are not in the requirements or in either repository; they have to come from Cloudflare's documentation during design.

## 5. Per-pair integration (target)

One Worker serves everything; there is no service-to-service hop inside the system.

### 5.1 Browser to Worker: inquiry submission

- Protocol: HTTPS, `fetch` POST (`R05:19` fixes only "envío con `fetch`"). Endpoint `app/api/solicitud/route.ts` or a Server Action (`R05:8`).
- Request body encoding: not specified by any requirement line. `R05:8-10` fix the endpoint, the fields and the anti-spam rules, and `R05:24-27` fix the status codes and the `{ id }` response, but none names the request content type; JSON and `FormData` both satisfy R05. JSON is the precedent in `T`, not a requirement: the client sends `Content-Type: application/json` with `JSON.stringify` (`T/src/components/site/ReservationWizard.tsx:345-355`) and the server parses a JSON envelope (`T/src/lib/server/reservations.ts:78-85, 175-180`). Choosing it is a design decision (OQ-12), as for the token and honeypot field names in section 4.3.
- Payload: section 4.3. Responses: `200 {id}`, `400` with field errors, `403`, honeypot `200`.
- Auth: none; Turnstile token plus honeypot.
- Failure modes: section 9.2.

### 5.2 Browser to Worker: pages

- `/[lang]/…` pages rendered on the server (`00-contexto.md:18`); `/` redirected by middleware (`R02:9`).
- `/[lang]/gracias?id=<id>`: unauthenticated server read of one `solicitudes` row (name, dates, guests).
- `/[lang]/p/[slug]`: unauthenticated server read of one `propuestas` row; 404 for an unknown slug; no amounts in the HTML when expired or inactive (`R07:11, 17`).
- `/panel`, `/panel/solicitudes/<id>` and their endpoints: behind Access; not language-prefixed, so the R02 middleware must not redirect them [A].
- `/favicon.ico`, `/apple-icon.png`, `/manifest.webmanifest` and the other R04 icon files (TB-17): public, unauthenticated, root-level and not language-prefixed; the first three must answer 200 (`R04:9`). INFERRED: the R02 middleware must not redirect them either.
- `/assets/img/…` is also fetched from outside a browser page: the guest email's isotipo image is requested by the recipient's mail client (TB-19, section 4.5).

### 5.3 Browser to Turnstile

- Script from `https://challenges.cloudflare.com/turnstile/v0/api.js` (`T/src/components/site/reservar/Turnstile.tsx:19` uses `?render=explicit`); the token is posted with the form.
- Site key from `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (`R05:15`). Dev test keys in `00-contexto.md:27`.
- Tokens are single use, so a reset after a failed submit is needed for R05's "error en línea sin perder lo escrito" [A].

### 5.4 Worker to Turnstile

- `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` with `secret` and `response`, before any effect (`R05:10`). Failure means 403.

### 5.5 Worker to D1

- Binding, not a network address. Tables and access matrix: section 4.4. Drizzle ORM and Drizzle migrations (`00-contexto.md:20`; `R05:11`).

### 5.6 Worker to Resend

- `fetch` to `https://api.resend.com/emails`, no SDK (`00-contexto.md:22`), secret `RESEND_API_KEY`, two sends per accepted inquiry (section 4.5).
- Precondition outside the repo (TB-18): the sending domain is registered in Resend and the SPF, DKIM and DMARC records Resend asks for are added in Cloudflare DNS (`R08:11`). `FROM_EMAIL` (`R05:15`) depends on that domain. The record values come from Resend at registration time and the domain is client-pending, so neither is in the requirements or in either repository.
- Failure mode specific to this precondition: section 9.2, row "Sender domain not registered or not verified".
- Related inbound boundary: the guest email's isotipo image points back at the site (TB-19).

### 5.7 Cloudflare Access to Worker

- Section 4.7. Outbound from the Worker: a fetch of the Access key set (UNTRACED mechanics).

## 6. Contracts and schemas catalog

| Contract | Where defined | Where consumed | Status |
|---|---|---|---|
| Query-string keys `nombre, correo, telefono, huespedes, llegada, salida, mensaje, paquete, origen` | form `name` attributes: `index.html:379-385`, `reservar.html:53-59`, `experiencias-*.html:115-123` | `data-q` spans `gracias.html:44, 57-60` through `main.js:96-97` | current; implicit; superseded by R05 |
| `data-pick-pkg` equals `<option>` text | `experiencias-*.html:88, 95, 102` and `:116` | `main.js:60-68` | current; implicit |
| Stepper `data-min` / `data-max` / `data-step` | `reservar.html:56`, `experiencias-*.html:118` | `main.js:48-57` | current; implicit |
| `data-share` / `data-title` / `data-print` | `index.html:348, 352, 356, 360`; `gracias.html:66-67` | `main.js:71-79` | current; implicit |
| Anchor ids | `index.html` ids (section 2.2); `#solicitar` | hrefs in the chrome; `main.js:65` | current; implicit |
| `robots.txt` | `robots.txt:1-3` | crawlers | current; replaced by Next robots plus per-page noindex |
| Contract files (OpenAPI, proto, shared types) | none | none | none today |
| Inquiry request schema (Zod) | to be written; one schema should be the single contract shared by `InquiryForm` and the route [B]. `T` shares `orderSchema` between browser and server (`T/src/lib/server/README.md`, row `reservations.ts`, as cited by draft B; not re-read by the synthesizer) | `InquiryForm`, `/api/solicitud` | target; not built |
| `solicitudes`, `propuestas` (Drizzle schema plus migrations) | to be written (`R05:11`, `R07:8`) | section 4.4 | target; not built |
| Error envelope `{ error: "validation", fields: {...} }` | precedent `T/src/lib/server/reservations.ts:74-76` | client form | target; reusable shape; `fields` is what `R05:25` needs (`salida`) |
| i18n dictionaries `src/i18n/{es,en,fr,de}.json` with identical key sets | `R02:10, 21` | every component; guest email copy | target; not built |
| Web manifest (`/manifest.webmanifest`, `theme_color` `#E7D2C3`) and icon files (`favicon.ico`, `icon.png`, `apple-icon.png`, 192 / 512 px) | to be written with Next's metadata file conventions (`R04:5`) | browsers and OS installers; the `R04:9` check | target; not built. Today: one icon link and one `theme-color` meta per page (section 2.9) |
| Public path of the isotipo image used by the guest email | to be decided (OQ-17) | mail clients, after delivery (TB-19) | target; not built; implicit contract, must stay stable |

## 7. Reuse-fit table for the `T` (tribumarina) reference modules

Categories: as-is, extend, pattern-only, no counterpart (build new, which needs a Reuse Decision under P-R4). Stack match read from `T/package.json:20, 27, 33, 53`: `@opennextjs/cloudflare 1.20.16`, `next 16.4.5`, `zod ^3.25.76`, `wrangler 4.159.0`, plus Playwright and Vitest; the decision log takes versions from this reference. The synthesizer read `T/package.json` in full: `drizzle`, `nanoid` and `jose` are not among its dependencies.

| Concern | `T` file:line | Fit | Why, and what differs |
|---|---|---|---|
| Turnstile server check | `T/src/lib/server/turnstile.ts:1-23` (`verifyTurnstile(fetchFn, secret, token, remoteip)`, `SITEVERIFY_URL` at `:2`) | as-is | Pure, dependency-free, no project imports. Fails closed: empty token `:10`, non-2xx `:17`, exception `:20-22`. Call site and 403 at `T/src/lib/server/reservations.ts:201-202` (passes `cf-connecting-ip`). Only the secret's name differs (OQ-6) |
| Turnstile client widget | `T/src/components/site/reservar/Turnstile.tsx:1-98`: script URL `:19`, test site key `:21`, single lazy load `:23-38`, `siteKeyForHost` `:45-49`, render with token / expiry / error callbacks `:69-88`, reset signal `:90-95` | extend | Renders a visible box with a Tailwind class (`min-h-[65px]`, `:97`); this project has no Tailwind and R05 asks for an invisible widget (`R05:19`). `locale` is typed to `T`'s `Locale`, which is `es`/`en` (`T/src/i18n/config.ts:11`). The reset logic is the part R05 needs |
| Site key selection | `T/src/components/site/reservar/Turnstile.tsx:45-49`; keys in content `T/src/content/site.ts:23-26` | pattern-only | Chooses the key from the hostname at runtime; R05 names an environment variable (`R05:15`). Relevant to OQ-8 |
| Runtime per-environment config endpoint | `T/src/app/api/config/route.ts:1-16` (comment `:4` "GET /api/config — per-environment flags for the static pages"; `dynamic = "force-dynamic"` `:5`; `getCloudflareContext({ async: true })` `:10`; 503 `unavailable` when there is no context `:11-13`; `handleConfig(env)` `:15`); `T/src/lib/server/payments.ts:263-266` (`handleConfig`, comment "what the static pages cannot know at build time"; answers 200 with `{ payments, testMode }` computed from `env`); consumer `T/src/components/site/ReservationWizard.tsx:93-109` (comment `:93`; `fetch("/api/config")` in an effect `:100`; a non-ok answer or a rejected fetch leaves the defaults `{ payments: false, testMode: false }`, `:94, 101-105`) | pattern-only | `T`'s second mechanism for a value a statically built page cannot know at build time, next to the hostname switch in the row above: a Worker route reads the environment at request time and the client fetches it. The route wrapper has the same shape as the row "Route wrapper"; the body is specific to `T` (it returns Stripe payment flags, which have no place in R01 to R08), so only the mechanism carries over. It would let one build serve `preview` and `production` with a site key held as a runtime Worker var. What differs: R05 names the build-time variable `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (`R05:15`), and the widget could not render until that extra request answers. Relevant to OQ-8 |
| Resend send | `T/src/lib/server/resend.ts:1-38` (`sendEmail(fetchFn, apiKey, email)`; payload `:20-27`: `from`, `to[]`, `reply_to`, `subject`, `html`, `text`) | extend | Matches "fetch, sin SDK". Returns only `boolean` (`:14`) and logs the error body (`:29-31`), so the caller cannot store the reason; `correo_error` (`R05:16`) needs it returned |
| Resend dry run without a key | `T/src/lib/server/resend.ts:15`; `T/.dev.vars.example:8-9` | extend | This is the `mock_testing_authorized` path (`00-contexto.md:28`, P-07). It returns before calling `fetchFn`, so it records no call, while `R05:24` wants "2 llamadas registradas" in that mode (OQ-16) |
| Two sends, then persist the outcome | `T/src/lib/server/reservations.ts:287-303` | pattern-only | Map the stored flags to `correo_error`. Email failure does not fail the request |
| HTML escaping | `T/src/lib/server/email-templates.ts:18-25` (`escapeHtml`) | as-is | Self-contained; every guest value goes into HTML |
| Email layout, plain-text part, owner and customer mails | `T/src/lib/server/email-templates.ts:58` (`layout`), `:129` (`plain`), `:156-194` (`ownerEmail`, `replyTo: req.customer.email` at `:189`), `:196-223` (per-locale copy table), `:226-250` (`customerEmail`) | pattern-only | Depends on `T`'s `Order` type, brand colours (`:28`), hard-coded site URL (`:27`) and two locales. Target: ivory/sand, four languages, strings from `src/i18n/*.json`, no prices. The layout header loads the brand image from the site by absolute URL (`:112`, `<img src="${SITE}/icon-512.png" …>`): the same image dependency the guest email of `R05:14` creates (TB-19) |
| Sender configuration | `T/src/content/site.ts:18-22` (`from` as one string, `ownerTo`, `replyTo` in content) | pattern-only | R05 uses `FROM_EMAIL` / `FROM_NAME` variables (`R05:15`). Guidance from draft C: follow R05's names with `T`'s mechanism; `00-contexto.md:35` asks to replicate `T`'s Resend configuration pattern |
| `OWNER_EMAIL` as a wrangler var per environment | `T/wrangler.jsonc:28-33`, `:52-56` | as-is | |
| Route wrapper | `T/src/app/api/reservas/route.ts:1-19` (`dynamic = "force-dynamic"` `:6`, `getCloudflareContext({ async: true })` `:13`, 503 when there is no context `:14-17`, injected `fetch` `:18`) | as-is (shape) | Path becomes `app/api/solicitud/route.ts`; `R05:8` names the same accessor |
| Handler pipeline order | `T/src/lib/server/reservations.ts:166-320` (`handleReservation`): method `:169`, same-origin `:170`, size cap `:171-173`, JSON parse `:175-180`, Zod `:181-187`, binding and secret check `:198-199`, Turnstile `:201-202`, store `:229-250`, emails `:287-296`, flags `:299-303` | pattern-only | The order of operations is the one R05 needs; the body (orders, folio, items, Stripe `:190-196`, `:252-285`, raw SQL) does not apply. It answers `201` with `{ folio, status, customerEmailSent }` (`:314-319`) where R05 specifies `200 { id }`; it requires an `idempotencyKey` (`:81`) R05 does not mention; it accepts only `es`/`en` (`:82`); it has no honeypot (draft B's search of `T/src`, `T/public` and config for `honeypot` found nothing) |
| Dependency injection for effects | `T/src/lib/server/reservations.ts:54-60` (`IntakeDeps`) | pattern-only | What lets the handler be tested with real SQLite and a recorded `fetch`; also the style to use for the Access key fetch |
| Same-origin guard | `T/src/lib/server/reservations.ts:98-106` (`sameOrigin`) | as-is | Self-contained |
| Body size cap | `T/src/lib/server/reservations.ts:62` (`MAX_BODY_BYTES`), `:171-173` | as-is | |
| JSON reply helper with `no-store` and `X-Robots-Tag: noindex` | `T/src/lib/server/reservations.ts:87-96` (`json`) | extend | Typed to `T`'s `IntakeSuccess | IntakeError`; retype for `{ id }` |
| Error vocabulary | `T/src/lib/server/reservations.ts:74-76` (`validation` with `fields`, `origin`, `too_large`, `invalid_json`, `turnstile`, `unavailable`, `storage`, `method`) | as-is (shape) | |
| Field errors from Zod | `T/src/lib/booking/schema.ts:201-203` (`errorCode`), `:209-216` (`fieldErrors`), `:52` (`LIMITS`), `:69-73` (`isIsoDate`) | pattern-only | The schema is `T`'s order model; `fieldErrors` depends on `T`'s closed code set |
| Client submit | `T/src/components/site/ReservationWizard.tsx:334-399`: idempotency key `:342`, JSON `fetch` with token and locale `:345-355`, map `fields` back to inputs `:376-395`, reset Turnstile on 403 `:396-399` | pattern-only | That component is a multi-step cart wizard; `InquiryForm` is a single form with fixed markup |
| Idempotency against double submit | `T/src/components/site/ReservationWizard.tsx:342`; `T/src/lib/server/reservations.ts:81, 204-223` | pattern-only | Optional hardening; not a stated requirement (OQ-13) |
| D1 binding declaration | `T/wrangler.jsonc:19-26` (`binding: "DB"`, `migrations_dir`), repeated per environment at `:44-51` | as-is | |
| Binding typing | `T/cloudflare-env.d.ts:7-18` (global `CloudflareEnv`, all members optional) | extend | `DB` is typed as `T`'s `D1Like` (`:5, 9`); `TURNSTILE_SECRET_KEY` at `:13` |
| D1 data access and migrations | `T/src/lib/server/d1.ts:1-13` (`D1Like`), `:46-57` hand-written SQL, `:98-102` (`isUniqueViolation`), `:122-125` (`changes`); `T/migrations/0001_reservation_requests.sql` | no counterpart for Drizzle: build new | `T` uses raw prepared statements and plain `.sql` migrations; R05 mandates Drizzle ORM and Drizzle migrations. Only the idea "email outcome stored on the row after the insert" carries over (`d1.ts:56-57`, `reservations.ts:299-303`) |
| Test database | `T/src/test/sqlite-d1.ts:1-47` (real SQLite behind `D1Like`, the repo's migrations applied) | pattern-only (conditional) | Fits P-07, but implements `D1Like`, not Drizzle's D1 driver. Useful only if a `D1Like`-shaped seam is kept (OQ-14) |
| Local migrations command | `T/src/lib/server/README.md:25-27` (as cited by draft A); `T/playwright.worker.config.ts:20` | as-is | Matches `00-contexto.md:26` |
| Unguessable token | `T/src/lib/server/stripe.ts:114-119` (`randomToken(length = 24)`, Web Crypto, 24 URL-safe characters) | as-is | Satisfies "20+". R07 says "nanoid"; `nanoid` is not a `T` dependency. Whether to use it is a design decision |
| `cryptoRandomInt` | `T/src/lib/server/folio.ts:7-11` | as-is (only if needed) | Generic Web Crypto helper; `randomToken` does not use it. `makeFolio` (`:14-19`) is not applicable |
| Token-gated read | `T/src/app/api/reservas/estado/route.ts:1-15` (as cited by draft B); `T/src/lib/server/payments.ts:174-200` (`handlePaymentStatus`; token check at `:181`) | pattern-only | Closest analogue to the postcard read; R05 reads in a Server Component, not through an API. Draft A describes the comparison as constant-style |
| Access JWT verification | none | no counterpart: build new | Explorer searches for `Cf-Access`, `cf-access`, `jose`, `jwks` over `T/src`, `T/public`, `T/wrangler.jsonc`, `T/package.json`, `T/next.config.ts` returned nothing; `T/package.json` lists no JWT library. From `T` only two things apply: the injected-`fetch` style and `SITE_ENV` |
| Environment switch | `T/wrangler.jsonc:29, 53` (`SITE_ENV`) | as-is | The switch that can make `ACCESS_DEV_BYPASS` inert in production [A] |
| Fonts | `T/src/app/[locale]/layout.tsx:4, 15-27` (`next/font/google`, self-hosted at build) | pattern-only | Four families instead of two (`R01:12`) |
| i18n helpers | `T/src/i18n/config.ts:11-48`: `locales` `:11`, `isLocale` `:14-16`, `getDictionary` `:25-27`, `localizedHref` `:30-35`, `stripLocale` `:38-42`, `switchLocaleHref` `:45-48` | pattern-only | Written for two locales with an unprefixed default; the target has four, all prefixed, and JSON dictionaries (`T`'s are `.ts`). `switchLocaleHref` matches the rule "same page in the other language" (`R02:13`) |
| Locale routing mechanism | `T/next.config.ts:3-4, 18-19, 36-46` (Spanish unprefixed through rewrites, `/es` redirected away, no middleware) | no counterpart: build new | The opposite of `R02:8-9, 18`. No `middleware.*` or `proxy.*` file exists at `T/` root or under `T/src/` (synthesizer Glob; every match was under `node_modules`) |
| SEO: sitemap, URL helpers, page metadata builder | `T/src/app/sitemap.ts:1-17`, `T/src/lib/seo/urls.ts:26-30, 32-35` (`absoluteUrl`, `languageAlternates`), `T/src/lib/seo/metadata.ts:13-51` (`pageMetadata`) | pattern-only | Draft B rated this "extend" with the note "5 hreflang values instead of 3"; the synthesizer's re-read changes the verdict (K-17). These modules are built on the same two-locale, unprefixed-default code that K-10 already rates pattern-only, and on `T`'s content: `urls.ts:2` imports `localizedHref` from `@/i18n/config` and `:27` delegates `absoluteUrl` to it; `:5` hard-codes `SITE_URL = "https://tribumarina.com"`; `:7-23` is `T`'s own page list; `:32-35` `languageAlternates` has the closed return type `Record<"es-MX" \| "en" \| "x-default", string>` and names the two locales. `metadata.ts:33` builds `og:image` from `T`'s `/og/` naming scheme (`ogImagePath`, `urls.ts:38-40`), `:41` hard-codes `siteName: "Tribu Marina"`, `:42-43` switch on `es`/`en` only. `sitemap.ts:10-11` iterates `allPages()` and `T`'s two-entry `locales`. What carries over is the shape: one builder that emits canonical, hreflang alternates, Open Graph and an optional `noindex` (`metadata.ts:37, 49`), and a sitemap that maps pages by locales with `alternates.languages` (`sitemap.ts:10-16`). The target needs 5 hreflang values (`R02:14`), four prefixed locales, per-page `og:image` from `/assets/img` (`R04:6`) |
| SEO: static `robots.txt` | `T/public/robots.txt:1-19` | not applicable | A static file with per-crawler blocks and `T`'s sitemap URL hard-coded at `:19`. The run decision (decision log, entry "robots.txt lists propuesta-privada.html") replaces `robots.txt` with Next robots plus per-page noindex, so there is no file to copy and edit |
| Icons | `T/public/favicon.ico`, `T/public/apple-touch-icon.png`, `T/public/icon-512.png` (synthesizer directory listing of `T/public`) | pattern-only | Static files under `public`, with `T`'s brand artwork. `R04:5` asks for Next's metadata file conventions and for files generated from `isotipo.png`; `R04:9` checks `/apple-icon.png`, whereas `T`'s file is named `apple-touch-icon.png`. The listing of `T/public` shows no manifest file, and a Glob of `T/src/app` for `icon*`, `apple-icon*`, `favicon*`, `manifest*` matched nothing, so `T` gives no precedent for the manifest or for the file conventions (a listing and a Glob show what was not found where the synthesizer looked, nothing more). How `T` links these files into its `<head>` was not read. `icon-512.png` is also the image `T`'s emails load (`T/src/lib/server/email-templates.ts:112`) |
| `X-Robots-Tag` on `/api` and on non-canonical hosts | `T/next.config.ts:26-35` | extend | Add `/panel`, `gracias`, `p/*` |
| Images | `T/next.config.ts:6` (`images.unoptimized`) | as-is | Relevant to pixel parity |
| Cache headers | `T/public/_headers:1-15` (a year for `/_next/static/*`, a week for fixed-name media) | extend | Target paths are `/assets/img`, `/assets/video` (`R01:13-14`) |
| Security headers (CSP, `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy`) | none | no counterpart: build new | Explorer searches over `T/src`, `T/public`, `T/wrangler.jsonc`, `T/package.json`, `T/next.config.ts` found none; `T/next.config.ts` sets only `X-Robots-Tag`. Needed for `R08:6` |
| OpenNext entry and assets binding | `T/wrangler.jsonc:4` (`main: .open-next/worker.js`), `:7-10` (`ASSETS`); `T/open-next.config.ts:1-3` | as-is | |
| Compatibility flags | `T/wrangler.jsonc:6` (`nodejs_compat`, `global_fetch_strictly_public`, `no_handle_cross_request_promise_resolution`) | as-is | |
| Environments | `T/wrangler.jsonc:39-58` (top-level production plus `env.dev` with its own name, D1 and vars; `d1_databases` and `vars` are repeated inside the environment, not inherited) | extend | R08 names `preview` and `production` and an R2 binding prepared (`R08:5`); `T` has no R2 |
| Custom domain | `T/wrangler.jsonc:13-16` | pattern-only | The domain is not known here (P-02). This row covers the Worker route only, the "conectar el dominio" step of `R08:13`. The mail-domain records of `R08:11` (Resend registration, SPF, DKIM, DMARC in Cloudflare DNS) live outside any repo file; none of the three drafts cites a `T` file for them (TB-18) |
| Scripts | `T/package.json:15-16` (`cf:build`, `cf:preview`) | extend | R08 asks for scripts named `preview` and `deploy` (`R08:5`) |
| Dev secrets file | `T/.dev.vars.example:1-14` (Turnstile always-pass secret `:6`, Resend key left unset `:8-9`) | extend | Rename the secret; same values as `00-contexto.md:27` |
| Worker e2e against the real runtime | `T/playwright.worker.config.ts:1-26` (build, `d1 migrations apply --local`, `wrangler dev --var TURNSTILE_SECRET_KEY:<test secret>`, `:18-25`); `T/e2e-worker/submit.spec.ts:10-16` (`wrangler d1 execute --local --json` to assert rows) | extend | Matches `R08:17` and P-07 (real backend, only email skipped). Database and variable names change |
| Honeypot | none | no counterpart: build new | |
| Folio, payments, Stripe | `T/src/lib/server/folio.ts:14-19`, `payments.ts`, `stripe.ts` (other than `randomToken`) | not applicable | No folio or payment in R01 to R08 |

`T` also has `docs/INTEGRATION_MAP.md`; no explorer read it and nothing here relies on it [C].

## 8. Deployment topology

### 8.1 Today

No build and no deployment configuration in the repository. `README.md:5` says the folder can be opened directly or published as-is on any static host. Discovery between pages is just relative URLs. `robots.txt` is the only crawler-facing file. No domain is recorded anywhere.

### 8.2 Target

```
Browser ──HTTPS──> Cloudflare edge
                     ├─ Cloudflare Access policy (only for /panel; configured outside the repo, R08:10)
                     └─ one Worker (Next.js via @opennextjs/cloudflare)
                          ├─ assets binding: static files, /assets/img, /assets/video
                          ├─ D1 binding: solicitudes, propuestas
                          ├─ R2 binding: prepared, unused (00-contexto.md:20)
                          ├─ fetch -> challenges.cloudflare.com/turnstile/v0/siteverify
                          ├─ fetch -> api.resend.com/emails
                          └─ fetch -> Access key set of the team domain (UNTRACED mechanics)
Browser ──HTTPS──> challenges.cloudflare.com (Turnstile script and frame)

Configured outside the repo (no file in the workspace carries it):
  Cloudflare Access application for /panel, with the authorised emails      (R08:10)  -> TB-7
  Turnstile widget (site key and secret)                                    (R08:9)   -> TB-3
  Resend: sending domain registered                                         (R08:11)  -> TB-5, TB-18
  Cloudflare DNS: SPF, DKIM and DMARC records that Resend asks for          (R08:11)  -> TB-5, TB-18
  Site domain connected to the Worker                                       (R08:13)  -> TB-16, TB-18

Guest's mail client ──HTTPS──> Worker assets (isotipo image in the guest email, R05:14) -> TB-19
Resend ──mail──> owner (OWNER_EMAIL) and guest; receiving servers check SPF / DKIM / DMARC in Cloudflare DNS
```

- Out-of-repo dependency of TB-5 (TB-18). `R08:11` requires registering the domain in Resend and adding in Cloudflare DNS the SPF, DKIM and DMARC records Resend asks for; `R08:13` requires connecting the domain. `FROM_EMAIL` (`R05:15`) is an address on that domain, so both emails of section 4.5 depend on a step that no deploy of the repo performs. `metadataBase` (`R04:6`) and every absolute URL (canonical, hreflang, `og:image`, the owner link, the guest email image) depend on the connected site domain. The domain is client-pending (P-02); whether the sending domain is the site domain or a subdomain of it is not stated (OQ-28).
- The README section "Puesta en marcha en Cloudflare" (`R08:7-13`) is where these steps must be documented: D1 and migrations (`R08:8`), Turnstile widget (`R08:9`), Access (`R08:10`), Resend domain and DNS records (`R08:11`), secrets and variables (`R08:12`), domain (`R08:13`); `R08:19` requires that a person without context can follow them.

- No service-to-service discovery exists: D1 is reached through a binding; Turnstile and Resend through fixed public URLs (`T/src/lib/server/turnstile.ts:2`, `T/src/lib/server/resend.ts:3`).
- Environments: `preview` and `production` (`R08:5`).
- Configuration channels: non-secret `vars` in `wrangler.jsonc`; secrets with `wrangler secret put` (`R08:12`); local values in `.dev.vars`; `NEXT_PUBLIC_*` values are part of the client bundle; and three channels outside the repo: the Cloudflare Access application (`R08:10`), the Resend dashboard for the sending domain (`R08:11`), and Cloudflare DNS for the SPF, DKIM and DMARC records and for the site domain (`R08:11, 13`).
- Configuration names the target introduces: vars `OWNER_EMAIL`, `FROM_EMAIL`, `FROM_NAME`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; secrets `RESEND_API_KEY`, `TURNSTILE_SECRET` (`R05:12, 15`); Access team domain and AUD (names not fixed by the requirements); `ACCESS_DEV_BYPASS` (`00-contexto.md:29`).
- Dev and test: local D1 through wrangler/miniflare, Turnstile test keys, Resend test key sending to `delivered@resend.dev`, Access bypass variable (`00-contexto.md:25-29`). `npm run preview` must bring the site up with OpenNext plus wrangler locally and the full Playwright suite must pass against it (`R08:17`).

## 9. Failure modes

### 9.1 Current failure propagation

| Failure | What the visitor sees | Evidence |
|---|---|---|
| `hero.mp4` missing (the current state) | poster image | `index.html:27`; `assets/video/LEEME.txt:2` |
| Google Fonts unreachable | text renders in the fallback stacks (`system-ui`, `sans-serif`, `ui-monospace` / `monospace`, `cursive`) thanks to `display=swap`; layout shifts; no functional loss | `styles.css:4, 9, 13, 14` |
| `main.js` fails, is blocked, or JS is disabled | forms still submit (native GET; steppers stay at 2); `gracias.html` shows only bracket placeholders; carousels, tabs, menu, share and print are inert | `main.js` is the only script, `defer`, line 16 of each page |
| Same, on the home postcards | the four postcards stay invisible: `class="post reveal"` is hard-coded at `index.html:345, 349, 353, 357` and `.reveal` is `opacity:0` (`styles.css:161`) until script adds `.in` (`main.js:104-107`). Only `prefers-reduced-motion` un-hides them without script (`styles.css:165`). Every other revealed element gets `.reveal` from script (`main.js:102-103`) and is therefore safe | see section 11, K-1 |
| Query param missing or empty | the bracket placeholder stays | `main.js:97` |
| No `navigator.share` and no clipboard | "Compartir" does nothing, silently | `main.js:75-76`, no final `else` |
| Share sheet rejected | swallowed | `main.js:75` |
| Clipboard write rejected | unhandled promise; the text still changes to `Enlace copiado` | `main.js:76` |

### 9.2 Target failure propagation

| Failure | Required behaviour | Reference behaviour in `T` |
|---|---|---|
| Validation fails | 400 with field errors; inline error; typed values kept; nothing in D1 (`R05:19, 25, 30`) | `T/src/lib/server/reservations.ts:182, 187` |
| Turnstile token missing or invalid, or `siteverify` unreachable | 403; nothing in D1; no email (`R05:26`) | `verifyTurnstile` returns `false` on an empty token, a non-2xx and any exception (`T/src/lib/server/turnstile.ts:10, 17, 20-22`); handler answers 403 (`reservations.ts:201-202`). Consequence: an outage of `siteverify` blocks all submissions [C] |
| Honeypot filled | 200; no row; no email (`R05:10, 27`) | no equivalent |
| D1 binding or Turnstile secret missing | not specified by R05 | 503 `unavailable` before any effect (`reservations.ts:198-199`; no-context case `T/src/app/api/reservas/route.ts:14-17`). Adopting this is a design choice |
| D1 insert fails | not specified by R05 | 500 `storage` (`reservations.ts:244-247`; lookup failure `:224-227`; attempts exhausted `:250`) |
| Resend fails or key absent | row kept, `correo_error` set, guest sees the normal confirmation (`R05:16`) | send returns `false`, flags stored after the fact, response still success (`reservations.ts:287-303`) |
| Sender domain not registered or not verified in Resend, or its SPF / DKIM / DMARC records missing in Cloudflare DNS (`R08:11` not done; TB-18) | Not named by any requirement as a case of its own. If Resend refuses the send it falls under `R05:16`: the row is kept, `correo_error` is set and the guest sees the normal confirmation. It would then repeat on every submission, for both emails, and the only place it shows is `correo_error` on each row, so the owner gets no notice at all. If Resend accepts the send but the records are missing, delivery is in the hands of the receiving servers and nothing reaches the Worker. UNTRACED: how Resend answers a send from an unverified domain is not in the requirements or in either repository | `sendEmail` returns `false` on any non-2xx and logs the body (`T/src/lib/server/resend.ts:14, 29-31`); the reason is not returned to the caller (section 7, row "Resend send") |
| Guest email image cannot be fetched (site domain not connected, asset path changed after sending, or the mail client blocks remote images) (TB-19) | Not specified. The email still arrives; the isotipo of `R05:14` is missing | `T` has the same dependency (`email-templates.ts:112`) and no fallback beyond the `alt` text |
| No `RESEND_API_KEY` in tests | allowed as `mock_testing_authorized`, email only (`00-contexto.md:28`, P-07) | dry run: `if (!apiKey) return false` (`T/src/lib/server/resend.ts:15`) |
| Access JWT missing or invalid in production | 401/403 on `/panel` and its endpoints (`R06:11`) | no equivalent. A failure to fetch the keys must deny [A] |
| Proposal expired or inactive | friendly message and contact; no amounts in the HTML (`R07:11, 17`) | no equivalent |
| Unknown slug | 404 (`R07:17`) | no equivalent |
| `hero.mp4` missing | poster (`R01:14`) | n/a |
| Double click on submit | not specified by R05; without a rule it creates two rows and four emails [C] | `idempotencyKey` plus a UNIQUE column (`ReservationWizard.tsx:342`; `reservations.ts:81, 204-223`) |

### 9.3 Risks carried into design

1. `gracias?id=<id>` is a public, unauthenticated read of a row's name, dates and guest count (OQ-1).
2. The postcard today also shows `correo` and `telefono`; "Compartir" hands the postcard URL to a third party (OQ-2).
3. `data-today` and the raw ISO date format are parity-sensitive (OQ-18).
4. Home postcard reveal: a hard-coded `reveal` must not leave server-rendered content invisible before hydration; a `useReveal` port must not reproduce this for server-rendered markup (OQ-26).
5. CSP against inline styles: the current markup relies heavily on inline `style="…"` attributes (for example `index.html:29, 37, 41`; `reservar.html:35-65`), and the gallery sets `style.setProperty('--c', …)` at runtime (`main.js:43-44`), so the style policy needs care if they are ported as inline styles (OQ-19).
6. Crawler rules move: `robots.txt:2-3` names two `.html` files that no longer exist in the target; R02 asks for `noindex` plus sitemap exclusion for `gracias`, `p/*`, `panel` (`R02:15, 22`) (OQ-21).

## 10. Open Questions (open design questions)

None of these is answerable from the drafts, the requirements or the code. They are for the design phase and the Lead. OQ-1 to OQ-9 are the nine the Lead named.

| # | Question | Evidence and options surfaced by the explorers |
|---|---|---|
| OQ-1 | Unguessable `solicitud` id for `/gracias?id=`. | `R05:11, 21` do not fix the id type. With a sequential integer anyone can enumerate guest names, dates and party sizes. Options: an unguessable id, or id plus token; a random id keeps R05's URL shape. `T` solves the same shape with a token checked on read (`T/src/lib/server/payments.ts:174-181`; `T/src/lib/server/stripe.ts:114-119`). Note that the owner link `/panel/solicitudes/<id>` uses the same id |
| OQ-2 | Postal fields: parity versus privacy. Does the postcard keep the `correo` / `telefono` line, and what does "Compartir" share on gracias? | Today `gracias.html:58` prints both; `R05:21` lists only name, dates, guests. Dropping the line changes the approved postcard under strict appearance and touches the R01 pixel-parity check for gracias (`R01:17`); keeping it widens what the public read exposes and what "Compartir" (`gracias.html:67`, shares `location.href`) hands to a third party. Options named by draft C: the two spans keep placeholders, disappear, or the read returns more |
| OQ-3 | `origen` injection for `inicio`, `reservar` and `propuesta`. | Only the X forms carry a hidden `origen` (`experiencias-agua.html:115`, `experiencias-tierra.html:115`); H and R have none; the proposal has no form. `InquiryForm` must take `origen` as a prop; `idioma` comes from the route |
| OQ-4 | How "Confirmar propuesta" carries `propuesta_slug` and where name, email and dates come from. | It is a link to `reservar.html` (`propuesta-privada.html:61`). `R07:12` says it creates a solicitud with `origen = propuesta` and `propuesta_slug`; `R05:9` makes `nombre, correo, llegada, salida` mandatory; `R07:16` says "clic en Confirmar propuesta y enviar". Options: a form on the proposal page, or `/[lang]/reservar` prefilled with the slug. Placement of any new form surface needs an explicit decision under strict appearance |
| OQ-5 | Absolute asset URLs under `/[lang]/`. | `data-share="assets/img/..."` is resolved against `location.href` (`main.js:73`); download hrefs are relative (`index.html:348, 352, 356, 360`); `og:image` is relative (line 11 of each page). Under `/es/...` they must become root-absolute (`/assets/img/...`, `R01:13`) or absolute (`R04:6, 10`). The `download` attribute also requires same origin, which constrains a later move to R2 |
| OQ-6 | `TURNSTILE_SECRET` naming, and the other names that differ from `T`. | R05: `TURNSTILE_SECRET`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `FROM_EMAIL`, `FROM_NAME` (`R05:15`). `T`: `TURNSTILE_SECRET_KEY` (`T/wrangler.jsonc:27`, `T/cloudflare-env.d.ts:13`, `reservations.ts:34`), site key in content (`T/src/content/site.ts:24-26`), sender as one string (`T/src/content/site.ts:19`). Draft C recommends R05's names with `T`'s mechanism. The Access team-domain and AUD variable names are not fixed anywhere |
| OQ-7 | Access path coverage for panel APIs. | `R06:11` requires the JWT check on `/panel` "o a sus endpoints". If those endpoints live outside the path the Access application covers (for example under `/api/`), requests arrive without the header; the server check then fails closed, which is correct, but the panel would not work in production. Options: keep panel endpoints under the protected path, or cover both paths in Access. The guard must also cover Server Actions and route handlers used by the panel, not only the page. `/panel` is not language-prefixed, so the R02 middleware must not redirect it |
| OQ-8 | Build-time site key per environment. | `NEXT_PUBLIC_*` values are inlined at build time, so the site key is an input of `opennextjs-cloudflare build`, not a runtime Worker var. With `preview` and `production` sharing a build this needs a decision. `T` has two mechanisms for per-environment public values, and both are options here. (a) Hostname switch: keys hard-coded in content and chosen by hostname at runtime (`T/src/content/site.ts:24-26`; `Turnstile.tsx:45-49`); this is what `T` uses for the Turnstile site key. (b) Runtime config endpoint: a Worker route that reads the environment at request time and that the client fetches, built for exactly "what the static pages cannot know at build time" (`T/src/app/api/config/route.ts:4, 10, 15`; `T/src/lib/server/payments.ts:263-266`; consumer `T/src/components/site/ReservationWizard.tsx:93, 100`). `T` uses (b) for its Stripe flags, not for the site key, so applying it to the site key is an adaptation of the mechanism (section 7, row "Runtime per-environment config endpoint"). A third option is one build per environment with `NEXT_PUBLIC_TURNSTILE_SITE_KEY` as R05 names it (`R05:15`). Options (a) and (b) both depart from the literal variable name in `R05:15` |
| OQ-9 | Middleware on OpenNext. | The `/` redirect by `Accept-Language` (`R02:9, 18`) is new code with no precedent in `T`, which routes locales with rewrites and has no middleware or proxy file. `T` runs Next 16.4.5. UNTRACED: whether a middleware/proxy file behaves as needed on OpenNext Cloudflare at that version; check before the design commits to it. Synthesizer observation while resolving this (file existence only, contents not read): `T`'s installed Next ships both `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/middleware.md` and `.../proxy.md`, so which file convention applies at this version is part of the question |
| OQ-10 | Stored form of `paquete`: stable key or localized label. | Today the value is the Spanish label and pre-selection matches by label (`main.js:63`). Affects the panel filter and the owner email. `R05:29` asserts the select shows "Pinturas rupestres" on `/es/` |
| OQ-11 | `huespedes` bounds and the empty value from form H. | UI: H unbounded and possibly empty (`index.html:382`, placeholder `2`), R 1 to 16, X 1 to 24; API 1 to 24 (`R05:9`). Either default it or treat empty as invalid. UI maxima can stay for parity |
| OQ-12 | Honeypot response body, and gracias for an id that does not exist; field names for the token and the honeypot; request body encoding. | The request content type is not fixed by R05 (`R05:19` says only `fetch`): JSON, as in `T` (`ReservationWizard.tsx:345-355`; `reservations.ts:78-85, 175-180`), or `FormData` (section 5.1). R05 fixes 200 (`R05:27`) but not the body. If the client always navigates to `gracias?id=<id>`, a honeypot response needs a body the client can handle (indistinguishable and still navigable), and gracias must render sanely for an unknown id. Today `gracias.html` renders with placeholders when the query is empty |
| OQ-13 | Success status and idempotency. | `200 {id}` (R05) against `201` in `T` (`reservations.ts:314`): follow R05. Idempotency key against double submit is an addition R05 does not mention |
| OQ-14 | Drizzle against `T`'s raw-SQL `D1Like` layer, and the test harness. | R05 says Drizzle, which makes `T/src/lib/server/d1.ts` non-reusable and `T/src/test/sqlite-d1.ts` reusable only if a `D1Like`-shaped seam is kept |
| OQ-15 | Behaviour when D1 or a secret is unavailable, or the insert fails. | Not specified by R05. `T` answers 503 `unavailable` and 500 `storage` |
| OQ-16 | Email mock mode: "2 llamadas registradas" (`R05:24`) against `T`'s dry run, which returns before calling `fetchFn` and records nothing. | `T/src/lib/server/resend.ts:15` |
| OQ-17 | Source of the absolute base URL for the owner email's `/panel/solicitudes/<id>` link and for the guest email's isotipo image; and which public file that image is. | Two consumers, not one: the owner link (`R05:13`) and the guest email's isotipo (`R05:14`, TB-19), which a mail client fetches from the site by absolute URL. `T` does the same with `<img src="${SITE}/icon-512.png">` (`T/src/lib/server/email-templates.ts:112`). Candidates for the image: `/assets/img/isotipo.png` (kept under `/public` by `R01:13`) or an R04 icon file; whichever is chosen must keep its path after emails are sent. No site-origin variable in `R05:15`. `T` hard-codes its site URL in the email templates (`T/src/lib/server/email-templates.ts:27`) and separately derives a request origin with `new URL(req.url).origin` for another purpose (`reservations.ts:270`). `metadataBase` from `R04:6` is a candidate single source |
| OQ-18 | Postmark date source and date format on the postcard. | `data-today` is the visitor's clock in `es-MX` (`main.js:98`); the natural target source is `creado_en`, formatted per language. Both give the same day for a fresh submit except around midnight and across time zones; parity tests should pin it. Dates are raw ISO today; formatting them per language is a visible change, leaving them raw is parity |
| OQ-19 | Invisible Turnstile and the CSP. | R05 wants an invisible widget; `T`'s is visible. The CSP of `R08:6` must allow `https://challenges.cloudflare.com` for script and frame and must coexist with heavy inline styles and the gallery's runtime `style.setProperty`. `T` offers no CSP precedent. `R08:18` requires that the headers do not break Turnstile |
| OQ-20 | Redirects for legacy `.html` URLs (`/reservar.html`, …). | No requirement. Needed only if the static site was ever public, which the repo does not record (`README.md:5`) |
| OQ-21 | Crawler rules. | `robots.txt` Disallow plus `noindex` on the same pages; the decision log replaces it with Next robots plus per-page noindex. `T` adds `X-Robots-Tag: noindex` for `/api` (`T/next.config.ts:28`) |
| OQ-22 | Length limits for `telefono` and `mensaje`; whether `/api/solicitud` validates `propuesta_slug` against `propuestas`. | Limits are not specified in R05. The validation read is INFERRED by draft C, not stated by any requirement |
| OQ-23 | Privacy route name and translated slugs. | R03 does not fix the route; `R02:19` allows "o su slug traducido" |
| OQ-24 | Access verification mechanics and variable names. | UNTRACED in both repositories and in the requirements (section 4.7) |
| OQ-25 | Turnstile `language` option and outage behaviour. | `T`'s widget passes only `es`/`en`; four languages here. Fail-closed verification means a `siteverify` outage blocks all submissions; accepted or mitigated |
| OQ-26 | Reveal on server-rendered markup. | How `useReveal` (`R01:10`) avoids leaving the four home postcards, or any server-rendered element, invisible before hydration or without script (section 9.1) |
| OQ-27 | Icon and manifest details R04 leaves open (TB-17). | `R04:5` names `icon.png` and 192 / 512 px icons but not their URLs, and `R04:9` checks only `/favicon.ico`, `/apple-icon.png` and `/manifest.webmanifest`. Not stated: where the 192 / 512 px files live and how the manifest references them; the other manifest fields (name, colours other than `theme_color`, display); whether the per-page `<meta name="theme-color" content="#E7D2C3">` (line 12 of every page) is kept alongside the manifest value; how the middleware of `R02:9` excludes these root routes. `T` ships static icons under `public` and gives no precedent for the file conventions or the manifest (section 7, row "Icons") |
| OQ-28 | Sending domain and site domain (TB-18). | `R08:11, 13` require registering the domain in Resend, adding the SPF, DKIM and DMARC records in Cloudflare DNS and connecting the domain; none of the three drafts covered these lines. Not stated: the domain itself (client-pending, P-02); whether the sending domain is the site domain or a subdomain; what `FROM_EMAIL` is in `preview`, where no verified domain may exist; how an unverified domain surfaces (section 9.2) and whether the owner should be alerted by some route other than `correo_error` |
| OQ-29 | Language selector on the two pages that lack one of the two groups. | `R02:13` speaks of "el selector del encabezado y del pie". `gracias.html` has a header group and no footer; `propuesta-privada.html` has a footer group (`:85`) and no reachable header group (section 2.8). Options: apply the rule to the selectors each page has (parity), or add the missing one (a visible change under strict appearance). For `/[lang]/p/[slug]` there is a further point: `propuestas` has an `idioma` column (`R07:8`), and the requirements do not say what the footer selector does on a proposal written in one language |

## 11. Conflicts between drafts and how they were resolved

Each was resolved by re-reading the cited source. No draft fact was dropped; the losing reading is recorded here.

| # | Topic | Drafts | Resolution (source re-read) |
|---|---|---|---|
| K-1 | Is content hidden when `main.js` does not run? | B: "`.reveal` is added by JS, so content is not hidden". A and C: the four home postcards stay invisible | A and C are correct. `index.html:345, 349, 353, 357` ship `class="post reveal"` in the markup; `styles.css:161` sets `.reveal{opacity:0}`; only `main.js:104-107` adds `.in`, and only `styles.css:165` (reduced motion) un-hides without script. B's statement holds for every other revealed element (`main.js:102-103`). `docs/CODEBASE_MAP.md` gotcha 7 agrees |
| K-2 | Line ranges in `main.js` | consumer `95-98` (A) / `96-97` (B, C); stepper `48-57` (A, B) / `48-56` (C); pick-package `60-68` (A, B) / `60-67` (C); language `82-88` (A, B) / `81-88` (C) | Consumer statements are `main.js:96-97` (comment at 95, `data-today` at 98). Stepper block is `48-57`. Pick-package block is `60-68`. Language handler is `82-88`; the TODO is the comment at `81` |
| K-3 | The map in `#llegar` | A and B: inline SVG placeholder at `index.html:300-311`. C: "static box", cited to `README.md:40` | Both describe the same thing. Canonical citation is `index.html:300-311` (a `.map` box containing an inline SVG, placeholder label at `:310`); `README.md:40` is the pending item |
| K-4 | How `T` obtains the site origin for the owner email link | A: `T` derives it with `new URL(req.url).origin` (`reservations.ts:270`). C: `T` hard-codes it (`email-templates.ts:27`) | Both lines exist and serve different purposes. `reservations.ts:270` passes the request origin to Stripe `checkoutParams`; the emails use the hard-coded `SITE` constant at `email-templates.ts:27` (used at `:112, 124, 139`). For email links the precedent is C's |
| K-5 | Lines where `verifyTurnstile` fails closed | A: `:10, 17, 20-22`. B and C: `:15-22` | A's lines are the three exits (empty token, non-2xx, exception); `:15-22` is the enclosing `try`/`catch`. Both true; A's are used |
| K-6 | Lines for `T`'s storage failures | A: `244-247`. B: `244-250`. C: `199, 226, 246` | All are subsets of the same code: 503 at `:198-199`; lookup failure 500 at `:224-227`; insert failure 500 at `:244-247`; attempts exhausted 500 at `:250` |
| K-7 | Lines of the client submit in `ReservationWizard.tsx` | A: `342-353`. B: `335-394`. C: `345-355` | `submit` starts at `:334`; idempotency key `:342`; `fetch` `:345-355`; field mapping `:376-395`; 403 reset `:396-399` |
| K-8 | Fit of `reservations.ts` | A: pipeline order reusable, body not. B: "Extend". C: "Pattern, not code" | Split by symbol after re-reading. `handleReservation` is bound to `Order`, folio, items, Stripe and raw SQL (imports `:1-25`, `:108-162`, `:229-285`): pattern-only. `sameOrigin` (`:98-106`) and `MAX_BODY_BYTES` (`:62`) are self-contained: as-is. `json` (`:87-96`) is typed to `T`'s response types: extend |
| K-9 | `folio.ts` | B: reuse `cryptoRandomInt`. C: `folio.ts` not applicable | `makeFolio` (`:14-19`) is not applicable; `cryptoRandomInt` (`:7-11`) is a generic helper that `randomToken` does not need. Listed as "as-is, only if needed" |
| K-10 | Fit labels using different vocabularies ("Adapt", "Reuse the pattern", "Partial", "Conditional", "Conflict", "NOT a match") | all three | Normalised to the four categories the Lead asked for. "Adapt" became extend where the file is copied and edited (`Turnstile.tsx`, `wrangler.jsonc`, `cloudflare-env.d.ts`, `.dev.vars.example`, `playwright.worker.config.ts`, `_headers`) and pattern-only where the code has to be rewritten (`src/i18n/config.ts`). "Conflict" / "NOT a match" for the D1 SQL layer and for locale routing became no counterpart |
| K-11 | `T/wrangler.jsonc` compatibility flags line | A: `:5-6` | Flags are on `:6` only (`:5` is `compatibility_date`); there are three flags, not two |
| K-12 | Location of `fieldErrors` in `T/src/lib/booking/schema.ts` | B: `:201-209`. C: `:209` | `errorCode` is `:201-203`; `fieldErrors` is `:209-216` |
| K-13 | `T/e2e-worker/submit.spec.ts` lines | B: `10-16`. C: `11-17` | `queryLocal` is `:10-16` |
| K-14 | `Turnstile.tsx` lazy-load lines | A: `24-38`. C: `19-38` | Script constant `:19`; loader `:23-38` |
| K-15 | `email-templates.ts` colours | A: `:28`. C: `:27-29` | `SITE` `:27`, colour table `:28`, font stack `:29` |
| K-16 | Status of the failed `hero.mp4` request | A: "one failed request". B: "the request 404s" | No explorer ran a browser. Recorded as a failed request, described as 404 by B and by `docs/ROUTE_MAP.md:506` |
| K-17 | Fit of `T`'s SEO modules | B: "extend", 5 hreflang values instead of 3 (A and C do not rate them) | Changed to pattern-only after reading `T/src/lib/seo/urls.ts`, `T/src/lib/seo/metadata.ts` and `T/src/app/sitemap.ts` in full in the convergence fix round. They import and delegate to the two-locale `localizedHref` that K-10 rates pattern-only, hard-code `T`'s site URL, page list, `og` naming scheme and site name, and `languageAlternates` has a closed two-locale return type; by K-10's own rule (extend means copied and edited, pattern-only means rewritten) this is a rewrite. `T/public/robots.txt` is split out as not applicable, because the run decision replaces `robots.txt` with Next robots. B's observation about the hreflang count is kept in the row |

Added in the convergence fix round (round 1), not present in any explorer draft: the R04 icon and manifest boundary (TB-17; `R04:5, 9`), the Resend sending-domain and DNS boundary and the site-domain step (TB-18; `R08:11, 13`), and the guest email's image dependency on the site origin (TB-19; `R05:14`). Each rests on the requirement lines and source lines cited where it appears, read by the fixer; none comes from an explorer's analysis, so the explorers have not yet been asked to confirm them. The full `.lang` inventory in section 2.8 was likewise completed from a read of the six HTML files.

Verified by the synthesizer's own read: all six HTML files (five in full; `experiencias-tierra.html` lines 20-154), `assets/js/main.js`, `assets/css/styles.css`, `robots.txt`, `README.md`, `assets/video/LEEME.txt`, all of `requirements/`, `docs/CODEBASE_MAP.md`, `docs/ROUTE_MAP.md:470-509`, `.architect-team/decisions.jsonl`, `.architect-team/principles.json`; and in `T`: `turnstile.ts`, `resend.ts`, `reservations.ts`, `d1.ts`, `email-templates.ts`, `folio.ts`, `api/reservas/route.ts`, `Turnstile.tsx`, `wrangler.jsonc`, `cloudflare-env.d.ts`, `next.config.ts`, `open-next.config.ts`, `package.json`, `.dev.vars.example`, `playwright.worker.config.ts`, `public/_headers`, `src/i18n/config.ts`, `src/test/sqlite-d1.ts` in full, and the cited ranges of `ReservationWizard.tsx`, `booking/schema.ts`, `stripe.ts`, `payments.ts`, `content/site.ts`, `app/[locale]/layout.tsx`, `e2e-worker/submit.spec.ts`.

Read in the convergence fix round: `T/src/app/sitemap.ts`, `T/src/lib/seo/urls.ts`, `T/src/lib/seo/metadata.ts`, `T/public/robots.txt` in full; `T/src/lib/server/email-templates.ts:24-143`; a listing of `T/public`; lines 10-37 of the six HTML pages, their footer language groups, and `gracias.html` and `propuesta-privada.html` in full; `requirements/R04-favicons-metadatos.md`, `R05-formularios.md` and `R08-despliegue-docs.md` in full.

Added in the convergence fix round (round 2), not present in any explorer draft: the section 7 row "Runtime per-environment config endpoint" and option (b) in OQ-8; and the correction in section 5.1 that the request body encoding is unspecified (the earlier text attributed JSON to `R05:19`, which fixes only `fetch`). Read in that round: `T/src/app/api/config/route.ts` in full; `T/src/lib/server/payments.ts:250-268`; `T/src/components/site/ReservationWizard.tsx:85-109, 338-362`; `T/src/lib/server/reservations.ts:70-184`; `requirements/R05-formularios.md` in full. The explorers have not yet been asked to confirm these additions.

Relayed from the drafts without a re-read: `T/src/lib/server/README.md`, `T/migrations/0001_reservation_requests.sql`, `T/src/app/api/reservas/estado/route.ts`, the comparison used by `sameToken`, and every search-based absence claim (no honeypot, no Access/JWT code, no CSP or other security headers in `T`; no `id="whatsapp|airbnb|instagram|privacidad"` in the workspace). The synthesizer has no search tool.

## 12. Confirmation status

The confirmation pass (each explorer answering `reflects_my_understanding: true` or listing discrepancies) has NOT been run. The synthesizer has no channel to the explorers; the Lead's converge workflow owns that step. This document is the candidate for that pass, not a confirmed map.
