## ADDED Requirements

### Requirement: Next.js app on Cloudflare Workers with server components by default
The site SHALL be a Next.js 16 App Router application in TypeScript, built with `@opennextjs/cloudflare` and served by a Cloudflare Worker. Pages and layout components MUST be React Server Components. `"use client"` MUST appear only in interactive components (MobileMenu, LanguageSwitcher, ReviewsCarousel, FloorPlan, RoomsTabs, TimeOfDayGallery, PackageCard pick, Stepper, InquiryForm, PostcardShare, the Turnstile widget, and the `useReveal` hook consumer). The shared components SHALL be Header, MobileMenu, Footer, LanguageSwitcher, Section (with `.tab` and the `--c` custom property), ReviewsCarousel, FloorPlan, RoomsTabs, TimeOfDayGallery, ExperienceWorlds, PackageCard, Stepper, InquiryForm, Postcard and PostcardShare (R01 §Detalle).

#### Scenario: Server components render the static markup without client JavaScript
- **WHEN** `/es/` is requested with JavaScript disabled
- **THEN** the response HTML contains every section of the home page (`#inicio`, `#huespedes`, `#casa`, `#habitaciones`, `#galeria`, `#experiencias`, `#mesa`, `#llegar`, `#bitacora`, `#postales`, `#reservar`) and the footer, and every element that is visible on load in the static page is visible

