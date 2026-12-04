## Context

Run `cb4prop-20261204033625`, items 4, 6, 7 and 9 of `requirements-ajustes/PENDIENTES.md`, with the user's confirmed decisions in `.architect-team/refined-prompts/cb4prop-20261204033625-propuesta.md`. Baseline HEAD `d65409d` (run 1, change `ajustes-formularios-fechas`, merged). Every design choice with real alternatives is also logged for the owner, in Spanish, in `.architect-team/decisions-log/cb4prop-20261204033625.md` (entries D-3 onward).

Current state (read at baseline):

- Validation `src/lib/validation/propuesta.ts`: `itinerario` is `z.array(...).min(1, "required")` with `titulo` AND `texto` required per day; `incluye` / `no_incluye` are `text(4000)` (required). `PropuestaData` has no deposit fields.
- Storage `src/db/schema.ts` `propuestas`: `itinerario` JSON nullable, `incluye` / `no_incluye` text nullable, no deposit column. Migrations `0000`, `0001` (drizzle-kit, applied by wrangler; the unit harness `tests/unit/setup/d1.ts` and the Playwright webServer both run `wrangler d1 migrations apply`). `tests/unit/migracion-0001.test.ts` is the precedent for "a migration is safe on a database that already holds rows".
- `src/db/propuestas.ts`: `contentOf` (create / update) and `duplicatePropuesta` list every content column explicitly.
- Panel form `src/components/panel/PropuestaForm.tsx`: `EMPTY_PROPUESTA.itinerario = [{titulo:"",texto:""}]`, `fromStored` falls back to that one empty day, "Quitar día" only renders with 2+ days. Server 400 `fields` → `ResumenErrores` + `useEnfocarPrimerError` + `MensajeCampo` (run-1 mechanism, `src/components/forms/ErroresFormulario.tsx`); the date range is `RangoFechas` with occupied nights struck (`ocupacionDeFilas`, own block excluded); `vigente_hasta` is `FechaUnica`.
- Occupancy: one table `bloqueos` (manual / airbnb / propuesta), `hayEmpalme` / `predicadoEmpalme` (SQL, D-7 exclusions incl. the Airbnb echo), `bloqueosEntre`, and the per-night TS twin `nochesOcupadas(filas, desde, hasta, ex)` in `src/lib/validation/bloqueo.ts`, pinned to `hayEmpalme` by `tests/unit/noches-ocupadas.test.ts`. `src/lib/server/disponibilidad.ts` composes them for `GET /api/disponibilidad`. NO proposal write checks occupancy today: `handlePropuestaCreate` / `Update` (`src/lib/server/panel-propuestas.ts`) only validate; `setConfirmada` upserts the block without a check; `setActiva` neither.
- "Send": the panel has no e-mail send for proposals. A proposal reaches the guest through its public link, handed out by Guardar (`data-propuesta-url` + Copiar), re-published by "Reactivar" (`PropuestaRowActions`), and turned into a booking by "Confirmar reserva" (`ConfirmarReserva`). Duplicar creates the copy and immediately opens its edit form.
- Public page `src/app/[lang]/p/[slug]/page.tsx`: three coloured `Section`s (ivory header with the `agua-buzo.jpg` hero `<figure>`, a `#DCE4E3` itinerary section, a dark `#2E4A53` prices section with incluye / no incluye and the "Confirmar propuesta" / WhatsApp buttons), site `Header variant="minimal"` and `Footer`. NULL content columns render the static template's `[placeholders]` (P-02), which is how the parity fixture `tests/visual/fixtures/propuesta.sql` reproduces `propuesta-privada.html`; the `propuesta` page is one of the six pages of the static-site visual parity matrix (`tests/visual/pages.ts`, 3 viewports, `updateSnapshots: "none"`). `styles.css` already has `@media print{.hdr,.cb > footer,.btn{display:none!important}.sec{background:none!important}}` and the `.meta` / `.day` / `.price` classes. `money()` (SR-ED-02 grouping) is private to the page.
- Tests pinned to the old behaviour: `tests/unit/propuestas-data.test.ts:95-96` (empty itinerary refused); every e2e flow that fills "título del día 1" on a NEW proposal (`panel-formularios.spec.ts:192,223,239`, `propuesta-create.spec.ts:229,290` and the `Agregar día` loops at `:67,:330`, `propuesta-confirmada.spec.ts:72`, `a11y.spec.ts:140`, integration journeys b and c); `panel-formularios.spec.ts:314-328` uses a missing `incluye` as its invalid field; `propuesta-public.spec.ts` and `shell.spec.ts:261` read the page; `lang-switch.spec.ts:46,59`, `privacy.spec.ts:57`, `seo.spec.ts:52`, `no-hardcoded-text.spec.ts:35,73` (scans only `header, footer, [data-menu]` on `/en/p/…`) and `a11y.spec.ts:29` visit the parity fixture page.

