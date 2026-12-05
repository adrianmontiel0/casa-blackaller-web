---
last_mapped: 2026-12-05T00:30:00Z  # run cb9nav-20261204220000 (change navegacion-home, working tree on top of bf1859f): section A000000 added (section anchors, VolverArriba, sobre-foto header state, no hero video, la mesa removed, animal photos excluded, experience switch); previous value 2026-12-04T15:30:00Z: task 5.4 of run cb6trans-20261204144631: A0000 header.css line refs and item-11 notes refreshed (band A and the 980 px split removed; one .68 veil rule for both states; 0.45 s transitions); previous value 2026-12-04T09:30:00Z (task 4.1 of run cb5hdr-20261204061949: section A0000 added for the fixed-header / hero-contrast / section-names change (openspec header-fijo-contraste-nombres), UNCOMMITTED on top of HEAD d380a95; previous value 2026-12-04T06:00:00Z)
previous_last_mapped: 2026-12-04T06:00:00Z
source: native
codebase: /Users/adrianmontiel/codigo200ai/.casa-blackaller-web-worktrees/casa-blackaller-v2-nextjs
commit: d65409dd7472d457fd67576d66c27ee06ea46ce8  # HEAD d65409d; the proposal-document change (A000) is NOT committed and A000 cites WORKING-TREE lines. Previously c986f7b: HEAD c986f7b on branch architect-team/casa-blackaller-v2-nextjs (admin panel committed at 017f0e4, preview fixes e4a1458, c986f7b); the forms-and-dates change (openspec ajustes-formularios-fechas) is NOT committed: A00 cites WORKING-TREE lines; update mode diffs the working tree from this commit
kind: nextjs-16-app-router on Cloudflare Workers (@opennextjs/cloudflare), D1/Drizzle, Turnstile, Resend, Cloudflare Access
baseline_commit: 6ae98cdf3ba64227d2269499b448a682e691b486
baseline_kind: static-site (HTML + CSS + vanilla JS, no build, no dependencies); retired from the tree, kept as the visual-parity source (tests/visual/baseline/, requirements/00-contexto.md, R01)
baseline_last_mapped: 2026-11-27T05:46:00Z
---

# CODEBASE_MAP — Casa Blackaller

This file has two parts. **Part A** maps the shipped Next.js app (openspec change `casa-blackaller-v2-nextjs`; re-derived 2026-11-30T15:25:00Z against HEAD 0e85b67; the R01-R08 work is committed; the admin-panel change (R09-R12) is NOT: it sits uncommitted on top of HEAD (69 tracked files modified against `0e85b67`, 13 of them in `tests/unit`, plus new untracked files), section A0 cites its working-tree lines, and where A1-A5 describe HEAD and disagree with A0, A0 is right. Of the modified `tests/unit` files, 8 gained only one line-1 `// @prod-safe ...` comment, so citations into those 8 files, including i18n-keys.test.ts and icons.test.ts, are WORKING-TREE line numbers, one more than HEAD; HEAD lines are i18n-keys :40/:45/:57 and icons :38). **Part B** is the original map of the static site at `6ae98cd`, kept verbatim. Those files are no longer in the tree, but Part B is still the visual-parity source: `tests/visual/capture-baseline.ts` rebuilds the site from `git archive 6ae98cd`. Its `file:line` citations point at `6ae98cd`. Companion maps: `docs/ROUTE_MAP.md`, `docs/DESIGN_MAP.md`, `docs/INTEGRATION_MAP.md`, `docs/INTERACTION_INTUITION_MAP.md` (R01-R08 only; for the R09-R12 panel interactions see its "Scope (R09-R12)" note). **Location of `requirements-admin/`:** every bare `requirements-admin/...` citation in this map is OUT OF TREE: the directory does not exist under the `codebase:` root; it lives at `/Users/adrianmontiel/codigo200ai/casa-blackaller-web/requirements-admin/` (untracked in the main checkout; R09-calendario.md, R10-resenas.md, R11-airbnb-sellos.md, R12-despliegue-docs.md, README.md, sellos.html). `requirements/` (e.g. `requirements/00-contexto.md`) is in tree.

# Part A — Current app (Next.js 16 on Cloudflare Workers)

## A0000000. Packages from the panel (`paquetes-panel`), as built in the working tree

Mapped 2026-12-05 by run `cb9nav-20261204220000` stage 2 on top of `navegacion-home` (not committed). Supersedes the dictionary-driven package cards and the six hard-coded package keys of the sections below.

```
migrations/0006_paquetes.sql          NEW: CREATE TABLE paquetes (clave UNIQUE, mundo CHECK agua|tierra, nombre/descripcion/duracion/
                                      nivel/incluye × _es _en _fr _de, activo, orden, creado_en, actualizado_en) + index (mundo, activo,
                                      orden) + six INSERT OR IGNORE: the original packages from the four dictionaries, original keys
src/db/schema.ts                      `paquetes` table (Paquete type)
src/db/paquetes.ts                    NEW: listarPaquetes, crearPaquete (key = claveBase(nombre_es), -2/-3 suffix, NOT EXISTS guard,
                                      appended to its world), actualizarPaquete (key kept; a world change goes last there),
                                      borrarPaquete, reordenarPaquetes (full id set of one world, count-guarded batch),
                                      paquetePublico / paquetesPublicos (active, by orden, per-field Spanish fallback), paquetePorClave
src/lib/validation/paquete.ts         NEW (zod): MUNDOS, CAMPOS_PAQUETE, PAQUETE_LIMITS {80,400,60,60,200}, COLUMNAS_TEXTO,
                                      parsePaquete, parseOrden, claveBase, textoEn, mundoDeOrigen
src/lib/paquetes.ts                   zod-free: AUN_NO_SE, CLAVE_RE / esClave (key format), LEGACY six keys + paqueteLabel (fallback
                                      label), etiquetaPaquete(key, dict, d1Name)
src/lib/server/panel-paquetes.ts      NEW: handlePaqueteCrear / handlePaquete (POST edit, DELETE) / handlePaquetesOrden over
                                      panel-http preamble (Access · 405 · origin · 16 KiB · JSON) + withDb
src/app/panel/paquetes/               NEW: page.tsx (force-dynamic, requirePanelAccess), crear/, [id]/, orden/ route wrappers
src/components/panel/PaquetesManager.tsx  NEW client: per-world lists (Editar · Subir · Bajar · Ocultar/Mostrar · two-step
                                      Borrar), FormPaquete (Spanish fields + <details> English/French/German, error summary)
src/components/panel/PanelHeader.tsx  seventh section "Paquetes" after Ajustes
src/lib/server/datos-publicos.ts      leerPaquetes / cargarPaquetes(mundo, lang): fail-soft (D1 error → [])
src/app/[lang]/experiencias/{agua,tierra}/page.tsx  force-dynamic; packagePhotos keyed by clave; pass `paquetes`
src/components/site/ExperiencePage.tsx  packages from props; no active package → no Paquetes section, request tab
                                      `requestTabSinPaquetes` (· 03 …); initial card min(1, n-1)
src/components/site/PackageCard.tsx   `details` line only when captured (joined " · "), `initial` prop; placeholder gone
src/lib/validation/solicitud.ts       paquete: format only (esClave) — no enum
src/lib/server/solicitud.ts           step 9a: paquetePorClave → 400 paquete:unknown (missing / other world), hidden accepted,
                                      500 storage on lookup failure; EmailContext.paqueteNombres for the emails
src/lib/server/email-templates.ts     etiquetaPaquete with the D1 name (guest language / Spanish for the owner)
src/app/panel/solicitudes/[id]/page.tsx  the paquete row shows the D1 Spanish name (fallback: dictionary label, then key)
scripts/check-readme-env.ts           also accepts env names a script under scripts/ reads via process.env
```

Gotchas: the paquete select's option value is `paquetes.clave`, stable forever (stored in `solicitudes.paquete`); never rename a key by SQL. The dictionaries keep `experience.<mundo>.packages` only as the fallback label of an original key; the page copy comes from D1. Test packages are named "… prueba"; the `visual-reset` setup deletes them and restores the six seeded ones (active, orden 1..3).

## A000000. Home navigation (`navegacion-home`), as built in the working tree

Mapped 2026-12-05 by run `cb9nav-20261204220000` on top of HEAD `bf1859f` (not committed). Supersedes the nav / menu targets, the header states and the hero video of the sections below.

```
src/components/site/Header.tsx        nav links -> #casa / #experiencias / #llegar (bare hash on the hero variant = the home,
                                      /<lang>#… elsewhere); activeCasa / activeExperiencias keep the underline, aria-current="true"
src/components/site/MobileMenu.tsx    menu links -> #casa #galeria #agua #tierra #llegar #reservar (enInicio(usePathname()) picks
                                      bare vs /<lang>#…); estadoHeader(top, finFoto, altoBarra) -> arriba | sobre-foto | solido;
                                      opacidadBajoBarra (hero content fades in the 64 px above the bar); HeaderDock measures the
                                      hero's bottom edge on the hero variant
src/components/site/VolverArriba.tsx  NEW client: mostrarVolver(finUmbral, scrollY, alto); fixed "Volver arriba" button (home: after
                                      #inicio; /la-casa: after one viewport); scrollTo(0) + focus header.hdr
src/styles/navegacion.css             NEW (layout.tsx, after medios.css): scroll-behavior:auto under reduced motion; .volver-arriba
src/styles/header.css                 sobre-foto = fixed bar without the ivory look; transitions 0.7s ease-in-out
src/components/site/VideoBucle.tsx    video opacity 0 until `playing`; dropped (poster kept) on refused play() or failed sources
src/styles/medios.css                 .video-bucle video opacity rules; WebKit start-playback button hidden
src/components/site/ExperienceWorlds.tsx  article ids #agua / #tierra (menu anchors)
src/components/site/ExperiencePage.tsx    nav.switch fixed order Agua, Tierra (MUNDOS), current = btn-ink + aria-current="page";
                                      temperature label and .strip removed; Experience.other removed
src/app/[lang]/page.tsx               no hero <video>; #mesa removed; #reservar gains "Ver la página de reserva" (/reservar);
                                      <VolverArriba umbral="#inicio">
src/app/[lang]/la-casa/page.tsx       <VolverArriba>
src/lib/medios/manifest.json          114 photos: ab-93 / ab-94 (animals, Fotos adicionales) moved to excluidasRecorrido
src/i18n/{es,en,fr,de}.json           home.mesa and experience.temperature removed; tabs 05..08; bitacora.title option A;
                                      chrome.volverArriba; home.book.verPagina
tests/unit/navegacion.test.ts         NEW: mostrarVolver, dictionaries (mesa, tabs, bitácora title, temperature, labels)
tests/e2e/navegacion-home.spec.ts     NEW: anchors from the home and sub-pages, section entries, Volver arriba, content changes
tests/visual/aprobadas/               header-inicio-* x3, header-solido-inicio-1440x900 / -390x844, medios-agua-* x3,
                                      medios-tierra-* x3 re-captured; header-sobre-foto-inicio-1440x900 / -390x844 new
```

## A00000. Owner media and the house tour (`medios-la-casa`), as built in the working tree

Mapped 2026-12-04 by run `cb8llegar-20261204190000`, part B, on top of HEAD `1ae0f53` (not committed).

```
src/lib/medios/manifest.json   committed media manifest: 114 photos (116 before navegacion-home) (id, src relative to MEDIOS_ORIGENES, w/h oriented, o,
                               alt es/en/fr/de, espacio = Airbnb space label) + 1 video; excluidas / excluidasRecorrido (privacy)
src/lib/medios/claves.ts       client-safe: ANCHOS, FORMATOS, TIPOS, CACHE_INMUTABLE, FotoDatos, anchosDe, altoDe, claveFoto,
                               claveVideo, urlMedio, srcsetDe, srcRespaldo, analizarClave (route key validation)
src/lib/medios/fotos.ts        server: MANIFIESTO, entradaFoto, foto(id, lang) → FotoDatos, video(id, lang) → VideoDatos
src/lib/medios/la-casa.ts      SECCIONES_CASA (16, Airbnb order, spaces grouped), idsDeSeccion, seccionesCasa, RECAMARAS
src/lib/medios/mosaico.ts      filasDe(n), mosaico(fotos) → rows with ratio-proportional cells and sizes hints
src/lib/server/medios.ts       servirMedio(clave, request, bucket): 404 no-store, 503, 200 immutable + ETag, 304, 206 ranges
src/app/media/[...key]/route.ts  GET/HEAD wrapper over servirMedio with getCloudflareContext().env.MEDIA
src/app/[lang]/la-casa/page.tsx  the tour page (see ROUTE_MAP A.9); imports src/styles/la-casa.css
src/components/site/Foto.tsx   <picture> AVIF/WebP + JPG img (srcset/sizes/width/height/lazy; prioridad = eager+high); FotoEstatica
                               keeps a public/assets/img file as the plain <img>
src/components/site/GaleriaFotos.tsx  client: mosaic or strip of buttons + native <dialog> lightbox (keys, swipe, counter)
src/components/site/VideoBucle.tsx    client: poster + IntersectionObserver-created muted loop video; reduced motion = poster only
src/styles/medios.css          picture.foto display:contents; .gf-* mosaic/strip/lightbox; .video-bucle; .rlist .camas (layout.tsx)
src/styles/la-casa.css         .cb:has(.lc){overflow:clip} (sticky index), .lc-* page layout (la-casa page only)
src/lib/validation/limites.ts  zod-free LIMITS (huespedesMaxEstancia 10); solicitud.ts re-exports it and refuses >10 for stays
scripts/medios/generar.ts      sharp + ffmpeg → .medios/media/<id>/<size>.<ext> (git-ignored); --forzar, --solo
scripts/medios/archivos.ts     staging objects of manifest ids (key, file, Content-Type)
scripts/medios/local.ts        staging → local R2 MEDIA via getPlatformProxy (run by the Playwright :8787 webServer)
scripts/medios/subir.ts        staging → remote bucket with `wrangler r2 object put --remote [--env]`; --simular
tests/unit/medios.test.ts      manifest integrity, keys, Foto markup, mosaic rows, route handler, dictionary corrections
tests/e2e/la-casa.spec.ts, tests/e2e/medios.spec.ts, tests/perf/lcp-inicio.spec.ts (project `lcp`),
tests/visual/medios-aprobado.spec.ts (project `visual-medios`: agua / tierra left the static parity matrix)
```

Changed: `FloorPlan`, `RoomsTabs`, `TimeOfDayGallery` (photos come as props from the page, resolved on the server), `ExperiencePage` (`bandVideo`, `salida`, `packagePhotos` may be `FotoSlot`), `PackageCard` (`photo: FotoSlot`, lazy), `Header` (`activeCasa`; La casa → /la-casa), `MobileMenu`, `InquiryForm` (stay max 10), `src/lib/seo.ts` (`/la-casa`), `cloudflare-env.d.ts` (R2 get/head/put types), `playwright.config.ts` (project `lcp`, media seeding), `package.json` (`medios:*` scripts), `.gitignore` (`/.medios/`).

## A0000. Fixed header, hero contrast and section names (`header-fijo-contraste-nombres`), as built in the working tree

Mapped 2026-12-04 by task 4.1 of run `cb5hdr-20261204061949` against the working tree on top of HEAD `d380a95` (openspec change `header-fijo-contraste-nombres`: design D-1..D-17; items 10, 11 and 12 of `requirements-ajustes/PENDIENTES.md`, out of tree; owner choices in `.architect-team/approvals/cb5hdr-header.json`). Uncommitted, so every `file:line` is a WORKING-TREE line.

