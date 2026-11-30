## ADDED Requirements

### Requirement: Proposal storage in D1
Proposals SHALL be stored in the D1 table `propuestas`, defined in `src/db/schema.ts` with Drizzle and migrated with the same `migrations/` flow as `solicitudes`. Columns:
- `id`: INTEGER PK.
- `slug`: TEXT UNIQUE, nanoid of 24 characters, at least 20.
- `idioma`: es, en, fr or de.
- `grupo`: TEXT.
- `fechas`: JSON `{llegada, salida}` ISO dates.
- `personas`: INTEGER.
- `noches`: INTEGER, derived from fechas.
- `itinerario`: JSON array of `{titulo, texto}`.
- `conceptos`: JSON array of `{concepto, monto, moneda}`, with `monto` an integer in centavos and `moneda` MXN or USD.
- `total`: JSON `{monto, moneda}`.
- `incluye`, `no_incluye`: TEXT.
- `vigente_hasta`: TEXT ISO date.
- `creado_en`, `actualizado_en`: TEXT ISO-8601.
- `activa`: INTEGER boolean, default 1.

Content columns MAY be NULL at storage level. On the public page a NULL renders the template's bracket placeholder (P-02). The panel form requires them.

#### Scenario: Schema and slug format
- **WHEN** migrations are applied to local D1 and a proposal is created through the panel
- **THEN** `PRAGMA table_info(propuestas)` lists the 16 columns above and the stored slug matches `^[A-Za-z0-9_-]{24}$`

### Requirement: Panel management of proposals
Under the Access guard, `/panel/propuestas` SHALL list proposals and offer "Nueva propuesta", "Editar", "Duplicar", "Desactivar"/"Reactivar", and the public URL. `/panel/propuestas/nueva` and `/panel/propuestas/[id]/editar` hold the form, with these fields: grupo, idioma, fechas, noches, personas, vigente_hasta, incluye, no incluye, itinerary rows (Agregar día / Quitar día, título and texto per day), and price rows (Agregar concepto / Quitar concepto, concepto, monto and moneda per row), plus total and Guardar. Mutations are route handlers under `/panel/propuestas/**` that each call `requirePanelAccess()`. Confirmed behaviour:
- `panel-propuestas__lista__duplicar__1` (corrected): "Duplicate copies every field with a new unguessable slug and opens the copy's edit form." Endpoint: panel endpoint/Server Action under /panel (INSERT propuestas).
- `panel-propuestas__lista__desactivar__1` (corrected): "Deactivate after a confirmation prompt; toggles with Reactivar." Endpoint: panel endpoint/Server Action under /panel (UPDATE propuestas.activa).
- `panel-propuestas__lista__reactivar__1` (corrected): "Reactivate after a confirmation prompt (toggle of Desactivar)." Endpoint: panel endpoint/Server Action under /panel (UPDATE propuestas.activa).
- `panel-propuestas__lista__url-de-la-propuesta__1` (corrected): "Show the absolute public URL as a link (new tab) plus a 'Copiar' button; origin from the configured site URL (metadataBase)." Endpoint: none (client-only).
- `panel-propuesta-form__form__fechas__1` (corrected): "Two date pickers (llegada, salida); fechas text formatted per the proposal idioma." Endpoint: none (client-only).
- `panel-propuesta-form__form__noches__1` (corrected): "Noches calculated from the two dates (read-only)." Endpoint: none (client-only).
- `panel-propuesta-form__form-conceptos__moneda__1` (corrected): "Per-concept currency select: MXN or USD." Endpoint: none (client-only).
- `panel-propuesta-form__form-conceptos__total__1` (corrected): "Total prefilled with the sum of the conceptos and editable by the owner; stored in propuestas.total." Endpoint: none (client-only).

When conceptos mix currencies, total is not prefilled and MUST be entered by the owner with its own moneda.

#### Scenario: Create a 4-day, 4-concept proposal and open it
- **WHEN** with the dev bypass the user opens `/panel/propuestas/nueva` and fills grupo "Grupo Prueba", idioma es, llegada 2027-05-01, salida 2027-05-04 and personas 6, then adds 4 days with titles and texts and 4 conceptos (MXN amounts 1000, 2000, 3000, 4000), and clicks "Guardar"
- **THEN** the page shows the absolute public URL `<site>/es/p/<slug>`
- **WHEN** the user opens that URL
- **THEN** the page shows the 4 itinerary days, the 4 conceptos with their amounts, and the total "$ 10,000 MXN"

#### Scenario: Duplicate and deactivate
- **WHEN** the user clicks "Duplicar" on a proposal
- **THEN** a new row with identical fields and a different slug exists and its edit form opens
- **WHEN** the user clicks "Desactivar" and accepts the confirmation
- **THEN** `activa = 0` in D1 and the button reads "Reactivar"

