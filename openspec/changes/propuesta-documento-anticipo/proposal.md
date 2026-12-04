## Why

Reviewing the preview, the owner asked for four changes to proposals (`requirements-ajustes/PENDIENTES.md` items 4, 6, 7 and 9; decisions confirmed with the user on 2026-12-02 and in this run, `.architect-team/refined-prompts/cb4prop-20261204033625-propuesta.md`):

- "el itinerario del día no debería ser obligatorio … igual lo que incluye y no incluye debería ser opcional" (item 4);
- he created a proposal on dates that were already blocked and the panel allowed it; decided: "bloquear por completo, con un aviso claro: qué noches chocan, contra qué, y cómo liberarlas" (item 6);
- "está horrenda … quita esa foto de ahí y de todas las propuestas, hazlo estilo pdf con los puros datos" (item 7);
- "dale la opción de seleccionar el anticipo de forma dinámica, que se vea bien"; decided: 50 % by default, per proposal; the saldo is informative; this run: percentage only (30 / 50 / 100 % plus a free percentage), live line "Anticipo $X · Saldo $Y · fecha límite del saldo" (item 9).

This run builds on the run-1 date picker (`RangoFechas` / `FechaUnica`) and the run-1 shared error mechanism (change `ajustes-formularios-fechas`).

## What Changes

- **Optional itinerary, incluye, no incluye (item 4).** `parsePropuesta` accepts zero days (`[]`, absent or `null`) and empty `incluye` / `no_incluye` (stored `NULL`); a day that exists still requires its title, its text becomes optional. The panel form starts with zero days and an "Agregar día" button; every day, the last one included, can be removed. The public page hides an empty itinerary, an empty incluye and an empty no incluye completely (no heading, no gap). Existing rows (`NULL` / `[]` itinerary) read and duplicate unchanged.
- **Hard block on occupied dates (item 6).** Creating or saving a proposal, confirming it ("Confirmar reserva") and reactivating it ("Reactivar", which makes its link show prices again) are refused with `409 {error:"ocupada", fields, choques}` when any of its nights is taken by a manual block, an Airbnb event or another confirmed proposal — the same occupancy model and exclusions as `src/lib/server/disponibilidad.ts` (`bloqueosEntre` + `nochesOcupadas` semantics); the proposal's own confirmed block (and Airbnb's echo of it) never conflicts with itself. The refusal names the clashing nights, the source (bloqueo manual / Airbnb / propuesta confirmada with its folio and grupo) and how to free them, through the run-1 mechanism on the `llegada` field (summary link + focus) or as the row / section warning.
- **PDF-like proposal document (item 7).** `/<lang>/p/<slug>` becomes one sober ivory document: no hero photo (removed for every proposal), logo unmodified, Josefin + Courier, 1 px lines, sections in this order — header (Casa Blackaller, propuesta para [grupo], idioma, válida hasta), datos (llegada, salida, noches, personas), itinerario (if any), conceptos y total, incluye / no incluye (if any), anticipo y saldo, and a reserved "forma de pago" slot that renders nothing until Run 4 (item 8). A discreet "Descargar PDF" text link (Courier, top right) calls `window.print()` and is hidden in print; `@media print` rules give a clean A4 / Letter document without site header, footer or buttons. All text via the dictionaries in es / en / fr / de.
- **Anticipo per proposal (item 9).** Two additive D1 columns (`anticipo_pct INTEGER NOT NULL DEFAULT 50`, `saldo_fecha TEXT NULL`, migration `0002`); existing rows read as 50 % and no date. The panel form gets an editorial control — three text buttons 30 % / 50 % / 100 % and a small numeric percentage field (1–100), no slider — plus an optional saldo due date chosen with the run-1 `FechaUnica`, and a live line "Anticipo $X · Saldo $Y · fecha límite del saldo …". Amounts are derived from the total in integer centavos (anticipo rounded half-up, saldo = total − anticipo). The public document shows the anticipo to pay now, the saldo and its optional due date. Duplicating a proposal copies both values.
- **Appearance gate (mode `propose`).** The document design (item 7) and the anticipo control (item 9) are shown to the owner as screenshots before their task groups close; the Lead runs that gate.
- All new UI text lives in `src/i18n/{es,en,fr,de}.json` and `src/i18n/panel.json`. No new dependency. `public/assets/css/styles.css` stays byte-identical to `6ae98cd`.

Out of scope (later runs, per the user): item 8 (Stripe payment link and bank transfer — Run 4; only the empty slot is placed here), items 10–12 (Run 3).

## Capabilities

### New Capabilities
- `propuesta-contenido-opcional`: optional itinerary / incluye / no incluye in validation, panel form, storage, duplication and the public page.
- `propuesta-fechas-ocupadas`: the server-side refusal of proposal save / confirm / reactivate on occupied nights, its payload and how the panel shows it.
- `propuesta-documento`: the PDF-like public proposal page, its section order, the empty payment slot, the "Descargar PDF" link and the print styles.
- `propuesta-anticipo`: the per-proposal deposit percentage and saldo due date — storage, validation, the panel control, the amounts rule and the public display.

### Modified Capabilities
<!-- none: openspec/specs/ holds no archived capability; the proposal behaviour of the unarchived casa-blackaller-v2-nextjs / casa-blackaller-admin-panel changes is refined here as new requirements. -->

## Impact

- Data: migration `migrations/0002_propuesta_anticipo.sql` (two `ALTER TABLE propuestas ADD` statements) + drizzle snapshot / journal; `src/db/schema.ts`, `src/db/propuestas.ts` (content + duplicate copy the new columns).
- Server: `src/lib/validation/propuesta.ts` (optional content, `anticipo_pct`, `saldo_fecha`, `montosAnticipo`), `src/lib/validation/bloqueo.ts` (`choquesDeNoches`, `textoChoques`), `src/lib/server/disponibilidad.ts` (`choquesDePropuesta`), `src/lib/server/panel-propuestas.ts` (409 on create / update / confirm / reactivate).
- Panel: `src/components/panel/PropuestaForm.tsx`, `src/components/panel/PropuestaActions.tsx`, `src/app/panel/propuestas/[id]/editar/page.tsx`, `src/styles/forms.css` (anticipo control rules).
- Public: `src/app/[lang]/p/[slug]/page.tsx`, new `src/components/site/DescargarPdf.tsx`, new `src/components/site/PropuestaFormaPago.tsx`, new `src/styles/propuesta-documento.css`; `src/i18n/config.ts` gains the shared `formatoMonto`.
- i18n: new keys in `es/en/fr/de.json` (`propuesta.documento`) and `panel.json` (`propuestas.form.anticipo`, `propuestas.choques`); keys the redesigned page no longer reads are removed from all four dictionaries.
- Tests: unit (`migracion-0002`, `schema`, `propuestas-data`, `propuesta-anticipo`, `choques`, `formato`), Playwright (`propuesta-opcional`, `propuesta-ocupada`, `propuesta-anticipo`, `propuesta-documento`, and every spec that fills "día 1" of a new proposal), visual parity (the `propuesta` page leaves the static-site parity matrix; an owner-approved baseline replaces it).
- Deploy: `npx wrangler d1 migrations apply DB --remote --env preview` BEFORE `npm run deploy:preview` (additive, old code ignores the columns).
- Docs: `docs/CODEBASE_MAP.md`, `docs/INTEGRATION_MAP.md`, `docs/ROUTE_MAP.md`, `docs/DESIGN_MAP.md`, `CHANGELOG.md`, `README.md`.
