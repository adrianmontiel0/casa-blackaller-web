## ADDED Requirements

### Requirement: Single inquiry endpoint with a fixed pipeline
`POST /api/solicitud` (`src/app/api/solicitud/route.ts`) SHALL be the only public write endpoint. It is `dynamic = "force-dynamic"` and reads D1 and its secrets through `getCloudflareContext({ async: true })`. The handler (`src/lib/server/solicitud.ts`) MUST run these steps in order and stop at the first failure:
1. Method must be POST, else 405 `{error:"method"}`.
2. Same origin, else 403 `{error:"origin"}`.
3. Body size of at most 16 KiB, else 413 `{error:"too_large"}`.
4. JSON parse, else 400 `{error:"invalid_json"}`.
5. Zod validation, else 400 `{error:"validation", fields}`.
6. Binding and secret presence, else 503 `{error:"unavailable"}` (OQ-15).
7. Turnstile verification, else 403 `{error:"turnstile"}`.
8. Honeypot.
9. `propuesta_slug` existence check, else 400 field error.
10. INSERT, else 500 `{error:"storage"}`.
11. The two emails.
12. The `correo_error` update.
13. 200 `{id}`.

Every response MUST carry `Cache-Control: no-store` and `X-Robots-Tag: noindex`. There is no idempotency key (OQ-13).

#### Scenario: Valid inquiry is stored and two emails are sent
- **WHEN** a same-origin `POST /api/solicitud` with `{nombre:"Ana Prueba", correo:"delivered@resend.dev", llegada:"2027-03-10", salida:"2027-03-14", huespedes:2, origen:"reservar", idioma:"es", turnstileToken:<token issued by test site key 1x00000000000000000000AA>, sitio_web:""}` reaches the real local Worker with local D1 and test secret `1x0000000000000000000000000000000AA`
- **THEN** the response is 200 `{"id":"<21-char URL-safe id>"}`
- **AND** exactly one new `solicitudes` row with that id exists in local D1 with `estado = 'nueva'`
- **AND** 2 Resend sends are recorded (owner and guest). If `RESEND_API_KEY` is absent, 2 recorded calls on the injected mail recorder, and the row's `correo_error = 'mock_testing_authorized'`

### Requirement: Zod validation of the inquiry payload
The payload schema (`src/lib/validation/solicitud.ts`) SHALL enforce these rules:
- `nombre`: required, 1–120 characters.
- `correo`: required, a valid email of at most 254 characters.
- `llegada` and `salida`: required ISO dates, with `salida` strictly after `llegada`. The error MUST be reported on field `salida`.
- `huespedes`: optional integer 1–24; empty becomes null (OQ-11).
- `telefono`: optional, at most 40 characters.
- `mensaje`: optional, at most 2000 characters (OQ-22).
- `origen`: one of `inicio`, `reservar`, `experiencias-agua`, `experiencias-tierra`, `propuesta`.
- `idioma`: one of `es`, `en`, `fr`, `de`.
- `paquete`: optional, one of the stable package keys (OQ-10).
- `propuesta_slug`: optional. When present it MUST name an existing proposal, else a 400 field error on `propuesta_slug`.
- `turnstileToken` and the honeypot `sitio_web`: strings (OQ-12).

Errors MUST use the envelope `{error:"validation", fields:{<field>: <code>}}` and MUST cause no D1 write and no email.

#### Scenario: Departure before arrival
- **WHEN** a POST has `llegada:"2027-03-14"` and `salida:"2027-03-10"` and is otherwise valid
- **THEN** the response is 400 with `fields.salida` set, and the `solicitudes` row count in local D1 is unchanged

#### Scenario: Out-of-range guests and unknown proposal slug
- **WHEN** a POST has `huespedes: 25`, or `origen:"propuesta"` with a `propuesta_slug` that is not in `propuestas`
- **THEN** the response is 400 with `fields.huespedes` or `fields.propuesta_slug` set respectively, and no row is written

### Requirement: Turnstile verified server-side before any effect
The handler SHALL verify `turnstileToken` with Cloudflare siteverify, using `TURNSTILE_SECRET` and the `cf-connecting-ip`, before the honeypot check, any D1 access or any email (R05 §Backend). Verification MUST fail closed: an empty token, a non-2xx siteverify answer, `success:false` or a network error all produce 403 `{error:"turnstile"}`. If siteverify itself is unreachable, the client shows the generic error (OQ-25).