Constraints: P-R1..P-R4, P-01..P-07, appearance mode `propose`, no new dependency, `styles.css` byte-identical (RD-1), logo never modified (P-06), Opus-only agents, nothing under `.architect-team/` deleted.

Source requirement ids used by `coverage-map.json`: `PEND-4` itinerary optional in validation (title still required on an added day); `PEND-4.a` panel starts with zero days + "Agregar día"; `PEND-4.b` the last day can be removed; `PEND-4.c` incluye / no incluye optional; `PEND-4.d` public page hides empty sections without headings or gaps; `PEND-4.e` existing proposals, duplication and tests that assume ≥ 1 day; `PEND-6` server-side block on save and send; `PEND-6.a` same availability logic, own confirmed range excluded; `PEND-6.b` error says which nights, against what, and how to free them; `PEND-6.c` shown through the run-1 mechanism on the date field; `PEND-7` PDF-like page, no hero photo on any proposal; `PEND-7.a` ivory, logo unmodified, Josefin + Courier, 1 px lines; `PEND-7.b` section order; `PEND-7.c` reserved payment slot that renders nothing; `PEND-7.d` `@media print`; `PEND-7.e` "Descargar PDF" link; `PEND-7.f` all text via i18n es/en/fr/de; `PEND-9` anticipo control (quick 30 / 50 / 100 % + free percentage, editorial, no slider); `PEND-9.a` live line; `PEND-9.b` optional saldo date with `FechaUnica`; `PEND-9.c` new D1 migration, existing rows 50 % / no date; `PEND-9.d` default 50 % per proposal, duplicate copies it; `PEND-9.e` public page shows anticipo now, saldo and its date; `PEND-X.gate` appearance approval before the item-7 and item-9 groups close; `PEND-X.i18n` every new string in the dictionaries; `PEND-X.decisiones` every design choice logged for the owner.

## Goals / Non-Goals

**Goals:**
- One occupancy rule for every proposal write that publishes or books dates, reusing the occupancy model and its exclusions; a refusal the owner can act on.
- A printable proposal document whose every displayed value is bound to the stored row (no sample data), with the payment slot reserved for Run 4.
- A deposit percentage stored per proposal, edited with an editorial control, rendered identically (same rounding) in the panel and on the public page.
- Existing proposals, duplicates and links keep working without a data rewrite.

