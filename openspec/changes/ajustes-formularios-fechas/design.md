## Context

Run `cb3form-20261203063303`, items 1, 2, 3 and 5 of `requirements-ajustes/PENDIENTES.md`, with the user's confirmed decisions in `.architect-team/refined-prompts/cb3form-20261203063303-forms.md`. Baseline HEAD `c986f7b`; the maps converged at `017f0e4` and only `wrangler.jsonc`, `tests/unit/config.test.ts` and `src/lib/server/security-headers.ts` changed since, none of which this change touches.

Current state (read at baseline):

- Native `<input type="date">` in `src/components/site/InquiryForm.tsx:298,301,343,346,385,388` (forms H, R, X; ids `h-lle/h-sal`, `r-lle/r-sal`, `x-lle/x-sal`), `src/components/panel/BloqueosManager.tsx:64-65` (`Campos`, prefixes `nb` and `b<id>`) and `src/components/panel/PropuestaForm.tsx:223-224,230` (`p-llegada`, `p-salida`, `p-vigente_hasta`). Native date styling lives in `styles.css:159-160`.
- Each form has its own error plumbing: `InquiryForm` (`ErrorsContext`, `Field`, `useInvalid`, first-invalid focus by object-key order at :178-181, generic `[data-form-error]` at :258-262), `PropuestaForm` (`field()` :139-153, `formError` :386-390), `BloqueosManager` / `ResenasManager` (`fallo()` + `Alerta`), `AirbnbForm` (`campo()` + alert), `CalendarioAirbnb` (`urlError` + `Aviso`), `PropuestaActions` (row `role=alert`). Every field message is itself `role="alert"`; nothing scrolls; nothing summarises; no error colour exists (`DESIGN_MAP.md` §1.1 has no red).
- `EstadoForm.tsx` is a native form post answered `303` (`ROUTE_MAP.md:101`), so a refusal shows a raw JSON page.
- `GET /api/disponibilidad` answers only `{disponible}` for one range (`src/lib/server/disponibilidad.ts`, `INTEGRATION_MAP.md:450`); no endpoint lists occupied nights. The single occupancy model is `src/db/bloqueos.ts` (`predicadoEmpalme` with the D-7 exclusions, `bloqueosEntre`).
- `styles.css` is linked byte-identical to the static site (RD-1, `src/app/layout.tsx:7,16`, `CODEBASE_MAP.md:251`). Cascade facts that matter: `.fld input,.fld textarea,.fld select{…outline:none…}` (:43), focus only recolours the line (:45), and inside `.dark` the focus line never changes (`CODEBASE_MAP.md:462`, fact 30). `html{scroll-behavior:smooth}` (:152) is NOT neutralised by the reduced-motion block (:165).
- ESLint `react/jsx-no-literals` is an error for every `src/components/**/*.tsx` (`CODEBASE_MAP.md:258`): shared components must receive all text as props.
- Playwright: a single Chromium `e2e` project plus serial projects; WebKit revision 2287 is in the local cache but `@playwright/test` 1.65.0 needs 2388, so a WebKit project needs `npx playwright install webkit` once.

Constraints: P-R1..P-R4, P-01..P-07, appearance mode `propose`, no new dependency, no server submit-contract change.

Source requirement ids used by `coverage-map.json` (all from `requirements-ajustes/PENDIENTES.md` and the refined prompt): `PEND-1` picker replaces every native date input (InquiryForm h/r/x, BloqueosManager, PropuestaForm); `PEND-1.a` one range component, 2 months desktop / 1 mobile; `PEND-1.b` site style (Josefin / Courier, charcoal / ivory, 1 px, no shadows or gradients); `PEND-1.c` keyboard and screen reader; `PEND-1.d` public occupied nights struck and not selectable (`/api/disponibilidad`); `PEND-1.e` `vigente_hasta` single date; `PEND-1.f` value stays `YYYY-MM-DD`, no server contract change; `PEND-1.g` panel occupied nights struck, own range free when editing; `PEND-2` empty with guide text, no phantom today; `PEND-2.a` Safari / WebKit check; `PEND-3` scroll + focus first invalid field; `PEND-3.a` error colour on line and message, identity kept; `PEND-3.b` summary with links; `PEND-3.c` every form (InquiryForm, propuestas, bloqueos, reseñas, Airbnb, estado); `PEND-3.d` `aria-invalid`, linked message, `role="alert"` summary; `PEND-3.e` confirmed colour tokens; `PEND-3.f` non-field warnings (session expired, save error); `PEND-5` start ~3 lines, grow to a max, then scroll; `PEND-5.a` visible line and clear focus; `PEND-5.b` faint guide text; `PEND-5.c` every textarea (itinerary, incluye / no incluye, review text and translations, block notes, public message); `PEND-5.d` consistent with the item-3 error state; `PEND-X.i18n` every new string in the dictionaries.