#### Scenario: Invalid Turnstile token
- **WHEN** a POST arrives with an empty or invalid `turnstileToken` (or the handler test runs with the official always-fail test secret `2x0000000000000000000000000000000AA`)
- **THEN** the response is 403 `{error:"turnstile"}`, the `solicitudes` row count is unchanged, and no email call is made

### Requirement: Honeypot answers 200 without effects
The form SHALL include a visually hidden, `aria-hidden`, `tabindex=-1`, `autocomplete=off` text input named `sitio_web`. When it arrives non-empty after a successful Turnstile check, the handler MUST answer 200 with `{id}`, where `id` is a freshly generated random id indistinguishable in format from a real one. It MUST NOT write to D1 and MUST NOT send or record any email (OQ-12).

#### Scenario: Filled honeypot
- **WHEN** an otherwise valid POST has `sitio_web:"http://spam.example"`
- **THEN** the response is 200 with a 21-character `id`, no row with that id or with that payload's correo exists in D1, and the mail recorder or Resend shows zero calls

### Requirement: D1 persistence with Drizzle
Inquiries SHALL be stored in the D1 table `solicitudes`, defined in `src/db/schema.ts` with Drizzle. Columns: `id` TEXT PK (nanoid, 21 characters, OQ-1); `creado_en` TEXT ISO-8601 UTC; `origen`; `idioma`; `nombre`; `correo`; `telefono` NULL; `llegada`; `salida`; `huespedes` INTEGER NULL; `paquete` NULL (stable key); `propuesta_slug` NULL; `mensaje` NULL; `estado` TEXT NOT NULL DEFAULT `'nueva'`, CHECK in (`nueva`, `respondida`, `confirmada`, `descartada`); and `correo_error` TEXT NULL. Migrations MUST be generated by `drizzle-kit generate` into `migrations/` and applied with `wrangler d1 migrations apply DB --local` in development and tests.

#### Scenario: Migrations create the schema in local D1
- **WHEN** `wrangler d1 migrations apply DB --local` runs on an empty local database
- **THEN** `PRAGMA table_info(solicitudes)` lists exactly the 15 columns above and an insert without `estado` stores `'nueva'`

### Requirement: Owner and guest emails through Resend over fetch
After the insert, the handler SHALL send two emails with `fetch` to `https://api.resend.com/emails` (no SDK), using `Authorization: Bearer RESEND_API_KEY` and sender `"FROM_NAME <FROM_EMAIL>"`:
- **Owner notice** to `OWNER_EMAIL`: all fields plus origen, idioma and the localized paquete label, `reply_to` set to the guest's correo, and an absolute link `NEXT_PUBLIC_SITE_URL + /panel/solicitudes/<id>`.
- **Guest confirmation** in the guest's `idioma`: subject and body from that language's dictionary, simple HTML in the postcard tone (isotipo from the absolute URL `/assets/img/isotipo.png`, ivory/sand colours), the sentence "Confirmamos disponibilidad personalmente" in that language, a plain-text part, and no prices (P-01).

Every guest value MUST be HTML-escaped. `sendEmail` MUST return `{ok, error}`.

#### Scenario: Guest email in English from /en/reservar
- **WHEN** an inquiry with `idioma:"en"` and `origen:"reservar"` is accepted
- **THEN** the recorded guest send has an English subject equal to `en.json` `email.guest.subject` and an HTML/text body containing the `en.json` sentence for "We confirm availability personally", with no Spanish dictionary sentence and no currency amount

#### Scenario: Owner email content
- **WHEN** an inquiry is accepted
- **THEN** the recorded owner send goes to `OWNER_EMAIL` with `reply_to` equal to the guest correo and a body containing every submitted field, origen, idioma and `https://<site>/panel/solicitudes/<id>`

### Requirement: Email failure never loses the inquiry
If either send fails, the row SHALL stay stored with `correo_error` holding the reason (for example `owner:resend_422;guest:ok`) and the response MUST still be 200 `{id}`. Outside production, when `RESEND_API_KEY` is absent, both sends MUST go to the mail recorder instead of the network and `correo_error` MUST be set to `mock_testing_authorized`. This is the only authorized mock (P-07). When `SITE_ENV` is `production` and the key is missing, the handler returns 503 `unavailable` before any effect.

#### Scenario: Resend rejects a send
- **WHEN** an inquiry is accepted and the injected fetch makes Resend answer 422 for the guest send
- **THEN** the response is 200 `{id}` and the row has a non-null `correo_error` mentioning `guest`
