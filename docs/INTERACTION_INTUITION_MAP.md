---
last_intuited: 2026-11-27T17:34:24Z
confirmed: true
confirmed_at: 2026-11-27T19:46:36Z
scope_note: R01-R08 only; the R09-R12 admin-panel interactions (casa-blackaller-admin-panel) are NOT intuited here, see the "Scope (R09-R12)" paragraph below
last_currency_update: 2026-12-01T14:31:22Z  # cb2adm master-review r2: scope note for R09-R12 added (no entries re-intuited). Earlier, 2026-11-30T08:08:38Z, Phase 8 doc-updater: build-status note + docs/ROUTE_MAP.md:N citations re-anchored +40 for its Part A insertion, plus two pre-existing misanchors fixed (2230: 422->390, 4390: 217->425); the intuition itself (last_intuited) was not re-run
build_status: built-not-deployed
producer: interaction-intuiter
inputs:
  - docs/ROUTE_MAP.md
  - docs/DESIGN_MAP.md
  - docs/INTEGRATION_MAP.md
  - requirements/00-contexto.md
  - requirements/R01-migracion-nextjs.md
  - requirements/R02-idiomas.md
  - requirements/R03-aviso-privacidad.md
  - requirements/R04-favicons-metadatos.md
  - requirements/R05-formularios.md
  - requirements/R06-panel-solicitudes.md
  - requirements/R07-propuestas-privadas.md
  - requirements/R08-despliegue-docs.md
  - .architect-team/decisions.jsonl
covers_screens: 11
covers_elements: 215
confidence_summary:
  high: 166
  medium: 30
  low: 3
  unknown: 16
---

# INTERACTION_INTUITION_MAP, Casa Blackaller v2 (Next.js target)

Run `cb2-20261126220047`, Phase -1D input, `appearance_mode: strict`. Intuited against `ROUTE_MAP.md` (commit 6ae98cd, equal to HEAD, so not stale), `DESIGN_MAP.md`, `INTEGRATION_MAP.md` and requirements R01 to R08. Nothing here is built; routes are the target routes of R02.

**Build status (2026-11-30T07:31:32Z, Phase 8 currency update):** the change `casa-blackaller-v2-nextjs` has now built the target routes and elements this map intuits. They are on branch `architect-team/casa-blackaller-v2-nextjs`, uncommitted when this note was written, and not deployed. The run paragraph above was written before the build and says "nothing here is built"; that no longer holds. The current routes are in `docs/ROUTE_MAP.md` Part A. Candidates marked `UNSPECIFIED` for panel mutations were settled as POST route handlers under `/panel/**`: `/panel/solicitudes/<id>/estado`, `/panel/propuestas/crear`, `/panel/propuestas/<id>`, `/panel/propuestas/<id>/duplicar` and `/panel/propuestas/<id>/activa` (RD-48). The element entries below are the confirmed Phase -1D intuition and were not re-intuited.

**Scope (R09-R12), cb2adm master-review r2 currency note:** this map covers requirements R01 to R08 only and was not re-intuited for the admin-panel change `casa-blackaller-admin-panel` (R09 calendario, R10 reseñas, R11 sellos de Airbnb, R12 despliegue y docs). It has no entries for `/panel/calendario`, `/panel/resenas`, `/panel/airbnb`, the public Airbnb badges (sellos) on the home page, the public reviews section, or the availability pre-check of the reservation form. Those interactions are recorded elsewhere: per requirement in `openspec/changes/casa-blackaller-admin-panel/coverage-map.json` (`intuition_triples`), and as the converged interaction inventory of that change in the reviewer passes under `.architect-team/interaction/casa-blackaller-admin-panel/` (convergence record `.architect-team/converge/interaction-20261201T042651Z.json`, `INTERACTION COMPLETE` after 10 rounds). The routes themselves are in `docs/ROUTE_MAP.md` and their integrations in `docs/INTEGRATION_MAP.md`. `covers_screens: 11` and `covers_elements: 215` above count R01-R08 only.

## How to read this map

