## ADDED Requirements

### Requirement: One InquiryForm component for every form
`InquiryForm` (`src/components/site/InquiryForm.tsx`, client) SHALL render the home, reservar, agua and tierra forms. Each variant keeps the static form's exact markup, field order, ids, labels, placeholders and actions row (`docs/ROUTE_MAP.md` §8). The component takes an `origen` prop (`inicio`, `reservar`, `experiencias-agua`, `experiencias-tierra`, `propuesta`), and `idioma` comes from the `[lang]` route param (OQ-3). It MUST submit JSON with `fetch` to `POST /api/solicitud`, including `turnstileToken` and the honeypot `sitio_web`. Confirmed field behaviour:
- `home__form-inicio__huespedes__1` (corrected): "Optional guest count; when present it must be 1 to 24 (browser min=1 max=24, server 1-24); empty is stored as null." Endpoint: POST /api/solicitud.
- `home__form-inicio__honeypot-campo-oculto__1` (corrected): "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id." Endpoint: POST /api/solicitud.
- `reservar__form-reservar__honeypot-campo-oculto__1` (corrected): "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id." Endpoint: POST /api/solicitud.
- `exp-agua__form-solicitar__honeypot-campo-oculto__1` (corrected): "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id." Endpoint: POST /api/solicitud.
- `exp-tierra__form-solicitar__honeypot-campo-oculto__1` (corrected): "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id." Endpoint: POST /api/solicitud.

#### Scenario: Home guests field is optional and bounded
- **WHEN** on `/es/` the home form is submitted with huéspedes empty
- **THEN** the request is accepted and the stored row has `huespedes` NULL
- **WHEN** the user types 30 in huéspedes (input `min=1 max=24`) and submits
- **THEN** an inline error appears on huéspedes and no POST is sent

#### Scenario: Filled honeypot still lands on gracias with placeholders
- **WHEN** a form is submitted with the hidden `sitio_web` field filled by script
- **THEN** the browser navigates to `/es/gracias?id=<random id>`, the postcard shows the bracket placeholders (`[Nombre]`, `[dd/mm]`, `[n]`), and no `solicitudes` row exists for that id

### Requirement: Invisible Turnstile widget
Each form SHALL mount the Turnstile widget (`src/components/site/Turnstile.tsx`) with `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, inlined at build (OQ-8). It is invisible (`appearance: "interaction-only"`, in a zero-size container) so pixel parity holds, and it uses the route language (OQ-25). The token MUST be sent with the submission, and the widget MUST reset after a 403. In development and tests the site key is `1x00000000000000000000AA`.

#### Scenario: No visible box and a token is sent
- **WHEN** `/es/reservar` loads with the test site key and the form is submitted
- **THEN** no visible Turnstile box changes the layout (the parity suite passes) and the POST body has a non-empty `turnstileToken`

### Requirement: Sending state and generic error
While a submission is in flight, the form SHALL disable its submit button. On failure it shows one generic inline error and keeps every typed value. Confirmed behaviour per screen:
- `home__form-inicio__estado-enviando__1` (corrected): "While sending, the submit button is disabled with its label unchanged; double submit blocked." Endpoint: POST /api/solicitud.
- `reservar__form-reservar__estado-enviando__1` (corrected): "While sending, the submit button is disabled with its label unchanged; double submit blocked." Endpoint: POST /api/solicitud.
- `exp-agua__form-solicitar__estado-enviando__1` (corrected): "While sending, the submit button is disabled with its label unchanged; double submit blocked." Endpoint: POST /api/solicitud.
- `exp-tierra__form-solicitar__estado-enviando__1` (corrected): "While sending, the submit button is disabled with its label unchanged; double submit blocked." Endpoint: POST /api/solicitud.
- `home__form-inicio__error-general-403-red__1` (corrected): "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed." Endpoint: POST /api/solicitud.
- `reservar__form-reservar__error-general-403-red__1` (corrected): "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed." Endpoint: POST /api/solicitud.
- `exp-agua__form-solicitar__error-general-403-red__1` (corrected): "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed." Endpoint: POST /api/solicitud.
- `exp-tierra__form-solicitar__error-general-403-red__1` (corrected): "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed." Endpoint: POST /api/solicitud.

#### Scenario: Double submit is blocked
- **WHEN** on `/es/reservar` the user clicks "Enviar solicitud" twice quickly with valid data
- **THEN** the button is `disabled` while the request is pending, its text stays "Enviar solicitud", and exactly one POST is sent

#### Scenario: Server error keeps typed values
- **WHEN** the API answers 403, 429 or 5xx (for example the Turnstile token is rejected) after the user filled nombre, correo and fechas
- **THEN** one generic message in `.mono` style appears above the submit row in the page language, every typed value is still in its field, and the button is enabled again

### Requirement: Inline field errors keep the rest of the form
The form SHALL use `noValidate` and validate client-side with the same constraints as the static markup (`required`, `type=email`, `min`/`max`) plus the API `fields` envelope. A missing or invalid field MUST show its message inline next to that field, in the page language, from the dictionary. All other fields MUST keep their values.

#### Scenario: Submit without correo
- **WHEN** on `/es/reservar` the user fills nombre "Ana Prueba", llegada, salida and mensaje, leaves correo empty and submits
- **THEN** an inline error is shown on the correo field, no POST stores a row, and nombre, llegada, salida and mensaje keep their typed values

### Requirement: Package preselection on experience pages
On agua and tierra, each package card's "Solicitar información" SHALL preselect that package in the form's `paquete` select, mark the card as chosen, and smooth-scroll the form into view. The scroll is a normal one-time scroll and never captures scrolling (P-05). Confirmed behaviour:
- `exp-agua__form-solicitar__paquete__1` (corrected): "Package select stores a stable language-independent key (e.g. pinturas-rupestres); labels localized; panel and owner email show the localized label." Endpoint: POST /api/solicitud.
- `exp-tierra__form-solicitar__paquete__1` (corrected): "Package select stores a stable language-independent key (e.g. pinturas-rupestres); labels localized; panel and owner email show the localized label." Endpoint: POST /api/solicitud.

#### Scenario: Pinturas rupestres on tierra
- **WHEN** on `/es/experiencias/tierra` the user clicks "Solicitar información" on the "Pinturas rupestres" card
- **THEN** the `paquete` select shows "Pinturas rupestres" (value `pinturas-rupestres`) and the `#solicitar` form is in the viewport

