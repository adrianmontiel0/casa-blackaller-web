---
last_routed: 2026-12-05T01:30:00Z  # run cb9nav-20261204220000 stage 2: section A.11 added (paquetes-panel: /panel/paquetes and its three JSON routes, experience pages dynamic with D1 packages); earlier the same run: section A.10 added (navegacion-home: nav/menu to the home sections, section entries, Volver arriba, sobre-foto header, la mesa removed, tabs 05..08, experience switch); previous value 2026-12-04T15:30:00Z: task 5.4 of run cb6trans-20261204144631: A.8 hero item-11 line updated (the .68 veil at every width and after scrolling, no band, 0.45 s fade); previous value 2026-12-04T09:30:00Z (task 4.1 of run cb5hdr-20261204061949: section A.8 added (fixed header on every public page, hamburger, item-11 treatment, rooms inside #casa; previous value 2026-12-04T06:00:00Z)
previous_last_routed: 2026-12-04T06:00:00Z
codebase: /Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs
framework: nextjs-16-app-router (src/app, [lang] segment, edge middleware on "/") on Cloudflare Workers via @opennextjs/cloudflare
commit: 0e85b673fb3e9327a8377d4c54d76b0943e741a9  # HEAD 0e85b67 (casa-blackaller-v2-nextjs: Next.js 16 + OpenNext on Cloudflare, R01-R08); the admin-panel change is uncommitted on top of it (A.5 cites working-tree lines); update mode diffs the working tree from here
baseline_framework: static-html-multipage (no router; one .html file per route; vanilla JS `assets/js/main.js`)
baseline_commit: 6ae98cdf3ba64227d2269499b448a682e691b486
baseline_last_routed: 2026-11-27T05:46:00Z
---

# ROUTE_MAP — Casa Blackaller

**Part A** lists the routes of the shipped Next.js app (openspec `casa-blackaller-v2-nextjs`; re-derived 2026-11-30T15:25:00Z against HEAD 0e85b67). The admin-panel change (R09-R12, openspec `casa-blackaller-admin-panel`) is uncommitted on top of HEAD; section A.5 maps it from the working tree. **Where A.1-A.4 describe HEAD and disagree with A.5 or an AS BUILT (A.5) marker, A.5 is right** (the same precedence rule as `docs/CODEBASE_MAP.md` A0 and `docs/INTEGRATION_MAP.md` 0.18). **Part B** is the original route, component and interaction map of the static site at `6ae98cd`, kept verbatim. Its component names became the React components in `src/components/site/`, and its structure is still the behaviour contract those components were built against. Its `file:line` citations point at `6ae98cd`, whose files are no longer in the tree. **Location of `requirements-admin/`:** every bare `requirements-admin/...` citation in this map is OUT OF TREE: the directory does not exist under the `codebase:` root; it lives at `/Users/adrianmontiel/codigo200ai/casa-blackaller-web/requirements-admin/` (untracked in the main checkout; R09-calendario.md, R10-resenas.md, R11-airbnb-sellos.md, R12-despliegue-docs.md, README.md, sellos.html). `requirements/` (e.g. `requirements/00-contexto.md`) is in tree.

# Part A — Current routes

`[lang]` ∈ `es | en | fr | de` (`src/i18n/negotiate.ts`). Slugs are not translated. The language root is served at `/<lang>/` (rewrite). Deeper paths with a trailing slash get a 308 to the no-slash form (`next.config.ts`). Every HTML and API response carries the security headers from `src/lib/server/security-headers.ts`.

| Route | Method | Source | Indexing | Notes |
|---|---|---|---|---|
| `/` | GET | `src/middleware.ts` | — | 307 to `/<lang>/` by `Accept-Language` (default `es`), `Vary: Accept-Language` |
| `/<lang>/` | GET | `src/app/[lang]/page.tsx` | index | Home (was `index.html`). **AS BUILT (A.5): `force-dynamic` (:21), reads reviews and Airbnb data from D1 per request (`cargarDatosPublicos`, :75)**; at HEAD it was Static (prerendered, no D1) |
| `/<lang>/experiencias/agua` | GET | `src/app/[lang]/experiencias/agua/page.tsx` | index | Was `experiencias-agua.html`; `ExperiencePage` template. **Static** |
| `/<lang>/experiencias/tierra` | GET | `src/app/[lang]/experiencias/tierra/page.tsx` | index | Was `experiencias-tierra.html`. **Static** |
| `/<lang>/reservar` | GET | `src/app/[lang]/reservar/page.tsx` | index | Was `reservar.html`; `?propuesta=<slug>` prefills from a proposal. **Dynamic** via `searchParams`; **AS BUILT (A.5)**: also reads the Airbnb data on every request (`cargarDatosPublicos`, :61), fail-soft to today's placeholders |
| `/<lang>/gracias?id=<id>` | GET | `src/app/[lang]/gracias/page.tsx` | noindex | Was `gracias.html?…personal data…`; now reads the inquiry by id on the server, per request. **`force-dynamic`** (:17) |
| `/<lang>/aviso-de-privacidad` | GET | `src/app/[lang]/aviso-de-privacidad/page.tsx` | index | New (R03); replaces the dead `#privacidad` anchors. **Static**, no D1 |
| `/<lang>/p/<slug>` | GET | `src/app/[lang]/p/[slug]/page.tsx` | noindex | Was `propuesta-privada.html`; unguessable slug; "Confirmar propuesta" goes to `/<lang>/reservar?propuesta=<slug>`. **`force-dynamic`** + `dynamicParams = true` (:17-18). Two render states: unknown slug -> `notFound()` (:88); inactive or expired (`!isPropuestaPublic(propuesta, new Date())`, :96-127) -> separate 'unavailable' screen (`data-propuesta-no-disponible`, keys `propuesta.unavailable.*`, no prices); otherwise the full proposal. Rule in `src/lib/validation/propuesta.ts:144` (`vigente_hasta` compared with `todayInMazatlan`, :135, America/Mazatlan) |
| `/api/solicitud` | POST (others 405) | `src/app/api/solicitud/route.ts` | noindex | The only public write endpoint. AS BUILT: rejects occupied dates with 400 `{fields:{llegada:"no_disponible"}}` (A.5) |
| `/api/disponibilidad?llegada&salida[&propuesta=<slug>]` and `?desde&hasta[&propuesta=<slug>]` | GET (others 405) | `src/app/api/disponibilidad/route.ts` | noindex | NEW (R09). Public read, answers only `{disponible}` with `no-store`; 400 on bad dates or a malformed slug. **AS BUILT (A.6):** with `desde` it answers `{ocupadas: string[]}` (the struck nights of the public date picker) |
| `/api/propuestas/[slug]/pago` | POST (others 405) | `src/app/api/propuestas/[slug]/pago/route.ts` | noindex | NEW (Run 4 item 8, change `pago-propuesta`, D-10). The card button's native form POST (`lang`). Re-checks `puedePagarConTarjeta` on the server, computes the anticipo, creates a Stripe Checkout Session (fetch, Idempotency-Key) and answers 303 to Checkout; refusal or Stripe failure → 303 `/<lang>/p/<slug>?pago=error`. 403 cross-origin, 413 > 16 KiB, 404 unknown slug. Writes nothing |
| `/api/stripe/webhook` | POST (others 405) | `src/app/api/stripe/webhook/route.ts` | noindex | NEW (change `pago-propuesta`, D-9). Stripe only; authenticated by `Stripe-Signature` (400 `signature`), no Access (needs an Access Bypass on the preview). Paid `checkout.session.completed` of the current anticipo in MXN → `confirmarPropuesta` + `pagos_stripe` row in one D1 batch; every other case 200 (recorded or ignored); 503 without secret / DB, 500 on D1 failure (Stripe retries) |
| `/calendario/<token>.ics` | GET | `src/app/calendario/[token]/route.ts` | noindex | NEW (R09). Public, called by Airbnb without a JWT (no Access, no middleware, outside `[lang]`). Token must equal `ajustes.ical_export_token` (`^[A-Za-z0-9_-]{32,64}\.ics$`), else 404. `text/calendar`, `Cache-Control: private, max-age=0, no-store`. Manual and confirmed-proposal blocks only. Not in the sitemap |
| `/panel` | GET | `src/app/panel/page.tsx` | noindex | Access; inquiries newest first, filters estado/origen, 25 per page |
| `/panel/solicitudes/<id>` | GET | `src/app/panel/solicitudes/[id]/page.tsx` | noindex | Access; inquiry detail |
| `/panel/solicitudes/<id>/estado` | POST | `…/solicitudes/[id]/estado/route.ts` | noindex | Access; status change. 303 back to the detail for the no-JS form post; 200 `{id, estado}` when `Accept` includes `application/json` (A.6) |
| `/panel/propuestas` | GET | `src/app/panel/propuestas/page.tsx` | noindex | Access; proposal list (copy link) |
| `/panel/propuestas/nueva` | GET | `…/propuestas/nueva/page.tsx` | noindex | Access; new-proposal form |
| `/panel/propuestas/crear` | POST | `…/propuestas/crear/route.ts` | noindex | Access; create (RD-48: a `route.ts` and a `page.tsx` cannot share a segment, so create lives at `crear/`, not in the list segment) |
| `/panel/propuestas/<id>/editar` | GET | `…/propuestas/[id]/editar/page.tsx` | noindex | Access; edit form |
| `/panel/propuestas/<id>` | POST | `…/propuestas/[id]/route.ts` | noindex | Access; update. POST-only `route.ts` occupies the `[id]` segment (RD-48), so NO GET detail page can exist at `/panel/propuestas/<id>`; R09 'Confirmar reserva' has no detail surface (candidates: `editar` page, list `PropuestaRowActions`) |
| `/panel/propuestas/<id>/duplicar` | POST | `…/propuestas/[id]/duplicar/route.ts` | noindex | Access; duplicate under a new slug |
| `/panel/propuestas/<id>/activa` | POST | `…/propuestas/[id]/activa/route.ts` | noindex | Access; activate / deactivate |
| `/panel/propuestas/<id>/confirmada` | POST | `…/propuestas/[id]/confirmada/route.ts` | noindex | NEW (R09). Access; `{confirmada}` confirm / unconfirm, idempotent; dateless proposal → 400 `{fields:{fechas:"required"}}` |
| `/panel/calendario?mes=YYYY-MM` | GET | `src/app/panel/calendario/page.tsx` | noindex | NEW (R09). Access; three month grids from `mesValido(mes)` (malformed → current America/Mazatlan month, 200), block manager, Airbnb import/export |
| `/panel/calendario/bloqueos` | POST | `…/calendario/bloqueos/route.ts` | noindex | NEW. Create a manual block → `{id, empalme}` |
| `/panel/calendario/bloqueos/<id>` | POST, DELETE | `…/calendario/bloqueos/[id]/route.ts` | noindex | NEW. Edit / delete a manual block; 409 `read_only` for Airbnb and proposal blocks |
| `/panel/calendario/importar` | POST | `…/calendario/importar/route.ts` | noindex | NEW. Save `{url}` (→ `{mascara}`) or clear it with `""` (also deletes every Airbnb block and the `sync_*` record) |
| `/panel/calendario/sincronizar` | POST | `…/calendario/sincronizar/route.ts` | noindex | NEW. "Sincronizar ahora": 200 `{resultado:"ok", eventos, en}`, 409 `no_url` / `sync_superseded`, 502 `sync_failed` + `detalle` |
| `/panel/calendario/token` | POST | `…/calendario/token/route.ts` | noindex | NEW. Regenerate the export token → `{url}` |
| `/panel/resenas` | GET | `src/app/panel/resenas/page.tsx` | noindex | NEW (R10). Access; reviews, "N de 10 visibles", translation editor |
| `/panel/resenas/crear` | POST | `…/resenas/crear/route.ts` | noindex | NEW. → `{id, traducciones}`; 400 `{visible:"max_visibles"}` |
| `/panel/resenas/<id>` | POST, DELETE | `…/resenas/[id]/route.ts` | noindex | NEW. Update or show/hide (same body as create) / delete |
| `/panel/resenas/orden` | POST | `…/resenas/orden/route.ts` | noindex | NEW. `{ids}` = the full set in the new order |
| `/panel/resenas/<id>/traducciones/<idioma>` | POST | `…/traducciones/[idioma]/route.ts` | noindex | NEW. Manual translation `{texto}` (≤ 4000) → `revisada` |
| `/panel/resenas/<id>/traducciones/<idioma>/retraducir` | POST | `…/[idioma]/retraducir/route.ts` | noindex | NEW. "Volver a traducir" one language |
| `/panel/airbnb` | GET | `src/app/panel/airbnb/page.tsx` | noindex | NEW (R11). Access; rating, review count, listing URL, two badge switches |
| `/panel/airbnb/guardar` | POST | `…/airbnb/guardar/route.ts` | noindex | NEW. Save the five values; 400 `fields` |
| `/panel/ajustes` | GET | `src/app/panel/ajustes/page.tsx` | noindex | NEW (Run 4 item 8, D-2). Access; "Datos de pago": banco, beneficiario, CLABE, WhatsApp for receipts (all optional) |
| `/panel/ajustes/guardar` | POST | `…/ajustes/guardar/route.ts` | noindex | NEW. Save the four values (empty → NULL); 400 `fields` (`clabe: invalid` covers length and control digit) |
| `/panel/ajustes/llegada` | POST | `…/ajustes/llegada/route.ts` | noindex | NEW (change `como-llegar`). Access; save `{lap, sjd, lto, mapa, indicaciones}` (empty → NULL); 400 `fields` (`too_long` / `invalid`; `mapa: invalid` for anything but an https Google Maps link). The page `/panel/ajustes` is now titled "Ajustes" with the sections "Datos de pago" and "Cómo llegar" |
| `/sitemap.xml` | GET | `src/app/sitemap.ts` | — | 5 public paths × 4 languages with hreflang alternates |
| `/robots.txt` | GET | `src/app/robots.ts` | — | Allow all + sitemap (was a static file that disallowed gracias/propuesta) |
| `/manifest.webmanifest`, `/favicon.ico`, `/icon.png`, `/apple-icon.png`, `/icons/*` | GET | `src/app/*`, `public/icons/` | — | R04 |
| `/assets/*`, `/_next/static/*` | GET | `public/`, build output | — | Cache headers from `public/_headers` |