```
src/styles/header.css (NEW)     imported by src/app/[lang]/layout.tsx after forms.css (public layout only, not the panel). Every
                                selector under .hdr-dock except :where(.cb) [id] (:82) and the item-11 hero veil rule (:70).
                                :18 wrappers display:contents (state arriba) | :29-31 transitions .45s ease | :34-39 solido: dock block (inline height), bar
                                position:fixed top 0 left/right var(--hdr-izq/--hdr-der) z-index 40 #F6F1EB, 1px rgba(42,40,41,.15)
                                line, #2A2829 text; hero bar flex column | :43 solid-bar inactive language codes opacity .7 |
                                :46 @starting-style from transparent | :51-54 hero solid: isotipo.png shown, Reservar btn-ink look |
                                :59-60 hamburger button 44x44, no pill / border | :70 item 11 (cb6trans): hero veil .68 at
                                every width, both states, no band, no transition | :73 hero inactive codes opacity 1 at the top |
                                :75-77 reduced motion | :82 anchors scroll-margin-top calc(var(--hdr-h,97px) + 36px) | :85-87 print
src/components/site/MobileMenu.tsx  MenuButton (:25) now an inline-SVG hamburger (3 lines 1.5 px x 22 px, currentColor), aria-label
                                chrome.menuOpen, no visible text; MenuText.nav without habitaciones (:36); MobileMenu: Escape closes
                                (document keydown while open, :58-67), links without #habitaciones; estadoHeader (:99, top < 0 ->
                                solido), extensionBarra (:109, insets clamped >= 0, rounded), HeaderDock (:123): client controller,
                                passive scroll + resize coalesced in rAF, ResizeObserver on .hdr and the dock parent, writes
                                data-estado / dock height / --hdr-izq / --hdr-der on the dock and --hdr-h (header + 1 px line) on <html>
src/components/site/Header.tsx  every variant wrapped in HeaderDock (:35, :50); inline colours removed (header.css owns them); nav
                                without Habitaciones; hero home link position:relative with isotipo-blanco.png (data-iso=blanco) and
                                isotipo.png (data-iso=oscuro, alt "", aria-hidden, loading=lazy) stacked (:66-69)
src/app/[lang]/page.tsx         rooms (RoomsTabs) inside #casa after the floor plan, in <div id="habitaciones"> (:173); the
                                section#habitaciones is gone
src/i18n/{es,en,fr,de}.json     removed chrome.menu, chrome.nav.habitaciones, home.rooms.tab; tabs gallery..book renumbered 03..09
tests/unit/header-fijo.test.ts (NEW)       estadoHeader, extensionBarra, HeaderDock server markup
tests/unit/header-contraste.test.ts (NEW)  A / B white- and black-frame bounds from the CSS values
tests/unit/estilos.test.ts                 header.css block (no gradient / shadow / backdrop / blur; scoping; values)
tests/e2e/header-fijo.spec.ts (NEW)        header-fijo capability + item-11 split + hamburger
tests/e2e/header-contraste.spec.ts (NEW)   worst-pixel WCAG >= 4.5 at 1440 (A), 834 and 390 (B)
tests/e2e/webkit/header-fijo-webkit.spec.ts (NEW)  bar at top 0 after scrolling /es/reservar in WebKit
tests/e2e/shell.spec.ts, home.spec.ts      menu without Habitaciones; nombres-secciones scenarios (4 languages, menu, anchors)
tests/visual/header-aprobado.spec.ts (NEW) project visual-header (playwright.config.ts): owner-approved shots in
                                tests/visual/aprobadas/header-*.png (10); tests/visual/parity.spec.ts skips the 3 inicio shots
```

Gotchas: the wrappers have no box at the top, so a `.hdr-dock`-scoped rule disappears if a test removes the dock (header-fijo.spec moves the dock class to `<html>` for its "without wrappers" comparison). `--hdr-h` is the height the bar covers (96 + 1 px line). Item 11 (run cb6trans) is a single CSS rule on `.hero:has(> .hdr-dock[data-variante="hero"]) .veil`: no band pseudo-element, no container query, no dependency on `data-estado`. `.cb` (container-type inline-size, overflow hidden) is NOT the containing block of the fixed bar in Chromium or WebKit (pinned by the WebKit spec).

## A000. Proposal document and deposit change (`propuesta-documento-anticipo`), as built in the working tree

Mapped 2026-12-04 by task 5.4 of run `cb4prop-20261204033625` against the working tree on top of HEAD `d65409d` (openspec change `propuesta-documento-anticipo`: design D-1..D-13; items 4, 6, 7 and 9 of `requirements-ajustes/PENDIENTES.md`, out of tree). Uncommitted, so every `file:line` is a WORKING-TREE line. Where A00-A5 disagree with this section, A000 is right. Built is not deployed; migration 0002 must be applied to the remote D1 before the deploy (README).

```
migrations/0002_propuesta_anticipo.sql  NEW: exactly two ALTERs: propuestas.anticipo_pct integer DEFAULT 50 NOT NULL, propuestas.saldo_fecha text
src/db/schema.ts           propuestas + anticipo_pct (1..100, default 50, no CHECK: drizzle-kit would rebuild the table) + saldo_fecha (ISO date | NULL)
src/lib/validation/propuesta.ts  parsePropuesta: itinerario optional ([] / null / absent -> []), a day's texto optional (titulo still required),
                           incluye / no_incluye optional ("" -> NULL), anticipo_pct (absent -> 50; invalid / out_of_range), saldo_fecha
                           (NULL at 100 %); ANTICIPO_PCT_DEFAULT (:45); montosAnticipo(total, pct) (:137) -> {anticipo, saldo}, integer
                           centavos, half-up, anticipo + saldo = total (the panel live line and the public page both call it)
src/db/propuestas.ts       contentOf / duplicatePropuesta carry anticipo_pct and saldo_fecha
src/lib/validation/bloqueo.ts  choquesDeNoches (:172, same per-night rule and exclusions as nochesOcupadas, grouped per row and run of nights),
                           types ChoqueNoches / Choque (:149, :162), textoChoques(choques, textos, locale) (:211, one es-MX sentence per clash
                           from panel.json propuestas.choques, with how to free the nights)
src/lib/server/disponibilidad.ts  choquesDePropuesta(db, rango, exclusiones) (:39): bloqueosEntre -> aFilaOcupacion -> choquesDeNoches, adds
                           {id, grupo} for proposal clashes
src/lib/server/panel-propuestas.ts  409 {error:"ocupada", fields, choques} (:53-57) on create, update, confirm (true only) and reactivate
                           (true only), after the 400 checks and before the write; unconfirm, deactivate and duplicate are never refused
src/lib/server/http.ts     the 409 body type
src/i18n/config.ts         formatoMonto(m, idioma) (:38): the page's old money() (es-MX / en-US / fr-FR / de-DE, decimals only with centavos)
src/components/panel/PropuestaForm.tsx  zero days at first, "Agregar día" / "Quitar día" on every day; fieldset [data-anticipo] (30 / 50 / 100 %
                           buttons with aria-pressed, #p-anticipo_pct, FechaUnica #p-saldo_fecha hidden at 100 %, live line
                           [data-anticipo-linea]); a 409 shows textoChoques under #p-llegada through the run-1 error mechanism
src/components/panel/PropuestaActions.tsx  ConfirmarReserva and Reactivar show textoChoques on a 409
src/app/[lang]/p/[slug]/page.tsx  the active branch is one ivory article [data-propuesta-doc] with [data-doc-seccion] encabezado, datos,
                           itinerario, conceptos, incluye, anticipo (:147-262), then PropuestaFormaPago (:265) and the screen-only
                           [data-doc-acciones] row; no hero photo; empty sections absent
src/components/site/DescargarPdf.tsx  NEW, client: <button data-descargar-pdf> that calls window.print()
src/components/site/PropuestaFormaPago.tsx  Run 4 item 8: "forma de pago" (card button, confirmation note, transfer block, WhatsApp link);
                                             pure rules in src/lib/pago.ts (folioPropuesta, gruposClabe, urlWhatsapp, stripeConfigurado,
                                             puedePagarConTarjeta, hayTransferencia); validation src/lib/validation/pago.ts; migration 0003 adds
                                             ajustes.pago_banco / pago_beneficiario / pago_clabe / pago_whatsapp (nullable), setter setDatosPago
src/styles/propuesta-documento.css  NEW, imported by the page only: screen document rules and @media print (@page 16mm 14mm, logo shown,
                           Descargar PDF and the closing row hidden, break-inside: avoid)
src/styles/forms.css       + [data-anticipo] rules (text buttons, pressed = charcoal + 1 px underline, no box or shadow)
src/i18n/{es,en,fr,de}.json  + propuesta.documento.*; removed propuesta.amountsNote (owner, gate 4.6) and the keys the old page read
                           (heroAlt, itineraryTab, investmentTab, itineraryTitle, days, includesValue, excludesValue); panel.json
                           + propuestas.form.anticipo.*, propuestas.choques.*, propuestas.form.errors.ocupada
```

**Test topology.** New Playwright project `visual-propuesta` (`tests/visual/propuesta-documento.spec.ts`, depends on `visual-reset`, `snapshotPathTemplate {testDir}/aprobadas/{arg}{ext}`): the approved document of the seeded fixture `aprobadapropuestafixture` (`tests/visual/fixtures/propuesta-aprobada.sql`, upserted through `queryLocal`) at 1440x900, 834x1194, 390x844 and in print, `maxDiffPixelRatio` 0.02; its baselines come from this app, captured once after the owner's approval. The `visual` parity project skips the `propuesta` page (item 7). New e2e specs and their month windows: `propuesta-ocupada` 2032-06, `propuesta-anticipo` 2032-07, `propuesta-opcional` 2032-08, `propuesta-documento` 2032-09, `a11y` proposal tests 2032-11. New unit files: `migracion-0002`, `propuesta-anticipo`, `choques`, `propuesta-forma-pago`.

## A00. Forms and dates change (`ajustes-formularios-fechas`), as built in the working tree

Mapped 2026-12-03 by task fx-4.5 of run `cb3form-20261203063303` against the working tree on top of HEAD `c986f7b` (openspec change `ajustes-formularios-fechas`: design D-1..D-13, RD-F1..RD-F14; items 1, 2, 3 and 5 of `requirements-ajustes/PENDIENTES.md`, out of tree). The code is uncommitted, so every `file:line` here is a WORKING-TREE line. Where A0-A5 disagree with this section, A00 is right. Built is not deployed.

**Structure added or changed**

```
src/components/forms/      NEW, 3 client files shared by the public and panel forms (all text arrives as props: ESLint react/jsx-no-literals)
  SelectorFechas.tsx       RangoFechas (:431) / FechaUnica (:565): the site's own date picker (design D-1/D-2/D-4). Each field is
                           <input type="text" inputMode="none" role="combobox" aria-haspopup="dialog" data-campo-fecha> with the old
                           id / name / label, value YYYY-MM-DD or empty, the guide text as placeholder; ONE inline region
                           #<llegada-id>-calendario[data-calendario] role=dialog (aria-modal=false) as the next .fgrid row; two
                           <table role="grid"> months (forms.css hides the second under 760 px; RangoFechas grids carry
                           aria-multiselectable), roving tabindex day buttons, aria-selected on the chosen days, aria-disabled
                           occupied days, aria-expanded true only on the field that opened the region; Ocupacion {ocupada, asegurar, estado}
  ErroresFormulario.tsx    propsCampo (:27), MensajeCampo (:33, p#<id>-error.fld-msg, no role), ResumenErrores (:79, the form's ONE
                           div[role=alert][data-form-errors]: p[data-form-error] warning and/or p[data-resumen] count line + a[data-error-link]
                           per field in document order), AvisoFormulario (:109), useEnfocarPrimerError (:123)
  AreaTexto.tsx            auto-growing textarea (:43): rows 3, grows to maxFilas 12 (309 px), then scrolls (data-al-maximo)
src/lib/fechas.ts          NEW, zero imports: isCalendarDate, sumarDias, nochesDelMes, nochesEntre, todayInMazatlan, mesMas MOVED here
                           unchanged and re-exported from validation/solicitud.ts, bloqueo.ts, propuesta.ts and CalendarioMeses.tsx;
                           grid model semanasDelMes, moverFoco, ajustarVentana, habilitada, soloSalida, elegir, etiquetaDia
src/lib/foco.ts            NEW: ordenarPorDocumento (compareDocumentPosition), enfocarCampo (scrollIntoView center, "instant" under
                           prefers-reduced-motion, then focus({preventScroll}))
src/styles/forms.css       NEW (RD-F6), imported next to font-map.css in src/app/[lang]/layout.tsx and src/app/panel/layout.tsx:
                           --cb-error #9A3B26 / .dark #E39A7F, invalid line + message, 2 px focus line on every field type (light and
                           .dark), textarea 96 -> 309 px, date field min-height 48.8px, the .cal calendar region (see DESIGN_MAP 1.9)
src/lib/validation/bloqueo.ts  + FilaOcupacion, aFilaOcupacion (:97, drops notes), nochesOcupadas (:117, per-night expansion of the
                           D-7 occupancy predicate with excluirBloqueoId / excluirPropuestaId and the Airbnb echo rule)
src/lib/server/disponibilidad.ts  + nights mode GET /api/disponibilidad?desde&hasta[&propuesta] -> {ocupadas: string[]} (:16-59)
src/lib/server/panel-solicitudes.ts  handleEstadoPost answers 200 {id, estado} when Accept has application/json (:42), else the 303
src/components/panel/panelFetch.ts  enviarPanel(path, {method, body, formulario}) sends Accept: application/json on every call (:48)
src/components/panel/EstadoForm.tsx  client component: same native post without JS; with JS saves in place through enviarPanel (:36)
src/app/panel/calendario, propuestas/nueva, propuestas/[id]/editar  pages read bloqueosEntre(12 months back .. 9999-12-31) rows for the pickers
tests/unit/                41 vitest files: + fechas, noches-ocupadas, estilos (styles.css byte identity, forms.css rules), foco
tests/e2e/                 + form-fechas-publico, form-errores-publico, panel-formularios, webkit/fecha-vacia (project webkit)
```

**Forms (who uses what).** InquiryForm H/R/X (`src/components/site/InquiryForm.tsx`): RangoFechas (uncontrolled, the proposal prefill as `valorInicial`) with occupancy loaded from the nights endpoint for the visible months plus five ahead, cached by month, `prefill.slug` as `propuesta`; AreaTexto for `mensaje`; ResumenErrores + useEnfocarPrimerError for client checks, `no_disponible`, server 400 fields and the generic failure. Panel: PropuestaForm (RangoFechas with `excluirPropuestaId` when editing, FechaUnica for `vigente_hasta`, AreaTexto for incluye / no incluye / itinerary), BloqueosManager create and inline edit (`excluirBloqueoId` on edit; `ocupacionDeFilas` exported from BloqueosManager.tsx), ResenasManager (review text and translations), AirbnbForm, CalendarioAirbnb import URL, EstadoForm, PropuestaActions row alerts (AvisoFormulario).

**Conventions added (A5 additions).**
- Field messages never carry `role="alert"`; each form has at most one `[role="alert"]` (the summary or a standalone warning), so a screen reader hears one announcement.
- "First invalid field" is first in document order (`ordenarPorDocumento`), not first object key.
- The scroll to a field passes `"instant"` under reduced motion, because `html{scroll-behavior:smooth}` (styles.css:152) is not neutralised by the reduced-motion block and `"auto"` would inherit it.
- New CSS goes in `src/styles/forms.css`; `public/assets/css/styles.css` stays byte-identical to 6ae98cd (`tests/unit/estilos.test.ts`).
- Date values on the wire stay `YYYY-MM-DD`; existing specs keep `getByLabel("llegada").fill("2027-03-10")`.
- Part B fact 30 (no visible focus on `.dark` fields and on `select`) is repaired in the app by the forms.css focus rule (a 2 px line in the text colour on every `.fld` field, light and dark); styles.css itself is unchanged.

**Test topology (A1 `playwright.config.ts` row, AS BUILT).** + project `webkit` (`devices["Desktop Safari"]`, `testDir tests/e2e/webkit`, depends on `visual-reset`; `e2e` ignores `webkit/**`); needs `npx playwright install webkit` once (README). Visual parity masks the date fields and textareas of `form.fgrid` with a style rule beside the RD-46 one (text and guide text transparent, box kept); baselines unchanged. Month windows: `form-fechas-publico` 2032-04, `panel-formularios` 2032-05; the review textareas are tested in `panel-resenas` on its own reviews (a review created by a parallel spec voids Subir / Bajar). Counts on this tree (`npx playwright test --list`, 2026-12-03): 472 tests in 53 files (`e2e` 422, `visual` 18, `visual-reset` 1, `calendario-global` 14, `estado-publico` 12, `webkit` 5). vitest: 660 passed + 3 skipped in 41 files.

## A0. Admin panel change (R09–R12), as built in the working tree