### Requirement: Global stylesheet, fonts, images and hero video preserved
The app SHALL load `assets/css/styles.css`, unchanged in every value, as the single global stylesheet. It SHALL load, through `next/font/google`, exactly the weights the stylesheet renders: Josefin Sans 300, Jost 300/400, Courier Prime 400 and Mrs Saint Delafield 400 (Josefin 400 and Jost 500 are referenced by no rule, `docs/DESIGN_MAP.md` §8 #3), mapped to the same family names the stylesheet uses. All images MUST be served from `/public/assets/img` with their current file names, through root-absolute URLs (`/assets/img/...`, OQ-5). The hero MUST be a `<video>` with poster `/assets/img/terraza-atardecer.jpg` and source `/assets/video/hero.mp4`. When the video file does not exist, the poster MUST stay visible (R01 §Detalle).

#### Scenario: Hero falls back to the poster
- **WHEN** `/es/` loads and `/assets/video/hero.mp4` responds 404
- **THEN** the hero `<video>` has `poster="/assets/img/terraza-atardecer.jpg"` and the poster frame is what is painted in the hero

#### Scenario: Image names are kept
- **WHEN** any image referenced by the static site under `assets/img/<name>` is requested as `/assets/img/<name>`
- **THEN** the response is 200 with the same bytes (SHA-256 as listed in `docs/DESIGN_MAP.md` §9)

### Requirement: Visual parity with the static site
Every migrated page SHALL render within 2 % of the static site at commit `6ae98cd`. The pages are inicio (`/es/`), agua (`/es/experiencias/agua`), tierra (`/es/experiencias/tierra`), reservar (`/es/reservar`), gracias (`/es/gracias?id=<unknown id>`) and propuesta privada (`/es/p/<parity fixture slug>`). The three reference viewports are 1440×900, 834×1194 and 390×844 (R01 §Escenarios 1). Font rendering MUST be excluded by waiting for `document.fonts.ready`, disabling animations and pinning the clock. The dynamic postmark date MUST be masked in both captures. The root `*.html` files and `assets/js/main.js` MUST be removed only after this suite passes, and the baselines MUST stay in `tests/visual/baseline/`.

#### Scenario: Pixel diff per page and viewport within 2 %
- **WHEN** the parity suite captures full-page screenshots of the 6 pages at 1440×900, 834×1194 and 390×844, with fonts loaded, animations disabled, the clock pinned and `[data-today]` masked
- **THEN** each of the 18 screenshots differs from its baseline in `tests/visual/baseline/<page>-<viewport>.png` by a `maxDiffPixelRatio` of 0.02 or less (2 % of pixels)

#### Scenario: Baselines come from the static site
- **WHEN** the baseline capture script runs
- **THEN** it extracts commit `6ae98cd` with `git archive`, serves it statically, and writes the 18 PNGs that the parity suite compares against

### Requirement: Reviews carousel
The home reviews section SHALL show 10 reviews, one at a time. It SHALL have previous/next buttons that wrap, 10 dots, and a counter in the form "reseña NN de 10". The active dot MUST carry `.on` and `aria-current`. Review texts MUST stay as `[placeholder]` until the client supplies real ones (P-02).

#### Scenario: Next three times then dot 10
- **WHEN** on `/es/` the user clicks "Reseña siguiente" 3 times
- **THEN** the counter shows "reseña 04 de 10" and dot 4 is active
- **WHEN** the user then clicks dot "Reseña 10"
- **THEN** the counter shows "reseña 10 de 10"

### Requirement: Floor plan spots
The home floor plan SHALL have 6 spot buttons. Clicking a spot MUST mark it `aria-pressed="true"` and `.on`, unpress the others, and show that spot's panel (photo or placeholder, number, title, text) beside the plan.

#### Scenario: Spot 06 shows Fosa de buceo
- **WHEN** on `/es/` the user clicks spot "06 · Fosa de buceo"
- **THEN** the panel titled "Fosa de buceo" is visible, the other spot panels are hidden, and spot 06 has `aria-pressed="true"`

### Requirement: Rooms tabs with per-room photo carousels
The home rooms section SHALL have 4 tabs: "Habitación 01 · [nombre]", "Habitación 02 · [nombre]", "Habitación 03 · [nombre]" and "Casa de huéspedes". Each tab selects its panel (`aria-selected`). Each panel has a 3-photo carousel with dots, previous/next buttons that wrap, and its own position.

#### Scenario: Guest house tab and next photo
- **WHEN** on `/es/` the user clicks the tab "Casa de huéspedes"
- **THEN** the Casa de huéspedes panel is visible and the other three are hidden
- **WHEN** the user clicks "Foto siguiente" in that panel
- **THEN** the carousel moves from slide 1 to slide 2 (slide 2 visible, dot 2 active)

### Requirement: Time-of-day gallery recolours the section
The gallery SHALL have 4 tabs (Amanecer, Mediodía, Atardecer, Noche). Selecting a tab MUST show its three photos and caption and set the `#galeria` section's `--c` and text colour from the tab's `data-bg`/`data-fg` values, using the existing colour transition.

#### Scenario: Noche then Amanecer
- **WHEN** on `/es/` the user clicks "Noche"
- **THEN** `#galeria` has `--c: #3A2F33`, its computed text colour is `#F6F1EB` (rgb(246, 241, 235)), and the 3 night photos are visible
- **WHEN** the user clicks "Amanecer"
- **THEN** `#galeria` has `--c: #F6F1EB`

### Requirement: Mobile menu
At narrow widths the header SHALL offer a "Menú" button that opens the full-screen menu and locks page scroll. The "Cerrar" button and every menu link MUST close it and restore scroll. Menu links MUST keep the current language.

#### Scenario: Open and close at 390 px
- **WHEN** at a 390×844 viewport the user clicks "Menú"
- **THEN** the menu is visible
- **WHEN** the user clicks "Cerrar"
- **THEN** the menu is hidden

### Requirement: Guest stepper
The Stepper component SHALL show a counter with "−" and "+" buttons and keep a hidden `huespedes` input in sync. It MUST never go below its minimum (1) or above its maximum. The maximum is 16 on reservar and 24 on the experience pages, kept for parity (OQ-11). It starts at 2.

#### Scenario: Plus twice, minus floors at 1
- **WHEN** on `/es/reservar` the user clicks "Un huésped más" twice starting from 2
- **THEN** the counter shows 4
- **WHEN** the user clicks "Un huésped menos" until it stops changing
- **THEN** the counter shows 1 and never lower

### Requirement: Reveal motion respects reduced motion and never hijacks scroll
Entrance fades SHALL be applied by a `useReveal` client hook after hydration. The `.reveal` class MUST never be in server markup, so content is visible without JavaScript (OQ-26). The four home postcards lose their server-side reveal class. When `prefers-reduced-motion: reduce` matches, the hook MUST add no reveal state and the page MUST run no animations or transitions. No component MAY capture, lock or animate the scroll position, except the mobile menu's documented scroll lock while it is open (P-05).

#### Scenario: Reduced motion has no animations or transitions
- **WHEN** a page is loaded with `prefers-reduced-motion: reduce` emulated and the user clicks a gallery tab and a review dot
- **THEN** `document.getAnimations()` is empty, every element's computed `transition-duration` is `0s`, and no element has the class `reveal` without `in`

### Requirement: Mobile performance budget on the home page
The home page SHALL meet Lighthouse mobile scores of Performance ≥ 85 and Accessibility ≥ 95, with Cumulative Layout Shift < 0.1 (R01 §Escenarios 9).

#### Scenario: Lighthouse mobile on inicio
- **WHEN** Lighthouse 13.6.0 runs with its default mobile form factor and simulated throttling against `/es/` on the local OpenNext preview
- **THEN** the Performance score is ≥ 85, the Accessibility score is ≥ 95, and CLS is < 0.1

### Requirement: Shell navigation, postcards and placeholder links keep their behaviour
Header, menu and footer links SHALL go to the same destinations as in the static site, rewritten to the current language. Examples: `/[lang]#casa`, `/[lang]#habitaciones`, `/[lang]#galeria`, `/[lang]#llegar`, `/[lang]/experiencias/agua`, `/[lang]/experiencias/tierra`, `/[lang]/reservar`, and the logo to `/[lang]`. The Reservar CTA is absent on the private proposal page. Each home postcard "Descargar" MUST download its full-size image under the static file name (for example `postal-terraza.jpg`). "Compartir" MUST open the Web Share sheet with the postcard title and absolute image URL, and copy the URL when sharing is unavailable. The placeholder anchors `#whatsapp`, `#airbnb` and `#instagram` MUST stay inert stubs until the client supplies real data (P-02).

#### Scenario: Language-preserving navigation
- **WHEN** on `/en/experiencias/tierra` the user clicks the header "Reservar" CTA
- **THEN** the URL becomes `/en/reservar`

#### Scenario: Postcard download keeps the file name
- **WHEN** on `/es/` the user clicks "Descargar" on the first postcard
- **THEN** a download starts with suggested file name `postal-terraza.jpg` from `/assets/img/terraza-atardecer.jpg`

#### Scenario: Placeholder anchors stay inert
- **WHEN** the user clicks "WhatsApp" on `/es/reservar`
- **THEN** the URL only gains the hash `#whatsapp` and no navigation or request happens

### Requirement: Visual rules of the brand are preserved
The migrated pages MUST NOT add glassmorphism, flashy gradients, emojis, generic icon sets, or a "Prensa y premios" section. They MUST NOT show public prices, and they MUST NOT modify the logo files or their rendering (P-01, P-03, P-04, P-06).

#### Scenario: No forbidden content on public pages
- **WHEN** the HTML of every public page in the 4 languages is scanned
- **THEN** it contains no currency amount pattern (`$` followed by digits, `MXN`/`USD` amounts), no "Prensa"/"Press"/"Presse" section heading, no emoji code points, and the logo `<img>` elements reference the unchanged files `logo-horizontal.png`, `logo-vertical-blanco.png`, `isotipo.png` and `isotipo-blanco.png`
