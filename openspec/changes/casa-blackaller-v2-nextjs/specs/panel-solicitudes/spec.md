## ADDED Requirements

### Requirement: Cloudflare Access JWT verified on every panel request
Every request under `/panel/**` (pages, and every panel route handler such as `POST /panel/solicitudes/[id]/estado`) SHALL call `requirePanelAccess()` (`src/lib/server/access.ts`) before reading or writing data. Nothing panel-related MAY live under `/api` (OQ-7). The guard MUST verify the `Cf-Access-Jwt-Assertion` header as an RS256 JWT with WebCrypto, against the keys at `https://<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs` (fetched through an injected `fetch` and cached per isolate). It MUST check `aud` contains `ACCESS_AUD`, `iss` equals `https://<ACCESS_TEAM_DOMAIN>`, and `exp`/`nbf` against the current time (OQ-24). A missing header MUST produce 401, and an invalid, expired or wrong-audience token MUST produce 403 (pages use Next `unauthorized()`/`forbidden()`). The bypass MUST apply only when `ACCESS_DEV_BYPASS=1` AND `SITE_ENV !== "production"`.

#### Scenario: No valid JWT in production (simulated)
- **WHEN** the Worker runs with `SITE_ENV=production` and `ACCESS_DEV_BYPASS=1`, and `GET /panel`, `GET /panel/solicitudes/<id>` and `POST /panel/solicitudes/<id>/estado` are sent without `Cf-Access-Jwt-Assertion` or with a malformed token
- **THEN** each response is 401 (missing) or 403 (invalid), no panel data is in the body, and the row's `estado` is unchanged

#### Scenario: Token checks in the guard unit test
- **WHEN** `requirePanelAccess` is called with tokens signed by a test RSA key served by the injected certs fetch
- **THEN** a valid token passes, and tokens with wrong `aud`, wrong `iss`, past `exp`, future `nbf` or a bad signature are each rejected with 403

### Requirement: Inquiry list with filters, fixed order and pagination
`/panel` SHALL list inquiries newest first by `creado_en`, 25 per page. It has filters by `estado` (all, nueva, respondida, confirmada, descartada) and by `origen` (all, inicio, reservar, experiencias-agua, experiencias-tierra, propuesta). Filters and page number live in the URL query. Each row shows creado_en, nombre, origen, idioma, fechas and estado, and opens the detail page. The panel uses the site's fonts and colours, is sober and clear, and is `noindex`. Confirmed behaviour:
- `panel-solicitudes__lista__orden-por-fecha__1` (corrected): "Fixed newest-first order; no sort control." Endpoint: none (client-only).
- `panel-solicitudes__navegacion__navegacion-solicitudes-propuestas__1` (corrected): "Persistent panel header with links 'Solicitudes' (/panel) and 'Propuestas' (/panel/propuestas)." Endpoint: none (client-only).

#### Scenario: New public inquiry appears first, status change is filterable
- **WHEN** with the dev bypass a solicitud is created through the public `/es/reservar` form, then `/panel` is opened
- **THEN** the first row is that solicitud with estado "nueva"
- **WHEN** the user opens it, selects "respondida" in Cambiar estado and clicks "Guardar", then filters the list by estado "respondida"
- **THEN** the filtered list shows that solicitud, and local D1 has `estado = 'respondida'` for its id

#### Scenario: Filter by origen
- **WHEN** solicitudes exist with origen `experiencias-agua`, `reservar` and `inicio`, and the user picks origen "experiencias-agua" on `/panel`
- **THEN** every listed row has origen "experiencias-agua", and the count equals the D1 count for that origen (up to the page size)

#### Scenario: Pagination bounds
- **WHEN** 30 solicitudes match the filters
- **THEN** page 1 shows 25 rows with "Anterior" disabled, and "Siguiente" leads to page 2 with 5 rows and "Siguiente" disabled

### Requirement: Inquiry detail with status change
`/panel/solicitudes/[id]` SHALL show every stored field, with the paquete label localized, plus `correo_error` when set. Its status form posts to `POST /panel/solicitudes/[id]/estado`, which validates the estado value, updates D1 and redirects 303 back. An unknown id MUST respond 404. Confirmed behaviour:
- `panel-solicitud-detalle__detalle__cambiar-estado__1` (corrected): "Estado select plus an explicit 'Guardar' button; no extra confirmation for descartada." Endpoint: panel endpoint/Server Action under /panel (UPDATE solicitudes.estado).
- `panel-solicitud-detalle__detalle__volver-a-la-lista__1` (corrected): "'Volver' returns to /panel keeping filters and page (state in the URL query)." Endpoint: none (client-only).

#### Scenario: Volver keeps filters
- **WHEN** the user opens a row from `/panel?estado=nueva&origen=reservar&page=2` and clicks "Volver"
- **THEN** the URL is `/panel?estado=nueva&origen=reservar&page=2`

#### Scenario: Invalid estado rejected
- **WHEN** `POST /panel/solicitudes/<id>/estado` is sent with the bypass and `estado=archivada`
- **THEN** the response is 400 and D1 is unchanged