Mapped 2026-12-01 by task adm-8.2 against the working tree on top of HEAD `0e85b67` (openspec change `casa-blackaller-admin-panel`; design D-1..D-18, AD-1..AD-33; the code is uncommitted, so every `file:line` here is a WORKING-TREE line). Built is not deployed: no Cloudflare account exists. Where A1–A5 below describe HEAD and disagree with this section, this section is right; the most-read rows carry an **AS BUILT** pointer back here.

**Structure added or changed**

```
src/worker.ts              NEW custom Worker entry (AD-8): default export {fetch: <generated .open-next/worker.js>.fetch, scheduled}; scheduled -> ctx.waitUntil(handleScheduled(controller, env, {fetch}));
                           re-exports DOQueueHandler, DOShardedTagCache, BucketCachePurge from the generated file; two `@ts-expect-error --` imports (allowJs false)
wrangler.jsonc             "main": "src/worker.ts" (:17) and top-level "triggers": {"crons": ["0 * * * *"]} (:18), both inheritable; ANTHROPIC_MODEL "claude-sonnet-5-5" in all three vars blocks (:47, :70, :95)
cloudflare-env.d.ts        + ANTHROPIC_API_KEY?, ANTHROPIC_MODEL?, hand-declared ScheduledController and ExecutionContext (no @cloudflare/workers-types)
.dev.vars.example          + ANTHROPIC_API_KEY= (empty; :19-21)
next.config.ts             + noindex source /calendario/:path*
.gitignore                 16 entries: + .superpowers/
migrations/                + 0001_misty_archangel.sql (5 CREATE TABLE, indexes, ALTER TABLE propuestas ADD confirmada, singleton INSERT INTO ajustes with a 48-hex CSPRNG token) + meta/0001_snapshot.json
src/app/api/disponibilidad/route.ts         GET /api/disponibilidad (public, {disponible}, no-store)
src/app/calendario/[token]/route.ts         GET /calendario/<token>.ics (public, token = ajustes.ical_export_token; static top-level segment, not under [lang])
src/app/panel/calendario/                   page.tsx + bloqueos/route.ts (POST), bloqueos/[id]/route.ts (POST, DELETE), importar/, sincronizar/, token/ (POST)
src/app/panel/resenas/                      page.tsx + crear/, orden/, [id]/route.ts (POST, DELETE), [id]/traducciones/[idioma]/route.ts, .../retraducir/route.ts (POST)
src/app/panel/airbnb/                       page.tsx + guardar/route.ts (POST)
src/app/panel/ajustes/                      page.tsx + guardar/route.ts (POST) — Run 4 item 8: payment data (core src/lib/server/panel-ajustes.ts)
                                             + llegada/route.ts (POST) — change como-llegar: transfer times + exact location (LlegadaForm)
src/components/site/MapaLlegar.tsx          change como-llegar: inline SVG map of the bay of La Paz from mapa-llegar.geo.ts (GENERATED by
                                             scripts/generar-mapa-llegar.ts from scripts/mapa-llegar/osm-extract.json, © OpenStreetMap
                                             contributors, ODbL); zone ellipse, never a pin; styles src/styles/llegar.css
src/lib/validation/llegada.ts               parseDatosLlegada (times ≤ 40, https Google Maps link, directions ≤ 600 multiline)
src/lib/server/ubicacion.ts                 ubicacionDePropuesta: the ONLY public reader of ajustes.ubicacion_*; null without reading unless
                                             the proposal is confirmada and public. PropuestaUbicacion renders it ("Ubicación y acceso")
migrations/0005_como_llegar.sql             ajustes.traslado_lap / traslado_sjd / traslado_lto / ubicacion_url / ubicacion_indicaciones (nullable)
src/app/api/propuestas/[slug]/pago/         route.ts: POST card checkout (change pago-propuesta) -> handlePagoCheckout (src/lib/server/pago-stripe.ts)
src/app/api/stripe/webhook/                 route.ts: POST Stripe webhook -> handleStripeWebhook (src/lib/server/pago-stripe.ts)
src/lib/server/stripe.ts                    Stripe over fetch + Web Crypto: parametrosCheckout, crearSesionCheckout, stripeApiBase
                                             (STRIPE_API_BASE only with SITE_ENV=development), verificarFirmaStripe, firmarStripe (tests)
src/lib/server/confirmacion.ts              confirmarPropuesta(db, id, now, extra): the ONE confirmation write (exists, dates, choques,
                                             setConfirmada batch + extra statements), shared by the panel's confirm and the webhook
migrations/0004_pagos_stripe.sql            pagos_stripe (event_id PK, session_id UNIQUE, propuesta_id, monto, moneda, resultado, creado_en)
src/app/panel/propuestas/[id]/confirmada/   route.ts (POST {confirmada})
src/components/panel/      15 files: + CalendarioMeses (server), BloqueosManager, CalendarioAirbnb, ResenasManager, AirbnbForm (client), panelFetch.ts (enviarPanel, clasificarRespuesta)
src/components/site/       19 files: + AirbnbSellos.tsx (server; badges, airbnbHref)
src/db/                    + bloqueos.ts (ejecutarLote, cambios, filasDe, empalmeQuery/hayEmpalme, liberarStatements, crearBloqueo, actualizar/borrarBloqueoManual, bloqueosEntre,
                           listarManuales, exportables, reemplazarAirbnbStatements), ajustes.ts (column-group setters), resenas.ts (10-visible cap inside the write)
src/lib/calendario/ical.ts NEW in-repo iCal parser + RFC 5545 writer (parseIcal, escribirIcal, escaparTexto, plegarLinea; MAX_EVENTOS 2000)
src/lib/server/            24 modules: + calendario-sync, cron, calendario-export, disponibilidad, anthropic, traduccion, datos-publicos, panel-http (preamble/withDb/ok/parseId moved
                           out of panel-propuestas), panel-calendario, panel-resenas, panel-airbnb
src/lib/validation/        + bloqueo.ts (ORIGENES_BLOQUEO, TIPOS_AIRBNB, range helpers, restarLiberaciones, liberacionesVigentes, LIBERACION_TTL_HORAS 48), calendario.ts (AIRBNB_DOMINIOS 72,
                           esHostAirbnb, icalUrlSchema, enmascararUrl, SYNC_DETALLES), resena.ts (IDIOMAS_RESENA incl. otro, MAX_VISIBLES 10, RESENA_LIMITS {60, 2000, 4000}), airbnb.ts
tests/unit/                37 vitest files (+ setup/d1.ts, fixtures/ical/*)
tests/e2e/                 + calendario-global/ (export-token, calendario-airbnb, scheduled-prod-sim), estado-publico/ (resenas, airbnb-sellos), integration/journey-e-calendario,
                           api-disponibilidad, api-solicitud-disponibilidad, form-disponibilidad, panel-{airbnb-validacion,calendario,nav,resenas,responsive}, propuesta-confirmada
tests/visual/              + reset-estado-publico.setup.ts (setup project visual-reset)
expectations/              112 top-level JSON + 16 under rca/
openspec/changes/          + casa-blackaller-admin-panel/ (proposal, design, tasks: 41 tasks in 8 groups, coverage-map.json: 47 entries, principles-verdicts.json, 6 specs)
```

**Data model (migration 0001, `src/db/schema.ts:94-218`).** `bloqueos` is the single occupancy table (`origen` manual / airbnb / propuesta; nights `[llegada, salida)`; `propuesta_id` UNIQUE, set iff `origen='propuesta'`; `tipo_airbnb` reserva / no_disponible, set iff `origen='airbnb'`). `liberaciones` holds nights the owner freed on the site so Airbnb's echo of them is not re-imported (read only by the sync; ends at the first sync with no not-available night over it, after 48 h, or when past; design D-17). `ajustes` is a singleton (`id = 1`) with column groups written by separate setters: import URL; export token; `sync_*`; the Airbnb fields (rating in hundredths 0..500, review count, listing URL, two badge switches). `resenas` (original language from `IDIOMAS_RESENA`, never widening `IDIOMAS`) and `resena_traducciones` (PK `resena_id, idioma`; estado automatica / revisada / pendiente / desactualizada). `propuestas.confirmada` (a confirmed proposal is also materialised as one `bloqueos` row in the same batch). No foreign keys.

