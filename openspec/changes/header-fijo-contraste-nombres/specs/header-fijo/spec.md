## ADDED Requirements

### Requirement: The top of every public page renders exactly as before
On every public page (`/<lang>/`, `/<lang>/experiencias/agua`, `/<lang>/experiencias/tierra`, `/<lang>/reservar`, `/<lang>/gracias`, `/<lang>/aviso-de-privacidad`, `/<lang>/p/<slug>`) the header SHALL be wrapped in `.hdr-dock[data-variante][data-estado]` > `.hdr-bar` > `header.hdr`, and while the header's top edge is at or below the viewport top (state `arriba`, the server-rendered state) both wrappers SHALL have computed `display: contents`, so the header's box, position, size, colours and assets are those of the page before this change. `public/assets/css/styles.css` SHALL stay byte-identical to `6ae98cd`.

#### Scenario: Static parity matrix unchanged after the fixed header
- **WHEN** the fixed header is implemented and before items 11 and 12 are applied, `npx playwright test --project=visual --project=visual-propuesta` runs
- **THEN** all 15 static-parity shots and the 4 approved proposal shots (incl. print) pass without any baseline change

#### Scenario: Wrappers have no box at the top
- **WHEN** `/es/` and `/es/reservar` are loaded at 1440×900 and 390×844 without scrolling
- **THEN** `.hdr-dock` has `data-estado="arriba"`, `.hdr-dock` and `.hdr-bar` have computed `display` `contents`, and the `.hdr` bounding box equals (±0.5 px) the box measured with the wrappers removed from the DOM

### Requirement: The header becomes a fixed solid bar once it would leave the viewport
When the header's top edge goes above the viewport top, the dock SHALL switch to `data-estado="solido"`: the dock SHALL become a block whose height equals the header's measured height (so no content moves), and the bar SHALL be `position: fixed`, `top: 0`, `z-index: 40`, spanning the horizontal extent of the dock's parent, with background `#F6F1EB`, text `#2A2829`, a `1px solid` bottom border and no box-shadow, backdrop filter, filter or background image. The header's x position and width SHALL be the same in both states. Scrolling back so the header's top edge is at or below the viewport top SHALL restore `arriba`. Negative overscroll SHALL stay `arriba`.

#### Scenario: Home and a light page after scrolling, desktop and phone
- **WHEN** `/es/` and `/es/experiencias/agua` are scrolled to `y = 600` at 1440×900 and at 390×844
- **THEN** `.hdr-dock` has `data-estado="solido"`, `.hdr-bar` has computed `position` `fixed`, its bounding `top` is 0, `background-color` `rgb(246, 241, 235)`, `border-bottom` `1px solid`, `box-shadow` `none`, `backdrop-filter` `none`, `background-image` `none`, and the header links / Menú button have `color` `rgb(42, 40, 41)`
- **WHEN** the page is scrolled back to `y = 0`
- **THEN** `.hdr-dock` has `data-estado="arriba"` and the wrappers are `display: contents` again

#### Scenario: No jump at the switch
- **WHEN** on `/es/` at 1440×900 the `.hdr` box and the document position of `.hero .mid` are measured at `y = 0` and at `y = 1`
- **THEN** the `.hdr` left and width are equal (±0.5 px), its top differs by at most 1 px, and the document position of `.hero .mid` is unchanged (±0.5 px)

#### Scenario: Reservar keeps its column and its phone order
- **WHEN** `/es/reservar` at 1440×900 is scrolled to `y = 600`
- **THEN** the bar's left edge equals the left edge of the `<main>` column (±0.5 px) and its right edge equals the viewport's
- **WHEN** `/es/reservar` at 390×844 is scrolled to `y = 200` (the header is still below the photo)
- **THEN** `.hdr-dock` is `arriba`
- **WHEN** it is scrolled until the header's slot passes the viewport top
- **THEN** `.hdr-dock` is `solido`, the bar's `top` is 0 and the first form element's document position is unchanged

#### Scenario: Every public page has the fixed bar
- **WHEN** each of `/es/experiencias/tierra`, `/es/gracias?id=unknown-id-for-parity00`, `/es/aviso-de-privacidad` and `/es/p/paritypropuestafixture01` is scrolled to `y = 400` at 1440×900
- **THEN** its `.hdr-bar` is fixed at `top` 0 with the solid ivory background

#### Scenario: Fixed bar in WebKit
- **WHEN** the `webkit` project loads `/es/reservar` and scrolls to `y = 900`
- **THEN** the `.hdr-bar` bounding `top` is 0

### Requirement: The hero header uses its existing dark assets when solid
In `solido` the hero variant SHALL show `/assets/img/isotipo.png` (the existing dark twin of `isotipo-blanco.png`, same 44 px width) and "Reservar" SHALL have background `#2A2829` and text `#F6F1EB`; in `arriba` it SHALL show `isotipo-blanco.png` and the sand button as before. Both isotipo images SHALL be in the DOM, the dark one with `alt=""` and `aria-hidden="true"`; no image file SHALL be modified or added.

#### Scenario: Assets switch with the state
- **WHEN** `/es/` at 1440×900 is at `y = 0`
- **THEN** the visible home-link image is `isotipo-blanco.png` (opacity 1) and "Reservar" has background `rgb(231, 210, 195)`
- **WHEN** it is scrolled to `y = 600` and transitions have finished
- **THEN** `isotipo.png` has opacity 1, `isotipo-blanco.png` opacity 0, "Reservar" has background `rgb(42, 40, 41)` and text `rgb(246, 241, 235)`, and the home link still has one accessible name "Casa Blackaller — inicio"

