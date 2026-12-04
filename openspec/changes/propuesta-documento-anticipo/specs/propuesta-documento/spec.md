## ADDED Requirements

### Requirement: The proposal page is a sober document without photo
The active proposal page `/<lang>/p/<slug>` SHALL render the proposal as ONE document `<article data-propuesta-doc>` on the ivory ground `#F6F1EB`, with Josefin Sans and Courier Prime, charcoal text and 1 px rules, and SHALL NOT render the hero photo (`agua-buzo.jpg`) or any image other than the unmodified logo `/assets/img/logo-horizontal.png`, for every proposal. No gradient, shadow, backdrop filter, emoji or icon SHALL appear. `public/assets/css/styles.css` SHALL stay byte-identical to `6ae98cd`. The site minimal header, the footer and the "Confirmar propuesta" link to `/<lang>/reservar?propuesta=<slug>` SHALL remain on screen.

#### Scenario: No hero photo, document look
- **WHEN** `/es/p/<slug>` of a complete proposal is opened at 1440×900
- **THEN** no `img[src*="agua-buzo"]` and no `figure` exist, every `img` inside `[data-propuesta-doc]` has `src` ending `logo-horizontal.png`, the article's section has computed `background-color` `rgb(246, 241, 235)`, every element in the article has computed `box-shadow` `none` and `background-image` `none`, and the "Confirmar propuesta" link has `href` `/es/reservar?propuesta=<slug>`

#### Scenario: Stylesheet untouched
- **WHEN** the unit suite hashes `public/assets/css/styles.css`
- **THEN** its SHA-256 equals the `6ae98cd` hash (`tests/unit/estilos.test.ts`)

### Requirement: Document sections in a fixed order
The document SHALL contain, in this DOM order, `[data-doc-seccion]` blocks: `encabezado` (the text "Casa Blackaller", "propuesta para", the grupo as the only `h1`, the proposal's language name, válida hasta), `datos` (llegada, salida, noches, personas, with `data-meta` keys `llegada`, `salida`, `noches`, `personas`), `itinerario` (only when present), `conceptos` (concept rows and total), `incluye` (only when present), `anticipo` (only when a total exists). Every displayed value SHALL come from the stored proposal or be derived from it; a `NULL` field other than itinerary / incluye / no incluye SHALL show its bracketed dictionary placeholder. The encabezado SHALL NOT be a `<header>` element.

#### Scenario: Order and values
- **WHEN** a proposal is created for grupo "Familia Documento", idioma `es`, 2032-09-04..2032-09-07, 6 personas, válida hasta 2032-08-31, 2 days, conceptos 6000 + 4000 MXN, incluye "Hospedaje", no incluye "Vuelos", anticipo 50 %, and `/es/p/<slug>` is opened
- **THEN** the `data-doc-seccion` values in order are `encabezado, datos, itinerario, conceptos, incluye, anticipo`; `h1` reads "Familia Documento"; the encabezado shows "español"; `[data-meta=llegada]` shows a long date of 4 September 2032; `[data-meta=noches]` "3"; `[data-meta=personas]` "6"; the total reads "$ 10,000 MXN"

#### Scenario: Body in the proposal's language, chrome in the route's
- **WHEN** an `en` proposal is opened at `/es/p/<slug>`
- **THEN** the document labels are the English `propuesta.documento` texts and the footer is Spanish

### Requirement: Reserved payment slot renders nothing
After the `anticipo` section the page SHALL compose `PropuestaFormaPago` with the proposal and its anticipo amount, and that component SHALL render nothing (no element, heading, text, placeholder, bank data or link) until Run 4 provides payment data.

#### Scenario: Empty slot
- **WHEN** the complete proposal page is opened
- **THEN** the last `[data-doc-seccion]` of the article is `anticipo`, no element `[data-forma-pago]` exists, and the article text contains none of "forma de pago", "transferencia", "CLABE", "Stripe"; the unit test renders `PropuestaFormaPago` to an empty string

### Requirement: Descargar PDF link and print layout
The encabezado SHALL show, top right, a Courier text button "Descargar PDF" (`[data-descargar-pdf]`, text from the proposal's dictionary) that calls `window.print()`. Under `@media print` the page SHALL hide the site header, the footer, the `[data-descargar-pdf]` button and the `[data-doc-acciones]` row, SHALL show the logo inside the document, SHALL avoid page breaks inside each `[data-doc-seccion]`, `.day` and `.price`, and SHALL use page margins valid for both A4 and Letter (`@page` margin, no forced size).

#### Scenario: The link prints
- **WHEN** the user clicks "Descargar PDF" on the document
- **THEN** `window.print` was called exactly once

#### Scenario: Print emulation
- **WHEN** the page is emulated with `media: "print"`
- **THEN** `header.hdr`, `footer`, `[data-descargar-pdf]` and `[data-doc-acciones]` have computed `display` `none`, `[data-doc-logo]` is visible, each `[data-doc-seccion]` has computed `break-inside` `avoid`, and `page.pdf({format: "A4"})` and `page.pdf({format: "Letter"})` both produce a PDF whose text contains "Familia Documento" and "$ 10,000 MXN"

### Requirement: Document text in four languages
Every new document label SHALL come from `propuesta.documento` in `src/i18n/{es,en,fr,de}.json` with identical key sets, and dictionary keys the page no longer reads SHALL be removed from all four files.

#### Scenario: Key parity
- **WHEN** `tests/unit/i18n-keys.test.ts` runs
- **THEN** es, en, fr and de have identical key sets including `propuesta.documento.descargarPdf`, and none contains `propuesta.heroAlt`