**D1 batches.** drizzle-orm 0.45's `db.batch` crashes on a raw `db.run(sql…)` item, so every batch holding raw parameterized SQL runs through `ejecutarLote(db, statements)` (`src/db/bloqueos.ts:28-37`), which renders each item and calls the binding's native `batch()` (one transaction, statements in order, ONE query toward D1's per-invocation limit); results are read with `cambios(r)` (:40) and `filasDe(r)` (:43). Drizzle's `db.batch` remains only where every item is a query builder (`crearBloqueo`, the sync's opening read). Rule and limits: `docs/INTEGRATION_MAP.md` 0.9.

**Entry points added (A2 additions).**

| Entry | What it is |
|---|---|
| `src/worker.ts` | `main` of every environment. `fetch` is OpenNext's; `scheduled` runs the hourly sync through `src/lib/server/cron.ts` `handleScheduled` (ignores `sin_url` and `descartado`, never throws, logs without the URL) |
| `src/app/[lang]/page.tsx` | **Now `force-dynamic` (:21)**: reads `cargarDatosPublicos(lang)` (:75) on every request (reviews, rating, count, URL, badges); with no data it renders exactly the previous markup |
| `src/app/[lang]/reservar/page.tsx` | Calls `cargarDatosPublicos(lang)` unconditionally (:61); `AirbnbSellos` at :128 only when a badge is on |
| `src/app/api/disponibilidad/route.ts` | Public GET, core `src/lib/server/disponibilidad.ts` (`?llegada&salida[&propuesta=<slug>]` → `{disponible}`) |
| `src/app/calendario/[token]/route.ts` | Public GET, core `src/lib/server/calendario-export.ts` (`TOKEN_ICS_RE`, 404 on any mismatch) |
| `src/app/panel/{calendario,resenas,airbnb}/page.tsx` | Access-guarded panel pages (skeleton of A4, `force-dynamic`) |
| panel route files of A0 structure | thin wrappers over `panel-calendario.ts`, `panel-resenas.ts`, `panel-airbnb.ts`, `handlePropuestaConfirmada`; every exported method (DELETE included) enters `preamble(req, env, deps, {metodos, maxBytes})` of `panel-http.ts` (guard → method → origin → body cap 16 KiB → JSON) |

**Modules added (A3 additions).**

| Module | Purpose |
|---|---|
| `src/lib/server/calendario-sync.ts` | `sincronizarAirbnb(env, deps)` → `ok` / `error` (`SyncDetalle`) / `sin_url` / `descartado`. Sends `ICAL_USER_AGENT` and `Accept: text/calendar, */*`, `redirect: "manual"` with ≤ 3 hops re-validated by `icalUrlSchema(SITE_ENV)`, 15 s timeout for the whole chain, 1 MiB cap, `parseIcal`, then the D-17 lifetime rule and subtraction, then ONE `ejecutarLote` batch built by `escribirSincronizacion` (:47) in which every statement carries the URL guard (`ical_import_url = :url_leida`), so a sync overtaken by a URL clear or change writes nothing |
| `src/lib/server/cron.ts` | `handleScheduled(controller, env, deps)` (D-4) |
| `src/lib/server/calendario-export.ts` | `handleCalendarioExport(rawToken, env)`; exports only `origen IN ('manual','propuesta')` via `exportables` |
| `src/lib/server/disponibilidad.ts` | `handleDisponibilidad(req, env)`; `?propuesta=` must match `^[A-Za-z0-9_-]{1,64}$` (:15) and excludes that proposal's block and its Airbnb echo |
| `src/lib/server/solicitud.ts` | gains the availability step between the slug lookup and the INSERT (400 `{llegada: "no_disponible"}`, fail-closed 500); `propuestaIdPorSlug` in `src/db/propuestas.ts:181` |
| `src/lib/server/anthropic.ts`, `traduccion.ts` | `traducir` over `fetch` (no SDK; 25 s timeout; never throws; `ErrorTraduccion`); save-then-translate orchestration with a conditional step-(3) write (`escribirTraducciones`, :49) so a slow translation never overwrites a newer edit; stored translation cap 4000 (`RESENA_LIMITS.traduccion`) |
| `src/lib/server/datos-publicos.ts` | `leerDatosPublicos(d1, lang)` (one `ejecutarLote` read; fail-soft to `VACIO` with a sanitised log) and the context wrapper `cargarDatosPublicos(lang)` |
| `src/lib/server/panel-http.ts` | `preamble`, `ok`, `parseId` (positive integer ≤ 16 digits, else 404 before D1), `withDb(env, op, contexto)` (503 / 500), `PANEL_MAX_BODY_BYTES` 16 KiB |
| `src/lib/server/http.ts`, `validation/solicitud.ts` | `ApiError` + `read_only`, `no_url`, `sync_superseded`, `{error: "sync_failed", detalle}`; `ApiSuccess` widened to `{disponible}`; `ERROR_CODES` + `no_disponible`, `max_visibles` |
| `src/components/panel/panelFetch.ts` | `enviarPanel(path, {method, body})` with `redirect: "manual"` → `{ok, data}` or `{ok: false, motivo: "sesion" \| "red" \| "rechazo"}` (`clasificarRespuesta`: `opaqueredirect`/401/403 → sesion). Every R09–R11 panel action sends through it; `PropuestaForm` and `PropuestaRowActions` keep their generic error |
| `src/components/site/ReviewsCarousel.tsx` | optional `resenas` prop: absent or empty → the previous `total = 10` template path (byte-identical); otherwise `total = resenas.length`, `lang` on a blockquote whose text is not in the page language |
| `src/i18n/config.ts` | + `NUMERO_LOCALE`, `formatCalificacion` (`4,98` es/fr/de, `4.98` en) |
| `src/i18n/*.json`, `panel.json` | public: `form.errors.no_disponible`, new `home.reviews.*` keys, group `sellos`; panel: `nav.calendario/resenas/airbnb`, groups `comun`, `calendario`, `resenas`, `airbnb`, `propuestas.confirmar` |

**Test topology (A1 `playwright.config.ts` row, AS BUILT).** Projects: `visual-reset` (setup, `tests/visual/reset-estado-publico.setup.ts`; clears visible reviews and set Airbnb columns) → `e2e` (`testIgnore` calendario-global/**, estado-publico/**) and `visual`, concurrently; `calendario-global` (`workers: 1`, depends on `e2e`; the only writers of the export token, the import URL, syncs and prod-sim `ajustes`); `estado-publico` (`workers: 1`, depends on `e2e` and `visual`). The :8788 webServer gains `--test-scheduled`. Each R09 spec owns one 2031 month window and resets it in `beforeAll` and after. The two :8788 seeding specs follow a prefix-seed contract (task adm-7.1): `panel-access.spec.ts` tags every row it seeds with `e2epa`, `journey-d-prod-sim-denies.spec.ts` with `e2ejd`; each deletes its own prefix in `beforeAll` and `afterAll`, and its "D1 unchanged" snapshot covers every panel-writable table minus ONLY the other file's prefix, so the two files can run on the two workers at once. Single D1 writer per Worker (master review r1): every harness write to the :8787 / :8788 local D1 goes through `tests/e2e/integration/support.ts` `queryLocal` / `queryProdSim`, which send the SQL to the running Worker's Local Explorer (`/cdn-cgi/local/explorer/api/d1/database/<id>/raw`), so it runs in the Worker's own process; a second process writing the sqlite file (`wrangler d1 execute --local`) gets or causes `SQLITE_BUSY` (local D1 does not wait), which surfaced as a 500 on a valid `POST /api/solicitud` (RCA `expectations/rca/d1-harness-sqlite-busy-20261201T0500Z.json`). CLI reads stay allowed (WAL: readers never block writers). Counts on the final tree (`npx playwright test --list`): 415 tests in 49 files (`e2e` 370, `calendario-global` 14, `estado-publico` 12, `visual` 18, `visual-reset` 1). vitest: 590 tests in 37 files (3 skipped without `ANTHROPIC_API_KEY`: the live-translation cases).

**Pins changed.** `tests/unit/config.test.ts` now expects `main` to end in `src/worker.ts` and `triggers.crons` per block; `schema.test.ts` and `propuestas-data.test.ts` know the new columns; `scripts/check-readme-env.ts` is unchanged and passes with the R12 README (it still requires steps 1–6 unrenumbered and "10 reseñas" / "calificación" in "Pendiente del cliente").


## A1. Structure

```
package.json               Node >=22.18.0 (native .ts scripts, RD-59); next 16.4.5, @opennextjs/cloudflare 1.20.16, drizzle-orm 0.45.4, zod, nanoid
next.config.ts             images.unoptimized, trailing-slash rewrite for /<lang>/, security headers on /:path*,
                           X-Robots-Tag noindex on gracias, /p/*, /panel, /api; experimental authInterrupts + inlineCss
.gitignore                15 entries  .DS_Store, node_modules/, .next/, .open-next/, .wrangler/, next-env.d.ts, *.tsbuildinfo, .dev.vars, test-results/, playwright-report/, tests/visual/.static-6ae98cd/, tests/visual/.lighthouse/, /.build.lock/, .env.production, /.mempalace/ (decides which build output, local state and secret files stay out of the repo; R12 adds `.superpowers/`, `requirements-admin/R12-despliegue-docs.md:10`)
open-next.config.ts        only `defineCloudflareConfig()` defaults (no incremental cache, queue or custom worker wiring)
wrangler.jsonc             **AS BUILT (A0): `main` is now `src/worker.ts` and top-level `triggers.crons` is `["0 * * * *"]`; the HEAD text follows.** Worker `casa-blackaller`, `main: ".open-next/worker.js"` (GENERATED by `opennextjs-cloudflare build`; there is NO hand-written worker file in the repo, so a `scheduled`
                           handler needs a custom entry that wraps the generated worker, it cannot be added to a source file that exists today). `compatibility_date 2026-11-01`,
                           `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]` (relevant to outbound fetches, e.g. an iCal URL or the Anthropic API), `assets {directory .open-next/assets, binding ASSETS}`.
                           Top level = local dev; env.preview / env.production each repeat D1 `DB`, R2 `MEDIA` and vars, because Wrangler environments do NOT inherit bindings or vars
                           (header comment): any new var or binding must be repeated in all three blocks. `triggers` is NOT in that list: like `main` it is an inheritable key (wrangler `triggers: inheritable(...)`, `vars`/`d1_databases` are `notInheritable`), so a top-level `triggers.crons` is inherited by env.preview and env.production unless an env overrides it; a cron at top level is NOT local-dev-only, it fires in both deployed Workers, and a per-env config test reading `triggers` sees the inherited value. Vars: SITE_ENV, OWNER_EMAIL, FROM_EMAIL, FROM_NAME, NEXT_PUBLIC_SITE_URL, ACCESS_TEAM_DOMAIN,
                           ACCESS_AUD (secrets TURNSTILE_SECRET / RESEND_API_KEY are never in the file). No `triggers` key (no Cron Trigger) and no `scheduled` handler exist anywhere in wrangler.jsonc, open-next.config.ts, src/ or scripts/.
                           Ids are [placeholder]. `tests/unit/config.test.ts` pins this file (see Test inventory): `main` must match `/\.open-next\/worker\.js$/` in the top level AND both env blocks (:35), so pointing `main` at a custom cron entry fails `npm test` until that assertion is updated; every `VAR_NAMES` entry must be a non-empty string in all three blocks (:47-48, so a new `ANTHROPIC_MODEL` goes in all three); `routes` must stay empty (:66)
cloudflare-env.d.ts        CloudflareEnv bindings/vars/secrets types
drizzle.config.ts          sqlite dialect, schema src/db/schema.ts -> migrations/
migrations/                0000_sudden_black_panther.sql (tables solicitudes, propuestas + indexes) + meta/
.dev.vars.example          local secrets/test keys (Turnstile TEST keys, empty RESEND_API_KEY, SITE_ENV=development, ACCESS_DEV_BYPASS=1)
.env.preview               build-time public values for preview (Turnstile TEST site key)
.env.production.example    build-time public values for production (copy to .env.production, git-ignored)
src/middleware.ts          edge middleware, matcher ["/"]: Accept-Language -> 307 /<lang>/, Vary, security headers
src/app/layout.tsx         root layout; manifest.ts, robots.ts, sitemap.ts, favicon.ico, icon.png, apple-icon.png
src/app/[lang]/            public pages (29 files under src/app in total, see A2)
src/app/api/solicitud/     route.ts: POST /api/solicitud (other methods -> 405 JSON)
src/app/panel/             Access-protected panel pages + route handlers (forbidden.tsx / unauthorized.tsx). layout.tsx is its OWN root document
                           (<html lang="es">, .cb wrapper, noindex metadata, force-dynamic) and does NOT guard: every page calls requirePanelAccess() itself (A4)
src/components/site/       18 files: the 15 R01 shell components + ExperiencePage, Turnstile, useReveal
src/components/panel/      9 files: PanelHeader, SolicitudesTable, Filters, Pagination, EstadoForm,
                           PropuestaForm, PropuestaActions, PanelUnavailable, panelDb
src/db/                    schema.ts, client.ts (getDb, Db), solicitudes.ts, propuestas.ts (data access, see A3)
src/i18n/                  config.ts, negotiate.ts, dictionary.ts, es/en/fr/de.json (+ panel.json, Spanish only)
src/lib/                   seo.ts, paquetes.ts; server/ (13 modules), validation/ (solicitud, propuesta, panel)
src/styles/                fonts.ts (single next/font declaration), font-map.css
public/assets/             css/styles.css (byte-identical to 6ae98cd), img/ (22 files, same names), video/LEEME.txt
public/icons/              icon-192.png, icon-512.png
public/_headers            Cache-Control: immutable for /_next/static/*, 1 week for /assets/* and /icons/*
scripts/                   check-readme-env.ts, generate-icons.ts, lighthouse.ts, serve-static.mjs
tests/unit/                16 vitest files (+ setup/d1.ts), against the local D1; per-file pins listed under Test inventory
tests/e2e/                 28 Playwright specs + integration/ (4 journeys + support.ts)
expectations/              79 tracked JSON expectation files in total = 72 top-level + 7 under rca/ (root-cause files); the machine-readable acceptance expectations of the change
openspec/                  config.yaml + changes/casa-blackaller-v2-nextjs/ (proposal.md, design.md, tasks.md, coverage-map.json, confirmed-stubs.json, principles-verdicts.json, 9 specs under specs/*/spec.md)
playwright.config.ts       projects `e2e` (tests/e2e, Desktop Chrome 1440x900) and `visual` (parity.spec.ts, baselines from 6ae98cd only, updateSnapshots none); workers 2, fullyParallel false;
                           webServers: preview on :8787 (db:migrate:local + propuesta.sql fixture seed + `npm run preview`) and a production simulation on :8788
                           (same build, SITE_ENV=production, own D1 state .wrangler/state-prod-sim, Access vars placeholders)
vitest.config.ts           node env, include tests/unit/**/*.test.ts, globalSetup tests/unit/setup/d1.ts (migrates a test-only local D1), fileParallelism false, 30 s test / 60 s hook timeouts, alias @ -> src
eslint.config.mjs          flat ESLint config (`npm run lint`); `react/jsx-no-literals` = error on src/app/**/*.tsx + src/components/**/*.tsx, allowed JSX text only `· — − + / , . :` and space (props exempt); see A5
tsconfig.json              editor/test type-check; tsconfig.build.json is what `next build` type-checks (next.config.ts typescript.tsconfigPath)
CHANGELOG.md, README.md    release notes; project doc (`scripts/check-readme-env.ts` runs inside `npm test` and pins README content (see the pins table))
docs/PROJECT_PRINCIPLES.md confirmed project principles
docs/superpowers/specs/   2026-11-27-casa-blackaller-v2-design.md: the approved short design (chosen and rejected approaches) of the v2 change
tests/visual/              parity.spec.ts, pages.ts, capture-baseline.ts, baseline/ (18 PNGs), fixtures/propuesta.sql
```

Test inventory (counted 2026-11-30 with `npx vitest list` and `npx playwright test --list`): **187 vitest tests in 16 files**; **312 Playwright tests in 33 files** (project `e2e` 294, including 6 integration-journey tests; project `visual` 18 = 6 pages × 3 viewports). The file counts were re-checked statically (16 unit files; 28 + 4 + 1 = 33 Playwright spec files; visual 18 = 6 × 3). The per-test totals (187 / 312) came from the list commands of the earlier run and were NOT re-run for this update; a static count of `test(` / `it(` call sites is lower (about 158 unit, 167-189 Playwright) because of parameterised tests, and 8 `tests/unit/` files carry uncommitted edits, so treat the totals as approximate until recounted.

Tests that pin assumptions the calendario / resenas / airbnb work changes (read these before editing the surface they cover):

| Test | Pins |
|---|---|
| `tests/unit/propuestas-data.test.ts` (:140-146, :156-159), `tests/unit/panel-data.test.ts:123` | Exact `propuestas` column list, 12 content fields copied by duplicate, 15-key `solicitudes` row: see the `src/db/propuestas.ts` row in A3 |
| `tests/unit/i18n-keys.test.ts` (:41, :46, :58; working-tree lines, HEAD :40, :45, :57) | Identical key sets, placeholder tokens and interpolation names across es/en/fr/de: every new public string must land in all four JSON files in the same change |
| `tests/e2e/home.spec.ts` (:11-25, :78-79, :248-254) + `expectations/home-reviews.json` + `expectations/home.json:17` | Hard-codes 10 reviews, the caption "reseña NN de 10" (`reseña 01 de 10`, `04 de 10`, `10 de 10`), the reduced-motion test (:78-79, R01-8: clicks `Reseña 3`, asserts `reseña 03 de 10`), the `reviews: every dot` entry of `expectations/home.json:17` ("for k in 1..10 ... 'reseña 0k de 10'"), button names "Reseña siguiente" / "Reseña 4" / "Reseña 10" and "each of the 10 dots"; `tests/visual/baseline/inicio-*.png` covers `#huespedes` AND the home `#reservar` "Ver en Airbnb" button (`page.tsx:312`, `home.book.airbnb`) and the rating block rendered in `page.tsx`, under the 0.02 pixel-ratio gate (`tests/visual/parity.spec.ts:24`). The reservar Airbnb card (R11 target, `src/app/[lang]/reservar/page.tsx:111-117`) is pinned by `tests/visual/baseline/reservar-{1440x900,834x1194,390x844}.png` (`tests/visual/pages.ts:15-22`, `reservar: ["/reservar.html", "/es/reservar"]`): changing that card or adding badges fails `npm run test:visual` for reservar too. A carousel that becomes N-sized breaks these. SHARED STATE: the `e2e` and `visual` Playwright projects share ONE persistent local D1 behind the single :8787 preview server (`playwright.config.ts:10-11, :22-47`, `reuseExistingServer: !process.env["CI"]`, state in `.wrangler/state`; only :8788 has its own `--persist-to .wrangler/state-prod-sim`, :59-60) with no reset between specs or runs. R09 SHARED-STATE HAZARD (larger exposure): once `POST /api/solicitud` rejects stays overlapping a manual block or a confirmed proposal (`requirements-admin/R09-calendario.md:18`, `:22`), any block or confirmed proposal left in the persistent :8787 D1 turns these existing submissions into 400 'dates not available', in the same run and in every later run (`reuseExistingServer`, no reset). Fixed ranges submitted today: 2027-03-10..14 in `api-solicitud.spec.ts:34-35`, `turnstile.spec.ts:24-25`, `headers.spec.ts:61-62`, `reservar-to-gracias.spec.ts:24-25` (asserts the postcard :39-40) and `form-states.spec.ts:37-38, :176-177, :223-224, :362-363, :406-407`; 2027-09-01..05 `form-states.spec.ts:155-156`; 2027-04-10..12 `:263-264`; 2027-10-01..04 `:279-280`; 2027-11-01..03 `:296-297`; 2027-11-05..08 `:314-315`; 2027-05-01..04 `panel-list.spec.ts:28-29` and `propuesta-confirm.spec.ts:77` (working tree :78); 2027-08-01..03 `propuesta-confirm.spec.ts:108` (working tree :110); 2027-04-01..05 `email-language.spec.ts:25-26` (asserts a 200 at :27-31; nearest listed range is 2027-04-10..12); also `panel-flow.spec.ts:51-52, :101-102`, panel-access, propuesta-create, propuesta-public and integration journeys a-d. R09 acceptance 1 creates a block '10-14' (no month), which collides with the most reused range. So the statement that specs 'write solicitudes/propuestas freely' stops being true under R09: R09 specs must use non-overlapping dates (e.g. outside 2027) or delete their blocks and un-confirm their proposals before finishing. Today no prerendered public page reads D1; once home and reservar read D1, an R10/R11 e2e spec that creates a visible review, rating, Airbnb URL or badge changes what `home.spec.ts` (`reseña 01 de 10`, 10 dots) and the inicio (`/es/`) / reservar (`/es/reservar`, `tests/visual/pages.ts:16,19`) parity shots see, in the same run and in later runs. New specs must restore the empty state (at HEAD the only cleanup found by grep is `tests/e2e/propuesta-create.spec.ts:366` (working tree :368; the admin-panel specs added since reset their own rows, A0 "Test topology"), `DELETE FROM propuestas WHERE id = ...`; a grep miss is not proof that no other reset exists). |
| `tests/e2e/panel-access.spec.ts` (:57-103; working tree :107-201), `tests/e2e/integration/journey-d-prod-sim-denies.spec.ts` (:19, :51-55; working tree :94, :106, :130-150) | Enumerate the panel routes that must answer 401/403 on the :8788 production simulation; a new `/panel` section must be added to these lists |
| `tests/e2e/panel-denied.spec.ts` (:9-15 `const PAGES = ["/panel", "/panel/solicitudes/AAAAAAAAAAAAAAAAAAAAA", "/panel/propuestas", "/panel/propuestas/nueva", "/panel/propuestas/1/editar"]`, loop :33-42) | The ONLY spec hard-coding the full list of panel PAGES for the Spanish 401/403 screens on the :8788 production simulation. A new calendario/resenas/airbnb page not added to `PAGES` gets no denied-screen coverage and nothing fails |
| `tests/e2e/a11y.spec.ts` (:59-70) | Axe walks a fixed set of panel pages (panel list, detail, proposal list, proposal form). A new panel page is not axe-checked until added here; nothing fails if it is forgotten |
| `tests/unit/solicitud-handler.test.ts` (:27-29, :241, :257, :373-376) | Pins the pipeline order: Turnstile checked before the honeypot and before any D1 access (unmigrated `empty.db` + failing secret must give 403); honeypot answers 200 with no row. An R09 availability read must sit after step 8 (see `lib/server/solicitud.ts`) |
| `tests/e2e/no-hardcoded-text.spec.ts` (:20-25 builds the Spanish-only dictionary value list, :28-36 `PAGES` includes `/en/` and `/en/reservar`) | Scans the whole body of those pages for Spanish-only values. R10 falls back to the original-language review text on other-language pages and R11 adds localized badge names, all from the shared D1: a Spanish review left by an R10 spec containing a Spanish-only dictionary string fails it (`requirements-admin/R10-resenas.md:13-14`) |
| `tests/e2e/headers.spec.ts` (:70-75) | CSP-violation check visits only `/panel`; a new panel section gets no CSP coverage and nothing fails if it is forgotten (same situation as a11y.spec.ts) |
| `tests/unit/schema.test.ts` (:39-41 exactly the 15 `solicitudes` columns; :85-93 `toEqual(["creado_en","estado,creado_en","origen,creado_en"])` index set; :98-116 exact `propuestas` column list ending `activa`) + `expectations/schema-unit.json` | Exact-equality on the column lists of both tables and the index set of `solicitudes`. R09 ("Confirmar reserva" / "Quitar confirmación", `requirements-admin/R09-calendario.md` "Propuestas confirmadas") most plausibly adds a column to `propuestas`, which fails this assertion; update the test and the expectation file with the migration |
| `tests/unit/config.test.ts` (:34-123) | `wrangler.jsonc` (OpenNext worker with ASSETS and flags :34; `main` ends in `.open-next/worker.js` for top level, preview and production :35, so a custom cron entry needs this assertion changed; every `VAR_NAMES` entry a non-empty string in all three blocks :47-48; `routes` empty :66; every var declared, SITE_ENV explicit, no secret or dev bypass :47; per-env own worker and database), `package.json` scripts and the security headers |
| `scripts/check-readme-env.ts` (run by `npm test` after vitest) | (1) every backticked ALL-CAPS name anywhere in README must already exist in `wrangler.jsonc`, `cloudflare-env.d.ts`, `.dev.vars.example`, `.env.preview` or `.env.production.example` (:37, :82-87; plus `REQUIRED_NAMES` :38-51), so documenting `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` (R12) fails until declared there; (2) the 'Puesta en marcha en Cloudflare' section must keep numbered steps 1 to 6 with fixed content per number (:56-68; step 5 = secrets), so inserting an Anthropic or Cron step that renumbers them fails; (3) the 'Pendiente del cliente' section must keep mentioning `/10 reseñas/i` and `/calificación/i` (:93-94; README.md:162, HEAD :122), which R10/R11 turn into owner-managed data |
| `tests/e2e/shell.spec.ts` (:73-76) reads `docs/DESIGN_MAP.md` | The asset-registry row format of DESIGN_MAP section 9 is test input: exactly 23 plain rows `\| \`name\` \| dims \| \`sha256\` \|` (22 images + LEEME.txt) are required, then each asset's served bytes are compared. A new plain row (or a 9.1 row tidied to plain form) fails e2e with no code change. `tests/unit/icons.test.ts:39` (working tree; HEAD :38) also cites 'DESIGN_MAP §9' |

## A2. Entry points

| Entry | What it is |
|---|---|
| `src/middleware.ts` | `/` only: negotiates `es`/`en`/`fr`/`de` (default `es`) and answers 307 `Location: /<lang>/` |
| `src/app/[lang]/page.tsx` | **AS BUILT (A0): `force-dynamic`, reads D1 per request through `cargarDatosPublicos`.** At HEAD: Home (hero + numbered sections + footer, same structure as `index.html`). STATIC: prerendered per language, only `generateMetadata` (:19), no `dynamic` export, no `getCloudflareContext`, no D1 access |
| `src/app/[lang]/experiencias/{agua,tierra}/page.tsx` | Experience pages, both rendered by `components/site/ExperiencePage.tsx`. STATIC (prerendered per language, no D1) |
| `src/app/[lang]/reservar/page.tsx` | Booking request page. DYNAMIC through `searchParams` (no `dynamic` export): `propuestaPrefill` does `getCloudflareContext({async:true})` + `env.DB` + `getDb` + `isPropuestaPublic` (:18-30; try/catch :20-29), returns null on a missing binding or any error. The D1 read is CONDITIONAL: `if (!slug) return null;` (:19) precedes the try block (:20-29), so plain `/<lang>/reservar` (no `?propuesta=`; the URL of the reservar parity shot `tests/visual/pages.ts:19` and of most e2e form specs) touches neither the Cloudflare context nor D1 today. R11 (Airbnb URL and badges beside the reservar card, `requirements-admin/R11-airbnb-sellos.md:16-18`) therefore adds a NEW, UNCONDITIONAL D1 read to that path, not an extension of an existing one |
| `src/app/[lang]/gracias/page.tsx` | Postcard read on the server by `?id=` (noindex). `force-dynamic` (:17); same direct D1 pattern (:30); the read is conditional: `if (!id) return EMPTY;` (:27) precedes any context call, so `/<lang>/gracias` without `?id=` touches no D1 |
| `src/app/[lang]/aviso-de-privacidad/page.tsx` | LFPDPPP privacy notice (R03), legal data `[placeholder]`. STATIC (prerendered per language, no D1) |
| `src/app/[lang]/p/[slug]/page.tsx` | Public unlisted proposal (noindex). `force-dynamic` + `dynamicParams = true` (:17-18); `loadPropuesta` (:65-73) uses the direct D1 pattern |
| `src/app/api/solicitud/route.ts` | Public inquiry write; thin wrapper over `lib/server/solicitud.ts` |
| `src/app/api/propuestas/[slug]/pago/route.ts`, `src/app/api/stripe/webhook/route.ts` | Change `pago-propuesta`: thin wrappers (same pattern, all methods routed for the JSON 405) over `lib/server/pago-stripe.ts`. Checkout writes nothing; the webhook writes `propuestas.confirmada` + `bloqueos` (via `confirmarPropuesta`) + `pagos_stripe` in one batch. Tests: `tests/unit/stripe.test.ts`, `pago-stripe.test.ts`, `migracion-0004.test.ts`; Playwright project `pago-stripe` (Worker :8790 with Stripe on, own D1 `.wrangler/state-pago`, api.stripe.com stand-in `tests/e2e/pago-stripe/stripe-stub.ts` on :8791, generated test secrets `secretos.ts`; `pago-real.spec.ts` skipped until `.dev.vars` has `sk_test_`) |
| `src/app/panel/**` | Panel: solicitudes list/detail/status, propuestas list/new/edit/duplicate/activate (A4) |
| `src/app/{manifest,robots,sitemap}.ts` | Web manifest, robots (allow all + sitemap), sitemap of the 5 public paths × 4 languages |

**Rendering mode of the public pages.** `src/app/[lang]/layout.tsx:11-15` sets `dynamicParams = false` + `generateStaticParams()` over `LOCALES` (comment: "es, en, fr and de are prerendered"). Home, both `experiencias/*` pages and `aviso-de-privacidad` are therefore statically prerendered at build per language and have NO Cloudflare context / D1 path today. Only `reservar` (searchParams), `gracias` and `p/[slug]` (force-dynamic) are dynamic; `reservar` reads D1 only with `?propuesta=<slug>` and `gracias` only with `?id=` (plain `/<lang>/reservar` and `/<lang>/gracias` read nothing today), while `p/[slug]` reads D1 on every request. Consequence: R10 (carousel from D1) and R11 (rating, review count, Airbnb URL, badges from D1) both need the HOME page to read D1, which turns a prerendered page into a per-request one (add `export const dynamic = "force-dynamic"` or an equivalent revalidation strategy) and adds a data path the page does not have. PERFORMANCE BUDGET AT RISK: `scripts/lighthouse.ts:1-3,15` runs Lighthouse against `/es/` (default http://127.0.0.1:8787/es/) and fails below Performance 85, Accessibility 95 or CLS >= 0.1, with the tracked `expectations/lighthouse-r01-9.json`; `next.config.ts:6-8` records that one extra hop already cost about 610 ms of mobile LCP, so a per-request home needs `npm run lighthouse` re-run. **Public-page D1 access pattern** (differs from the panel's `panelDb`/`PanelUnavailable`; the three pages are NOT uniform). `reservar` (`reservar/page.tsx:20-29`): ONE try/catch around context + binding + query, any error returns null (no prefill), no log. `gracias` (`gracias/page.tsx:28-44`): context and binding in a try/catch returning EMPTY, then `getPostcardById` in its OWN try/catch that logs `console.error(`gracias: postcard read failed: ${safeErrorSummary(err)}`)` (import at :11) and returns EMPTY, so the page keeps the `[placeholder]` template; this is the fail-soft, logged precedent a home-page D1 reader (R10/R11) should copy. `p/[slug]` (`p/[slug]/page.tsx:65-74`, `loadPropuesta`): the try/catch covers ONLY `getCloudflareContext` (:67-71) and a missing binding; `getPropuestaBySlug(getDb(env.DB), slug)` at :73 is UNGUARDED, so a D1 query error throws (500) instead of reaching `notFound()`. Do not copy that shape for the landing page. None of the three uses `PanelUnavailable`.

### package.json scripts (the real build/deploy/test entry points)

| Script | Does |
|---|---|
| `dev` / `build` / `lint` | `next dev` / `next build` / `eslint .` |
| `cf:build` | `opennextjs-cloudflare build` |
| `preview` | OpenNext build with `.env.preview`, then `opennextjs-cloudflare preview --port 8787` |
| `deploy:preview` / `deploy` | OpenNext build with `.env.preview` / `.env.production`, then `opennextjs-cloudflare deploy --env preview|production` |
| `test` | `vitest run && node scripts/check-readme-env.ts` |
| `test:e2e` / `test:visual` | `playwright test` / `playwright test --project=visual` |
| `baseline:capture` | `node tests/visual/capture-baseline.ts` (rebuilds the static site from `git archive 6ae98cd`) |
| `lighthouse`, `icons:generate` | `scripts/lighthouse.ts`, `scripts/generate-icons.ts` |
| `db:generate` | `drizzle-kit generate` (schema.ts -> new file in `migrations/`) |
| `db:migrate:local` | `wrangler d1 migrations apply DB --local` |

## A3. Modules with purpose

| Module | Purpose |
|---|---|
| `src/i18n/negotiate.ts`, `config.ts` | `LOCALES = es,en,fr,de`, default `es`; `switchLocaleHref` keeps only the `id` and `propuesta` query keys (no personal data carried) |
| `src/i18n/dictionary.ts` + `*.json` | Every public string; the key sets are identical in es/en/fr/de apart from the top-level `_review` marker that EN/FR/DE carry (`"_review": true`, absent from es), and `tests/unit/i18n-keys.test.ts` enforces the match (keys, placeholder tokens, interpolation names) |
| `src/lib/seo.ts` | `SITE_URL` from `NEXT_PUBLIC_SITE_URL` (default `https://sitio-pendiente.invalid`), `PUBLIC_PATHS`, canonical/hreflang helpers |
| `src/lib/paquetes.ts` | Stable package keys used by forms and `solicitudes.paquete` |
| `src/lib/validation/*` | zod schemas: inquiry (`ORIGENES`, `IDIOMAS`, `ESTADOS`), proposal, panel filters. Reuse points for date work: `solicitud.ts:37` `isCalendarDate(s)`; `propuesta.ts:96` `nochesEntre(llegada, salida)`; `propuesta.ts:135` `todayInMazatlan(now)` (today's YYYY-MM-DD in America/Mazatlan via Intl); `propuesta.ts:144` `isPropuestaPublic(p, now)` = `p.activa && (vigente_hasta === null \|\| vigente_hasta >= todayInMazatlan(now))`. Error contract of the public form: `solicitud.ts:21-23` `ERROR_CODES = required, invalid, too_long, out_of_range, after_llegada, unknown`; `FieldErrors = Record<field, code>`. Closed sets (values): `ORIGENES` (`solicitud.ts:11`) = inicio, reservar, experiencias-agua, experiencias-tierra, propuesta; `IDIOMAS` = es, en, fr, de; `ESTADOS` (:13) = nueva, respondida, confirmada, descartada (note `confirmada` already exists as an inquiry state, distinct from R09's 'propuesta confirmada'). All three are mirrored by DB CHECKs (`migrations/0000_sudden_black_panther.sql:38-40`), so changing a value needs a migration, not only a TS edit. **Locale-aware number/date formatting (R11 trap):** the only such helper is in `src/app/[lang]/p/[slug]/page.tsx`: `INTL` (:36) = `{es:"es-MX", en:"en-US", fr:"fr-FR", de:"de-DE"}` and `money()` (:59-63, comment :56-57 'es-MX and en-US both group with commas'). It is module-private and `es` maps to `es-MX`, which formats decimals with a period, so reusing it for R11's rating would print `4.98` on /es/ and fail acceptance 1 (`requirements-admin/R11-airbnb-sellos.md:15` needs `4,98` in es/fr/de, `4.98` in en). R11 needs its own formatter (e.g. `es-ES`, or explicit comma for es/fr/de) |
| `src/lib/server/solicitud.ts` | **Client half (R09 'el cliente tambien lo valida', `requirements-admin/R09-calendario.md:18`):** `InquiryForm.tsx` `submit` (:123) validates BEFORE the POST: step 1 (:129-146) runs browser constraint codes via `constraintCode(el)` (:78, :134) plus the `salida <= llegada` check (`after_llegada`, :146); only then step 2 posts JSON (:156). `message()` (:121) silently falls back to `form.errors.invalid` ('Revisa este dato.') for any code missing from `t.errors`, NOT to `generic` (`generic` is only for unplaced fields and non-400s), so a new availability code without its es/en/fr/de key shows a misleading 'invalid'. The form is mounted on three surfaces: `src/app/[lang]/page.tsx:320`, `src/app/[lang]/reservar/page.tsx:94`, `src/components/site/ExperiencePage.tsx:135`; home and both experiencias pages are statically prerendered with no D1 path, and `src/app/api/` holds only `solicitud/route.ts`, so no public read endpoint for occupied dates exists: a client-side availability check has no data source today. Server half follows. Fixed pipeline (13 steps, order comment :14-19, stops at first failure): 1 method · 2 same origin · 3 size · 4 JSON · 5 zod · 6 bindings/secrets (503) · 7 Turnstile · 8 honeypot · 9 propuesta slug · 10 INSERT (500) · 11 two emails · 12 `correo_error` · 13 200 `{id}`. Validation failures answer 400 `{error:"validation", fields:{<field>:<code>}}` (codes from `ERROR_CODES`). A new rejection (e.g. 'dates not available') needs a new code in `ERROR_CODES`, a new `form.errors.<code>` key in es/en/fr/de, and a position in this fixed order (an availability check reads D1, and the pipeline touches no D1 before step 9, so it belongs AFTER step 8 honeypot, next to the step 9 propuesta slug lookup (`solicitud.ts:60-70`, first `getDb(ready.db)` :60, returns 400 `fields`), and BEFORE step 10 INSERT. NOT before step 7: `tests/unit/solicitud-handler.test.ts:373-376` 'verifies Turnstile before touching D1' passes an unmigrated D1 (`empty.db`, :27-29) with the always-fail secret and expects 403, so a table read before Turnstile throws; :257 pins Turnstile before honeypot, :241 honeypot gives 200 with no row) |
| `src/lib/server/turnstile.ts` | siteverify over injected `fetch` |
| `src/lib/server/resend.ts`, `email-templates.ts` | Resend over `fetch` (no SDK); owner mail in Spanish, guest mail in the guest's language; mail recorder outside production when no key (`mock_testing_authorized`) |
| `src/lib/server/access.ts` | Cloudflare Access guard. Exports: `ACCESS_HEADER` (`Cf-Access-Jwt-Assertion`), `verifyAccess(headers, env, deps)` (pure apart from `deps.fetch`), `guardPanelRequest(req, env, deps)` (route handlers: null when granted, else a JSON 401 `unauthorized` / 403 `forbidden`, no-store, noindex), `requirePanelAccess()` (pages: reads the Cloudflare context and request headers, calls Next `unauthorized()` / `forbidden()`), `clearAccessCertsCache`. RS256 JWT verified with WebCrypto against the team certs, cached per isolate in `certsCache` (TTL 1 h); aud/iss/exp/nbf, 60 s skew; 401 missing / 403 invalid or not configured; fail closed. The dev bypass needs BOTH `ACCESS_DEV_BYPASS=1` AND `SITE_ENV=development` (access.ts:69) |
| `src/lib/server/panel-solicitudes.ts`, `panel-propuestas.ts` | Testable cores of the panel route handlers. Handler order: `guardPanelRequest` (401/403) · method (405) · same origin (403) · body cap (413) · JSON (400) · validation (400) · id (404) · DB binding (503) · D1 (500/404). `handleEstadoPost`: form-urlencoded body, 16 KiB cap, answers 303 to `/panel/solicitudes/<id>` keeping the list query. Propuestas handlers (`handlePropuestaCreate/Update/Duplicate/Activa`): JSON, 512 KiB cap (`PROPUESTA_MAX_BODY_BYTES`), answer 200 `{id, slug, url}` or `{id, activa}`. CAVEAT: every panel route file exports ONLY `POST` (`panel/solicitudes/[id]/estado/route.ts:10`, `panel/propuestas/crear/route.ts:10`, `[id]/route.ts:10`, `[id]/activa/route.ts:10`, `[id]/duplicar/route.ts:10`), so a non-POST request never reaches the core: Next answers 405 itself, with no JSON body and BEFORE `guardPanelRequest`. The core's JSON 405 is reachable only through `/api/solicitud` (`route.ts:23` exports `handle` as POST/GET/PUT/PATCH/DELETE). New R09/R10 PANEL handlers needing GET or DELETE (delete a block, reorder reviews) must export those methods explicitly for the documented guard-first order to hold. The R09 `.ics` export is NOT a panel handler: it is a PUBLIC, token-protected GET (`GET /calendario/<token>.ics`, 404 on a wrong token, `requirements-admin/R09-calendario.md:16,27`) fetched by Airbnb with no Access JWT, so it must live outside `/panel`, with no `guardPanelRequest` (see ROUTE_MAP Part A, "Public routes outside `[lang]` and `/panel`"). **RD-48 (one segment cannot hold both `route.ts` and `page.tsx`; `openspec/changes/casa-blackaller-v2-nextjs/design.md:270`).** Next forbids a `route.ts` and a `page.tsx` in the same route segment. Consequence 1: a mutation handler for a new section cannot sit in the section's own segment. `/panel/airbnb` (R11 single form), `/panel/calendario` (R09) and `/panel/resenas` (R10) each need a `page.tsx`, so their POST/DELETE handlers must live at a sub-path, as `panel/propuestas/crear/route.ts:6` does today (it was moved out of the list page segment). Consequence 2: no proposal detail page exists and none can be added at `/panel/propuestas/[id]`, because that segment is already taken by a POST-only `route.ts` (`[id]/route.ts:10`, exports only POST). `src/app/panel/` holds only the pages `page.tsx`, `propuestas/page.tsx`, `propuestas/nueva/page.tsx`, `propuestas/[id]/editar/page.tsx` and `solicitudes/[id]/page.tsx`. R09 puts 'Confirmar reserva' / 'Quitar confirmación' 'en el detalle de una propuesta' (`requirements-admin/R09-calendario.md:17`), which has no existing surface; the candidates are the `editar` page or the list's `PropuestaRowActions`, or a new detail page at a different path (e.g. `[id]/detalle`) with the handler kept at the existing sub-path style |
| `src/lib/server/security-headers.ts` | Single source of CSP, Referrer-Policy, X-Content-Type-Options, Permissions-Policy |
| `src/lib/server/log.ts` | `safeErrorSummary`: strips SQL params, quoted literals, email/phone-shaped tokens |
| `src/lib/server/{env,http,ids,honeypot}.ts` | Env reading, JSON responses / same-origin / body limit, nanoid ids, honeypot check |
| `src/db/schema.ts` | Drizzle. `solicitudes`: `id` (nanoid(21) PK), `creado_en` (NOT NULL, ISO-8601 UTC; the sole column of `solicitudes_creado_en_idx` and the trailing column of the other two, after `estado` / `origen`; schema.ts:46-48), origen, idioma, nombre, correo, telefono, `llegada` / `salida` (TEXT NOT NULL, ISO `YYYY-MM-DD`, schema.ts:27-30),  huespedes, paquete, propuesta_slug, mensaje, estado (default `nueva`; closed set nueva/respondida/confirmada/descartada, see the validation row), correo_error; CHECKs (closed value sets, listed in the validation row) `solicitudes_origen_check` / `_idioma_check` / `_estado_check`; indexes `solicitudes_creado_en_idx`, `solicitudes_estado_creado_en_idx`, `solicitudes_origen_creado_en_idx`. `propuestas`: autoincrement `id`, unique nanoid(24) `slug`, idioma, grupo, fechas (NULLABLE JSON TEXT, `$type<{ llegada: string; salida: string }>`, schema.ts:61-62: a proposal can have no dates at DB level only, and an overlap check cannot be a plain column comparison. The panel cannot create or save a dateless proposal: `src/lib/validation/propuesta.ts:20,35,58-59,121` requires `llegada` and `salida` and `PropuestaData.fechas` is non-nullable. The only dateless row is the seeded parity fixture `paritypropuestafixture01` (`tests/visual/fixtures/propuesta.sql`, every content column NULL, `ON CONFLICT(slug) DO UPDATE`, re-seeded into the shared :8787 D1 by `playwright.config.ts:42-45`; used by `tests/visual/pages.ts:12,21` as the propuesta parity shot), so R09's "una propuesta sin fechas no se puede confirmar" (`requirements-admin/R09-calendario.md:17`) can only be exercised through that fixture or raw SQL, and that row must not be left confirmed or edited), **`personas` (integer), `noches` (integer)**, itinerario / conceptos / total (JSON), incluye / no_incluye, vigente_hasta, `creado_en`, `actualizado_en`, `activa` (boolean default true); CHECK `propuestas_idioma_check`; the unique slug constraint is its only index |
| `src/db/client.ts` | `getDb(d1: D1Database): Db`; `Db = DrizzleD1Database<typeof schema>` |
| `src/db/solicitudes.ts` | `insertSolicitud`, `setCorreoError`, `getPostcardById` (type `Postcard`), `PAGE_SIZE = 25`, `listSolicitudes(db, {estado, origen, page})`, `getSolicitud`, `updateEstado` |
| `src/db/propuestas.ts` | `createPropuesta`, `updatePropuesta`, `duplicatePropuesta`, `setActiva`, `getPropuestaById`, `getPropuestaBySlug`, `listPropuestas`, `propuestaSlugExists`, `isUniqueSlugViolation`. **`duplicatePropuesta` (:70-90) enumerates `idioma..activa` BY HAND**, so a new `propuestas` column (R09 confirmation) is silently NOT copied. Extra exact pins beyond `schema.test.ts` / `expectations/schema-unit.json`: `tests/unit/propuestas-data.test.ts:140-146` `expect(cols).toEqual(["id","slug",...,"activa"])` on `PRAGMA table_info(propuestas)`; `:156-159` duplicate test requires `Object.keys(content(a))` to have length 12 and `content(b)` toEqual `content(a)` (a new column fails the length, and once the count is fixed it must be copied or equality fails; design consequence: duplicating a confirmed proposal would yield a second confirmed one, so decide copy vs reset); `tests/unit/panel-data.test.ts:123` `expect(Object.keys(s ?? {})).toHaveLength(15)` on a `solicitudes` row |
| Migration workflow | **AS BUILT (A0): `0001_misty_archangel.sql` exists.** Edit `src/db/schema.ts`, run `npm run db:generate` (drizzle-kit, config `drizzle.config.ts`) to emit a new numbered SQL file plus `meta/_journal.json` in `migrations/`, apply locally with `npm run db:migrate:local` (wrangler). Only `0000_sudden_black_panther.sql` exists. New tables (calendario, resenas) follow this path |
| `src/components/site/*` (client, 12 files with `"use client"`) | Client islands replacing `main.js` blocks: FloorPlan, LanguageSwitcher, MobileMenu, ReviewsCarousel, InquiryForm, PostcardShare, PackageCard, TimeOfDayGallery, Stepper, RoomsTabs, useReveal, Turnstile. Islands receive their strings as props (`src/i18n/dictionary.ts:1-2`) |
| `src/components/site/*` (server, 6 files, no `"use client"`) | Header.tsx, Footer.tsx, Postcard.tsx, ExperiencePage.tsx, ExperienceWorlds.tsx, `Section.tsx` (no directive; line 3 only mentions it in a comment. Server-rendered shell every panel page, `unauthorized.tsx`, `forbidden.tsx`, `PanelUnavailable` and public D1-reading pages wrap content in; also composed inside the client island TimeOfDayGallery. Exports Tab, Section, PhotoPlaceholder, selectByArrowKeys) |
| `src/components/site/ReviewsCarousel.tsx` | Client island (`"use client"`) for `#huespedes`. Takes `{ t: ReviewsText }` (`quote, caption, dotsLabel, dot, prev, next`); `total = 10` is hard-coded (line 30; line 29 is the function signature) and the 10 slides are synthesised from ONE template: `fmt(t.quote, {nn})`, `fmt(t.caption, {nn, total})` with `pad2`. No data source (no DB table, no fetch). Also exports `ArrowPrev` / `ArrowNext`, which are CONSUMED by `src/components/site/RoomsTabs.tsx:5` (`ArrowPrev` used at :52, `ArrowNext` at :55) for the `#habitaciones` photo carousels: replacing or removing this file for the resenas work breaks RoomsTabs unless the arrows move first (the only other importer is `src/app/[lang]/page.tsx:9`, :127). This is the surface the resenas work replaces, and it is pinned by `tests/e2e/home.spec.ts:11-25, :78-79, :248-254` (`reseña NN de 10`, 10 dots, button names), the tracked `expectations/home-reviews.json` and the `inicio-*.png` visual baselines (see Test inventory). Its rating block is NOT in the component: `src/app/[lang]/page.tsx:108-129` renders `home.reviews.kicker`, `rating`, `ratingLine1`, `ratingLine2` and the `airbnbLink` anchor (`href="#airbnb"`, :122), then `<ReviewsCarousel t={t.reviews} />` |
| `src/i18n/dictionary.ts`, `config.ts` | Top-level dictionary keys (identical in es/en/fr/de; es has 414 scalar paths and en/fr/de have 415 each, the extra one being `_review`; no other path differs; enforced by `tests/unit/i18n-keys.test.ts`): `meta, chrome, footer, home, form, experience, reservar, gracias, propuesta, email, privacy`. `home.reviews.*` = tab, kicker, rating, ratingLine1, ratingLine2, airbnbLink, quote, caption, dotsLabel, dot, prev, next. Airbnb keys: `home.book.airbnb`, `reservar.airbnbKicker` / `airbnbTitle` / `airbnbValue` (`[enlace al anuncio]`). `config.ts` exports `LOCALES`, `fmt` (`{name}` interpolation) and `pad2` |
| `src/i18n/panel.json` | All panel copy, Spanish only, NOT in the 4-language dictionaries. Top-level keys: `meta, nav, denied, unavailable, list, detail, propuestas`; `nav` = label, logo, solicitudes, propuestas, kicker |
| `src/components/panel/*` | **AS BUILT (A0): `PanelSeccion` = solicitudes \| propuestas \| calendario \| resenas \| airbnb, five links, wrapping header (D-13).** At HEAD: `PanelHeader` is the only panel nav: closed prop union `active: "solicitudes" \| "propuestas"`, two hard-coded `Link`s (`/panel`, `/panel/propuestas`) labelled from `panel.json nav.*`. A new section (calendario, resenas, airbnb) must extend that union, add its link and its `nav.*` key. `panelDb(env)` returns `Db` or null (logs `MISSING_DB_LOG`); pages render `<PanelUnavailable />` on null |
| `src/styles/fonts.ts` | Josefin Sans 300, Jost 300/400, Courier Prime 400, Mrs Saint Delafield 400 (not preloaded), self-hosted |

## A4. Data flow

```
Browser form (InquiryForm, invisible Turnstile) --POST JSON--> /api/solicitud
   -> lib/server/solicitud.ts pipeline -> D1 solicitudes INSERT -> Resend x2 -> correo_error
   <- 200 {id}  -> client navigates to /<lang>/gracias?id=<id> -> server reads the row by id -> postcard
Panel pages (data-reading ones):   page.tsx -> requirePanelAccess() -> getCloudflareContext -> panelDb(env) (null -> <PanelUnavailable/>) -> src/db/* -> <Section c="#F6F1EB"><PanelHeader active=.../>
Panel handlers: route.ts -> lib/server/panel-* core -> guardPanelRequest (JSON 401/403, NOT the unauthorized/forbidden screens) -> same origin -> body -> validation -> DB 503 -> D1
   NO central gate: panel/layout.tsx deliberately does not guard (a throw there would render Next's English 401/403 above panel/unauthorized.tsx / forbidden.tsx,
   layout.tsx:7-10). A new page that omits requirePanelAccess(), or a handler that omits guardPanelRequest, is unprotected.
   Every DATA-READING panel page also sets per-page `dynamic = "force-dynamic"` (layout sets it too) and reads D1 per request. `/panel/propuestas/nueva` is the exception to the skeleton above: it calls only `requirePanelAccess()` (no getCloudflareContext, no panelDb, no PanelUnavailable, no D1 read; src/app/panel/propuestas/nueva/page.tsx:1-26); the other four pages follow it.
   Public pages (not panel): home, experiencias/*, aviso-de-privacidad are prerendered and read no D1; p/[slug] reads D1 per request, reservar only with `?propuesta=` and gracias only with `?id=` (no query: no context, no D1), via `getCloudflareContext({async:true})` + `env.DB` + `getDb` (variants differ: reservar swallows any error, gracias logs the query failure via `safeErrorSummary` and keeps placeholders, p/[slug] leaves the D1 query unguarded; see A2), not via `panelDb`.
   Client callers: InquiryForm -> POST /api/solicitud; PropuestaForm / PropuestaActions -> JSON POST /panel/propuestas/*; EstadoForm -> native form POST /panel/solicitudes/<id>/estado (303)
   propuestas: POST /panel/propuestas/crear, /panel/propuestas/[id] (+ /activa, /duplicar), editar page
Public proposal /<lang>/p/<slug> -> D1 propuestas by slug -> "Confirmar propuesta" -> /<lang>/reservar?propuesta=<slug> (InquiryForm prefilled, origen=propuesta)
```

## A5. Conventions and gotchas (current app)

- **Strict appearance**: `styles.css` is linked byte-identical (sha256 `8cf53aec…6d7a`, same as `6ae98cd`); all Part B CSS facts still hold. Only two assets differ from `6ae98cd`: `grano.png` (lossless, same pixels, RD-52) and `terraza-atardecer.jpg` (lossy re-encode, same name and dimensions, user decision RD-57).
- **Language selector stays `<button>`** (RD-43) because `styles.css` targets `.lang button`; it navigates with client JS.
- **Parity delta rule** (RD-46): mandated new elements (privacy link next to submit) are hidden only in the parity capture and asserted positively in e2e.
- **`[placeholder]` markers** remain in content, wrangler ids/vars, Access vars and legal data; never invented.
- **Secrets** never in the repo: `TURNSTILE_SECRET`, `RESEND_API_KEY` via `wrangler secret put` or `.dev.vars`.
- **Unset `SITE_ENV` counts as production** (no mail recorder, 503 without Resend key, no Access bypass).
- **Surviving dead anchors in the shipped app** (client must supply targets; never invent): `#airbnb` at `src/app/[lang]/page.tsx:122` (`home.reviews.airbnbLink`) and :312 (`home.book.airbnb`), and the reservar Airbnb card `src/app/[lang]/reservar/page.tsx:111-117`; `#whatsapp` at page.tsx:309, reservar/page.tsx:104, `p/[slug]/page.tsx:234`, `InquiryForm.tsx:360`; `#instagram` at page.tsx:257. The `#privacidad` anchors are replaced by `/<lang>/aviso-de-privacidad`.
- **No literal UI text (lint-enforced)**: ESLint enforces `react/jsx-no-literals` as an **error** (`noStrings: true`, `ignoreProps: true`) on every file under `src/app/**/*.tsx` and `src/components/**/*.tsx` (panel included; `eslint.config.mjs:15-29`). No literal JSX text is allowed except the separators `·` `—` `−` `+` `/` `,` `.` `:` and a single space; props (alt, aria-label, placeholder, className) are exempt. Every visible string (badges such as 'Airbnb' / 'Luxe' / 'Superhost', form labels, headings) must come from `src/i18n/*.json` (`panel.json` for the panel) or `npm run lint` fails, and R12 acceptance 1 requires lint green. A new panel section must put its copy in `panel.json` and render it via props/expressions, never as JSX text.
- **Panel is a separate document** from the public app: `src/app/layout.tsx` renders no `<html>` (only the stylesheet link); `[lang]/layout.tsx` (`dynamicParams = false`, so an unknown first segment is a 404) and `panel/layout.tsx` each render their own `<html>`.
- **`MEDIA` (R2)** is bound but unused by the code (no real file upload exists).

## A6. Affordance inventory

Canonical affordance class checked: `file-upload` (`_AFFORDANCE_SIGNATURES`, plugin `hooks/vao/persona.py`). Signature `new-formdata` (`new FormData(`) HITS once: `src/lib/server/turnstile.ts:13` (`const body = new FormData();`). It is the request body of the Turnstile siteverify call (server to Cloudflare), NOT a user file upload: classified `non-upload`. No other file-upload signature matched in `src/` (grep for `type="file"`, multipart, `FileReader`, `.append(`, `createObjectURL`: no match; a grep miss is not proof of absence outside `src/`). Net: the app has no file-upload affordance; R2 `MEDIA` is bound but unused. Other classes: none defined in the signature list.

# Part B — Baseline static site at `6ae98cd` (retired; original map, verbatim)


Native mapping (cartographer plugin absent). Citations are `file:line` against commit `6ae98cd`. Companion maps: `docs/ROUTE_MAP.md` (pages, components, interactions, forms, links) and `docs/DESIGN_MAP.md` (tokens, type, spacing, viewports).

### Prior context from MemPalace

No prior context found. No per-workspace palace exists (`<workspace>/.mempalace` absent), so there was nothing to search. Clean-room map.

## 1. Structure

```
index.html                 420 lines  Home (10 numbered sections + hero + footer)
experiencias-agua.html     157        Water experiences (blue palette)
experiencias-tierra.html   157        Land experiences (earth palette)
reservar.html               98        Booking request (split layout)
gracias.html                74        Confirmation "postcard" (reads query string)
propuesta-privada.html      95        Private proposal template (prices; noindex)
assets/css/styles.css      166        The whole visual system (one global sheet)
assets/js/main.js          109        All behaviour (one IIFE, 11 blocks)
assets/img/                22 files   3 logos, 2 isotipos, grain texture (6 PNGs) + 16 JPG photos (2000 px long side)
assets/video/LEEME.txt                Instruction only; hero.mp4 does NOT exist
robots.txt                            Disallows /propuesta-privada.html and /gracias.html
README.md                  56         Project doc (visual system, pending list, client rules)
.gitignore                            .DS_Store, node_modules/
requirements/              R01..R08   Migration requirements (context, not code)
```

Per-file facts:

- All six HTML files share an identical `<head>` pattern (charset, viewport, title, description, og:title/description/image with RELATIVE image path, `theme-color #E7D2C3`, `icon` = `assets/img/isotipo.png`, a `preconnect` to fonts.googleapis.com only, the Google Fonts stylesheet, `assets/css/styles.css`, `assets/js/main.js` with `defer`) — e.g. `index.html:3-17`.
- Google Fonts URL (all pages, line 14): `family=Courier+Prime & Josefin+Sans:wght@300;400 & Jost:wght@300;400;500 & Mrs+Saint+Delafield & display=swap`.
- `gracias.html:8` and `propuesta-privada.html:8` carry `<meta name="robots" content="noindex, nofollow">`; the other four do not.
- Single root wrapper on every page: `<body><div class="cb">…</div></body>` (`index.html:19,418`). `.cb` is the size container for all container queries and `cqw` units.
- Assets referenced (grep over html/css): every file under `assets/img/` is referenced except `logo-vertical.png` (unused). `grano.png` is referenced only from CSS (`styles.css:19,20,21,32,67,87,94,110,135,154`).
- Image inventory (dimensions via `file`): `agave-atardecer 2000x1334`, `agua-buzo 2000x1750`, `agua-pecio 2000x1750`, `agua-tortuga 2000x1750`, `busto-noche 2000x1334`, `casa-fachada 2000x1494`, `comedor-amanecer 2000x1334`, `comedor-anochecer 2000x1334`, `comedor-noche 1334x2000 (portrait)`, `escultura-contraluz 2000x1334`, `silla-tejida 2000x1334`, `sillas-amanecer 2000x1334`, `terraza-atardecer 2000x1334`, `tierra-mural-rupestre 2000x934`, `tierra-pinturas-rupestres 2000x934`, `tierra-sierra-san-francisco 2000x934`, `grano.png 220x220 RGBA`, `isotipo.png 600x581`, `isotipo-blanco.png 600x581`, `logo-horizontal.png 1400x335`, `logo-vertical.png 1400x1099`, `logo-vertical-blanco.png 1400x1099`.

## 2. Entry points

| Entry | What it is |
|---|---|
| `index.html` | Home; `#inicio` hero + sections `#huespedes #casa #habitaciones #galeria #experiencias #mesa #llegar #bitacora #postales #reservar` + footer |
| `experiencias-agua.html`, `experiencias-tierra.html` | Experience pages; `#solicitar` is the only id'd section |
| `reservar.html` | Booking; GET form to `gracias.html` |
| `gracias.html` | Form target; fills postal from `location.search` |
| `propuesta-privada.html` | Unlisted private proposal (not linked from any page; `noindex` meta AND listed in `robots.txt` Disallow, see gotcha 14) |
| `assets/js/main.js` | Loaded `defer` by every page; each block self-guards (activates only if its markup exists) (`main.js:1-2`) |
| `assets/css/styles.css` | Loaded by every page; no per-page CSS |

No bundler, no package.json, no tests, no service worker, no manifest.

## 3. Modules with purpose

### 3.1 `assets/css/styles.css` — every block group

| Lines | Group | Purpose |
|---|---|---|
| 3 | `body` | margin 0, background `#F6F1EB` |
| 4-8 | `.cb` base | `container-type:inline-size` (the container for every `@container` and `cqw`), Jost 300, ink `#2A2829`, ivory bg, antialiased, `overflow:hidden`; `box-sizing:border-box` for descendants; `img` block + max-width 100%; `a` inherits colour via `:where(.cb) a` (zero specificity); `p` margin 0 |
| 9-16 | Typography | `.disp` (Josefin Sans 300, +.01em), `.h1/.h2/.h3` (clamp sizes), `.mono` (Courier Prime 13px), `.script` (Mrs Saint Delafield), `.lead`, `.small` |
| 17-19 | Layout helpers | `.pad` (fluid side padding), `.wrap` (max 1320 centred), `.grain` (UNUSED in HTML) |
| 20 | `.sec` | Section: `background-color:var(--c)` + grain texture, vertical padding `clamp(80px,9cqw,148px)`, 1.4s colour transition |
| 21-25 | `.tab` | The "cut with tab": absolutely-positioned label tab above the section (`bottom:100%`), `::before/::after` radial-gradient inverse corners (20 px) that use `var(--c)`, `.dot` 7 px |
| 26-30 | Buttons / links | `.btn` base + `.btn-ink`, `.btn-sand`, `.btn-line`; `.lnk` underlined text link |
| 31-33 | Media | `.photo` (cover, r3), `.ph` placeholder block (sand-brown with grain, `.iso` watermark) |
| 34-40 | Header | `.hdr` flex row; `.hdr .links`; `.lang` + `.lang button(.on)`; `.only-m` (hidden by default) |
| 41-47 | Forms | `.fld` (label+input underline style), textarea, focus state (underline only; see gotcha 30), `.fgrid` 2-col grid, `.full` |
| 48-50 | Motion + chip | `.fade` + `@keyframes fadeIn`; `.chip` pill |
| 51-52 | Global container queries | `<=980`: hide `.hdr .links`, show `.only-m`, `.hide-t` (unused); `<=760`: `.hero{min-height:780px}` (DEAD, see gotchas), `.fgrid` 1 col, `.hide-m`, `.tab` shrinks to 32 px / 20 px padding |
| 54-58 | Hero | `.hero` (+`.bg`, `.veil`, `.mid`, `.bot`) |
| 59-64 | Reviews | `.rev` grid 4fr/8fr, `.arrows` (48 px round buttons), `.dots` (8 px, `.on` opacity .8) |
| 65-70 | La casa + plan | `.casa` grid 5fr/7fr; `.plan` grid 8fr/4fr; `.planbox` 16/10 with SVG; `.spot` 40 px round hotspot (`.on` filled plum) |
| 71-75 | Rooms | `.rooms` grid 4fr/8fr; `.rlist` tab list (`.on` opacity 1); `.rstage` 3/2 |
| 76-83 | Time-of-day tabs | `.tod` line with markers `.m`, labels `.t`; `@container <=560` shrinks label to 10 px / .06em |
| 84-85 | Gallery | `.gal` 7fr/5fr, 2 rows, `.a` spans both rows |
| 86-90 | Worlds | `.exp` 2-col, `.world` card with `--w`, `.img` 4/3, list with hairlines |
| 91-94 | Mesa / llegar / air / map | `.mesa` 7fr/5fr; `.llegar` 5fr/7fr; `.air` airport rows; `.map` 5/4 sand box |
| 95-99 | Instagram + postcards | `.ig` 6-col; `.ig figure` 4/5; `.posts` 4-col; `.post` polaroid card with shadow; `.post .img` 3/2 |
| 100 | `.book` | 5fr/7fr booking block on home |
| 101-103 | Index container queries | `<=1100`: `.ig` 3 col, `.posts` 2 col; `<=980`: `.casa .mesa .llegar .book .rev .plan .rooms` single column; `<=760`: `.exp` 1 col, `.gal` stacked (a 4/5, b/c 3/2), `.ig` 2 col, `.posts` 1 col, `.hero .bot .hide-m{display:none}` (DEAD: hero `.bot` contains only `<p class="mono">desliza</p>`; no element matches), `.spot` 34 px |
| 105-112 | Experience pages | `.intro` 7fr/5fr, `.band` 5fr/7fr, `.pts/.pt` 3-up points, `.pk` 3-up package grid, `.card` (`--k`, `.on` outline, `.img` 4/3) |
| 113-114 | `.stepper` (1st copy) | counter row (44 px round buttons) |
| 115-116 | `.dark` fields | light underline/placeholder for dark sections |
| 117-120 | `.switch`, `.strip` | Agua/Tierra switch, 10 px palette strip (max 420 px) |
| 121-122 | Experience container queries | `<=980`: `.intro .band` 1 col, `.pk` 1 col; `<=760`: `.pts` 1 col |
| 124-131 | Reservar | `.res` grid 5fr/7fr min-height 1400; `.side` (photo + `.veil` + `.txt`); `.stepper` (2nd, identical copy, 129-130); `<=980`: 1 col, `.side` 4/5 and `order:-1` |
| 133-141 | Gracias postcard | `.stage`, `.front` (rotated photo), `.back` (rotated card, 3-col grid with `.rule`), `.stamp` (perforated mask), `.pm` postmark, `.addr`; `<=760`: `.back` 1 col, rule hidden, `.front` 86% |
| 143-149 | Propuesta | `.meta` 4-col, `.day` 3-col rows, `.price` rows, `.two` 7fr/5fr; `<=980`: `.two` 1 col, `.meta` 2 col; `<=760`: `.day` 1 col |
| 151 | `[hidden]` | `display:none!important` (what makes JS `hidden` toggling beat inline `display:flex`) |
| 152 | `html{scroll-behavior:smooth}` | smooth anchors |
| 153 | `.hero video.bg` | duplicate of `.hero .bg` (55) for `<video>` |
| 154-156 | Mobile menu | `.mnav` fixed full-screen overlay, z-index 50, ivory + grain; links Josefin 34 px; `.close` right-aligned |
| 157-160 | Select/date | `.dark .fld select`, option colour, `input[type=date]` min-height 47, `.dark` date `color-scheme:dark` |
| 161-162 | `.reveal` / `.in` | opacity+`translate` (NOT `transform`) fade-in, 1.2s |
| 163 | `button.lnk` | re-asserts link font on `<button>` |
| 164 | `:focus-visible` | 1 px currentColor outline, offset 4 px; never applies to form fields (`.fld input,textarea,select{outline:none}` at `:43` has higher specificity), see gotcha 30 |
| 165 | Reduced motion | `*{animation:none!important;transition:none!important}`, `.reveal` forced visible |
| 166 | Print | hides `.hdr`, `.cb > footer`, `.btn`; `.sec` background none |

### 3.2 `assets/js/main.js` — every behaviour block (single IIFE, `'use strict'`)

| Lines | Block | Selector contract | Behaviour |
|---|---|---|---|
| 5-6 | Setup | — | `$$` = querySelectorAll→array; `reduce` = `matchMedia('(prefers-reduced-motion: reduce)')` evaluated ONCE at load |
| 8-19 | Carousels | `[data-carousel]` with `[data-slide]`, `[data-dot]`, `[data-prev]`, `[data-next]` | Per-carousel index `i` starting 0; `go(n)` wraps modulo; sets `hidden` on non-current slides; toggles `.on` + `aria-current="true/false"` on dots. Used by reviews (10 slides) and each room panel (3 slides, 4 independent carousels) |
| 21-36 | Generic tabs | buttons `[data-KEY]`, panels `[data-KEY-panel]` | Click: toggles `.on` on buttons, sets `aria-selected` if `role="tab"` else `aria-pressed`; shows only the panel whose value matches (`hidden`). Optional `onPick(b)` |
| 37-38 | `tabs('spot')`, `tabs('room')` | floor-plan spots (`aria-pressed`), room list (`role=tab` → `aria-selected`) | no extra effect |
| 39-45 | `tabs('tod', …)` | `data-tod` + `data-bg` + `data-fg`, closest `[data-gallery]` | Sets `--c` custom property on the section to `data-bg` and inline `color` to `data-fg` (1.4s colour transition via `.sec`) |
| 47-57 | Steppers | `[data-stepper]` (`data-min` default 1, `data-max` default 99) with `<output>`, `<input>`, `[data-step=±1]` | value = clamp(min, max, (+input.value || min) + step); writes `input.value` and `output.textContent` |
| 59-68 | Pick package | `[data-pick-pkg]` | Sets `select[name="paquete"].value` to the attribute text; toggles `.on` on the `[data-pkg]` card that contains the button; `#solicitar.scrollIntoView({behavior: reduce?'auto':'smooth'})` |
| 70-78 | Share | `[data-share]` (value = relative URL or empty), `[data-title]` (title falls back to `document.title` when absent/empty) | URL = `new URL(share, location.href).href` or `location.href` if empty; `navigator.share({title,url})` (rejection swallowed) else `navigator.clipboard.writeText(url)` and the button text becomes "Enlace copiado" (never reverts); silent no-op when neither API exists |
| 79 | Print | `[data-print]` | `window.print()` |
| 81-88 | Language selector | each `.lang` group | VISUAL ONLY: toggles `.on` and `aria-pressed` within that group. Groups are not synchronised with each other; nothing persists or navigates (`TODO` at line 81) |
| 90-93 | Mobile menu | `[data-menu]`, `[data-menu-open]`, `[data-menu-close]`, `[data-menu] a` | Open: `menu.hidden=false; body.style.overflow='hidden'`. Close (button OR any link inside the menu): `hidden=true; overflow=''`. No Escape handler, no focus trap |
| 95-98 | Confirmation fill | `[data-q]`, `[data-today]` | `URLSearchParams(location.search)`; for each `[data-q=key]` with a non-empty value sets `textContent` (keeps the bracket placeholder otherwise); `[data-today]` = `toLocaleDateString('es-MX',{day:'2-digit',month:'short',year:'numeric'})` |
| 100-108 | Reveal | `.sec h2, .sec figure, .post, .card, .world` (also matches the 10 review slides, 9 `hidden` at load, the 12 gallery figures, 9 of them inside the hidden panels 0/1/3 (panel 2 ships visible), and the #casa/#mesa/#bitacora figures; so `.reveal` is applied to display:none elements and their fade occurs on first show; inferred from the selector, not executed) | Only if `!reduce` and `IntersectionObserver` exists: adds `.reveal`, observes with `rootMargin:'0px 0px -8% 0px'`, adds `.in` once then unobserves |

### 3.3 HTML page modules (see ROUTE_MAP for full trees)

Shared fragments repeated verbatim per page (no templating): mobile menu block (`index.html:20-24`, same lines 20-24 in every page), header (hero variant `index.html:29-39`; light variant e.g. `experiencias-agua.html:26-36`), footer (`index.html:391-417`), `<form class="fgrid" …>`.

## 4. Data flow

```
Visitor fills a form
   index.html#reservar  <form action="gracias.html" method="get">   (index.html:378)
   reservar.html        <form action="gracias.html" method="get">   (reservar.html:52)
   experiencias-agua    <form action="gracias.html" method="get">   (experiencias-agua.html:115)  + hidden origen=experiencias-agua
   experiencias-tierra  <form action="gracias.html" method="get">   (experiencias-tierra.html:115) + hidden origen=experiencias-tierra
        │  native GET submit (no JS, no validation script; HTML5 `required`/type only)
        ▼
gracias.html?nombre=…&correo=…&telefono=…&huespedes=…&llegada=YYYY-MM-DD&salida=YYYY-MM-DD&mensaje=…[&paquete=…&origen=…]
        │  main.js:95-97  URLSearchParams → for each [data-q="<param>"] set textContent
        ▼
Postal (gracias.html:41-63)
   data-q=nombre (x2: lines 44, 57), correo (58), telefono (58), llegada (59), salida (59), huespedes (60)
   data-today (55) = client-side today, es-MX
   Unused params (sent but never displayed): mensaje, paquete, origen
```

Facts to preserve:

- NOTHING is persisted or sent anywhere: the only "backend" is the URL query string. README item 9 (`README.md:42`) says forms must later be connected to a real endpoint while keeping the `gracias.html?nombre=…&llegada=…` redirect.
- Per-form field sets differ (see ROUTE_MAP "Forms"): only the experience forms send `origen` and `paquete`; only reservar and experience forms use the stepper (hidden `huespedes`); the home form uses a plain `<input type=number min=1>`.
- Values are rendered raw: dates arrive as ISO `YYYY-MM-DD` (placeholder text says `[dd/mm]`), and empty params leave the `[bracket]` placeholder visible.
- Package pre-selection flow (experience pages): card button `data-pick-pkg="<exact option text>"` → `select[name=paquete].value` → scroll to `#solicitar` → submitted as `paquete=`. The select option values are the option text (no `value=` attributes).
- Stepper value flow: `+/-` → hidden `input[name=huespedes].value` + `<output>` text → submitted.
- Navigation data flow is plain `<a href>` between `.html` files (see ROUTE_MAP "Outbound links").

## 5. Conventions

- **Container queries, not media queries**, for all layout: `.cb{container-type:inline-size}` (`styles.css:4`). Breakpoints on the container width: **1100** (`:101`), **980** (`:51,102,121,131,148`), **760** (`:52,103,122,141,149`), **560** (`:83`, only `.tod button .t`). Fluid sizes use `cqw` (1cqw = 1% of `.cb` width). The only `@media` rules are `prefers-reduced-motion` and `print` (`:165-166`).
- **Section cuts**: every content section except (a) the home page's first section, `<section class="hero" id="inicio">` (`index.html:26`; not a `.sec`, no `--c`, no `.tab`; `styles.css:54` `.hero{...background-color:#3A2F33}`, children video, `.veil`, header, `.mid`, `.bot`; the first tabbed `.sec` is `index.html:51-52`), and (b) the header-carrying first section of the non-home pages (agua, tierra, gracias, propuesta) and reservar's `<main class="sec">` (which start with `<header class="hdr pad wrap">`, no tab) is `<section class="sec" style="--c:<bg>">` and its first child is `<div class="tab"><span class="dot"></span><span class="mono">NN — name</span></div>`. `--c` drives the section background, the tab background and the tab's inverse-corner gradients (so tab and section are visually one shape). Tabs hang above the section (`bottom:100%`) and sit on the previous section's colour; `left:clamp(20px,6cqw,96px)`. `.world` cards use a smaller inline `left:28px` tab with their own `--c` (`index.html:258,265`).
- **Per-element custom properties**: `--c` (section/tab colour), `--w` (world card colour, `index.html:257,264`), `--k` (package card colour, `experiencias-*.html:82…`).
- **Inline styles are used heavily** (spacing, flex layouts, colours `#5D4A50`, opacity, font-size overrides with `clamp()` and `cqw`). Most gaps/column layouts are inline, NOT in the stylesheet. A faithful port must carry the inline values over verbatim (see DESIGN_MAP "Inline override catalogue").
- **State by attribute**: visibility via the `hidden` attribute (made absolute by `[hidden]{display:none!important}`), active state via `.on` class, ARIA via `aria-pressed` (spots, lang) / `aria-selected` (`role=tab`: rooms, tod) / `aria-current` (dots, switch).
- **Data-attribute behaviour hooks**: `data-carousel/slide/dot/prev/next`, `data-spot(-panel)`, `data-room(-panel)`, `data-tod(-panel)/data-bg/data-fg`, `data-gallery`, `data-stepper/min/max/step`, `data-pick-pkg`, `data-pkg`, `data-share/title`, `data-print`, `data-menu(-open/-close)`, `data-q`, `data-today`.
- **Placeholder convention**: anything unknown is written `[in brackets]` (client rule: never invent data). Examples: `[ — ]`, `[n] reseñas verificadas`, `[nombre del huésped] · [mes, año]`, `[tiempo de traslado]`, `[correo de reservaciones]`, `[WhatsApp +52 —]`, `@[instagram]`, `@[cuenta de instagram]`, `[duración] · [nivel] · [incluye]`, `[monto]`, `[Nombre]`.
- **Placeholder visuals**: `.ph` boxes with `isotipo` watermark and text "… · pendiente" stand in for missing photos.
- **Copy language**: Spanish, lower-case mono labels (Courier Prime) with `·` and `—` separators; headings end with a full stop.
- **Motion**: only fades and colour transitions; `.fade` (1.6s), `.reveal` (1.2s), `.sec` colour (1.4s), buttons (.5s), spots (.6s), rooms (.5s), tod markers (1s). Never scroll-jacking. Reduced-motion kills all (`styles.css:165`).
- **Fonts**: `Jost` body (300/400/500), `Josefin Sans` display (`.disp`, 300/400 loaded), `Courier Prime` labels, `Mrs Saint Delafield` script. Fonts are only requested from Google (README substitutes "Minimal" with Josefin Sans).
- **Image conventions**: photos use `.photo` (cover, radius 3) inside a wrapper that owns the `aspect-ratio`; below-the-fold images in tabs/postcards have `loading="lazy"`.

## 6. Gotchas

1. **Duplicate `.stepper` rules.** Identical blocks at `styles.css:113-114` and `129-130`. Harmless but the port must not diverge; keep one.
2. **Dead hero rule at <=760.** `@container (max-width:760px){.hero{min-height:780px}}` (`:52`) is overridden by the LATER `.hero{min-height:clamp(640px,62cqw,900px)}` at `:54` (same specificity). Measured: the hero is 640 px tall at 390 and 834 viewports, 893 px at 1440. A port that "honours" 780 would break parity.
3. **`x-*` ids are duplicated across pages.** `experiencias-agua.html` and `experiencias-tierra.html` both use `#solicitar`, `#x-pkg`, `#x-pp`, `#x-lle`, `#x-sal`, `#x-nom`, `#x-cor`, `#x-msg`. Unique within a page; just keep them page-scoped (and `#x-pp` is referenced by `aria-labelledby` on `<output>` at line 118). `reservar.html` uses `r-*` and `index.html` uses `h-*` prefixes. Note `index.html#reservar` (section id) and the `reservar.html` page are different things; no link targets `index.html#reservar`.
4. **Language selector is visual only** (`main.js:81-88`, `TODO` comment). `.lang` groups (3 on index/agua/tierra/reservar: menu, header, footer; 2 on gracias: menu + header, no footer; 2 on propuesta-privada: menu + footer, no header group and the menu has no opener) are NOT synchronised; each toggles only its own `.on`/`aria-pressed`. Header/menu labels are `es en fr de`, footer labels are `español english français deutsch`. The `<html lang>` is always `es`. Language buttons have no `type` attribute and no `lang`/`hreflang` wiring.
5. **Placeholder anchors that go nowhere.** `href="#whatsapp"` (`index.html:373`, `experiencias-agua.html:124`, `experiencias-tierra.html:124`, `reservar.html:63`, `propuesta-privada.html:61`), `href="#airbnb"` (`index.html:58,374`, `reservar.html:64`), `href="#instagram"` (`index.html:320`), `href="#privacidad"` (every page footer: `index.html:415`, `experiencias-agua.html:152`, `experiencias-tierra.html:152`, `reservar.html:93`, `propuesta-privada.html:90`). None of these ids exist in the DOM; they only jump to top/no-op. README says to replace `#whatsapp` with `https://wa.me/52XXXXXXXXXX` (`README.md:39`). Do not invent targets; R03 covers `#privacidad`.
6. **`[bracket]` placeholders must be preserved** verbatim (client rule, `requirements/00-contexto.md`). The postal `[Nombre] [correo] [teléfono] [dd/mm] [n] [fecha]` are intentional fallbacks when the query is empty (`gracias.html:44,55,57-60`).
7. **No-JS / reveal pitfall.** `index.html:345,349,353,357` ship `.post.reveal` in the HTML. `.reveal` starts at `opacity:0` (`styles.css:161`); it only becomes visible via `main.js` (IntersectionObserver) or reduced motion. With JS disabled or without IntersectionObserver those four postcards stay invisible. The other revealed elements get `.reveal` only from JS (so they are visible without JS).
8. **`.reveal` overrides `.card` transition.** `.card{transition:transform .8s}` (`:110`) is overridden by the later `.reveal{transition:opacity,translate}` (`:161`) on cards, so the `.8s` transform transition never runs once JS has added `.reveal`.
9. **Reveal uses the `translate` property, not `transform`**, deliberately, so the inline `transform:rotate(...)` on `.post` (`index.html:345…`) survives. (The `.front/.back` rotations are NOT governed by this: the reveal selector `.sec h2, .sec figure, .post, .card, .world` (`main.js:102`) never matches them; see gotcha 29.) Keep `translate`. The selector also matches hidden carousel slides and tab-panel figures (see 3.2 Reveal); a `useReveal` hook must handle elements that are `hidden` at load.
10. **`hidden` + inline `display`.** Several panels carry inline `display:flex`/`grid` (`data-spot-panel`, slides). Only `[hidden]{display:none!important}` (`:151`) makes them hide. A port using conditional rendering is fine; a port toggling a class must keep `!important`.
11. **Tab replays animation.** `.gal.fade` has `animation:fadeIn 1.6s`. Because the panel goes `display:none`→block on each time-of-day switch, the fade replays every switch.
12. **Hero header is shrink-to-fit.** `.hero` is a flex column and `.hdr.wrap` has `margin:0 auto`, so the hero header does NOT stretch: measured width 1035 px at 1440 (not 1320) and 551/339 px at 834/390 (`styles.css:34,18,54`). The hero `.bot` avoids this with inline `width:100%` (`index.html:46`). Other pages' headers are 1320/834/390 wide, except `reservar.html`: its header sits inside `main.sec`, the right column of `.res` (`7fr` of 12, `styles.css:124`), so at 1440 it is about 840 px wide, not 1320; at 834/390 the grid collapses to one column (`:131`, <=980) and 834/390 hold. Reproduce this exactly.
13. **Active-link bug on tierra.** In `experiencias-tierra.html:28` the underlined "Experiencias" nav link points to `experiencias-agua.html` (identical header copy-pasted from agua). Both experience pages underline "Experiencias" (`style="border-bottom:1px solid currentColor;padding-bottom:6px"`); no other page underlines any nav link.
14. **`robots.txt` vs noindex.** `robots.txt` disallows `/propuesta-privada.html` and `/gracias.html`. Disallow + `noindex` is contradictory for crawlers (they cannot read the meta tag); README says propuesta is "fuera del menú y de robots.txt" (`README.md:16`), which reads as not-listed but the file lists it. Flag for R07/R08; do not change here.
15. **Missing video.** `<video … poster=terraza-atardecer.jpg><source src="assets/video/hero.mp4">` (`index.html:27`) — the file does not exist; the poster shows. `.hero` background fallback `#3A2F33`, veil `rgba(42,30,28,.26)` on top.
16. **Mobile menu is a `role="dialog"` without focus management.** `.mnav` is `position:fixed; inset:0; z-index:50` (`:154`). Measured: it covers exactly the viewport (900/1194/844 px) even though `.cb` has `container-type:inline-size`. Body scroll is locked via inline `overflow:hidden` on `<body>`.
17. **`.lang` buttons use `Courier Prime` inside Jost context; `.lang button.on` is underlined, others opacity .6.**
18. **`share` copy-link fallback** permanently rewrites the button text to "Enlace copiado" (never restored) (`main.js:76`); `gracias.html:67` `data-share=""` shares the current `location.href` including query string (contains personal data).
19. **`reduce` is evaluated once** at script load (`main.js:6`); toggling the OS setting while the page is open does not update JS-driven behaviour (CSS media query does update).
20. **Scrollbar width affects cqw.** `.cb` width is the body width; with classic (non-overlay) scrollbars every `cqw` value is computed on viewport minus scrollbar. Parity tests must fix scrollbar behaviour (hide scrollbars / headless overlay).
21. **Stepper edge cases.** `min = +data-min || 1`, `max = +data-max || 99` (`main.js:50`); a `data-min="0"` would silently become 1. `reservar` max 16, experiencias max 24; initial value 2 for all (`output` text and hidden input).
22. **Pick-package matching** relies on exact option text equality (`select.value = text`); `Aún no sé · quiero recomendaciones` is a 4th option with no card. Card `data-pkg="1"` ships with `.on` (outline) and the matching `<option selected>`.
23. **Fonts: no `gstatic` preconnect**, `display=swap`, relative `og:image` paths (README item 14 asks for absolute URLs later).
24. **Unused CSS/classes:** `.grain` (`:19`), `.hide-t` (`:51`), the rule `.hero .bot .hide-m` (`styles.css:103`; the only `.hide-m` elements are the header `.lang` groups: `index.html:36`, agua/tierra `:33`, `reservar.html:43`, `gracias.html:33`), `.btn-sand:hover` fine; asset `logo-vertical.png` never referenced.
25. **Print:** `@media print` hides `.hdr`, `.cb > footer`, `.btn` (so "Descargar postal" itself disappears when printing) (`:166`).
26. **Tab geometry is sensitive.** `.tab` inverse corners are 20 px radial-gradients with a 0.5 px AA band (`transparent 19.5px, var(--c) 20px`, `:23-24`); the tab only works if the section above it ends with a different colour. Changing grain/transition would show seams.
27. **`reservar.html` footer** sits inside `.cb` after `.res` (not inside `<main>`); `main.sec` has `padding-top:0` and contains the page `<header>`. `.res` min-height 1400 at >980.
28. **`gracias.html` has NO footer and no `.tab`**; `propuesta-privada.html` header has no nav/menu button/lang/CTA (just logo + chip) even though the mobile menu markup exists in the page.

29. **Postcard back rotation depends on motion setting (parity gotcha).** `.back` is `<article class="back fade">` (`gracias.html:41`): `.fade{animation:fadeIn 1.6s ease both}` (`styles.css:48`) ends on `transform:none` (`:49`) with fill-mode `both`, so in normal motion the end keyframe overrides `.back{transform:rotate(1.2deg)}` (`styles.css:135`) and the back card ends UN-rotated; it is rotated 1.2deg only under `prefers-reduced-motion: reduce` (`animation:none!important`, `styles.css:165`). `.front` has no `.fade` and keeps its -4deg. (Derived from reading the CSS; no browser run.) A port that replaces `.fade` with a different entrance (React state, `useReveal` using `translate`) changes the rendered result; the parity baseline for `gracias` depends on the motion setting.
30. **Form-field focus indicator is effectively absent (cascade facts).** (a) The global `:focus-visible{outline:1px solid currentColor;outline-offset:4px}` (`styles.css:164`, specificity 0,1,0) never applies to form fields because `.fld input,.fld textarea,.fld select{...outline:none...}` (`:43`, 0,1,1) beats it. (b) Inside `.dark` (the agua/tierra `#solicitar` forms, `experiencias-agua.html:108-125`, `experiencias-tierra.html:108-125`) the focus underline never changes: `.dark .fld input,.dark .fld textarea{border-bottom-color:rgba(246,241,235,.4)}` (`:115`, 0,2,1) has the same specificity as `.fld input:focus,.fld textarea:focus{border-bottom-color:#2A2829}` (`:45`) and comes later, so it wins. (c) `select` has no focus rule at all (`.dark .fld select` at `:157` only styles it). Net: experience-form text, date, textarea and select fields show no visible focus indicator; light-section forms (home, reservar) rely solely on the `#2A2829` underline change. A port that reorders rules or moves to CSS Modules would silently change this; it bears on the R01 Lighthouse Accessibility criterion. Replicate or deliberately fix (with sign-off).

## 7. Git / freshness inputs

- Part B baseline commit `6ae98cd` ("Sitio estático inicial de Casa Blackaller"). Current HEAD is `0e85b67` ("casa-blackaller-v2-nextjs: Next.js 16 + OpenNext on Cloudflare (R01-R08)"), which commits the whole Next.js app on top of it. `requirements/` and `.architect-team/` are untracked.
- Part A update mode: `git diff --name-only 0e85b67..HEAD`. Part B update mode (baseline only) stays `6ae98cd`.
