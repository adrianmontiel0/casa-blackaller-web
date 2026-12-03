## Why

Reviewing the preview, the owner found the forms hard to use: the native `<input type="date">` looks foreign to the site and, in Safari, paints today's date in an empty field, so "llegada" looks filled but fails with "Este dato es necesario"; a proposal failed to save because "Válido hasta" was empty and nothing told him what was missing or took him there; and long text boxes do not look like fields (`requirements-ajustes/PENDIENTES.md` items 1, 2, 3 and 5, decisions confirmed with the user on 2026-12-03, `.architect-team/refined-prompts/cb3form-20261203063303-forms.md`). These are the foundation every later adjustment run (items 4, 6–12) builds on.

## What Changes

- **Date picker (item 1).** One in-house date-range picker (arrival → departure) and a single-date variant replace every native date input: public `InquiryForm` (forms H, R and X), panel `BloqueosManager` (create and inline edit) and `PropuestaForm` (`llegada`, `salida` range; `vigente_hasta` single). Two months side by side on desktop where they fit with 40 px days, one on mobile and in narrow form columns (the `.cb` container's 760 px breakpoint and the calendar region's own width), Josefin Sans / Courier Prime, charcoal / ivory, 1 px lines, no shadows, gradients, glassmorphism or icons. Full keyboard model (WAI-ARIA date-grid) and screen-reader names. The field stays a text input with the SAME `id`, `name` and label and still submits `YYYY-MM-DD`, so no submit contract changes.
- **Occupied nights (item 1, refined prompt).** Occupied nights (manual blocks + Airbnb + confirmed proposals) are struck through and not selectable on the public site and in the panel; when editing an existing block or proposal its own nights are not treated as occupied. The public page reads them through an **additive** nights mode of `GET /api/disponibilidad` (`?desde&hasta[&propuesta]` → `{ocupadas: [...]}`, dates only, no origins or notes); the existing `?llegada&salida` mode is unchanged. The panel pages read the same block rows server-side and both sides expand nights with ONE shared pure function.
- **Empty with guide text (item 2).** Every date field starts empty with an explicit guide text ("Elige la fecha de llegada" …); no phantom or prefilled today. A WebKit Playwright project proves it in the engine where the bug was seen.
- **Visible, navigable errors (item 3).** One shared mechanism for every form (public `InquiryForm`; panel proposal, blocks, reviews and translations, Airbnb data, Airbnb import URL, request status) and for non-field warnings (session expired, network / save failure, refusals): on a failed submit the page scrolls (instantly under `prefers-reduced-motion`) and focuses the first invalid field in document order; the field's line and message turn error colour; one summary above the submit row ("Faltan 2 datos: Válido hasta, Salida") links to each field and is the form's only `role="alert"`; fields carry `aria-invalid` + `aria-describedby`.
- **Error colour tokens (item 3, confirmed).** `#9A3B26` on light sections, `#E39A7F` inside `.dark`; field line and message text only.
- **Long text fields (item 5).** Every textarea starts at three lines, grows with its content to a maximum and then scrolls, keeps the site's 1 px line with a clear focus state (also fixing the invisible focus line inside `.dark`), and shows a faint guide text from the dictionaries.
- **Request-status form.** `POST /panel/solicitudes/<id>/estado` additionally answers `200 {id, estado}` when the request asks for JSON (`Accept: application/json`); the no-JavaScript form post keeps its 303. This is additive and only serves the shared warning mechanism.
- All new UI text lives in `src/i18n/{es,en,fr,de}.json` and `src/i18n/panel.json`.
- No new dependency. No database migration. `public/assets/css/styles.css` stays byte-identical (RD-1); the new rules live in a sibling stylesheet loaded after it.

Out of scope (later runs, per the user): item 4 (optional itinerary / incluye), item 6 (server-side refusal of proposals on occupied dates — this run only disables occupied nights in the picker), items 7–12 (proposal page, payment, deposit, header, hero contrast, section names).

## Capabilities

### New Capabilities
- `selector-fechas`: the shared range / single date picker, its keyboard and screen-reader model, empty-with-guide-text fields, the occupied-nights source for the public site and the panel, and its use in every date field.
- `errores-formulario`: the shared form-error mechanism (first-invalid focus and scroll, error colour, linked summary, ARIA wiring, non-field warnings) and its use in every public and panel form.
- `campos-texto-largo`: auto-growing, field-looking textareas with guide text, used for every textarea.

### Modified Capabilities
<!-- none: openspec/specs/ holds no archived capability; the admin-panel change that defines /api/disponibilidad is not archived, so the additive nights mode is specified as a new requirement of selector-fechas. -->

## Impact

- Client code: `src/components/site/InquiryForm.tsx`; `src/components/panel/{PropuestaForm,BloqueosManager,ResenasManager,AirbnbForm,EstadoForm,CalendarioAirbnb,PropuestaActions,panelFetch}.tsx|ts`; new shared `src/components/forms/` (picker, error mechanism, auto textarea); new pure `src/lib/fechas.ts` (date helpers extracted from `bloqueo.ts` / `propuesta.ts` / `solicitud.ts` / `CalendarioMeses.tsx`, re-exported so no import site changes).
- Server code: `src/lib/server/disponibilidad.ts` (nights mode), `src/lib/server/http.ts` (`ApiSuccess` widened), `src/lib/validation/bloqueo.ts` (`nochesOcupadas`), `src/lib/server/panel-solicitudes.ts` (JSON answer on request), panel pages `calendario`, `propuestas/nueva`, `propuestas/[id]/editar` (read block rows for the picker).
- Styles: new `src/styles/forms.css` imported by `src/app/[lang]/layout.tsx` and `src/app/panel/layout.tsx`.
- i18n: new keys in `es/en/fr/de.json` (`form.fechas`, `form.resumen`) and `panel.json` (`comun.fechas`, `comun.resumen`, textarea guides, `detail.estadoGuardado`).
- Tests: unit (`fechas`, `noches-ocupadas`, `disponibilidad`, `panel-fetch`, `panel-data`), Playwright user flows (public and panel), a `webkit` Playwright project with one spec, `a11y`, `no-hardcoded-text`, parity masks; no visual baseline file is regenerated.
- Docs: `docs/CODEBASE_MAP.md`, `docs/INTEGRATION_MAP.md`, `docs/ROUTE_MAP.md`, `docs/DESIGN_MAP.md`, `CHANGELOG.md`.
