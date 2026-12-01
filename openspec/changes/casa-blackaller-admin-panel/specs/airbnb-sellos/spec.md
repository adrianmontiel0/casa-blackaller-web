## ADDED Requirements

### Requirement: Airbnb data form in the panel
The panel SHALL provide `/panel/airbnb` (Access-protected, `noindex`) with one form: rating (a number from 0 to 5 with at most 2 decimals, accepting `4.98` or `4,98`), number of reviews (integer ≥ 0), Airbnb listing URL (`https`, host one of Airbnb's own registrable domains from the same allow-list as the iCal import URL, or a subdomain of one), the Superanfitrión switch and the Airbnb Luxe switch. Empty rating, count or URL SHALL store NULL. An invalid value SHALL be rejected with a field error in the panel and SHALL leave D1 unchanged.

#### Scenario: Save valid data
- **WHEN** the owner saves rating 4.98, 132 reviews, `https://www.airbnb.mx/rooms/123456`, both switches on
- **THEN** `ajustes` holds `airbnb_calificacion = 498` (hundredths), `airbnb_resenas = 132`, that URL, `sello_superanfitrion = 1` and `sello_luxe = 1`, and the form shows the saved values

#### Scenario: Listing URL from another Airbnb country site accepted
- **WHEN** the owner saves the listing URL `https://www.airbnb.com.br/rooms/123456`
- **THEN** `ajustes.airbnb_url` holds that URL and no field error is shown

#### Scenario: Out-of-range rating rejected
- **WHEN** the owner saves rating 5.3
- **THEN** the handler answers 400 `{error:"validation", fields:{calificacion:"out_of_range"}}`, the panel shows the error next to the rating, and D1 is unchanged

#### Scenario: Non-Airbnb URL rejected
- **WHEN** the owner saves the URL `https://example.com/rooms/1` or `https://airbnb.ab.io/rooms/1`
- **THEN** the handler answers 400 `{error:"validation", fields:{url:"invalid"}}` and D1 is unchanged

### Requirement: Rating and review count on the home come from D1, formatted per language
The `#huespedes` block SHALL show the stored rating with two decimals formatted for the page language (`4,98` in es, fr and de; `4.98` in en) and the count as "N reseñas verificadas" in the page language. While a value is not captured, today's `[placeholder]` text for it SHALL stay (`[ — ]`, "Calificación real de Airbnb · pendiente", "[n] reseñas verificadas").

#### Scenario: Spanish and English formatting
- **WHEN** rating 4.98 and 132 reviews are stored
- **THEN** `/es/` shows "4,98" and "132 reseñas verificadas", `/en/` shows "4.98" and the English equivalent of "132 reseñas verificadas"

#### Scenario: Placeholders when empty
- **WHEN** rating and count are NULL
- **THEN** `/es/` shows "[ — ]" and "[n] reseñas verificadas" exactly as today

### Requirement: Airbnb links use the captured listing URL
Every link that points at `#airbnb` today (the home "Ver anuncio en Airbnb" link, the home "Ver en Airbnb" button, the `/reservar` Airbnb card) SHALL point at the stored listing URL with `target="_blank"` and `rel="noopener"` when a URL is stored; without a URL they SHALL stay exactly as today. When a URL is stored, the reservar card's value line SHALL show the existing localized text of `home.reviews.airbnbLink` instead of "[enlace al anuncio]".

#### Scenario: Links with a URL
- **WHEN** the URL `https://www.airbnb.mx/rooms/123456` is stored
- **THEN** on `/es/` and `/es/reservar` every Airbnb link has that `href`, `target="_blank"` and a `rel` containing `noopener`, and no `href="#airbnb"` remains

#### Scenario: Links without a URL
- **WHEN** no URL is stored
- **THEN** the three links keep `href="#airbnb"` and no `target`

### Requirement: Approved badge design (direction B, "Etiqueta editorial")
Each badge SHALL be a rectangle with a 1 px border in the text colour; on top "Airbnb" in small Courier Prime uppercase with wide letter spacing; below it the name in Josefin Sans 300 uppercase with wide letter spacing. Superanfitrión SHALL be outline only; Luxe SHALL be filled charcoal `#2A2829` with ivory `#F6F1EB` text. The sizes, paddings and spacing SHALL follow the "En contexto" block of `requirements-admin/sellos.html` together with the base `.tag` rules it does not override (padding `10px 14px 8px`, left-aligned text, name font size 16px with margin `6px 0 8px`, kicker at the normal line height). A badge that is a link SHALL not be underlined. No Airbnb logo or artwork, no icons and no gradients SHALL be used. All badge text SHALL come from the dictionaries.

#### Scenario: Badge styles
- **WHEN** both badges render on `/es/`
- **THEN** the Superanfitrión badge has a 1px solid border, transparent background and two text lines "Airbnb" / "Superanfitrión"; the Luxe badge has background `rgb(42, 40, 41)` and text colour `rgb(246, 241, 235)`; neither contains an `img` or `svg`; the kicker's computed font family starts with Courier Prime and the name's with Josefin Sans at weight 300, both `text-transform: uppercase`; the name's computed margin is `6px 0px 8px` and the badge's `text-align` is `left`; with a URL stored, the badge link and both its text lines have computed `text-decoration-line: none`; the kicker's computed `line-height` is `normal`

### Requirement: Badge placement, link, accessible text and localized names
Badges SHALL appear in the home reviews block below the rating lines and before the listing link, and on `/reservar` next to the Airbnb card. Each badge SHALL link to the listing URL when one is stored (new tab, `rel="noopener"`) and SHALL have an accessible name that follows its visible text order, kicker then name (WCAG 2.5.3 Label in Name): "Airbnb Superanfitrión" (es), "Airbnb Superhost" (en), "Airbnb Superhôte" (fr), "Airbnb Superhost" (de), and "Airbnb Luxe" in every language, with or without a stored URL (without a URL the badge is not a link and carries a role that permits an accessible name). The Superanfitrión name SHALL be "Superanfitrión" (es), "Superhost" (en), "Superhôte" (fr), "Superhost" (de); "Luxe" is the same in all. A badge that is switched off SHALL not be rendered and SHALL leave no gap.

#### Scenario: Both badges in Spanish and English
- **WHEN** both switches are on and a URL is stored
- **THEN** `/es/` shows the links named "Airbnb Superanfitrión" and "Airbnb Luxe" pointing at the listing, and `/en/` shows "Superhost" in a link named "Airbnb Superhost"

#### Scenario: Superanfitrión switched off
- **WHEN** the owner turns Superanfitrión off and keeps Luxe on
- **THEN** the Superanfitrión badge is absent from `/es/` and `/es/reservar`, Luxe is still shown, and the badge row has no empty slot

### Requirement: Parity with everything empty or off
With no rating, no count, no URL and both switches off, the home and `/reservar` SHALL match the visual baseline within 2 % on the three reference viewports.

#### Scenario: Empty data keeps parity
- **WHEN** `ajustes` has every Airbnb field NULL and both switches off
- **THEN** the `inicio-*` and `reservar-*` parity shots pass at `maxDiffPixelRatio` 0.02

### Requirement: Accessibility with the badges on
With both badges on, with a URL stored and with no URL stored, axe SHALL report no violations on the home and `/reservar` beyond those already accepted for the baseline pages.

#### Scenario: Axe with badges
- **WHEN** axe runs on `/es/` and `/es/reservar` with both badges on and a URL stored
- **THEN** the violation list is empty (or equal to the pre-existing allow-list of `tests/e2e/a11y.spec.ts`)

#### Scenario: Axe with badges and no URL
- **WHEN** axe runs on `/es/` and `/es/reservar` with both badges on and no URL stored
- **THEN** the violation list is empty (no `aria-prohibited-attr`), and each badge exposes the accessible name "Airbnb Superanfitrión" / "Airbnb Luxe"
