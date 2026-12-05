---
last_designed: 2026-12-05T01:30:00Z  # run cb9nav-20261204220000 stage 2 (paquetes-panel): package cards without the placeholder line, details line only when captured, no Paquetes section without active packages, /panel/paquetes; earlier the same run (navegacion-home): header "alternative 3" (sobre-foto state, 0.7 s fade, hero content fade), Volver arriba, la mesa removed, experience strip removed; 15 visual baselines re-captured / added; previous value 2026-12-04T15:30:00Z: task 5.4 of run cb6trans-20261204144631: item 11 amended by the owner (option B, the .68 hero veil, at every width and after scrolling; no band; 0.45 s fade; re-measured ratios at 1440 / 1280 / 834 / 390; two visual-header baselines re-captured); previous value 2026-12-04T09:30:00Z (task 4.1 of run cb5hdr-20261204061949: Implementation status gains the fixed-header / hero-contrast / section-names change (header states and measures, solid look, transitions, hamburger, item-11 treatment with measured ratios, z-index, print, tab labels, visual-header baselines; previous value 2026-12-04T06:00:00Z)
baseline_designed: 2026-11-27T05:46:00Z
implementation: public/assets/css/styles.css (byte-identical to 6ae98cd) + src/styles/fonts.ts + src/styles/font-map.css
design_baseline: "casa-blackaller approved static site @ commit 6ae98cd (translation of the approved Claude Design canvas; README.md:5)"
codebase: /Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs
source_of_truth: public/assets/css/styles.css (byte-identical to 6ae98cd:assets/css/styles.css) + inline styles in src/app/**, src/components/** (the six *.html files and top-level assets/ exist only at 6ae98cd)
reference_viewports: ["1440x900", "834x1194", "390x844"]
---

# DESIGN_MAP — Casa Blackaller (visual-parity baseline)

This map is the reference a visual-parity test is measured against (R01 acceptance #1: pixel diff <= 2 % per page at the 3 viewports, fonts rendering excluded). All values are read from the stylesheet or inline styles with `file:line` citations. Nothing is estimated from an image: there are NO design images, Figma, Storybook, or token files in this codebase; the static site itself is the design source for everything mapped here (ONE out-of-tree exception, for R11 only: the approved HTML reference `requirements-admin/sellos.html`, see section 0) (`requirements/00-contexto.md`, "Fuente de verdad visual").

## Implementation status (casa-blackaller-v2-nextjs)

Re-derived 2026-11-30T15:25:00Z against HEAD 0e85b67 (the Next.js work is committed). The tokens, components and geometry below are still the **parity baseline**, measured against the static site at `6ae98cd`. That site is retired from the tree and rebuilt from git by `tests/visual/capture-baseline.ts`. How the Next.js app relates to it:

- **Stylesheet**: `public/assets/css/styles.css` is byte-identical to `6ae98cd:assets/css/styles.css` (sha256 `8cf53aecb6473caeb7e6d0b9d3eb33f149695ffb3ce01bcbc16dade7cf7f6d7a`). Every value in sections 1 to 3 is served unchanged.
- **Fonts (supersedes 1.4's Google Fonts `<link>`)**: the same four families are self-hosted with `next/font` (`src/styles/fonts.ts`). Only the weights a rule renders are loaded: Josefin Sans 300, Jost 300/400, Courier Prime 400, Mrs Saint Delafield 400 (not preloaded). `src/styles/font-map.css` maps the 16 rules that name a family to the `next/font` variables (RD-38). Next's own CSS is inlined (RD-41).
- **Assets (section 9)**: 20 of the 22 images are byte-identical. `grano.png` was re-encoded losslessly and keeps the same RGBA pixels (RD-52). The poster `terraza-atardecer.jpg` was re-encoded lossy, with the same name and dimensions, by user decision (RD-57), so its section 9 `SHA-256` is the `6ae98cd` original; the shipped file hashes `ffdc06a2dfeef41ee31845ca2779a9e3fcbc7712b3deae615f7ca4884eb0d54e`. Likewise the `grano.png` row keeps the original hash; the shipped file hashes `b30ad078e94a2194fcb8191adeb117a4735be8717546a1ebb5463682026d3e54`. Both shipped hashes are in the section 9 `Shipped SHA-256` rows. Logo and isotipo files are untouched.
- **Parity gate**: `tests/visual/parity.spec.ts` compares 6 pages × the 3 reference viewports (section 6) = 18 shots, each within `maxDiffPixelRatio` 0.02, against `tests/visual/baseline/`. Mandated new elements, such as the R03 privacy link beside each submit row, are hidden only in the capture and asserted in e2e (RD-46).
- **Mandated additions outside the static design, which render only in their own state**: a `<noscript>` notice on the forms (RD-50), honest copy-failure labels (RD-58), and form sending and error states (R05).
- **Admin panel change (R09–R12, working tree on top of `0e85b67`; `appearance_mode: strict`)**: the only approved visual additions are the Airbnb badges, direction B "Etiqueta editorial" of the out-of-tree `requirements-admin/sellos.html`, and the new `/panel` sections. Every other public visual is unchanged: `styles.css` stays byte-identical (no new class; badges and panel screens use inline styles over `.mono` / `.disp` / `.btn` / `.fld` / `.lnk`), and with no captured data the public pages render the previous markup (the 18 parity shots stay within 2 %; the `visual-reset` setup project empties public data before them). With captured data the home and reservar show the real reviews (same carousel markup, `total` = number of visible reviews, an optional `.mono` 12px note at opacity .7 under a translated review), the real rating and count lines, the badges, and the listing URL on the `#airbnb` anchors. Values in 4.6.
- **Forms and dates change (`ajustes-formularios-fechas`, working tree on top of `c986f7b`; `appearance_mode: propose`)**: every new rule lives in `src/styles/forms.css`, imported after `styles.css` by `src/app/[lang]/layout.tsx` and `src/app/panel/layout.tsx`; `styles.css` keeps its hash. Confirmed by the owner (in mandate):
  - *Error colour tokens*: `.cb{--cb-error:#9A3B26}`, `.dark{--cb-error:#E39A7F}`. Contrast: `#9A3B26` 6.18:1 on ivory `#F6F1EB`, 4.76:1 on home `#reservar` sand `#E7D2C3`; `#E39A7F` 6.41:1 on charcoal `#2A2829`, 5.33:1 on agua `#22393F`, 5.12:1 on tierra `#4A3328`. Used for the invalid field's bottom line (`[aria-invalid="true"]`, also while focused) and for `.fld-msg`, `[data-form-errors]`, `[data-form-error]` text. No background, no icon.
  - *Error summary*: one `div[role=alert][data-form-errors]` above the submit row, flex column gap 6 px, `.mono`; the count line `p[data-resumen]` reads inline with the field links `a[data-error-link]` (underline offset 3 px).
  - *Focus*: every `.fld` input / textarea / select on `:focus` gets `border-bottom-color: currentColor` plus `box-shadow: inset 0 -1px 0 currentColor` — a 2 px line in the text colour (charcoal on light, ivory in `.dark`), no layout shift. This repairs the invisible `.dark` and `select` focus of section 2 / CODEBASE_MAP fact 30.
  - *Textareas*: `min-height 96px` (unchanged at rest, about three lines), grow with the text to `max-height 309px` (twelve lines), then scroll (`[data-al-maximo]{overflow-y:auto}`); `resize: none`; guide text `rgba(42,40,41,.45)` (the existing `.dark` `.55` ivory rule stays).
  - *Date fields*: text inputs (`[data-campo-fecha]`) with `min-height: 48.8px` = the native date control's rendered height in Chromium (48.797 px; `styles.css:159` gives the native control only a 47 px minimum), `cursor: pointer`, empty with the guide text.
  - *Calendar region* `.cal` (inline, the grid row below the two date fields): 1 px `rgba(42,40,41,.35)` border (ivory `.4` in `.dark`), radius 3 px, transparent background, no shadow; padding `22px clamp(16px,2cqw,24px) 20px`; the region is its own inline-size container `cal`; months in a two-column grid with gap 36 px, one month under the `.cb` 760 px container query or when the region's content is narrower than 596 px (`@container cal (max-width:595.98px)`: two months only when every day button is at least 40 px wide); month titles Josefin Sans 300 22 px (`.disp`); weekdays and days `.mono` 13 px, weekdays `#5D4A50` (ivory `.7` in `.dark`); day buttons min 40 px tall (44 px under 760 px); chosen ends charcoal fill / ivory text (inverse in `.dark`); nights between `rgba(42,40,41,.08)` (`rgba(246,241,235,.14)` in `.dark`); occupied days line-through at opacity .45 with `cursor: not-allowed`; today underlined 1 px; previous / next / "Borrar fechas" / "Listo" are `.lnk` text buttons (no icons). The experience pages' form column (agua: 392 px of content at 1440, 307 px at 1024) and the home form (569 px at 1440) therefore show one month with days of 56 / 43.8 / 81.3 px; `/reservar` at 1440 (597 px) shows two with 40.1 px days (resolved SR `SR-spec-ambiguity-calendario-columna-estrecha-20261203`, option a).
  - *Parity*: baselines unchanged. `tests/visual/parity.spec.ts` masks exactly `form.fgrid input[data-campo-fecha]` and `form.fgrid textarea` with a style rule beside the RD-46 one (their text and guide text transparent; box, padding and 1 px line kept), so a size change still fails the 18 shots.
  - *Recorded, not implemented* (owner's decision pending, `.architect-team/appearance-proposals/cb3form-20261203063303.json`): long localized date in the field; past dates disabled in the public picker; an "Elegir fechas" trigger; the faint guide-text tone on single-line inputs.
- **Proposal document and deposit change (`propuesta-documento-anticipo`, working tree on top of `d65409d`; `appearance_mode: propose`, approved by the owner at gates 3.7 and 4.6 with two changes: the conceptos heading reads «Inversión» (en "Your stay", fr "Votre séjour", de "Ihr Aufenthalt") and the amounts-and-taxes note line is gone)**:
  - *Document* (`/<lang>/p/<slug>`, `src/styles/propuesta-documento.css`, scoped to `[data-propuesta-doc]` / `[data-descargar-pdf]` / `[data-doc-acciones]`): one ivory `#F6F1EB` section, article max-width 860 px centred; charcoal `#2A2829` text, mono labels `#5D4A50`, 1 px rules `rgba(42,40,41,.2)`; Josefin Sans (`.disp`) headings (`h1` `clamp(36px,4.2cqw,58px)`, `h2` `clamp(26px,2.6cqw,34px)`), Courier Prime (`.mono`) labels; sections spaced `clamp(56px,6cqw,88px)`; fixed order encabezado, datos, itinerario, conceptos, incluye (two columns, one under 760 px container width), anticipo. No hero photo, no `#DCE4E3` / `#2E4A53` band, no shadow, gradient or icon. "Descargar PDF" is a Courier text button, underline on hover / focus. The logo `logo-horizontal.png` (unmodified) shows only in print.
  - *Print*: `@page{margin:16mm 14mm}` (A4 and Letter both fit), white ground, site header / footer / Descargar PDF / closing row hidden, logo shown, `break-inside: avoid` on sections, days and price rows, `break-after: avoid` on `h2`.
  - *Forma de pago* (Run 4 item 8, Stage 1, APPROVED by the owner on 2026-12-04 over the stage-1 captures, run decision D-23; `section[data-doc-seccion="forma-pago"]` after anticipo, same document rules): `h2` "Forma de pago"; card button `.btn.btn-ink` "Pagar anticipo con tarjeta" with a Courier note beside it (wraps under it on a phone); or the Courier note "Reserva confirmada." for a confirmed proposal; transfer block: Courier subtitle "Transferencia bancaria", then `dl` rows `[data-pago-dato]` (label `.mono` left, value right; 1 px top rule `rgba(42,40,41,.2)`, last row also a bottom rule, padding 16 px 0, rows wrap on narrow widths): banco / beneficiario (`.small`), CLABE (`.disp` 20–24 px, four groups 3·3·11·1 as adjacent spans spaced `.4em`, `user-select: all`, tabular numerals), referencia = folio `CB-####` and monto del anticipo (`.disp`), then a `.small` line "Escribe CB-#### como referencia…"; WhatsApp `.btn.btn-line` "Enviar comprobante por WhatsApp" (`target=_blank`). Both buttons: centred text, line-height 1.5, 8 px vertical padding so a wrapped label stays legible. Print: card and WhatsApp buttons hidden; a section with only buttons is hidden whole (`[data-pago-imprimible="no"]`); rows `break-inside: avoid`. No icon, shadow, gradient or colour band. Stage 2 (change `pago-propuesta`) adds only the return notice `p.small[data-pago-aviso][role=status]` right under the `h2`, ruled like the transfer rows (1 px top and bottom `rgba(42,40,41,.2)`, padding 16 px 0), with 28–40 px before the next block; `ok` takes the card button's place, `cancelado` / `error` sit above it; hidden in print.
  - *Ubicación y acceso* (change `como-llegar`; confirmed and vigente proposals only, approved by the owner (Run 5, D-12); `section[data-doc-seccion="ubicacion"]`, last section, after forma de pago): `h2` "Ubicación y acceso"; rows `[data-ubicacion-dato]` with the forma de pago's 1 px rules (label `.mono`, value `.small` below): "ubicación exacta" with the `.lnk` "Abrir la ubicación en Google Maps" (`target=_blank`), "indicaciones de acceso" with the text and its line breaks. Print: the section prints, the link's address is written under it (10 pt).
  - *Anticipo control* (panel form, `src/styles/forms.css` `[data-anticipo]`): quick buttons 30 % / 50 % / 100 % as Courier 13 px text buttons, `#5D4A50`, the pressed one charcoal with a 1 px underline (offset 6 px), no box or shadow; the `#p-anticipo_pct` field 7ch with the `.fld` 1 px line; the saldo date field (`FechaUnica`) hidden at 100 %; the live line `[data-anticipo-linea]` in charcoal mono.
  - *Baselines*: the static-site parity comparison skips the `propuesta` page (`tests/visual/baseline/propuesta-*.png` untouched); the approved document has its own baselines in `tests/visual/aprobadas/` (project `visual-propuesta`, 1440x900, 834x1194, 390x844 and print, `maxDiffPixelRatio` 0.02). `public/assets/css/styles.css` unchanged.
- **Fixed header, hero contrast and section names (`header-fijo-contraste-nombres`, working tree on top of `d380a95`; `appearance_mode: propose`, owner approval at gate 2.2: `.architect-team/approvals/cb5hdr-header.json`, decisions D-33..D-37)**: every new rule lives in `src/styles/header.css` (after `forms.css`, public layout only); `styles.css` and every image are unchanged.
  - *Header states*: `arriba` = the header exactly as in sections 2 and 6.1 (wrappers `display: contents`; measured height 96 px, 109 px on the proposal at 390). `solido` = fixed bar at `top: 0`, height 96 + 1 px line, same x and width as in flow (hero 1035 px at 1440 / 339 px at 390, centred; light pages 1320 max; `/reservar` above 980 px from the form column's left edge to the viewport's right edge). Background `#F6F1EB`, text `#2A2829`, bottom line `1px solid rgba(42,40,41,.15)`; no shadow, filter, backdrop filter, background image or gradient. Hero in `solido`: `isotipo.png` (44 px) instead of `isotipo-blanco.png`, Reservar `#2A2829` / `#F6F1EB` (hover `#5D4A50`). Inactive language codes in `solido` at opacity .7 (5.20:1 on the bar).
  - *Transitions* (owner amendment, run cb6trans, design D-18): bar `background-color`, `border-bottom-color`, `color`, the header text `color` and the two isotipos' `opacity` 0.45 s ease (was 0.3 s), first solid frame from transparent (`@starting-style`); the hero veil does not transition (it no longer changes); none under `prefers-reduced-motion: reduce`. The switch point is unchanged (first scrolled pixel).
  - *Hamburger* (≤ 980 px, replaces the "Menú" pill): inline SVG 22 × 14 px, three lines 1.5 px at y 0.75 / 7 / 13.25, `stroke: currentColor` (ivory `#F6F1EB` over the hero, `#2A2829` on the bar and on light pages), no border, no background, button 44 × 44 px. "Cerrar" in the menu stays the text pill.
  - *Item 11 (home hero; owner amendment, run cb6trans, design D-18, "alternative 2")*: option B at every width — the hero veil `rgba(42,30,28,.68)` (was `.26`) on the hero that holds the hero header, at the top AND after scrolling (it stays `.68` under and below the solid bar, never back to `.26`); no band behind the header (option A and the 980 px split removed). Hero inactive language codes opacity 1 at the top. Measured worst pixel, header at the top (`tests/e2e/header-contraste.spec.ts`): 1440×900 La casa 4.98, Experiencias 4.98, Cómo llegar 5.26, es/en/fr/de 5.47 / 5.67 / 5.46 / 5.66; 1280×800 La casa 4.98, Experiencias 4.98, Cómo llegar 5.20, es/en/fr/de 5.40 / 5.40 / 5.45 / 7.44; 834×1112 menu box / icon 4.98 / 4.98, codes 5.64 / 7.02 / 8.25 / 8.62; 390×844 menu box / icon 5.05 / 5.14 (before item 11: 1.53 La casa, 1.56 Menú). Frame-independent bound: 4.98 over a pure-white frame. The hero `h1`, logo and Reservar sit on the same darker photo.
  - *Z-index*: `.tab` 3, `.hdr` 5, header bar 40, `.mnav` 50.
  - *Print*: `.hdr-dock{display:none!important}` — no header, bar or reserved height; the approved proposal print baseline is unchanged.
  - *Anchors*: `:where(.cb) [id]{scroll-margin-top:calc(var(--hdr-h,97px) + 36px)}` (the bar's 97 px plus the 36 px section tab).
  - *Section names (item 12, alternative 2)*: the rooms block sits inside `#casa` (`#EFE4DA`) after the floor plan, `padding-top: clamp(80px,9cqw,148px)`; tab labels 01 huéspedes · 02 la casa · 03 galería · 04 experiencias · 05 la mesa · 06 cómo llegar · 07 bitácora · 08 postales · 09 reservar (en / fr / de equivalents in the dictionaries); the desktop nav has three links. (Superseded by `navegacion-home`: la mesa removed, tabs 05..08.)
  - *Baselines*: the static parity comparison skips the three `inicio` shots (verified by diff to differ only in the hero / header area, the tabs and the moved rooms block); the light pages are still compared at every width. Project `visual-header` pins 10 owner-approved shots in `tests/visual/aprobadas/header-*.png` (home full page ×3, solid bar of home and reservar at 1440 and 390, menu open over a scrolled home, hamburger at 390 at the top and on the bar); run cb6trans re-captured only `header-inicio-1440x900.png` (band → veil) and `header-solido-inicio-1440x900.png` (hero strip below the bar stays `.68`).
- **Packages (`paquetes-panel`, run cb9nav stage 2, working tree; owner request D-90; decisions D-91..D-102)**: `styles.css` unchanged; no new CSS. Experience cards keep the `.pk .card` layout; the mono line under the text (opacity .75) now shows only the captured details joined by " · " (e.g. "medio día · principiante · guía y agua") and is not rendered when none is, so the seeded cards end with the text and the "Solicitar información" button; the description keeps line breaks (`white-space: pre-line`). A package without a photo uses the existing grain placeholder with the white isotipo ("foto · pendiente"). A world with no active package has no Paquetes section; its request tab reads "· 03". `/panel/paquetes` reuses the panel look of Reseñas (ivory `#F6F1EB`, `.fgrid` / `.fld` fields, `.lnk` row actions with 44 px targets, 1 px `rgba(42,40,41,.18)` rules, muted `#5D4A50` mono notes, the shared error summary). Baselines: the six `medios-agua-*` / `medios-tierra-*` shots differ only from the removed placeholder line down (uniform shift).
- **Home navigation (`navegacion-home`, run cb9nav, working tree on top of `bf1859f`; `appearance_mode: propose`, owner request of Run 6; decisions D-2..D-13 in `.architect-team/decisions-log/cb9nav-20261204220000.md`)**: new rules in `src/styles/navegacion.css` and `header.css` / `medios.css`; `styles.css` unchanged.
  - *Header, "alternative 3"* (supersedes the cb6trans switch point): states `arriba` → `sobre-foto` → `solido`. `sobre-foto` (home only) is the fixed bar (same geometry as solid, 1 px transparent line) with the hero look: transparent, ivory text, white isotipo, sand Reservar, inactive codes at opacity 1, over the unchanged `.68` veil. It turns `solido` (ivory `#F6F1EB`, charcoal, `rgba(42,40,41,.15)` line) only once the hero's bottom edge has passed the bar's bottom edge. Transitions: bar `background-color` / `border-bottom-color` / `color`, header `color`, isotipos `opacity`, 0.7 s ease-in-out (was 0.45 s ease); none under reduced motion; no box change. The hero's own content (logo, `h1`, tagline, Reservar, "desliza") fades linearly to 0 over the 64 px above the bar's bottom edge, so it never sits under the header text. Measured worst pixel with the bar transparent over the photo (`tests/e2e/header-contraste.spec.ts`, real render): 1440×900 at 33 % of the hero La casa 5.52, Experiencias 5.72, Cómo llegar 6.13, es/en/fr/de 6.90 / 6.79 / 6.17 / 8.46; at 67 % 8.43, 8.05, 8.92, 5.90 / 9.27 / 8.68 / 8.18; 390×844 menu box / icon 5.79 / 5.94 (33 %), 7.53 / 8.73 (67 %). At the top (this render): 1440 ≥ 8.04, 1280 ≥ 7.98, 834 ≥ 7.90, 390 ≥ 8.66.
  - *Volver arriba*: 44 × 44 px, `right` / `bottom` `calc(20px + env(safe-area-inset-*))`, `#F6F1EB` fill, 1 px `rgba(42,40,41,.55)` line, square corners, ink arrow 16 × 18 px stroke 1.5 px `currentColor`; hover `#2A2829` fill / ivory arrow; focus-visible 1 px ink outline offset 3 px; fade 0.3 s; z 30 (below bar 40 and menu 50); hidden in print.
  - *Home sections*: `#mesa` removed; tabs 01 huéspedes · 02 la casa · 03 galería · 04 experiencias · 05 cómo llegar · 06 salidas · 07 postales · 08 reservar; `#reservar` gains a `.lnk` "Ver la página de reserva" under its note; bitácora `h2` "Del mar a la sierra.".
  - *Experience pages*: the "temperatura de esta página" label and the `.strip` (section 1.3 palettes) are no longer rendered; the palettes still colour the sections. `.switch` order fixed: Agua, Tierra; current `btn-ink`, other `btn-line`.
  - *Video*: no hero video; `VideoBucle` paints its video only once playing (opacity 0 before), never native controls or WebKit's start-playback button.
  - *Baselines*: `tests/visual/aprobadas/` re-captured `header-inicio-1440x900`, `-834x1194`, `-390x844`, `header-solido-inicio-1440x900`, `-390x844`, `medios-agua-*` ×3, `medios-tierra-*` ×3; new `header-sobre-foto-inicio-1440x900`, `-390x844`. Static parity (`tests/visual/baseline/`) untouched.
- **Icons (R04)**: `apple-icon.png` is rendered on ivory `#F6F1EB` instead of sand `#E7D2C3`, because the isotipo's dot is `#E7D2C3` (RD-45). The manifest `theme_color` stays `#E7D2C3`.

### Prior context from MemPalace

No prior context found (no per-workspace palace exists). Clean-room map.

## 0. Design inputs found

| Input | Present | Notes |
|---|---|---|
| `$REQ_DIR/designs|screens|mockups` images | no | none provided for the mapped static-site baseline. EXCEPTION for R11 (not mapped here, per Lead scope): `/Users/adrianmontiel/codigo200ai/casa-blackaller-web/requirements-admin/sellos.html` is an approved HTML mockup of the Airbnb badges (direction B "Etiqueta editorial", plus an "En contexto" block placing them in the reviews section), cited as "Referencia exacta" by `requirements-admin/R11-airbnb-sellos.md:17` and `requirements-admin/README.md:22`. It has its own token block (`:root{--ivory:#F6F1EB;--paper:#FBF8F4;--ink:#2A2829;--mauve:#5D4A50;--sand:#E7D2C3;--clay:#DCC6B5;--plum:#3A2F33}`) and a `.mono` spec that DIFFERS from the site's (`sellos.html` 12px / .14em uppercase vs `styles.css:13` 13px / .05em); `.tag` rules at lines 33-37, option B markup at lines 89-95. Mtime 2026-11-30T15:14:49Z. Not specced in this map; the R11 work must read it directly |
| Figma export / URL | no | — |
| Tokens file (`tokens.json`, `tailwind.config`, `theme.ts`, `tokens.css`) | no | Tokens live as literals in `styles.css` + inline styles. No CSS custom properties except per-element `--c`, `--w`, `--k` |
| `.storybook/` | no | — |
| Brand guideline doc | no | README mentions a brand book that names the fonts "Minimal" and "Beyond Infinity" (not in repo; `README.md:29`) |
| Assets directory | yes | `public/assets/img/` (was `assets/img/` at 6ae98cd) (22 files, SHA-256 in section 9), `assets/video/` (hero.mp4 missing) |

## 1. Design tokens

### 1.1 Colours (solid)

| Token (descriptive) | Hex | Used for (file:line) |
|---|---|---|
| ivory | `#F6F1EB` | `body` bg (`styles.css:3`), `.cb` bg (`:4`); `--c` of #huespedes, #habitaciones, #llegar, #postales, reservar `<main>`, propuesta hero; text on dark (`.hero` `:54`, `.res .side` `:125`, hero header, dark sections, footers); `.btn-ink` text (`:27`); `.btn-sand:hover` bg (`:28`); `.planbox` bg (`:67`); `.spot` bg and `.spot.on` text (`:69-70`); `.mnav` bg (`:154`); gallery "Amanecer" `data-bg` |
| sand-light | `#EFE4DA` | `--c` of #casa, #mesa, #bitacora; gallery "Mediodía"; reservar contact cards bg (`reservar.html:63-64`) |
| sand (logo dot) | `#E7D2C3` | `--c` of #galeria (initial, "Atardecer"), #experiencias, #reservar (home), agua/tierra first section, gracias section; `.btn-sand` bg (`:28`); `.map` bg (`:94`); `.stamp` bg (`:137`); `theme-color` meta |
| ph-sand | `#DCC6B5` | `.ph` placeholder bg (`:32`) |
| paper | `#FBF8F4` | `.post` card bg (`:98`), `.front` bg (`:134`), `.back` bg (`:135`) |
| ink | `#2A2829` | body text (`:4`), `.btn-ink` bg (`:27`), `.dots button` bg (`:63`), focus input border (`:45`), `.mnav` text (`:154`), light-header colour, `.btn-sand` text |
| plum | `#5D4A50` | secondary text (28 inline `color: #5D4A50` declarations in index: 26 on `.mono`, plus `p.small` `:57` and `p.script` `:342`; the 30 raw string hits also include 2 SVG `stroke` at `:304-305`), `.btn-ink:hover` bg (`:27`), `.spot` border/text and `.spot.on` bg (`:69-70`), `.ph` text (`:32`), script "desde La Paz", postcard "Gracias," |
| plum-dark | `#3A2F33` | `.hero` bg fallback (`:54`), `.res .side` bg (`:125`), gallery "Noche" `data-bg`, footers (index, reservar) |
| plan line | `#A98C79` | floor-plan walls & map roads stroke (`index.html:116,302-303`) |
| water line | `#7E9AA2` | floor-plan pool/jacuzzi/sea stroke (`index.html:121-123`) |
| agua-1 | `#DCE4E3` | agua band section; propuesta itinerario section |
| agua-2 | `#B4C8CA` | agua points section |
| agua-3 | `#2E4A53` | agua packages section; home world "Agua" `--w`; propuesta inversión section |
| agua-card | `#3D5F6A` | agua package cards `--k`; propuesta `.day` day-label colour (`propuesta-privada.html:46`) |
| agua-4 | `#22393F` | agua `#solicitar`; propuesta footer |
| agua-5 | `#1B2E33` | agua footer |
| tierra-1 | `#E8D3BE` | tierra band section |
| tierra-2 | `#D9B596` | tierra points section |
| tierra-3 | `#6E4A3A` | tierra packages section; home world "Tierra" `--w` |
| tierra-card | `#7E5643` | tierra package cards `--k` |
| tierra-4 | `#4A3328` | tierra `#solicitar` |
| tierra-5 | `#3A2A22` | tierra footer |
| black | `#000` | only the mask-color of `.stamp` perforation (`:137`) |

### 1.2 Colours (alpha)

| Value | Where |
|---|---|
| `rgba(42,40,41,.35)` | input underline (`:43`) |
| `rgba(42,40,41,.18)` | `.rlist button` bottom border (`:73`), `.air` top (`:93`), carousel controls border-top (`index.html:93`), contact-cards divider (`reservar.html:62`), `.air` last border |
| `rgba(42,40,41,.4)` | `.arrows button` border (`:61`) |
| `rgba(42,40,41,.06)` | `.btn-line:hover` bg (`:29`) |
| `rgba(42,40,41,.08)` + `rgba(42,40,41,.35)` | `.post` shadow (`:98`) |
| `rgba(42,40,41,.45)` | `.front` shadow (`:134`) |
| `rgba(42,40,41,.08)` + `rgba(42,40,41,.5)` | `.back` shadow (`:135`) |
| `rgba(42,40,41,.25)` | `.back .rule` (`:136`), `.meta div` top border (`:144`) |
| `rgba(42,40,41,.2)` | `.day` top border (`:145`) |
| `rgba(42,40,41,.3)` | `.addr p` bottom border (`:140`) |
| `rgba(42,40,41,.15)` | `.mnav a` bottom border (`:155`) |
| `rgba(246,241,235,.4)` | `.dark` input/select underline (`:115,157`) |
| `rgba(246,241,235,.55)` | `.dark` placeholder colour (`:116`) |
| `rgba(246,241,235,.22)` | `.world li` top border (`:90`), `.price` border-top (`:146`); inline `border-bottom:1px solid rgba(246,241,235,.22)` on the "Total del grupo" `.price` row (`propuesta-privada.html:55`) |
| `rgba(246,241,235,.18)` | footer divider (`index.html:413`) |
| `rgba(246,241,235,.14)` | tierra package `.ph` bg (`experiencias-tierra.html:83,97`) |
| `rgba(42,30,28,.26)` | hero `.veil` (`:56`) |
| `rgba(42,30,28,.28)` | reservar `.side .veil` (`:127`) |
| `rgba(93,74,80,.55)` | `.pm` postmark border (`:138`) |
| `rgba(93,74,80,.8)` | `.pm` text (`:138`) |
| `rgba(93,74,80,.18)` / `.1` | map circles stroke-opacity (`index.html:304-305`) |

### 1.3 Per-page palettes ("temperature")

| Page | Progression (top -> bottom) | Footer |
|---|---|---|
| Base (index, reservar) | `#F6F1EB` / `#EFE4DA` / `#E7D2C3` alternation; ends `#3A2F33` | `#3A2F33` |
| Agua | `#E7D2C3` -> `#DCE4E3` -> `#B4C8CA` -> `#2E4A53` (text `#F6F1EB`, cards `#3D5F6A`) -> `#22393F` (`.dark` form) | `#1B2E33` |
| Tierra | `#E7D2C3` -> `#E8D3BE` -> `#D9B596` -> `#6E4A3A` (text `#F6F1EB`, cards `#7E5643`) -> `#4A3328` (`.dark` form) | `#3A2A22` |
| Propuesta | `#F6F1EB` -> `#DCE4E3` -> `#2E4A53` (text `#F6F1EB`) | `#22393F` |
| Gracias | `#E7D2C3` (single section) | none |
| Gallery (home) | live: Amanecer `#F6F1EB`/`#2A2829`, Mediodía `#EFE4DA`/`#2A2829`, Atardecer `#E7D2C3`/`#2A2829` (initial), Noche `#3A2F33`/`#F6F1EB` (`index.html:228`) | — |

### 1.4 Fonts (Google Fonts, `<link>` on every page line 14)

| Family | Weights requested | Weights actually used | Role |
|---|---|---|---|
| Jost | 300, 400, 500 | 300 (body `.cb` `:4`, inputs `:43`, stepper `:114`), 400 (`.btn` `:26`, `.lnk` `:30`, header links `:36`, `.tod .t` `:81`); 500 unused | body / UI labels |
| Josefin Sans | 300, 400 | 300 (`.disp` `:9`, `.mnav a` `:155`); 400 unused | display / headings (substitute for brand "Minimal") |
| Courier Prime | 400 | 400 (`.mono` `:13`, `.fld label` `:42`, `.lang button` `:38`, `.spot` `:69`) | labels, captions |
| Mrs Saint Delafield | 400 | 400 (`.script` `:14`) | signature accents only |

Fallback stacks: `'Jost',system-ui,sans-serif` (only `.cb`, `styles.css:4`); all other Jost declarations use `'Jost',sans-serif` without `system-ui` (`.btn` :26, `.lnk` :30, `.hdr .links a` :36, `.fld` inputs :43, `.tod button .t` :81, `.stepper button` :114/:130, `button.lnk` :163); `'Josefin Sans',sans-serif`; `'Courier Prime',ui-monospace,monospace` (`.lang` :38, `.fld label` :42 and `.spot` :69 use `'Courier Prime',monospace`); `'Mrs Saint Delafield',cursive`. `display=swap`. Next.js: `next/font/google` with the same families but NOT all the same weights (R01): `src/styles/fonts.ts:7-8` loads Josefin Sans 300 only and Jost 300 and 400; Josefin Sans 400 and Jost 500 are dropped (see Implementation status).

### 1.5 Type scale (exact)

Container-relative: `1cqw` = 1 % of `.cb` width (= viewport width without scrollbar). Resolved columns assume `.cb` width 1440 / 834 / 390.

| Class | Definition (`styles.css`) | 1440 | 834 | 390 |
|---|---|---|---|---|
| `.disp` (`:9`) | Josefin Sans 300, `letter-spacing:.01em`, margin 0 | — | — | — |
| `.h1` (`:10`) | `font-size:clamp(40px,5.4cqw,80px); line-height:1.06` | 77.76px / 82.43px | 45.04px / 47.74px | 40px / 42.4px |
| `.h2` (`:11`) | `font-size:clamp(32px,3.7cqw,54px); line-height:1.1` | 53.28px / 58.61px | 32px / 35.2px | 32px / 35.2px |
| `.h3` (`:12`) | `font-size:clamp(22px,2cqw,28px); line-height:1.2` | 28px / 33.6px | 22px / 26.4px | 22px / 26.4px |
| `.lead` (`:15`) | `font-size:clamp(17px,1.35cqw,19px); line-height:1.75; max-width:34em` | 19px / 33.25px (max-w 646px) | 17px / 29.75px (578px) | 17px / 29.75px (578px) |
| `.small` (`:16`) | `15px / 1.7` | 15 / 25.5 | same | same |
| `.mono` (`:13`) | Courier Prime 400, `13px; letter-spacing:.05em; line-height:1.5` | same | same | same |
| `.script` (`:14`) | Mrs Saint Delafield 400, `line-height:1` (size always inline) | — | — | — |
| `.btn` / `.lnk` / header links (`:26,30,36`) | Jost 400 `12px/1`, `letter-spacing:.2em`, uppercase | same | same | same |
| `.lang button` (`:38`) | Courier Prime 400 `12px/1`, `letter-spacing:.06em` | same | same | same |
| `.fld label` (`:42`) | Courier Prime `13px; letter-spacing:.05em` | same | same | same |
| `.fld input/textarea/select` (`:43`) | Jost 300 `17px/1.4` | same | same | same |
| `.tod button .t` (`:81`) | Jost 400 12px/1 `.2em` uppercase, opacity .6 (.on 1); <=560 container: 10px, `.06em` (`:83`) | 12px | 12px | 10px |
| `.spot` (`:69`) | Courier Prime 400 `13px/1` | same | same | same |

Body text base: Jost 300 (no explicit size => 16px browser default; line-height normal) with `-webkit-font-smoothing:antialiased`.

Inline typography overrides (all must be carried over):

| Where | Value | 1440 / 834 / 390 |
|---|---|---|
| Exp-page `<h1>` (`experiencias-*.html:41`) | `clamp(72px,10cqw,156px); line-height:.95` (Josefin 300) | 144 / 83.4 / 72 |
| Home hero `<h1 class="disp h2">` (`index.html:42`) | `.h2` + `max-width:15em` | 53.28 / 32 / 32 |
| Reservar `<h1 class="disp h1">` (`reservar.html:50`), propuesta `<h1>` (`:32`, `max-width:12em; margin-top:22px`) | `.h1` | 77.76 / 45.04 / 40 |
| Rating `[ — ]` (`index.html:56`) | `clamp(64px,7cqw,104px); line-height:1` | 100.8 / 64 / 64 |
| Review quote (`index.html:63…`, x10) | `clamp(26px,2.8cqw,40px); line-height:1.32; max-width:22em` | 40 / 26 / 26 |
| Room tab names (`index.html:176`) | `.disp.h3` + `font-size:22px` | 22 |
| Airport names (`index.html:295-297`) | `.disp.h3` + `font-size:21px` | 21 |
| World title (`index.html:260,267`) | `.disp.h2` + `clamp(30px,2.8cqw,42px)` | 40.3 / 30 / 30 |
| `desde La Paz` (`index.html:342`) | `.script` `54px`, `#5D4A50` | 54 |
| Gracias heading (`gracias.html:43`) | `.script` `clamp(54px,5cqw,72px)`, `#5D4A50` | 72 / 54 / 54 |
| Gracias name (`:44`) | `.disp.h3` `clamp(26px,2.4cqw,34px)` | 34 / 26 / 26 |
| Gracias signature (`:49`) | `.script` `40px` | 40 |
| Postmark texts (`gracias.html:55`) | `.mono` `11px` | 11 |
| Postcard links (`index.html:348…`) | `.lnk` `font-size:11px` | 11 |
| Plan/map captions (`index.html:126,310`) | `.mono` `12px` | 12 |
| `.mono` two-line blocks in #casa (`index.html:109`, "alberca · jacuzzi · fosa de buceo") and #mesa (`index.html:282`, "menú y horario del desayuno · pendiente") | inline `color:#5D4A50; line-height:2` — overrides the `.mono` line-height of 1.5 (`styles.css:13`); changes the rendered height of both two-line blocks | line-height 2 at all viewports |
| Steppers `<output>` | `.disp` `34px` (exp, `experiencias-*.html:118`) / `30px` (reservar `:56`), `min-width:2ch`, centred | — |

### 1.6 Spacing

| Token | Definition | 1440 / 834 / 390 |
|---|---|---|
| `.pad` (`:17`) | `padding-left/right: clamp(20px,6cqw,96px)` | 86.4 / 50.04 / 23.4 px |
| `.wrap` (`:18`) | `max-width:1320px; margin:0 auto` | 1320 border-box (incl. padding, `.cb *{box-sizing:border-box}` `:5`) / n/a / n/a; content at 1440 = 1320-2*86.4 = 1147.2 px (1267.2 applies only to a `.pad` without `.wrap`) |
| `.sec` vertical (`:20`) | `padding-top/bottom: clamp(80px,9cqw,148px)` | 129.6 / 80 / 80 |
| Footer padding (inline) | `padding-top:clamp(80px,8cqw,120px); padding-bottom:48px` | 115.2 / 80 / 80 top; 48 bottom |
| First-section top (exp/gracias/propuesta/reservar) | `padding-top:0` + header | 0 |
| `.hdr` (`:34`) | `padding-top:26px; padding-bottom:26px; gap:24px; display:flex; justify-content:space-between; align-items:center; position:relative; z-index:5` | measured height 96-97 (109 on propuesta 390 where chip wraps) |
| `.hdr .links` gap (`:35`) | `clamp(18px,2.4cqw,38px)` | 34.56 / hidden / hidden |
| `.tab` (`:21`) | `height:36px; padding:0 26px; gap:14px; left:clamp(20px,6cqw,96px)`; <=760: `height:32px; padding:0 20px` | — |
| `.fgrid` (`:46`) | `gap:30px 36px`; <=760 single column | — |
| `.fld` (`:41`) | `gap:8px`; input `padding:10px 0 12px`; textarea `min-height:96px`; date `min-height:47px` | — |

Grid gaps (fluid) and column ratios:

| Block | Columns (>980) | Gap | 1440 / 834 / 390 gap |
|---|---|---|---|
| `.rev` (`:59`) | 4fr / 8fr (align start) | `clamp(40px,6cqw,110px)` | 86.4 / 50.04 / 40 |
| `.casa` (`:65`) | 5fr / 7fr (align end) | `clamp(40px,6cqw,110px)` | same |
| `.plan` (`:66`) | 8fr / 4fr (stretch), `margin-top:clamp(72px,8cqw,120px)` | `clamp(28px,4cqw,64px)` | 57.6 / 33.36 / 28 |
| `.rooms` (`:71`) | 4fr / 8fr (align start) | `clamp(40px,6cqw,100px)` | 86.4 / 50.04 / 40 |
| `.gal` (`:84`) | 7fr / 5fr, 2 equal rows, `height:clamp(520px,48cqw,700px)` | `clamp(12px,1.6cqw,24px)` | 23.04 / 13.34 / 12; height 691.2 / 520 / auto |
| `.exp` (`:86`) | 2 equal, `margin-top:clamp(64px,7cqw,104px)` | `clamp(16px,2cqw,28px)` | 28 / 16.68 / 16 |
| `.mesa` (`:91`) | 7fr / 5fr (align center) | `clamp(40px,6cqw,100px)` | 86.4 / 50.04 / 40 |
| `.llegar` (`:92`) | 5fr / 7fr (align start) | `clamp(40px,6cqw,100px)` | same |
| `.ig` (`:95`) | 6 equal, `margin-top:clamp(40px,4cqw,56px)` | `clamp(8px,1cqw,14px)` | 14 / 8.34 / 8 |
| `.posts` (`:97`) | 4 equal, `margin-top:clamp(48px,5cqw,72px)` | `clamp(20px,2.6cqw,40px)` | 37.44 / 21.68 / 20 |
| `.book` (`:100`) | 5fr / 7fr (align start) | `clamp(40px,6cqw,110px)` | 86.4 / 50.04 / 40 |
| `.intro` (`:105`) | 7fr / 5fr (align end) | `clamp(40px,6cqw,100px)` | 86.4 / 50.04 / 40 |
| `.band` (`:106`) | 5fr / 7fr (align center) | `clamp(40px,6cqw,100px)` | same |
| `.pts` (`:107`) | 3 equal, `margin-top:clamp(48px,5cqw,72px)` | `clamp(24px,3cqw,48px)` | 43.2 / 25.02 / 24 |
| `.pk` (`:109`) | 3 equal, `margin-top:clamp(48px,5cqw,72px)` | `clamp(16px,2cqw,28px)` | 28 / 16.68 / 16 |
| `.res` (`:124`) | 5fr / 7fr, `min-height:1400px` | 0 | — |
| `.meta` (`:143`) | 4 equal, `margin-top:clamp(40px,4cqw,56px)` | 24px | — |
| `.day` (`:145`) | 2fr / 3fr / 7fr (align baseline), `padding:30px 0` | `clamp(20px,3cqw,48px)` | 43.2 / 25.02 / 20 (<=760: single column, gap 8) |
| `.two` (`:147`) | 7fr / 5fr (align start) | `clamp(40px,6cqw,100px)` | same |
| `.stage .back` (`:135`) | `1fr 1px .8fr`; padding `clamp(24px,3.4cqw,48px)` | `clamp(20px,3cqw,40px)` | — |

### 1.7 Radii

| Value | Where |
|---|---|
| `999px` | `.btn` (`:26`), `.lang button` (`:38`), `.chip` (`:50`), `.strip` (`:119`) |
| `50%` | `.tab .dot` (`:25`), `.arrows button` (`:61`), `.dots button` (`:63`), `.spot` (`:69`), `.tod .m` (`:79`), `.stepper button` (`:114,130`), `.pm` (`:138`) |
| `20px 20px 0 0` | `.tab` (`:21`) (inverse corner pseudo-elements 20x20 radial gradients `transparent 19.5px, var(--c) 20px`, `:23-24`) |
| `4px` | `.world` (`:87`), `.card` (`:110`), reservar contact cards (`reservar.html:63-64`) |
| `3px` | `.photo` (`:31`), `.ph` (`:32`), `.planbox` (`:67`), `.map` (`:94`) |
| `0` | `.front .photo` (inline `border-radius:0`, `gracias.html:40`), inputs (`:43`) |

### 1.8 Shadows and outlines

| Where | Value |
|---|---|
| `.post` (`:98`) | `0 1px 2px rgba(42,40,41,.08), 0 12px 28px -18px rgba(42,40,41,.35)` |
| `.front` (`:134`) | `0 18px 40px -24px rgba(42,40,41,.45)` |
| `.back` (`:135`) | `0 1px 2px rgba(42,40,41,.08), 0 30px 60px -30px rgba(42,40,41,.5)` |
| `.card.on` (`:112`) | `outline:1px solid currentColor; outline-offset:6px` |
| `:focus-visible` (`:164`) | `outline:1px solid currentColor; outline-offset:4px`; does NOT apply to `.fld` inputs/textarea/select (`outline:none` at `:43`, specificity 0,1,1 > 0,1,0); see section 2 `.fld` row |
| Text shadow / glass / gradients | none (only the tab-corner radial gradients and the stamp mask) |

### 1.9 Transitions and animations

| Where | Value |
|---|---|
| `.sec` (`:20`) | `background-color 1.4s ease, color 1.4s ease` |
| `.tab` (`:21`) | `background-color 1.4s ease` |
| `.btn` (`:26`) | `background-color .5s, color .5s, border-color .5s` (ease) |
| `.spot` (`:69`) | `background-color .6s, color .6s` |
| `.rlist button` (`:73`) | `opacity .5s` |
| `.tod button .m` (`:79`) | `background-color 1s` |
| `.card` (`:110`) | `transform .8s ease` (overridden by `.reveal`, see CODEBASE_MAP gotcha 8) |
| `.reveal` (`:161`) | `opacity 1.2s ease, translate 1.2s ease`; hidden state `opacity:0; translate:0 14px` |
| `.fade` (`:48`) | `animation: fadeIn 1.6s ease both`; `@keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}` |
| `html` | `scroll-behavior:smooth` (`:152`) |
| `prefers-reduced-motion: reduce` (`:165`) | `*{animation:none!important;transition:none!important}`, `.reveal{opacity:1;translate:none}` |
| JS | reveal observer `rootMargin:'0px 0px -8% 0px'` (`main.js:106`) |

### 1.10 Layers / z-index / opacity

`.tab` z 3 (`:21`); `.hdr` z 5 (`:34`); `.mnav` z 50 (`:154`). Common opacities: `.lang button` .6 (`.on` 1); `.dots button` .2 (`.on` .8); `.tab .dot` .55; `.rlist button` .55 (`.on` 1); `.tod .t` .6 (`.on` 1); `.ph .iso` .28; `.tod::before` line .3; mono text opacities .7 / .75 / .8 / .85 / .9 inline.

### 1.11 Texture

`assets/img/grano.png` (220x220 RGBA, tiled by default `background-repeat`) layered over every `background-color` of `.sec`, `.tab`, `.ph`, `.planbox`, `.world`, `.map`, `.card`, `.back`, `.mnav` (CSS lines listed in CODEBASE_MAP). Stacking: solid colour (`--c`/`--w`/`--k`) under grain.

## 2. Component specs (exact)

| Component | Spec |
|---|---|
| `.btn` (`:26`) | `display:inline-flex; align-items:center; justify-content:center; gap:12px; min-height:48px; padding:0 30px; border-radius:999px; font:400 12px/1 Jost; letter-spacing:.2em; uppercase; border:1px solid transparent; no underline`. Header CTAs and menu button override: `min-height:44px; padding:0 22px` (CTA) / `0 18px` (Menú). Switch buttons `min-height:44px` |
| `.lang` (`:37-39`) | group `display:flex; gap:4px; align-items:center`; button `padding:8px 6px; min-width:32px; min-height:32px; border-radius:999px; opacity:.6; font:400 12px/1 Courier Prime; letter-spacing:.06em`; `.on` `opacity:1; text-decoration:underline; text-underline-offset:5px` |
| `.pt` (`:108`) | experience point card: `display:flex; flex-direction:column; gap:14px; padding-top:22px; border-top:1px solid currentColor` |
| `.arrows` (`:60`) | `display:flex; gap:10px` |
| `.btn-ink` | bg `#2A2829`, text `#F6F1EB`; hover bg `#5D4A50` |
| `.btn-sand` | bg `#E7D2C3`, text `#2A2829`; hover bg `#F6F1EB` |
| `.btn-line` | transparent, border `currentColor`, text inherits (explicit `color:#F6F1EB` inline on dark); hover bg `rgba(42,40,41,.06)` |
| `.lnk` (`:30`) | Jost 400 12px `.2em` uppercase, no text-decoration, `border-bottom:1px solid currentColor; padding-bottom:6px; display:inline-block`; `button.lnk` re-asserts font (`:163`) |
| `.tab` | see 1.6/1.7; label `.mono`, dot 7px opacity .55 |
| `.arrows button` (`:61`) | 48x48 circle, `1px solid rgba(42,40,41,.4)`, transparent, icon 18x18 SVG stroke 1.2, round linecap/linejoin; Chevron icon (all 5 carousels): `<svg viewBox="0 0 18 18" width="18" height="18" fill="none">`; prev `<path d="M11 3.5 5.5 9l5.5 5.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`, next `<path d="M7 3.5 12.5 9 7 14.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>` (`index.html:95,183,193,203,213`). |
| `.dots button` (`:63`) | 8x8 circle, `#2A2829` opacity .2 / .8 (`.on`), gap 8 |
| `.spot` (`:69`) | 40x40 (34x34 <=760), border `1px #5D4A50`, bg `#F6F1EB`, text `#5D4A50`; `.on` inverted; `position:absolute; transform:translate(-50%,-50%)` |
| `.rlist button` (`:73`) | flex space-between baseline, gap 16, `padding:20px 0`, bottom border `rgba(42,40,41,.18)`, opacity .55/1 |
| `.rstage` | `aspect-ratio:3/2` |
| `.tod` (`:76-83`) | flex, `margin:clamp(36px,4cqw,56px) 0`, centre line 1px `currentColor` opacity .3 (`::before`), buttons `flex:1; min-height:44px`, marker 13px circle border `currentColor`, bg `var(--c)` (filled `currentColor` when `.on`), label below gap 12 |
| `.gal` | `.a` spans 2 rows; <=760 stacked: `.a{aspect-ratio:4/5}` `.b,.c{aspect-ratio:3/2}` |
| `.world` (`:87-90`) | bg `var(--w)`+grain, radius 4, padding `clamp(24px,3cqw,44px)`, flex column gap 26, `.img` 4/3, list `ul{list-style:none; margin:0; padding:0; display:flex; flex-direction:column}`; rows `li{display:flex; justify-content:space-between; gap:16px; padding:14px 0; border-top:1px solid rgba(246,241,235,.22)}` (name left, number right; `styles.css:89-90`) |
| `.card` (`:110-112`) | bg `var(--k)`+grain, radius 4, flex column gap 20, padding `clamp(16px,1.6cqw,22px) clamp(16px,1.6cqw,22px) 26px`, `.img` 4/3 |
| `.post` (`:98-99`) | bg `#FBF8F4`, padding `12px 12px 16px`, flex column gap 14, `.img` 3/2, inline rotations -1.2 / 0.8 / -0.5 / 1.1 deg |
| `.air` (`:93`) | flex space-between baseline gap 20, `padding:22px 0`, top border `rgba(42,40,41,.18)` |
| `.map` (`:94`) | `aspect-ratio:5/4`, bg `#E7D2C3`+grain, radius 3, overflow hidden |
| `.planbox` (`:67`) | `aspect-ratio:16/10`, bg `#F6F1EB`+grain, radius 3 |
| `.ph` (`:32-33`) | bg `#DCC6B5`+grain, radius 3, flex column justify end, padding 18, colour `#5D4A50`, `.iso` 46px abs top-right 18/18 opacity .28 |
| `.ig` (`:95-96`) | 6 cols (<=1100: 3, <=760: 2), `figure{aspect-ratio:4/5}` |
| `.fld` inputs (`:41-45`) | transparent, no border except bottom `1px rgba(42,40,41,.35)` (focus `#2A2829` via `:45`, light sections only), `outline:none` (`:43`, beats global `:focus-visible`); in `.dark` the focus underline does NOT change (`:115` `rgba(246,241,235,.4)` has equal specificity 0,2,1 and is later than `:45`, so it wins); `select` has no focus rule; net: agua/tierra `#solicitar` fields have no visible focus indicator (a11y/R01 risk, replicate or deliberately fix); `.dark` underline `rgba(246,241,235,.4)`, placeholder `rgba(246,241,235,.55)`; `select option{color:#2A2829}`; `.dark` date `color-scheme:dark` |
| `.stepper` (`:113-114`) | flex, gap 18, buttons 44x44 circle, `1px solid currentColor`, Jost 300 20px, transparent |
| `.chip` (`:50`) | inline-flex, gap 10, `padding:8px 16px`, `border:1px solid currentColor`, pill |
| `.strip` (`:119-120`) | flex, `height:10px; border-radius:999px; overflow:hidden; max-width:420px`, 5 equal spans |
| `.switch` (`:117-118`) | flex gap 8 |
| `.res .side` (`:125-128`) | photo cover + `.veil rgba(42,30,28,.28)` + text block at `left/right:clamp(24px,4cqw,64px); bottom:clamp(32px,4cqw,64px)`, gap 18 |
| `.stage` (`:133-141`) | `max-width:980px; padding:40px 0 20px`; `.front` abs `left:4%; top:0; width:72%; aspect-ratio:3/2; padding:12px; rotate(-4deg)`; `.back` `width:min(100%,820px); margin-left:auto; margin-top:120px; aspect-ratio:3/2; rotate(1.2deg)` (MOTION-DEPENDENT: `<article class="back fade">`, `.fade` ends at `transform:none` with fill `both` (`styles.css:48-49`), so rotate(1.2deg) shows only under `prefers-reduced-motion: reduce`; in normal motion the back ends un-rotated; see Drift 6, Gap 12); `.stamp` 96x118 with 10px perforated mask; `.pm` 132x132 circle `1.5px solid rgba(93,74,80,.55)` rotate(-14deg), internal layout `display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px` (sets the line spacing of the three text lines; `styles.css:138`), abs `right:64px; top:64px`; `.addr` gap 18 `margin-top:auto`, `p` bottom border `rgba(42,40,41,.3)`, `padding-bottom:8px`. <=760: `.back{grid 1 col; aspect-ratio:auto}`, `.rule` hidden, `.front{width:86%}` |
| `.meta` / `.day` / `.price` (`:143-146`) | see 1.6; `.meta div{padding-top:18px; border-top:1px solid rgba(42,40,41,.25); gap:10px}`, `.price{padding:22px 0; border-top:1px solid rgba(246,241,235,.22); gap:24px; display:flex; justify-content:space-between; align-items:baseline}` |
| `.mnav` (`:154-156`) | see ROUTE_MAP 2.1 |
| `.hero` (`:54-58`) | `min-height:clamp(640px,62cqw,900px)` (893 / 640 / 640 — the <=760 `780px` rule is dead), flex column, colour `#F6F1EB`, bg `#3A2F33`; `.bg` absolute cover; `.veil` rgba(42,30,28,.26); `.mid` flex:1 centred column gap 26 `padding-bottom:40px`; `.bot` flex end `gap:16px; padding-bottom:30px` |

## 3. Responsive behaviour (container = `.cb` width)

| Container width | Rules active (file:line) |
|---|---|
| > 1100 (1440 ref) | Everything in default form: 6-col `.ig`, 4-col `.posts`, 2-col grids, nav links visible |
| <= 1100 (`:101`) | `.ig` 3 cols; `.posts` 2 cols |
| <= 980 (`:51,102,121,131,148`) | `.hdr .links` hidden, `.only-m` (Menú button) shown, `.hide-t`; `.casa .mesa .llegar .book .rev .plan .rooms .intro .band .pk .two` become 1 column; `.meta` 2 col; `.res` 1 col with `.side` `aspect-ratio:4/5; order:-1`, `min-height:0` |
| <= 760 (`:52,103,122,141,149`) | `.hero{min-height:780px}` (dead), `.fgrid` 1 col, `.hide-m` hidden (header lang), `.tab` 32px high/20px padding, `.exp` 1 col, `.gal` stacked, `.ig` 2 cols, `.posts` 1 col, `.hero .bot .hide-m{display:none}` (DEAD: matches no element, `styles.css:103`), `.spot` 34px, `.pts` 1 col, `.day` 1 col gap 8, `.back` stacked |
| <= 560 (`:83`) | `.tod button .t` 10px, `.06em` |

Reference viewport mapping: **1440** -> all default. **834** -> <=1100 and <=980 active, <=760 NOT. **390** -> all four active.

Print (`:166`): hides `.hdr`, `.cb > footer`, `.btn`; `.sec` background none.

## 4. Per-screen layout notes

Common: page = `.cb` (ivory, overflow hidden). Sections stack with `.tab` hanging above each `.sec` (36px tall, `left` = `.pad`). Content wrapper `.pad.wrap`.

### 4.1 index (hero + 10 sections + footer)
- **Hero** (1440: 893px; 834/390: 640px): video/poster cover + veil; header over image (white isotipo 44px centred between nav and right cluster; header is shrink-to-fit: 1035 / 551 / 339 px wide); centred `.mid` (logo-vertical-blanco 230/170/170px wide, h1 `.h2` max 15em, mono tagline, sand CTA); `desliza` bottom-right.
- **#huespedes**: 4fr/8fr; left rating block, right quote + controls; <=980 stacked.
- **#casa**: 5fr/7fr text + 4/3 photo; below: plan 8fr/4fr (box 16/10 with 6 spots; panel with 4/3 image + `NN / 06` + h3 + text).
- **#habitaciones**: 4fr/8fr; list left, panel right (3/2 stage, controls, info grid).
- **#galeria**: heading, 4-marker timeline, caption, 3-photo mosaic (a = 7fr full height, b/c = 5fr stacked), closing text. Initial state Atardecer (`#E7D2C3`).
- **#experiencias**: heading + lead row, two world cards 50/50 (stack <=760).
- **#mesa**: 7fr photo 3/2 + 5fr text with extra small photo (max 360px, 16/10).
- **#llegar**: 5fr list of airports + 7fr map placeholder (5/4). Change `como-llegar` (approved by the owner (Run 5, D-12)): the placeholder, the isotipo pin and the "[tiempo de traslado]" text are gone. Each `.air` row shows the airport and its code, and the time (`.mono`, `[data-traslado]`) only when captured. The `.map` sand box (5/4, grain) holds an inline SVG drawn from OpenStreetMap data (`MapaLlegar`, `src/styles/llegar.css`): coastline `#5D4A50`, Carretera a Pichilingue `#2A2829`, MEX 1 `#5D4A50` dashed 3/4, the LAP runway, a 2.2-unit city dot, the Pedregal ZONE as an ellipse dashed 2/3 with 45° hatching (`#2A2829` at .55), a 5 km scale bar; every stroke 1 px (`non-scaling-stroke`); Courier Prime labels 9.5 drawing units (13.5 under a 640 px container). Under the map, a row: `.btn.btn-line` "Abrir en Google Maps" left and the Courier 12 px link "© OpenStreetMap contributors" (1 px underline) right; wraps on a phone.
- **#bitacora**: heading + link row, 6-up photo strip (4/5 each), caption.
- **#postales**: heading + script line, 4 rotated polaroid cards.
- **#reservar**: 5fr copy + buttons / 7fr 2-col form.
- **Footer** `#3A2F33`: 4 auto-fit columns (min 220), divider, copyright + privacy link.

### 4.2 experiencias-agua / tierra
Intro (header + h1 + lead + switch + palette strip + 21/9 hero photo), band (5/7 text+photo), points (3-up), packages (3 cards), solicitar (7/5 text + form on `.dark`), footer. Palette per section as in 1.3.

### 4.3 reservar
Left photo column 5fr (`silla-tejida.jpg`, veil, bottom text) full height 1400 (>980); right `main` 7fr with header, 820px max column: eyebrow, h1, 2-col form, 2 contact cards; footer below spanning full width. <=980: photo first (4/5), then form column.

### 4.4 gracias
Single sand section min-height 1200: header, eyebrow centred, stage with rotated photo behind a rotated postcard (script "Gracias," + recipient data on the right with stamp and postmark), three action buttons centred. No footer.

### 4.5 propuesta-privada
Minimal header (logo + chip), eyebrow, h1 `max-width:12em`, 4-cell meta row, 21/9 photo; itinerary rows; investment (7/5) with price rows and CTAs; footer `#22393F`.

### 4.6 Screens with no static baseline (Next.js app only)

These have no `6ae98cd` render and no pixel gate; they reuse site tokens through inline styles. Values read from code, none estimated.

**Panel (all screens)**: Spanish only, own document (`src/app/panel/layout.tsx`: `.cb` wrapper, same stylesheet and fonts, `viewport.themeColor #E7D2C3`, noindex).
- Page shell: `<Section c="#F6F1EB" style={{paddingTop: 0, minHeight: "100vh"}}>` (`panel/page.tsx:31`, `propuestas/page.tsx:28`, `solicitudes/[id]/page.tsx:58`, `propuestas/nueva/page.tsx:15`, `propuestas/[id]/editar/page.tsx:30`).
- `PanelHeader` (`src/components/panel/PanelHeader.tsx`): `<header className="hdr pad wrap" style={{color: "#2A2829"}}>`; logo `/assets/img/logo-horizontal.png` width 188 (height auto); `<nav>` flex, gap 28, align center, links `.lnk` with `borderBottomColor: transparent` when inactive and `aria-current="page"` when active; right-hand `.mono` kicker colour `#5D4A50`.
- Content column: `.pad.wrap` flex column, gap 40, paddingTop 24 (list, propuestas); the detail page uses gap 36, paddingTop 24, maxWidth 980; the proposal form pages (`propuestas/nueva/page.tsx:15-17`, `propuestas/[id]/editar/page.tsx:30-32`) use a third variant: gap 36, paddingTop 24, maxWidth 1100, with a `.lnk` Volver link above the title (a new single-form panel section would copy this one). Title `h1.disp.h2`.
- Tables (`SolicitudesTable.tsx:5-6`, `propuestas/page.tsx:16-17`): cell padding `16px 16px 16px 0`, `borderTop: 1px solid rgba(42,40,41,.18)`, left-aligned, top-aligned.
- Forms and filters use the site's `.fld` / `.btn` classes (`Filters`, `EstadoForm`, `PropuestaForm`); list state is in the query string.
- 401 / 403 (`unauthorized.tsx`, `forbidden.tsx`) and `PanelUnavailable`: same `Section c="#F6F1EB"` with `minHeight: 100vh`, `.pad.wrap` flex column gap 18: `.mono` kicker `#5D4A50`, `h1.disp.h2`, `p.lead`. No header, no data.
- Any new panel section (calendario, resenas, airbnb) must reuse this shell, `PanelHeader` and `panel.json` copy (AS BUILT: they do; values in "Panel sections calendario, resenas, airbnb" below). Lint gate: `react/jsx-no-literals` is an error for `src/app/**/*.tsx` and `src/components/**/*.tsx`; JSX text may only be `· — − + / , . :` or a space (props exempt), so badge text ('Airbnb', 'Luxe', 'Superhost') and every label must come from `panel.json` / `src/i18n/*.json` (`eslint.config.mjs:15-29`).

**`/<lang>/aviso-de-privacidad`** (`src/app/[lang]/aviso-de-privacidad/page.tsx`, 81 lines): `<Section c="#F6F1EB" style={{paddingTop: 0}}>`; content `.pad.wrap` with paddingTop `clamp(40px,5cqw,80px)`; header block flex column gap 22 (`.mono` `#5D4A50` kicker, `h1.disp.h1`, `p.lead`, `.mono` date line); the notice body container (`data-privacy`, `page.tsx:51-59`) has `maxWidth: 68ch` (the text measure), `marginTop: clamp(48px,5cqw,72px)`, `display: flex`, `flexDirection: column`, `gap: 40` (spacing between notice sections); each notice section is a flex column gap 14 with `h2.disp.h3` and a gap-12 body. Legal data are `[placeholder]`.

**Public 'proposal unavailable' screen** (`/<lang>/p/[slug]` when `isPropuestaPublic` is false, `src/app/[lang]/p/[slug]/page.tsx:96-127`; no 6ae98cd baseline, no pixel gate): `<Section c="#F6F1EB" style={{paddingTop: 0, minHeight: 900}}>` (:101); `Header variant="minimal"` (:102); content `.pad.wrap` with `data-propuesta-no-disponible`, flex column gap 26, paddingTop `clamp(40px,5cqw,80px)`, maxWidth 900 (:103-107); `.mono` kicker `#5D4A50`, `h1.disp.h1`, `p.lead` (:108-112); contact block flex column gap 10 with a `.mono` label and two `p.small` lines (correo, whatsapp) (:113-119); `a.btn.btn-ink` to `/<lang>/reservar` with `alignSelf: flex-start` (:120-122); `Footer c="#22393F"` (:125). Only the `t.unavailable` strings reach the HTML (no concepto, total or currency).

**Airbnb badges, design B** (`src/components/site/AirbnbSellos.tsx`; R11, design D-12; reference `requirements-admin/sellos.html` "En contexto" block `.ctx .badges .tag`, out of tree; no 6ae98cd baseline, no pixel gate; asserted by `tests/e2e/estado-publico/airbnb-sellos.spec.ts`): row `<div data-sellos>` `display: flex, gap: 14, flexWrap: wrap, marginTop: 6`, rendered only when at least one badge is on. Tag: `border: 1px solid currentColor`, `padding: 10px 14px 8px`, `display: inline-block`, `textAlign: left`, `textDecoration: none`. Kicker "Airbnb": `.mono` (Courier Prime) `display: block`, 10px, `letterSpacing .2em`, uppercase, `opacity .75`, `lineHeight: normal`. Name: `.disp` (Josefin Sans 300) `display: block`, 16px, `letterSpacing .14em`, uppercase, `margin 6px 0 8px`, `lineHeight 1`. Superanfitrión = outline in the text colour; Luxe = filled `background #2A2829`, `color #F6F1EB`, `borderColor #2A2829`. With a listing URL each badge is an `<a target="_blank" rel="noopener">`, otherwise `<span role="img">`; accessible name (`aria-label` from `sellos.superanfitrionLabel` / `sellos.luxeLabel`, `src/i18n/es.json:318-319`) in visible order, kicker then name: "Airbnb Superanfitrión" (en/de "Airbnb Superhost", fr "Airbnb Superhôte") / "Airbnb Luxe". This deliberately departs from R11's literal "Superanfitrión en Airbnb" (`requirements-admin/R11-airbnb-sellos.md:19`, out of tree): the reversed wording fails axe `label-content-name-mismatch` (WCAG 2.5.3 Label in Name) on the linked badge, which would break R11's "axe sin violaciones nuevas"; Lead decision, design D-12 (`openspec/changes/casa-blackaller-admin-panel/design.md:173`). Placement: home, between the rating lines and the Airbnb link; reservar, under the Airbnb card in a `flex column gap 14` wrapper that exists only when a badge is on. No logo, icon or gradient (P-04).

**Panel sections calendario, resenas, airbnb** (R09–R11, design D-13; no baseline, no pixel gate): same page shell as the other panel screens (`Section c="#F6F1EB"` with `paddingTop 0, minHeight 100vh`). `/panel/calendario` uses the list variant (`.pad.wrap` flex column gap 40, paddingTop 24, no max width, `src/app/panel/calendario/page.tsx:52-55`); `/panel/resenas` and `/panel/airbnb` use the form variant (gap 36, paddingTop 24, maxWidth 1100). Calendar (`src/components/panel/CalendarioMeses.tsx`): three months in `display: grid, gridTemplateColumns: repeat(auto-fit, minmax(260px, 1fr)), gap 28` (three per row at 1440, two then one at 834, one per row at 390); each month a 7-column grid `repeat(7, minmax(0, 1fr))`, gap 4, Monday first, weekday initials `.mono` `#5D4A50`; occupied-night cells: manual `#2A2829` on ivory text, Airbnb sand `#E7D2C3` with ink text, confirmed proposal mauve `#5D4A50` with ivory text (several origins: the first in that order plus a `title`); a text legend in `[data-leyenda]`. `CalendarioAirbnb`: import and export blocks in `repeat(auto-fit, minmax(min(100%, 420px), 1fr))`, gap 48; long values (masked URL, export URL, results) `overflowWrap: anywhere`; secondary copy `.mono` `#5D4A50`. Messages use `role="status"` (success) or `role="alert"` (failure, incl. `comun.sesionCaducada` / `comun.errorRed`). `PanelHeader` now holds six links (Ajustes added by Run 4 item 8; `/panel/ajustes` uses the form variant: gap 36, paddingTop 24, maxWidth 1100, two borderless fieldsets with Courier legends) and wraps (`header` `flexWrap: wrap, rowGap 14`; `nav` `flexWrap: wrap, columnGap 28, rowGap 10`): one line at 1440 as before, more lines at 834 and 390; every new panel page has no horizontal overflow at 834×1194 and 390×844 (`tests/e2e/panel-responsive.spec.ts`). No icons, gradients, emoji or UI kit; all copy from `panel.json`.

**'Confirmar reserva' block** (`/panel/propuestas/<id>/editar`; R09-4, design D-1 and D-13; no baseline, no pixel gate): `ConfirmarReserva` (`src/components/panel/PropuestaActions.tsx:110-166`), mounted in the form-page column (`.pad.wrap` flex column gap 36, paddingTop 24, maxWidth 1100) between the `h1.disp.h2` title and `PropuestaForm` (`src/app/panel/propuestas/[id]/editar/page.tsx:46-48`). It uses the panel's existing vocabulary only: `<section data-confirmar-reserva>` flex column gap 12 (:140); `.mono` kicker `#5D4A50` with `propuestas.confirmar.titulo` (:141-143); a `p.small` state line (`confirmada` / `sinConfirmar`, :144-146); a button row `display: flex, flexWrap: wrap, alignItems: center, gap 20` (:147) holding one site button, `.btn.btn-ink` "Confirmar reserva" when unconfirmed and `.btn.btn-line` "Quitar confirmación" when confirmed, label `comun.guardando` while the request runs (:148-156); without dates the button is disabled and `aria-describedby` points at `p#confirmar-sin-fechas.mono` `#5D4A50` with `sinFechas` (:151, :158-162); a failure shows the shared warning `<AvisoFormulario>` (:163), i.e. the one `div[role="alert"][data-form-errors] > p[data-form-error]` rendered by `src/components/forms/ErroresFormulario.tsx:109-112` (change `ajustes-formularios-fechas`, design D-7). The state shown is the server's and changes only after a 2xx (`router.refresh()`). No icons or new colours; all copy from `panel.json` `propuestas.confirmar`.

**Form states** (sending, error, `<noscript>`; R05, RD-50): rendered by `InquiryForm` through the shared error module `src/components/forms/ErroresFormulario.tsx` (change `ajustes-formularios-fechas`, design D-7), the only error renderer in `src`. Each field message is `MensajeCampo` (`ErroresFormulario.tsx:33`) under its control, wired with `aria-invalid` / `aria-describedby` by `propsCampo` (:27) and carrying no role (`InquiryForm.tsx:32-38`). Each form has exactly one `div[role="alert"][data-form-errors]` summary above its submit row: `ResumenErrores` (:79, alert at :83) for field errors plus an optional warning, or `AvisoFormulario` (:109, alert at :112) for a non-field warning such as `form.errors.generic` (`InquiryForm.tsx:360`); `useEnfocarPrimerError` (:123) moves focus to the first invalid field. These appear only in their own state and are hidden or absent from the parity capture.

### 4.7 Owner media and `/la-casa` (change `medios-la-casa`, run cb8llegar part B; pending owner approval of the captures)

- Photos keep the existing slot geometry (`.photo` cover, the slot's aspect ratio); `<picture class="foto">` is `display: contents`, so the `<img>` sits where the plain `<img>` did. Home R2 photos: hero DSC08996, Sala DSC07905, Comedor DSC08697, Recámaras Airbnb 42, Gimnasio DSC08385, Fosa Airbnb 05, Mañana DSC08430/07929/08364, Mediodía DSC08454/08424/08029, Noche b DSC09066, La mesa DSC08706, bitácora rupestres 272/040/167; every other slot keeps its `public/assets/img` file.
- Rooms tab: name (Josefin `disp h3` 22 px) with the bed line below (`.mono`, `#5D4A50`, 8 px gap).
- `/la-casa`: ivory `#F6F1EB` section with its tab "la casa · recorrido"; `h1` `clamp(64px,9cqw,140px)`; index 2fr | sections 9fr (gap `clamp(32px,4cqw,72px)`), index rows 1 px `rgba(42,40,41,.18)`, sticky at `--hdr-h + 28px`; ≤ 980 px one column, index a scrollable row. Section header: 1 px top rule, mono counter, `disp h2`, mono amenity line. Mosaic rows gap `clamp(8px,1cqw,14px)`, every photo whole (aspect-ratio of the photo), radius 3 px from `.photo`; ≤ 699 px a row of three is one full-width + two.
- Lightbox: full viewport `#2A2829` (no blur, no shadow), ivory text; mono counter; `btn btn-line` "Cerrar"; photo `object-fit: contain`; caption `.small` at .85; round 44 px 1 px arrow buttons.
- Tierra strip: one row, height `clamp(200px,26cqw,360px)`, scroll-snap, 14 px bottom padding.
- Agua band: the poster photo, then the muted video in the same 16:10 box.

## 5. Inline override catalogue (values to replicate verbatim)

Frequent inline patterns (the stylesheet does not provide them):

- Flex column stacks: `display:flex; flex-direction:column; gap:{8,10,12,18,20,22,26,28,36}px` (plus `clamp(40px,4cqw,56px)` at `reservar.html:47`; 14px is never a column gap, only row/wrap gaps: `index.html:372`, `reservar.html:60`, `gracias.html:47,65`, `propuesta-privada.html:61`, agua/tierra `:124`). Per location: #habitaciones left column 28px (`index.html:173`); palette-strip wrapper 10px (agua/tierra `:46`); band left column 26px (agua/tierra `:56`); #solicitar left column 26px (agua/tierra `:111`).
- Figure wrappers: `margin:0; aspect-ratio:{4/3, 3/2, 16/10, 21/9, 4/5(css)}` with `.photo` inside (`width:100%; height:100%; object-fit:cover`).
- Section heads: `display:flex; flex-wrap:wrap; justify-content:space-between; align-items:end; gap:{24,28}px` (index.html:252,318,337; exp pages:77).
- Mono sub-labels: `color:#5D4A50` (26 on `.mono` elements of index; 28 inline declarations in total including `p.small` `:57` and `p.script` `:342`) and `opacity:{.7,.75,.8,.85,.9}` on dark/hero.
- Footer: see ROUTE_MAP 2.3 (auto-fit grid minmax 220, gap 48; divider margin-top 72, padding-top 24; column wrappers flex column gap 20 (logo col) / 10 (text cols)).
- Review slide figures (`index.html:62,65,…,89`): `margin:0; display:flex; flex-direction:column; gap:36px`.
- Form X actions row (`experiencias-agua.html:124`, `experiencias-tierra.html:124`): `display:flex; flex-wrap:wrap; gap:14px`, no `align-items`.
- Form R submit row (`reservar.html:60`): flex wrap, align center, `gap:14px` (Form H: 20px).
- propuesta-privada (`:30,39,55,59-61`): "Total del grupo" `.price` row (`:55`) carries inline `border-bottom: 1px solid rgba(246,241,235,.22)` (the CSS rule defines only border-top); replicate verbatim; first content wrapper `padding-top:clamp(40px,5cqw,80px)`; hero figure `margin:clamp(56px,6cqw,88px) 0 0; aspect-ratio:21/9`; incluye/no incluye blocks flex column gap 12; button row flex wrap gap 14 margin-top 8.
- Hero header colour `color:#F6F1EB`; light header `color:#2A2829`; menu button inline `color` matches.
- Gallery section: `style="--c:#E7D2C3; color:#2A2829"` (mutable by JS), world cards `--w` + `color:#F6F1EB`, package cards `--k`.
- Postcard rotations: `rotate(-1.2deg|0.8deg|-0.5deg|1.1deg)` on `.post` (uses `transform`; reveal uses `translate`).
- Map overlay positions: isotipo `left:60%; top:47.5%; width:44px; translate(-50%,-50%)`; label `left:calc(60% + 34px); top:45%`.
- Plan spot positions: see ROUTE_MAP 3.2.
- Wrapped/measured: `.mid` logo `width:clamp(170px,16cqw,240px)`; header logos 44px (isotipo blanco) and 188px (logo horizontal); footer logo 190px; postcard isotipos 26px, stamp isotipo 100% of 96x118 stamp (padding 12), signature isotipo 34px.

## 6. Reference viewports

| Name | Size | Container (`.cb`) | Active query set | Notes |
|---|---|---|---|---|
| Desktop | 1440x900 | 1440 | none of the `max-width` queries | `.wrap` max 1320 centres content; `.pad` 86.4 |
| iPad | 834x1194 | 834 | <=1100, <=980 | nav collapses to Menú; most grids 1 col; gallery/exp stay 2 col; `.ig` 3, `.posts` 2 |
| Mobile | 390x844 | 390 | <=1100, <=980, <=760, <=560 | hero 640; `.tab` 32px; tod labels 10px; header lang hidden |

### 6.1 Measured reference geometry

Method: Chromium (playwright-core from the local `tribumarina` install), `reducedMotion: 'reduce'` (so reveal/fade do not alter layout; EXCEPTION: on `gracias` reduced motion shows `.back` rotated 1.2deg while default motion ends un-rotated, and the 390 gracias height of 1289 was measured in the rotated state), Google Fonts loaded and `document.fonts.ready` awaited, scrollbars overlaid (headless), `.mnav` hidden, `gracias.html?nombre=Ana` (the 834/390 gracias heights depend on the fill text), viewport as listed, `top`/`h` in CSS px relative to the document, rounded. Treat as +/- a few px of text-wrap jitter across font rendering/OS; they establish the expected scale of each block, not pixel-locked boxes. Re-measure in the real harness before using as a hard assertion.

#### `index`

| Block | 1440x900 top / h | 834x1194 top / h | 390x844 top / h |
|---|---|---|---|
| inicio | 0 / 893 | 0 / 640 | 0 / 640 |
| huespedes | 893 / 582 | 640 / 695 | 640 / 773 |
| casa | 1475 / 1292 | 1335 / 2211 | 1413 / 1482 |
| habitaciones | 2767 / 886 | 3546 / 1187 | 2895 / 1023 |
| galeria | 3653 / 1262 | 4733 / 928 | 3918 / 1380 |
| experiencias | 4915 / 1388 | 5661 / 1006 | 5297 / 1612 |
| mesa | 6303 / 908 | 6668 / 1167 | 6910 / 961 |
| llegar | 7211 / 853 | 7835 / 1218 | 7871 / 1086 |
| bitacora | 8063 / 638 | 9053 / 881 | 8957 / 982 |
| postales | 8701 / 782 | 9933 / 1135 | 9939 / 1809 |
| reservar | 9483 / 754 | 11068 / 959 | 11748 / 1336 |
| footer.sec | 10237 / 429 | 12027 / 568 | 13084 / 841 |
| **document height** | **10665** | **12594** | **13925** |

#### `experiencias-agua`

| Block | 1440x900 top / h | 834x1194 top / h | 390x844 top / h |
|---|---|---|---|
| section.sec#0 | 0 / 1111 | 0 / 985 | 0 / 824 |
| section.sec#1 | 1111 / 646 | 985 / 789 | 824 / 565 |
| section.sec#2 | 1757 / 497 | 1775 / 351 | 1389 / 563 |
| section.sec#3 | 2254 / 989 | 2125 / 2962 | 1951 / 2074 |
| solicitar | 3243 / 857 | 5087 / 929 | 4026 / 1210 |
| footer.sec | 4101 / 429 | 6016 / 568 | 5236 / 841 |
| **document height** | **4530** | **6584** | **6077** |

#### `experiencias-tierra`

| Block | 1440x900 top / h | 834x1194 top / h | 390x844 top / h |
|---|---|---|---|
| section.sec#0 | 0 / 1111 | 0 / 985 | 0 / 824 |
| section.sec#1 | 1111 / 646 | 985 / 789 | 824 / 535 |
| section.sec#2 | 1757 / 497 | 1775 / 351 | 1359 / 563 |
| section.sec#3 | 2254 / 983 | 2125 / 2699 | 1922 / 1958 |
| solicitar | 3237 / 857 | 4824 / 929 | 3879 / 1210 |
| footer.sec | 4094 / 429 | 5753 / 568 | 5089 / 841 |
| **document height** | **4523** | **6320** | **5930** |

#### `reservar`

| Block | 1440x900 top / h | 834x1194 top / h | 390x844 top / h |
|---|---|---|---|
| div.res | 0 / 1400 | 0 / 2094 | 0 / 2051 |
| aside.side | 0 / 1400 | 0 / 1043 | 0 / 488 |
| main.sec | 0 / 1400 | 1043 / 1051 | 488 / 1563 |
| footer.sec | 1400 / 429 | 2094 / 568 | 2051 / 841 |
| **document height** | **1829** | **2662** | **2892** |

#### `gracias`

| Block | 1440x900 top / h | 834x1194 top / h | 390x844 top / h |
|---|---|---|---|
| section.sec#0 | 0 / 1200 | 0 / 1200 | 0 / 1289 |
| **document height** | **1200** | **1200** | **1289** |

#### `propuesta-privada`

| Block | 1440x900 top / h | 834x1194 top / h | 390x844 top / h |
|---|---|---|---|
| section.sec#0 | 0 / 1139 | 0 / 892 | 0 / 772 |
| section.sec#1 | 1139 / 752 | 892 / 630 | 772 / 932 |
| section.sec#2 | 1891 / 762 | 1523 / 941 | 1705 / 1092 |
| footer.sec | 2653 / 429 | 2463 / 568 | 2797 / 841 |
| **document height** | **3082** | **3031** | **3638** |


Computed type/spacing checks at 1440 / 834 / 390 (all matched the formulas in 1.5/1.6): `.h2` 53.28 / 32 / 32 px; `.h3` 28 / 22 / 22; `.lead` 19 / 17 / 17 (max-width 646 / 578 / 578); `.pad` 86.4 / 50.04 / 23.4; exp-page `<h1>` 144 / 83.4 / 72; `.h1` (reservar, propuesta) 77.76 / 45.04 / 40; header link row visible at 1440, `Menú` shown at 834 and 390; `.mnav` overlay covers exactly the viewport (900 / 1194 / 844 px high).

## 7. Interactive-element link targets (`target_link`)

Every clickable element has an explicit annotation in the source (an `href`, or a JS hook), so no target is inferred (source = `explicit`). Elements whose explicit `href` is a placeholder anchor are flagged `awaiting_confirmation: true`.

| Element (screen) | target_link | source | confidence | awaiting_confirmation |
|---|---|---|---|---|
| Logo (all headers) | `index.html` | explicit | — | false |
| Nav `La casa`/`Habitaciones`/`Cómo llegar` | `index.html#casa` / `#habitaciones` / `#llegar` | explicit | — | false |
| Nav `Experiencias` | `experiencias-agua.html` | explicit | — | false (note: tierra page copies the same target) |
| Header `Reservar`, menu `Reservar`, hero `Reservar` | `reservar.html` | explicit | — | false |
| Menu `Galería`, `Experiencias · Agua/Tierra` | `index.html#galeria`, `experiencias-agua.html`, `experiencias-tierra.html` | explicit | — | false |
| `Explorar el agua` / `Explorar la tierra` | `experiencias-agua.html` / `experiencias-tierra.html` | explicit | — | false |
| Switch `Tierra` / `Agua` | `experiencias-tierra.html` / `experiencias-agua.html` | explicit | — | false |
| `Volver a la casa` (gracias) | `index.html` | explicit | — | false |
| `Confirmar propuesta` (propuesta) | `reservar.html` | explicit | — | false |
| `Descargar` (4 postcards) | the card image file, `download=postal-*.jpg` | explicit | — | false |
| Form submits (H, R, X) | `gracias.html` (GET) | explicit | — | false |
| `WhatsApp` (index, agua, tierra, reservar card, propuesta `Hablar por WhatsApp`) | `#whatsapp` -> real `https://wa.me/52XXXXXXXXXX` later | explicit placeholder | n/a | **true** (number not provided) |
| `Ver anuncio en Airbnb`, `Ver en Airbnb`, reservar Airbnb card | `#airbnb` | explicit placeholder | n/a | **true** (listing URL not provided) |
| `@[cuenta de instagram]` | `#instagram` | explicit placeholder | n/a | **true** |
| `aviso de privacidad` (all footers) | `#privacidad` | explicit placeholder | n/a | **true** (page is R03) |
| Buttons with in-page effect only (menu, lang, dots, prev/next, spots, room tabs, tod tabs, `Solicitar información` pick, steppers, `Compartir`, `Descargar postal`) | none (state change / scroll to `#solicitar` / share / print) | explicit (JS hook) | — | false |

Non-link elements: footer contact lines (`[correo de reservaciones]`, `[WhatsApp +52 —]`, `@[instagram]`) are plain text, not clickable, and must stay so until the client supplies data.

## 8. Detected Drift

No separate design source exists to compare with (no images/Figma/tokens), so implementation-vs-design drift cannot be computed. Recorded deviations of the static site from its own stated system:

| # | Item | Observed | Stated / expected | Citation |
|---|---|---|---|---|
| 1 | Display font | Josefin Sans (substitute) | brand book "Minimal" (and "Beyond Infinity") | `README.md:29` |
| 2 | Hero min-height at <=760 | 640 (780 rule overridden) | `780px` declared | `styles.css:52` vs `:54` |
| 3 | Unused loaded weights | Josefin Sans 400, Jost 500 requested but not used | — | page `<head>` line 14 |
| 4 | Tierra header active link | points to agua page | should point to tierra | `experiencias-tierra.html:28` |
| 5 | Palette doc vs CSS | README palette matches CSS values (`#F6F1EB`, `#EFE4DA`, `#E7D2C3`, `#2A2829`, `#5D4A50/#3A2F33`; agua `#DCE4E3 #B4C8CA #2E4A53 #22393F`; tierra `#E8D3BE #D9B596 #6E4A3A #4A3328`); no drift; extra undocumented colours: `#1B2E33`, `#3A2A22` (footers), `#3D5F6A`, `#7E5643` (cards), `#DCC6B5`, `#FBF8F4`, `#A98C79`, `#7E9AA2` | README palette (arena claro `#EFE4DA` is documented) | `README.md:25-28` |
| 6 | Gracias `.back` rotation vs motion setting | reduced motion: rotated 1.2deg; default motion: un-rotated (`.fade` end keyframe `transform:none`, fill `both`) | single parity baseline assumed | `gracias.html:41`; `styles.css:48-49,135,165` |

## 9. Asset registry (SHA-256 computed with `shasum -a 256`)

**TEST COUPLING (do not reformat rows).** `tests/e2e/shell.spec.ts:73-76` reads this file at run time, extracts every row matching `/^\| `([^`]+)` \| [^|]+ \| `([0-9a-f]{64})` \|/gm` and requires exactly 23 of them (the 22 images + `LEEME.txt` in this section), then fetches each named asset and compares bytes; `tests/unit/icons.test.ts:39` (working-tree line; HEAD :38, the file carries an uncommitted line-1 comment) also cites 'DESIGN_MAP §9'. Adding a plain `| `name` | dims | `sha256` |` row anywhere (for example a new asset for the airbnb/sellos work), or tidying a 9.1 row into that plain form, fails the e2e suite with no code change. The eight 9.1 rows escape the regex only because each carries a parenthetical after the name or after the hash: keep that, and if a registered asset is genuinely added, update the test's count in the same change.

Paths: rows below use bare file names. Shipped location is `public/assets/img/<name>` (images) and `public/assets/video/LEEME.txt`; at `6ae98cd` it was `assets/img/`. The hashes are the `6ae98cd` originals; 20 of 22 images and LEEME.txt verified identical on disk at HEAD. The two re-encoded files have shipped-hash rows in the table in 9.1.

| Asset | Dimensions | SHA-256 | Referenced by |
|---|---|---|---|
| `agave-atardecer.jpg` | 2000x1334 | `f2a9c5daf608759d83e3f92b031db3ee982c09616293e68dc9736afe391ca423` | index (gallery panel 2 b, bitácora 6) |
| `agua-buzo.jpg` | 2000x1750 | `b0267166473e4ed53d3430dd4a8998caf488e1ea89af99ec5f1178c16cc0e873` | agua (pkg 0), index (bitácora 1), propuesta (hero, og:image) |
| `agua-pecio.jpg` | 2000x1750 | `1f181153cb9570fa58d8febad7c4112b1ce4856025241aebca13e157de87714e` | agua (band, pkg 1), index (bitácora 3) |
| `agua-tortuga.jpg` | 2000x1750 | `6dfc02729452614882bf10d87c5854c7ce93386be776017710089eb87c0793e1` | agua (hero, pkg 2, og), index (world agua, bitácora 5, postal 3) |
| `busto-noche.jpg` | 2000x1334 | `04bde3df962d6d3e5e1ae84f2ba7f916a4e308b5d20284e0d8f13cdec1fc7570` | index (gallery panel 3 b) |
| `casa-fachada.jpg` | 2000x1494 | `0c9ce1b11330caef93afa42029ed5fbaa68bfc177ecdcdc30911b260ed7eabe5` | index (#casa figure, gallery panel 1 a) |
| `comedor-amanecer.jpg` | 2000x1334 | `6f25e972ebe00a040c529ba2e0e6b94f10b42456cd0607a688e301160fa98f58` | index (spot panel 2, gallery panel 0 b, #mesa) |
| `comedor-anochecer.jpg` | 2000x1334 | `dfc755bee37c0d28db0d40a27b56356397662fce8fe10782a84e80cf0f8600c4` | index (gallery panel 3 c, #mesa small) |
| `comedor-noche.jpg` | 1334x2000 (portrait) | `d6181638367887b2d937e6429d7304db8312b455ab43557a72a7a107ba15957a` | index (spot panel 1, gallery panel 3 a) |
| `escultura-contraluz.jpg` | 2000x1334 | `cd47c69b0e36578445750d5ff234b58a67c7a680cec0409444f5750e4b79ff26` | index (gallery panel 2 c) |
| `grano.png` | 220x220 RGBA | `747709d3d085e6fd91cdb0179eb95854b0795b42c7441f1f6a03602d28586b3e` | styles.css (10 places; `../img/grano.png`) |
| `isotipo-blanco.png` | 600x581 RGBA | `bed8cb190e57d0e3e38e250e0749b8aa75d44efe3616a79525417ac14d925271` | index hero header; tierra package `.ph` (x2) |
| `isotipo.png` | 600x581 RGBA | `5a32f654b9c634da98db0dcb9a355c2969cf50d05c515beb4c7b92d106937f09` | favicon (all pages), `.ph .iso`, map pin, postcards, gracias stamp + signature |
| `logo-horizontal.png` | 1400x335 RGBA | `fd3d89307870122e0be1be355384e189f8e68bd4389d4ede93a620ee87363008` | light/minimal headers (agua, tierra, reservar, gracias, propuesta) |
| `logo-vertical-blanco.png` | 1400x1099 RGBA | `4c23b6907bab862d098d82592134b7eb119e501a3e3f207af5025efa32e24b4b` | hero `.mid`, every footer |
| `logo-vertical.png` | 1400x1099 RGBA | `2b39e67a62f3d54341a710ae10d578c2ed77483c834d065f0b7c4ee09e2e6750` | UNUSED (no references) — keep, logo is never modified |
| `silla-tejida.jpg` | 2000x1334 | `3c2712abe9ee8296aa5a0aef693ad6a74d23fd0e9d43fdfaee8cf85e25bedcbc` | reservar side (og), index (postal 4) |
| `sillas-amanecer.jpg` | 2000x1334 | `9ff30a21c9bbf2869768e2aeb21cf9af8092cb9452910342a92a31eb14361c1f` | index (gallery panel 0 a) |
| `terraza-atardecer.jpg` | 2000x1334 | `110e4bc197e170e6f4fecab9f52f3e59830ffedba350ea64dea0f9631c57b179` | index (hero poster, og, spot panel 0, gallery panel 2 a, postal 1), gracias (`.front`, og) |
| `tierra-mural-rupestre.jpg` | 2000x934 | `4eb200fcad5d8a4327aa29b2f4fb0930a2f8520b4197d52d60fb28aa7c2c3ffe` | tierra (pkg 1) |
| `tierra-pinturas-rupestres.jpg` | 2000x934 | `a4064cf332b4bcc62e2ec7c62a12910ec611ee5f8930b0be7e7cd1b40a90ec81` | tierra (band), index (bitácora 2) |
| `tierra-sierra-san-francisco.jpg` | 2000x934 | `b6112df4dfd3d9f2d65c8988ad95cf34926875a4a3b871865b0a3778397231ee` | tierra (hero, og), index (world tierra, bitácora 4, postal 2) |
| `assets/video/LEEME.txt` | 175 bytes | `560a57f8f9fe2901c4cbe693034c835db046008f394a01362a973aa66ca92cdf` | instruction only; `hero.mp4` absent (H.264, 1920 px, no audio, < 8 MB) |

Logos are never modified (client rule). Copied to `public/assets/img` with the same names (R01).

### 9.1 Shipped hashes that differ from the rows above, and shipped assets not in the baseline

Row-format constraint: keep a parenthetical after the asset name or after the hash in every row below; a plain `| `name` | dims | `sha256` |` row would be counted by `tests/e2e/shell.spec.ts:75-76` (see the TEST COUPLING note in section 9).

| Asset (path at HEAD) | Dimensions | Shipped SHA-256 | Referenced by |
|---|---|---|---|
| `public/assets/img/grano.png` (re-encoded lossless, RD-52; baseline row `747709d3...`) | 220x220 RGBA | `b30ad078e94a2194fcb8191adeb117a4735be8717546a1ebb5463682026d3e54` | `public/assets/css/styles.css` |
| `public/assets/img/terraza-atardecer.jpg` (lossy re-encode, RD-57; baseline row `110e4bc1...`) | 2000x1334 | `ffdc06a2dfeef41ee31845ca2779a9e3fcbc7712b3deae615f7ca4884eb0d54e` | same pages as the baseline row |
| `public/assets/css/styles.css` | 166 lines | `8cf53aecb6473caeb7e6d0b9d3eb33f149695ffb3ce01bcbc16dade7cf7f6d7a` (identical to baseline) | root layout `<link>` |
| `public/icons/icon-192.png` (R04) | 192x192 RGBA | `9f620cff3b4a25ebafa1dafccf8f430d8dc232df3555667da5367584bd196957` | `src/app/manifest.ts:14` |
| `public/icons/icon-512.png` (R04) | 512x512 RGBA | `736514aa5427bf6531b25ec37fda67276b3056029ae7f6354eae42976ce00816` | `src/app/manifest.ts:15` |
| `src/app/icon.png` (R04) | 512x512 RGBA | `898b722390fd8216fc6290b7c60164ede0dfd975a8c6e66a3fce0e889abd869d` | Next file-convention icon |
| `src/app/apple-icon.png` (R04; ivory `#F6F1EB` ground, RD-45) | 180x180 RGBA | `68e8e8cea6dcf1e0e181ea2df4d1082fb9ce12853efd22b6c9f6b24c5e74467b` | Next file-convention apple icon |
| `src/app/favicon.ico` (R04) | 3 icons: 16x16, 32x32, 48x48 (48 per `scripts/generate-icons.ts:3`; `file` confirms 3 entries and decodes 16 and 32) PNG-in-ICO | `39d031ce347a5e135cec2d506492d00b1fc0446bdc06e0aa95ccf06a1aefd654` | Next file-convention favicon |


## 10. Coverage & Gaps

| # | Gap | escalate |
|---|---|---|
| 1 | (R11 note: an approved HTML badge mockup, `requirements-admin/sellos.html`, DOES exist outside this codebase; see section 0. It is not mapped here.) No design images, Figma or tokens exist for the static-site baseline: visual parity is defined by the static render itself (screenshots of the six pages at 1440x900, 834x1194, 390x844 must be captured from this repo and stored as the baseline before any Next.js work). Full-page captures are not included in this map | false (process note) |
| 2 | `assets/video/hero.mp4` does not exist; parity baseline must be captured without video (poster `terraza-atardecer.jpg`). Real video would change the hero | true (confirm baseline excludes video) |
| 3 | Fonts load from Google at runtime; parity run must wait for `document.fonts.ready` (the R01 criterion already excludes font rendering) | false |
| 4 | Measured geometry (6.1) used real fonts over the network; heights can shift by a few px depending on font load and OS rendering; scrollbar width changes every `cqw` value | false |
| 5 | Initial state for tests: `.reveal`/`.fade` animate on load; use `prefers-reduced-motion: reduce` for deterministic screenshots (R01 #8 behaviour), and capture live states (menu open, Noche gallery, spot 06, etc.) separately if they are part of the baseline | false |
| 6 | `[bracket]` placeholders are part of the approved visual and must render verbatim | false |
| 7 | Placeholder link targets `#whatsapp`, `#airbnb`, `#instagram`, `#privacidad` (see 7) | true (client must supply real targets; do not invent) |
| 8 | Tierra header "Experiencias" link target looks like a copy/paste slip (points to agua) | true (keep-as-is vs fix is a product decision; parity keeps it) |
| 9 | Dead `.hero{min-height:780px}` at <=760 and the duplicated `.stepper` rules: confirm the port reproduces 640 px hero on mobile | true (decide: preserve computed result 640) |
| 10 | `robots.txt` lists `/propuesta-privada.html` while README says it is outside robots; Disallow+noindex conflict (R07/R08) | true |
| 11 | The `desliza` hint in the hero is non-functional text | false |
| 12 | Gracias baseline depends on motion setting: capture `gracias` in BOTH `reducedMotion: 'reduce'` (back rotated 1.2deg; 390 height 1289 measured here) and default motion after the 1.6s fade (back un-rotated; 390 height not yet measured). R01 acceptance #1 must name which state the port is compared against, and the port must not replace `.fade` with an entrance that changes the end transform. (Derived from CSS; no browser run.) | true |
