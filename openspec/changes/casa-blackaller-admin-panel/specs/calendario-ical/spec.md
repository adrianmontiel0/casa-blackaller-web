## ADDED Requirements

### Requirement: Airbnb iCal import URL is stored in D1 and shown masked
`/panel/calendario` SHALL offer a field to paste the listing's iCal export URL. The URL SHALL be stored in D1 (never in the repository or in `wrangler.jsonc`) and SHALL be shown masked afterwards (scheme and host, an ellipsis, and the last 4 characters). In `SITE_ENV=preview` and `production` (and when `SITE_ENV` is unset) the URL SHALL be `https` with a host that is one of an explicit allow-list covering Airbnb's full set of country domains (`airbnb.com`, `airbnb.mx` and every other Airbnb country site such as `airbnb.pl`, `airbnb.co.in`, `airbnb.com.au`, `airbnb.com.br` and `airbnb.cl`; design D-5) or a subdomain of one, so an Airbnb URL copied from any Airbnb country site is accepted without a code change, never a host that merely starts with `airbnb.` under another registrable domain; in `SITE_ENV=development` an `http` URL to `127.0.0.1` or `localhost` SHALL also be accepted so tests can use a real local server. An empty value SHALL clear the stored URL and, in the same write, remove every imported Airbnb block and the last-sync record, since nothing would refresh or release them afterwards.

#### Scenario: Save and mask
- **WHEN** the owner saves `https://www.airbnb.mx/calendar/ical/123456.ics?s=abcd1234`
- **THEN** `ajustes.ical_import_url` holds the full URL and the panel shows `https://www.airbnb.mx/…1234` and never the full URL

#### Scenario: URL from another Airbnb country site accepted
- **WHEN** the production-environment handler receives `https://www.airbnb.pl/calendar/ical/1.ics?s=x1y2`, `https://www.airbnb.co.in/calendar/ical/1.ics?s=x1y2` or `https://www.airbnb.com.au/calendar/ical/1.ics?s=x1y2`
- **THEN** each is stored and answered 200 with its masked value

#### Scenario: Non-Airbnb URL rejected in production
- **WHEN** the production-environment handler receives `https://example.com/cal.ics`, `https://airbnb.ab.io/calendar/ical/1.ics` or `http://www.airbnb.mx/calendar/ical/1.ics`
- **THEN** it answers 400 `{error:"validation", fields:{url:"invalid"}}` and D1 is unchanged

#### Scenario: Clearing the URL removes imported dates
- **WHEN** Airbnb blocks 2031-06-01..2031-06-05 and a manual block exist and the owner clears the import URL
- **THEN** `ajustes.ical_import_url` and every `sync_*` column are NULL, no `origen='airbnb'` block remains, the manual block is unchanged, and the nights 2031-06-01..2031-06-04 are free for public guests

### Requirement: On-demand sync replaces Airbnb blocks
"Sincronizar ahora" SHALL make the Worker fetch the stored URL, parse it as iCalendar, and replace every block of origin `airbnb` with one block per VEVENT (`DTSTART` = llegada, `DTEND` = salida, all-day dates), except that nights the owner freed on the site are left out of not-available events (see "Freed nights are not held by Airbnb's echo of the export" in `calendario-bloqueos`). The request SHALL carry an explicit `User-Agent` identifying the client and an `Accept` header naming `text/calendar`. Redirects SHALL be followed only to URLs that pass the same host rule as the stored URL, at most 3 hops. The fetch and the parse SHALL finish before any write, and the replacement SHALL be one atomic D1 batch. The replacement, and the recording of any sync result (success or failure), SHALL take effect only if the stored URL is still the one the sync read before fetching; a sync overtaken by the owner clearing or replacing the URL SHALL write nothing and record nothing, and the on-demand request SHALL answer 409 `{error:"sync_superseded"}`. The sync SHALL never create, change or delete blocks of origin `manual` or `propuesta`.

#### Scenario: Import creates Airbnb blocks
- **WHEN** a real local HTTP server serves an iCalendar with two VEVENTs (2031-06-01..2031-06-05 and 2031-06-10..2031-06-12), its URL is saved, and the owner activates "Sincronizar ahora"
- **THEN** D1 holds exactly two `origen='airbnb'` blocks with those ranges, the month view marks them `airbnb`, and the panel shows the sync result `ok` with the time