## Goals / Non-Goals

**Goals:**
- One picker, one error mechanism, one textarea behaviour, used by every listed form; every new string in the dictionaries.
- Same field `id`, `name`, label text and `YYYY-MM-DD` value as today, so server contracts and the many existing specs that `getByLabel("llegada").fill("2027-03-10")` keep working unchanged.
- Occupied nights struck through and not selectable, public and panel, from the single occupancy model.
- Measurable acceptance (computed colours, focus, ARIA, scroll behaviour) in Playwright against the real local Worker and D1 (P-07).

**Non-Goals:**
- Server-side refusal of a proposal on occupied dates (item 6). Typed dates and API callers are not blocked by this change; the public form's existing pre-check (`no_disponible`) stays the public authority.
- Making `itinerario` / `incluye` optional (item 4), proposal page, payment, deposit, header and copy changes (items 7–12).
- Disabling past dates, a localized long-date display inside the field, or any visual change beyond the mandate (recorded as proposals, D-10).

## Decisions

### D-1. Field model: a styled text input (APG "date picker combobox"), not a button and not a hidden input

Each date field is `<input type="text" inputMode="none" autoComplete="off" role="combobox" aria-haspopup="dialog" aria-expanded aria-controls>` with the existing `id`, `name` and `<label>`. Its value is exactly the ISO date `YYYY-MM-DD` (what the native control submitted) or empty; the placeholder is the guide text (D-6).

- Typing an ISO date is accepted (desktop keyboards); `inputMode="none"` keeps the virtual keyboard closed on touch, where the calendar is the input path.
- A pointer click on the field, `ArrowDown` or `Alt+ArrowDown` opens the calendar; Tab into the field does NOT open it.
- A screen-reader-only description (`aria-describedby`, text `fechas.formato`) states the typed format; it adds no visible text.

Alternatives: a `<button>` + hidden input (APG dialog-button pattern) would break `getByLabel(...).fill("YYYY-MM-DD")` in 13 existing e2e spec files and drop the no-JS post of the date; a localized display string ("10 mar 2027") would need per-locale parsing of typed text in four languages and a second hidden field. Rejected; the localized display is recorded as a proposal (D-10).

### D-2. Picker components and API (`src/components/forms/SelectorFechas.tsx`)

Client component file exporting:

```ts
type TextosFechas = {
  guiaLlegada: string; guiaSalida: string; guiaFecha: string;      // placeholders (D-6)
  dialogoRango: string; dialogoFecha: string;                      // dialog aria-label
  mesAnterior: string; mesSiguiente: string; borrar: string; listo: string;
  eligeLlegada: string; eligeSalida: string;                       // live status line
  noches: string; noche: string;                                   // "{n} noches" / "1 noche"
  ocupada: string; soloSalida: string; hoy: string;                // aria suffixes
  leyendaOcupadas: string; sinDisponibilidad: string; formato: string;
};
type CampoFecha = { id: string; name: string; label: string; error?: string | null;
                    valor?: string; valorInicial?: string };        // controlled or uncontrolled
type Ocupacion = { ocupada(fecha: string): boolean;
                   asegurar?(desde: string, hasta: string): void;   // lazy loading hook
                   estado?: "cargando" | "listo" | "error" };
export function RangoFechas(p: { locale: string; textos: TextosFechas; llegada: CampoFecha; salida: CampoFecha;
  alCambiar?(r: { llegada: string; salida: string }): void; ocupacion?: Ocupacion }): JSX.Element;
export function FechaUnica(p: { locale: string; textos: TextosFechas; campo: CampoFecha;
  alCambiar?(fecha: string): void }): JSX.Element;
```

Both render complete `.fld` cells (label, input, field message through the D-4 helpers) followed by ONE inline calendar region `<div class="fld full cal" role="dialog" aria-modal="false" aria-label>` placed as the next grid row (inside `.fgrid`, `grid-column:1/-1`). Inline, not floating: no z-index, no overlay shadow, works the same at 390 px, and reuses `.fgrid .full`. `RangoFechas` serves InquiryForm (uncontrolled, `valorInicial` = the proposal prefill), BloqueosManager and PropuestaForm (controlled); `FechaUnica` serves `vigente_hasta` (no occupancy).

Range semantics are the D-2 nights `[llegada, salida)` of the admin-panel change: opening from `llegada` selects the arrival then the departure; from `salida` with an arrival set, the departure. In the departure step a day ≤ arrival restarts with a new arrival; days after the first occupied night that follows the arrival are disabled; that first occupied night itself is selectable as departure (check-out morning) and is announced with `soloSalida`. After the departure is chosen the region closes and focus moves to the `salida` input. `borrar` clears both values; `listo` closes. Escape closes and returns focus to the field that opened it; focus leaving both fields and the region closes it.