- Screens covered (11): shared chrome (Header, MobileMenu, Footer, LanguageSwitcher, one entry set for every page), home, experiencias/agua, experiencias/tierra, reservar, gracias, p/[slug] (public proposal), and four panel screens (solicitudes list, solicitud detail, propuestas list, propuesta form). The privacy page (R03) has no interactive element of its own beyond the shared chrome, so it carries no entries.
- Existing elements come from the static site and carry the ROUTE_MAP citation. Elements added by the requirements and absent from the static design (Turnstile, honeypot, sending state, error states, privacy-notice links, panel, proposal management, proposal confirmation) cite the requirement line and say "design silent".
- `INTEGRATION_MAP.md` has no endpoint ids; the only API is `POST /api/solicitud` (TB-1) plus server reads. Panel mutations have no fixed path (OQ-7), so their candidate endpoints are marked `UNSPECIFIED` with the TB-8 / access-matrix row as source.
- Client-only elements (navigation, state toggles, overlays) are `high` when ROUTE_MAP documents the behaviour and a requirement scenario or the design confirms it; they carry `candidate_endpoints: []` deliberately.
- Placeholder anchors (#whatsapp, #airbnb, #instagram) are `high` as inert stubs because the run decision log already settled them (`confirmed-stub` candidates for Phase 5).
- Additive field `shared_question_group`: elements that raise the same question carry the same group id so the Phase -1D gate can drill it once and fan the answer out to every member.
- Post-gate fields are null until the Phase -1D gate runs.

## Elements

### chrome__header__menu__1

```yaml
element_id: "chrome__header__menu__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Menú"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu / #22-header-variants"
intuited_action: "Open the full-screen mobile menu over the page and lock page scroll; only offered at narrow widths."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:95-99,112 (data-menu-open, hidden by default, body overflow hidden)"
  - "requirements/R01-migracion-nextjs.md scenario 6 (Menú -> menu visible)"
  - "docs/DESIGN_MAP.md#7 (buttons with in-page effect only)"
  - "client-only: no endpoint applies"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the full-screen mobile menu over the page and lock page scroll; only offered at narrow widths."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__cerrar__1

```yaml
element_id: "chrome__menu__cerrar__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Cerrar"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Close the mobile menu and restore page scroll."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:95,99"
  - "R01 scenario 6 (Cerrar -> menu hidden)"
  - "client-only: no endpoint applies"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Close the mobile menu and restore page scroll."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__la-casa__1

```yaml
element_id: "chrome__menu__la-casa__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "La casa"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Go to /[lang]#casa in the current language and close the menu."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:96,99 (link list; any link click also closes the menu)"
  - "docs/ROUTE_MAP.md#10 navigation table"
  - "docs/INTEGRATION_MAP.md#41-route-mapping (index -> /[lang]/, agua/tierra/reservar targets)"
  - "requirements/R02-idiomas.md:8 (routes under /[lang]/)"
  - "client-only navigation: no API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]#casa in the current language and close the menu."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__habitaciones__1

```yaml
element_id: "chrome__menu__habitaciones__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Habitaciones"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Go to /[lang]#habitaciones in the current language and close the menu."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:96,99 (link list; any link click also closes the menu)"
  - "docs/ROUTE_MAP.md#10 navigation table"
  - "docs/INTEGRATION_MAP.md#41-route-mapping (index -> /[lang]/, agua/tierra/reservar targets)"
  - "requirements/R02-idiomas.md:8 (routes under /[lang]/)"
  - "client-only navigation: no API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]#habitaciones in the current language and close the menu."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__galeria__1

```yaml
element_id: "chrome__menu__galeria__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Galería"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Go to /[lang]#galeria in the current language and close the menu."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:96,99 (link list; any link click also closes the menu)"
  - "docs/ROUTE_MAP.md#10 navigation table"
  - "docs/INTEGRATION_MAP.md#41-route-mapping (index -> /[lang]/, agua/tierra/reservar targets)"
  - "requirements/R02-idiomas.md:8 (routes under /[lang]/)"
  - "client-only navigation: no API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]#galeria in the current language and close the menu."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__experiencias-agua__1

```yaml
element_id: "chrome__menu__experiencias-agua__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Experiencias · Agua"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Go to /[lang]/experiencias/agua in the current language and close the menu."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:96,99 (link list; any link click also closes the menu)"
  - "docs/ROUTE_MAP.md#10 navigation table"
  - "docs/INTEGRATION_MAP.md#41-route-mapping (index -> /[lang]/, agua/tierra/reservar targets)"
  - "requirements/R02-idiomas.md:8 (routes under /[lang]/)"
  - "client-only navigation: no API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]/experiencias/agua in the current language and close the menu."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__experiencias-tierra__1

```yaml
element_id: "chrome__menu__experiencias-tierra__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Experiencias · Tierra"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Go to /[lang]/experiencias/tierra in the current language and close the menu."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:96,99 (link list; any link click also closes the menu)"
  - "docs/ROUTE_MAP.md#10 navigation table"
  - "docs/INTEGRATION_MAP.md#41-route-mapping (index -> /[lang]/, agua/tierra/reservar targets)"
  - "requirements/R02-idiomas.md:8 (routes under /[lang]/)"
  - "client-only navigation: no API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]/experiencias/tierra in the current language and close the menu."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__como-llegar__1

```yaml
element_id: "chrome__menu__como-llegar__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Cómo llegar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Go to /[lang]#llegar in the current language and close the menu."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:96,99 (link list; any link click also closes the menu)"
  - "docs/ROUTE_MAP.md#10 navigation table"
  - "docs/INTEGRATION_MAP.md#41-route-mapping (index -> /[lang]/, agua/tierra/reservar targets)"
  - "requirements/R02-idiomas.md:8 (routes under /[lang]/)"
  - "client-only navigation: no API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]#llegar in the current language and close the menu."
confirmed_endpoint: null
superseded_by: null
```

### chrome__menu__reservar__1

```yaml
element_id: "chrome__menu__reservar__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Reservar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.1-mobile-menu"
intuited_action: "Go to /[lang]/reservar in the current language and close the menu."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:96,99 (link list; any link click also closes the menu)"
  - "docs/ROUTE_MAP.md#10 navigation table"
  - "docs/INTEGRATION_MAP.md#41-route-mapping (index -> /[lang]/, agua/tierra/reservar targets)"
  - "requirements/R02-idiomas.md:8 (routes under /[lang]/)"
  - "client-only navigation: no API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]/reservar in the current language and close the menu."
confirmed_endpoint: null
superseded_by: null
```

### chrome__header__logo-casa-blackaller-inicio__1

```yaml
element_id: "chrome__header__logo-casa-blackaller-inicio__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "logo (Casa Blackaller — inicio)"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.2-header-variants"
intuited_action: "Go to the home page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:113 (logo link to index.html, every page including propuesta)"
  - "docs/INTEGRATION_MAP.md#22 (header logo row)"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the home page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### chrome__header__la-casa__1

```yaml
element_id: "chrome__header__la-casa__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "La casa"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.2-header-variants"
intuited_action: "Go to /[lang]#casa (scrolls to that section of the home page)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:111 (header nav) and #10"
  - "docs/INTEGRATION_MAP.md#22 header nav row"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]#casa (scrolls to that section of the home page)."
confirmed_endpoint: null
superseded_by: null
```

### chrome__header__habitaciones__1

```yaml
element_id: "chrome__header__habitaciones__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Habitaciones"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.2-header-variants"
intuited_action: "Go to /[lang]#habitaciones (scrolls to that section of the home page)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:111 (header nav) and #10"
  - "docs/INTEGRATION_MAP.md#22 header nav row"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]#habitaciones (scrolls to that section of the home page)."
confirmed_endpoint: null
superseded_by: null
```

### chrome__header__como-llegar__1

```yaml
element_id: "chrome__header__como-llegar__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Cómo llegar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.2-header-variants"
intuited_action: "Go to /[lang]#llegar (scrolls to that section of the home page)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:111 (header nav) and #10"
  - "docs/INTEGRATION_MAP.md#22 header nav row"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to /[lang]#llegar (scrolls to that section of the home page)."
confirmed_endpoint: null
superseded_by: null
```

### chrome__header__experiencias__1

```yaml
element_id: "chrome__header__experiencias__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Experiencias"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.2-header-variants"
intuited_action: "Go to the Agua experiences page of the current language (on the Tierra page this same link also points to Agua, preserved as approved)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:111,455 (header Experiencias -> agua, also on tierra page)"
  - "docs/DESIGN_MAP.md#8 drift 4"
  - ".architect-team/decisions.jsonl entry 'tierra page Experiencias nav link points to agua page' (preserve)"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the Agua experiences page of the current language (on the Tierra page this same link also points to Agua, preserved as approved)."
confirmed_endpoint: null
superseded_by: null
```

### chrome__header__reservar-cta__1

```yaml
element_id: "chrome__header__reservar-cta__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "Reservar (CTA)"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.2-header-variants"
intuited_action: "Go to the booking-request page of the current language. Absent on the private proposal page."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:115,458"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the booking-request page of the current language. Absent on the private proposal page."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-header__es__1

```yaml
element_id: "chrome__lang-header__es__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "es"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-header__en__1

```yaml
element_id: "chrome__lang-header__en__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "en"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-header__fr__1

```yaml
element_id: "chrome__lang-header__fr__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "fr"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-header__de__1

```yaml
element_id: "chrome__lang-header__de__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "de"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-menu__es__1

```yaml
element_id: "chrome__lang-menu__es__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "es"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-menu__en__1

```yaml
element_id: "chrome__lang-menu__en__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "en"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-menu__fr__1

```yaml
element_id: "chrome__lang-menu__fr__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "fr"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-menu__de__1

```yaml
element_id: "chrome__lang-menu__de__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "de"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-footer__espanol__1

```yaml
element_id: "chrome__lang-footer__espanol__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "español"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-footer__english__1

```yaml
element_id: "chrome__lang-footer__english__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "english"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-footer__francais__1

```yaml
element_id: "chrome__lang-footer__francais__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "français"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__lang-footer__deutsch__1

```yaml
element_id: "chrome__lang-footer__deutsch__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "deutsch"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:114,128,148 (today visual-only .on/aria-pressed; R02 replaces it)"
  - "requirements/R02-idiomas.md:13 ('selector del encabezado y del pie lleva a la misma página en el otro idioma')"
  - "R02 scenario 2 (clic en 'en' -> /en/experiencias/agua, html lang=en)"
  - "docs/INTEGRATION_MAP.md#28 inventory of groups per page; TB-10"
  - "client-only navigation resolved by locale routing (no API endpoint)"
  - "Applies to the groups each page actually has: gracias has header+menu groups and no footer group; propuesta has menu (unreachable) + footer groups and no header group (OQ-29, handled in propuesta__footer__idioma)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Switch the site to this language, landing on the same page (same path and, where present, the same ?id) in that language; the button of the current language shows as pressed."
confirmed_endpoint: null
superseded_by: null
```

### chrome__footer__aviso-de-privacidad__1

```yaml
element_id: "chrome__footer__aviso-de-privacidad__1"
route: "/[lang]/* (shared chrome: Header, MobileMenu, Footer; variants per page)"
element_label: "aviso de privacidad"
element_kind: link
design_source: "docs/ROUTE_MAP.md#2.3-footer"
intuited_action: "Open the privacy-notice page in the current language."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/<privacy route; name not fixed by R03>", "source": "docs/INTEGRATION_MAP.md#41-route-mapping row '#privacidad'; TB-12", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:129,460 (footer link today href=#privacidad, placeholder)"
  - "requirements/R03-aviso-privacidad.md:11 and scenario 1 (pie de /es/ -> aviso de privacidad -> 200 con título)"
  - "docs/INTEGRATION_MAP.md#4.2 TB-12; OQ-23 (route name open, does not change the user effect)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the privacy-notice page in the current language."
confirmed_endpoint: null
superseded_by: null
```

### home__hero__reservar__1

```yaml
element_id: "home__hero__reservar__1"
route: "/[lang]"
element_label: "Reservar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.0-inicio-hero"
intuited_action: "Go to the booking-request page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:177,465"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the booking-request page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-1__1

```yaml
element_id: "home__reviews-carousel__resena-1__1"
route: "/[lang]"
element_label: "Reseña 1"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 1 of 10 (its quote and caption 'reseña 01 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 1 of 10 (its quote and caption 'reseña 01 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-2__1

```yaml
element_id: "home__reviews-carousel__resena-2__1"
route: "/[lang]"
element_label: "Reseña 2"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 2 of 10 (its quote and caption 'reseña 02 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 2 of 10 (its quote and caption 'reseña 02 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-3__1

```yaml
element_id: "home__reviews-carousel__resena-3__1"
route: "/[lang]"
element_label: "Reseña 3"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 3 of 10 (its quote and caption 'reseña 03 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 3 of 10 (its quote and caption 'reseña 03 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-4__1

```yaml
element_id: "home__reviews-carousel__resena-4__1"
route: "/[lang]"
element_label: "Reseña 4"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 4 of 10 (its quote and caption 'reseña 04 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 4 of 10 (its quote and caption 'reseña 04 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-5__1

```yaml
element_id: "home__reviews-carousel__resena-5__1"
route: "/[lang]"
element_label: "Reseña 5"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 5 of 10 (its quote and caption 'reseña 05 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 5 of 10 (its quote and caption 'reseña 05 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-6__1

```yaml
element_id: "home__reviews-carousel__resena-6__1"
route: "/[lang]"
element_label: "Reseña 6"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 6 of 10 (its quote and caption 'reseña 06 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 6 of 10 (its quote and caption 'reseña 06 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-7__1

```yaml
element_id: "home__reviews-carousel__resena-7__1"
route: "/[lang]"
element_label: "Reseña 7"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 7 of 10 (its quote and caption 'reseña 07 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 7 of 10 (its quote and caption 'reseña 07 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-8__1

```yaml
element_id: "home__reviews-carousel__resena-8__1"
route: "/[lang]"
element_label: "Reseña 8"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 8 of 10 (its quote and caption 'reseña 08 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 8 of 10 (its quote and caption 'reseña 08 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-9__1

```yaml
element_id: "home__reviews-carousel__resena-9__1"
route: "/[lang]"
element_label: "Reseña 9"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 9 of 10 (its quote and caption 'reseña 09 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 9 of 10 (its quote and caption 'reseña 09 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-10__1

```yaml
element_id: "home__reviews-carousel__resena-10__1"
route: "/[lang]"
element_label: "Reseña 10"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show review 10 of 10 (its quote and caption 'reseña 10 de 10') and mark this dot active."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185-187 (data-dot, aria-label 'Reseña N')"
  - "requirements/R01-migracion-nextjs.md scenario 2 (punto 10 -> reseña 10 de 10)"
  - "client-only state: no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show review 10 of 10 (its quote and caption 'reseña 10 de 10') and mark this dot active."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-anterior__1

```yaml
element_id: "home__reviews-carousel__resena-anterior__1"
route: "/[lang]"
element_label: "Reseña anterior"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show the previous review, wrapping from the first to the tenth."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185,187"
  - "R01 scenario 2"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the previous review, wrapping from the first to the tenth."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews-carousel__resena-siguiente__1

```yaml
element_id: "home__reviews-carousel__resena-siguiente__1"
route: "/[lang]"
element_label: "Reseña siguiente"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Show the next review, wrapping from the tenth to the first."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:185,187"
  - "R01 scenario 2 (3 clics -> reseña 04 de 10)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the next review, wrapping from the tenth to the first."
confirmed_endpoint: null
superseded_by: null
```

### home__reviews__ver-anuncio-en-airbnb__1

```yaml
element_id: "home__reviews__ver-anuncio-en-airbnb__1"
route: "/[lang]"
element_label: "Ver anuncio en Airbnb"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.1-huespedes-reviews"
intuited_action: "Inert placeholder link (href stays #airbnb until the client supplies the listing URL); a click only appends the hash."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:182,466"
  - "docs/DESIGN_MAP.md#7 (awaiting_confirmation true)"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors' (keep as placeholders)"
  - "requirements/00-contexto.md:11 (P-02: no invented contact data)"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder link (href stays #airbnb until the client supplies the listing URL); a click only appends the hash."
confirmed_endpoint: null
superseded_by: null
```

### home__floor-plan__01-terraza-y-alberca__1

```yaml
element_id: "home__floor-plan__01-terraza-y-alberca__1"
route: "/[lang]"
element_label: "01 · Terraza y alberca"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.2-casa-floorplan"
intuited_action: "Mark spot 01 pressed and show the panel 'Terraza y alberca' (photo or placeholder, number, title, text) beside the plan."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:195-218 (data-spot, aria-pressed, data-spot-panel)"
  - "R01 scenario 3 (punto 06 -> panel Fosa de buceo, aria-pressed true)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Mark spot 01 pressed and show the panel 'Terraza y alberca' (photo or placeholder, number, title, text) beside the plan."
confirmed_endpoint: null
superseded_by: null
```

### home__floor-plan__02-sala__1

```yaml
element_id: "home__floor-plan__02-sala__1"
route: "/[lang]"
element_label: "02 · Sala"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.2-casa-floorplan"
intuited_action: "Mark spot 02 pressed and show the panel 'Sala' (photo or placeholder, number, title, text) beside the plan."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:195-218 (data-spot, aria-pressed, data-spot-panel)"
  - "R01 scenario 3 (punto 06 -> panel Fosa de buceo, aria-pressed true)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Mark spot 02 pressed and show the panel 'Sala' (photo or placeholder, number, title, text) beside the plan."
confirmed_endpoint: null
superseded_by: null
```

### home__floor-plan__03-comedor-y-cocina__1

```yaml
element_id: "home__floor-plan__03-comedor-y-cocina__1"
route: "/[lang]"
element_label: "03 · Comedor y cocina"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.2-casa-floorplan"
intuited_action: "Mark spot 03 pressed and show the panel 'Comedor y cocina' (photo or placeholder, number, title, text) beside the plan."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:195-218 (data-spot, aria-pressed, data-spot-panel)"
  - "R01 scenario 3 (punto 06 -> panel Fosa de buceo, aria-pressed true)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Mark spot 03 pressed and show the panel 'Comedor y cocina' (photo or placeholder, number, title, text) beside the plan."
confirmed_endpoint: null
superseded_by: null
```

### home__floor-plan__04-habitaciones__1

```yaml
element_id: "home__floor-plan__04-habitaciones__1"
route: "/[lang]"
element_label: "04 · Habitaciones"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.2-casa-floorplan"
intuited_action: "Mark spot 04 pressed and show the panel 'Habitaciones' (photo or placeholder, number, title, text) beside the plan."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:195-218 (data-spot, aria-pressed, data-spot-panel)"
  - "R01 scenario 3 (punto 06 -> panel Fosa de buceo, aria-pressed true)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Mark spot 04 pressed and show the panel 'Habitaciones' (photo or placeholder, number, title, text) beside the plan."
confirmed_endpoint: null
superseded_by: null
```

### home__floor-plan__05-casa-de-huespedes__1

```yaml
element_id: "home__floor-plan__05-casa-de-huespedes__1"
route: "/[lang]"
element_label: "05 · Casa de huéspedes"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.2-casa-floorplan"
intuited_action: "Mark spot 05 pressed and show the panel 'Casa de huéspedes' (photo or placeholder, number, title, text) beside the plan."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:195-218 (data-spot, aria-pressed, data-spot-panel)"
  - "R01 scenario 3 (punto 06 -> panel Fosa de buceo, aria-pressed true)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Mark spot 05 pressed and show the panel 'Casa de huéspedes' (photo or placeholder, number, title, text) beside the plan."
confirmed_endpoint: null
superseded_by: null
```

### home__floor-plan__06-fosa-de-buceo__1

```yaml
element_id: "home__floor-plan__06-fosa-de-buceo__1"
route: "/[lang]"
element_label: "06 · Fosa de buceo"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.2-casa-floorplan"
intuited_action: "Mark spot 06 pressed and show the panel 'Fosa de buceo' (photo or placeholder, number, title, text) beside the plan."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:195-218 (data-spot, aria-pressed, data-spot-panel)"
  - "R01 scenario 3 (punto 06 -> panel Fosa de buceo, aria-pressed true)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Mark spot 06 pressed and show the panel 'Fosa de buceo' (photo or placeholder, number, title, text) beside the plan."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-tabs__habitacion-01-nombre__1

```yaml
element_id: "home__rooms-tabs__habitacion-01-nombre__1"
route: "/[lang]"
element_label: "Habitación 01 · [nombre]"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:222,227 (role=tab, aria-selected)"
  - "R01 scenario 4 (Casa de huéspedes -> panel visible)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-tabs__habitacion-02-nombre__1

```yaml
element_id: "home__rooms-tabs__habitacion-02-nombre__1"
route: "/[lang]"
element_label: "Habitación 02 · [nombre]"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:222,227 (role=tab, aria-selected)"
  - "R01 scenario 4 (Casa de huéspedes -> panel visible)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-tabs__habitacion-03-nombre__1

```yaml
element_id: "home__rooms-tabs__habitacion-03-nombre__1"
route: "/[lang]"
element_label: "Habitación 03 · [nombre]"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:222,227 (role=tab, aria-selected)"
  - "R01 scenario 4 (Casa de huéspedes -> panel visible)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-tabs__casa-de-huespedes__1

```yaml
element_id: "home__rooms-tabs__casa-de-huespedes__1"
route: "/[lang]"
element_label: "Casa de huéspedes"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:222,227 (role=tab, aria-selected)"
  - "R01 scenario 4 (Casa de huéspedes -> panel visible)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select this room tab and show its photo carousel and info panel; the other panels hide."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-1-carousel__foto-1__1

```yaml
element_id: "home__rooms-panel-1-carousel__foto-1__1"
route: "/[lang]"
element_label: "Foto 1"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 1 of 3 of 'Habitación 01 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 1 of 3 of 'Habitación 01 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-1-carousel__foto-2__1

```yaml
element_id: "home__rooms-panel-1-carousel__foto-2__1"
route: "/[lang]"
element_label: "Foto 2"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 2 of 3 of 'Habitación 01 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 2 of 3 of 'Habitación 01 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-1-carousel__foto-3__1

```yaml
element_id: "home__rooms-panel-1-carousel__foto-3__1"
route: "/[lang]"
element_label: "Foto 3"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 3 of 3 of 'Habitación 01 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 3 of 3 of 'Habitación 01 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-1-carousel__foto-anterior__1

```yaml
element_id: "home__rooms-panel-1-carousel__foto-anterior__1"
route: "/[lang]"
element_label: "Foto anterior"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the previous photo of 'Habitación 01 · [nombre]', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the previous photo of 'Habitación 01 · [nombre]', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-1-carousel__foto-siguiente__1

```yaml
element_id: "home__rooms-panel-1-carousel__foto-siguiente__1"
route: "/[lang]"
element_label: "Foto siguiente"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the next photo of 'Habitación 01 · [nombre]', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "R01 scenario 4 (Foto siguiente 1->2)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the next photo of 'Habitación 01 · [nombre]', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-2-carousel__foto-1__1

```yaml
element_id: "home__rooms-panel-2-carousel__foto-1__1"
route: "/[lang]"
element_label: "Foto 1"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 1 of 3 of 'Habitación 02 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 1 of 3 of 'Habitación 02 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-2-carousel__foto-2__1

```yaml
element_id: "home__rooms-panel-2-carousel__foto-2__1"
route: "/[lang]"
element_label: "Foto 2"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 2 of 3 of 'Habitación 02 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 2 of 3 of 'Habitación 02 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-2-carousel__foto-3__1

```yaml
element_id: "home__rooms-panel-2-carousel__foto-3__1"
route: "/[lang]"
element_label: "Foto 3"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 3 of 3 of 'Habitación 02 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 3 of 3 of 'Habitación 02 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-2-carousel__foto-anterior__1

```yaml
element_id: "home__rooms-panel-2-carousel__foto-anterior__1"
route: "/[lang]"
element_label: "Foto anterior"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the previous photo of 'Habitación 02 · [nombre]', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the previous photo of 'Habitación 02 · [nombre]', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-2-carousel__foto-siguiente__1

```yaml
element_id: "home__rooms-panel-2-carousel__foto-siguiente__1"
route: "/[lang]"
element_label: "Foto siguiente"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the next photo of 'Habitación 02 · [nombre]', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "R01 scenario 4 (Foto siguiente 1->2)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the next photo of 'Habitación 02 · [nombre]', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-3-carousel__foto-1__1

```yaml
element_id: "home__rooms-panel-3-carousel__foto-1__1"
route: "/[lang]"
element_label: "Foto 1"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 1 of 3 of 'Habitación 03 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 1 of 3 of 'Habitación 03 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-3-carousel__foto-2__1

```yaml
element_id: "home__rooms-panel-3-carousel__foto-2__1"
route: "/[lang]"
element_label: "Foto 2"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 2 of 3 of 'Habitación 03 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 2 of 3 of 'Habitación 03 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-3-carousel__foto-3__1

```yaml
element_id: "home__rooms-panel-3-carousel__foto-3__1"
route: "/[lang]"
element_label: "Foto 3"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 3 of 3 of 'Habitación 03 · [nombre]' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 3 of 3 of 'Habitación 03 · [nombre]' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-3-carousel__foto-anterior__1

```yaml
element_id: "home__rooms-panel-3-carousel__foto-anterior__1"
route: "/[lang]"
element_label: "Foto anterior"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the previous photo of 'Habitación 03 · [nombre]', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the previous photo of 'Habitación 03 · [nombre]', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-3-carousel__foto-siguiente__1

```yaml
element_id: "home__rooms-panel-3-carousel__foto-siguiente__1"
route: "/[lang]"
element_label: "Foto siguiente"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the next photo of 'Habitación 03 · [nombre]', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "R01 scenario 4 (Foto siguiente 1->2)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the next photo of 'Habitación 03 · [nombre]', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-4-carousel__foto-1__1

```yaml
element_id: "home__rooms-panel-4-carousel__foto-1__1"
route: "/[lang]"
element_label: "Foto 1"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 1 of 3 of 'Casa de huéspedes' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 1 of 3 of 'Casa de huéspedes' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-4-carousel__foto-2__1

```yaml
element_id: "home__rooms-panel-4-carousel__foto-2__1"
route: "/[lang]"
element_label: "Foto 2"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 2 of 3 of 'Casa de huéspedes' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 2 of 3 of 'Casa de huéspedes' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-4-carousel__foto-3__1

```yaml
element_id: "home__rooms-panel-4-carousel__foto-3__1"
route: "/[lang]"
element_label: "Foto 3"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show photo 3 of 3 of 'Casa de huéspedes' and mark this dot active (each room keeps its own position)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227 (per-panel carousel state, dots aria-label 'Foto N')"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show photo 3 of 3 of 'Casa de huéspedes' and mark this dot active (each room keeps its own position)."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-4-carousel__foto-anterior__1

```yaml
element_id: "home__rooms-panel-4-carousel__foto-anterior__1"
route: "/[lang]"
element_label: "Foto anterior"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the previous photo of 'Casa de huéspedes', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the previous photo of 'Casa de huéspedes', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__rooms-panel-4-carousel__foto-siguiente__1

```yaml
element_id: "home__rooms-panel-4-carousel__foto-siguiente__1"
route: "/[lang]"
element_label: "Foto siguiente"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.3-habitaciones-roomstabs"
intuited_action: "Show the next photo of 'Casa de huéspedes', wrapping."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:225,227"
  - "R01 scenario 4 (Foto siguiente 1->2)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Show the next photo of 'Casa de huéspedes', wrapping."
confirmed_endpoint: null
superseded_by: null
```

### home__time-of-day-tabs__amanecer__1

```yaml
element_id: "home__time-of-day-tabs__amanecer__1"
route: "/[lang]"
element_label: "Amanecer"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.4-galeria-timeofdaygallery"
intuited_action: "Select the 'Amanecer' moment: show its three photos and caption and fade the whole gallery section to background #F6F1EB with text #2A2829."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:233-253 (data-tod, data-bg, data-fg, --c transition)"
  - "R01 scenario 5 (Noche -> --c #3A2F33, texto #F6F1EB; Amanecer -> #F6F1EB)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select the 'Amanecer' moment: show its three photos and caption and fade the whole gallery section to background #F6F1EB with text #2A2829."
confirmed_endpoint: null
superseded_by: null
```

### home__time-of-day-tabs__mediodia__1

```yaml
element_id: "home__time-of-day-tabs__mediodia__1"
route: "/[lang]"
element_label: "Mediodía"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.4-galeria-timeofdaygallery"
intuited_action: "Select the 'Mediodía' moment: show its three photos and caption and fade the whole gallery section to background #EFE4DA with text #2A2829."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:233-253 (data-tod, data-bg, data-fg, --c transition)"
  - "R01 scenario 5 (Noche -> --c #3A2F33, texto #F6F1EB; Amanecer -> #F6F1EB)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select the 'Mediodía' moment: show its three photos and caption and fade the whole gallery section to background #EFE4DA with text #2A2829."
confirmed_endpoint: null
superseded_by: null
```

### home__time-of-day-tabs__atardecer__1

```yaml
element_id: "home__time-of-day-tabs__atardecer__1"
route: "/[lang]"
element_label: "Atardecer"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.4-galeria-timeofdaygallery"
intuited_action: "Select the 'Atardecer' moment: show its three photos and caption and fade the whole gallery section to background #E7D2C3 with text #2A2829."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:233-253 (data-tod, data-bg, data-fg, --c transition)"
  - "R01 scenario 5 (Noche -> --c #3A2F33, texto #F6F1EB; Amanecer -> #F6F1EB)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select the 'Atardecer' moment: show its three photos and caption and fade the whole gallery section to background #E7D2C3 with text #2A2829."
confirmed_endpoint: null
superseded_by: null
```

### home__time-of-day-tabs__noche__1

```yaml
element_id: "home__time-of-day-tabs__noche__1"
route: "/[lang]"
element_label: "Noche"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.4-galeria-timeofdaygallery"
intuited_action: "Select the 'Noche' moment: show its three photos and caption and fade the whole gallery section to background #3A2F33 with text #F6F1EB."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:233-253 (data-tod, data-bg, data-fg, --c transition)"
  - "R01 scenario 5 (Noche -> --c #3A2F33, texto #F6F1EB; Amanecer -> #F6F1EB)"
  - "client-only state"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Select the 'Noche' moment: show its three photos and caption and fade the whole gallery section to background #3A2F33 with text #F6F1EB."
confirmed_endpoint: null
superseded_by: null
```

### home__experiences__explorar-el-agua__1

```yaml
element_id: "home__experiences__explorar-el-agua__1"
route: "/[lang]"
element_label: "Explorar el agua"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.5-experiencias-experienceworlds"
intuited_action: "Go to the Agua experiences page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:262,467"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the Agua experiences page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### home__experiences__explorar-la-tierra__1

```yaml
element_id: "home__experiences__explorar-la-tierra__1"
route: "/[lang]"
element_label: "Explorar la tierra"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.5-experiencias-experienceworlds"
intuited_action: "Go to the Tierra experiences page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:263,468"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the Tierra experiences page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### home__bitacora__cuenta-de-instagram__1

```yaml
element_id: "home__bitacora__cuenta-de-instagram__1"
route: "/[lang]"
element_label: "@[cuenta de instagram]"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.8-bitacora"
intuited_action: "Inert placeholder link (href stays #instagram until the client supplies the account)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:276,469"
  - "docs/DESIGN_MAP.md#7 (awaiting_confirmation true)"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder link (href stays #instagram until the client supplies the account)."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-1__descargar__1

```yaml
element_id: "home__postcards-1__descargar__1"
route: "/[lang]"
element_label: "Descargar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Download the full-size image 'terraza-atardecer.jpg' as 'postal-terraza.jpg' (native browser download; no dialog from the site)."
candidate_endpoints:
  - {"method": "GET", "path": "/assets/img/terraza-atardecer.jpg", "source": "docs/INTEGRATION_MAP.md#26 postcard download; OQ-5 (must be root-absolute under /[lang]/)", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:281,290,470"
  - "docs/INTEGRATION_MAP.md#26 (same-origin download of 2000 px JPG)"
  - "static asset, not an API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Download the full-size image 'terraza-atardecer.jpg' as 'postal-terraza.jpg' (native browser download; no dialog from the site)."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-1__compartir__1

```yaml
element_id: "home__postcards-1__compartir__1"
route: "/[lang]"
element_label: "Compartir"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:290 (navigator.share / clipboard fallback)"
  - "docs/INTEGRATION_MAP.md#26"
  - "requirements/R02-idiomas.md:10 (no fixed text outside dictionaries, so 'Enlace copiado' goes through i18n)"
  - "client-only browser API"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-2__descargar__1

```yaml
element_id: "home__postcards-2__descargar__1"
route: "/[lang]"
element_label: "Descargar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Download the full-size image 'tierra-sierra-san-francisco.jpg' as 'postal-sierra.jpg' (native browser download; no dialog from the site)."
candidate_endpoints:
  - {"method": "GET", "path": "/assets/img/tierra-sierra-san-francisco.jpg", "source": "docs/INTEGRATION_MAP.md#26 postcard download; OQ-5 (must be root-absolute under /[lang]/)", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:281,290,470"
  - "docs/INTEGRATION_MAP.md#26 (same-origin download of 2000 px JPG)"
  - "static asset, not an API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Download the full-size image 'tierra-sierra-san-francisco.jpg' as 'postal-sierra.jpg' (native browser download; no dialog from the site)."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-2__compartir__1

```yaml
element_id: "home__postcards-2__compartir__1"
route: "/[lang]"
element_label: "Compartir"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:290 (navigator.share / clipboard fallback)"
  - "docs/INTEGRATION_MAP.md#26"
  - "requirements/R02-idiomas.md:10 (no fixed text outside dictionaries, so 'Enlace copiado' goes through i18n)"
  - "client-only browser API"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-3__descargar__1

```yaml
element_id: "home__postcards-3__descargar__1"
route: "/[lang]"
element_label: "Descargar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Download the full-size image 'agua-tortuga.jpg' as 'postal-mar.jpg' (native browser download; no dialog from the site)."
candidate_endpoints:
  - {"method": "GET", "path": "/assets/img/agua-tortuga.jpg", "source": "docs/INTEGRATION_MAP.md#26 postcard download; OQ-5 (must be root-absolute under /[lang]/)", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:281,290,470"
  - "docs/INTEGRATION_MAP.md#26 (same-origin download of 2000 px JPG)"
  - "static asset, not an API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Download the full-size image 'agua-tortuga.jpg' as 'postal-mar.jpg' (native browser download; no dialog from the site)."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-3__compartir__1

```yaml
element_id: "home__postcards-3__compartir__1"
route: "/[lang]"
element_label: "Compartir"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:290 (navigator.share / clipboard fallback)"
  - "docs/INTEGRATION_MAP.md#26"
  - "requirements/R02-idiomas.md:10 (no fixed text outside dictionaries, so 'Enlace copiado' goes through i18n)"
  - "client-only browser API"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-4__descargar__1

```yaml
element_id: "home__postcards-4__descargar__1"
route: "/[lang]"
element_label: "Descargar"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Download the full-size image 'silla-tejida.jpg' as 'postal-detalle.jpg' (native browser download; no dialog from the site)."
candidate_endpoints:
  - {"method": "GET", "path": "/assets/img/silla-tejida.jpg", "source": "docs/INTEGRATION_MAP.md#26 postcard download; OQ-5 (must be root-absolute under /[lang]/)", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:281,290,470"
  - "docs/INTEGRATION_MAP.md#26 (same-origin download of 2000 px JPG)"
  - "static asset, not an API endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Download the full-size image 'silla-tejida.jpg' as 'postal-detalle.jpg' (native browser download; no dialog from the site)."
confirmed_endpoint: null
superseded_by: null
```

### home__postcards-4__compartir__1

```yaml
element_id: "home__postcards-4__compartir__1"
route: "/[lang]"
element_label: "Compartir"
element_kind: button
design_source: "docs/ROUTE_MAP.md#3.9-postales-postcard"
intuited_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:290 (navigator.share / clipboard fallback)"
  - "docs/INTEGRATION_MAP.md#26"
  - "requirements/R02-idiomas.md:10 (no fixed text outside dictionaries, so 'Enlace copiado' goes through i18n)"
  - "client-only browser API"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the device share sheet with this postcard's title and absolute image URL; if unavailable copy the URL and show the button text 'Enlace copiado' (localized); with neither API nothing happens."
confirmed_endpoint: null
superseded_by: null
```

### home__reservar-section__whatsapp__1

```yaml
element_id: "home__reservar-section__whatsapp__1"
route: "/[lang]"
element_label: "WhatsApp"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.10-reservar-inquiryform-home-variant"
intuited_action: "Inert placeholder link (href stays #whatsapp until the client supplies the number)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:294,471"
  - "docs/DESIGN_MAP.md#7"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder link (href stays #whatsapp until the client supplies the number)."
confirmed_endpoint: null
superseded_by: null
```

### home__reservar-section__ver-en-airbnb__1

```yaml
element_id: "home__reservar-section__ver-en-airbnb__1"
route: "/[lang]"
element_label: "Ver en Airbnb"
element_kind: link
design_source: "docs/ROUTE_MAP.md#3.10-reservar-inquiryform-home-variant"
intuited_action: "Inert placeholder link (href stays #airbnb)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:294,472"
  - "docs/DESIGN_MAP.md#7"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder link (href stays #airbnb)."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__nombre__1

```yaml
element_id: "home__form-inicio__nombre__1"
route: "/[lang]"
element_label: "nombre"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type the guest's name (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:387"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's name (required)."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__correo__1

```yaml
element_id: "home__form-inicio__correo__1"
route: "/[lang]"
element_label: "correo"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type the guest's email (required, valid email)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:388"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's email (required, valid email)."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__telefono__1

```yaml
element_id: "home__form-inicio__telefono__1"
route: "/[lang]"
element_label: "teléfono"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type an optional phone number."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:389"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type an optional phone number."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__huespedes__1

```yaml
element_id: "home__form-inicio__huespedes__1"
route: "/[lang]"
element_label: "huéspedes"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type the number of guests (optional in the current markup)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: medium
evidence:
  - "docs/ROUTE_MAP.md:390"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
  - "docs/INTEGRATION_MAP.md#43 row huespedes; OQ-11"
ambiguity_question: "The home form's huéspedes is a free number input that can be left empty and has no maximum, while the API requires 1 to 24 (R05:9) and the reservar and experience forms use steppers. Should the home field (a) keep the free input and default an empty value to 2 (the placeholder) before sending, (b) keep it but treat empty as a validation error on this field, or (c) clamp to 1 to 24 in the browser? Option (a) preserves the approved look; (b) adds a visible error for a currently optional field."
user_verdict: corrected
correction_note: "User 2026-11-27: huéspedes de inicio opcional (1-24)."
confirmed_action: "Optional guest count; when present it must be 1 to 24 (browser min=1 max=24, server 1-24); empty is stored as null."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### home__form-inicio__llegada__1

```yaml
element_id: "home__form-inicio__llegada__1"
route: "/[lang]"
element_label: "llegada"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Pick the arrival date (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:391"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the arrival date (required)."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__salida__1

```yaml
element_id: "home__form-inicio__salida__1"
route: "/[lang]"
element_label: "salida"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Pick the departure date (required; must be after llegada)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:392"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the departure date (required; must be after llegada)."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__mensaje__1

```yaml
element_id: "home__form-inicio__mensaje__1"
route: "/[lang]"
element_label: "mensaje"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type an optional free-text message."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:393"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type an optional free-text message."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__enviar-solicitud__1

```yaml
element_id: "home__form-inicio__enviar-solicitud__1"
route: "/[lang]"
element_label: "Enviar solicitud"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form H)"
intuited_action: "Send the inquiry (origen inicio, language of the current route); on success go to the postcard page /[lang]/gracias?id=<id> with no personal data in the URL."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:395 (Enviar solicitud submit, GET to gracias.html today)"
  - "docs/INTEGRATION_MAP.md#43 (origen 'inicio' to be injected), #51, TB-1, TB-6"
  - "requirements/R05-formularios.md:8,21 and scenario 5"
  - "OQ-3 settled by the contract table: InquiryForm takes origen as a prop"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Send the inquiry (origen inicio, language of the current route); on success go to the postcard page /[lang]/gracias?id=<id> with no personal data in the URL."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__al-enviar-aceptas-el-aviso-de-privacidad__1

```yaml
element_id: "home__form-inicio__al-enviar-aceptas-el-aviso-de-privacidad__1"
route: "/[lang]"
element_label: "Al enviar aceptas el aviso de privacidad"
element_kind: link
design_source: "requirements/R03-aviso-privacidad.md:11 (design silent: no such link in static markup)"
intuited_action: "Open the privacy-notice page of the current language from beside the form's submit row."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/<privacy route; name not fixed by R03>", "source": "docs/INTEGRATION_MAP.md#42 TB-12", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "requirements/R03-aviso-privacidad.md:11 ('junto a cada formulario: Al enviar aceptas el aviso de privacidad') and scenario 2"
  - "docs/INTEGRATION_MAP.md#42 TB-12"
  - "docs/ROUTE_MAP.md:129 (footer link today)"
  - "Placement beside the submit row is not specified by the design; strict appearance applies"
  - "docs/ROUTE_MAP.md:383-395 (form H)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the privacy-notice page of the current language from beside the form's submit row."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__turnstile-invisible__1

```yaml
element_id: "home__form-inicio__turnstile-invisible__1"
route: "/[lang]"
element_label: "Turnstile (invisible)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "Obtain a Turnstile token without any visible step for the guest and send it with the submission."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "docs/INTEGRATION_MAP.md#43 (Turnstile token field name not fixed), #53, OQ-8, OQ-19, OQ-25"
  - "docs/ROUTE_MAP.md#8 (no anti-spam today)"
  - "docs/ROUTE_MAP.md:383-395 (form H)"
ambiguity_question: "Should the Turnstile widget in this form be fully invisible (managed/invisible mode, no box on the page, so the approved layout is unchanged) or render the visible box that the reference project tribumarina uses (T/src/components/site/reservar/Turnstile.tsx:97)? Invisible keeps pixel parity under strict appearance but gives the guest no feedback if the challenge fails; the visible box adds an element the approved design does not contain. And what does the guest see if the token cannot be obtained (script blocked): the form stays submittable and the server answers 403, or the submit button is held disabled?"
shared_question_group: "Q-TURNSTILE"
user_verdict: confirmed
correction_note: "User 2026-11-27: Turnstile invisible."
confirmed_action: "Invisible Turnstile; no visible box (pixel parity); token verified server-side before any effect."
confirmed_endpoint: "POST /api/solicitud (siteverify server-side)"
superseded_by: null
```

### home__form-inicio__honeypot-campo-oculto__1

```yaml
element_id: "home__form-inicio__honeypot-campo-oculto__1"
route: "/[lang]"
element_label: "Honeypot (campo oculto)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:10 (design silent)"
intuited_action: "A hidden field no human fills; if it arrives filled the submission is silently accepted without saving or emailing."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,27"
  - "docs/INTEGRATION_MAP.md#43 (field name not fixed), OQ-12; section 7 row 'Honeypot' (no counterpart in T)"
  - "requirements/README.md:13 (strict: must be visually absent)"
  - "docs/ROUTE_MAP.md:383-395 (form H)"
ambiguity_question: "When the hidden honeypot field arrives filled, R05 requires 200 and no row or email. Should that 200 return a plausible { id } so the client still navigates to /[lang]/gracias?id=... (the bot sees an indistinguishable success, but gracias must then render sanely for an id that does not exist), or return a bare 200 and the client stays on the form with no message? The field must be visually absent and unreachable by keyboard and screen reader."
shared_question_group: "Q-HONEYPOT"
user_verdict: corrected
correction_note: "User 2026-11-27: honeypot 200 con id falso."
confirmed_action: "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### home__form-inicio__estado-enviando__1

```yaml
element_id: "home__form-inicio__estado-enviando__1"
route: "/[lang]"
element_label: "estado enviando"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "While the submission is in flight the form shows a 'sending' state and prevents a second submit."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:19 ('estados enviando / error en línea')"
  - "docs/INTEGRATION_MAP.md#9.2 row 'Double click on submit' (unspecified), OQ-13"
  - "docs/ROUTE_MAP.md:383-395 (form H)"
ambiguity_question: "While the request is in flight, what does the submit button show? (a) the same label with the button disabled (no visual change, strict-safe, double submit blocked), (b) a new 'enviando...' label in all four languages (a new visible string), or (c) a spinner (a new visual element that the approved design does not contain)."
shared_question_group: "Q-SENDING"
user_verdict: corrected
correction_note: "User 2026-11-27: botón deshabilitado sin cambiar texto."
confirmed_action: "While sending, the submit button is disabled with its label unchanged; double submit blocked."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### home__form-inicio__error-en-linea-campo__1

```yaml
element_id: "home__form-inicio__error-en-linea-campo__1"
route: "/[lang]"
element_label: "error en línea (campo)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19,25,30 (design shows no error state)"
intuited_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R05-formularios.md:19,25,30 and scenarios 2 and 7"
  - "docs/INTEGRATION_MAP.md#43 (400 with field error keyed salida), #6 error envelope { error: validation, fields }"
  - "docs/ROUTE_MAP.md#8 (native HTML5 validation only today; error text styling is the one design gap, to be taken from existing .fld tokens)"
  - "docs/ROUTE_MAP.md:383-395 (form H)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
confirmed_endpoint: null
superseded_by: null
```

### home__form-inicio__error-general-403-red__1

```yaml
element_id: "home__form-inicio__error-general-403-red__1"
route: "/[lang]"
element_label: "error general (403 / red)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:26 (design silent)"
intuited_action: "When the submission fails for a reason that is not a field error (Turnstile 403, server or network failure) the guest is told and can retry without retyping."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:26 (403 only as a status; no UI named)"
  - "docs/INTEGRATION_MAP.md#92 rows 'Turnstile token missing or invalid', 'D1 insert fails' (not specified), OQ-15"
  - "docs/ROUTE_MAP.md:383-395 (form H)"
ambiguity_question: "R05 fixes inline errors only for field validation (400, error keyed salida) and says a 403 is returned for a bad Turnstile token, but not what the guest sees for 403, 429/5xx or a network failure. Should the form show one generic inline message above the submit row (new copy in 4 languages, no new component styling), reuse the field-error style on the closest field, or silently allow retry with the typed values kept?"
shared_question_group: "Q-FAILURE"
user_verdict: corrected
correction_note: "User 2026-11-27: mensaje general en línea, estilo mono, 4 idiomas."
confirmed_action: "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### reservar__form-reservar__nombre__1

```yaml
element_id: "reservar__form-reservar__nombre__1"
route: "/[lang]/reservar"
element_label: "nombre"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type the guest's name (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's name (required)."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__correo__1

```yaml
element_id: "reservar__form-reservar__correo__1"
route: "/[lang]/reservar"
element_label: "correo"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type the guest's email (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's email (required)."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__telefono__1

```yaml
element_id: "reservar__form-reservar__telefono__1"
route: "/[lang]/reservar"
element_label: "teléfono"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type an optional phone number."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type an optional phone number."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar-stepper__un-huesped-menos__1

```yaml
element_id: "reservar__form-reservar-stepper__un-huesped-menos__1"
route: "/[lang]/reservar"
element_label: "Un huésped menos"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form R stepper)"
intuited_action: "Decrease the guest counter by one, never below 1."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401 (data-stepper min 1, max 16, start 2)"
  - "R01 scenario 7 (+ dos veces desde 2 -> 4; - no baja de 1)"
  - "docs/INTEGRATION_MAP.md#210 (the value feeds hidden huespedes sent with the submit)"
  - "client-only state until submit"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Decrease the guest counter by one, never below 1."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar-stepper__un-huesped-mas__1

```yaml
element_id: "reservar__form-reservar-stepper__un-huesped-mas__1"
route: "/[lang]/reservar"
element_label: "Un huésped más"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form R stepper)"
intuited_action: "Increase the guest counter by one, up to 16."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401 (data-stepper min 1, max 16, start 2)"
  - "R01 scenario 7 (+ dos veces desde 2 -> 4; - no baja de 1)"
  - "docs/INTEGRATION_MAP.md#210 (the value feeds hidden huespedes sent with the submit)"
  - "client-only state until submit"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Increase the guest counter by one, up to 16."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__llegada__1

```yaml
element_id: "reservar__form-reservar__llegada__1"
route: "/[lang]/reservar"
element_label: "llegada"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Pick the arrival date (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the arrival date (required)."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__salida__1

```yaml
element_id: "reservar__form-reservar__salida__1"
route: "/[lang]/reservar"
element_label: "salida"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Pick the departure date (required; after llegada)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the departure date (required; after llegada)."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__mensaje__1

```yaml
element_id: "reservar__form-reservar__mensaje__1"
route: "/[lang]/reservar"
element_label: "mensaje"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms"
intuited_action: "Type an optional free-text message."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type an optional free-text message."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__enviar-solicitud__1

```yaml
element_id: "reservar__form-reservar__enviar-solicitud__1"
route: "/[lang]/reservar"
element_label: "Enviar solicitud"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form R)"
intuited_action: "Send the inquiry (origen reservar); on success go to /[lang]/gracias?id=<id>."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:401"
  - "docs/INTEGRATION_MAP.md#43 (origen 'reservar' to be injected), TB-1, TB-6"
  - "requirements/R05-formularios.md scenario 5 (reservar -> gracias?id, postal con nombre, fechas, '3 huéspedes')"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Send the inquiry (origen reservar); on success go to /[lang]/gracias?id=<id>."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__al-enviar-aceptas-el-aviso-de-privacidad__1

```yaml
element_id: "reservar__form-reservar__al-enviar-aceptas-el-aviso-de-privacidad__1"
route: "/[lang]/reservar"
element_label: "Al enviar aceptas el aviso de privacidad"
element_kind: link
design_source: "requirements/R03-aviso-privacidad.md:11 (design silent: no such link in static markup)"
intuited_action: "Open the privacy-notice page of the current language from beside the form's submit row."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/<privacy route; name not fixed by R03>", "source": "docs/INTEGRATION_MAP.md#42 TB-12", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "requirements/R03-aviso-privacidad.md:11 ('junto a cada formulario: Al enviar aceptas el aviso de privacidad') and scenario 2"
  - "docs/INTEGRATION_MAP.md#42 TB-12"
  - "docs/ROUTE_MAP.md:129 (footer link today)"
  - "Placement beside the submit row is not specified by the design; strict appearance applies"
  - "docs/ROUTE_MAP.md:397-401 (form R)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the privacy-notice page of the current language from beside the form's submit row."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__turnstile-invisible__1

```yaml
element_id: "reservar__form-reservar__turnstile-invisible__1"
route: "/[lang]/reservar"
element_label: "Turnstile (invisible)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "Obtain a Turnstile token without any visible step for the guest and send it with the submission."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "docs/INTEGRATION_MAP.md#43 (Turnstile token field name not fixed), #53, OQ-8, OQ-19, OQ-25"
  - "docs/ROUTE_MAP.md#8 (no anti-spam today)"
  - "docs/ROUTE_MAP.md:397-401 (form R)"
ambiguity_question: "Should the Turnstile widget in this form be fully invisible (managed/invisible mode, no box on the page, so the approved layout is unchanged) or render the visible box that the reference project tribumarina uses (T/src/components/site/reservar/Turnstile.tsx:97)? Invisible keeps pixel parity under strict appearance but gives the guest no feedback if the challenge fails; the visible box adds an element the approved design does not contain. And what does the guest see if the token cannot be obtained (script blocked): the form stays submittable and the server answers 403, or the submit button is held disabled?"
shared_question_group: "Q-TURNSTILE"
user_verdict: confirmed
correction_note: "User 2026-11-27: Turnstile invisible."
confirmed_action: "Invisible Turnstile; no visible box (pixel parity); token verified server-side before any effect."
confirmed_endpoint: "POST /api/solicitud (siteverify server-side)"
superseded_by: null
```

### reservar__form-reservar__honeypot-campo-oculto__1

```yaml
element_id: "reservar__form-reservar__honeypot-campo-oculto__1"
route: "/[lang]/reservar"
element_label: "Honeypot (campo oculto)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:10 (design silent)"
intuited_action: "A hidden field no human fills; if it arrives filled the submission is silently accepted without saving or emailing."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,27"
  - "docs/INTEGRATION_MAP.md#43 (field name not fixed), OQ-12; section 7 row 'Honeypot' (no counterpart in T)"
  - "requirements/README.md:13 (strict: must be visually absent)"
  - "docs/ROUTE_MAP.md:397-401 (form R)"
ambiguity_question: "When the hidden honeypot field arrives filled, R05 requires 200 and no row or email. Should that 200 return a plausible { id } so the client still navigates to /[lang]/gracias?id=... (the bot sees an indistinguishable success, but gracias must then render sanely for an id that does not exist), or return a bare 200 and the client stays on the form with no message? The field must be visually absent and unreachable by keyboard and screen reader."
shared_question_group: "Q-HONEYPOT"
user_verdict: corrected
correction_note: "User 2026-11-27: honeypot 200 con id falso."
confirmed_action: "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### reservar__form-reservar__estado-enviando__1

```yaml
element_id: "reservar__form-reservar__estado-enviando__1"
route: "/[lang]/reservar"
element_label: "estado enviando"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "While the submission is in flight the form shows a 'sending' state and prevents a second submit."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:19 ('estados enviando / error en línea')"
  - "docs/INTEGRATION_MAP.md#9.2 row 'Double click on submit' (unspecified), OQ-13"
  - "docs/ROUTE_MAP.md:397-401 (form R)"
ambiguity_question: "While the request is in flight, what does the submit button show? (a) the same label with the button disabled (no visual change, strict-safe, double submit blocked), (b) a new 'enviando...' label in all four languages (a new visible string), or (c) a spinner (a new visual element that the approved design does not contain)."
shared_question_group: "Q-SENDING"
user_verdict: corrected
correction_note: "User 2026-11-27: botón deshabilitado sin cambiar texto."
confirmed_action: "While sending, the submit button is disabled with its label unchanged; double submit blocked."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### reservar__form-reservar__error-en-linea-campo__1

```yaml
element_id: "reservar__form-reservar__error-en-linea-campo__1"
route: "/[lang]/reservar"
element_label: "error en línea (campo)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19,25,30 (design shows no error state)"
intuited_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R05-formularios.md:19,25,30 and scenarios 2 and 7"
  - "docs/INTEGRATION_MAP.md#43 (400 with field error keyed salida), #6 error envelope { error: validation, fields }"
  - "docs/ROUTE_MAP.md#8 (native HTML5 validation only today; error text styling is the one design gap, to be taken from existing .fld tokens)"
  - "docs/ROUTE_MAP.md:397-401 (form R)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
confirmed_endpoint: null
superseded_by: null
```

### reservar__form-reservar__error-general-403-red__1

```yaml
element_id: "reservar__form-reservar__error-general-403-red__1"
route: "/[lang]/reservar"
element_label: "error general (403 / red)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:26 (design silent)"
intuited_action: "When the submission fails for a reason that is not a field error (Turnstile 403, server or network failure) the guest is told and can retry without retyping."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:26 (403 only as a status; no UI named)"
  - "docs/INTEGRATION_MAP.md#92 rows 'Turnstile token missing or invalid', 'D1 insert fails' (not specified), OQ-15"
  - "docs/ROUTE_MAP.md:397-401 (form R)"
ambiguity_question: "R05 fixes inline errors only for field validation (400, error keyed salida) and says a 403 is returned for a bad Turnstile token, but not what the guest sees for 403, 429/5xx or a network failure. Should the form show one generic inline message above the submit row (new copy in 4 languages, no new component styling), reuse the field-error style on the closest field, or silently allow retry with the typed values kept?"
shared_question_group: "Q-FAILURE"
user_verdict: corrected
correction_note: "User 2026-11-27: mensaje general en línea, estilo mono, 4 idiomas."
confirmed_action: "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### reservar__contact-cards__whatsapp__1

```yaml
element_id: "reservar__contact-cards__whatsapp__1"
route: "/[lang]/reservar"
element_label: "WhatsApp"
element_kind: link
design_source: "docs/ROUTE_MAP.md#5-reservar"
intuited_action: "Inert placeholder card link (href stays #whatsapp)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:348,476"
  - "docs/DESIGN_MAP.md#7"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder card link (href stays #whatsapp)."
confirmed_endpoint: null
superseded_by: null
```

### reservar__contact-cards__airbnb__1

```yaml
element_id: "reservar__contact-cards__airbnb__1"
route: "/[lang]/reservar"
element_label: "Airbnb"
element_kind: link
design_source: "docs/ROUTE_MAP.md#5-reservar"
intuited_action: "Inert placeholder card link (href stays #airbnb)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:348,477"
  - "docs/DESIGN_MAP.md#7"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder card link (href stays #airbnb)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__intro-switch__tierra__1

```yaml
element_id: "exp-agua__intro-switch__tierra__1"
route: "/[lang]/experiencias/agua"
element_label: "Tierra"
element_kind: link
design_source: "docs/ROUTE_MAP.md#4.1-intro-section"
intuited_action: "Go to the Tierra experiences page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:315,473,474"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the Tierra experiences page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__packages-1__solicitar-informacion__1

```yaml
element_id: "exp-agua__packages-1__solicitar-informacion__1"
route: "/[lang]/experiencias/agua"
element_label: "Solicitar información"
element_kind: button
design_source: "docs/ROUTE_MAP.md#4.4-packages-packagecard"
intuited_action: "Preselect 'Bautismo de buceo' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:336 (main.js data-pick-pkg -> select[name=paquete], .on, scroll #solicitar)"
  - "requirements/R05-formularios.md:20 and scenario 6 (Pinturas rupestres -> select con 'Pinturas rupestres', formulario en pantalla)"
  - "docs/INTEGRATION_MAP.md#210 (match by exact option text; must survive i18n)"
  - "client-only; the chosen paquete rides on the later POST /api/solicitud"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Preselect 'Bautismo de buceo' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__packages-2__solicitar-informacion__1

```yaml
element_id: "exp-agua__packages-2__solicitar-informacion__1"
route: "/[lang]/experiencias/agua"
element_label: "Solicitar información"
element_kind: button
design_source: "docs/ROUTE_MAP.md#4.4-packages-packagecard"
intuited_action: "Preselect 'Pecios y arrecife' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:336 (main.js data-pick-pkg -> select[name=paquete], .on, scroll #solicitar)"
  - "requirements/R05-formularios.md:20 and scenario 6 (Pinturas rupestres -> select con 'Pinturas rupestres', formulario en pantalla)"
  - "docs/INTEGRATION_MAP.md#210 (match by exact option text; must survive i18n)"
  - "client-only; the chosen paquete rides on the later POST /api/solicitud"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Preselect 'Pecios y arrecife' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__packages-3__solicitar-informacion__1

```yaml
element_id: "exp-agua__packages-3__solicitar-informacion__1"
route: "/[lang]/experiencias/agua"
element_label: "Solicitar información"
element_kind: button
design_source: "docs/ROUTE_MAP.md#4.4-packages-packagecard"
intuited_action: "Preselect 'Mar abierto' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:336 (main.js data-pick-pkg -> select[name=paquete], .on, scroll #solicitar)"
  - "requirements/R05-formularios.md:20 and scenario 6 (Pinturas rupestres -> select con 'Pinturas rupestres', formulario en pantalla)"
  - "docs/INTEGRATION_MAP.md#210 (match by exact option text; must survive i18n)"
  - "client-only; the chosen paquete rides on the later POST /api/solicitud"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Preselect 'Mar abierto' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__paquete__1

```yaml
element_id: "exp-agua__form-solicitar__paquete__1"
route: "/[lang]/experiencias/agua"
element_label: "paquete"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Choose which package the guest asks about (default 'Pecios y arrecife'; last option 'Aún no sé · quiero recomendaciones')."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: medium
evidence:
  - "docs/ROUTE_MAP.md:406"
  - "docs/INTEGRATION_MAP.md#43, #210, OQ-10"
  - "requirements/R05-formularios.md:9,20"
ambiguity_question: "The paquete select today stores the Spanish option text as its value, so the stored value depends on the language the guest used. In D1, the owner email and the panel origen/paquete display, should paquete be stored as (a) a stable language-independent key per package (for example 'pinturas-rupestres'), displayed localized in the panel, or (b) the label in the guest's own language as typed? (a) keeps the panel filterable and the pre-selection contract stable across ES/EN/FR/DE; (b) is closest to today's behaviour."
user_verdict: corrected
correction_note: "User 2026-11-27: paquete como clave estable."
confirmed_action: "Package select stores a stable language-independent key (e.g. pinturas-rupestres); labels localized; panel and owner email show the localized label."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### exp-agua__form-solicitar-stepper__una-persona-menos__1

```yaml
element_id: "exp-agua__form-solicitar-stepper__una-persona-menos__1"
route: "/[lang]/experiencias/agua"
element_label: "Una persona menos"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form X stepper)"
intuited_action: "Decrease the people counter by one, never below 1."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:407 (data-stepper min 1, max 24, start 2)"
  - "R01 scenario 7 (same stepper behaviour)"
  - "client-only state until submit"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Decrease the people counter by one, never below 1."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar-stepper__una-persona-mas__1

```yaml
element_id: "exp-agua__form-solicitar-stepper__una-persona-mas__1"
route: "/[lang]/experiencias/agua"
element_label: "Una persona más"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form X stepper)"
intuited_action: "Increase the people counter by one, up to 24."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:407 (data-stepper min 1, max 24, start 2)"
  - "R01 scenario 7 (same stepper behaviour)"
  - "client-only state until submit"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Increase the people counter by one, up to 24."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__llegada__1

```yaml
element_id: "exp-agua__form-solicitar__llegada__1"
route: "/[lang]/experiencias/agua"
element_label: "llegada"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Pick the arrival date (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the arrival date (required)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__salida__1

```yaml
element_id: "exp-agua__form-solicitar__salida__1"
route: "/[lang]/experiencias/agua"
element_label: "salida"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Pick the departure date (required; after llegada)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the departure date (required; after llegada)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__nombre__1

```yaml
element_id: "exp-agua__form-solicitar__nombre__1"
route: "/[lang]/experiencias/agua"
element_label: "nombre"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Type the guest's name (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's name (required)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__correo__1

```yaml
element_id: "exp-agua__form-solicitar__correo__1"
route: "/[lang]/experiencias/agua"
element_label: "correo"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Type the guest's email (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's email (required)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__mensaje__1

```yaml
element_id: "exp-agua__form-solicitar__mensaje__1"
route: "/[lang]/experiencias/agua"
element_label: "mensaje"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Type an optional free-text message."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type an optional free-text message."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__solicitar-informacion-enviar__1

```yaml
element_id: "exp-agua__form-solicitar__solicitar-informacion-enviar__1"
route: "/[lang]/experiencias/agua"
element_label: "Solicitar información (enviar)"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Send the inquiry (origen experiencias-agua, selected paquete); on success go to /[lang]/gracias?id=<id>."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:409 (submit btn-sand)"
  - "docs/INTEGRATION_MAP.md#43 (origen already hidden, equals the enum member), TB-1, TB-6"
  - "requirements/R05-formularios.md:8,21"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Send the inquiry (origen experiencias-agua, selected paquete); on success go to /[lang]/gracias?id=<id>."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__whatsapp__1

```yaml
element_id: "exp-agua__form-solicitar__whatsapp__1"
route: "/[lang]/experiencias/agua"
element_label: "WhatsApp"
element_kind: link
design_source: "docs/ROUTE_MAP.md#4.5-solicitar"
intuited_action: "Inert placeholder link (href stays #whatsapp)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:339,409,475"
  - "docs/DESIGN_MAP.md#7"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder link (href stays #whatsapp)."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__al-enviar-aceptas-el-aviso-de-privacidad__1

```yaml
element_id: "exp-agua__form-solicitar__al-enviar-aceptas-el-aviso-de-privacidad__1"
route: "/[lang]/experiencias/agua"
element_label: "Al enviar aceptas el aviso de privacidad"
element_kind: link
design_source: "requirements/R03-aviso-privacidad.md:11 (design silent: no such link in static markup)"
intuited_action: "Open the privacy-notice page of the current language from beside the form's submit row."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/<privacy route; name not fixed by R03>", "source": "docs/INTEGRATION_MAP.md#42 TB-12", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "requirements/R03-aviso-privacidad.md:11 ('junto a cada formulario: Al enviar aceptas el aviso de privacidad') and scenario 2"
  - "docs/INTEGRATION_MAP.md#42 TB-12"
  - "docs/ROUTE_MAP.md:129 (footer link today)"
  - "Placement beside the submit row is not specified by the design; strict appearance applies"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the privacy-notice page of the current language from beside the form's submit row."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__turnstile-invisible__1

```yaml
element_id: "exp-agua__form-solicitar__turnstile-invisible__1"
route: "/[lang]/experiencias/agua"
element_label: "Turnstile (invisible)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "Obtain a Turnstile token without any visible step for the guest and send it with the submission."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "docs/INTEGRATION_MAP.md#43 (Turnstile token field name not fixed), #53, OQ-8, OQ-19, OQ-25"
  - "docs/ROUTE_MAP.md#8 (no anti-spam today)"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "Should the Turnstile widget in this form be fully invisible (managed/invisible mode, no box on the page, so the approved layout is unchanged) or render the visible box that the reference project tribumarina uses (T/src/components/site/reservar/Turnstile.tsx:97)? Invisible keeps pixel parity under strict appearance but gives the guest no feedback if the challenge fails; the visible box adds an element the approved design does not contain. And what does the guest see if the token cannot be obtained (script blocked): the form stays submittable and the server answers 403, or the submit button is held disabled?"
shared_question_group: "Q-TURNSTILE"
user_verdict: confirmed
correction_note: "User 2026-11-27: Turnstile invisible."
confirmed_action: "Invisible Turnstile; no visible box (pixel parity); token verified server-side before any effect."
confirmed_endpoint: "POST /api/solicitud (siteverify server-side)"
superseded_by: null
```

### exp-agua__form-solicitar__honeypot-campo-oculto__1

```yaml
element_id: "exp-agua__form-solicitar__honeypot-campo-oculto__1"
route: "/[lang]/experiencias/agua"
element_label: "Honeypot (campo oculto)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:10 (design silent)"
intuited_action: "A hidden field no human fills; if it arrives filled the submission is silently accepted without saving or emailing."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,27"
  - "docs/INTEGRATION_MAP.md#43 (field name not fixed), OQ-12; section 7 row 'Honeypot' (no counterpart in T)"
  - "requirements/README.md:13 (strict: must be visually absent)"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "When the hidden honeypot field arrives filled, R05 requires 200 and no row or email. Should that 200 return a plausible { id } so the client still navigates to /[lang]/gracias?id=... (the bot sees an indistinguishable success, but gracias must then render sanely for an id that does not exist), or return a bare 200 and the client stays on the form with no message? The field must be visually absent and unreachable by keyboard and screen reader."
shared_question_group: "Q-HONEYPOT"
user_verdict: corrected
correction_note: "User 2026-11-27: honeypot 200 con id falso."
confirmed_action: "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### exp-agua__form-solicitar__estado-enviando__1

```yaml
element_id: "exp-agua__form-solicitar__estado-enviando__1"
route: "/[lang]/experiencias/agua"
element_label: "estado enviando"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "While the submission is in flight the form shows a 'sending' state and prevents a second submit."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:19 ('estados enviando / error en línea')"
  - "docs/INTEGRATION_MAP.md#9.2 row 'Double click on submit' (unspecified), OQ-13"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "While the request is in flight, what does the submit button show? (a) the same label with the button disabled (no visual change, strict-safe, double submit blocked), (b) a new 'enviando...' label in all four languages (a new visible string), or (c) a spinner (a new visual element that the approved design does not contain)."
shared_question_group: "Q-SENDING"
user_verdict: corrected
correction_note: "User 2026-11-27: botón deshabilitado sin cambiar texto."
confirmed_action: "While sending, the submit button is disabled with its label unchanged; double submit blocked."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### exp-agua__form-solicitar__error-en-linea-campo__1

```yaml
element_id: "exp-agua__form-solicitar__error-en-linea-campo__1"
route: "/[lang]/experiencias/agua"
element_label: "error en línea (campo)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19,25,30 (design shows no error state)"
intuited_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R05-formularios.md:19,25,30 and scenarios 2 and 7"
  - "docs/INTEGRATION_MAP.md#43 (400 with field error keyed salida), #6 error envelope { error: validation, fields }"
  - "docs/ROUTE_MAP.md#8 (native HTML5 validation only today; error text styling is the one design gap, to be taken from existing .fld tokens)"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
confirmed_endpoint: null
superseded_by: null
```

### exp-agua__form-solicitar__error-general-403-red__1

```yaml
element_id: "exp-agua__form-solicitar__error-general-403-red__1"
route: "/[lang]/experiencias/agua"
element_label: "error general (403 / red)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:26 (design silent)"
intuited_action: "When the submission fails for a reason that is not a field error (Turnstile 403, server or network failure) the guest is told and can retry without retyping."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:26 (403 only as a status; no UI named)"
  - "docs/INTEGRATION_MAP.md#92 rows 'Turnstile token missing or invalid', 'D1 insert fails' (not specified), OQ-15"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "R05 fixes inline errors only for field validation (400, error keyed salida) and says a 403 is returned for a bad Turnstile token, but not what the guest sees for 403, 429/5xx or a network failure. Should the form show one generic inline message above the submit row (new copy in 4 languages, no new component styling), reuse the field-error style on the closest field, or silently allow retry with the typed values kept?"
shared_question_group: "Q-FAILURE"
user_verdict: corrected
correction_note: "User 2026-11-27: mensaje general en línea, estilo mono, 4 idiomas."
confirmed_action: "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### exp-tierra__intro-switch__agua__1

```yaml
element_id: "exp-tierra__intro-switch__agua__1"
route: "/[lang]/experiencias/tierra"
element_label: "Agua"
element_kind: link
design_source: "docs/ROUTE_MAP.md#4.1-intro-section"
intuited_action: "Go to the Agua experiences page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:315,473,474"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the Agua experiences page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__packages-1__solicitar-informacion__1

```yaml
element_id: "exp-tierra__packages-1__solicitar-informacion__1"
route: "/[lang]/experiencias/tierra"
element_label: "Solicitar información"
element_kind: button
design_source: "docs/ROUTE_MAP.md#4.4-packages-packagecard"
intuited_action: "Preselect 'Sierra de la Laguna' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:336 (main.js data-pick-pkg -> select[name=paquete], .on, scroll #solicitar)"
  - "requirements/R05-formularios.md:20 and scenario 6 (Pinturas rupestres -> select con 'Pinturas rupestres', formulario en pantalla)"
  - "docs/INTEGRATION_MAP.md#210 (match by exact option text; must survive i18n)"
  - "client-only; the chosen paquete rides on the later POST /api/solicitud"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Preselect 'Sierra de la Laguna' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__packages-2__solicitar-informacion__1

```yaml
element_id: "exp-tierra__packages-2__solicitar-informacion__1"
route: "/[lang]/experiencias/tierra"
element_label: "Solicitar información"
element_kind: button
design_source: "docs/ROUTE_MAP.md#4.4-packages-packagecard"
intuited_action: "Preselect 'Pinturas rupestres' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:336 (main.js data-pick-pkg -> select[name=paquete], .on, scroll #solicitar)"
  - "requirements/R05-formularios.md:20 and scenario 6 (Pinturas rupestres -> select con 'Pinturas rupestres', formulario en pantalla)"
  - "docs/INTEGRATION_MAP.md#210 (match by exact option text; must survive i18n)"
  - "client-only; the chosen paquete rides on the later POST /api/solicitud"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Preselect 'Pinturas rupestres' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__packages-3__solicitar-informacion__1

```yaml
element_id: "exp-tierra__packages-3__solicitar-informacion__1"
route: "/[lang]/experiencias/tierra"
element_label: "Solicitar información"
element_kind: button
design_source: "docs/ROUTE_MAP.md#4.4-packages-packagecard"
intuited_action: "Preselect 'Volcán de las Tres Vírgenes' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:336 (main.js data-pick-pkg -> select[name=paquete], .on, scroll #solicitar)"
  - "requirements/R05-formularios.md:20 and scenario 6 (Pinturas rupestres -> select con 'Pinturas rupestres', formulario en pantalla)"
  - "docs/INTEGRATION_MAP.md#210 (match by exact option text; must survive i18n)"
  - "client-only; the chosen paquete rides on the later POST /api/solicitud"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Preselect 'Volcán de las Tres Vírgenes' in the form's paquete select, mark this package card as the chosen one and smooth-scroll to the form (instant when reduced motion is set)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__paquete__1

```yaml
element_id: "exp-tierra__form-solicitar__paquete__1"
route: "/[lang]/experiencias/tierra"
element_label: "paquete"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Choose which package the guest asks about (default 'Pinturas rupestres'; last option 'Aún no sé · quiero recomendaciones')."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: medium
evidence:
  - "docs/ROUTE_MAP.md:406"
  - "docs/INTEGRATION_MAP.md#43, #210, OQ-10"
  - "requirements/R05-formularios.md:9,20"
ambiguity_question: "The paquete select today stores the Spanish option text as its value, so the stored value depends on the language the guest used. In D1, the owner email and the panel origen/paquete display, should paquete be stored as (a) a stable language-independent key per package (for example 'pinturas-rupestres'), displayed localized in the panel, or (b) the label in the guest's own language as typed? (a) keeps the panel filterable and the pre-selection contract stable across ES/EN/FR/DE; (b) is closest to today's behaviour."
user_verdict: corrected
correction_note: "User 2026-11-27: paquete como clave estable."
confirmed_action: "Package select stores a stable language-independent key (e.g. pinturas-rupestres); labels localized; panel and owner email show the localized label."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### exp-tierra__form-solicitar-stepper__una-persona-menos__1

```yaml
element_id: "exp-tierra__form-solicitar-stepper__una-persona-menos__1"
route: "/[lang]/experiencias/tierra"
element_label: "Una persona menos"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form X stepper)"
intuited_action: "Decrease the people counter by one, never below 1."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:407 (data-stepper min 1, max 24, start 2)"
  - "R01 scenario 7 (same stepper behaviour)"
  - "client-only state until submit"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Decrease the people counter by one, never below 1."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar-stepper__una-persona-mas__1

```yaml
element_id: "exp-tierra__form-solicitar-stepper__una-persona-mas__1"
route: "/[lang]/experiencias/tierra"
element_label: "Una persona más"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form X stepper)"
intuited_action: "Increase the people counter by one, up to 24."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:407 (data-stepper min 1, max 24, start 2)"
  - "R01 scenario 7 (same stepper behaviour)"
  - "client-only state until submit"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Increase the people counter by one, up to 24."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__llegada__1

```yaml
element_id: "exp-tierra__form-solicitar__llegada__1"
route: "/[lang]/experiencias/tierra"
element_label: "llegada"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Pick the arrival date (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the arrival date (required)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__salida__1

```yaml
element_id: "exp-tierra__form-solicitar__salida__1"
route: "/[lang]/experiencias/tierra"
element_label: "salida"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Pick the departure date (required; after llegada)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the departure date (required; after llegada)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__nombre__1

```yaml
element_id: "exp-tierra__form-solicitar__nombre__1"
route: "/[lang]/experiencias/tierra"
element_label: "nombre"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Type the guest's name (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's name (required)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__correo__1

```yaml
element_id: "exp-tierra__form-solicitar__correo__1"
route: "/[lang]/experiencias/tierra"
element_label: "correo"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Type the guest's email (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the guest's email (required)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__mensaje__1

```yaml
element_id: "exp-tierra__form-solicitar__mensaje__1"
route: "/[lang]/experiencias/tierra"
element_label: "mensaje"
element_kind: form-input
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Type an optional free-text message."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:408"
  - "docs/INTEGRATION_MAP.md#43 target data contract per form"
  - "requirements/R05-formularios.md:9"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type an optional free-text message."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__solicitar-informacion-enviar__1

```yaml
element_id: "exp-tierra__form-solicitar__solicitar-informacion-enviar__1"
route: "/[lang]/experiencias/tierra"
element_label: "Solicitar información (enviar)"
element_kind: button
design_source: "docs/ROUTE_MAP.md#8-forms (Form X)"
intuited_action: "Send the inquiry (origen experiencias-tierra, selected paquete); on success go to /[lang]/gracias?id=<id>."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:409 (submit btn-sand)"
  - "docs/INTEGRATION_MAP.md#43 (origen already hidden, equals the enum member), TB-1, TB-6"
  - "requirements/R05-formularios.md:8,21"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Send the inquiry (origen experiencias-tierra, selected paquete); on success go to /[lang]/gracias?id=<id>."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__whatsapp__1

```yaml
element_id: "exp-tierra__form-solicitar__whatsapp__1"
route: "/[lang]/experiencias/tierra"
element_label: "WhatsApp"
element_kind: link
design_source: "docs/ROUTE_MAP.md#4.5-solicitar"
intuited_action: "Inert placeholder link (href stays #whatsapp)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:339,409,475"
  - "docs/DESIGN_MAP.md#7"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder link (href stays #whatsapp)."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__al-enviar-aceptas-el-aviso-de-privacidad__1

```yaml
element_id: "exp-tierra__form-solicitar__al-enviar-aceptas-el-aviso-de-privacidad__1"
route: "/[lang]/experiencias/tierra"
element_label: "Al enviar aceptas el aviso de privacidad"
element_kind: link
design_source: "requirements/R03-aviso-privacidad.md:11 (design silent: no such link in static markup)"
intuited_action: "Open the privacy-notice page of the current language from beside the form's submit row."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/<privacy route; name not fixed by R03>", "source": "docs/INTEGRATION_MAP.md#42 TB-12", "match_kind": "exact-by-label"}
confidence: high
evidence:
  - "requirements/R03-aviso-privacidad.md:11 ('junto a cada formulario: Al enviar aceptas el aviso de privacidad') and scenario 2"
  - "docs/INTEGRATION_MAP.md#42 TB-12"
  - "docs/ROUTE_MAP.md:129 (footer link today)"
  - "Placement beside the submit row is not specified by the design; strict appearance applies"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the privacy-notice page of the current language from beside the form's submit row."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__turnstile-invisible__1

```yaml
element_id: "exp-tierra__form-solicitar__turnstile-invisible__1"
route: "/[lang]/experiencias/tierra"
element_label: "Turnstile (invisible)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "Obtain a Turnstile token without any visible step for the guest and send it with the submission."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "docs/INTEGRATION_MAP.md#43 (Turnstile token field name not fixed), #53, OQ-8, OQ-19, OQ-25"
  - "docs/ROUTE_MAP.md#8 (no anti-spam today)"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "Should the Turnstile widget in this form be fully invisible (managed/invisible mode, no box on the page, so the approved layout is unchanged) or render the visible box that the reference project tribumarina uses (T/src/components/site/reservar/Turnstile.tsx:97)? Invisible keeps pixel parity under strict appearance but gives the guest no feedback if the challenge fails; the visible box adds an element the approved design does not contain. And what does the guest see if the token cannot be obtained (script blocked): the form stays submittable and the server answers 403, or the submit button is held disabled?"
shared_question_group: "Q-TURNSTILE"
user_verdict: confirmed
correction_note: "User 2026-11-27: Turnstile invisible."
confirmed_action: "Invisible Turnstile; no visible box (pixel parity); token verified server-side before any effect."
confirmed_endpoint: "POST /api/solicitud (siteverify server-side)"
superseded_by: null
```

### exp-tierra__form-solicitar__honeypot-campo-oculto__1

```yaml
element_id: "exp-tierra__form-solicitar__honeypot-campo-oculto__1"
route: "/[lang]/experiencias/tierra"
element_label: "Honeypot (campo oculto)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:10 (design silent)"
intuited_action: "A hidden field no human fills; if it arrives filled the submission is silently accepted without saving or emailing."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,27"
  - "docs/INTEGRATION_MAP.md#43 (field name not fixed), OQ-12; section 7 row 'Honeypot' (no counterpart in T)"
  - "requirements/README.md:13 (strict: must be visually absent)"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "When the hidden honeypot field arrives filled, R05 requires 200 and no row or email. Should that 200 return a plausible { id } so the client still navigates to /[lang]/gracias?id=... (the bot sees an indistinguishable success, but gracias must then render sanely for an id that does not exist), or return a bare 200 and the client stays on the form with no message? The field must be visually absent and unreachable by keyboard and screen reader."
shared_question_group: "Q-HONEYPOT"
user_verdict: corrected
correction_note: "User 2026-11-27: honeypot 200 con id falso."
confirmed_action: "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### exp-tierra__form-solicitar__estado-enviando__1

```yaml
element_id: "exp-tierra__form-solicitar__estado-enviando__1"
route: "/[lang]/experiencias/tierra"
element_label: "estado enviando"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19 (design silent)"
intuited_action: "While the submission is in flight the form shows a 'sending' state and prevents a second submit."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:19 ('estados enviando / error en línea')"
  - "docs/INTEGRATION_MAP.md#9.2 row 'Double click on submit' (unspecified), OQ-13"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "While the request is in flight, what does the submit button show? (a) the same label with the button disabled (no visual change, strict-safe, double submit blocked), (b) a new 'enviando...' label in all four languages (a new visible string), or (c) a spinner (a new visual element that the approved design does not contain)."
shared_question_group: "Q-SENDING"
user_verdict: corrected
correction_note: "User 2026-11-27: botón deshabilitado sin cambiar texto."
confirmed_action: "While sending, the submit button is disabled with its label unchanged; double submit blocked."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### exp-tierra__form-solicitar__error-en-linea-campo__1

```yaml
element_id: "exp-tierra__form-solicitar__error-en-linea-campo__1"
route: "/[lang]/experiencias/tierra"
element_label: "error en línea (campo)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19,25,30 (design shows no error state)"
intuited_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R05-formularios.md:19,25,30 and scenarios 2 and 7"
  - "docs/INTEGRATION_MAP.md#43 (400 with field error keyed salida), #6 error envelope { error: validation, fields }"
  - "docs/ROUTE_MAP.md#8 (native HTML5 validation only today; error text styling is the one design gap, to be taken from existing .fld tokens)"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "When the server rejects a field (for example salida not after llegada, or a missing correo) show the message inline under that field and keep every typed value."
confirmed_endpoint: null
superseded_by: null
```

### exp-tierra__form-solicitar__error-general-403-red__1

```yaml
element_id: "exp-tierra__form-solicitar__error-general-403-red__1"
route: "/[lang]/experiencias/tierra"
element_label: "error general (403 / red)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:26 (design silent)"
intuited_action: "When the submission fails for a reason that is not a field error (Turnstile 403, server or network failure) the guest is told and can retry without retyping."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:26 (403 only as a status; no UI named)"
  - "docs/INTEGRATION_MAP.md#92 rows 'Turnstile token missing or invalid', 'D1 insert fails' (not specified), OQ-15"
  - "docs/ROUTE_MAP.md:403-410 (form X)"
ambiguity_question: "R05 fixes inline errors only for field validation (400, error keyed salida) and says a 403 is returned for a bad Turnstile token, but not what the guest sees for 403, 429/5xx or a network failure. Should the form show one generic inline message above the submit row (new copy in 4 languages, no new component styling), reuse the field-error style on the closest field, or silently allow retry with the typed values kept?"
shared_question_group: "Q-FAILURE"
user_verdict: corrected
correction_note: "User 2026-11-27: mensaje general en línea, estilo mono, 4 idiomas."
confirmed_action: "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### gracias__actions__descargar-postal__1

```yaml
element_id: "gracias__actions__descargar-postal__1"
route: "/[lang]/gracias?id=<id>"
element_label: "Descargar postal"
element_kind: button
design_source: "docs/ROUTE_MAP.md#6-gracias-postcard-postcardshare"
intuited_action: "Open the browser print dialog for the postcard (header, footer and buttons hidden by the print stylesheet); no file is downloaded."
candidate_endpoints: []
confidence: medium
evidence:
  - "docs/ROUTE_MAP.md:362 (data-print, window.print())"
  - "docs/INTEGRATION_MAP.md#26 ('It is the print dialog, not a file download')"
  - "requirements/00-contexto.md:12 (conserve behaviour)"
ambiguity_question: "The button reads 'Descargar postal' (download) but today it calls window.print(), which opens the print dialog and downloads nothing. Should the migrated button (a) keep window.print() exactly (parity; the guest can choose 'Save as PDF'), or (b) generate a real downloadable postcard file (image or PDF) from the server-read postcard? Option (b) is new behaviour and a new endpoint the requirements do not mention."
user_verdict: confirmed
correction_note: "User 2026-11-27: Descargar postal sigue siendo imprimir."
confirmed_action: "Keep window.print() (parity)."
confirmed_endpoint: null
superseded_by: null
```

### gracias__actions__compartir__1

```yaml
element_id: "gracias__actions__compartir__1"
route: "/[lang]/gracias?id=<id>"
element_label: "Compartir"
element_kind: button
design_source: "docs/ROUTE_MAP.md#6-gracias-postcard-postcardshare"
intuited_action: "Open the device share sheet (or copy the link and show 'Enlace copiado') with the URL of this postcard page."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/gracias?id=<id>", "source": "docs/INTEGRATION_MAP.md#46; TB-6", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "docs/ROUTE_MAP.md:362 (data-share='' shares location.href)"
  - "docs/INTEGRATION_MAP.md#23 point 4 and #26, OQ-1, OQ-2, #93 risk 1-2"
  - "requirements/R05-formularios.md:21 ('la URL no trae datos personales')"
ambiguity_question: "In the target the postcard URL is /[lang]/gracias?id=<id>, a public page that shows the guest's name, dates and guest count to anyone holding the link. Should 'Compartir' share (a) that exact URL (the recipient sees this booking's postcard; requires the id to be unguessable), (b) the home URL /[lang]/ with the site title (nothing personal leaves the page), or (c) the postcard image only? This also decides whether the correo/teléfono line stays on the postcard (OQ-2)."
user_verdict: corrected
correction_note: "User 2026-11-27: id secreto + compartir el inicio."
confirmed_action: "Share the home URL /[lang]/ with the site title (Web Share API, copy-link fallback); never the postcard URL. Solicitud ids are unguessable; the postcard keeps the correo/teléfono line (parity)."
confirmed_endpoint: null
superseded_by: null
```

### gracias__actions__volver-a-la-casa__1

```yaml
element_id: "gracias__actions__volver-a-la-casa__1"
route: "/[lang]/gracias?id=<id>"
element_label: "Volver a la casa"
element_kind: link
design_source: "docs/ROUTE_MAP.md#6-gracias-postcard-postcardshare"
intuited_action: "Go to the home page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:362,478"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the home page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### gracias__footer__aviso-de-privacidad-ausente-la-pagina-no-tiene-pie__1

```yaml
element_id: "gracias__footer__aviso-de-privacidad-ausente-la-pagina-no-tiene-pie__1"
route: "/[lang]/gracias?id=<id>"
element_label: "aviso de privacidad (ausente: la página no tiene pie)"
element_kind: link
design_source: "requirements/R03-aviso-privacidad.md:11 vs docs/ROUTE_MAP.md:138"
intuited_action: "Open the privacy notice from the postcard page, if the page is to carry the link at all."
candidate_endpoints: []
confidence: low
evidence:
  - "docs/ROUTE_MAP.md:138,447 (gracias has NO footer, hence no #privacidad link)"
  - "requirements/R03-aviso-privacidad.md:11 ('Enlace desde el pie de todas las páginas')"
  - "docs/INTEGRATION_MAP.md#22 (gracias has no footer)"
  - "conflicting signals: R03 says all pages, strict appearance forbids adding a footer"
ambiguity_question: "R03 asks for the privacy link in the footer of all pages, but gracias.html has no footer and adding one changes the approved layout. Should the postcard page (a) stay without the link (parity; the notice is already linked beside the form the guest just sent), or (b) get a single small 'aviso de privacidad' link in the actions row or at the page bottom (a visible addition)?"
user_verdict: corrected
correction_note: "User 2026-11-27: gracias sin pie."
confirmed_action: "No privacy link on gracias (no footer; parity); the notice is linked beside every form."
confirmed_endpoint: null
superseded_by: null
```

### propuesta__header__logo-casa-blackaller__1

```yaml
element_id: "propuesta__header__logo-casa-blackaller__1"
route: "/[lang]/p/[slug]"
element_label: "logo (Casa Blackaller)"
element_kind: link
design_source: "docs/ROUTE_MAP.md#22-header-variants (minimal)"
intuited_action: "Go to the home page of the current language."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:67,113,459"
  - "client-only navigation"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the home page of the current language."
confirmed_endpoint: null
superseded_by: null
```

### propuesta__inversion__confirmar-propuesta__1

```yaml
element_id: "propuesta__inversion__confirmar-propuesta__1"
route: "/[lang]/p/[slug]"
element_label: "Confirmar propuesta"
element_kind: button
design_source: "docs/ROUTE_MAP.md#7-propuesta-privada"
intuited_action: "Confirm this private proposal on behalf of the guest group, creating an inquiry tied to this proposal that the owner sees in the panel."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: low
evidence:
  - "docs/ROUTE_MAP.md:373,479 (today a plain link to reservar.html, no form, no proposal identity)"
  - "requirements/R07-propuestas-privadas.md:12 ('crea una solicitud con origen = propuesta y propuesta_slug')"
  - "requirements/R07-propuestas-privadas.md:16 scenario 2 ('clic en Confirmar propuesta y enviar')"
  - "docs/INTEGRATION_MAP.md#43 gaps table, OQ-4"
  - "conflicting signals: design = navigate to reservar; requirement = create a solicitud"
ambiguity_question: "What should clicking 'Confirmar propuesta' do on /[lang]/p/[slug]? (a) Reveal an inline form on the proposal page (a new surface the approved page does not contain) and POST /api/solicitud with origen=propuesta and propuesta_slug on its submit; or (b) navigate to /[lang]/reservar?propuesta=<slug> with the existing form prefilled and origen=propuesta (reuses the approved form, but the guest leaves the proposal page)? Posting immediately with no fields is not possible because nombre, correo, llegada and salida are required (R05:9)."
user_verdict: corrected
correction_note: "User 2026-11-27: ir a reservar prellenado."
confirmed_action: "Navigate to /[lang]/reservar?propuesta=<slug>; the reservar form opens with llegada, salida and huéspedes prefilled from the proposal, origen=propuesta and propuesta_slug hidden; the guest types nombre and correo and submits to POST /api/solicitud; success goes to /[lang]/gracias?id=<id>. Prices are already visible on the proposal; the button only records acceptance."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__inversion__hablar-por-whatsapp__1

```yaml
element_id: "propuesta__inversion__hablar-por-whatsapp__1"
route: "/[lang]/p/[slug]"
element_label: "Hablar por WhatsApp"
element_kind: link
design_source: "docs/ROUTE_MAP.md#7-propuesta-privada"
intuited_action: "Inert placeholder link (href stays #whatsapp)."
candidate_endpoints: []
confidence: high
evidence:
  - "docs/ROUTE_MAP.md:373,480"
  - "docs/DESIGN_MAP.md#7"
  - ".architect-team/decisions.jsonl entry '#whatsapp/#airbnb/#instagram placeholder anchors'"
  - "P-02"
  - "confirmed-stub candidate; no endpoint"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Inert placeholder link (href stays #whatsapp)."
confirmed_endpoint: null
superseded_by: null
```

### propuesta__confirm-form__nombre__1

```yaml
element_id: "propuesta__confirm-form__nombre__1"
route: "/[lang]/p/[slug]"
element_label: "nombre"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:12,16 (design silent)"
intuited_action: "Type the guest's name (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:9 (required fields)"
  - "requirements/R07-propuestas-privadas.md:12"
  - "docs/INTEGRATION_MAP.md#43 table column 'Proposal', OQ-4"
  - "no form exists in propuesta-privada.html"
ambiguity_question: "The approved proposal page has no form, so the fields the proposal's 'Confirmar propuesta' collects are undecided. R05:9 requires nombre, correo, llegada and salida (huéspedes 1 to 24); the proposal already carries fechas and personas. Should this form (a) ask the guest for nombre and correo only and prefill llegada, salida and huéspedes from the proposal (hidden, not editable), (b) ask for all required fields with the proposal's values as editable defaults, or (c) be the prefilled /reservar form of the previous question? Decide the field set once and every control below follows it."
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: superseded by reservar prellenado."
confirmed_action: "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__correo__1

```yaml
element_id: "propuesta__confirm-form__correo__1"
route: "/[lang]/p/[slug]"
element_label: "correo"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:12,16 (design silent)"
intuited_action: "Type the guest's email (required)."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:9 (required fields)"
  - "requirements/R07-propuestas-privadas.md:12"
  - "docs/INTEGRATION_MAP.md#43 table column 'Proposal', OQ-4"
  - "no form exists in propuesta-privada.html"
ambiguity_question: "The approved proposal page has no form, so the fields the proposal's 'Confirmar propuesta' collects are undecided. R05:9 requires nombre, correo, llegada and salida (huéspedes 1 to 24); the proposal already carries fechas and personas. Should this form (a) ask the guest for nombre and correo only and prefill llegada, salida and huéspedes from the proposal (hidden, not editable), (b) ask for all required fields with the proposal's values as editable defaults, or (c) be the prefilled /reservar form of the previous question? Decide the field set once and every control below follows it."
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: superseded by reservar prellenado."
confirmed_action: "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__llegada__1

```yaml
element_id: "propuesta__confirm-form__llegada__1"
route: "/[lang]/p/[slug]"
element_label: "llegada"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:12,16 (design silent)"
intuited_action: "Arrival date (required): typed or prefilled from the proposal's fechas."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:9 (required fields)"
  - "requirements/R07-propuestas-privadas.md:12"
  - "docs/INTEGRATION_MAP.md#43 table column 'Proposal', OQ-4"
  - "no form exists in propuesta-privada.html"
ambiguity_question: "The approved proposal page has no form, so the fields the proposal's 'Confirmar propuesta' collects are undecided. R05:9 requires nombre, correo, llegada and salida (huéspedes 1 to 24); the proposal already carries fechas and personas. Should this form (a) ask the guest for nombre and correo only and prefill llegada, salida and huéspedes from the proposal (hidden, not editable), (b) ask for all required fields with the proposal's values as editable defaults, or (c) be the prefilled /reservar form of the previous question? Decide the field set once and every control below follows it."
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: superseded by reservar prellenado."
confirmed_action: "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__salida__1

```yaml
element_id: "propuesta__confirm-form__salida__1"
route: "/[lang]/p/[slug]"
element_label: "salida"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:12,16 (design silent)"
intuited_action: "Departure date (required; after llegada): typed or prefilled from the proposal."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:9 (required fields)"
  - "requirements/R07-propuestas-privadas.md:12"
  - "docs/INTEGRATION_MAP.md#43 table column 'Proposal', OQ-4"
  - "no form exists in propuesta-privada.html"
ambiguity_question: "The approved proposal page has no form, so the fields the proposal's 'Confirmar propuesta' collects are undecided. R05:9 requires nombre, correo, llegada and salida (huéspedes 1 to 24); the proposal already carries fechas and personas. Should this form (a) ask the guest for nombre and correo only and prefill llegada, salida and huéspedes from the proposal (hidden, not editable), (b) ask for all required fields with the proposal's values as editable defaults, or (c) be the prefilled /reservar form of the previous question? Decide the field set once and every control below follows it."
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: superseded by reservar prellenado."
confirmed_action: "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__huespedes__1

```yaml
element_id: "propuesta__confirm-form__huespedes__1"
route: "/[lang]/p/[slug]"
element_label: "huéspedes"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:12,16 (design silent)"
intuited_action: "Number of guests: typed or prefilled from the proposal's personas."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-label"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:9 (required fields)"
  - "requirements/R07-propuestas-privadas.md:12"
  - "docs/INTEGRATION_MAP.md#43 table column 'Proposal', OQ-4"
  - "no form exists in propuesta-privada.html"
ambiguity_question: "The approved proposal page has no form, so the fields the proposal's 'Confirmar propuesta' collects are undecided. R05:9 requires nombre, correo, llegada and salida (huéspedes 1 to 24); the proposal already carries fechas and personas. Should this form (a) ask the guest for nombre and correo only and prefill llegada, salida and huéspedes from the proposal (hidden, not editable), (b) ask for all required fields with the proposal's values as editable defaults, or (c) be the prefilled /reservar form of the previous question? Decide the field set once and every control below follows it."
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: huéspedes de inicio opcional (1-24)."
confirmed_action: "Optional guest count; when present it must be 1 to 24 (browser min=1 max=24, server 1-24); empty is stored as null."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__enviar-confirmacion__1

```yaml
element_id: "propuesta__confirm-form__enviar-confirmacion__1"
route: "/[lang]/p/[slug]"
element_label: "enviar confirmación"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:16 (design silent)"
intuited_action: "Send the confirmation (origen propuesta, propuesta_slug of this page); on success go to /[lang]/gracias?id=<id>."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R07-propuestas-privadas.md:12,16"
  - "docs/INTEGRATION_MAP.md#43, OQ-3, OQ-4"
  - "label of the send button does not exist in any source"
ambiguity_question: "The submit control of the proposal's confirmation has no label, placement or design. Should it reuse the existing 'Enviar solicitud' wording and btn-ink/btn-sand style, and after success go to /[lang]/gracias?id=<id> (the standard postcard) or show a proposal-specific thank-you in place?"
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: superseded by reservar prellenado."
confirmed_action: "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__al-enviar-aceptas-el-aviso-de-privacidad__1

```yaml
element_id: "propuesta__confirm-form__al-enviar-aceptas-el-aviso-de-privacidad__1"
route: "/[lang]/p/[slug]"
element_label: "Al enviar aceptas el aviso de privacidad"
element_kind: link
design_source: "requirements/R03-aviso-privacidad.md:11"
intuited_action: "Open the privacy notice of the current language from beside the confirmation form."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/<privacy route; name not fixed by R03>", "source": "docs/INTEGRATION_MAP.md#42 TB-12", "match_kind": "exact-by-label"}
confidence: medium
evidence:
  - "requirements/R03-aviso-privacidad.md:11 ('junto a cada formulario'), scenario 2 lists only inicio, reservar, agua, tierra"
  - "docs/INTEGRATION_MAP.md#42 TB-12"
ambiguity_question: "R03 puts the privacy link beside each form but its acceptance test lists only the four public forms. Should the proposal's confirmation form carry the same 'Al enviar aceptas el aviso de privacidad' link (it collects personal data, so I propose yes), and in the language of the route or of the proposal's idioma?"
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: superseded by reservar prellenado."
confirmed_action: "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__turnstile-invisible__1

```yaml
element_id: "propuesta__confirm-form__turnstile-invisible__1"
route: "/[lang]/p/[slug]"
element_label: "Turnstile (invisible)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:10,19,26 (design silent)"
intuited_action: "Same behaviour as in the other four forms, applied to the proposal's confirmation form."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "requirements/R07-propuestas-privadas.md:12 (reuses R05)"
  - "docs/INTEGRATION_MAP.md#43, TB-3"
ambiguity_question: "Should the Turnstile widget in this form be fully invisible (managed/invisible mode, no box on the page, so the approved layout is unchanged) or render the visible box that the reference project tribumarina uses (T/src/components/site/reservar/Turnstile.tsx:97)? Invisible keeps pixel parity under strict appearance but gives the guest no feedback if the challenge fails; the visible box adds an element the approved design does not contain. And what does the guest see if the token cannot be obtained (script blocked): the form stays submittable and the server answers 403, or the submit button is held disabled?"
shared_question_group: "Q-TURNSTILE"
user_verdict: confirmed
correction_note: "User 2026-11-27: Turnstile invisible."
confirmed_action: "Invisible Turnstile; no visible box (pixel parity); token verified server-side before any effect."
confirmed_endpoint: "POST /api/solicitud (siteverify server-side)"
superseded_by: null
```

### propuesta__confirm-form__honeypot-campo-oculto__1

```yaml
element_id: "propuesta__confirm-form__honeypot-campo-oculto__1"
route: "/[lang]/p/[slug]"
element_label: "Honeypot (campo oculto)"
element_kind: form-input
design_source: "requirements/R05-formularios.md:10,19,26 (design silent)"
intuited_action: "Same behaviour as in the other four forms, applied to the proposal's confirmation form."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "requirements/R07-propuestas-privadas.md:12 (reuses R05)"
  - "docs/INTEGRATION_MAP.md#43, TB-3"
ambiguity_question: "When the hidden honeypot field arrives filled, R05 requires 200 and no row or email. Should that 200 return a plausible { id } so the client still navigates to /[lang]/gracias?id=... (the bot sees an indistinguishable success, but gracias must then render sanely for an id that does not exist), or return a bare 200 and the client stays on the form with no message? The field must be visually absent and unreachable by keyboard and screen reader."
shared_question_group: "Q-HONEYPOT"
user_verdict: corrected
correction_note: "User 2026-11-27: honeypot 200 con id falso."
confirmed_action: "Hidden honeypot; if filled the API answers 200 with a plausible random id, stores nothing and sends nothing; the client navigates to gracias, which renders the postcard with [placeholders] for an unknown id."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__estado-enviando__1

```yaml
element_id: "propuesta__confirm-form__estado-enviando__1"
route: "/[lang]/p/[slug]"
element_label: "estado enviando"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:10,19,26 (design silent)"
intuited_action: "Same behaviour as in the other four forms, applied to the proposal's confirmation form."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "requirements/R07-propuestas-privadas.md:12 (reuses R05)"
  - "docs/INTEGRATION_MAP.md#43, TB-3"
ambiguity_question: "While the request is in flight, what does the submit button show? (a) the same label with the button disabled (no visual change, strict-safe, double submit blocked), (b) a new 'enviando...' label in all four languages (a new visible string), or (c) a spinner (a new visual element that the approved design does not contain)."
shared_question_group: "Q-SENDING"
user_verdict: corrected
correction_note: "User 2026-11-27: botón deshabilitado sin cambiar texto."
confirmed_action: "While sending, the submit button is disabled with its label unchanged; double submit blocked."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__error-general-403-red__1

```yaml
element_id: "propuesta__confirm-form__error-general-403-red__1"
route: "/[lang]/p/[slug]"
element_label: "error general (403 / red)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:10,19,26 (design silent)"
intuited_action: "Same behaviour as in the other four forms, applied to the proposal's confirmation form."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:10,19"
  - "requirements/R07-propuestas-privadas.md:12 (reuses R05)"
  - "docs/INTEGRATION_MAP.md#43, TB-3"
ambiguity_question: "R05 fixes inline errors only for field validation (400, error keyed salida) and says a 403 is returned for a bad Turnstile token, but not what the guest sees for 403, 429/5xx or a network failure. Should the form show one generic inline message above the submit row (new copy in 4 languages, no new component styling), reuse the field-error style on the closest field, or silently allow retry with the typed values kept?"
shared_question_group: "Q-FAILURE"
user_verdict: corrected
correction_note: "User 2026-11-27: mensaje general en línea, estilo mono, 4 idiomas."
confirmed_action: "On 403/429/5xx/network failure show one generic inline message above the submit row in the existing .mono style, in the page language; all typed values kept; retry allowed."
confirmed_endpoint: "POST /api/solicitud"
superseded_by: null
```

### propuesta__confirm-form__error-en-linea-campo__1

```yaml
element_id: "propuesta__confirm-form__error-en-linea-campo__1"
route: "/[lang]/p/[slug]"
element_label: "error en línea (campo)"
element_kind: conditional-render-gate
design_source: "requirements/R05-formularios.md:19,25,30 (design silent)"
intuited_action: "Show a field error inline and keep typed values, if the confirmation form has editable fields."
candidate_endpoints:
  - {"method": "POST", "path": "/api/solicitud", "source": "docs/INTEGRATION_MAP.md#42-boundary-map TB-1; #43; #51", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R05-formularios.md:25,30"
  - "docs/INTEGRATION_MAP.md#43"
  - "depends on the field set decided for the confirmation form"
ambiguity_question: "The approved proposal page has no form, so the fields the proposal's 'Confirmar propuesta' collects are undecided. R05:9 requires nombre, correo, llegada and salida (huéspedes 1 to 24); the proposal already carries fechas and personas. Should this form (a) ask the guest for nombre and correo only and prefill llegada, salida and huéspedes from the proposal (hidden, not editable), (b) ask for all required fields with the proposal's values as editable defaults, or (c) be the prefilled /reservar form of the previous question? Decide the field set once and every control below follows it."
shared_question_group: "Q-PROP-FORM"
user_verdict: corrected
correction_note: "User 2026-11-27: superseded by reservar prellenado."
confirmed_action: "No form on the proposal page; this field/control lives in the prefilled /[lang]/reservar form (origen=propuesta, propuesta_slug hidden), which already carries the privacy link, Turnstile, honeypot, sending state and errors of the reservar form."
confirmed_endpoint: "GET /[lang]/reservar?propuesta=<slug> then POST /api/solicitud"
superseded_by: null
```

### propuesta__estado-vencida__aviso-de-propuesta-vencida-o-desactivada__1

```yaml
element_id: "propuesta__estado-vencida__aviso-de-propuesta-vencida-o-desactivada__1"
route: "/[lang]/p/[slug]"
element_label: "aviso de propuesta vencida o desactivada"
element_kind: conditional-render-gate
design_source: "requirements/R07-propuestas-privadas.md:11,17 (design silent)"
intuited_action: "When the proposal is expired or deactivated show a friendly message with contact details and no prices or amounts."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/p/[slug]", "source": "docs/INTEGRATION_MAP.md#52; TB-9", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R07-propuestas-privadas.md:11,17 (verify no amount in the HTML)"
  - "docs/INTEGRATION_MAP.md#52, #92 row 'Proposal expired or inactive'"
  - "P-01/P-02: contact data is a [placeholder]"
ambiguity_question: "The expired/deactivated state is specified only as 'mensaje amable y contacto, sin precios'. Which contact controls does it show: (a) text only with the footer-style placeholders ([correo de reservaciones], [WhatsApp +52 —]) and no link, (b) the inert #whatsapp 'Hablar por WhatsApp' link plus a link to /[lang]/reservar, or (c) only a link to /[lang]/reservar? And does the page keep the proposal's header, footer and language group, or a reduced layout?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Expired/deactivated proposal: friendly message, contact as [placeholders], a link to /[lang]/reservar, and no price or amount anywhere in the HTML."
confirmed_endpoint: null
superseded_by: null
```

### propuesta__footer__idioma-grupo-de-4-botones__1

```yaml
element_id: "propuesta__footer__idioma-grupo-de-4-botones__1"
route: "/[lang]/p/[slug]"
element_label: "idioma (grupo de 4 botones)"
element_kind: button
design_source: "docs/ROUTE_MAP.md#2.5-languageswitcher"
intuited_action: "Switch the page to the chosen language, landing on the same proposal URL under that language prefix."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/p/[slug]", "source": "docs/INTEGRATION_MAP.md#52; TB-9", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "docs/ROUTE_MAP.md:148,425 (propuesta has only the footer group; header group absent)"
  - "requirements/R02-idiomas.md:13"
  - "docs/INTEGRATION_MAP.md#28, OQ-29"
  - "requirements/R07-propuestas-privadas.md:8 (propuestas.idioma column)"
ambiguity_question: "The proposal's content (itinerary, conceptos) is stored in one idioma, yet R02 says the footer selector goes to 'la misma página en el otro idioma'. On /[lang]/p/[slug], should the footer language buttons (a) change only the page chrome (labels, navigation, notice) while the proposal's stored content stays in its own idioma, (b) redirect to the proposal in the matching idioma only if one exists, or (c) be omitted on proposals? Also: should /en/p/<slug> work for a proposal written in 'es', or 404?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Language buttons change the interface chrome only; the proposal content stays in its stored idioma; URL /[other-lang]/p/<slug>."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitudes__filtros__filtro-por-estado__1

```yaml
element_id: "panel-solicitudes__filtros__filtro-por-estado__1"
route: "/panel"
element_label: "Filtro por estado"
element_kind: form-input
design_source: "requirements/R06-panel-solicitudes.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Filter the list to requests in the chosen estado (nueva, respondida, confirmada, descartada) or all; the list and page reset to the first page."
candidate_endpoints:
  - {"method": "GET", "path": "/panel (list; filter, sort and page carried as request parameters, names not fixed)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel list'; TB-8", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R06-panel-solicitudes.md:8 and scenarios 2 and 3 (filtro 'respondida'; filtro origen 'experiencias-agua')"
  - "docs/INTEGRATION_MAP.md#44 access matrix ('SELECT with filters by estado and origen')"
  - "docs/INTEGRATION_MAP.md#43 origen enum"
  - "control type (select or tabs) left to the panel's 'sobrio y funcional' style"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Filter the list to requests in the chosen estado (nueva, respondida, confirmada, descartada) or all; the list and page reset to the first page."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitudes__filtros__filtro-por-origen__1

```yaml
element_id: "panel-solicitudes__filtros__filtro-por-origen__1"
route: "/panel"
element_label: "Filtro por origen"
element_kind: form-input
design_source: "requirements/R06-panel-solicitudes.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Filter the list to requests from the chosen origen (inicio, reservar, experiencias-agua, experiencias-tierra, propuesta) or all."
candidate_endpoints:
  - {"method": "GET", "path": "/panel (list; filter, sort and page carried as request parameters, names not fixed)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel list'; TB-8", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R06-panel-solicitudes.md:8 and scenarios 2 and 3 (filtro 'respondida'; filtro origen 'experiencias-agua')"
  - "docs/INTEGRATION_MAP.md#44 access matrix ('SELECT with filters by estado and origen')"
  - "docs/INTEGRATION_MAP.md#43 origen enum"
  - "control type (select or tabs) left to the panel's 'sobrio y funcional' style"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Filter the list to requests from the chosen origen (inicio, reservar, experiencias-agua, experiencias-tierra, propuesta) or all."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitudes__lista__orden-por-fecha__1

```yaml
element_id: "panel-solicitudes__lista__orden-por-fecha__1"
route: "/panel"
element_label: "orden por fecha"
element_kind: button
design_source: "requirements/R06-panel-solicitudes.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "List requests ordered by creation date."
candidate_endpoints:
  - {"method": "GET", "path": "/panel (list; filter, sort and page carried as request parameters, names not fixed)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel list'; TB-8", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R06-panel-solicitudes.md:8 ('orden por fecha') and scenario 2 ('aparece primera')"
  - "docs/INTEGRATION_MAP.md#44 ('order by date')"
ambiguity_question: "R06 lists 'orden por fecha' but not whether it is a control. Should the list be (a) fixed newest-first with no sort control, or (b) carry a clickable 'fecha' column header that toggles newest-first and oldest-first (default newest-first)?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Fixed newest-first order; no sort control."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitudes__lista__fila-de-solicitud-abrir__1

```yaml
element_id: "panel-solicitudes__lista__fila-de-solicitud-abrir__1"
route: "/panel"
element_label: "fila de solicitud (abrir)"
element_kind: link
design_source: "requirements/R06-panel-solicitudes.md:9,13 scenario 2 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Open the detail page of this request."
candidate_endpoints:
  - {"method": "GET", "path": "/panel/solicitudes/<id>", "source": "docs/INTEGRATION_MAP.md#44 access matrix; #22 R05:13", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R06-panel-solicitudes.md:9 and scenario 2 ('Abrirla')"
  - "docs/INTEGRATION_MAP.md#44, TB-8"
  - "owner email links to the same /panel/solicitudes/<id> (R05:13)"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the detail page of this request."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitudes__paginacion__anterior__1

```yaml
element_id: "panel-solicitudes__paginacion__anterior__1"
route: "/panel"
element_label: "Anterior"
element_kind: button
design_source: "requirements/R06-panel-solicitudes.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Go to the previous page of the filtered list; disabled on the first page."
candidate_endpoints:
  - {"method": "GET", "path": "/panel (list; filter, sort and page carried as request parameters, names not fixed)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel list'; TB-8", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R06-panel-solicitudes.md:8 ('paginación')"
  - "docs/INTEGRATION_MAP.md#44 access matrix ('pagination')"
  - "page size is an implementation constant; filters are kept"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the previous page of the filtered list; disabled on the first page."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitudes__paginacion__siguiente__1

```yaml
element_id: "panel-solicitudes__paginacion__siguiente__1"
route: "/panel"
element_label: "Siguiente"
element_kind: button
design_source: "requirements/R06-panel-solicitudes.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Go to the next page of the filtered list; disabled on the last page."
candidate_endpoints:
  - {"method": "GET", "path": "/panel (list; filter, sort and page carried as request parameters, names not fixed)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel list'; TB-8", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R06-panel-solicitudes.md:8 ('paginación')"
  - "docs/INTEGRATION_MAP.md#44 access matrix ('pagination')"
  - "page size is an implementation constant; filters are kept"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Go to the next page of the filtered list; disabled on the last page."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitudes__navegacion__navegacion-solicitudes-propuestas__1

```yaml
element_id: "panel-solicitudes__navegacion__navegacion-solicitudes-propuestas__1"
route: "/panel"
element_label: "navegación solicitudes / propuestas"
element_kind: link
design_source: "requirements/R07-propuestas-privadas.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Move between the requests list and the proposals management area of the panel."
candidate_endpoints: []
confidence: unknown
evidence:
  - "requirements/R07-propuestas-privadas.md:9 ('En el panel: crear, editar, duplicar y desactivar')"
  - "docs/INTEGRATION_MAP.md#52 (panel routes: only /panel and /panel/solicitudes/<id> are named)"
  - "no route for the proposals area is named in any source"
ambiguity_question: "R07 puts proposal management 'en el panel' but no source names its route or the control that reaches it. Should /panel show a persistent two-link header ('Solicitudes' / 'Propuestas') with proposals at /panel/propuestas, or should /panel stay a requests-only page with a single 'Propuestas' link beside the filters?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Persistent panel header with links 'Solicitudes' (/panel) and 'Propuestas' (/panel/propuestas)."
confirmed_endpoint: null
superseded_by: null
```

### panel-solicitud-detalle__detalle__cambiar-estado__1

```yaml
element_id: "panel-solicitud-detalle__detalle__cambiar-estado__1"
route: "/panel/solicitudes/[id]"
element_label: "Cambiar estado"
element_kind: form-input
design_source: "requirements/R06-panel-solicitudes.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Change this request's estado (nueva, respondida, confirmada, descartada); the new value shows in the detail and list and the filter for it includes the request."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, UPDATE solicitudes.estado, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix; TB-8; OQ-7", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R06-panel-solicitudes.md:9,13 scenario 2 (cambiar a respondida -> filtro la muestra, D1 refleja el cambio)"
  - "docs/INTEGRATION_MAP.md#44 ('UPDATE estado'), #43 state values"
  - "docs/INTEGRATION_MAP.mdOQ-7 (endpoint path/Server Action not fixed)"
ambiguity_question: "How is the estado changed on the detail page: (a) a select that saves immediately when the value changes, (b) a select plus an explicit 'Guardar' button, or (c) one button per target estado (e.g. 'Marcar respondida')? And does 'descartada' ask for a confirmation before saving? Behaviour differs in accidental changes: (a) saves instantly, (b) and (c) need a second click."
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Estado select plus an explicit 'Guardar' button; no extra confirmation for descartada."
confirmed_endpoint: "panel endpoint/Server Action under /panel (UPDATE solicitudes.estado)"
superseded_by: null
```

### panel-solicitud-detalle__detalle__volver-a-la-lista__1

```yaml
element_id: "panel-solicitud-detalle__detalle__volver-a-la-lista__1"
route: "/panel/solicitudes/[id]"
element_label: "volver a la lista"
element_kind: link
design_source: "requirements/R06-panel-solicitudes.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Return to the requests list, keeping the filters and page the owner came from."
candidate_endpoints:
  - {"method": "GET", "path": "/panel (list; filter, sort and page carried as request parameters, names not fixed)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel list'; TB-8", "match_kind": "exact-by-action-noun"}
confidence: low
evidence:
  - "requirements/R06-panel-solicitudes.md:9 (detail page named; no way back named)"
  - "docs/INTEGRATION_MAP.md#52"
  - "no label, placement or filter-retention rule in any source"
ambiguity_question: "The detail page has no named way back. Should a 'volver' link return to /panel with the previous filters and page restored (state carried in the URL), or to the unfiltered first page?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "'Volver' returns to /panel keeping filters and page (state in the URL query)."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuestas__lista__nueva-propuesta__1

```yaml
element_id: "panel-propuestas__lista__nueva-propuesta__1"
route: "/panel/propuestas (route inferred)"
element_label: "Nueva propuesta"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Open an empty proposal form to create a new private proposal."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:9 and scenario 1 ('crear una propuesta')"
  - "docs/INTEGRATION_MAP.md#44 ('INSERT, UPDATE, duplicate, deactivate')"
  - "route and label inferred; action unambiguous"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open an empty proposal form to create a new private proposal."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuestas__lista__editar__1

```yaml
element_id: "panel-propuestas__lista__editar__1"
route: "/panel/propuestas (route inferred)"
element_label: "Editar"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Open the proposal's form filled with its current values to edit it."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:9"
  - "docs/INTEGRATION_MAP.md#44"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Open the proposal's form filled with its current values to edit it."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuestas__lista__duplicar__1

```yaml
element_id: "panel-propuestas__lista__duplicar__1"
route: "/panel/propuestas (route inferred)"
element_label: "Duplicar"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Create a copy of this proposal and open it for editing."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT (copy) on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R07-propuestas-privadas.md:9 ('duplicar')"
  - "docs/INTEGRATION_MAP.md#44 ('duplicate')"
  - "requirements/R07-propuestas-privadas.md:8 (slug must be a new nanoid of 20+ chars)"
ambiguity_question: "When duplicating, the copy gets a new unguessable slug for certain. What else: should it copy all fields including grupo, fechas and vigente_hasta, should it start activa or inactive, and after clicking should the owner land in the copy's edit form or stay on the list with the new row highlighted?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Duplicate copies every field with a new unguessable slug and opens the copy's edit form."
confirmed_endpoint: "panel endpoint/Server Action under /panel (INSERT propuestas)"
superseded_by: null
```

### panel-propuestas__lista__desactivar__1

```yaml
element_id: "panel-propuestas__lista__desactivar__1"
route: "/panel/propuestas (route inferred)"
element_label: "Desactivar"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Deactivate this proposal so its public URL shows the friendly no-prices message; the proposal stays in the list."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, UPDATE activa=false on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R07-propuestas-privadas.md:9,11,17"
  - "docs/INTEGRATION_MAP.md#44, #52"
ambiguity_question: "Should 'Desactivar' act immediately on one click or ask for confirmation first? And is it a toggle that also lets the owner turn the proposal back on (see 'Reactivar'), or one-way?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Deactivate after a confirmation prompt; toggles with Reactivar."
confirmed_endpoint: "panel endpoint/Server Action under /panel (UPDATE propuestas.activa)"
superseded_by: null
```

### panel-propuestas__lista__reactivar__1

```yaml
element_id: "panel-propuestas__lista__reactivar__1"
route: "/panel/propuestas (route inferred)"
element_label: "Reactivar"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:9 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Turn a deactivated proposal back on."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, UPDATE activa=true on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'activa') and :9 (only 'desactivar' listed)"
  - "no requirement names reactivation"
ambiguity_question: "R07 lists create, edit, duplicate and deactivate but no way back. Should the panel offer a 'Reactivar' control (the owner can undo), or is reactivation done by editing vigente_hasta / duplicating, with no dedicated control?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Reactivate after a confirmation prompt (toggle of Desactivar)."
confirmed_endpoint: "panel endpoint/Server Action under /panel (UPDATE propuestas.activa)"
superseded_by: null
```

### panel-propuestas__lista__url-de-la-propuesta__1

```yaml
element_id: "panel-propuestas__lista__url-de-la-propuesta__1"
route: "/panel/propuestas (route inferred)"
element_label: "URL de la propuesta"
element_kind: link
design_source: "requirements/R07-propuestas-privadas.md:15 scenario 1 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Show the proposal's public URL /[lang]/p/<slug> so the owner can open or copy it."
candidate_endpoints:
  - {"method": "GET", "path": "/[lang]/p/[slug]", "source": "docs/INTEGRATION_MAP.md#52; TB-9", "match_kind": "exact-by-action-noun"}
confidence: unknown
evidence:
  - "requirements/R07-propuestas-privadas.md:15 ('se muestra su URL. Abrirla')"
  - "docs/INTEGRATION_MAP.md#52"
  - "no source says whether it is a link, a copy button, or both"
ambiguity_question: "After creating a proposal, 'se muestra su URL'. Should that be (a) a plain link that opens the public page in a new tab, (b) text plus a 'Copiar' button (copies the absolute URL and confirms), or (c) both? Also: which absolute origin is used for the displayed URL (the request origin, or the metadataBase of R04)?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Show the absolute public URL as a link (new tab) plus a 'Copiar' button; origin from the configured site URL (metadataBase)."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__grupo__1

```yaml
element_id: "panel-propuesta-form__form__grupo__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "grupo"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Type the group's name shown as 'preparada para'."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'grupo')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the group's name shown as 'preparada para'."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__idioma__1

```yaml
element_id: "panel-propuesta-form__form__idioma__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "idioma"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Choose the language of the proposal (es, en, fr, de)."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'idioma')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Choose the language of the proposal (es, en, fr, de)."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__fechas__1

```yaml
element_id: "panel-propuesta-form__form__fechas__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "fechas"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Enter the stay dates shown on the proposal."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'fechas')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: "The public proposal shows 'fechas' as a text range ('[dd — dd mes]') and also 'noches'. Should the panel ask for (a) two date pickers (llegada, salida) from which fechas text and noches are generated and formatted per the proposal's idioma, or (b) a free-text fechas and a separately typed noches?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Two date pickers (llegada, salida); fechas text formatted per the proposal idioma."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__personas__1

```yaml
element_id: "panel-propuesta-form__form__personas__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "personas"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Enter the number of people."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'personas')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Enter the number of people."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__noches__1

```yaml
element_id: "panel-propuesta-form__form__noches__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "noches"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Enter or derive the number of nights."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'noches')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: "Same decision as 'fechas': is 'noches' typed by the owner or calculated from the dates? If calculated, can the owner still override it?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Noches calculated from the two dates (read-only)."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__vigente-hasta__1

```yaml
element_id: "panel-propuesta-form__form__vigente-hasta__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "vigente_hasta"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Pick the date until which the proposal is valid; after it the public page hides prices."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'vigente_hasta')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Pick the date until which the proposal is valid; after it the public page hides prices."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__incluye__1

```yaml
element_id: "panel-propuesta-form__form__incluye__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "incluye"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Type the list of what is included."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'incluye')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the list of what is included."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__no-incluye__1

```yaml
element_id: "panel-propuesta-form__form__no-incluye__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "no incluye"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Type the list of what is not included."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (column 'no_incluye')"
  - "docs/INTEGRATION_MAP.md#44 propuestas columns; static template placeholders docs/ROUTE_MAP.md:371-373"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the list of what is not included."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-itinerario__agregar-dia__1

```yaml
element_id: "panel-propuesta-form__form-itinerario__agregar-dia__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "Agregar día"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:8,15 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Add another itinerary day row with a title and a text."
candidate_endpoints: []
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 ('itinerario (días con título y texto)') and scenario 1 (4 días)"
  - "docs/ROUTE_MAP.md:372 (day rows)"
  - "client-only; saved with the form"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Add another itinerary day row with a title and a text."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-itinerario__quitar-dia__1

```yaml
element_id: "panel-propuesta-form__form-itinerario__quitar-dia__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "Quitar día"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Remove this itinerary day row."
candidate_endpoints: []
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8"
  - "client-only; saved with the form"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Remove this itinerary day row."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-itinerario__titulo-del-dia__1

```yaml
element_id: "panel-propuesta-form__form-itinerario__titulo-del-dia__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "título del día"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Type the day's title."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8"
  - "docs/ROUTE_MAP.md:372"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the day's title."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-itinerario__texto-del-dia__1

```yaml
element_id: "panel-propuesta-form__form-itinerario__texto-del-dia__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "texto del día"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Type the day's description."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8"
  - "docs/ROUTE_MAP.md:372"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the day's description."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-conceptos__agregar-concepto__1

```yaml
element_id: "panel-propuesta-form__form-conceptos__agregar-concepto__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "Agregar concepto"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:8,15 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Add another price row (concepto, monto, moneda)."
candidate_endpoints: []
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8 ('conceptos (concepto + monto + moneda)') and scenario 1 (4 conceptos)"
  - "docs/ROUTE_MAP.md:373 (price rows)"
  - "client-only; saved with the form"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Add another price row (concepto, monto, moneda)."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-conceptos__quitar-concepto__1

```yaml
element_id: "panel-propuesta-form__form-conceptos__quitar-concepto__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "Quitar concepto"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Remove this price row."
candidate_endpoints: []
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8"
  - "client-only; saved with the form"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Remove this price row."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-conceptos__concepto__1

```yaml
element_id: "panel-propuesta-form__form-conceptos__concepto__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "concepto"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Type the line item's name."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8"
  - "docs/ROUTE_MAP.md:373"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the line item's name."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-conceptos__monto__1

```yaml
element_id: "panel-propuesta-form__form-conceptos__monto__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "monto"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Type the line item's amount."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:8"
  - "docs/ROUTE_MAP.md:373 ('$ [monto] MXN')"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Type the line item's amount."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-conceptos__moneda__1

```yaml
element_id: "panel-propuesta-form__form-conceptos__moneda__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "moneda"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Choose the line item's currency."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R07-propuestas-privadas.md:8 ('moneda')"
  - "docs/ROUTE_MAP.md:373 (placeholder '$ [monto] MXN')"
ambiguity_question: "Which currencies can the owner choose: MXN only (fixed, so the control is just a label), MXN and USD, or any free-text code? Is it per line item (as R07:8 says) or one currency for the whole proposal, and how does the public page show a mixed-currency total?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Per-concept currency select: MXN or USD."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form-conceptos__total__1

```yaml
element_id: "panel-propuesta-form__form-conceptos__total__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "total"
element_kind: form-input
design_source: "requirements/R07-propuestas-privadas.md:8 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Set the proposal's total shown as 'Total del grupo'."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: medium
evidence:
  - "requirements/R07-propuestas-privadas.md:8 (stored column 'total') and scenario 1 ('los conceptos y el total')"
  - "docs/ROUTE_MAP.md:373"
ambiguity_question: "Is 'total' (a) calculated automatically as the sum of the conceptos' montos and shown read-only, or (b) typed by the owner as an independent field (needed when the group total includes a discount or a different currency)? If (a), is it still stored in the total column at save time?"
user_verdict: corrected
correction_note: "User 2026-11-27."
confirmed_action: "Total prefilled with the sum of the conceptos and editable by the owner; stored in propuestas.total."
confirmed_endpoint: null
superseded_by: null
```

### panel-propuesta-form__form__guardar__1

```yaml
element_id: "panel-propuesta-form__form__guardar__1"
route: "/panel/propuestas/nueva y /[id]/editar (routes inferred)"
element_label: "Guardar"
element_kind: button
design_source: "requirements/R07-propuestas-privadas.md:9,15 (design silent: no panel screen in DESIGN_MAP; requirement only)"
intuited_action: "Save the proposal (create or update) and show its public URL."
candidate_endpoints:
  - {"method": "UNSPECIFIED", "path": "panel endpoint or Server Action, INSERT/UPDATE on propuestas, under /panel (name not fixed; OQ-7)", "source": "docs/INTEGRATION_MAP.md#44 access matrix row '/panel ... propuestas'; TB-8; R07:9", "match_kind": "exact-by-action-noun"}
confidence: high
evidence:
  - "requirements/R07-propuestas-privadas.md:9 and scenario 1 (crear -> se muestra su URL)"
  - "docs/INTEGRATION_MAP.md#44 access matrix"
ambiguity_question: null
user_verdict: confirmed
correction_note: null
confirmed_action: "Save the proposal (create or update) and show its public URL."
confirmed_endpoint: null
superseded_by: null
```