#### Scenario: Removed event is removed
- **WHEN** the server then serves the same calendar without the second VEVENT and the owner syncs again
- **THEN** only the 2031-06-01..2031-06-05 Airbnb block remains, and manual blocks are untouched

#### Scenario: A sync overtaken by clearing the URL writes nothing
- **WHEN** a sync has read the stored URL and, before it writes, the owner clears the import URL (or replaces it with another listing's URL)
- **THEN** the sync's write changes nothing: after clearing, no `origen='airbnb'` block exists and `ical_import_url` and every `sync_*` column stay NULL; after replacing, the Airbnb blocks and `sync_*` are as they were before the sync's write; and no result is recorded for the old URL

#### Scenario: Sync request headers and redirects
- **WHEN** the sync requests the stored URL from a real local server that records request headers, and in a second run that server answers a redirect to `https://example.com/x.ics`
- **THEN** the first request carries the `User-Agent` `Mozilla/5.0 (compatible; CasaBlackallerCalendario/1.0)` and an `Accept` containing `text/calendar`; the redirect is not followed, the result is `error` with `detalle:"invalid_url"`, and the Airbnb blocks are unchanged

### Requirement: A failed sync keeps the previous blocks and shows the error
When the stored URL no longer passes the host rule of the current environment, a redirect leads to a URL that does not pass it or exceeds 3 hops, the fetch fails (network error, timeout, non-2xx status, body over 1 MiB) or the body is not a valid iCalendar (not exactly one `BEGIN:VCALENDAR` … `END:VCALENDAR`, a VEVENT without a parsable `DTSTART`, a date outside the years 0000–9999, a BC instant, or an instant outside the representable time range; years 0000–0099 are valid and read as written), the sync SHALL write no block change, SHALL record the failure as the last sync result, and the panel SHALL show the error. Dates SHALL never be deleted because of a failure.

#### Scenario: Invalid iCal leaves blocks intact
- **WHEN** Airbnb blocks exist and the local server serves `esto no es un calendario` and the owner syncs
- **THEN** every previous Airbnb block is still in D1, the handler answers 502 `{error:"sync_failed", detalle:"invalid_ical"}`, `ajustes.sync_ultimo_resultado` is `error`, and the panel shows the error message

#### Scenario: Network failure leaves blocks intact
- **WHEN** the stored URL points at a port where nothing listens and the sync runs
- **THEN** the Airbnb blocks are unchanged and the last sync result is `error` with `detalle:"network"`

#### Scenario: Stored URL that no longer passes the rule is recorded
- **WHEN** the stored URL is `http://127.0.0.1:8941/cal.ics` and the sync runs under the production host rule
- **THEN** nothing is fetched, the Airbnb blocks are unchanged, the last sync result is `error` with `detalle:"invalid_url"`, and the panel shows that error in Spanish

### Requirement: Hourly sync through a Cron Trigger
The Worker SHALL export a `scheduled` handler (added through a custom entry that wraps the generated OpenNext worker) that runs the same sync as "Sincronizar ahora" whenever a URL is stored, and `wrangler.jsonc` SHALL declare an hourly cron (`0 * * * *`) that applies to the local, preview and production configurations. With no URL stored, the scheduled run SHALL do nothing and record nothing.

#### Scenario: Scheduled core against local D1
- **WHEN** a test calls the scheduled core `handleScheduled` (the function the Worker's `scheduled` export delegates to) with the vitest local D1 as `env.DB`, a stored URL that points at a real local HTTP server serving one VEVENT
- **THEN** D1 holds that Airbnb block and `ajustes.sync_ultima_en` is set with result `ok`

#### Scenario: The Worker's scheduled export is wired
- **WHEN** the production-simulation Worker (started with `--test-scheduled`) receives `GET /__scheduled?cron=0+*+*+*+*`, first with no URL stored and then with a stored URL that passes the production host rule but on whose port nothing accepts connections
- **THEN** the first run records nothing (`sync_*` stay NULL) and the second records `sync_ultimo_resultado='error'` with a `network` or `timeout` detail, with no block change

#### Scenario: Cron declared for every environment
- **WHEN** the normalised Wrangler config is read for the top level, `preview` and `production`
- **THEN** each has `triggers.crons` equal to `["0 * * * *"]` and `main` equal to the custom entry `src/worker.ts`

### Requirement: The last sync is recorded and visible
The date-time (ISO-8601 UTC, displayed in America/Mazatlan), the result (`ok` or `error`), the error detail and the number of imported events of the last sync SHALL be stored in D1 and shown in `/panel/calendario`.

#### Scenario: Last sync visible
- **WHEN** a sync has run
- **THEN** `/panel/calendario` shows "Última sincronización" with its local date and time, its result and, on `ok`, the number of imported events

### Requirement: Token-protected iCalendar export
The public route `GET /calendario/<token>.ics` SHALL answer a valid RFC 5545 iCalendar (CRLF line endings, lines folded at 75 octets without splitting a UTF-8 sequence, TEXT values escaped per RFC 5545 §3.3.11, `VERSION:2.0`, `PRODID`, always at least one component — a `VTIMEZONE` for `America/Mazatlan` — and one VEVENT per block with `UID`, `DTSTAMP`, `DTSTART;VALUE=DATE`, `DTEND;VALUE=DATE` exclusive) containing every block of origin `manual` and `propuesta` and none of origin `airbnb`. Every event SHALL have `SUMMARY:No disponible` and SHALL carry no note, guest name, group or proposal data. With no exportable block the calendar SHALL still be valid (calendar properties plus the `VTIMEZONE`, zero VEVENTs).

#### Scenario: Export contains the manual block without its note
- **WHEN** a manual block 2031-03-10..2031-03-14 with the note "Renta WhatsApp – familia López" exists and Airbnb blocks exist
- **THEN** the `.ics` contains a VEVENT with `DTSTART;VALUE=DATE:20310310`, `DTEND;VALUE=DATE:20310314` and `SUMMARY:No disponible`, does not contain "López" or "Renta", and contains no VEVENT for any Airbnb block

#### Scenario: Empty export is valid
- **WHEN** no block of origin `manual` or `propuesta` exists
- **THEN** the `.ics` answers 200 with `BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID`, one `VTIMEZONE` component and no VEVENT, and parses as a calendar with zero events

#### Scenario: Confirmed proposal exported
- **WHEN** a proposal 2031-05-01..2031-05-04 is confirmed
- **THEN** the `.ics` contains a VEVENT for those dates; after "Quitar confirmación" it does not

### Requirement: Export token is random, regenerable, and wrong tokens get 404
The export token SHALL be a random string of at least 32 URL-safe characters stored in D1, created by the migration. "Regenerar enlace" in the panel SHALL replace it, after which the previous URL SHALL answer 404. A wrong, missing or malformed token, or a path without the `.ics` suffix, SHALL answer 404 with no calendar data.

#### Scenario: Regenerated token invalidates the old one
- **WHEN** the owner regenerates the token
- **THEN** `GET /calendario/<old>.ics` answers 404 and `GET /calendario/<new>.ics` answers 200 (locally the path is requested against the test server, because the site URL is the placeholder origin)

#### Scenario: Wrong token
- **WHEN** `GET /calendario/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA.ics` is requested and that is not the stored token
- **THEN** the response is 404

### Requirement: Export response headers
The `.ics` response SHALL carry `Content-Type: text/calendar; charset=utf-8`, a `Cache-Control` that forbids long public caching (`private, max-age=0, no-store`), and `X-Robots-Tag: noindex`; the route SHALL not appear in the sitemap and SHALL not require an Access JWT.

#### Scenario: Headers of the export
- **WHEN** a valid `.ics` URL is requested without any Access header on the production simulation
- **THEN** the status is 200, `content-type` starts with `text/calendar`, `cache-control` contains `no-store`, and `x-robots-tag` is `noindex`

### Requirement: The panel shows the export URL with copy and instructions
`/panel/calendario` SHALL show the full export URL (built from the site URL), a "Copiar" button, and brief steps to add it in Airbnb as an imported calendar.

#### Scenario: Copy the export URL
- **WHEN** the owner activates "Copiar" next to the export URL
- **THEN** the clipboard holds exactly the displayed URL, which is `<site URL>/calendario/<token>.ics` with a token of 32–64 URL-safe characters, requesting that URL's path on the running Worker answers 200 with the calendar, and the instructions text is visible (the site URL is `NEXT_PUBLIC_SITE_URL`, a non-resolving placeholder in local configurations, so tests request the path against the local server, as the proposal URL tests already do)