Month count: two `<table role="grid">` months are rendered; `src/styles/forms.css` hides the second inside `@container cb (max-width:760px)` (the `.cb` container breakpoint already used by `.fgrid`, `styles.css:52`; forms.css names that container `cb`) AND inside `@container cal (max-width:595.98px)`: the region `.cal` is its own inline-size container named `cal`, and two months only fit when every day button can be 40 px wide (2 × 7 × 40 px + the 36 px gap = 596 px of content). The form column of the experience pages (392 px of content at 1440) and of the home form (569 px) therefore show one month at desktop widths; `/reservar` at 1440 (597 px) shows two. The region's side padding is `clamp(16px,2cqw,24px)` for that reason (SR `SR-spec-ambiguity-calendario-columna-estrecha-20261203`, option a). The component reads the visible count from `secondMonth.getClientRects().length` so keyboard movement and the previous/next step always stay inside visible months.

Opening month: the selected date's month, else today's month in `America/Mazatlan` (`todayInMazatlan`, moved to `src/lib/fechas.ts`, D-3).

### D-3. Pure date and grid model: `src/lib/fechas.ts` (extraction, re-exported)

The public bundle must not pull `zod` (no public client component imports it today; `src/lib/validation/{bloqueo,propuesta,solicitud}.ts` all import it). The existing pure helpers `isCalendarDate` (`solicitud.ts:41-45`), `sumarDias`, `nochesDelMes` (`bloqueo.ts:86-97`), `nochesEntre`, `todayInMazatlan` (`propuesta.ts:96,135`) and `mesMas` (`CalendarioMeses.tsx:22-26`) MOVE to `src/lib/fechas.ts` unchanged and are re-exported from their old modules, so no existing import changes. The same file gains the pure grid model the component and unit tests share:

- `semanasDelMes(yyyyMm)` (Monday first, as `CalendarioMeses.tsx:42-43`),
- `moverFoco(fecha, tecla, { shift })` — ArrowLeft/Right ±1 day, ArrowUp/Down ±7, Home/End start/end of the week, PageUp/PageDown ±1 month, Shift+PageUp/PageDown ±1 year (day clamped to the month length),
- `elegir(estado, fecha, ocupada)` — the D-2 selection state machine,
- `habilitada(fecha, estado, ocupada)` — disabled rules for both steps,
- `etiquetaDia(fecha, locale, sufijos)` — `Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" })` plus `ocupada` / `soloSalida` / `hoy` suffixes.

Month and weekday names come from `Intl.DateTimeFormat(locale)` (`es-MX`, `en`, `fr`, `de`; the panel passes `es-MX`), so they follow the page language without dictionary entries.

### D-4. Keyboard and screen-reader model

APG date-picker grid: one roving `tabindex=0` day `<button>` inside each `role="gridcell"`; `aria-selected="true"` on the chosen endpoints and in-range nights; `aria-disabled="true"` (not `disabled`, so it stays discoverable) on occupied / non-selectable days, whose activation is ignored; `aria-current="date"` on today; each day's accessible name from `etiquetaDia`. Enter/Space choose. Tab order inside the region: previous month, next month, the focused day, `borrar`, `listo`. A `role="status"` line inside the region announces the step (`eligeLlegada` / `eligeSalida`) and, once a range is chosen, "{n} noches". Month headings are `<h3 class="disp">` linked to their grid by `aria-labelledby`.

### D-5. Occupied nights: one pure expansion, two data paths

`src/lib/validation/bloqueo.ts` gains `nochesOcupadas(filas, desde, hasta, exclusiones)`: per night `n` of `[desde, hasta)`, occupied when a row covers `n` (`llegada ≤ n < salida`), the row is not excluded by `excluirBloqueoId` or `excluirPropuestaId` (NULL-safe), and it is not an Airbnb `no_disponible` row whose night `n` lies inside the stored range of an excluded block — the per-night reading of the D-7 echo exclusion in `src/db/bloqueos.ts:56-76`. A unit test seeds the real test D1 and asserts, night by night over a fixture month, that `nochesOcupadas` equals `hayEmpalme(db, n, n+1, exclusiones)`, so the SQL predicate and the TS expansion cannot drift.