### Requirement: Success navigates to the gracias postcard read by id
On 200 `{id}` the form SHALL navigate to `/[lang]/gracias?id=<id>`, and the URL MUST NOT carry personal data. `src/app/[lang]/gracias/page.tsx` (server, `noindex`) reads the row by id and fills the postcard with nombre, correo, teléfono, llegada, salida and huéspedes (OQ-2). Stay dates are shown as raw ISO. The postmark date comes from `creado_en`, formatted `es-MX` (OQ-18). An unknown id renders the static bracket placeholders.

#### Scenario: Reservar to gracias, front to back
- **WHEN** on `/es/reservar` the user fills nombre "Ana Prueba", correo "delivered@resend.dev", llegada "2027-03-10", salida "2027-03-14", clicks "Un huésped más" once (2 → 3) and submits
- **THEN** the URL matches `/es/gracias?id=<id>` with no other query keys, the postcard shows "Ana Prueba", "2027-03-10", "2027-03-14" and "3 huéspedes", and `wrangler d1 execute DB --local` finds the row with that id, `huespedes = 3`, `origen = 'reservar'` and `estado = 'nueva'`

### Requirement: Gracias actions and chrome
The gracias page SHALL keep "Descargar postal" (`window.print()`), "Volver a la casa" (`/[lang]/`) and "Compartir". It keeps its no-footer layout. Confirmed behaviour:
- `gracias__actions__compartir__1` (corrected): "Share the home URL /[lang]/ with the site title (Web Share API, copy-link fallback); never the postcard URL. Solicitud ids are unguessable; the postcard keeps the correo/teléfono line (parity)." Endpoint: none (client-only).
- `gracias__footer__aviso-de-privacidad-ausente-la-pagina-no-tiene-pie__1` (corrected): "No privacy link on gracias (no footer; parity); the notice is linked beside every form." Endpoint: none (client-only).

#### Scenario: Compartir shares the home URL
- **WHEN** on `/es/gracias?id=<id>` the user clicks "Compartir" with `navigator.share` stubbed to record its argument
- **THEN** the shared URL is the absolute `/es/` home URL with title "Casa Blackaller", never the gracias URL

#### Scenario: Gracias has no footer privacy link
- **WHEN** `/es/gracias?id=<id>` is rendered
- **THEN** the page has no `<footer>` and no link to `/es/aviso-de-privacidad`