#### Scenario: Logo files untouched
- **WHEN** `git diff --stat d380a95 -- public/assets/img` runs at the end of the change
- **THEN** it lists no file

### Requirement: The switch is a subtle colour transition that respects reduced motion
The bar's background colour, border colour and text colour, the header text colour and the isotipo opacity SHALL transition over 0.45 s with `ease` (owner amendment, run cb6trans, design D-18); under `prefers-reduced-motion: reduce` their computed `transition-duration` SHALL be `0s`. The controller SHALL use a passive scroll listener and SHALL never call `preventDefault` or scroll the page.

#### Scenario: Transition on and off
- **WHEN** `/es/` is scrolled to `y = 600` with `reducedMotion: "no-preference"`
- **THEN** the `.hdr-bar` computed `transition-duration` is `0.45s` for `background-color`, `border-bottom-color` and `color`, and the `header.hdr` and both isotipo images have `0.45s`, in Chromium and in WebKit
- **WHEN** the same is done with `reducedMotion: "reduce"`
- **THEN** every `transition-duration` of `.hdr-bar`, of `header.hdr` and of the two isotipo images is `0s`

### Requirement: Anchor targets are never hidden under the bar
Every element with an `id` inside `.cb` SHALL have `scroll-margin-top` equal to the header height plus 36 px (fallback 96 px + 36 px before hydration), so a section and its tab land below the bar.

#### Scenario: Nav link to a section on desktop
- **WHEN** at 1440×900 on `/es/` the user clicks the first nav link (`href` ending `#casa`) and scrolling settles
- **THEN** the top of `#casa`'s `.tab` is at or below the bar's bottom edge and `#casa`'s `h2` is fully visible

#### Scenario: Menu link to a section on the phone and arrival from another page
- **WHEN** at 390×844 the user opens the menu on `/es/`, follows the link to `#galeria`, and scrolling settles
- **THEN** the `#galeria` tab top is at or below the bar's bottom edge
- **WHEN** `/es/experiencias/agua` is opened and the "Cómo llegar" link (`/es#llegar`) is followed
- **THEN** on `/es/` the `#llegar` tab top is at or below the bar's bottom edge

### Requirement: The mobile menu stays accessible from the fixed bar
The Menú button SHALL be in the fixed bar at every scroll position. Opening the menu SHALL keep today's behaviour (dialog covers the viewport above the bar, focus on "Cerrar", body scroll locked); "Cerrar", any menu link and the `Escape` key SHALL close it, unlock the scroll and return focus to the Menú button without scrolling.

#### Scenario: Open, Escape, focus return after scrolling
- **WHEN** at 390×844 `/es/` is scrolled to `y = 1500` and the user activates the Menú button with the keyboard
- **THEN** `.mnav` is visible covering the viewport, "Cerrar" is focused, `document.body.style.overflow` is `hidden` and `window.scrollY` is still 1500
- **WHEN** the user presses `Escape`
- **THEN** the menu is hidden, the Menú button is focused, `document.body.style.overflow` is `""` and `window.scrollY` is still 1500

#### Scenario: Close button still works
- **WHEN** the menu is open and the user activates "Cerrar"
- **THEN** the menu is hidden and the Menú button is focused

### Requirement: Print output keeps no header and no reserved space
Under print media the `.hdr-dock` SHALL be `display: none`, whatever the scroll state, so neither the header, the bar nor the reserved height appears; the approved proposal print baseline SHALL stay unchanged.

#### Scenario: Printing a scrolled proposal
- **WHEN** `/es/p/paritypropuestafixture01` at 1440×900 is scrolled to `y = 400`, then print media is emulated
- **THEN** `.hdr-dock` has computed `display` `none`, and the first element of the document body content starts at the same position as when printed from `y = 0`
- **WHEN** `npx playwright test --project=visual-propuesta` runs
- **THEN** `propuesta-documento-print.png` matches without update

### Requirement: The phone menu button is a hamburger icon
Where the nav links collapse, the header's menu button SHALL be a hamburger icon: three horizontal lines 1.5 px thick and 22 px wide, drawn inline (SVG or CSS) in `currentColor`, with no pill, border or background, inside a 44×44 px target; ivory over the hero at the top and charcoal on the solid bar. It SHALL keep `data-menu-open`, the accessible name from `chrome.menuOpen`, Escape and the focus return; "Cerrar" inside the menu SHALL stay a text button. No icon library, emoji or image file SHALL be used.

#### Scenario: Icon look and target
- **WHEN** `/es/` is loaded at 390×844
- **THEN** the button named "Abrir menú" has no text, a 44×44 px box, `border-width` 0, a transparent background, and an `aria-hidden` SVG 22 px wide whose path draws three lines with a 1.5 px stroke in `rgb(246, 241, 235)`
- **WHEN** the page is scrolled to `y = 600`
- **THEN** the button and its stroke are `rgb(42, 40, 41)`

#### Scenario: Opens the menu and gets focus back
- **WHEN** the user taps the icon, then activates "Cerrar"
- **THEN** the menu opens with "Cerrar" as text, closes, and the icon button is focused
