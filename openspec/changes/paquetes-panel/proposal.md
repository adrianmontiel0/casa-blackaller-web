## Why

Run 6 (`cb9nav-20261204220000`), stage 2. The owner's request (`.architect-team/clarifications/cb9nav-20261204220000-20261204T2310.md`): "quiero hacer en el panel de admin igual para agregar paquetes y que ahí julian agregue los paquetes. Por ahora está bien dejar los que están ficticios para mostrar algo". The Lead's plan told to the owner is decision D-90 of `.architect-team/decisions-log/cb9nav-20261204220000.md`. Until now the six packages of Agua and Tierra were fixed dictionary text, each card carried the placeholder line "[duración] · [nivel] · [incluye]", and the inquiry accepted only the six hard-coded keys.

## What Changes

- **New D1 table `paquetes`** (migration `0006_paquetes.sql`): stable `clave`, `mundo` (agua | tierra), one column per text field and language (`nombre`, `descripcion`, `duracion`, `nivel`, `incluye` × es/en/fr/de; Spanish nombre and descripción required), `activo`, `orden`. The migration seeds the six current (fictitious) packages word for word from the four dictionaries under their original keys, so the pages look as before minus the placeholder line.
- **New panel section "Paquetes"** (`/panel/paquetes`, next to Ajustes in the panel header): both worlds in public order with Editar, Subir, Bajar, Ocultar / Mostrar and a two-step in-page Borrar; a create form. JSON cores `POST /panel/paquetes/crear`, `POST|DELETE /panel/paquetes/[id]`, `POST /panel/paquetes/orden` with the panel's guard-first order (Access, method, same origin, 16 KiB, JSON, zod, id, DB).
- **Experience pages** read the world's ACTIVE packages from D1 in order, every text in the page language with a per-field Spanish fallback (no machine translation); the details line shows only the details captured, joined by " · " (the placeholder is gone); a world without active packages has no Paquetes section and its request tab reads "03". "Solicitar información" preselects any package, new ones included.
- **Inquiry** (`POST /api/solicitud`): zod checks the paquete FORMAT; step 9a checks it against D1 (a package of the form's world, hidden ones accepted; else 400 `paquete: unknown`); emails and the request detail show the D1 name, with the dictionary label of an original key as the fallback for a package deleted since.
- **`scripts/check-readme-env.ts`** also accepts variables a script under `scripts/` reads through `process.env` (README's `MEDIOS_ORIGENES`), fixing the pre-existing failure.

## Capabilities

### New Capabilities
- `paquetes-panel`: managing the packages in the panel.
- `paquetes-publicos`: the experience pages and the inquiry reading the packages from D1.

### Modified Capabilities
- None in `openspec/specs/` (empty).

## Impact

- Code: `migrations/0006_paquetes.sql` (+ drizzle meta), `src/db/schema.ts`, `src/db/paquetes.ts` (new), `src/lib/validation/paquete.ts` (new), `src/lib/paquetes.ts`, `src/lib/validation/solicitud.ts`, `src/lib/server/panel-paquetes.ts` (new), `src/lib/server/solicitud.ts`, `src/lib/server/email-templates.ts`, `src/lib/server/datos-publicos.ts`, `src/app/panel/paquetes/**` (new), `src/app/panel/solicitudes/[id]/page.tsx`, `src/components/panel/PaquetesManager.tsx` (new), `PanelHeader.tsx`, `src/components/site/ExperiencePage.tsx`, `PackageCard.tsx`, `src/app/[lang]/experiencias/{agua,tierra}/page.tsx` (now dynamic), `src/i18n/{es,en,fr,de,panel}.json`, `scripts/check-readme-env.ts`.
- Tests: unit `paquete-validacion`, `migracion-0006`, `panel-paquetes`, `solicitud-paquete` (new), `validation`; Playwright `estado-publico/paquetes.spec.ts` (new), `panel-nav`, `visual-reset` setup; visual `medios-aprobado` (the placeholder line left the six Agua / Tierra shots).
- No `styles.css` change.