- **Public:** `GET /api/disponibilidad?desde=YYYY-MM-DD&hasta=YYYY-MM-DD[&propuesta=<slug>]` (presence of `desde` selects this mode; the `llegada/salida` mode is untouched) → `200 {ocupadas: string[]}` sorted, dates only — no origin, note or name (the D-8 privacy rule holds: what is published is exactly what the user decided to show, struck nights). Validation: both calendar dates, `hasta > desde`, span ≤ 400 days, slug `^[A-Za-z0-9_-]{1,64}$`; else `400 {error:"validation", fields}`. Reads `bloqueosEntre(db, desde, hasta)` + `propuestaIdPorSlug`, then `nochesOcupadas`. Same `json()` headers (no-store, noindex). `ApiSuccess` in `src/lib/server/http.ts` gains `{ ocupadas: string[] }`. `InquiryForm` loads the visible window plus five months ahead when the calendar opens, caches by month, passes `prefill.slug` as `propuesta`, and on failure shows `sinDisponibilidad` (nothing struck; the submit pre-check still decides).
- **Panel:** `/panel/calendario`, `/panel/propuestas/nueva` and `/panel/propuestas/<id>/editar` read `bloqueosEntre(db, primerDiaDelMesHace12Meses, "9999-12-31")` server-side and pass `{id, origen, llegada, salida, propuestaId, tipoAirbnb}` rows (no notes) as a prop; the client computes the set with `nochesOcupadas` and the exclusion of the record being edited (`excluirBloqueoId` for a manual block's inline edit, `excluirPropuestaId` for an existing proposal). No new panel route and no `GET` in `panelFetch` are needed.

### D-6. Empty fields with guide text (item 2)

No date field has a default except real data: a stored record being edited, or the proposal being confirmed on `/reservar?propuesta=`. Placeholders: `guiaLlegada` "Elige la fecha de llegada", `guiaSalida` "Elige la fecha de salida", `guiaFecha` "Elige una fecha" (and the panel's `vigente_hasta` uses its own key "Elige hasta qué día vale"). Because the control is a text input, no engine can paint a phantom date: the WebKit project (D-12) asserts `inputValue() === ""` and the visible placeholder.

### D-7. One form-error mechanism (`src/components/forms/ErroresFormulario.tsx` + `src/lib/foco.ts`)

- `src/lib/foco.ts` (pure DOM helpers): `ordenarPorDocumento(ids)` (by `compareDocumentPosition`, so "first" is the first on screen, not the first object key as in `InquiryForm.tsx:178`); `enfocarCampo(id)` — `el.scrollIntoView({ block: "center", behavior: reduce ? "instant" : "smooth" })` then `el.focus({ preventScroll: true })`, where `reduce = matchMedia("(prefers-reduced-motion: reduce)").matches`. `"instant"` is mandatory: `"auto"` would inherit `html{scroll-behavior:smooth}`.
- `propsCampo(id, error, describedBy?)` → `{ "aria-invalid": true, "aria-describedby": "<id>-error [describedBy]" }` when invalid.
- `<MensajeCampo id mensaje />` → `<p id="<id>-error" class="mono fld-msg">` — NO `role="alert"` any more (the summary is the only alert, so a screen reader hears one announcement, not N+1).
- `<ResumenErrores campos={[{id, etiqueta, codigo}]} aviso={string|null} textos />` renders, only when there is something to say, ONE `<div role="alert" data-form-errors>` above the submit row: the non-field warning `<p data-form-error>` (keeps today's selector and text) and/or the summary line `<p data-resumen>` — `faltanUno` / `faltanVarios` ("Falta 1 dato:" / "Faltan {n} datos:") when every code is `required`, else `revisarUno` / `revisarVarios` ("Revisa 1 dato:" / "Revisa {n} datos:") — followed by inline links `<a href="#<id>" data-error-link>` with the field labels in document order, comma separated. A link click calls `enfocarCampo`.
- `useEnfocarPrimerError(campos, intento)` focuses the first invalid field after each failed submit (`intento` increments per submit so a repeated failure refocuses).
- Non-field warnings (`comun.sesionCaducada`, `comun.errorRed`, `comun.rechazo`, `form.errors.generic`, `propuestas.form.errors.generic`, the row-action alerts of `PropuestaActions` / `ResenasManager` / `BloqueosManager` / `CalendarioAirbnb`) all render through `<AvisoFormulario texto />` (same `role="alert"`, `data-form-error`, error colour) — one look for every warning.

Every listed form adopts it: InquiryForm H/R/X (client constraint errors, `no_disponible`, server 400 fields, generic failure), PropuestaForm (server 400 fields incl. `vigente_hasta`, itinerary and concept rows, generic), BloqueosManager create and inline edit, ResenasManager review form and each translation editor, AirbnbForm, CalendarioAirbnb import-URL form, EstadoForm, and the action alerts of PropuestaActions.

### D-8. EstadoForm through the shared mechanism

`EstadoForm` becomes a client component that keeps `method="post" action=…` (no-JS path unchanged) and, with JS, sends the same `application/x-www-form-urlencoded` body through `enviarPanel(path, { formulario })`. `panelFetch.ts` `enviarPanel` gains the `formulario?: URLSearchParams` option and sends `Accept: application/json` on every call (harmless to the JSON routes). `handleEstadoPost` (`src/lib/server/panel-solicitudes.ts`) answers `200 {id, estado}` instead of `303` when `Accept` includes `application/json`; every other branch is unchanged. Success shows `role="status"` `detail.estadoGuardado` and `router.refresh()`; failures show `<AvisoFormulario texto={textoFallo(motivo)} />`. Alternative (follow the 303): an Access redirect would then surface as a CORS `TypeError`, indistinguishable from a network error — the reason `enviarPanel` uses `redirect:"manual"` (`panelFetch.ts:1-10`).

### D-9. Styles: `src/styles/forms.css`, after `styles.css`, imported where `font-map.css` is

RD-1 keeps `styles.css` byte-identical. The new sheet is imported by `src/app/[lang]/layout.tsx` and `src/app/panel/layout.tsx` next to `@/styles/font-map.css`, whose precedence group follows `styles.css` (`src/app/layout.tsx:5-8`), so equal-specificity rules here win. Contents:

- Tokens: `.cb{--cb-error:#9A3B26}` and `.dark{--cb-error:#E39A7F}`. Contrast: `#9A3B26` 6.18:1 on `#F6F1EB`, 4.76:1 on the home `#reservar` sand `#E7D2C3`; `#E39A7F` 6.41:1 on `#2A2829`, 5.33:1 on agua `#22393F`, 5.12:1 on tierra `#4A3328` — all ≥ 4.5:1.
- Invalid: `.fld input[aria-invalid="true"], .fld textarea[aria-invalid="true"], .fld select[aria-invalid="true"]{border-bottom-color:var(--cb-error)}` (0,2,1 — beats `.dark .fld input` by order) and `.fld .fld-msg, [data-form-errors], [data-form-error]{color:var(--cb-error)}`. No background, no icon.
- Focus (item 5 "estado de foco claro … igual que los campos de una línea", and the `.dark` gap of fact 30): `.fld input:focus, .fld textarea:focus, .fld select:focus{border-bottom-color:currentColor; box-shadow:inset 0 -1px 0 currentColor}` — a 2 px line in the text colour (charcoal on light, ivory in `.dark`), no layout shift; invalid fields keep `--cb-error` on focus.
- Textarea (D-11): `.fld textarea{min-height:48.8px;max-height:309px;resize:none;overflow-y:hidden}` (one line at rest, the date field's 48.8 px; approved 2026-12-03 in place of the original 96 px / three lines, which read as an empty gap; 12 lines = 309 px), `.fld textarea[data-al-maximo]{overflow-y:auto}`, `.fld textarea::placeholder{color:rgba(42,40,41,.45)}` (inside `.dark` the existing `.55` ivory rule stays).
- Date field: `.fld input[data-campo-fecha]{min-height:48.8px;cursor:pointer}` — the native control's rendered height in Chromium (48.797 px; `styles.css:159` sets only its 47 px minimum, and the parity baselines hold the rendered height). Corrected in G4 (RCA `.architect-team/rca/cb3form-fecha-altura-20261203.json`); the first draft said 47 px.
- Calendar region `.cal`: 1 px `rgba(42,40,41,.35)` border (ivory `.4` in `.dark`), transparent background (inherits the section colour), no radius beyond 3 px, no shadow; padding `22px clamp(16px,2cqw,24px) 20px`; months `display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:36px` and one column under the `.cb` 760 px container query or when the region's own content is narrower than 596 px (`@container cal (max-width:595.98px)`, so a day is never narrower than 40 px); day buttons `.mono` 13 px, min 40 × 40 px (min 44 px tall under 760 px); weekday headers `.mono` at `#5D4A50` (ivory `.7` in `.dark`); month titles Josefin Sans 300 via `.disp`; endpoints charcoal fill / ivory text (inverse in `.dark`); in-range nights `rgba(42,40,41,.08)` (`rgba(246,241,235,.14)` in `.dark`), visible on both ivory and sand; occupied `text-decoration:line-through; opacity:.45; cursor:not-allowed`; today underlined 1 px; focus ring = the site's `:focus-visible` outline (1 px currentColor). Previous/next/borrar/listo are text buttons in the `.lnk` style (no arrow icons, P-04). Colour transitions only, removed under reduced motion by the existing rule.

### D-10. Appearance scope (appearance_mode = propose)

In mandate (confirmed by the user): the picker and its look, empty fields with guide text, the error colours and summary, the textarea behaviour and its faint guide text, and the focus line needed for "clear focus state like single-line fields" on every field type (which also repairs the invisible `.dark` focus, fact 30). Recorded as proposals only, NOT implemented, in `.architect-team/appearance-proposals/cb3form-20261203063303.json` (status `recorded`): (P1) show the chosen date in a localized long form ("mié 10 mar 2027") instead of ISO inside the field; (P2) disable past dates in the public picker; (P3) a "Elegir fechas" text trigger next to the date fields for discoverability; (P4) apply the faint placeholder tone to single-line inputs too. The final report lists them imperatively.

Decision of 2026-12-03 (after before/after captures): P1, P2 and P4 approved and implemented (P1 as a long-form overlay `.cf-largo` drawn over the field while the input keeps its ISO value, transparent beneath; `fechaLarga` in `src/lib/fechas.ts`; P2 as `RangoFechas desdeHoy`, set only by the public InquiryForm; P4 as `.fld input::placeholder`); P3 declined. The textarea rest height changed from 96 px to one line (48.8 px), see D-11. Tests: `tests/e2e/form-apariencia.spec.ts`.

### D-11. Auto-growing textarea (`src/components/forms/AreaTexto.tsx`)

`AreaTexto` = `<textarea rows={3}>` with all native props passed through plus `maxFilas` (default 12). On mount, on every `input` and when a controlled `value` changes, it sets `height:auto` then `height = min(scrollHeight, maxHeight)`, toggling `data-al-maximo` when capped (then the box scrolls). It merges `propsCampo` for errors. Used for every textarea: InquiryForm `mensaje` (H/R/X), PropuestaForm `incluye`, `no_incluye`, `itinerario.<k>.texto`, ResenasManager review `texto` and each translation, BloqueosManager `nota`. Guide texts: public forms keep their existing `placeholderMensaje*` keys; panel keys added in `panel.json` (itinerary "Llegada, check-in y cena en la terraza…" — the user's own example —, incluye, no incluye, review text, translation, block note). Guides describe what to write; they never state facts about the house (P-02).

### D-12. Test strategy (P-07: real Worker on :8787, real local D1, Turnstile test keys)

- Unit (vitest, node): `tests/unit/fechas.test.ts` (moved helpers unchanged, `moverFoco` for every key incl. month-end clamping and leap years, `elegir` / `habilitada` incl. the check-out-on-occupied rule), `tests/unit/noches-ocupadas.test.ts` (D-5 parity against `hayEmpalme` on the test D1, both exclusions, echo), `tests/unit/disponibilidad.test.ts` (nights mode: 200 body, 400 matrix, span cap, slug exclusion, old mode unchanged), `tests/unit/panel-fetch.test.ts` (`formulario` body + `Accept` header), `tests/unit/panel-data.test.ts` (`handleEstadoPost` JSON 200 vs 303).
- Playwright user flows: every frontend requirement names its route, login state (public: none; panel: `ACCESS_DEV_BYPASS=1` with `SITE_ENV=development` on :8787 — no login step; the expired-session case reads :8788 prod-sim as `panel-calendario.spec.ts` already does), selectors, inputs and visible assertions in `specs/`. Month windows: `form-fechas-publico.spec.ts` owns 2032-04, `panel-formularios.spec.ts` owns 2032-05 (free at baseline); `api-disponibilidad.spec.ts` keeps 2031-11. Each spec seeds and deletes only its own rows.
- Fault injection only where a real failure cannot be produced locally, as the admin-panel run did: `page.route(..., r => r.abort())` for the network-failure warning and the availability-load failure (an abort, never a fabricated success body).
- WebKit: a `webkit` project (`devices["Desktop Safari"]`, `testDir: tests/e2e/webkit`, excluded from `e2e` by `testIgnore`) with one read-only spec; the task runs `npx playwright install webkit` first. If the WebKit browser cannot be installed in the environment, the same assertions run in Chromium and the run reports the WebKit check as not executed — never as passed.
- Visual parity: baselines are captured only from the static site and never regenerated (`playwright.config.ts` `updateSnapshots:"none"`, `tests/visual/pages.ts` RD-33). No baseline file changes. Following the RD-46 precedent (`tests/visual/parity.spec.ts:13-17`), the comparison masks exactly the date inputs (`input[data-campo-fecha]`) and the textareas of `form.fgrid` on `inicio`, `agua`, `tierra`, `reservar` (12 shots); `gracias` and `propuesta` are untouched. The mask is a style rule beside the RD-46 one that makes their text and guide text transparent and keeps the box and its 1 px line (a `toHaveScreenshot` `mask` paints magenta, which the unmasked baselines count as different pixels), so a size regression still shifts the page and fails. The new states (calendar open, error summary, grown textarea, focus line) are asserted positively in e2e by computed style, and screenshots of them are attached to the run's evidence for the owner (`.architect-team/visual-fidelity/cb3form/`), which is the re-approval path for in-mandate looks.
- `tests/e2e/no-hardcoded-text.spec.ts` keeps its PAGES and gains one step that opens the calendar on `/en/reservar` and triggers the error summary before scanning, so the new strings are scanned in English.
- `tests/e2e/a11y.spec.ts` gains axe scans of: the calendar open on `/es/reservar` and `/en/experiencias/agua` (dark), the summary state on `/es/reservar`, the panel proposal form with the summary, and the open calendar in the panel.

### D-13. Ordering and parallel groups

Layer per requirement: the picker, errors and textarea are `frontend`; the occupied-nights endpoint and `nochesOcupadas` are `backend`; the request-status JSON answer is `both`. Ordering decision: **sequence the backend first inside G1** — the two server additions are small, their contracts are fixed above, and G2/G3 cannot be accepted without them; no `missing-api-for-frontend-element` SR is expected. Groups: G1 (foundation, alone) → G2 (public) ∥ G3 (panel) → G4 (integration, a11y, parity, docs). File scopes are disjoint (tasks.md lists each task's files); i18n files, the stylesheet and both layouts belong to G1 only; `playwright.config.ts`, the WebKit spec (it checks a public and a panel page, so it needs G2 and G3) and the cross-cutting specs belong to G4 only.

## Risks / Trade-offs

- [Typed dates bypass the disabled nights] → Public: the existing pre-check and the server step still refuse occupied ranges (`no_disponible`). Panel: blocks keep today's overlap-with-warning behaviour; proposals are refused server-side by item 6 in run 2. Documented as a non-goal.
- [Exposing occupied nights publicly] → Dates only, no origin/notes/names, as the user decided; span capped at 400 days; `no-store`.
- [Per-night echo exclusion differs from the range query for partial overlaps] → Intended for display; the parity unit test pins the per-night behaviour to `hayEmpalme` on one-night ranges; the range pre-check stays authoritative.
- [`aria-disabled` days are still focusable] → Required for discoverability; activation is ignored and the name says "ocupada".
- [Removing `role="alert"` from field messages changes existing assertions] → Only row/non-field alerts are asserted with `getByRole("alert")` today (`panel-calendario.spec.ts:403,428`, `propuesta-create.spec.ts:372`, `propuesta-confirmada.spec.ts:150`, `estado-publico/resenas.spec.ts:207,310`); those stay `role="alert"` through `AvisoFormulario`.
- [EstadoForm no longer reloads] → `panel-flow.spec.ts` is updated in G3 to assert the status text and the refreshed value.
- [WebKit browser download in CI] → One-time `npx playwright install webkit`; documented in README test section by G4.
- [Parity masks could hide a regression inside a masked control] → The masked controls are asserted positively by computed style (height 48.8 px date field equal to a native date control in the same cell, 48.8 px textarea at rest, line colour) in G2 specs.

## Migration Plan

No data migration. Deploy is the normal OpenNext build; the `/api/disponibilidad` nights mode and the estado JSON answer are additive and backward compatible. Rollback: revert the change; no stored data depends on it.

## Open Questions

None blocking. The four appearance proposals of D-10 await the owner and do not gate this run.

## Reuse Decisions

No new dependency. Rungs follow P-R1..P-R4 (extend > compose > reuse > build-new); sources are `docs/CODEBASE_MAP.md` Part A entries unless noted.

| # | Module / file | Rung | Existing source cited | Rejected rungs (why) |
|---|---|---|---|---|
| RD-F1 | `src/lib/fechas.ts` (moved `isCalendarDate`, `sumarDias`, `nochesDelMes`, `nochesEntre`, `todayInMazatlan`, `mesMas` + new grid model) | extend (extraction; old modules re-export) | A3 validation row (`isCalendarDate` solicitud.ts), A0 :47 `bloqueo.ts` "range helpers", A0 :40 `CalendarioMeses` | extend `bloqueo.ts` in place: it imports `zod`, which the public bundle must not load; build-new duplicates: two copies of date arithmetic would drift |
| RD-F2 | `src/components/forms/SelectorFechas.tsx` (`RangoFechas`, `FechaUnica`) | build-new (composing RD-F1, `.fld`/`.fgrid`/`.mono`/`.disp`/`.lnk` classes) | A0 :40 `CalendarioMeses` (month grid, Monday first, `data-fecha`); A3 `src/components/site/*` islands "receive their strings as props" | extend `CalendarioMeses`: a server component rendering three static months with `Link` navigation and panel-only strings (`panel.json` import at its top would ship panel copy to the public bundle), no selection, focus or keyboard; reuse a library (react-day-picker etc.): adds a dependency the brief forbids and restyling it to the 1 px editorial look costs more than the ~250-line grid; native input: is the problem being solved |
| RD-F3 | `src/components/forms/ErroresFormulario.tsx` (`MensajeCampo`, `ResumenErrores`, `AvisoFormulario`, `useEnfocarPrimerError`, `propsCampo`) | build-new (generalising existing pieces) | `InquiryForm.tsx` `Field`/`useInvalid` (:40-60, A3 InquiryForm row), `BloqueosManager.tsx` `fallo`/`Alerta` (:24-43), `panelFetch.ts` `textoFallo` (A0 :86) | extend `InquiryForm`'s private `Field`: it is bound to its context and public dictionary; reuse per-form copies: the item explicitly asks for one shared mechanism across seven forms |
| RD-F4 | `src/lib/foco.ts` (`ordenarPorDocumento`, `enfocarCampo`) | build-new (tiny pure DOM helper) | `useReveal.tsx` reduced-motion handling (A3 site islands) as the motion convention; `styles.css:152,165` | put it inside RD-F3: it is also called by the summary links and the picker's focus return, and is unit-testable apart |
| RD-F5 | `src/components/forms/AreaTexto.tsx` | build-new | `InquiryForm.tsx` `TextArea` (:66-68); `.fld textarea` (`styles.css:43-44`) | CSS `field-sizing:content` alone: unsupported in the Safari versions the owner uses, and cannot set the scrolling state; extend `InquiryForm`'s `TextArea`: private to the public form |
| RD-F6 | `src/styles/forms.css` | build-new (cascade-after-styles composition) | RD-1 (`src/app/layout.tsx:5-8,16`; admin-panel design RD-1 row); `src/styles/font-map.css` import pattern in both layouts | extend `styles.css`: breaks RD-1 byte identity; extend `font-map.css`: unrelated concern (fonts); inline styles per component: cannot express `:focus`, `::placeholder` or container queries |
| RD-F7 | `src/lib/validation/bloqueo.ts` `nochesOcupadas` | extend | A0 :47 `bloqueo.ts` (`seEmpalman`, `nochesDelMes`, range helpers); `src/db/bloqueos.ts` `predicadoEmpalme` D-7 semantics | a SQL "nights" query: SQLite has no date series without a recursive CTE, and the panel needs the same expansion client-side |
| RD-F8 | `src/lib/server/disponibilidad.ts` nights mode + `http.ts` `ApiSuccess` | extend | A0 :68,:80 (`handleDisponibilidad`, slug rule), :85 (`ApiSuccess` widened before) ; `bloqueosEntre`, `propuestaIdPorSlug` (A0 :42) composed | a new public route: duplicates validation, headers and the slug exclusion of the existing one |
| RD-F9 | Panel pages `calendario/page.tsx`, `propuestas/nueva/page.tsx`, `propuestas/[id]/editar/page.tsx` read rows for the picker | extend | ROUTE_MAP :92 panel page skeleton (`requirePanelAccess` → `getCloudflareContext` → `panelDb`); `bloqueosEntre` reused as-is | a panel GET route + `panelFetch` GET: `preamble` refuses a same-origin GET without `Origin` (`http.ts` `sameOrigin`), so it would need a second guard path |
| RD-F10 | `panelFetch.ts` `formulario` option + `Accept` header; `panel-solicitudes.ts` `handleEstadoPost` JSON answer; `EstadoForm.tsx` client | extend | A0 :86 `enviarPanel` ("every panel action"); ROUTE_MAP :101 EstadoForm 303 contract; A3 `panel-solicitudes.ts` core | build-new fetch for one form: a second send path would re-introduce the Access-redirect misclassification `panelFetch` exists to prevent |
| RD-F11 | `InquiryForm.tsx`, `PropuestaForm.tsx`, `BloqueosManager.tsx`, `ResenasManager.tsx`, `AirbnbForm.tsx`, `CalendarioAirbnb.tsx`, `PropuestaActions.tsx` | extend (compose RD-F2/F3/F5) | A0 :40, A3 site/panel component rows | rewrite: the forms' submit pipelines (Turnstile, pre-check, enviarPanel) are correct and stay |
| RD-F12 | i18n keys (`form.fechas`, `form.resumen` in es/en/fr/de; `comun.fechas`, `comun.resumen`, textarea guides, `detail.estadoGuardado` in panel.json) | extend | A3 `src/i18n/dictionary.ts` + `*.json` (identical key sets enforced by `tests/unit/i18n-keys.test.ts`), `panel.json` (Spanish only) | — |
| RD-F13 | `playwright.config.ts` `webkit` project + `tests/e2e/webkit/` | extend | A2 package scripts (`test:e2e`), existing per-project `testDir` pattern (`calendario-global`, `estado-publico`) | a separate config file: two configs would start two web servers |
| RD-F14 | New specs `form-fechas-publico`, `form-errores-publico`, `panel-formularios`, `webkit/fecha-vacia`; unit `fechas`, `noches-ocupadas`, `estilos` (styles.css byte identity and forms.css rules, task 1.3), `foco` (focus helpers and the shared error components, task 1.5) | build-new test files (composing `tests/e2e/integration/support` `queryLocal`/`queryProdSim`, `AxeBuilder`) | `tests/e2e/integration/support` (used by `panel-calendario.spec.ts:9`), `tests/unit/setup/d1.ts` | extending existing specs only: they own other month windows and features; the new flows need their own windows |
