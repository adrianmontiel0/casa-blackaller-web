## Context

Run `cb5hdr-20261204061949`, items 10, 11 and 12 of `requirements-ajustes/PENDIENTES.md` (`.architect-team/refined-prompts/cb5hdr-20261204061949-header.md`). Baseline HEAD `d380a95` (runs 1 and 2 included). Appearance mode `propose`. Every choice with real alternatives is also logged for the owner, in Spanish, in `.architect-team/decisions-log/cb5hdr-20261204061949.md` (entries D-6 onward, tag `architect`). Measurement scripts and their raw output: `.architect-team/architect/cb5hdr/` (`probe-containment.mjs`, `measure-contrast.mjs`, `compute-options.mjs`, `options-css.json`, `out/*.json|png`).

Current state (read and measured at baseline):

- `src/components/site/Header.tsx` (server component) renders `<header class="hdr pad wrap">` in three variants: `hero` (ivory text, `isotipo-blanco.png` 44 px, `btn-sand` Reservar), `light` (ink text, `logo-horizontal.png` 188 px, `btn-ink`), `minimal` (logo + private chip). Colour is an inline `style={{color}}`; the `MenuButton` (`MobileMenu.tsx`, client) carries the same inline colour.
- Where it sits: `/<lang>/` — first child of `section.hero` (a flex column, `min-height: clamp(640px,62cqw,900px)`), so the header is a flex item that **shrinks to fit** and is centred by `.wrap{margin:0 auto}` (measured 1035 px wide at 1440, 339 px at 390; DESIGN_MAP §1.6). `experiencias/agua|tierra`, `gracias`, `aviso-de-privacidad`, `p/[slug]` — first child of the first `Section` (block, stretched to `.wrap` 1320 px). `/reservar` — first child of the right-hand `<main>` column of the `.res` grid (`5fr | 7fr`, no gap); at ≤ 980 px the photo column comes first (`aspect-ratio: 4/5`, ≈ 487 px at 390) and the header sits **below** it. Measured header height: 96 px on every page and width except the proposal at 390 (109 px, the chip wraps; DESIGN_MAP §1.6).
- `public/assets/css/styles.css` (byte-identical to `6ae98cd`, pinned by `tests/unit/estilos.test.ts`): `.cb{container-type:inline-size;…;overflow:hidden}`, `.hdr{…;position:relative;z-index:5}`, `.hdr .links` hidden by `@container (max-width:980px)`, `.only-m` (Menú) shown there, `.hide-m` (header language group) hidden at ≤ 760, `.mnav{position:fixed;inset:0;z-index:50}`, `html{scroll-behavior:smooth}`, `@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`, `@media print{.hdr,.cb > footer,.btn{display:none!important}…}`, `.tab{position:absolute;bottom:100%;height:36px}` (32 px at ≤ 760) — a section's tab sits ABOVE the section box.
- **Containment probe** (`probe-containment.mjs`, Chromium and WebKit, `/es/reservar` 1440×900 scrolled to 929): `getComputedStyle(.cb).contain` is `none`; a `position:fixed;top:0` `.hdr` reports `top = 0` → `.cb` is **not** the containing block of fixed descendants in current engines (`container-type` does not add layout containment there). `position:sticky` reports `top = −929` (dead, because `overflow:hidden` makes `.cb` the scroll container) and works only with `.cb{overflow:clip}`. The brief's premise that `.cb` traps fixed elements is therefore not what the engines do today; the design does not depend on either behaviour of `.cb` beyond what the probe shows, and a Chromium + WebKit test pins it (D-1, task 1.5).
- `MobileMenu.tsx`: `MenuProvider` sets `body.style.overflow = "hidden"` while open (the only scroll lock, P-05); focus goes to "Cerrar" on open and back to `[data-menu-open]` on close with `preventScroll`. There is no Escape handling.
- Hero media: `<video class="bg" poster="/assets/img/terraza-atardecer.jpg">` with `hero.mp4` still missing (`public/assets/video/LEEME.txt`), so the poster (2000×1334, sun top-left) is what renders, under `.hero .veil{background:rgba(42,30,28,.26)}`.
- Item 12 inventory (all four languages read): `chrome.nav.casa` / `chrome.nav.habitaciones` (desktop nav `Header.tsx:47-48` and mobile menu `MobileMenu.tsx:63-64`), `home.casa.tab` "02 — la casa", `home.rooms.tab` "03 — habitaciones", the floor-plan spot `home.casa.spots[3].title` "Habitaciones" (es.json:130, visible inside #casa), `home.rooms.listLabel` "Habitaciones" (es.json:146 — only the `aria-label` of the rooms tablist, `RoomsTabs.tsx:70`, not visible), `home.rooms.names` "Habitación 0n · [nombre]". The footer (`Footer.tsx`) shows no section link. Tests pinned to the labels: `tests/e2e/shell.spec.ts:48-49,201`, `tests/e2e/home.spec.ts:169`.

Constraints: P-R1..P-R4, P-02 (no invented data), P-04 (no glassmorphism, gradients, emoji), P-05 (subtle motion, never hijack scroll), P-06 (logo never modified), P-07 (tests on the real Worker), appearance mode `propose`, `styles.css` byte-identical (RD-1), no new dependency, Opus-only agents, nothing under `.architect-team/` deleted.

Source requirement ids used by `coverage-map.json`: `PEND-10` header fixed on every public page; `PEND-10.a` transparent at the top over the hero as today (top baselines unchanged); `PEND-10.b` solid ivory + charcoal + 1 px line after scrolling, smooth, no shadow / glass / blur / gradient; `PEND-10.c` hero switches to existing dark assets, logo files untouched; `PEND-10.d` mobile menu equally accessible (focus, scroll lock, Escape / close); `PEND-10.e` anchors not covered (`scroll-margin-top`); `PEND-10.f` reduced motion; `PEND-10.g` print / proposal PDF clean; `PEND-11` AA 4.5:1 on the real pixels behind the hero nav text at 1440 and 390; `PEND-11.a` options shown with before / after screenshots (top and scrolled) and only the chosen one applied; `PEND-12` 2–3 naming / structure alternatives shown in menu and section; `PEND-12.a` chosen one applied in es / en / fr / de to nav, mobile menu, footer and tabs (and repeated in-section word); `PEND-X.decisiones` every choice logged.

## Goals / Non-Goals

**Goals:**
- A header that never leaves the screen, whose top-of-page rendering is identical to today on every page and width BY CONSTRUCTION (no box is added, moved or resized at the top), proven by the unchanged static parity matrix before items 11 / 12 are applied.
- AA contrast for every hero header text item at the top, measured on real pixels, with a margin that does not depend on the current poster (the client video will replace it).
- Section names the owner chooses, applied consistently in four languages, with stable anchors.

**Non-Goals:**
- A focus trap in the mobile menu (not present today; the run keeps today's focus model and adds Escape).
- Changing the light header's inactive language opacity (pre-existing ≈ 3.7:1, recorded for a later decision).
- Hide-on-scroll-down / reveal-on-scroll-up behaviour (the owner asked for a header that is always there).
- The panel header (`PanelHeader`, its own layout; `header.css` is imported only by `[lang]/layout.tsx` and every selector is scoped to `.hdr-dock`).

## Decisions

### D-1. Fixed-header mechanism: in-place dock that turns fixed (item 10)

`Header.tsx` wraps its `<header class="hdr …">` in a client controller `HeaderDock` (exported from `MobileMenu.tsx`, the existing client half of the header chrome):

```
<div class="hdr-dock" data-variante="hero|light|minimal" data-estado="arriba|solido">   ← in flow
  <div class="hdr-bar">                                                                    ← fixed when solido
    <header class="hdr pad wrap">…unchanged children…</header>
```

- **State `arriba`** (server-rendered default): `.hdr-dock, .hdr-bar { display: contents }` — neither wrapper generates a box, so the `.hdr` participates in its parent's formatting context exactly as today (hero flex shrink-to-fit, Section block, reservar column). Nothing about the top of any page changes.
- **State `solido`**: the dock becomes `display: block; height: <measured header height>` (it reserves the header's slot, so nothing below moves) and the bar becomes `position: fixed; top: 0; left: var(--hdr-izq); right: var(--hdr-der); z-index: 40`, where `--hdr-izq` / `--hdr-der` are the left / right gaps between the viewport and the dock's PARENT box (0 / 0 on every page; the form column on `/reservar` above 980 px). The hero bar is `display: flex; flex-direction: column` so its `.hdr` keeps the same shrink-to-fit centred geometry; the other variants' bars are `display: block`. Result: the header's x and width are the same in both states (no horizontal jump).
- **Switch rule** (pure function `estadoHeader`): `solido` iff the header's top edge (the `.hdr` rect in `arriba`, the dock rect in `solido` — the same position at the switch) is `< 0`. So: every page except `/reservar` ≤ 980 px goes solid at the first scrolled pixel; `/reservar` on phone / tablet goes solid when the header reaches the viewport top (sticky-like), with no jump because the dock keeps its slot. Negative overscroll (iOS) stays `arriba`.
- Controller details: one passive `scroll` listener + `resize`, coalesced with `requestAnimationFrame`; state recomputed on mount (a reload or an anchor arrival mid-page starts `solido`); before entering `solido` it measures `.hdr.offsetHeight` (in flow) and writes it to the dock height and to `--hdr-h` on `<html>`; a `ResizeObserver` on `.hdr` keeps both current; `extensionBarra(parentRect, document.documentElement.clientWidth)` computes `--hdr-izq/--hdr-der`. Never calls `preventDefault`, never scrolls (P-05).

Why this and not the alternatives:
- *CSS `position: sticky` with a `.cb{overflow:clip}` override*: sticky is bounded by the header's parent — the hero section on home, the first Section on agua / tierra — so it would leave with that parent; making it work means moving the hero header out of the hero (the `.mid` would re-centre: a top-state change) and `overflow:clip` drops `.cb`'s block formatting context (margin collapsing can change). Rejected.
- *One header rendered by the layout outside `.cb` in its own fixed container*: needs per-page variant plumbing (context), loses the `.cb` descendant rules (`.cb a`, `.cb img`, font, `box-sizing`) and the `@container` queries unless the container is re-created, and the top geometry (hero shrink-to-fit, reservar column, reservar-below-photo on phone) would have to be re-imitated instead of being the original layout. Rejected.
- *Always fixed with a constant-height spacer*: heights vary (96 / 109 px), and on `/reservar` ≤ 980 the header is below the photo at the top, so "always fixed" changes the top state. Rejected.

### D-2. Two states only; the hero goes solid at the first scrolled pixel (item 10)

The owner's words: "Sobre el hero se queda transparente, como hoy. Al bajar pasa a fondo sólido." The top state is today's transparent header; scrolling down produces the solid bar. A third "fixed but still transparent while over the hero" state was rejected: the ivory links would slide over the ivory hero logo and title (unreadable), and the item-11 contrast problem would travel down the whole hero. Revert path: `estadoHeader` takes an optional solid threshold (e.g. the hero's bottom) — one function and one test.

### D-3. Solid look (item 10)

Bar `background-color: #F6F1EB`, `border-bottom: 1px solid rgba(42,40,41,.15)` (the `.mnav` divider colour, `styles.css`), text `#2A2829` for every variant. No `box-shadow`, `backdrop-filter`, `filter`, `background-image` or gradient (pinned by `estilos.test.ts` and computed-style assertions). The section colour (e.g. sand on gracias) was rejected as the solid colour: the bar would change colour section by section while scrolling, and dark sections (footer `#22393F`) would need light assets.

### D-4. Hero assets in the solid state (item 10, P-06)

The hero variant renders BOTH `isotipo-blanco.png` and its existing dark twin `isotipo.png` (same 600×581 file, same 44 px rendered width), stacked in the home link (`position: relative` link, dark image `position: absolute; inset: 0; opacity: 0`, `alt=""` and `aria-hidden`), and cross-fades their opacity. "Reservar" keeps its `btn-sand` class; in `solido` the CSS gives it the `btn-ink` values (`#2A2829` / `#F6F1EB`, hover `#5D4A50`). The 188 px `logo-horizontal.png` (the light header's logo) was rejected for the hero: it would widen the shrink-to-fit header by 144 px and shift every link. No image file is touched.

### D-5. Motion (item 10, P-05)

`background-color`, `border-bottom-color`, `color` of the bar, the header text `color` and `opacity` of the two isotipos transition in `0.45s ease` (owner amendment, run cb6trans: the first `0.3s` felt abrupt; see D-18); the bar's first solid frame starts from transparent through `@starting-style` (the bar's box is created at the switch). Under `prefers-reduced-motion: reduce` nothing transitions (the `styles.css` global rule already forces it; `header.css` repeats it for its own selectors). `html{scroll-behavior:smooth}` is untouched.

### D-6. The minimal (proposal) header is fixed too; print removes the dock (item 10)

`p/[slug]` is a public page ("todas las páginas públicas") and the fixed bar does not affect print: `@media print { .hdr-dock { display: none !important } }` removes the dock, its reserved height and the bar, which also overrides the inline height set in `solido`. The approved `visual-propuesta` baselines (screen and print, captured at the top) stay green unchanged. Alternative (keep the proposal header static) recorded; revert = render `minimal` without `HeaderDock`.

### D-7. Anchors (item 10)

`header.css`: `:where(.cb) [id] { scroll-margin-top: calc(var(--hdr-h, 96px) + 36px) }`. The extra 36 px keeps the section tab (which sits above the section box) visible under the bar; it also keeps focused form fields clear of the bar. Works before hydration through the 96 px fallback (the measured height).

### D-8. Mobile menu (item 10)

No change to the dialog, its z-index (50, above the bar's 40), the focus moves or the scroll lock. Added: while open, `Escape` closes it (keydown listener on `document`, registered only while open), which returns focus to the Menú button through the existing effect. The Menú button now lives in the fixed bar, so it is reachable at any scroll position.

### D-9. Item 11 measurement method and baseline

`measure-contrast.mjs`: Playwright Chromium, `deviceScaleFactor: 1`, reduced motion, `/es/` on the running app; the poster is decoded first; the box of each header text item is read (text range rect for links and language codes, the full button box for Menú); the item texts and borders are made transparent (layout unchanged) and the viewport is screenshotted; the pixels inside each box are decoded through a canvas, and the WCAG ratio is computed per pixel against the item's EFFECTIVE colour (its opacity composited over that pixel). Reported: worst pixel (the gate), 5th percentile, and the ratio against the box's average colour.

Baseline (today, top state):

| item | 1440×900 worst | vs average |
|---|---|---|
| La casa | 1.53 | 1.54 |
| Habitaciones | 1.54 | 1.56 |
| Experiencias | 1.58 | 1.96 |
| Cómo llegar | 1.68 | 2.58 |
| es / en / fr / de (en/fr/de at 60 % opacity) | 1.79 / 1.50 / 4.03 / 1.55 | 4.42 / 3.85 / 4.58 / 4.28 |
| **390×844**: Menú button (text + border box) / Menú text | 1.56 / 1.60 | 1.92 / 2.23 |

At 390 the links and the language group are hidden; only Menú, the isotipo and the sand "Reservar" (opaque button, not measured against the photo) show. The bright pixels under "La casa" are `rgb(199,196,195)` = pure white under the `.26` veil: the sun area is already clipped in the poster.

Framing was measured and rejected: `object-position: 50% 100%` (all the vertical slack at 1440 is 67 px) gives 1.53 / 1.54; a `scale(1.35)` bottom-anchored zoom gives 1.68 / 1.92 (and 2.01 for Menú). Charcoal text alone gives 8.35 / 5.95 for La casa / Habitaciones but 2.93 for Cómo llegar and ≤ 1.82 for the language codes. Neither reaches AA for the whole header.

### D-10. Item 11 options (owner chooses; appearance gate)

Each option is applied ONLY to the hero header's top state (`.hdr-dock[data-variante="hero"][data-estado="arriba"]`); the solid state is D-3 for all. Each option also sets the hero header's inactive language codes to opacity 1 (the current language keeps its underline) — at 60 % they cannot reach AA over a bright frame. Measured on the real render (worst pixel), and the analytic worst case over a pure-white and a pure-black frame under the existing `.26` veil (guarantee for the future video):

| | A — velo en la banda (recommended) | B — velo general más denso | C — banda marfil + texto carbón |
|---|---|---|---|
| exact values | full-width band, height `var(--hdr-h,96px)`, `rgba(42,30,28,.56)`, as `.hero > .hdr-dock[data-estado="arriba"]::before` (absolute, top 0, behind the header); text ivory; white isotipo, sand Reservar unchanged | `.hero .veil` background `rgba(42,30,28,.68)` (was `.26`; override in `header.css`); nothing else | same band in `rgba(246,241,235,.58)`; header text, Menú and language codes `#2A2829`; dark isotipo (`isotipo.png`) and the `btn-ink` look at the top too |
| 1440: La casa / Habitaciones | 4.89 / 4.90 | 4.98 / 4.98 | 10.94 / 9.55 |
| 1440: Experiencias / Cómo llegar | 4.98 / 5.20 | 5.06 / 5.28 | 8.39 / 7.59 |
| 1440: es / en / fr / de | 5.36 / 5.58 / 11.27 / 5.71 | 5.46 / 5.66 / 11.44 / 5.82 | 6.59 / 6.08 / 5.87 / 5.79 |
| 390: Menú box / text | 4.90 / 4.99 | 5.05 / 5.08 | 8.44 / 8.72 |
| worst case, white / black frame (ivory or ink text) | 4.89 / 16.10 | 4.98 / 16.08 | 10.98 / 4.57 |
| look | the photo keeps its mood; a dark 96 px band with a hard lower edge across the top | no band edge; the WHOLE hero photo becomes much darker (h1 and logo gain contrast too) | a pale band; the header reads like a light version of the solid bar, so top → solid is a softer change; the white isotipo is replaced by the dark one at the top |

Recommended **A**: it changes only the band the problem lives in, keeps the photo, the white isotipo and the sand button, and its AA margin holds over any frame (white-frame bound 4.89). B darkens the whole hero for a header problem; C changes the hero header's whole identity and its black-frame bound (4.57) is the thinnest. Item 11 also gets a non-glass, non-gradient guarantee: each option is one flat `rgba` colour.

Pre-existing finding (not changed): the LIGHT header's inactive language codes (ink at 60 % on ivory) compute to ≈ 3.7:1; recorded in the decisions log for a later owner decision.

### D-11. Item 12 alternatives (owner chooses; never decided without the owner)

Only existing content is used (the rooms title "Dormir con la ventana abierta." already exists in all four languages). Anchor ids `#casa` / `#habitaciones` never change (shared links, tests).

**Alternative 1 — "Espacios" + "Dormir" (recommended).** Two sections, same order; each name says what the section is for.

| key | es | en | fr | de |
|---|---|---|---|---|
| `chrome.nav.casa` | Espacios | Spaces | Espaces | Räume |
| `chrome.nav.habitaciones` | Dormir | Sleeping | Dormir | Schlafen |
| `home.casa.tab` | 02 — espacios | 02 — spaces | 02 — espaces | 02 — Räume |
| `home.rooms.tab` | 03 — dormir | 03 — sleeping | 03 — dormir | 03 — Schlafen |

The floor-plan spot "Habitaciones" (a place on the plan) and the rooms tablist `aria-label` stay; the word no longer names two sections.

**Alternative 2 — one section "La casa" with the rooms inside.** Nav and mobile menu lose the "Habitaciones" link (desktop: La casa · Experiencias · Cómo llegar); the rooms block (`RoomsTabs`, with its h2 "Dormir con la ventana abierta.") moves inside `#casa` after the floor plan, on the casa colour `#EFE4DA`, in a wrapper that keeps `id="habitaciones"`; `chrome.nav.habitaciones` and `home.rooms.tab` are removed; later tabs renumber:

| tab | es | en | fr | de |
|---|---|---|---|---|
| gallery | 03 — galería | 03 — gallery | 03 — galerie | 03 — Galerie |
| experiences | 04 — experiencias | 04 — experiences | 04 — expériences | 04 — Erlebnisse |
| mesa | 05 — la mesa | 05 — the table | 05 — la table | 05 — der Tisch |
| llegar | 06 — cómo llegar | 06 — getting here | 06 — venir | 06 — Anreise |
| bitácora | 07 — bitácora | 07 — logbook | 07 — carnet de bord | 07 — Logbuch |
| postales | 08 — postales | 08 — postcards | 08 — cartes postales | 08 — Postkarten |
| reservar | 09 — reservar | 09 — book | 09 — réserver | 09 — buchen |

**Alternative 3 — "La casa" + "Recámaras", with the gallery between them.** Order becomes casa → galería → recámaras (`TimeOfDayGallery` moves before the rooms Section in `page.tsx`).

| key | es | en | fr | de |
|---|---|---|---|---|
| `chrome.nav.habitaciones` | Recámaras | Bedrooms | Chambres | Schlafzimmer |
| `home.gallery.tab` | 03 — galería | 03 — gallery | 03 — galerie | 03 — Galerie |
| `home.rooms.tab` | 04 — recámaras | 04 — bedrooms | 04 — chambres | 04 — Schlafzimmer |
| `home.casa.spots[3].title` | Recámaras | Bedrooms (unchanged) | Chambres (unchanged) | Schlafzimmer (unchanged) |
| `home.rooms.listLabel` | Recámaras | Bedrooms | Chambres | Schlafzimmer |
| `home.rooms.names[0..2]` | Recámara 01 · [nombre] … 03 | unchanged | unchanged | unchanged |
| `home.rooms.description` | Descripción breve de la recámara · pendiente. … | unchanged | unchanged | unchanged |

`chrome.nav.casa` and `home.casa.tab` unchanged.

Recommended **1**: it fixes the confusion with names alone (no layout change, no lost entry point to the rooms, which a guest looks for), and both names come from the site's own editorial voice. 2 is the most literal answer to "parecen la misma sección" but removes the rooms' direct nav entry and makes `#casa` very long; 3 keeps the familiar word for the house and separates the two visually, at the cost of a reorder.

### D-12. Preview mechanism for the approval gate (no production code)

The previews are produced by a capture script `.architect-team/visual-fidelity/cb5hdr/capturar-opciones.mjs` (run artifact, never committed) that drives the real preview build (`npm run preview`, :8787, production bundle, no Next dev overlay) AFTER item 10 is implemented, and for each option / alternative:
- item 11: injects the option's CSS with `page.addStyleTag` (the exact rules of D-10, written against the final `.hdr-dock` selectors; reference values in `.architect-team/architect/cb5hdr/options-css.json`), captures 1440×900 and 390×844, top and after `scrollTo(0, 600)`, plus the current state ("hoy"), and re-runs `measure-contrast.mjs` on each to print the measured ratios next to the images;
- item 12: rewrites the visible labels (nav, mobile menu, tabs, spot) in the DOM with the alternative's es strings and, for 2 and 3, performs the DOM move (rooms block into `#casa` with the casa colour and the tab removed; gallery section moved before rooms), then captures the desktop header (1440, top), the mobile menu open (390) and the `#casa` / rooms area (1440 and 390, scrolled with the anchor).
Output to `.architect-team/visual-fidelity/cb5hdr/opciones/`. Alternative rejected: a `?preview=` query parameter or env flag in the app — it would ship (the preview Worker IS a production build, so a `NODE_ENV` gate would also hide it from the screenshots) and would have to be removed after the choice.

### D-13. Visual baselines

1. After item 10 (task 1.6): the whole static parity matrix (`--project=visual`, 15 shots) and `visual-propuesta` (4 shots incl. print) must pass UNCHANGED — the proof that the top state is identical and print is clean. No baseline file is touched.
2. After the gate and the application of items 11 / 12 (task 3.3): the shots that legitimately change are: every `inicio-*` shot (item 11 band / veil / tone at the top; item 12 tabs) and the 1440 shots of agua, tierra, reservar and gracias (item 12 nav labels; at 834 / 390 the nav links are hidden). The team runs the matrix, confirms by diff images that each failing shot differs ONLY in the header band / nav labels / tabs (and, for alternatives 2 / 3, the moved block), and skips exactly those shots in `tests/visual/parity.spec.ts` with a comment citing this change; every other shot stays compared against the static site.
3. A new project `visual-header` (`tests/visual/header-aprobado.spec.ts`, `snapshotPathTemplate: "{testDir}/aprobadas/{arg}{ext}"`, depends on `visual-reset`, reduced motion, pinned clock, `maxDiffPixelRatio: 0.02`) pins the owner-approved result: the skipped top shots, plus solid states (home and reservar at 1440 and 390 after `scrollTo(0, 600)`) and the mobile menu open over a scrolled page. Captured ONCE with `--update-snapshots` after the gate, then green without the flag.

### D-14. Test strategy (P-07: real Worker on :8787)

- Unit (vitest): `estadoHeader` and `extensionBarra` (`tests/unit/header-fijo.test.ts`); the analytic worst-case contrast of the APPLIED option, parsing its `rgba` from `header.css` and the hero veil from `styles.css`, over pure white and pure black frames (`tests/unit/header-contraste.test.ts`); `header.css` free of `box-shadow` / `backdrop-filter` / `filter: blur` / gradients (`tests/unit/estilos.test.ts`).
- Playwright e2e `tests/e2e/header-fijo.spec.ts` on `/es/` (hero) and `/es/reservar` (light, both its geometries), plus `/es/experiencias/agua`, `/es/gracias?id=…`, `/es/aviso-de-privacidad` and the parity proposal `/es/p/paritypropuestafixture01` (minimal) for the fixed / solid assertions, at 1440×900 and 390×844 — scenarios of the `header-fijo` spec. `tests/e2e/webkit/header-fijo-webkit.spec.ts`: the fixed bar stays at `top 0` after scrolling in WebKit. `tests/e2e/header-contraste.spec.ts`: the measurement of D-9 as a test (worst pixel ≥ 4.5 for every header text item at 1440, 834 and 390, top state).
- Updated: `shell.spec.ts`, `home.spec.ts` (labels / order of the chosen alternative), `no-hardcoded-text.spec.ts` and `i18n-keys.test.ts` stay green.

### D-15. Ordering

G1 (item 10) first. G2 (previews) needs G1's build. The owner gate blocks G3 (apply 11 and 12, baselines). G4 last (docs, final gate, deploy). Items 11 and 12 are applied by one team in sequence because both touch `header.css` / `Header.tsx` / the home baselines.

### D-16. Hamburger menu icon (owner choice, gate 2.2; decisions D-35 / D-36)

At the widths where the nav links collapse (`.only-m`, container ≤ 980 px) the header's "Menú" text pill becomes a hamburger icon: an inline SVG of three horizontal lines, 1.5 px stroke, 22 px wide (14 px tall, lines at y 0.75 / 7 / 13.25), stroked in `currentColor`, so it is ivory over the hero and charcoal on the solid bar. The button loses `btn btn-line` (no pill, no border, transparent background) and keeps a 44 × 44 px target (`header.css`, `.hdr-dock [data-menu-open]`). It keeps `data-menu-open`, its accessible name `chrome.menuOpen` ("Abrir menú" / "Open menu" …), the menu's focus return and Escape. The visible-label key `chrome.menu` is read nowhere else and is removed from the four dictionaries. "Cerrar" inside the menu stays as text. No icon library, no emoji, no image file. Alternatives recorded by the Lead (D-36): the icon inside the current pill; "Cerrar" as an ×. Revert: `MenuButton` back to its text label and `btn btn-line`, restore `chrome.menu`.

### D-17. Item 11 applied by width: A wide, B narrow (owner choice, gate 2.2; decisions D-33 / D-34) — superseded by D-18

*Historical: this was the state after run cb5hdr. D-18 (run cb6trans) replaced A by B at every width and kept the veil after scrolling; the A / split rules below no longer exist in `header.css`.*

The owner chose option A on the computer and option B on the phone. The cut is the existing 980 px container query where `.hdr .links` hide and the menu icon shows (tablet included, D-34). Both apply only while the hero header is at the top (`arriba`); the solid bar is D-3 at every width.

- Container > 980 px — option A: `.hero > .hdr-dock[data-variante="hero"][data-estado="arriba"]::before`, `position:absolute; left:0; right:0; top:0; height: calc(var(--hdr-h,97px) - 1px)` (the header's 96 px: `--hdr-h` is the height the bar covers, header + its 1 px line), `background-color: rgba(42,30,28,.56)`. The `::before` of the `display: contents` dock is positioned against `.hero` and paints between the veil and the header.
- Container ≤ 980 px — option B: no band (`content: none`); `.hero:has(> .hdr-dock[data-variante="hero"][data-estado="arriba"]) .veil { background-color: rgba(42,30,28,.68) }`. When the header turns solid the veil returns to `.26` with a 0.3 s colour transition (none under reduced motion), so the photo under the bar lightens softly instead of jumping.
- Every width: hero inactive language codes at opacity 1 in `arriba`; in `solido` the inactive codes of every variant are at 0.7 (5.20:1 on the ivory bar; 0.6 is 3.88:1).

Measured worst pixel (`tests/e2e/header-contraste.spec.ts`, after item 12 removed the Habitaciones link): 1440 (A) 4.90 (Experiencias) … 5.58; 834 (B) 4.98 (menu icon) … 8.62; 390 (B) 5.05 / 5.14. Frame-independent bound (`tests/unit/header-contraste.test.ts`): A 4.89 / B 4.98 over a white frame, both ≥ 16 over a black frame.

Item 12 is alternative 2 of D-11 (owner choice D-37): the rooms block moves into `#casa` after the floor plan inside `<div id="habitaciones">` (padding-top `clamp(80px,9cqw,148px)`, transparent, so it sits on `#EFE4DA`); `chrome.nav.habitaciones` and `home.rooms.tab` are removed from the four dictionaries and the `MenuText` type; tabs 03 … 09 renumbered as in D-11.

Visual baselines (D-13 step 2) grow accordingly: besides every `inicio-*` shot and the 1440 shots of the light pages (nav labels), the 834 and 390 shots of the light pages change too (the menu icon replaces the "Menú" pill); the `visual-header` project also pins the hamburger at 390 over the hero (top) and on the solid bar.

### D-18. Owner amendment (run cb6trans, "alternative 2"): option B everywhere, the veil persists, a 0.45 s fade

The owner saw the result of D-17 on video: on the computer the dark band vanished at the first scrolled pixel while the ivory bar appeared over the photo, which felt aggressive. Approved alternative 2 (approval by video, recorded by the Lead in `.architect-team/decisions-log/cb6trans-20261204144631.md`):

- **No band at any width.** The `.hero > .hdr-dock[data-variante="hero"][data-estado="arriba"]::before` band (option A) and the `@container (max-width:980px)` split are removed. Desktop gets the same treatment as tablet and phone: option B.
- **The veil persists.** One rule, `.hero:has(> .hdr-dock[data-variante="hero"]) .veil { background-color: rgba(42,30,28,.68) }`, with no state and no width condition: the hero veil is `.68` at the top AND after scrolling (under and below the ivory bar), at every width. It never returns to the `.26` of `styles.css` on the home hero. This resolves D-38 (which had sent the veil back to `.26` when solid with a 0.3 s transition): since the veil no longer changes, its transition is removed (and from the reduced-motion list). Scope is unchanged: only a hero that holds the hero header dock (today only `/<lang>/`); the light and minimal pages have no `.hero .veil` and are untouched.
- **Softer fade.** The switch point is unchanged (`estadoHeader`, the first scrolled pixel), but the bar's `background-color`, `border-bottom-color` and `color`, the `.hdr` text `color` and the isotipo `opacity` cross-fade use `0.45s ease` instead of `0.3s`. `@starting-style` (from transparent) and `prefers-reduced-motion: reduce` → `transition: none` are kept.
- Unchanged: ivory `#F6F1EB`, charcoal `#2A2829`, the 1 px line, the hamburger, `scroll-margin-top`, item 12, the hero inactive language codes at opacity 1 at the top and every inactive code at 0.7 on the bar. Flat colour only.

Measured worst pixel on the real render (`tests/e2e/header-contraste.spec.ts`, header at the top, poster frame): 1440×900 4.98 (La casa, Experiencias) … 5.67; 1280×800 4.98 (La casa, Experiencias) … 7.44; 834×1112 4.98 (menu button and icon) … 8.62; 390×844 5.05 (menu button) / 5.14 (icon). Frame-independent bound (`tests/unit/header-contraste.test.ts`): 4.98 over a pure-white frame, ≥ 16 over a pure-black frame. Approved baselines: only `header-inicio-1440x900.png` (band → veil) and `header-solido-inicio-1440x900.png` (the hero strip below the bar stays `.68`) were re-captured; every other `header-*.png` is pixel-identical and kept.

Revert: restore the D-17 rules (band `::before`, the `@container` split, `[data-estado="arriba"]` on the veil rule, the veil transition) and `.3s` in the three transitions of `header.css`.

## Risks / Trade-offs

- [The client video replaces the poster] → the AA guarantee of the applied option B (D-18) holds over a pure-white frame (4.98) and a pure-black frame (≥ 16); during the option gate A was bounded at 4.89 and C at 4.57 over a pure-black frame; `header-contraste.spec.ts` re-measures the real render whenever the suite runs.
- [A future engine makes `container-type` add layout containment, so `.cb` traps fixed elements] → the Chromium and WebKit tests fail (bar `top` ≠ 0 after scrolling); remedy then: render the bar through a React portal into a fixed container outside `.cb` (with its own `container-type: inline-size`) — documented here, not built.
- [`display: contents` on wrappers] → on `div`s it has no accessibility cost; the `<header>` landmark is untouched.
- [Header height changes while solid (proposal chip wrapping at 390)] → `ResizeObserver` updates the dock height and `--hdr-h`.
- [`@starting-style` unsupported in an old browser] → the solid background simply appears without the fade; no functional loss.
- [Item 12 alternative 2 removes a nav entry] → stated in the alternative; the owner chooses.

## Migration Plan

No data migration. Deploy with `npm run deploy:preview` after the final gate. Rollback: revert the change's commit; `styles.css` is untouched so the previous header returns exactly.

## Open Questions

None blocking. The two owner choices (item 11 option, item 12 alternative) are the approval gate of task 2.2, not open design questions.

## Reuse Decisions

- `HeaderDock`, `estadoHeader`, `extensionBarra` — EXTEND `src/components/site/MobileMenu.tsx`, the existing client module of the header chrome (it already exports `MenuButton`, rendered by `Header.tsx`, and `MenuProvider`). No new component file.
- `src/styles/header.css` — BUILD NEW. Considered: `src/styles/forms.css` (form states and the date picker, design D-9 of `ajustes-formularios-fechas`) and `src/styles/propuesta-documento.css` (imported only by the proposal page). Neither owns the site chrome; the precedent is one own stylesheet per concern, imported by `[lang]/layout.tsx` after `styles.css` (`layout.tsx:9-11`). `styles.css` cannot be edited (RD-1).
- Measurement for `header-contraste.spec.ts` — REUSE the method of `.architect-team/architect/cb5hdr/measure-contrast.mjs` (moved into the spec; no new dependency: PNG decoding through a canvas in the browser).
- Visual approved-baseline project — COMPOSE the `visual-propuesta` precedent (`playwright.config.ts`, `tests/visual/aprobadas/`).