### Requirement: Public unlisted proposal page
`/[lang]/p/[slug]` SHALL render an active, non-expired proposal with the same design as the static `propuesta-privada.html`: meta row, itinerary, prices, incluye/no incluye and the note "propuesta privada · enlace no listado". The content is in the proposal's stored `idioma`. It MUST be `noindex, nofollow` with `X-Robots-Tag: noindex`, absent from the sitemap, and not linked from any site page. Confirmed behaviour:
- `propuesta__footer__idioma-grupo-de-4-botones__1` (corrected): "Language buttons change the interface chrome only; the proposal content stays in its stored idioma; URL /[other-lang]/p/<slug>." Endpoint: none (client-only).

#### Scenario: noindex and not in sitemap
- **WHEN** `/es/p/<slug>` and `/sitemap.xml` are fetched
- **THEN** the proposal response has `X-Robots-Tag: noindex` and a robots meta with `noindex`, and the sitemap does not contain the slug

#### Scenario: Footer language changes chrome only
- **WHEN** on `/es/p/<slug>` of an `idioma: es` proposal the user clicks "english" in the footer
- **THEN** the URL is `/en/p/<slug>`, the chrome labels are English, and the itinerary and concept texts are unchanged

### Requirement: Unknown, expired or inactive proposals
An unknown slug SHALL respond 404. A proposal whose `vigente_hasta` is before today (America/Mazatlan), or whose `activa = 0`, MUST render a friendly message with contact `[placeholders]` and a link to `/[lang]/reservar`. The HTML MUST contain no concepto amount, total or currency figure. Confirmed behaviour:
- `propuesta__estado-vencida__aviso-de-propuesta-vencida-o-desactivada__1` (corrected): "Expired/deactivated proposal: friendly message, contact as [placeholders], a link to /[lang]/reservar, and no price or amount anywhere in the HTML." Endpoint: none (client-only).

#### Scenario: Unknown slug
- **WHEN** `GET /es/p/doesnotexist000000000000` is requested
- **THEN** the response status is 404

#### Scenario: Expired proposal hides prices
- **WHEN** a proposal with conceptos (1000, 2000 MXN) and `vigente_hasta` yesterday is fetched at `/es/p/<slug>`
- **THEN** the response is 200, the friendly message is shown, and the raw HTML contains none of `1,000`, `2,000`, `1000`, `2000`, `MXN` or `USD`, nor a `$` followed by a digit

### Requirement: Confirmar propuesta reuses the inquiry flow
"Confirmar propuesta" SHALL be a link to `/[lang]/reservar?propuesta=<slug>`. The reservar page then prefills llegada, salida and huéspedes from the proposal and adds hidden `origen=propuesta` and `propuesta_slug`. It submits through `POST /api/solicitud` (OQ-4). The proposal page itself has no form. Confirmed behaviour:
- `propuesta__inversion__confirmar-propuesta__1` (corrected): "Navigate to /[lang]/reservar?propuesta=<slug>; the reservar form opens with llegada, salida and huéspedes prefilled from the proposal, origen=propuesta and propuesta_slug hidden; the guest types nombre and correo and submits to POST /api/solicitud; success goes to /[lang]/gracias?id=<id>. Prices are already visible on the proposal; the button only records acceptance." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.
- `propuesta__confirm-form__nombre__1` (corrected): "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.
- `propuesta__confirm-form__correo__1` (corrected): "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.
- `propuesta__confirm-form__llegada__1` (corrected): "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.
- `propuesta__confirm-form__salida__1` (corrected): "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.
- `propuesta__confirm-form__huespedes__1` (corrected): "Optional guest count; when present it must be 1 to 24 (browser min=1 max=24, server 1-24); empty is stored as null." Endpoint: POST /api/solicitud.
- `propuesta__confirm-form__enviar-confirmacion__1` (corrected): "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.
- `propuesta__confirm-form__al-enviar-aceptas-el-aviso-de-privacidad__1` (corrected): "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.
- `propuesta__confirm-form__honeypot-campo-oculto__1` (corrected): "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id." Endpoint: POST /api/solicitud.
- `propuesta__confirm-form__estado-enviando__1` (corrected): "While sending, the submit button is disabled with its label unchanged; double submit blocked." Endpoint: POST /api/solicitud.
- `propuesta__confirm-form__error-general-403-red__1` (corrected): "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed." Endpoint: POST /api/solicitud.
- `propuesta__confirm-form__error-en-linea-campo__1` (corrected): "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form." Endpoint: GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud.

#### Scenario: Confirm and send creates a propuesta solicitud
- **WHEN** on `/es/p/<slug>` the user clicks "Confirmar propuesta", lands on `/es/reservar?propuesta=<slug>` with llegada, salida and huéspedes prefilled, types nombre and correo, and submits
- **THEN** the browser reaches `/es/gracias?id=<id>` and local D1 has a solicitud with that id, `origen = 'propuesta'` and `propuesta_slug = '<slug>'`