**Non-Goals:**
- Item 8 (Stripe link, bank transfer) — only the empty slot `PropuestaFormaPago` exists; it renders nothing.
- A server-generated PDF (the browser's print-to-PDF is the mechanism the user chose).
- A deposit AMOUNT mode (the user chose percentage only this run).
- Checking Duplicar (D-6), or refusing manual blocks / Airbnb imports that later overlap an unconfirmed proposal.
- Changing the site chrome of the proposal page on screen, the "unavailable" screen, or the OG image.

## Decisions

### D-1. Optional itinerary, incluye, no incluye (item 4)

- `parsePropuesta`: `itinerario` = `z.array(dia).max(60, "too_long")` with `null` / absent → `[]`; each day `titulo: text(200)` (required — "los días que sí se agreguen pueden seguir pidiendo título"), `texto` optional (trimmed, `""` allowed, max 4000). `incluye` / `no_incluye` optional (max 4000) → `PropuestaData.incluye: string | null` (`""` after trim → `null`). Error codes unchanged.
- Storage: `itinerario` stored as `[]` when empty, `incluye` / `no_incluye` stored `NULL` when empty. Readers treat `NULL`, `[]`, `""` and whitespace-only the same: "empty".
- Panel: `EMPTY_PROPUESTA.itinerario = []`; `fromStored` maps `null` / `[]` to `[]` (no phantom day). "Quitar día {n}" renders on every day, including the only one. After "Agregar día" focus moves to the new day's title input (`#p-itinerario-<k>-titulo`); after "Quitar día" focus moves to the "Agregar día" button. With zero days the fieldset shows only its legend "itinerario" and the button.
- Public page: the itinerary section, the incluye block and the no-incluye block render only when non-empty; when both incluye and no incluye are empty the whole section (heading included) is absent. A day's text paragraph is omitted when its text is empty. A NULL itinerary no longer falls back to the template days; the remaining NULL fallbacks (fechas, personas, noches, vigencia, conceptos, total) keep their bracketed `[placeholders]` (P-02).
- Existing data: rows with ≥ 1 day are untouched; `NULL` / `[]` rows open with zero days and render without the section. Duplicar copies them as stored.

### D-2. Deposit columns and migration (item 9)

- `propuestas.anticipo_pct INTEGER NOT NULL DEFAULT 50` and `propuestas.saldo_fecha TEXT` (ISO date, NULL = no due date). No DB CHECK: drizzle-kit renders a new table-level `check()` as a table rebuild (`__new_propuestas` copy), which is not additive; the range 1..100 is enforced by `parsePropuesta`, the only writer.
- `npm run db:generate -- --name propuesta_anticipo` → `migrations/0002_propuesta_anticipo.sql` + `migrations/meta/0002_snapshot.json` + `_journal.json` entry. The task MUST verify the SQL is exactly two statements: ``ALTER TABLE `propuestas` ADD `anticipo_pct` integer DEFAULT 50 NOT NULL;`` and ``ALTER TABLE `propuestas` ADD `saldo_fecha` text;`` — anything else (rebuild, DROP) is stop-and-report.
- Existing rows read 50 / NULL through the DEFAULT. `tests/unit/migracion-0002.test.ts` proves it on an unmigrated D1 holding 0000 + 0001 rows.
- Deploy order: `npx wrangler d1 migrations apply DB --remote --env preview`, then `npm run deploy:preview`. The old Worker ignores the new columns, so applying first is safe; deploying first would fail on the missing columns.

### D-3. Deposit validation and the amounts rule (item 9)

- Payload `anticipo_pct`: number or numeric string, integer 1..100; absent / `null` / `""` → 50 (API callers keep working); fraction or non-number → `invalid`; outside 1..100 → `out_of_range`. `saldo_fecha`: absent / `null` / `""` → `null`; else `isCalendarDate` or `invalid`; when `anticipo_pct = 100` it is stored `null` (no saldo, no due date; the form hides the field). No ordering rule against `llegada` / `vigente_hasta` (the user asked for none).
- `PropuestaData` gains `anticipo_pct: number`, `saldo_fecha: string | null`; `contentOf` and `duplicatePropuesta` copy both.
- One pure function in `src/lib/validation/propuesta.ts`: `montosAnticipo(total: Monto, pct: number): { anticipo: Monto; saldo: Monto }` with `anticipo.monto = Math.floor((total.monto * pct + 50) / 100)` (integer centavos, half-up; exact integer arithmetic) and `saldo.monto = total.monto - anticipo.monto` (the two always add up to the total), same `moneda`. Panel live line and public page both call it.
- Formatting: the page's private `money()` moves to `src/i18n/config.ts` as `formatoMonto(m, idioma)` (same locales es-MX / en-US / fr-FR / de-DE, same "$ 10,000 MXN" output, two decimals only with centavos), used by the page and by the panel (`es`).

### D-4. The anticipo control (item 9, appearance `propose`)

Inside `PropuestaForm`, a fieldset `[data-anticipo]` directly after the total row (the amounts derive from it), legend "anticipo":

- Three text buttons `30 %`, `50 %`, `100 %` (`<button type="button" aria-pressed>` inside a `role="group"` labelled "porcentaje de anticipo"), Courier 13 px, no box: the pressed one charcoal with a 1 px underline, the others `#5D4A50`; focus = the site `:focus-visible` outline. No slider, icons, fill or shadow (P-04).
- A small field `#p-anticipo_pct` (label "anticipo (%)", `type="text" inputMode="numeric"`, ≈ 6ch, the `.fld` 1 px line) holding the current percentage; a quick button sets it, typing presses the matching quick button when equal and none otherwise. It is the field the server error `anticipo_pct` maps to (summary link + focus).
- `FechaUnica` `#p-saldo_fecha` "fecha límite del saldo" (guide "Opcional · hasta cuándo se paga el saldo"), hidden at 100 %; "Borrar" leaves no date.
- Live line `<p class="mono" data-anticipo-linea aria-live="polite">`: with a computable total (the `total` field or the conceptos sum) → "Anticipo $ 5,000 MXN · Saldo $ 5,000 MXN" + " · fecha límite del saldo <fecha>" when a date is set; at 100 % → "Anticipo $ 10,000 MXN · sin saldo"; with no computable total → "Anticipo {n} % del total" (no invented amount). An out-of-range or non-integer entry keeps the line of the last valid value; the server decides on submit.
- Styles: rules scoped under `[data-anticipo]` appended to `src/styles/forms.css`.
- New proposals start at 50; an edited proposal shows its stored value.

### D-5. Occupancy refusal: where the check lives (item 6)

- Pure, in `src/lib/validation/bloqueo.ts` (next to its twin `nochesOcupadas`): `choquesDeNoches(filas, desde, hasta, ex): Choque[]` — the same per-night rule and exclusions as `nochesOcupadas`, grouped into one `Choque` per counted row and maximal run of consecutive nights `{ origen, tipoAirbnb, propuestaId, primera, ultima, noches }` (`primera` / `ultima` = first / last occupied NIGHT, inclusive), sorted by `primera`, then origin. Invariant (unit-tested): the union of the choques' nights equals `nochesOcupadas` for the same inputs.
- Server, in `src/lib/server/disponibilidad.ts` (the module that already composes the occupancy model): `choquesDePropuesta(db, {llegada, salida}, excluirPropuestaId?)` = `bloqueosEntre` → `aFilaOcupacion` → `choquesDeNoches` → for `origen = "propuesta"`, one `SELECT id, grupo FROM propuestas WHERE id IN (…)` adds `propuesta: { id, grupo }`. No new SQL predicate; a unit test asserts `choquesDePropuesta(...).length > 0` iff `hayEmpalme(...)` on seeded fixtures (both exclusions, echo).
- Callers in `src/lib/server/panel-propuestas.ts`, each AFTER a successful parse / id check and BEFORE the write:
  - `handlePropuestaCreate` — no exclusion;
  - `handlePropuestaUpdate` — `excluirPropuestaId = id`;
  - `handlePropuestaConfirmada` with `confirmada: true` — stored `fechas` (NULL → the existing `sin_fechas` 400), `excluirPropuestaId = id`; unconfirm never checked;
  - `handlePropuestaActiva` with `activa: true` — stored `fechas` (NULL → no check), `excluirPropuestaId = id`; deactivation never checked.
- Validation order is kept: an invalid body still answers 400 with its fields; only a valid proposal reaches the occupancy check. Check and write are two D1 calls (no interactive transactions on D1).

### D-6. Occupancy refusal: contract and display (item 6)

- Response: `409 {"error":"ocupada","fields":{"llegada":"ocupada"},"choques":[{"origen":"manual"|"airbnb"|"propuesta","tipoAirbnb":"reserva"|"no_disponible"|null,"primera":"YYYY-MM-DD","ultima":"YYYY-MM-DD","noches":n,"propuesta":{"id":n,"grupo":string|null}|null}]}` for create / update; for confirm and reactivate the field key is `fechas` (no date field there). No note, uid or guest data leaves the server.
- Text: pure `textoChoques(choques, textos, locale)` in `src/lib/validation/bloqueo.ts`, one sentence per choque from `panel.json` `propuestas.choques` — "la noche del {fecha}" / "las noches del {primera} al {ultima}" (`fechaLarga`, es-MX) — plus how to free them:
  - manual: "… tienen un bloqueo manual. Para liberarlas, quita o acorta ese bloqueo en Calendario.";
  - airbnb: "… están ocupadas en Airbnb. Para liberarlas, ábrelas en el calendario de Airbnb y sincroniza en Calendario.";
  - propuesta: "… son de la propuesta confirmada #{folio} ({grupo}). Para liberarlas, quita su confirmación en esa propuesta." (grupo NULL → `sinGrupo`; the folio is the proposal id).
  Guidance is panel copy only; it states no fact about the house (P-02).
- Display (run-1 mechanism, no new error component):
  - `PropuestaForm`: code `ocupada` on `llegada` → `MensajeCampo` under `#p-llegada` shows `textoChoques(...)`; the summary reads "Revisa 1 dato:" with the link "llegada"; `useEnfocarPrimerError` focuses `#p-llegada`. Nothing is saved; no `data-propuesta-url` appears.
  - `ConfirmarReserva`: `error === "ocupada"` is checked BEFORE the existing `fields.fechas` branch → `AvisoFormulario` with `textoChoques`.
  - `PropuestaRowActions` (Reactivar): a 409 with `choques` → `AvisoFormulario` with `textoChoques`; other failures keep `t.error`.
- Duplicar is not checked: the copy opens straight in its edit form with the occupied nights struck, and its first Guardar / Confirmar / Reactivar is checked. Refusing Duplicar would forbid copying a confirmed proposal as a template.

### D-7. The proposal document (item 7, appearance `propose`)

Active-and-valid branch of `src/app/[lang]/p/[slug]/page.tsx` (404 and unavailable branches unchanged):

1. Site `Header variant="minimal"` (logo + private chip, unchanged; hidden in print by the existing `styles.css` rule).
2. ONE ivory `Section c="#F6F1EB"` holding `<article data-propuesta-doc lang={idioma}>` (max-width ≈ 860 px, centred) with `<section data-doc-seccion="…">` children in this fixed order:
   1. `encabezado` — a `div`-based block (NOT a `<header>`, so `no-hardcoded-text`'s chrome-only scan of `/en/p/…` stays chrome-only): `<img src="/assets/img/logo-horizontal.png" data-doc-logo>` (same file, width 188, `height:auto`, unmodified; shown ONLY in print, since on screen the site header shows it), a top row with the mono kicker "Casa Blackaller" (left) and `DescargarPdf` (right), the mono line "propuesta para", `<h1 class="disp h1">` = grupo (RD-54 contract kept; NULL → `t.title`), and a `.meta`-style row: idioma (`chrome.langNames[idioma]`) and válida hasta (long date).
   2. `datos` — `.meta` grid: llegada, salida (long dates), noches, personas; `data-meta` keys `llegada`, `salida`, `noches`, `personas`.
   3. `itinerario` — only with ≥ 1 day: `h2` "{n} días." (`itinerarioDias`) and `.day` rows.
   4. `conceptos` — `h2` (`pricesTitle`), `.price` rows, total row, `amountsNote`.
   5. `incluye` — only when incluye or no incluye is non-empty; each block only when non-empty.
   6. `anticipo` — only when `total` is set: "anticipo · {pct} %" + amount + "a pagar ahora"; "saldo" + amount + "fecha límite {fecha}" when a due date exists; at 100 % only the anticipo row.
   7. `<PropuestaFormaPago propuesta={…} anticipo={…} />` — renders `null` (no element, heading or text). The typed extension point for Run 4 (item 8).
3. A closing row `data-doc-acciones` (screen only): the existing "Confirmar propuesta" `.btn` (→ `/<lang>/reservar?propuesta=<slug>`), the WhatsApp `.btn`, and `privateNote`. Not a document section.
4. Site `Footer` (unchanged on screen; hidden in print).

No hero `<figure>` and no `#DCE4E3` / `#2E4A53` sections for any proposal; no image other than the logo inside the document. Charcoal `#2A2829` text, mono labels `#5D4A50`, 1 px rules `rgba(42,40,41,.2)` (`.price` re-coloured for the ivory ground inside `[data-propuesta-doc]`). Josefin Sans (`.disp`), Courier Prime (`.mono`). No gradient, shadow, glassmorphism, emoji or icon (P-04). Every displayed value is `dynamic` and bound to the row (grupo, idioma, dates, counts, conceptos, total, texts, pct, saldo date) or derived from it (noches, amounts); the only `static` texts are dictionary labels (`dynamic-value-discovery`).

### D-8. "Descargar PDF" and print styles (item 7)

- `src/components/site/DescargarPdf.tsx` (client): `<button type="button" class="mono" data-descargar-pdf onClick={() => window.print()}>{texto}</button>` styled as a Courier text link (no box, 1 px underline on hover / focus), text from `propuesta.documento.descargarPdf` of the proposal's idioma. A button because it performs an action.
- `src/styles/propuesta-documento.css`, imported by the page module, every rule scoped under `[data-propuesta-doc]` / `[data-descargar-pdf]` / `[data-doc-acciones]`:
  - screen: document width, section spacing, 1 px section rules, `[data-doc-logo]{display:none}`;
  - `@media print`: `@page{margin:16mm 14mm}` (no forced `size`: A4 and Letter both work), `[data-descargar-pdf],[data-doc-acciones]{display:none!important}`, `[data-doc-logo]{display:block}`, `[data-doc-seccion],.day,.price{break-inside:avoid}`, `h2{break-after:avoid}`, charcoal on white; the existing `styles.css` print rule already hides `.hdr`, `.cb > footer`, `.btn`.
- `public/assets/css/styles.css` is not touched (RD-1).

### D-9. Visual parity of the proposal page

The static-site parity matrix compares `/es/p/paritypropuestafixture01` with `propuesta-privada.html`; the mandated redesign cannot match it. The `propuesta` page leaves the parity comparison (`tests/visual/parity.spec.ts` skips it with a comment citing item 7; `tests/visual/pages.ts` and `tests/visual/baseline/propuesta-*.png` stay untouched — never regenerated or deleted, RD-33). After the owner approves the document (D-10), a new `visual-propuesta` project (`tests/visual/propuesta-documento.spec.ts`, `snapshotPathTemplate: "{testDir}/aprobadas/{arg}{ext}"`) captures the approved design ONCE with `--update-snapshots` for a seeded fully-populated proposal (fixed clock, 3 viewports + print emulation) and compares against it from then on, `maxDiffPixelRatio` 0.02. The five other pages keep their static baselines.

### D-10. Appearance gate (appearance_mode = propose)

In mandate: the PDF-like document and its order, removal of the hero photo, the "Descargar PDF" link, the print layout, the anticipo control and its live line. They are still shown to the owner BEFORE their groups close: tasks 3.7 (panel) and 4.6 (document) capture screenshots into `.architect-team/visual-fidelity/cb4prop/` (document at 1440 / 834 / 390, the `page.pdf()` print rendering, a proposal without itinerary / incluye, the anticipo control at 50 %, 30 %, 100 % and a free 35 %, with and without saldo date, the occupancy refusal in the form). The Lead runs the gate; the group cannot close until approval is recorded or requested changes are applied and re-captured. Recorded only (status `recorded`, `.architect-team/appearance-proposals/cb4prop-20261204033625.json`): (P1) a neutral OG image instead of `agua-buzo.jpg` for proposal links; (P2) a "(opcional)" hint beside the incluye / no incluye labels.

### D-11. Dictionaries

- Public (es / en / fr / de, identical key sets, `tests/unit/i18n-keys.test.ts`): `propuesta.documento.{casa, propuestaPara, idioma, validaHasta, llegada, salida, noches, personas, descargarPdf, anticipo ("anticipo · {pct} %"), aPagarAhora, saldo, saldoFechaLimite ("fecha límite {fecha}")}`. Reused: `pricesTitle`, `total`, `amountsNote`, `includes`, `excludes`, `itinerarioDias`, `dayLabel`, `confirm`, `whatsapp`, `privateNote`, `meta[*].value`, `chrome.langNames`. Keys the page stops reading (`heroAlt`, `itineraryTab`, `investmentTab`, `itineraryTitle`, `days`, `includesValue`, `excludesValue` — confirmed by grep then) are removed from all four files in task 5.3.
- Panel (`panel.json`): `propuestas.form.anticipo.{legend, grupo, rapida, campo, saldoFecha, guiaSaldo, linea, lineaFecha, lineaSinSaldo, lineaSinTotal}`, `propuestas.choques.{una, varias, manual, airbnb, propuesta, sinGrupo}`, `propuestas.form.errors.ocupada` ("Estas fechas ya están ocupadas.").

### D-12. Test strategy (P-07: real Worker on :8787, real local D1)

- Unit (vitest, real test D1): `migracion-0002`, `schema`, `propuestas-data` (item 4 cases; anticipo / saldo round trip; duplicate copies them; `:95-96` flipped), `propuesta-anticipo` (`montosAnticipo` table: `100001 × 50 → 50001 / 50000`, `× 30 → 30000 / 70001`, 100 % → saldo 0, 1 %; parse matrix), `choques` (grouping, sources, exclusions incl. echo, union = `nochesOcupadas`, `choquesDePropuesta` ⇔ `hayEmpalme`, handler 409 bodies, unchecked unconfirm / deactivate / duplicate, `textoChoques`), `formato` (`formatoMonto` = the SR-ED-02 literals).
- Playwright flows, each spec seeding and deleting only its own rows in its own window (free at baseline): `propuesta-ocupada.spec.ts` 2032-06, `propuesta-anticipo.spec.ts` 2032-07, `propuesta-opcional.spec.ts` 2032-08, `propuesta-documento.spec.ts` 2032-09. Panel: dev Access bypass, no login step. Public: no login.
- `window.print` is observed, not faked: the spec wraps it via `page.exposeFunction` only to count the call (the print dialog cannot be driven headless); the print layout is verified with `page.emulateMedia({ media: "print" })` computed styles and a real `page.pdf()` (Chromium).
- Existing specs updated (click "Agregar día" before "título del día 1"; a still-required field instead of `incluye` in `panel-formularios.spec.ts:314-328`; new page DOM in `propuesta-public.spec.ts`).
- Date-window audit (task 1.6): every spec that creates / saves / confirms / reactivates a proposal runs once after G1; collisions with `bloqueos` are fixed by moving that spec's dates, never by weakening the check.

### D-13. Ordering and parallel groups

Layers: items 4, 6, 9 are `both`; item 7 is `frontend`. Ordering decision: **sequence backend first** — the contracts (payload fields, 409 body, `montosAnticipo`, `formatoMonto`, dictionary keys) are fixed above and small; no `missing-api-for-frontend-element` SR is expected. Groups: G1 (backend: data, validation, occupancy) ∥ G2 (shared dictionaries + formatter; disjoint files) → G3 (panel) ∥ G4 (public document) → G5 (integration, cross-cutting specs, approved baseline, docs, deploy). Each task lists the ONLY files it may change.

## Risks / Trade-offs

- [Check-then-write race on D1] → Two calls, no transaction; a block created in the same second could slip in. Single-owner panel; accepted.
- [Existing e2e windows collide with leftover blocks] → Task 1.6 audit; specs move to free windows; the check is never relaxed.
- [Reactivar / Confirmar now refused] → Intended ("enviar" = publish or book the dates); the warning says what to free. Deactivate / unconfirm / duplicate never refused.
- [Parity coverage of the proposal page drops until the approved baseline exists] → G4 asserts the document positively; G5 adds the approved baseline right after the gate.
- [Print output differs across browsers] → Only margins, `break-inside` and visibility are specified; verified in Chromium.
- [Rounding disputes] → Half-up on centavos, saldo = total − anticipo, one shared function.
- [NULL itinerary no longer shows template days on the parity fixture] → Accepted by D-9.

## Migration Plan

1. `migrations/0002_propuesta_anticipo.sql` (two `ADD COLUMN`), verified by `migracion-0002.test.ts` on a database holding 0000 + 0001 rows.
2. Local: applied automatically (unit harness, Playwright webServer).
3. Preview: `npx wrangler d1 migrations apply DB --remote --env preview`, then `npm run deploy:preview` (task 5.8). Production later in the same order.
4. Rollback: redeploy the previous Worker; the two columns stay, ignored. No data rewritten.

## Open Questions

None blocking. P1 / P2 of D-10 await the owner and do not gate this run.

## Reuse Decisions

No new dependency. Rungs follow P-R1..P-R4 (extend > compose > reuse > build-new).

| # | Module / file | Rung | Existing source cited | Rejected rungs (why) |
|---|---|---|---|---|
| RD-P1 | `src/lib/validation/propuesta.ts` (optional content, `anticipo_pct`, `saldo_fecha`, `montosAnticipo`) | extend | `parsePropuesta`, `toCentavos`, `sumConceptos`, `Monto` | a separate deposit module: the rule belongs with `Monto` and both surfaces already import this file |
| RD-P2 | `src/db/schema.ts`, `src/db/propuestas.ts`, `migrations/0002_propuesta_anticipo.sql` (+ meta) | extend | `propuestas`, `contentOf`, `duplicatePropuesta`; drizzle-kit + wrangler flow (`0001`) | JSON column: no DEFAULT for existing rows; separate table: one-to-one with nothing else |
| RD-P3 | `src/lib/validation/bloqueo.ts` `choquesDeNoches`, `textoChoques` | extend | `nochesOcupadas`, `aFilaOcupacion`, `FilaOcupacion`; `fechaLarga` (`src/lib/fechas.ts`) | grouped nights in SQL: SQLite has no date series; the TS twin exists and is pinned to the SQL |
| RD-P4 | `src/lib/server/disponibilidad.ts` `choquesDePropuesta` | extend (compose `bloqueosEntre`, `choquesDeNoches`) | `handleDisponibilidad` / `nochesMode` composition | new `lib/server/ocupacion.ts`: the availability module is the single composer of the occupancy model |
| RD-P5 | `src/lib/server/panel-propuestas.ts` 409 in create / update / confirmada / activa | extend | RD-11 handler pipeline | a middleware: four call sites with different exclusions and field keys |
| RD-P6 | `src/components/panel/PropuestaForm.tsx` | extend (compose `FechaUnica`, `MensajeCampo`, `ResumenErrores`) | run-1 `SelectorFechas`, `ErroresFormulario` | new `AnticipoControl.tsx`: used once, its state is the form's (`total`, `sum`) |
| RD-P7 | `src/components/panel/PropuestaActions.tsx` | extend | `AvisoFormulario`, `enviarPanel`, `camposDe` | — |
| RD-P8 | `src/styles/forms.css` `[data-anticipo]` rules | extend | run-1 sheet loaded by both layouts (RD-F6) | `styles.css`: RD-1 byte identity |
| RD-P9 | `src/i18n/config.ts` `formatoMonto` | extend (extraction of the page's `money`) | `formatCalificacion`, `NUMERO_LOCALE` | keep it private: the panel live line must format identically |
| RD-P10 | `src/app/[lang]/p/[slug]/page.tsx` | extend | the page; `Section`, `Header variant="minimal"`, `Footer`; `.meta` / `.day` / `.price` | new route or template: route, slug lookup, unavailable branch and metadata stay |
| RD-P11 | `src/components/site/DescargarPdf.tsx` (new) | build-new (tiny client island) | site islands receive strings as props; `CopyButton` one-action pattern | inline: a server page cannot hold `onClick`; `CopyButton` is panel-only |
| RD-P12 | `src/components/site/PropuestaFormaPago.tsx` (new, renders `null`) | build-new (extension point) | page composition of site components | a comment in the page: Run 4 needs a typed seam; a page module cannot export it |
| RD-P13 | `src/styles/propuesta-documento.css` (new) | build-new (scoped, after `styles.css`) | `forms.css` / `font-map.css` import pattern; `styles.css` print rule reused as-is | `styles.css`: RD-1; `forms.css`: unrelated concern, loaded on every page |
| RD-P14 | i18n keys | extend | `src/i18n/*.json`, `panel.json`, `i18n-keys.test.ts` | — |
| RD-P15 | `playwright.config.ts` `visual-propuesta` + `tests/visual/propuesta-documento.spec.ts` + `tests/visual/aprobadas/` | extend (config) / build-new (spec) | `visual` project; `pages.ts` (`CLOCK`, `SHOT`, `settle`, `VIEWPORTS`) | regenerate `baseline/propuesta-*.png` from the app: violates RD-33 |
| RD-P16 | New specs `propuesta-ocupada`, `propuesta-anticipo`, `propuesta-opcional`, `propuesta-documento` (e2e); `migracion-0002`, `propuesta-anticipo`, `choques` (unit) | build-new tests (compose `integration/support` `queryLocal`, `AxeBuilder`, `setup/d1.ts`) | `migracion-0001.test.ts`, `noches-ocupadas.test.ts`, `propuesta-public.spec.ts` | extend existing specs only: they own other windows and features |