**Rendering mode.** **AS BUILT (A.5): the home is now `force-dynamic` and reads D1 on every request; `reservar` reads the Airbnb data on every request; Lighthouse on `/es/` after the change: median Performance 88, Accessibility 95, CLS 0 (`expectations/lighthouse-r01-9.json`, task adm-7.4). The rest of this paragraph is the HEAD analysis.** `src/app/[lang]/layout.tsx:11-15` (`dynamicParams = false` + `generateStaticParams` over the 4 locales) makes `/<lang>/`, `/<lang>/experiencias/{agua,tierra}` and `/<lang>/aviso-de-privacidad` statically prerendered per language, with no `getCloudflareContext` and no D1 access (the home page has only `generateMetadata`, :19, and no `dynamic` export). `reservar` is dynamic through `searchParams`; `gracias` and `p/[slug]` are `force-dynamic`. R10 and R11 need the home page to read D1 (reviews, rating, review count, Airbnb URL, badges), so that page must change from prerendered to per-request (PERFORMANCE BUDGET AT RISK: `scripts/lighthouse.ts:1-3,15` runs Lighthouse against `/es/` (default http://127.0.0.1:8787/es/) and fails below Performance 85, Accessibility 95 or CLS >= 0.1, with the tracked `expectations/lighthouse-r01-9.json`; `next.config.ts:6-8` records that one extra hop already cost about 610 ms of mobile LCP, so a per-request home needs `npm run lighthouse` re-run. SHARED STATE: the `e2e` and `visual` Playwright projects share ONE persistent local D1 behind the single :8787 preview server (`playwright.config.ts:10-11, :22-47`, `reuseExistingServer: !process.env["CI"]`, state in `.wrangler/state`; only :8788 has its own `--persist-to .wrangler/state-prod-sim`, :59-60) with no reset between specs or runs. R09 SHARED-STATE HAZARD (larger exposure): once `POST /api/solicitud` rejects stays overlapping a manual block or a confirmed proposal (`requirements-admin/R09-calendario.md:18`, `:22`), any block or confirmed proposal left in the persistent :8787 D1 turns these existing submissions into 400 'dates not available', in the same run and in every later run (`reuseExistingServer`, no reset). Fixed ranges submitted today: 2027-03-10..14 in `api-solicitud.spec.ts:34-35`, `turnstile.spec.ts:24-25`, `headers.spec.ts:61-62`, `reservar-to-gracias.spec.ts:24-25` (asserts the postcard :39-40) and `form-states.spec.ts:37-38, :176-177, :223-224, :362-363, :406-407`; 2027-09-01..05 `form-states.spec.ts:155-156`; 2027-04-10..12 `:263-264`; 2027-10-01..04 `:279-280`; 2027-11-01..03 `:296-297`; 2027-11-05..08 `:314-315`; 2027-05-01..04 `panel-list.spec.ts:28-29` and `propuesta-confirm.spec.ts:77` (working tree :78); 2027-08-01..03 `propuesta-confirm.spec.ts:108` (working tree :110); 2027-04-01..05 `email-language.spec.ts:25-26` (asserts a 200 at :27-31; nearest listed range is 2027-04-10..12); also `panel-flow.spec.ts:51-52, :101-102`, panel-access, propuesta-create, propuesta-public and integration journeys a-d. R09 acceptance 1 creates a block '10-14' (no month), which collides with the most reused range. So the statement that specs 'write solicitudes/propuestas freely' stops being true under R09: R09 specs must use non-overlapping dates (e.g. outside 2027) or delete their blocks and un-confirm their proposals before finishing. Today no prerendered public page reads D1; once home and reservar read D1, an R10/R11 e2e spec that creates a visible review, rating, Airbnb URL or badge changes what `home.spec.ts` (`reseña 01 de 10`, 10 dots) and the inicio (`/es/`) / reservar (`/es/reservar`, `tests/visual/pages.ts:16,19`) parity shots see, in the same run and in later runs. New specs must restore the empty state (at HEAD the only cleanup found by grep is `tests/e2e/propuesta-create.spec.ts:366` (working tree :368; the admin-panel specs added since reset their own rows, `docs/CODEBASE_MAP.md` A0 "Test topology"), `DELETE FROM propuestas WHERE id = ...`; a grep miss is not proof that no other reset exists).). The public pages' D1 pattern is `getCloudflareContext({async:true})` + `env.DB` + `getDb`, null on a missing binding (not the panel's `panelDb` / `PanelUnavailable`), but the three pages differ: reservar swallows any error with no log; gracias wraps context and the D1 query separately and logs the query failure with `safeErrorSummary` (`gracias/page.tsx:36-44`), keeping the `[placeholder]` template, which is the precedent for a home-page D1 read; p/[slug] guards only `getCloudflareContext` (`p/[slug]/page.tsx:65-74`), so a D1 query error throws (500) rather than reaching `notFound()`.

The legacy `*.html` URLs are not redirected (OQ-20). `dynamicParams = false` in `src/app/[lang]/layout.tsx:12`: an unknown first segment (not `es|en|fr|de`) is a 404 and is not in the table.

## A.1 Entry conditions (current app)

- Public routes: no guard. `/` is the only middleware match (`src/middleware.ts`, matcher `["/"]`).
- `/panel/**`: Cloudflare Access, enforced in two different places. **There is no central gate**: `src/app/panel/layout.tsx:7-10` deliberately does not guard (a throw there would render Next's English 401/403 above `unauthorized.tsx` / `forbidden.tsx`).
  - Pages: each page calls `requirePanelAccess()` itself (`panel/page.tsx:20`, `propuestas/page.tsx:21`, `propuestas/nueva/page.tsx:12`, `propuestas/[id]/editar/page.tsx:19`, `solicitudes/[id]/page.tsx:27`). Missing token: Next `unauthorized()` renders `panel/unauthorized.tsx` (401); invalid: `forbidden()` renders `panel/forbidden.tsx` (403). A new panel page without the call is unprotected.
  - Route handlers: each lib/server core calls `guardPanelRequest()` first (`panel-solicitudes.ts:17`, `panel-propuestas.ts:45`) and answers JSON `{error:"unauthorized"}` 401 / `{error:"forbidden"}` 403, not the screens.
  - Dev bypass needs both `ACCESS_DEV_BYPASS=1` and `SITE_ENV=development`.
- Public routes outside `[lang]` and `/panel` (at HEAD none existed; `src/app/api/` held only `solicitud/route.ts`). **AS BUILT (A.5):** there are now two, `GET /api/disponibilidad` (`src/app/api/disponibilidad/route.ts`) and `GET /calendario/<token>.ics` (`src/app/calendario/[token]/route.ts`), and `next.config.ts:36` adds the `/calendario/:path*` noindex source, so the noindex rules now span :29-36 and the `/:lang/` rewrite moved to :40. The constraints below were written before the build; the as-built routes meet them. A new one, such as R09's `GET /calendario/<token>.ics` (public, token-protected, 404 on wrong token, no Access JWT; `requirements-admin/R09-calendario.md:16,27`), meets these constraints: (1) it needs its own static top-level segment, because `[lang]` has `dynamicParams = false` (`layout.tsx:12`) and would 404 it; (2) `next.config.ts` redirect `/:lang/:rest+/` (:19) and rewrite `/:lang/` (:37 at HEAD, :40 as built) match any first segment, so a trailing-slash or `<x>/` path is rewritten or redirected as if `<x>` were a language; (3) at HEAD the `X-Robots-Tag: noindex` rules (:29-33) covered only gracias, `/p/*`, `/panel` and `/api`, so `/calendario/*` would have been served without it unless a source was added (AS BUILT: `next.config.ts:36` adds it); (4) it must NOT call `guardPanelRequest`; `src/middleware.ts` matcher is `["/"]` only, so no middleware touches it.
- `/<lang>/p/<slug>`: unguessable slug, noindex. `/<lang>/gracias?id=<id>`: unguessable id, read on the server, noindex. `/<lang>/reservar?propuesta=<slug>` prefills from an active proposal; the unknown slug is rejected by the API with `validation.propuesta_slug = unknown`.

## A.2 Pages to components (current app)

| Route | Top-level render | Client islands / notable children |
|---|---|---|
| `/<lang>/` | `src/app/[lang]/page.tsx` | Header, MobileMenu, LanguageSwitcher, `ReviewsCarousel` (`#huespedes`, hard-coded `total = 10`, placeholder slides from `home.reviews.quote/caption`, no data source; pinned by `tests/e2e/home.spec.ts:11-25, :78-79, :248-254` and `expectations/home-reviews.json` and `expectations/home.json:17`; its `ArrowPrev`/`ArrowNext` exports are also used by RoomsTabs), FloorPlan, RoomsTabs, TimeOfDayGallery, ExperienceWorlds, `Postcard` (`#postales`, with the `ShareButton` client island from `PostcardShare.tsx`; labels `home.postales.copied` / `copyFailed`, reused by gracias), `InquiryForm` (home), Footer |
| `/<lang>/experiencias/{agua,tierra}` | `ExperiencePage` | PackageCard, pick-package, Stepper, `InquiryForm` |
| `/<lang>/reservar` | `reservar/page.tsx` | `InquiryForm`; WhatsApp card `href="#whatsapp"` (:104) and Airbnb card `href="#airbnb"` (:111-117, inline `CARD` style, keys `reservar.airbnbKicker/airbnbTitle/airbnbValue` = "[enlace al anuncio]") |
| `/<lang>/aviso-de-privacidad` | `aviso-de-privacidad/page.tsx` (:37-79) | `Header variant="light"`, `Section c="#F6F1EB"` with the `data-privacy` block, `Footer c="#3A2F33"`; no client islands, static |
| `/<lang>/gracias` | `gracias/page.tsx` | Postcard, `ShareButton` (shares `/<lang>/`, not the page URL), print button |
| `/<lang>/p/<slug>` | `p/[slug]/page.tsx` | "Confirmar propuesta" link to `/<lang>/reservar?propuesta=<slug>`; `#whatsapp` at :234 |
| `/panel` | `panel/page.tsx` | `PanelHeader`, `Filters`, `SolicitudesTable`, `Pagination`; list state in query `estado` / `origen` / `page` |
| `/panel/solicitudes/<id>` | `solicitudes/[id]/page.tsx` | `PanelHeader`, field list, `EstadoForm` (:86), Volver keeps the list query |
| `/panel/propuestas` | `propuestas/page.tsx` | `PanelHeader`, `CopyButton`, `PropuestaRowActions` (:74, :82) |
| `/panel/propuestas/nueva`, `/<id>/editar` | form pages | `PropuestaForm` |

Panel page skeleton (data-reading pages: `/panel`, `/panel/propuestas`, `/panel/solicitudes/<id>`, `/panel/propuestas/<id>/editar`): `requirePanelAccess()` -> `getCloudflareContext` -> `panelDb(env)` (null -> `<PanelUnavailable />`) -> `<Section c="#F6F1EB"><PanelHeader active=... />`. `PanelHeader` is a closed five-section nav (`active: PanelSeccion`, `PanelSeccion = "solicitudes" | "propuestas" | "calendario" | "resenas" | "airbnb"`, `src/components/panel/PanelHeader.tsx:4-13`); a new section must extend `PanelSeccion`, `SECCIONES` and `src/i18n/panel.json` `nav.*`. Lint gate: `react/jsx-no-literals` is an error on `src/app/**/*.tsx` and `src/components/**/*.tsx` (panel included); JSX text may only be `· — − + / , . :` or a space, props are exempt, so all labels and badge text ('Airbnb', 'Luxe', 'Superhost') must come from `panel.json` / `src/i18n/*.json` (`eslint.config.mjs:15-29`). `panel/layout.tsx` is its own root `<html lang="es">` (noindex, force-dynamic), separate from `[lang]/layout.tsx`. RD-48 (Next forbids `route.ts` + `page.tsx` in one segment, `design.md:270`): panel mutation handlers sit at sub-paths of a section that has a page (`propuestas/crear/route.ts`), so R09 `/panel/calendario`, R10 `/panel/resenas` and R11 `/panel/airbnb` (each with a `page.tsx`) must put their POST/DELETE handlers at a sub-path; there is no proposal detail page (only list, `nueva`, `[id]/editar`). `/panel/propuestas/nueva` does NOT follow the DB steps: it calls only `requirePanelAccess()` (no `getCloudflareContext`, no `panelDb`, no `PanelUnavailable`; page.tsx:1-26).

## A.3 API call catalog (current app)

| Caller (file:line) | Method + path | Request | Success | Errors observed |
|---|---|---|---|---|
| `src/components/site/InquiryForm.tsx:313` (working tree, A.6; was :218) | POST `/api/solicitud` (JSON; error contract: 400 `{error:"validation", fields:{<field>:<code>}}` with code in `ERROR_CODES` = required / invalid / too_long / out_of_range / after_llegada / unknown / no_disponible / max_visibles (8 codes, `src/lib/validation/solicitud.ts:25`; `max_visibles` is panel-only R10 copy in `panel.json`, `no_disponible` is the R09 occupied-dates code); the client maps each code to `form.errors.<code>` in the 4 dictionaries (es.json:351-360: `generic` plus the 7 public codes, incl. `no_disponible`) at InquiryForm.tsx:326-332 and falls back to `form.errors.generic` for any field it cannot place or any non-400, BUT a code absent from `form.errors` is NOT routed to `generic`: `message()` (InquiryForm.tsx:211) silently shows `form.errors.invalid` ('Revisa este dato.'); client-side validation already runs before this POST (`submit` :241, step 1 :254-276: browser constraint codes via `constraintCode` :82 plus `salida <= llegada` -> `after_llegada` :271), step 2 is the R09 availability pre-check (`consultarDisponibilidad` :64, `GET /api/disponibilidad`, called at :288; occupied nights stop the submit with no POST), and the POST is step 3 (:313); the form is mounted at `src/app/[lang]/page.tsx:340`, `reservar/page.tsx:107`, `ExperiencePage.tsx:135` (AS BUILT: the home is `force-dynamic`, `src/app/[lang]/page.tsx:21`, and reads D1 per request through `cargarDatosPublicos` at :75; reservar reads it too, `reservar/page.tsx:61`; only the experiencias stay prerendered with no D1 path; at HEAD home and experiencias were both prerendered); the R09 pre-check reads occupied dates from the public `GET /api/disponibilidad` (`src/app/api/disponibilidad/route.ts`), the only other route under `src/app/api` besides `/api/solicitud`; locale formatting note for R11: at HEAD the only locale-aware formatter was `INTL`/`money()` in `src/app/[lang]/p/[slug]/page.tsx:36,59-63`, whose `es` = `es-MX` yields `4.98`, not the `4,98` R11 requires (see CODEBASE_MAP A3, validation row); AS BUILT, the rating uses `formatCalificacion` with `NUMERO_LOCALE` (`es` = `es-ES`) in `src/i18n/config.ts:19-25`; a new rejection needs a new code + a new key in es/en/fr/de, enforced by `i18n-keys.test.ts`) | inquiry fields + Turnstile token + honeypot `sitio_web`, optional `propuesta_slug`, `origen` | 200 `{id}`, then `router.push('/<lang>/gracias?id=<id>')` (:320) | 405 method, 403 origin, 413 too_large (16 KiB), 400 invalid_json / validation `{fields}`, 503 unavailable, 403 turnstile, 500 storage (`handleSolicitud`, `src/lib/server/solicitud.ts:40-118`); AS BUILT, occupied dates return 400 `{error:"validation", fields:{llegada:"no_disponible"}}` (:86); a filled honeypot returns 200 `{id}` without writing |
| `src/components/site/InquiryForm.tsx:70` and `:135` (A.6) | GET `/api/disponibilidad?llegada&salida[&propuesta]` (submit pre-check) and `?desde&hasta[&propuesta]` (picker nights, visible months + 5 ahead, cached by month) | | 200 `{disponible}` / 200 `{ocupadas}` | 400 validation; any failure: the pre-check lets the server decide, the picker shows `form.fechas.sinDisponibilidad` and strikes nothing |
| `src/components/panel/PropuestaForm.tsx:225` | POST `/panel/propuestas/crear` or `/panel/propuestas/<id>` (JSON `PropuestaInput`) | proposal body | 200 `{id, slug, url}` | 401/403 guard, 403 origin, 413 (512 KiB), 400 invalid_json / validation, 404, 503, 500 |
| `src/components/panel/PropuestaActions.tsx:55` (`post()` :51) | POST `/panel/propuestas/<id>/duplicar` (body ignored), `/<id>/activa` (`{activa:boolean}`) | | 200 `{id, slug, url}` (copy; then `router.push` to `/panel/propuestas/<new>/editar`, :80) / 200 `{id, activa}` | same set |
| `src/components/panel/EstadoForm.tsx:36` (client component since the forms change, A.6) | with JavaScript: `enviarPanel(action, {formulario})` POST `/panel/solicitudes/<id>/estado<query>` (form-urlencoded `estado`, `Accept: application/json`); without JavaScript the same native `<form method="post">` | | with JS **200 `{id, estado}`**: the page stays, shows "Estado guardado." (`role="status"`) and re-reads (`router.refresh()`); without JS **303** back to `/panel/solicitudes/<id><query>` | JSON 401/403/413/400/404/503/500 (a non-POST never reaches the core: the route file exports only `POST`, so Next answers 405 itself, with no JSON body and before `guardPanelRequest`) |
| `src/lib/server/turnstile.ts:13` | server-side POST to Turnstile siteverify (`new FormData()`, not a file upload) | secret + token | `success` boolean | treated as 403 turnstile |
| `src/lib/server/resend.ts` | server-side POST to Resend over `fetch` (owner mail + guest mail) | | recorded in `correo_error` on failure | never fails the request |

## A.4 Surviving placeholder anchors

`#airbnb`: `src/app/[lang]/page.tsx:122` (reviews link) and :312 (`home.book.airbnb`), `src/app/[lang]/reservar/page.tsx:111`. `#whatsapp`: page.tsx:309, reservar/page.tsx:104, `p/[slug]/page.tsx:234`, `InquiryForm.tsx:360`. `#instagram`: page.tsx:257. These are dead in the shipped app; the targets must come from the client (never invented). `#privacidad` is replaced by `/<lang>/aviso-de-privacidad`.

## A.5 Admin panel change (R09–R12), as built

Mapped 2026-12-01 (task adm-8.2) from the uncommitted working tree on top of `0e85b67`; built, not deployed. Contracts are those of design D-7 (`openspec/changes/casa-blackaller-admin-panel/design.md`).

**Entry conditions.** Every new panel page calls `requirePanelAccess()` and every new route file's exported method (DELETE included) enters `preamble()` of `src/lib/server/panel-http.ts`: `guardPanelRequest` (401/403) → method allow-list (405 JSON) → same origin (403) → body cap 16 KiB (413) → JSON (400) → zod (400 `fields`) → `parseId` (404 before any D1 access) → `DB` binding (503) → D1 (500). The dev bypass still needs `ACCESS_DEV_BYPASS=1` AND `SITE_ENV=development`; the :8788 production simulation probes every new page and every exported method (`panel-access.spec.ts`, `journey-d-prod-sim-denies.spec.ts`, `panel-denied.spec.ts`). The two public additions (`/api/disponibilidad`, `/calendario/<token>.ics`) carry no Access check by design. `/calendario/` is a static top-level segment because `[lang]` has `dynamicParams = false`; `next.config.ts` adds the `/calendario/:path*` noindex source.

**Pages to components.**

| Route | Top-level render | Children |
|---|---|---|
| `/panel/calendario?mes=` | `src/app/panel/calendario/page.tsx` | `PanelHeader active="calendario"`, `CalendarioMeses` (server; three grids `data-mes`, cells `data-fecha` / `data-origen`, legend `data-leyenda`, "Mes anterior / siguiente"), `BloqueosManager` (client; create form, rows `li[data-bloqueo-id][data-llegada][data-salida]` with inline edit and two-step delete, read-only Airbnb/proposal rows, `calendario.ecoNota`), `CalendarioAirbnb` (client; masked import URL, Guardar / Quitar URL (two-step), "Sincronizar ahora" and the last-sync line, export URL in `[data-export-url]` with the reused `CopyButton`, "Regenerar enlace" (two-step), instruction steps incl. `calendario.importar.ajustesAirbnb`) |
| `/panel/resenas` | `src/app/panel/resenas/page.tsx` | `PanelHeader active="resenas"`, `ResenasManager` (client; counter, create/edit form with Mes/Año selects, Subir/Bajar/Ocultar/Mostrar/Borrar, per-language translation editor with state and "Volver a traducir") |
| `/panel/airbnb` | `src/app/panel/airbnb/page.tsx` | `PanelHeader active="airbnb"`, `AirbnbForm` (client; five fields, inline field errors) |
| `/panel/ajustes` | `src/app/panel/ajustes/page.tsx` | `PanelHeader active="ajustes"`, `h1` "Ajustes"; section "Datos de pago": `DatosPagoForm` (client; two fieldsets "Transferencia bancaria" and "Comprobantes", four fields, shared field errors and summary, notice `[data-pago-incompleta]` when the saved transfer data are incomplete); section "Cómo llegar" (change `como-llegar`): `LlegadaForm` (client; fieldset "Tiempos de traslado" with three short fields, fieldset "Ubicación exacta (solo propuestas confirmadas)" with the Google Maps link and the auto-growing directions with a character counter `[data-contador]`) |
| `/panel/propuestas/<id>/editar` | existing page | + `ConfirmarReserva` (in `PropuestaActions.tsx`), disabled with an explanation when the proposal has no dates |
| `/<lang>/` | `src/app/[lang]/page.tsx` | `ReviewsCarousel resenas=…` (only when reviews exist), real rating / count lines, `AirbnbSellos` between the rating lines and the Airbnb link, `#airbnb` anchors become the listing URL in a new tab when one is stored |
| `/<lang>/reservar` | `src/app/[lang]/reservar/page.tsx` | Airbnb card link + `AirbnbSellos` in a column wrapper only when a badge is on |

`PanelHeader` (`src/components/panel/PanelHeader.tsx:4`) is now `PanelSeccion = "solicitudes" | "propuestas" | "calendario" | "resenas" | "airbnb" | "ajustes"`, six links in that order (Ajustes added by Run 4 item 8), wrapping at tablet and phone widths.

**API call catalog (client callers).**

| Caller (file:line) | Method + path | Success | Errors handled |
|---|---|---|---|
| `src/components/site/InquiryForm.tsx:64` (`consultarDisponibilidad`, fetch at :70; called at :288) | GET `/api/disponibilidad?llegada&salida[&propuesta]` (5 s timeout, after the double-submit guard is taken) | `{disponible:false}` → field error `no_disponible`, no POST; `true` → continue | any failure → continue to the POST (server authoritative) |
| `src/components/site/InquiryForm.tsx:313` (working tree, A.6; was :218) | POST `/api/solicitud` | 200 `{id}` | + 400 `llegada: no_disponible`; Turnstile reset on every non-200 |
| `src/components/panel/BloqueosManager.tsx:105, :158, :175` | POST `/panel/calendario/bloqueos`, POST / DELETE `/panel/calendario/bloqueos/<id>` | `{id, empalme}` / `{id}` | through `enviarPanel` |
| `src/components/panel/CalendarioAirbnb.tsx:94, :114, :127, :145` | POST `/panel/calendario/importar` (save, clear), `/sincronizar`, `/token` | `{mascara}`, `{resultado, eventos, en}`, `{url}` | 400 `url: invalid`, 409 `no_url` / `sync_superseded`, 502 `sync_failed` |
| `src/components/panel/ResenasManager.tsx:130, :244, :326, :370, :393` | POST `/panel/resenas/crear` or `/<id>`, translation save / retraducir, `/orden`, DELETE `/<id>`, show/hide | `{id, traducciones}` … | 400 `max_visibles`, field errors, 404 |
| `src/components/panel/AirbnbForm.tsx:50` | POST `/panel/airbnb/guardar` | saved values | 400 `fields` |
| `src/components/panel/DatosPagoForm.tsx` (`submit`) | POST `/panel/ajustes/guardar` | saved values `{banco, beneficiario, clabe, whatsapp}` | 400 `fields` (CLABE message chosen by length: 18 digits → control digit) |
| `src/components/panel/LlegadaForm.tsx` (`submit`) | POST `/panel/ajustes/llegada` | saved values `{lap, sjd, lto, mapa, indicaciones}` | 400 `fields` (time / link / directions messages; character counter on the directions) |
| `src/components/panel/PropuestaActions.tsx:125` | POST `/panel/propuestas/<id>/confirmada` | `{id, confirmada}` | 400 `fechas: required`, 404 |
| Airbnb's servers | GET `/calendario/<token>.ics` | RFC 5545 calendar (always one `VTIMEZONE`, even with zero blocks) | 404 on a wrong or regenerated token |
| hourly Cron Trigger (`src/worker.ts` `scheduled`) | outbound GET of the stored Airbnb iCal URL | records `sync_*` | records `error` + `detalle`; nothing on a lost URL race |

Every panel caller above sends through `src/components/panel/panelFetch.ts` `enviarPanel` (`redirect: "manual"`; `sesion` → `comun.sesionCaducada`, `red` → `comun.errorRed`, `rechazo` → the field / code errors), and changes what it shows only after a 2xx.

**Placeholder anchors (A.4 update).** With an Airbnb listing URL stored in `/panel/airbnb`, the three `#airbnb` anchors (`page.tsx` reviews link and booking button, reservar card) become that URL with `target="_blank" rel="noopener"`; without it they stay `#airbnb`. `#whatsapp` and `#instagram` are unchanged.

## A.6 Forms and dates change (`ajustes-formularios-fechas`), as built

Mapped 2026-12-03 by task fx-4.5 of run `cb3form-20261203063303` (uncommitted working tree on top of HEAD `c986f7b`). No route was added; two answers changed and every form with dates, errors or a textarea changed its DOM.

| Route | Change | Source |
|---|---|---|
| `/<lang>/`, `/<lang>/reservar`, `/<lang>/experiencias/{agua,tierra}` (InquiryForm H / R / X) | `llegada` / `salida` are the site's date picker: `input[type=text][role=combobox][data-campo-fecha]` with the same ids (`h-lle/h-sal`, `r-lle/r-sal`, `x-lle/x-sal`), names and labels, empty with the guide text unless prefilled from `?propuesta=`; one inline region `#<lle-id>-calendario[data-calendario]` (role dialog) below them; occupied nights struck from `GET /api/disponibilidad?desde&hasta`. Errors: one `div[role=alert][data-form-errors]` above the submit row (count line `p[data-resumen]` + links `a[data-error-link]`), messages `p#<id>-error` without role, focus and scroll to the first invalid field in document order. `mensaje` grows from 96 px to 309 px | `src/components/site/InquiryForm.tsx`, `src/components/forms/*` |
| `/panel/calendario` | block create / inline edit: `#nb-llegada/#nb-salida` and `#b<id>-llegada/-salida` pickers (struck nights from server-read rows; the block being edited excluded), `nota` grows; shared summary and warnings; the Airbnb import-URL form gains the summary | `src/components/panel/BloqueosManager.tsx`, `CalendarioAirbnb.tsx`, `src/app/panel/calendario/page.tsx` |
| `/panel/propuestas/nueva`, `/panel/propuestas/<id>/editar` | `#p-llegada/#p-salida` range picker (own proposal excluded when editing), `#p-vigente_hasta` single-date picker, growing textareas, summary with links for server 400 fields | `src/components/panel/PropuestaForm.tsx`, both pages |
| `/panel/resenas`, `/panel/airbnb` | review text and translations grow; summary and warnings through the shared components | `ResenasManager.tsx`, `AirbnbForm.tsx` |
| `/panel/solicitudes/<id>` | `EstadoForm` saves in place (A.3 row); a refusal shows the shared warning instead of a raw JSON page | `src/components/panel/EstadoForm.tsx` |

## A.7 Proposal document and deposit change (`propuesta-documento-anticipo`), as built

Mapped 2026-12-04 by task 5.4 of run `cb4prop-20261204033625` (uncommitted working tree on top of HEAD `d65409d`). No route was added; one page changed its DOM and four routes gained a 409.

| Route | Change | Source |
|---|---|---|
| `/<lang>/p/<slug>` (active, valid) | A PDF-like document: site header (minimal), ONE ivory section with `article[data-propuesta-doc][lang=<idioma>]` holding `section[data-doc-seccion]` in this order: `encabezado` (a section, not a `<header>`: print-only logo, "Casa Blackaller", "Descargar PDF" `button[data-descargar-pdf]` → `window.print()`, "propuesta para", `h1` = grupo, idioma, válida hasta), `datos` (`data-meta` llegada, salida, noches, personas), `itinerario` (only with days), `conceptos` (`.price` rows + total), `incluye` (only when not empty), `anticipo` (only with a total); then `forma-pago` (`PropuestaFormaPago`, Run 4 item 8: rendered only when something applies — the card button `form[data-pago-tarjeta]` POSTing to `/api/propuestas/<slug>/pago` when `puedePagarConTarjeta` (Stripe configured, vigente, not confirmada, anticipo > 0 in MXN; built in stage 2, change `pago-propuesta`), the return notice `p[data-pago-aviso=ok|cancelado|error][role=status]` read from `?pago=` (`ok` replaces the card button and never confirms; hidden in print; none on a confirmada proposal), "Reserva confirmada" `[data-pago-confirmada]` for a confirmed proposal, the transfer block `[data-pago-transferencia]` (banco, beneficiario, CLABE in groups, referencia = folio `CB-####`, anticipo) when banco + beneficiario + CLABE exist, the `wa.me` link `[data-pago-whatsapp]` with the folio message when a number exists; print hides both buttons) and the screen-only `[data-doc-acciones]` row (Confirmar propuesta → `/<lang>/reservar?propuesta=<slug>`, WhatsApp, private note); footer. No hero photo, no coloured section. Print (`@media print`): header, footer, Descargar PDF and the closing row hidden, logo shown. Unknown and unavailable branches unchanged. | `src/app/[lang]/p/[slug]/page.tsx`, `src/styles/propuesta-documento.css` |
| `/panel/propuestas/nueva`, `/panel/propuestas/<id>/editar` | Zero days at first ("Agregar día", "Quitar día" on every day); the anticipo fieldset `[data-anticipo]` after the total row; a 409 marks `#p-llegada` with the clash text and the summary link "llegada" | `src/components/panel/PropuestaForm.tsx` |
| `POST /panel/propuestas/crear`, `POST /panel/propuestas/<id>`, `POST /panel/propuestas/<id>/confirmada` (`true`), `POST /panel/propuestas/<id>/activa` (`true`) | `409 {error:"ocupada", fields, choques}` when a night is occupied (INTEGRATION_MAP 0.20); nothing written | `src/lib/server/panel-propuestas.ts` |
| `/panel/propuestas` (list) | Reactivar refused on occupied nights shows the clash text in the row alert | `src/components/panel/PropuestaActions.tsx` |

## A.8 Fixed header, hero contrast and section names (`header-fijo-contraste-nombres`), as built

Mapped 2026-12-04 by task 4.1 of run `cb5hdr-20261204061949` (uncommitted working tree on top of HEAD `d380a95`). No route was added; this supersedes the header and home-section parts of §2.1, §2.2 and §3.2–3.3 below for the current app.

- **Header (§2.2) — dock and bar.** Every public page (`/<lang>/`, `experiencias/agua|tierra`, `reservar`, `gracias`, `aviso-de-privacidad`, `p/<slug>`) renders `div.hdr-dock[data-variante="hero|light|minimal"][data-estado]` > `div.hdr-bar` > `header.hdr`, in the same place as before. States: `arriba` (server default; both wrappers `display: contents`, the page top is unchanged) and `solido` (once the header's top edge goes above the viewport: the dock keeps the measured height, the bar is `position: fixed; top: 0; z-index: 40`, spanning the dock parent — full width, or the form column of `/reservar` above 980 px; on `/reservar` at ≤ 980 px the header turns solid only when it reaches the top, below the photo). Solid look: ivory `#F6F1EB`, charcoal text, 1 px `rgba(42,40,41,.15)` bottom line; hero variant shows `isotipo.png` and the Reservar `btn-ink` look. Z-order: bar 40 < mobile menu `.mnav` 50. Print: `.hdr-dock{display:none!important}` (no header, no reserved space).
- **Menu button.** At ≤ 980 px the header shows a hamburger icon (inline SVG, three lines, no text) named "Abrir menú" (`chrome.menuOpen`), `[data-menu-open]`, 44 × 44 px; it opens `.mnav` as before. Escape, "Cerrar" (text) and every menu link close the menu; focus returns to the icon without scrolling.
- **Nav (§2.2) and menu (§2.1).** Desktop nav: La casa (`#casa`) · Experiencias (`/experiencias/agua`) · Cómo llegar (`#llegar`). Menu: La casa · Galería · Experiencias · Agua · Experiencias · Tierra · Cómo llegar · Reservar. No Habitaciones link (owner choice D-37).
- **Home sections (§3.2–3.3).** `#casa` "02 — la casa" holds the house text, photo, floor plan AND the rooms block `div#habitaciones` (RoomsTabs, heading "Dormir con la ventana abierta.") on the casa colour. Tabs: 01 huéspedes, 02 la casa, 03 galería, 04 experiencias, 05 la mesa, 06 cómo llegar, 07 bitácora, 08 postales, 09 reservar. `/<lang>#casa` and `/<lang>#habitaciones` keep working; every `[id]` inside `.cb` has `scroll-margin-top: --hdr-h + 36px`, so anchors land below the bar with the section tab visible.
- **Hero (item 11, owner amendment of run cb6trans).** On `/<lang>/` only: the hero veil is `rgba(42,30,28,.68)` instead of `.26` at every width, at the top and after scrolling; no band behind the header. The header's colour switch fades in 0.45 s. Hero inactive language codes at opacity 1 at the top.

## A.10 Home navigation (`navegacion-home`), as built

Mapped 2026-12-05 by run `cb9nav-20261204220000` (working tree on top of `bf1859f`, not committed). Supersedes the nav / menu targets of A.8 and A.9, the home tabs of A.8, and the "La casa" link of A.9.

- **Nav and menu go to the home's sections.** Desktop nav: La casa `#casa` · Experiencias `#experiencias` · Cómo llegar `#llegar`. Menu: La casa `#casa` · Galería `#galeria` · Experiencias · Agua `#agua` · Experiencias · Tierra `#tierra` · Cómo llegar `#llegar` · Reservar `#reservar`. On the home (`/<lang>` and `/<lang>/`) the hrefs are bare hashes (same-document smooth scroll); elsewhere `/<lang>#<id>`. Instant under reduced motion. The header's Reservar button (and the hero's) still opens `/<lang>/reservar`. On `/la-casa` and the experience pages the matching nav link stays underlined with `aria-current="true"`.
- **Section entries.** `#casa` "Ver toda la casa" → `/la-casa`; `#agua` / `#tierra` (ids on the two world articles inside `#experiencias`) → their experience pages; `#reservar` "Ver la página de reserva" → `/reservar`.
- **Home sections.** `#mesa` removed. Tabs: 01 huéspedes, 02 la casa, 03 galería, 04 experiencias, 05 cómo llegar, 06 salidas, 07 postales, 08 reservar. Bitácora title "Del mar a la sierra.".
- **Hero.** No `<video>` (hero.mp4 never existed; no request for it). Header states `arriba` → `sobre-foto` (fixed, transparent, hero colours, while the hero is behind the bar; the hero's own content fades in the 64 px above the bar) → `solido` (ivory, once the hero has passed); 0.7 s colour fade.
- **Volver arriba.** `button.volver-arriba[data-volver-arriba]` on `/<lang>/` (after the hero) and `/<lang>/la-casa` (after one viewport), bottom right; returns to the top and focuses the header.
- **Experience pages.** `nav.switch` "Experiencias": Agua, Tierra in that order on both pages; the current one `btn-ink`, `aria-current="page"`. The "temperatura de esta página" label and strip are gone. "Paquetes" unchanged.
- **/la-casa.** "Fotos adicionales" shows 2 photos (staircase, hallway); 86 photos in total.

## A.9 Owner media and the house tour (`medios-la-casa`), as built

Mapped 2026-12-04 by run `cb8llegar-20261204190000`, part B (working tree on top of HEAD `1ae0f53`, not committed).

- **New route `/[lang]/la-casa`** (`src/app/[lang]/la-casa/page.tsx`, static, no D1 read; in `PUBLIC_PATHS`, sitemap, hreflang; OG = first tour photo's 1200 px JPG). Header `light` with `activeCasa` (La casa underlined, `aria-current="page"`); intro (kicker, `h1` "La casa", listing facts line); `.lc` grid: `nav.lc-indice` (ordered links to the 16 sections; sticky under the bar above 980 px, one scrollable row below) and `.lc-secciones` (`section#<id>.lc-sec[data-seccion]`: "NN / 16 · N fotos", `h2`, listing amenity line `.linea` when the listing has one, `GaleriaFotos` mosaic); closing line + "Solicitar fechas" (`/reservar`); Footer `#3A2F33`. Sections (Airbnb tour order, `src/lib/medios/la-casa.ts`): alberca, patio, sala, cocina, comedor, recamara-1..4 (each with its Baño completo), medio-bano, balcon-terrazas, gimnasio, lavado, jacuzzi, exterior, adicionales.
- **Lightbox** (`GaleriaFotos`): each thumbnail is a `button.gf-celda` named "Ampliar foto n de total: alt" → native `dialog.gf-lb` (`showModal`) named "Fotos de <sección>": counter `[data-contador]` (aria-live), "Cerrar", photo + alt caption, "Foto anterior/siguiente"; ArrowLeft/Right and swipe wrap; Escape/Cerrar close and focus returns to the thumbnail.
- **New route `GET|HEAD /media/[...key]`** (`src/app/media/[...key]/route.ts` → `src/lib/server/medios.ts`): R2 `MEDIA` objects `media/<id>/<n>.<avif|webp|jpg|mp4|webm>`; 404 `no-store` otherwise; 503 without the binding.
- **Nav.** Header "La casa" and menu "La casa" → `/<lang>/la-casa` (were `#casa`); the footer is unchanged (a footer link wrapped its bottom row on phones and broke the static parity of reservar / gracias, D-64). `#casa` and `#habitaciones` remain valid anchors; the home links to the tour with "Ver toda la casa" (`[data-ver-casa]`).
- **Home (§3).** Hero: `<picture>` of R2 photo `dsc08996` (eager, `fetchpriority=high`, AVIF srcset preloaded) under the `video.bg` (no poster attribute). Floor plan spots 04 "Recámaras", 05 "Gimnasio" (was "Casa de huéspedes"), 06 Fosa "parte de la casa" with its photo. Rooms: tabs "Recámara 1–4" + bed line (`.camas`), each panel the photos of that bedroom and its bathroom (5–7, variable; no controls with one photo). Gallery tab 0 "Mañana" (was "Amanecer").
- **Agua (§4.2).** Band figure = `VideoBucle` (`[data-video-bucle="poster|video"]`): poster `<Foto>`; the `<video>` (muted, loop, playsinline, autoplay, preload none) is created only near the viewport, paused off-screen, never under reduced motion.
- **Tierra (§4).** New `section#salida` after the band (same colour, no tab): `h2` "La salida a las pinturas." and a `GaleriaFotos` strip (`role=region`, 15 photos) with the same lightbox. Package 02 photo from R2.

> Part B sections 11 (Entry Conditions) and 13 (API Endpoint Catalog) describe the retired static site; for the current app they are superseded by A.1, A.3 and A.5.

## A.11 Packages (`paquetes-panel`), as built

Mapped 2026-12-05 by run `cb9nav-20261204220000` stage 2 (working tree, not committed). Supersedes the "Paquetes unchanged" note of A.10.

- **`/panel/paquetes`** (force-dynamic, panel access): header link "Paquetes" after "Ajustes" (seven sections). `section[data-mundo="agua"|"tierra"]` with `ol[data-paquetes] > li[data-paquete-id][data-clave][data-activo]`; per row Editar · Subir · Bajar · Ocultar / Mostrar · Borrar (in-row confirmation "Sí, borrar" / Cancelar). Form "Nuevo paquete" after the lists: mundo, nombre, descripción corta, duración / nivel / incluye (optional), `details[data-traducciones-paquete]` with English / French / German, "visible en el sitio".
- **JSON routes** (guard-first, 16 KiB): `POST /panel/paquetes/crear` → `{id, clave}`; `POST /panel/paquetes/[id]` → `{id}`; `DELETE /panel/paquetes/[id]` → `{id}`; `POST /panel/paquetes/orden` `{mundo, ids}` → `{ok:true}`. Errors 400 `{error:"validation", fields}`, 401/403, 404 `not_found`, 405, 413, 500 `storage`, 503 `unavailable`.
- **`/<lang>/experiencias/agua|tierra`** are now dynamic (D1 on every request). The Paquetes section lists the world's active packages in `orden`; each card's details line (`[data-pkg-detalles]`) only when captured; no active package → no Paquetes section and the request tab reads "<mundo> · 03 …". The paquete select's options are the active keys plus `aun-no-se`.
- **`/panel/solicitudes/[id]`** shows the package's Spanish name from D1.

# Part B — Baseline static site at `6ae98cd` (retired; original map, verbatim)


Citations are `file:line`. This is the behaviour/structure contract for the Next.js migration (components named in `requirements/R01-migracion-nextjs.md`: Header, MobileMenu, Footer, LanguageSwitcher, Section, ReviewsCarousel, FloorPlan, RoomsTabs, TimeOfDayGallery, ExperienceWorlds, PackageCard, Stepper, InquiryForm, Postcard, PostcardShare). Visual values live in `docs/DESIGN_MAP.md`; structure/modules in `docs/CODEBASE_MAP.md`.

### Prior context from MemPalace

No prior context found. No per-workspace palace exists; `route-maps` / `design-maps` rooms could not be searched. Clean-room map.

## 1. Route Inventory

No client-side router; every route is a separate file. All links are relative `*.html` hrefs. There is no 404 page, no sitemap, no i18n path.

| # | URL (file) | Title (`<title>`) | Type | Robots | `og:image` | Layout family |
|---|---|---|---|---|---|---|
| 1 | `/index.html` (`/`) | Casa Blackaller · La Paz, Baja California Sur | static, long-scroll, 11 sections | indexable | `assets/img/terraza-atardecer.jpg` | Hero header (white isotipo) |
| 2 | `/experiencias-agua.html` | Agua · Centro de buceo · Casa Blackaller | static | indexable | `assets/img/agua-tortuga.jpg` | Light header (logo horizontal) |
| 3 | `/experiencias-tierra.html` | Tierra · Sierra y desierto · Casa Blackaller | static | indexable | `assets/img/tierra-sierra-san-francisco.jpg` | Light header |
| 4 | `/reservar.html` | Reservar · Casa Blackaller | static, split layout | indexable | `assets/img/silla-tejida.jpg` | Light header inside right column |
| 5 | `/gracias.html` | Solicitud recibida · Casa Blackaller | dynamic via query string (client-side fill) | `noindex, nofollow` (`gracias.html:8`) + robots.txt Disallow | `assets/img/terraza-atardecer.jpg` | Light header, NO footer |
| 6 | `/propuesta-privada.html` | Propuesta privada · Casa Blackaller | static template (one per client later, R07) | `noindex, nofollow` (`propuesta-privada.html:8`) + robots.txt Disallow | `assets/img/agua-buzo.jpg` | Minimal header (logo + chip), no nav |

Meta descriptions: index `B&B boutique frente al Mar de Cortés, con centro de buceo y experiencias en la sierra y el desierto.` (`index.html:7`); agua `Buceo en el Mar de Cortés desde Casa Blackaller.` (`:7`); tierra `Sierra de la Laguna, pinturas rupestres y el Volcán de las Tres Vírgenes.` (`:7`); reservar `Confirmamos disponibilidad personalmente.` (`:7`); gracias `Gracias por escribirnos.` (`:7`); propuesta `Propuesta privada.` (`:7`). `og:title` = `<title>`, `og:description` = description. All pages: `<html lang="es">`, `theme-color #E7D2C3`, favicon `assets/img/isotipo.png`. `robots.txt`: `User-agent: *`, `Disallow: /propuesta-privada.html`, `Disallow: /gracias.html`.

### Dynamic Routes

No path params. The only dynamic input is the QUERY STRING on `/gracias.html`:

| Param | Type (inferred) | Consumer | Source forms |
|---|---|---|---|
| `nombre` | string | `[data-q=nombre]` x2 (`gracias.html:44,57`) | all 4 forms |
| `correo` | string (email) | `[data-q=correo]` (`:58`) | all 4 forms |
| `telefono` | string | `[data-q=telefono]` (`:58`) | home form (`index.html:381`), reservar (`reservar.html:55`) |
| `huespedes` | numeric string | `[data-q=huespedes]` (`:60`) | all 4 forms |
| `llegada` | `YYYY-MM-DD` | `[data-q=llegada]` (`:59`) | all 4 forms |
| `salida` | `YYYY-MM-DD` | `[data-q=salida]` (`:59`) | all 4 forms |
| `mensaje` | string | NOT displayed | all 4 forms |
| `paquete` | string | NOT displayed | experience forms only |
| `origen` | `experiencias-agua` / `experiencias-tierra` | NOT displayed | experience forms only (hidden) |

Rule (`main.js:95-97`): if the param is missing or empty the bracket placeholder text stays (e.g. `[Nombre]`, `[correo]`, `[teléfono]`, `[dd/mm]`, `[n]`). Date today is client-side (`[data-today]`, `es-MX`, `{day:'2-digit',month:'short',year:'numeric'}`, `main.js:98`).

## 2. Shared components (identical on every page unless noted)

### 2.1 Mobile menu `MobileMenu` — `index.html:20-24` (same lines in every page)

`<div class="mnav" data-menu hidden role="dialog" aria-label="Menú">` as FIRST child of `.cb`, hidden by default.

1. `<button type="button" class="btn btn-line close" data-menu-close>Cerrar</button>` (right-aligned via `.mnav .close`).
2. Links, in order (label -> href): `La casa` -> `index.html#casa`; `Habitaciones` -> `index.html#habitaciones`; `Galería` -> `index.html#galeria`; `Experiencias · Agua` -> `experiencias-agua.html`; `Experiencias · Tierra` -> `experiencias-tierra.html`; `Cómo llegar` -> `index.html#llegar`; `Reservar` -> `reservar.html`.
3. `<div class="lang" role="group" aria-label="Idioma" style="margin-top: 20px">` buttons `es`(on) `en` `fr` `de` (`aria-pressed`).

Behaviour: opened by `[data-menu-open]` (header "Menú" button, visible only <=980 container); open sets `hidden=false` and `body{overflow:hidden}`; closes on the Close button or on ANY click of a link inside the menu (`main.js:90-93`). Visible only when opened; `.mnav` is `position:fixed; inset:0; z-index:50`, ivory `#F6F1EB` + grain, flex column, padding `28px 24px`, gap 8px, links Josefin Sans 300 34px/1.2, padding `10px 0`, bottom border `rgba(42,40,41,.15)`. Not shown by the `Menú` button above 980 (the button is `.only-m`).

### 2.2 Header variants (`Header`)

| Variant | Used on | Colour | Logo | Nav | Right cluster | Lines |
|---|---|---|---|---|---|---|
| **Hero / white** | `index.html` only | `color:#F6F1EB` (over photo/video) | `assets/img/isotipo-blanco.png`, `width:44px; height:auto` | links | lang (`hide-m`) + `btn btn-sand` "Reservar" | `index.html:29-39` |
| **Light / horizontal** | agua, tierra, reservar, gracias | `color:#2A2829` | `assets/img/logo-horizontal.png`, `width:188px; height:auto` | links | lang (`hide-m`) + `btn btn-ink` "Reservar" | agua/tierra `:26-36`, reservar `:36-46`, gracias `:26-36` |
| **Minimal** | propuesta-privada | `color:#2A2829` | `logo-horizontal.png` 188px, link to `index.html` | NONE | `<span class="mono chip" style="color:#5D4A50">propuesta privada · enlace no listado</span>` | `propuesta-privada.html:26-29` |

Common markup (hero & light): `<header class="hdr pad wrap" style="color:…">` containing, in order: `<nav class="links" aria-label="Principal">` (4 links), a `Menú` button, the logo link, and a right `div` (`display:flex; align-items:center; gap:18px`) with the `.lang.hide-m` group and the CTA.

- Nav links (label -> href): `La casa` -> `index.html#casa`; `Habitaciones` -> `index.html#habitaciones`; `Experiencias` -> `experiencias-agua.html`; `Cómo llegar` -> `index.html#llegar`. On agua and tierra the `Experiencias` link additionally has `style="border-bottom:1px solid currentColor; padding-bottom:6px"` (active state); on tierra it still points at `experiencias-agua.html` (`experiencias-tierra.html:28`).
- Menu button: `<button type="button" data-menu-open class="only-m btn btn-line" style="min-height:44px; padding:0 18px; color:<header colour>" aria-label="Abrir menú">Menú</button>`.
- Logo link: `<a href="index.html" aria-label="Casa Blackaller — inicio" style="display:flex; justify-content:center">` + `<img alt="Casa Blackaller">`.
- Lang (header): `<div class="lang hide-m" role="group" aria-label="Idioma">` buttons `es`(on, `aria-pressed=true`) `en` `fr` `de`.
- CTA: `<a class="btn btn-sand|btn-ink" href="reservar.html" style="min-height:44px; padding:0 22px">Reservar</a>`.
- Position in page: the hero header sits INSIDE `.hero` (over `.veil`); on agua/tierra/gracias it is the first child of the first `.sec` (which has `padding-top:0`); on reservar it is the first child of `<main class="sec">` in the right column; on propuesta it is the first child of the first `.sec`.
- Responsive: <=980 container: `.links` hidden, `Menú` button shown. <=760: `.lang.hide-m` hidden (so no header lang at mobile; lang is in the menu and footer).

### 2.3 Footer `Footer` (variants by colour only)

`<footer class="sec" style="--c:<COLOUR>; color:#F6F1EB; padding-top:clamp(80px,8cqw,120px); padding-bottom:48px">`, first child `.tab` with text `hasta pronto`. Body is identical on all pages that have it:

1. Row `pad wrap`, `display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:48px; align-items:start`, 4 columns:
   - Column wrappers: col 1 `display:flex; flex-direction:column; gap:20px`; cols 2-4 `display:flex; flex-direction:column; gap:10px` (`index.html:394,397,402,408`).
   - col 1: `logo-vertical-blanco.png` `width:190px; height:auto`.
   - col 2: `mono` (opacity .7) `ubicación`; `small` `Pedregal, La Paz<br>Baja California Sur, México`; `small` (opacity .75) `Frente al Mar de Cortés`.
   - col 3: `mono` (opacity .7) `contacto`; `small` `[correo de reservaciones]`; `small` `[WhatsApp +52 —]`; `small` `@[instagram]` (all plain text, NOT links).
   - col 4: `mono` (opacity .7) `idioma`; `.lang` group (`style="margin-left:-6px"`) buttons `español`(on) `english` `français` `deutsch`.
2. Row `pad wrap` `margin-top:72px; padding-top:24px; border-top:1px solid rgba(246,241,235,.18); display:flex; flex-wrap:wrap; gap:16px 32px; justify-content:space-between`: `<p class="mono" style="opacity:.7">© Casa Blackaller</p>` and `<a class="mono" href="#privacidad" style="opacity:.85">aviso de privacidad</a>`.

| Page | Footer `--c` | Lines |
|---|---|---|
| index | `#3A2F33` | `index.html:391-417` |
| experiencias-agua | `#1B2E33` | `experiencias-agua.html:128-154` |
| experiencias-tierra | `#3A2A22` | `experiencias-tierra.html:128-154` |
| reservar | `#3A2F33` | `reservar.html:69-95` |
| propuesta-privada | `#22393F` | `propuesta-privada.html:66-92` |
| gracias | NO FOOTER | — |

Print: footer is hidden by `.cb > footer` (all footers are direct children of `.cb`).

### 2.4 Section cut `Section` (+ `.tab`)

`<section class="sec" [id] style="--c:<bg>[; color:<fg>]">` + `<div class="tab"><span class="dot"></span><span class="mono">LABEL</span></div>` first child. The tab sits above the section top edge at `left:clamp(20px,6cqw,96px)`. The first section on experience/gracias/propuesta/reservar pages has NO tab (it carries the header). Footer tab text `hasta pronto`.

### 2.5 `LanguageSwitcher`

Visual only (`main.js:81-88`). Per group: click toggles `.on` and `aria-pressed` (true on clicked, false others). Four labels: es/en/fr/de (menu, header) or español/english/français/deutsch (footer). Groups do not sync (3 per page on index/agua/tierra/reservar; 2 on gracias = menu + header, no footer; 2 on propuesta = menu + footer, no header group, menu unreachable so only the footer group is reachable). No navigation, no storage, `lang` attr stays `es`. R02 will replace this.

## 3. Page: `/index.html`

`<body><div class="cb">` [MobileMenu] [hero] [sections] [footer]`</div>`. Section order and ids (all `--c` are inline on the `<section>`):

| # | id | Tab label | `--c` | Text colour | Layout class | Lines |
|---|---|---|---|---|---|---|
| 0 | `inicio` (`<section class="hero">`) | — (no tab) | hero bg `#3A2F33`, video+veil | `#F6F1EB` | `.hero` | 26-49 |
| 1 | `huespedes` | `01 — huéspedes` | `#F6F1EB` | default ink | `.rev` | 51-100 |
| 2 | `casa` | `02 — la casa` | `#EFE4DA` | default | `.casa` + `.plan` | 102-168 |
| 3 | `habitaciones` | `03 — habitaciones` | `#F6F1EB` | default | `.rooms` | 170-222 |
| 4 | `galeria` (`data-gallery`) | `04 — galería` | `#E7D2C3` initial (JS-mutable) | `#2A2829` initial (JS-mutable) | `.tod` + `.gal` | 224-247 |
| 5 | `experiencias` | `05 — experiencias` | `#E7D2C3` | default | `.exp` | 249-273 |
| 6 | `mesa` | `06 — la mesa` | `#EFE4DA` | default | `.mesa` | 275-286 |
| 7 | `llegar` | `07 — cómo llegar` | `#F6F1EB` | default | `.llegar` | 288-313 |
| 8 | `bitacora` | `08 — bitácora` | `#EFE4DA` | default | `.ig` | 315-332 |
| 9 | `postales` | `09 — postales` | `#F6F1EB` | default | `.posts` | 334-364 |
| 10 | `reservar` | `10 — reservar` | `#E7D2C3` | default | `.book` | 366-389 |
| F | (footer, no id) | `hasta pronto` | `#3A2F33` | `#F6F1EB` | grid | 391-417 |

Note the ids `casa`, `galeria`, `habitaciones`, `llegar` are link targets of the nav/menu (`index.html#…`). Sections `reservar`, `huespedes`, `experiencias`, `mesa`, `bitacora`, `postales`, `inicio` are not linked from anywhere (every "Reservar" link goes to `reservar.html`, never `#reservar`).

### 3.0 `#inicio` hero (`index.html:26-49`)

Component tree:
- `<video class="bg" autoplay muted loop playsinline preload="metadata" poster="assets/img/terraza-atardecer.jpg" aria-hidden="true"><source src="assets/video/hero.mp4" type="video/mp4"></video>` (file absent; poster shown). `.bg` = absolute cover.
- `<div class="veil">` rgba(42,30,28,.26).
- [Header, hero/white variant] (`:29-39`).
- `<div class="mid pad fade">` (`:40-45`): `logo-vertical-blanco.png` `style="width:clamp(170px,16cqw,240px); height:auto"`, alt `Casa Blackaller`; `<h1 class="disp h2" style="max-width:15em">Vivir dentro de una pintura.</h1>`; `<p class="mono" style="opacity:.9">pedregal · la paz · baja california sur</p>`; `<a class="btn btn-sand" href="reservar.html" style="margin-top:8px">Reservar</a>`.
- `<div class="bot pad wrap" style="width:100%">` (`:46-48`): `<p class="mono" style="opacity:.8">desliza</p>` (text only, no scroll behaviour).

### 3.1 `#huespedes` reviews (`:51-100`) — `ReviewsCarousel`

- Left column (`display:flex; flex-direction:column; gap:18px`): `mono #5D4A50` `lo que dicen en airbnb`; `p.disp` `[ — ]` (`font-size:clamp(64px,7cqw,104px); line-height:1`); `p.small #5D4A50` `Calificación real de Airbnb · pendiente<br>[n] reseñas verificadas`; `<a class="lnk" href="#airbnb" style="align-self:flex-start; margin-top:10px">Ver anuncio en Airbnb</a>`.
- Right column: `<div data-carousel style="display:flex; flex-direction:column; gap:36px">`.
  - 10 `<figure class="slide" data-slide="0..9" style="margin:0; display:flex; flex-direction:column; gap:36px">` (inline at `index.html:62,65,…,89`; the 36px quote-to-caption gap sets carousel height; slide 0 visible; 1-9 `hidden`), each: `<blockquote class="disp" style="margin:0; font-size:clamp(26px,2.8cqw,40px); line-height:1.32; max-width:22em">“Reseña real de Airbnb pendiente (NN). Aquí va el texto completo del huésped, sin editar, en su idioma original.”</blockquote>` (NN = 01..10, curly quotes) and `<figcaption class="mono">[nombre del huésped] · [mes, año] · reseña NN de 10</figcaption>`.
  - Controls row `display:flex; flex-wrap:wrap; justify-content:flex-end; align-items:center; gap:24px; padding-top:24px; border-top:1px solid rgba(42,40,41,.18)`: `.dots role="group" aria-label="Reseña"` with 10 `<button type="button" data-dot="0..9" aria-label="Reseña 1..10">` (index 0 has `.on`); `.arrows` with `<button type="button" data-prev aria-label="Reseña anterior">` and `<button type="button" data-next aria-label="Reseña siguiente">` (18x18 SVG chevrons, `viewBox 0 0 18 18`, `stroke currentColor 1.2`, round linecap/linejoin; prev `M11 3.5 5.5 9l5.5 5.5`, next `M7 3.5 12.5 9 7 14.5`).
- Reveal overlap (inferred from selector, not executed): the reveal selector `.sec h2, .sec figure, .post, .card, .world` (`main.js:102`) also matches these 10 `figure.slide` (9 shipped `hidden`), so JS adds `.reveal` (opacity 0, translate 14px) to display:none slides; they get `.in` only once first shown, so a reveal fade is layered on the carousel's `hidden` toggle.
- Interaction: next/prev wrap around modulo 10; dot click goes to index; active dot `.on` + `aria-current="true"` (others `"false"` after first interaction; initial HTML has no aria-current). The "counter" is the visible slide's figcaption (`reseña 04 de 10`), not a separate element. Acceptance (R01 #2): click `Reseña siguiente` 3x -> caption `reseña 04 de 10`, dot index 3 active; dot 10 (`data-dot=9`) -> `reseña 10 de 10`.

### 3.2 `#casa` (`:102-168`) — `FloorPlan`

Container `pad wrap`:
- `.casa` grid: left `div` (flex column, gap 28px, padding-bottom 8px): `<h2 class="disp h2">Una casa abierta al Mar de Cortés.</h2>`; `p.lead` `Concreto, madera y piedra que se entibian con el sol de la tarde. Los ventanales se recorren y la casa entera se vuelve terraza.`; `p.mono` `#5D4A50` `line-height:2` `alberca · jacuzzi · fosa de buceo<br>gimnasio · canchas de tenis del residencial`. Right: `<figure style="margin:0; aspect-ratio:4/3"><img class="photo" src="assets/img/casa-fachada.jpg" alt="Fachada de concreto y madera con terrazas y cactus"></figure>` (no lazy).
- `.plan` grid (8fr / 4fr, `margin-top:clamp(72px,8cqw,120px)`):
  - `.planbox` (16/10): `<svg viewBox="0 0 800 500" fill="none" aria-hidden="true" stroke="#A98C79" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">` with 7 paths (`:117-123`): outline `M90 70 H560 V300 H90 Z`; walls `M240 70 V210 M240 250 V300 M400 70 V140 M400 180 V300 M90 190 H200 M440 190 H560`; room `M600 90 H730 V230 H600 Z M600 170 H660`; dashed terrace `M90 300 V400 Q90 410 100 410 H700 Q710 410 710 400 V300` (`2 6`); pool `M150 335 H520 V378 H150 Z` stroke `#7E9AA2`; jacuzzi `M560 335 Q600 330 610 360 Q600 385 560 380 Z` `#7E9AA2`; sea line `M60 460 Q300 440 520 452 T760 446` `#7E9AA2` dashed `1 7`. Overlay: 6 hotspot buttons + caption `p.mono` (`position:absolute; left:18px; bottom:14px; color:#5D4A50; font-size:12px`) `planta ilustrativa · sustituir por el CAD del cliente`.
  - Spots (`button.spot`, `type=button`, `data-spot`, `aria-label`, `aria-pressed`; position inline `left/top` %; `.on` = filled plum; spot 0 initially `on`):

    | data-spot | label (text / aria-label) | left | top |
    |---|---|---|---|
    | 0 | `01` / Terraza y alberca | 42% | 71% |
    | 1 | `02` / Sala | 21% | 26% |
    | 2 | `03` / Comedor y cocina | 40% | 32% |
    | 3 | `04` / Habitaciones | 60% | 26% |
    | 4 | `05` / Casa de huéspedes | 83% | 30% |
    | 5 | `06` / Fosa de buceo | 73% | 72% |

  - Panels (right column of `.plan`), `data-spot-panel="0..5"` each `style="display:flex; flex-direction:column; gap:18px"`, panel 0 visible, 1-5 `hidden`. Structure: `<div style="aspect-ratio:4/3">` (image or `.ph`), `p.mono #5D4A50` `NN / 06`, `h3.disp.h3`, `p.small`.

    | # | image | alt / placeholder | h3 | text |
    |---|---|---|---|---|
    | 0 | `terraza-atardecer.jpg` (lazy) | Terraza y alberca | Terraza y alberca | Piedra, camastros y el mar enfrente. El lugar de cada atardecer. |
    | 1 | `comedor-noche.jpg` (lazy) | Sala | Sala | Doble altura, arte y un sofá largo mirando al jardín. |
    | 2 | `comedor-amanecer.jpg` (lazy) | Comedor y cocina | Comedor y cocina | Una mesa de madera para todos, abierta a la terraza. |
    | 3 | `.ph` `foto del espacio · pendiente` | — | Habitaciones | Planta alta, terrazas propias hacia el mar. |
    | 4 | `.ph` `foto del espacio · pendiente` | — | Casa de huéspedes | Independiente, a unos pasos de la casa principal. |
    | 5 | `.ph` `foto del espacio · pendiente` | — | Fosa de buceo | En el residencial: práctica antes de salir al mar. |

    `.ph` = `<div class="ph" style="height:100%"><img class="iso" src="assets/img/isotipo.png" alt=""><span class="mono">…</span></div>`.
- Interaction: click spot k -> spot k `.on`/`aria-pressed=true`, others false; panel k visible. Acceptance (R01 #3): spot `06` -> panel `Fosa de buceo` visible, `06` has `aria-pressed="true"`.

### 3.3 `#habitaciones` (`:170-222`) — `RoomsTabs`

- Left (wrapper `<div style="display: flex; flex-direction: column; gap: 28px">`, `index.html:173`): `h2.disp.h2` `Dormir con la ventana abierta.`; `<div class="rlist" role="tablist" aria-label="Habitaciones">` with 4 `button type=button role=tab data-room aria-selected` (room 0 `.on`/true): each `<span class="disp h3" style="font-size:22px">LABEL</span><span class="mono">0N</span>`. Labels: `Habitación 01 · [nombre]`(01), `Habitación 02 · [nombre]`(02), `Habitación 03 · [nombre]`(03), `Casa de huéspedes`(04).
- Right: 4 `div[data-room-panel=0..3][role=tabpanel]` (panel 0 visible). Each contains:
  - `<div data-carousel style="display:flex; flex-direction:column; gap:28px">` with 3 `.rstage[data-slide=0..2]` (slide 0 visible) each `.ph` + isotipo + `span.mono`: `Habitación 01 · [nombre] · foto 1 de 3 · pendiente` (2/3, 3/3) — panels 1,2 analogous with `Habitación 02/03 · [nombre]`; panel 3: `Casa de huéspedes · foto N de 3 · pendiente`.
  - Controls: `div` `display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:20px` with `.dots role="group" aria-label="Foto"` (3 dots `data-dot`, `aria-label="Foto 1..3"`) and `.arrows` (`data-prev aria-label="Foto anterior"`, `data-next aria-label="Foto siguiente"`), same chevron SVG as 3.1 (`viewBox 0 0 18 18`, prev `M11 3.5 5.5 9l5.5 5.5`, next `M7 3.5 12.5 9 7 14.5`, stroke currentColor 1.2, round caps/joins).
  - Info grid `display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:24px 48px; margin-top:28px`: `p.small` `Descripción breve de la habitación · pendiente. Dos líneas sobre la luz, la vista y el silencio.`; `div` (flex column gap 8) with two `p.mono #5D4A50`: `capacidad · [n] huéspedes` and `[cama] · [baño] · [vista] · [terraza]`.
- Interaction: tab click -> tab `.on`+`aria-selected=true`, panel shown (others `hidden`). Each panel has its OWN carousel state (index persists when switching away and back). Acceptance (R01 #4): click `Casa de huéspedes` -> panel 3; `Foto siguiente` -> slide 1->2 (1-based).

### 3.4 `#galeria` (`:224-247`) — `TimeOfDayGallery`

`<section class="sec" id="galeria" data-gallery style="--c:#E7D2C3; color:#2A2829">`.
- `h2.disp.h2` `La casa a lo largo del día.`
- `<div class="tod" role="tablist" aria-label="Momento del día">` 4 buttons `role=tab data-tod data-bg data-fg aria-selected`, each `<span class="m"></span><span class="t">LABEL</span>`:

  | data-tod | Label | data-bg | data-fg | initial |
  |---|---|---|---|---|
  | 0 | Amanecer | `#F6F1EB` | `#2A2829` | off |
  | 1 | Mediodía | `#EFE4DA` | `#2A2829` | off |
  | 2 | Atardecer | `#E7D2C3` | `#2A2829` | ON |
  | 3 | Noche | `#3A2F33` | `#F6F1EB` | off |

- Panels `div[data-tod-panel=0..3][role=tabpanel]` (panel 2 visible; others `hidden`). Each: `p.mono` (opacity .8, margin-bottom 24px) caption; `.gal.fade` with 3 `figure.a/.b/.c` (`margin:0; position:relative`); `p.small` (`margin-top:28px; max-width:36em; opacity:.85`) closing line.

  | Panel | Caption | a | b | c | Closing text |
  |---|---|---|---|---|---|
  | 0 | amanecer · luz fría sobre el mar | `sillas-amanecer.jpg` (Sillas del comedor al amanecer) | `comedor-amanecer.jpg` (Comedor abierto al mar) | `.ph` `foto de amanecer · pendiente` | La casa despierta despacio. El mar todavía azul, la madera aún fresca. |
  | 1 | mediodía · sombra y concreto | `casa-fachada.jpg` (Fachada de la casa a mediodía) | `.ph` `foto de día · carpeta “day ext”` | `.ph` `foto de interior · carpeta “day int”` | Cielo alto, sombra corta. La alberca y las terrazas en su mejor hora. |
  | 2 | atardecer · el cielo como amenidad | `terraza-atardecer.jpg` (Camastros frente al mar al atardecer) | `agave-atardecer.jpg` (Agave a contraluz) | `escultura-contraluz.jpg` (Escultura a contraluz) | Cada tarde el sol se mete en el mar frente a la terraza. No hay que ir a ningún lado. |
  | 3 | noche · luz cálida, silencio | `comedor-noche.jpg` (Comedor iluminado de noche) | `busto-noche.jpg` (Busto de bronce con el último sol) | `comedor-anochecer.jpg` (Mesa del comedor al anochecer) | Lámparas bajas, madera oscura. La casa se recoge hacia adentro. |

  All images `loading="lazy"`, class `photo`.
- Reveal overlap (inferred from selector, not executed): the 12 gallery `figure`s inside the panels match `.sec figure`, so each gets `.reveal` at load even inside `hidden` panels (0, 1, 3); they fade in on first show, layered on the tab `hidden` toggle and the `.gal.fade` replay.
- Interaction (`main.js:39-45`): click tod k -> as tabs, plus `section.style.setProperty('--c', data-bg)` and `section.style.color = data-fg` (1.4s transition on bg/colour via `.sec`; `.tod .m` marker uses 1s). Acceptance (R01 #5): `Noche` -> `#galeria` `--c: #3A2F33`, text `#F6F1EB`, 3 night photos shown; `Amanecer` -> `--c: #F6F1EB`. The `.tab` of the section follows `--c`.

### 3.5 `#experiencias` (`:249-273`) — `ExperienceWorlds`

- Head row `display:flex; flex-wrap:wrap; justify-content:space-between; align-items:end; gap:28px`: `h2.disp.h2` (`max-width:13em`) `El mar y el desierto, desde la misma puerta.`; `p.lead` (`max-width:26em`) `Dos maneras de salir de casa. Cada una con su propio color, su propio ritmo y guías que conocen el lugar.`
- `.exp` with two `<article class="world" style="--w:<colour>; color:#F6F1EB">`, each with an inner small `.tab` (`style="--c:<colour>; left:28px"`), `.img` (4/3) photo, `h3.disp.h2` (`font-size:clamp(30px,2.8cqw,42px)`), `ul.mono` of three `li` (`<span>name</span><span>0N</span>`), and a `btn btn-line` link (`align-self:flex-start; color:#F6F1EB`).

  | World | `--w` | Tab text | Image | alt | h3 | List | Link |
  |---|---|---|---|---|---|---|---|
  | agua | `#2E4A53` | `agua · centro de buceo` | `agua-tortuga.jpg` | Tortuga marina nadando en agua turquesa | Agua | bautismo de buceo 01; pecios y arrecife 02; fosa de buceo · práctica 03 | `Explorar el agua` -> `experiencias-agua.html` |
  | tierra | `#6E4A3A` | `tierra · sierra y desierto` | `tierra-sierra-san-francisco.jpg` | Cañones de la Sierra de San Francisco | Tierra | sierra de la laguna 01; pinturas rupestres 02; volcán de las tres vírgenes 03 | `Explorar la tierra` -> `experiencias-tierra.html` |

### 3.6 `#mesa` (`:275-286`)

`.mesa` grid: left `<figure style="margin:0; aspect-ratio:3/2">` `comedor-amanecer.jpg` (Comedor de madera frente al mar al amanecer). Right (flex column gap 28): `h2.disp.h2` `La mañana empieza en la mesa.`; `p.lead` `Desayuno servido en casa, sin prisa, con la luz entrando de lado. Por la noche, la cocina del chef bajo pedido.`; `p.mono #5D4A50 line-height:2` `menú y horario del desayuno · pendiente<br>cenas del chef · condiciones pendientes`; `<figure style="margin:12px 0 0; aspect-ratio:16/10; max-width:360px">` `comedor-anochecer.jpg` (Mesa de madera y sillas al anochecer). Images not lazy.

### 3.7 `#llegar` (`:288-313`)

`.llegar` grid. Left (flex column gap 28): `h2.disp.h2` `El camino también cuenta.`; `p.lead` `Pedregal, sobre la carretera a Pichilingue. Te enviamos la ubicación exacta y las indicaciones de acceso al confirmar.`; 3 `.air` rows (`div` with `p.disp.h3` `font-size:21px` + `p.mono #5D4A50` code, and `p.mono` `[tiempo de traslado]`): `Aeropuerto Internacional de La Paz` / `lap`; `Aeropuerto Internacional de Los Cabos` / `sjd`; `Aeropuerto de Loreto` / `lto` (last row `style="border-bottom:1px solid rgba(42,40,41,.18)"`).
Right: `.map` (5/4) with `<svg viewBox="0 0 500 400" fill="none" aria-hidden="true" style="position:absolute; inset:0; width:100%; height:100%">`: path `M0 60 Q120 90 190 170 T300 300 Q340 350 420 400` (stroke `#A98C79`, 1.2); path `M500 0 Q420 80 400 150 T330 260` (`#A98C79`, 1, dash `2 6`); circles `cx300 cy190 r70` and `r130` (stroke `#5D4A50`, opacity .18/.1). Overlay: isotipo `width:44px` at `left:60%; top:47.5%; transform:translate(-50%,-50%)`; `p.mono` `casa blackaller` (`left:calc(60% + 34px); top:45%; color:#2A2829`); `p.mono` `mar de cortés` (`right:28px; top:26px; #5D4A50`); `p.mono` `mapa · placeholder (estilo arena sobre Google Maps / Mapbox)` (`left:28px; bottom:24px; #5D4A50; font-size:12px`).

### 3.8 `#bitacora` (`:315-332`)

Head row (flex, wrap, space-between, align end, gap 24): `h2.disp.h2` `Lo que pasa allá afuera.`; `<a class="lnk" href="#instagram">@[cuenta de instagram]</a>`. `.ig` 6 figures in order: `agua-buzo.jpg` (Buzo junto a un pecio), `tierra-pinturas-rupestres.jpg` (Pinturas rupestres en ocre), `agua-pecio.jpg` (Peces alrededor de un pecio), `tierra-sierra-san-francisco.jpg` (Cañones de la sierra), `agua-tortuga.jpg` (Tortuga marina), `agave-atardecer.jpg` (Agave a contraluz al atardecer); not lazy. Caption `p.mono` (`margin-top:20px; color:#5D4A50`) `feed de instagram · se conecta a la cuenta del cliente`.

### 3.9 `#postales` (`:334-364`) — `Postcard` (grid cards) + `PostcardShare`

Head: left (flex column gap 20, `max-width:34em`) `h2.disp.h2` `Llévate una postal.` + `p.lead` `Las mismas tarjetas que dejamos en tu habitación. Descárgalas o envíaselas a alguien que debería estar aquí.`; right `<p class="script" style="font-size:54px; color:#5D4A50">desde La Paz</p>`.
`.posts` 4 `<article class="post reveal" style="transform:rotate(Xdeg)">` each: `.img` (3/2) photo (lazy); row (flex, space-between, center, gap 12) `p.mono` caption + isotipo `width:26px; opacity:.7`; row (flex, gap 18) with `<a class="lnk" href="<img>" download="<name>" style="font-size:11px">Descargar</a>` and `<button type="button" class="lnk" data-share="<img>" data-title="<title>" style="font-size:11px; background:none; border-top:0; border-left:0; border-right:0; color:inherit; cursor:pointer">Compartir</button>`.

| # | rotate | image / alt | caption | download file | data-title |
|---|---|---|---|---|---|
| 1 | -1.2deg | `terraza-atardecer.jpg` / Atardecer en la terraza | la terraza · 18:40 | `postal-terraza.jpg` | Atardecer en la terraza · Casa Blackaller |
| 2 | 0.8deg | `tierra-sierra-san-francisco.jpg` / Sierra de San Francisco | sierra de san francisco | `postal-sierra.jpg` | Sierra de San Francisco · Casa Blackaller |
| 3 | -0.5deg | `agua-tortuga.jpg` / Tortuga marina | mar de cortés | `postal-mar.jpg` | Tortuga marina · Casa Blackaller |
| 4 | 1.1deg | `silla-tejida.jpg` / Silla tejida al atardecer | la casa · detalle | `postal-detalle.jpg` | Silla tejida al atardecer · Casa Blackaller |

Behaviour: `Descargar` = native download of the full image. `Compartir`: `navigator.share({title,url})` where `url = new URL(data-share, location.href).href` (absolute image URL); title falls back to `document.title` when `data-title` is absent or empty; fallback copies URL and sets button text `Enlace copiado`; if neither `navigator.share` nor `navigator.clipboard` exists the click is a silent no-op.

### 3.10 `#reservar` (`:366-389`) — `InquiryForm` (home variant)

- Left (flex column, gap 28): `h2.disp.h2` `Escríbenos.`; `p.lead` `Confirmamos disponibilidad personalmente. Cuéntanos tus fechas y te respondemos con todo lo necesario.`; button row (flex wrap gap 14, margin-top 8): `<a class="btn btn-ink" href="#whatsapp">WhatsApp</a>`, `<a class="btn btn-line" href="#airbnb">Ver en Airbnb</a>`; `p.mono #5D4A50` `sin precios públicos · cada estancia se cotiza por fechas`.
- Form: see section 8 (Form H).
- (Footer follows.)

## 4. Page: `/experiencias-agua.html` and `/experiencias-tierra.html`

Same structure (diff is content/colour only). `<body><div class="cb">` [MobileMenu] then sections (none has an `id` except `#solicitar`; none uses a global tab on the first):

| # | Section | `--c` agua | `--c` tierra | Text | Tab text agua / tierra | Lines |
|---|---|---|---|---|---|---|
| 1 | Header + intro (`padding-top:0`) | `#E7D2C3` | `#E7D2C3` | `#2A2829` | none | 25-51 |
| 2 | La costa / el desierto (`.band`) | `#DCE4E3` | `#E8D3BE` | default | `agua · 01 la costa` / `tierra · 01 el desierto` | 53-62 |
| 3 | Centro de buceo / Salidas (`.pts`) | `#B4C8CA` | `#D9B596` | default | `agua · 02 centro de buceo` / `tierra · 02 salidas` | 64-72 |
| 4 | Paquetes (`.pk`) | `#2E4A53` | `#6E4A3A` | `#F6F1EB` | `agua · 03 paquetes` / `tierra · 03 paquetes` | 74-106 |
| 5 | Solicitar (`id="solicitar"`, class `sec dark`) | `#22393F` | `#4A3328` | `#F6F1EB` | `agua · 04 solicitar` / `tierra · 04 solicitar` | 108-127 |
| F | Footer | `#1B2E33` | `#3A2A22` | `#F6F1EB` | `hasta pronto` | 128-154 |

### 4.1 Intro section (lines 25-51)

Header (light variant, link `Experiencias` underlined; tierra header link target is agua, see CODEBASE_MAP gotcha 13). Then `<div class="pad wrap" style="padding-top:clamp(48px,6cqw,96px)">`:
- `.intro` grid (7fr/5fr, align end). Left (flex column gap 26): `p.mono #5D4A50` `experiencias / agua|tierra`; `<h1 class="disp" style="font-size:clamp(72px,10cqw,156px); line-height:.95">Agua|Tierra</h1>`.
- Right (flex column gap 28, padding-bottom 14): `p.lead` (agua: `Tortugas, lobos marinos, pecios cubiertos de vida. El Mar de Cortés empieza a unos minutos de la casa.`; tierra: `Sierras de granito, cañones con pinturas de miles de años y un volcán en medio del desierto.`); `.switch` with `<span class="btn btn-ink" aria-current="page" style="min-height:44px">CURRENT</span>` and `<a class="btn btn-line" href="<other page>" style="min-height:44px">OTHER</a>` (agua: current `Agua`, link `Tierra` -> `experiencias-tierra.html`; tierra: current `Tierra`, link `Agua` -> `experiencias-agua.html`); palette strip block (wrapper `display: flex; flex-direction: column; gap: 10px`, `experiencias-agua.html:46`, `experiencias-tierra.html:46`): `p.mono #5D4A50` `temperatura de esta página` + `<div class="strip" aria-hidden="true">` of 5 `span`s: agua `#E7D2C3 #DCE4E3 #B4C8CA #2E4A53 #22393F`; tierra `#E7D2C3 #E8D3BE #D9B596 #6E4A3A #4A3328`.
- Hero figure: `<figure style="margin:clamp(56px,6cqw,88px) 0 0; aspect-ratio:21/9">` agua `agua-tortuga.jpg` (Tortuga marina nadando en agua turquesa); tierra `tierra-sierra-san-francisco.jpg` (Cañones de la Sierra de San Francisco a media mañana).

### 4.2 Band section (53-62)
`.band` grid (5fr/7fr, align center): left (wrapper `display: flex; flex-direction: column; gap: 26px`, `experiencias-agua.html:56`, `experiencias-tierra.html:56`) `h2.disp.h2` + `p.lead` — agua `Bajar despacio.` / `Salimos en grupos pequeños y con tiempo. Primero la fosa de buceo del residencial; después, el mar abierto.`; tierra `Caminar sin prisa.` / `El desierto se recorre temprano, con agua, sombra y alguien que conoce el camino.`; right `<figure style="margin:0; aspect-ratio:16/10">` agua `agua-pecio.jpg` (Cardumen alrededor de la estructura de un pecio); tierra `tierra-pinturas-rupestres.jpg` (Pinturas rupestres en ocre y negro sobre roca).

### 4.3 Points section (64-72)
`h2.disp.h2` agua `Centro de buceo` / tierra `Salidas a tierra`; `.pts` 3 `.pt` (`p.mono` + `p.small`):
- agua: `grupos pequeños` — `Salidas con capacidad limitada · número por confirmar.`; `fosa de buceo` — `En el residencial, para practicar antes de la primera inmersión.`; `equipo y certificación` — `Equipo, guías y certificaciones · detalle pendiente.`
- tierra: `guías locales` — `Acceso a los sitios con guía autorizado · detalle por confirmar.`; `desde la casa` — `Logística de traslado y horarios de salida · pendiente.`; `ritmo propio` — `Recorridos de un día o de varios, según el grupo.`

### 4.4 Packages (74-106) — `PackageCard`

Head row (flex wrap, space-between, align end, gap 24): `h2.disp.h2` `Paquetes`; `p.mono` (opacity .8) `sin precios publicados · cotizamos según grupo y fechas`. `.pk` three `<article class="card" data-pkg="0|1|2" style="--k:<colour>">` (agua `--k:#3D5F6A`, tierra `--k:#7E5643`); package 1 ships `class="card on"` (outline). Each: `.img` (4/3), `p.mono` (opacity .75) `paquete 0N`, `h3.disp.h3`, `p.small` (opacity .9), `p.mono` (opacity .75) `[duración] · [nivel] · [incluye]`, `<button type="button" class="btn btn-line" style="align-self:flex-start; color:#F6F1EB" data-pick-pkg="<name>">Solicitar información</button>`.

| # | agua name / image / desc | tierra name / image / desc |
|---|---|---|
| 0 | Bautismo de buceo / `agua-buzo.jpg` (alt Bautismo de buceo) / Primer contacto con el mar, acompañado de principio a fin. | Sierra de la Laguna / `.ph` (bg `rgba(246,241,235,.14)`, colour `#F6F1EB`, isotipo **blanco**, `foto · pendiente`) / Bosque en lo alto de la sierra, entre el Pacífico y el golfo. |
| 1 (ON) | Pecios y arrecife / `agua-pecio.jpg` (alt Pecios y arrecife) / Inmersiones en estructuras hundidas que hoy son arrecife. | Pinturas rupestres / `tierra-mural-rupestre.jpg` (alt Pinturas rupestres) / Los murales de la Sierra de San Francisco, Patrimonio de la Humanidad. |
| 2 | Mar abierto / `agua-tortuga.jpg` (alt Mar abierto) / Una salida larga para ver lo grande del Mar de Cortés. | Volcán de las Tres Vírgenes / `.ph` as card 0 / Ascenso al volcán y paisaje de lava en el norte del estado. |

Interaction (`main.js:59-68`): click `Solicitar información` -> sets `select[name=paquete]` to the package name, moves `.on` to that card only, smooth-scrolls to `#solicitar` (`auto` when reduced motion).

### 4.5 `#solicitar` (108-127) — `InquiryForm` (experience variant)
`<section class="sec dark" id="solicitar">` / `.intro` grid with `style="align-items:start"`: left (wrapper `display: flex; flex-direction: column; gap: 26px`, `experiencias-agua.html:111`, `experiencias-tierra.html:111`) `h2.disp.h2` `Solicitar información` + `p.lead` `Dinos cuántos son y cuándo vienen. Te respondemos personalmente con disponibilidad y propuesta.`; right form (see section 8, Form X). Under the form, within the same full-width row: `btn btn-sand` submit `Solicitar información` and `<a class="btn btn-line" href="#whatsapp" style="color:#F6F1EB">WhatsApp</a>`.

## 5. Page: `/reservar.html`

`.cb` > MobileMenu, `<div class="res">` [grid 5fr/7fr, min-height 1400 desktop], then footer (`#3A2F33`).
- `<aside class="side">` (left): `<img src="assets/img/silla-tejida.jpg" alt="Silla tejida y terraza al atardecer, desenfocadas">`, `.veil` (rgba(42,30,28,.28)), `.txt` (absolute bottom) with `p.mono` (opacity .9) `reservar · casa blackaller`; `p.disp.h2` `Confirmamos disponibilidad personalmente.`; `p.small` (opacity .9; `max-width:26em`) `No publicamos precios. Cada estancia se responde a mano, con fechas, tarifa y lo que necesites saber.` At <=980: `.side` becomes `aspect-ratio:4/5; order:-1` (on top).
- `<main class="sec" style="--c:#F6F1EB; padding-top:0">` (right): [Header light variant, `:36-46`]; content `<div class="pad" style="max-width:820px; padding-top:clamp(40px,5cqw,80px); display:flex; flex-direction:column; gap:clamp(40px,4cqw,56px)">`:
  1. `p.mono #5D4A50` `solicitud de estancia`; `<h1 class="disp h1">Cuéntanos cuándo vienes.</h1>` (in a flex column gap 22).
  2. Form (Form R, section 8).
  3. Contact cards grid `display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:16px; padding-top:36px; border-top:1px solid rgba(42,40,41,.18)`: two `<a>` cards (`display:flex; flex-direction:column; gap:10px; padding:22px 24px; border-radius:4px; background-color:#EFE4DA; text-decoration:none`): `href="#whatsapp"` with `mono #5D4A50` `prefieres hablar`, `disp h3` `WhatsApp`, `mono` `[+52 — número pendiente]`; `href="#airbnb"` with `mono #5D4A50` `también estamos en`, `disp h3` `Airbnb`, `mono` `[enlace al anuncio]`.
- Note: no `.tab` in `main.sec` / `.res` (the footer still carries its `hasta pronto` `.tab`, `reservar.html:70`), no reveal-able `.sec h2` (the h1 is not `h2`); `.sec h2` reveal does not apply to the `p.disp.h2` aside text.

## 6. Page: `/gracias.html` — `Postcard`, `PostcardShare`

`.cb` > MobileMenu, one `<section class="sec" style="--c:#E7D2C3; padding-top:0; min-height:1200px">` (no tab, no footer).
- [Header light variant `:26-36`].
- `<div class="pad wrap">`: `<p class="mono" style="text-align:center; color:#5D4A50; margin-top:24px">solicitud recibida</p>`.
- `<div class="stage">` (`max-width:980px; margin:0 auto; padding:40px 0 20px`; closes at `gracias.html:64`, before the actions row):
  - `.front` (`aria-hidden="true"`): `<img class="photo" src="assets/img/terraza-atardecer.jpg" alt="" style="border-radius:0">` (rotated -4deg, left 4%, width 72%).
  - `<article class="back fade" aria-label="Postal de confirmación">` (`margin-top:120px`, grid `1fr 1px .8fr`; rotation is state-dependent: `.back{transform:rotate(1.2deg)}` at `styles.css:135` is overridden by `.fade`'s `fadeIn` end keyframe `transform:none` with fill-mode `both` (`styles.css:48-49`), so in normal motion the card ends UN-rotated after 1.6s, and it is rotated 1.2deg only under `prefers-reduced-motion: reduce` (`styles.css:165`); a port must preserve both states):
    - Col A (flex column gap 18): `<p class="script" style="font-size:clamp(54px,5cqw,72px); color:#5D4A50">Gracias,</p>`; `<p class="disp h3" style="font-size:clamp(26px,2.4cqw,34px)"><span data-q="nombre">[Nombre]</span></p>`; `p.small` (`max-width:24em`) `Recibimos tu solicitud para venir a la casa. Revisamos tus fechas con calma y te escribimos personalmente para confirmar disponibilidad.`; `p.small` (`max-width:24em`) `Mientras tanto, el mar sigue aquí.`; signature `div` (`margin-top:auto; display:flex; align-items:center; gap:14px`): isotipo `width:34px` + `<p class="script" style="font-size:40px">Casa Blackaller</p>`.
    - `<div class="rule">`.
    - Col B (relative, flex column): `div` (flex, justify end) containing `.stamp` with `isotipo.png` (alt `Sello de Casa Blackaller`, width 100%); `.pm` postmark (`right:64px; top:64px`) with three `span.mono` 11px: `la paz · b.c.s.`, `[fecha]` (`data-today`), `méxico`; `.addr.mono` with 4 `p`: `para · <span data-q=nombre>[nombre]</span>`; `<span data-q=correo>[correo]</span> · <span data-q=telefono>[teléfono]</span>`; `llegada <span data-q=llegada>[dd/mm]</span> · salida <span data-q=salida>[dd/mm]</span>`; `<span data-q=huespedes>[n]</span> huéspedes`.
- Actions row (sibling of `.stage` inside `.pad.wrap`, `gracias.html:65-69`; NOT constrained by `.stage` max-width/padding) (`display:flex; flex-wrap:wrap; justify-content:center; gap:14px; margin-top:64px`): `<button type="button" class="btn btn-ink" data-print>Descargar postal</button>` (`window.print()`), `<button type="button" class="btn btn-line" data-share="" data-title="Casa Blackaller">Compartir</button>` (shares `location.href`), `<a class="btn btn-line" href="index.html">Volver a la casa</a>`.
- <=760: `.back` single column, `.rule` hidden, `.front{width:86%}`.

## 7. Page: `/propuesta-privada.html`

`.cb` > MobileMenu (present but no opener), 3 sections + footer (`#22393F`). Template content; every value is a `[placeholder]`.

| # | `--c` | Text | Tab | Content | Lines |
|---|---|---|---|---|---|
| 1 | `#F6F1EB`, `padding-top:0` | ink | none | Inline (`propuesta-privada.html:30,39`): content wrapper `.pad.wrap` `padding-top:clamp(40px,5cqw,80px)`; hero figure `margin:clamp(56px,6cqw,88px) 0 0; aspect-ratio:21/9`. Header minimal; `p.mono #5D4A50` `preparada para · [nombre del grupo]`; `<h1 class="disp h1" style="margin-top:22px; max-width:12em">Buceo en el Mar de Cortés.</h1>`; `.meta` 4 cells (`span.mono #5D4A50` + `span.disp.h3`): `fechas`/`[dd — dd mes]`, `personas`/`[n]`, `noches`/`[n]`, `válida hasta`/`[fecha]`; figure 21/9 `agua-buzo.jpg` (Buzo junto a la estructura de un pecio) | 25-41 |
| 2 | `#DCE4E3` | ink | `itinerario` | `h2.disp.h2` (`margin-bottom:clamp(32px,4cqw,56px)`) `Cuatro días, a buen ritmo.`; 4 `.day` rows (`p.mono` `#3D5F6A` day label, `p.disp.h3`, `p.small`): `día 01` Llegada — `Check-in desde las 15:00. Tarde libre en la terraza; cena en casa [opcional].`; `día 02` Fosa y primera salida — `Práctica en la fosa de buceo del residencial. Primera inmersión en [sitio].`; `día 03` Mar abierto — `Dos inmersiones en [sitio] y [sitio]. Regreso al atardecer.`; `día 04` Salida — `Desayuno sin prisa. Check-out a las 11:00.` | 42-48 |
| 3 | `#2E4A53` | `#F6F1EB` | `inversión` | `.two` grid. Left: `h2.disp.h2` (`margin-bottom:clamp(28px,3cqw,44px)`) `Precios de esta propuesta`; 5 `.price` rows: `Hospedaje · Casa Blackaller · [n] noches` / `$ [monto] MXN`; `Paquete de buceo · por persona` / `$ [monto] MXN`; `Desayunos` / `[incluido / $ monto]`; `Traslados aeropuerto` / `$ [monto] MXN`; last (inline `style="border-bottom: 1px solid rgba(246,241,235,.22)"`, `propuesta-privada.html:55`) `p.disp.h3` `Total del grupo` / `p.disp.h3` `$ [monto] MXN`; `p.mono` (opacity .75; margin-top 20) `montos e impuestos · por definir con el cliente`. Right (flex column gap 28): `incluye` / `[lista de lo incluido]`; `no incluye` / `[lista de exclusiones]`; buttons `<a class="btn btn-sand" href="reservar.html">Confirmar propuesta</a>` and `<a class="btn btn-line" href="#whatsapp" style="color:#F6F1EB">Hablar por WhatsApp</a>`; `p.mono` (opacity .75) `propuesta privada · esta página no aparece en el menú ni en buscadores` | 49-65 |

Inversión right column inline (`propuesta-privada.html:59-61`): `incluye` / `no incluye` blocks `display:flex; flex-direction:column; gap:12px` (mono `opacity:.75`); button row `display:flex; flex-wrap:wrap; gap:14px; margin-top:8px`.

Note: this is the only page with prices (all placeholders). No JS-driven interactions other than lang buttons and the (unreachable) mobile menu.

## 8. Forms (all `method="get" action="gracias.html"`; HTML5 validation only; no JS submit handler)

All inputs live in `.fgrid` (2-col grid, gap `30px 36px`; 1 col <=760) with `.fld` (label above, underline input). `.dark` ancestor lightens underline/placeholder.

### Form H — home (`index.html:378-387`), `aria-label="Solicitud de reserva"`

| Field | id | name | type | required | placeholder | Layout |
|---|---|---|---|---|---|---|
| nombre | `h-nombre` | `nombre` | text | yes | `Tu nombre` | half |
| correo | `h-correo` | `correo` | email | yes | `nombre@correo.com` | half |
| teléfono | `h-tel` | `telefono` | tel | no | `+52` | half |
| huéspedes | `h-hue` | `huespedes` | number `min=1` | no | `2` | half |
| llegada | `h-lle` | `llegada` | date | yes | — | half |
| salida | `h-sal` | `salida` | date | yes | — | half |
| mensaje | `h-msg` | `mensaje` | textarea | no | `Lo que quieras contarnos sobre tu viaje` | `.full` |

Footer row (`.full`, flex wrap, center, gap 20): `<button class="btn btn-ink" type="submit">Enviar solicitud</button>` + `p.mono #5D4A50` `te respondemos personalmente`. No hidden inputs (no `origen`). Labels are `<label for>` with lowercase `.fld label` mono 13px. No stepper.

### Form R — reservar (`reservar.html:52-61`), `aria-label="Solicitud de reserva"`

Submit row (`reservar.html:60`): `.full` `display:flex; flex-wrap:wrap; align-items:center; gap:14px` (Form H uses gap 20px, `index.html:386`).

Fields in order: `r-nom` `nombre` text required `Tu nombre`; `r-cor` `correo` email required `nombre@correo.com`; `r-tel` `telefono` tel `+52`; **huéspedes stepper** (`span.mono` label `huéspedes`, no `for`; `<div class="stepper" data-stepper data-min="1" data-max="16">` with `<button type="button" data-step="-1" aria-label="Un huésped menos">−</button>`, `<output class="disp" style="font-size:30px; min-width:2ch; text-align:center">2</output>`, `<button type="button" data-step="1" aria-label="Un huésped más">+</button>`, `<input type="hidden" name="huespedes" value="2">`); `r-lle` `llegada` date required; `r-sal` `salida` date required; `r-msg` `mensaje` textarea (`.full`) `Motivo del viaje, experiencias que te interesan, cualquier detalle`. Submit row: `btn btn-ink` `Enviar solicitud` + `p.mono #5D4A50` `confirmamos disponibilidad personalmente`. No hidden `origen`. Stepper: min 1, max 16, start 2; `+` x2 from 2 -> 4; `−` never below 1 (R01 #7). `<output>` here has NO `aria-labelledby`.

### Form X — experiencias (`experiencias-agua.html:115-125`, `experiencias-tierra.html:115-125`), `aria-label="Solicitud de información"`

- Hidden: `<input type="hidden" name="origen" value="experiencias-agua|experiencias-tierra">` (first child of the form).
- `x-pkg` `paquete` `<select>` (`.fld.full`, `<label for="x-pkg">paquete</label>`), options have no `value` attr (value = text): agua `Bautismo de buceo`, `Pecios y arrecife` (selected), `Mar abierto`, `Aún no sé · quiero recomendaciones`; tierra `Sierra de la Laguna`, `Pinturas rupestres` (selected), `Volcán de las Tres Vírgenes`, `Aún no sé · quiero recomendaciones`.
- Stepper (`.fld.full`): `<span class="mono" id="x-pp">número de personas</span>` + `<div class="stepper" data-stepper data-min="1" data-max="24">` with buttons `aria-label="Una persona menos"` / `"Una persona más"`, `<output class="disp" aria-labelledby="x-pp" style="font-size:34px; min-width:2ch; text-align:center">2</output>`, `<input type="hidden" name="huespedes" value="2">`.
- `x-lle` `llegada` date required; `x-sal` `salida` date required; `x-nom` `nombre` text required `Tu nombre`; `x-cor` `correo` email required `nombre@correo.com`; `x-msg` `mensaje` textarea `.full` `Experiencia previa, edades, lo que quieras contarnos`.
- Actions row (`experiencias-agua.html:124`, `experiencias-tierra.html:124`): `<div class="full" style="display: flex; flex-wrap: wrap; gap: 14px">` (no `align-items`, unlike Forms H and R): `<button class="btn btn-sand" type="submit">Solicitar información</button>` + `<a class="btn btn-line" href="#whatsapp" style="color:#F6F1EB">WhatsApp</a>`.
- No `telefono` field. Submitted keys (order in DOM): `origen, paquete, huespedes, llegada, salida, nombre, correo, mensaje`.

### Submitted keys by form

| Form | Query keys (in DOM order) |
|---|---|
| H | `nombre, correo, telefono, huespedes, llegada, salida, mensaje` |
| R | `nombre, correo, telefono, huespedes, llegada, salida, mensaje` |
| X (agua/tierra) | `origen, paquete, huespedes, llegada, salida, nombre, correo, mensaje` |

## 9. Interactive element inventory (all pages)

| Element | Pages | Hook | State | Effect |
|---|---|---|---|---|
| Mobile menu open/close | 5 (all except propuesta-privada, which has no `[data-menu-open]` opener) | `[data-menu-open]`, `[data-menu-close]`, `[data-menu] a` | `menu.hidden`, `body.overflow` | overlay show/hide |
| Language buttons (3 groups/page on index/agua/tierra/reservar; 2 on gracias [menu+header] and propuesta [menu+footer]) | all 6 | `.lang button` | `.on`, `aria-pressed` | visual only |
| Reviews carousel (10 slides, dots, prev/next) | index | `[data-carousel]` | index i | slide `hidden`, dot `.on`/`aria-current` |
| Floor-plan spots (6) + panels | index | `[data-spot]`/`[data-spot-panel]` | `.on`, `aria-pressed` | panel `hidden` |
| Room tabs (4) + panels | index | `[data-room]`/`[data-room-panel]` | `.on`, `aria-selected` | panel `hidden` |
| Room photo carousels (4x, 3 slides) | index | `[data-carousel]` in each room panel | per-panel index | slide `hidden` |
| Time-of-day tabs (4) + panels | index | `[data-tod]` `data-bg` `data-fg` / `[data-tod-panel]` | `.on`, `aria-selected`, `--c`, `color` | section recolour + panel |
| Postcard Descargar (x4) | index | `<a download>` | — | image download |
| Postcard Compartir (x4) | index | `[data-share]` `[data-title]` | button text | Web Share or copy link |
| Package pick (3x per exp page) | agua, tierra | `[data-pick-pkg]` / `[data-pkg]` | `.on` on card, select value | preselect + scroll `#solicitar` |
| Stepper | reservar (1-16), agua (1-24), tierra (1-24) | `[data-stepper]` | hidden input + output | counter |
| Descargar postal | gracias | `[data-print]` | — | `window.print()` |
| Compartir (page) | gracias | `[data-share=""]` | button text | share/copy `location.href` |
| Reveal fades | index, agua, tierra, propuesta (none on reservar/gracias: no matching element) | `.sec h2, .sec figure, .post, .card, .world` (also matches the 10 review slides, 9 `hidden` at load, the 12 gallery figures (9 of them inside hidden panels 0/1/3; panel 2 ships visible), and the #casa/#mesa/#bitacora figures; fade on first show is inferred, not executed) | `.reveal`/`.in` | fade-in once |
| `[data-today]`, `[data-q]` fill | gracias | — | textContent | postal data |
| Smooth anchors | all | `html{scroll-behavior:smooth}` | — | `#` jumps |

Not interactive (do not add behaviour): hero "desliza" text, map, floor plan SVG, contact lines in footer, `.strip`, `.chip`.

## 10. Navigation Web (outbound links / anchors) — every `<a>`

Legend: `E` = existing target, `P` = placeholder (no target element), `X` = external none.

### Common to all pages (menu 7 + header 6 + footer 1; exceptions: the propuesta header has only the logo link and its menu has no opener; gracias.html has no footer, hence no `#privacidad` link)
| Source | Label | href | Kind |
|---|---|---|---|
| menu/header | La casa | `index.html#casa` | E |
| menu/header | Habitaciones | `index.html#habitaciones` | E |
| menu | Galería | `index.html#galeria` | E |
| menu | Experiencias · Agua | `experiencias-agua.html` | E |
| menu | Experiencias · Tierra | `experiencias-tierra.html` | E |
| header | Experiencias | `experiencias-agua.html` (also on tierra page) | E |
| menu/header | Cómo llegar | `index.html#llegar` | E |
| menu | Reservar | `reservar.html` | E |
| header | Reservar (CTA) | `reservar.html` | E (absent on propuesta) |
| header | logo (on every page incl. propuesta) | `index.html` | E |
| footer | aviso de privacidad (absent on gracias, which has no footer) | `#privacidad` | P |

### Page-specific
| Page:line | Label | href | Kind |
|---|---|---|---|
| index:44 | Reservar (hero CTA) | `reservar.html` | E |
| index:58 | Ver anuncio en Airbnb | `#airbnb` | P |
| index:262 | Explorar el agua | `experiencias-agua.html` | E |
| index:269 | Explorar la tierra | `experiencias-tierra.html` | E |
| index:320 | @[cuenta de instagram] | `#instagram` | P |
| index:348,352,356,360 | Descargar | `assets/img/<photo>.jpg` with `download` | E (asset) |
| index:373 | WhatsApp | `#whatsapp` | P |
| index:374 | Ver en Airbnb | `#airbnb` | P |
| agua:45 | Tierra (switch) | `experiencias-tierra.html` | E |
| tierra:45 | Agua (switch) | `experiencias-agua.html` | E |
| agua:124, tierra:124 | WhatsApp | `#whatsapp` | P |
| reservar:63 | WhatsApp card | `#whatsapp` | P |
| reservar:64 | Airbnb card | `#airbnb` | P |
| gracias:68 | Volver a la casa | `index.html` | E |
| propuesta:61 | Confirmar propuesta | `reservar.html` | E |
| propuesta:61 | Hablar por WhatsApp | `#whatsapp` | P |

Form submits (navigation edges): H, R, X -> `gracias.html?<query>` (GET). No `router.push`/`redirect` calls exist (no JS navigation); `window.print()` and `navigator.share` are the only non-link actions.

Inbound edges: `gracias.html` is reached ONLY by form submit; `propuesta-privada.html` is not linked from anywhere.

## 11. Entry Conditions

_Baseline only; superseded for the current app by Part A.1._ None. No auth, no middleware, no guards, no cookies, no redirects. Private pages (`gracias`, `propuesta-privada`) are protected only by `noindex` + robots.txt, not access control. `gracias.html` renders with or without a query string (placeholders remain).

## 12. Modal & Drawer Routes

- URL-bound modals: none.
- State-bound overlays: exactly one, the **mobile menu** (`.mnav[data-menu]`, `role="dialog" aria-label="Menú"`). Triggers: `[data-menu-open]` button (`aria-label="Abrir menú"`, visible <=980 container) in each header variant that has it (not on propuesta). Dismissers: `[data-menu-close]` and any link in the menu. No URL change, no Escape handling, no focus trap, no `aria-modal`.
- Native dialogs: browser print dialog (`gracias`), Web Share sheet (`index` Compartir, `gracias` Compartir).

## 13. API Endpoint Catalog

_Baseline only; superseded for the current app by Part A.3._ No `fetch`/`axios`/XHR/GraphQL/server actions anywhere in the codebase (verified by reading all of `main.js`). The only network/IO surfaces:

| Caller (file:line) | Kind | Method | Target | Request | Response consumption | Error handling |
|---|---|---|---|---|---|---|
| `index.html:378` | `<form>` navigation | GET | `gracias.html` | query: `nombre, correo, telefono, huespedes, llegada, salida, mensaje` | page navigation | native validation (`required`, `type=email/date`) only |
| `reservar.html:52` | `<form>` navigation | GET | `gracias.html` | same keys as above | page navigation | same |
| `experiencias-agua.html:115` | `<form>` navigation | GET | `gracias.html` | `origen=experiencias-agua, paquete, huespedes, llegada, salida, nombre, correo, mensaje` | page navigation | same |
| `experiencias-tierra.html:115` | `<form>` navigation | GET | `gracias.html` | `origen=experiencias-tierra, …` | page navigation | same |
| `index.html:27` | `<video>` source | GET | `assets/video/hero.mp4` | — | 404 today -> poster displays | none |
| `main.js:73-76` (title = `data-title` or `document.title`; no final else: silent no-op without share/clipboard) | Web Share / Clipboard | — | `navigator.share` / `navigator.clipboard.writeText` | `{title, url}` / url | button text swap on fallback | share rejection swallowed (`.catch(function(){})`); clipboard promise unhandled |
| each page `:14` | Google Fonts CSS | GET | `https://fonts.googleapis.com/css2?...` | — | webfonts | `display=swap` |

Future backend (out of scope, requirements R05/R06/R07): the four forms are the intended POST sources.

## 14. Per-page summary of what differs (for page-level parity tests)

| Page | Header | Footer `--c` | Top section `--c` | Distinct risk |
|---|---|---|---|---|
| index | hero/white, shrink-to-fit width | `#3A2F33` | hero | 11 sections, 4 `--c` live states (gallery: #F6F1EB, #EFE4DA, #E7D2C3, #3A2F33) |
| agua | light, `Experiencias` underlined | `#1B2E33` | `#E7D2C3` | blue progression |
| tierra | light, underlined link -> agua | `#3A2A22` | `#E7D2C3` | `.ph` package images use white isotipo |
| reservar | light inside `<main>` | `#3A2F33` | `#F6F1EB` (main) | split layout min-height 1400, reorder <=980 |
| gracias | light | none | `#E7D2C3`, min-height 1200 | query-string fill; use e.g. `?nombre=Ana&correo=a@b.mx&telefono=+52&huespedes=2&llegada=2026-12-01&salida=2026-12-05` |
| propuesta | minimal (chip) | `#22393F` | `#F6F1EB` | all placeholders |
