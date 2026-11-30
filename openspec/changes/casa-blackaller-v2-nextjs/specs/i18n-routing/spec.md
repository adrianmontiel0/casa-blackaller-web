## ADDED Requirements

### Requirement: Four prefixed locales under app/[lang]
Every public page SHALL live under `src/app/[lang]/...`, where `lang` is one of `es`, `en`, `fr`, `de`. Any other first segment MUST respond 404. Path slugs MUST NOT be translated: `experiencias/agua`, `experiencias/tierra`, `reservar`, `gracias`, `aviso-de-privacidad` and `p/[slug]` are identical in every language (OQ-23). `<html lang>` MUST equal the route language.

#### Scenario: Unknown locale
- **WHEN** `/pt/reservar` is requested
- **THEN** the response status is 404

#### Scenario: html lang follows the route
- **WHEN** `/fr/experiencias/agua` is requested
- **THEN** the document has `<html lang="fr">`

### Requirement: Root language negotiation
A request to `/` SHALL redirect, with a 307 temporary redirect, to `/<lang>/`, where `<lang>` is the best match from `Accept-Language` among es/en/fr/de and Spanish is the default. Negotiation MUST live in a pure, unit-tested module (`src/i18n/negotiate.ts`) that `src/middleware.ts` (edge runtime, matcher `['/']` only, OQ-9/OQ-27) calls. If the edge middleware cannot be built by `opennextjs-cloudflare build`, the same module MUST run in a custom worker entry instead (the fallback recorded in design.md).

#### Scenario: Accept-Language de-DE
- **WHEN** `GET /` is sent with `Accept-Language: de-DE` and redirects are not followed
- **THEN** the response is a redirect whose `Location` is `/de/`

#### Scenario: No Accept-Language header
- **WHEN** `GET /` is sent with no `Accept-Language` header
- **THEN** the response is a redirect whose `Location` is `/es/`

### Requirement: Dictionaries with identical keys and no hard-coded text
All user-visible text SHALL come from `src/i18n/{es,en,fr,de}.json`. Components MUST NOT contain literal UI text, and an ESLint rule (`react/jsx-no-literals` with an allow-list for punctuation) MUST enforce this. The four files MUST have exactly the same key set. `en.json`, `fr.json` and `de.json` MUST carry `"_review": true`, and the README MUST state that these translations are drafts pending native review. Every `[placeholder]` in `es.json` MUST appear unchanged, brackets included, in the other three files (P-02).

#### Scenario: Key parity and placeholder preservation
- **WHEN** the unit test `tests/unit/i18n-keys.test.ts` runs
- **THEN** it passes only if the flattened key sets of the 4 dictionaries are equal, `_review` is `true` in en/fr/de, and every bracketed `[...]` token in es appears in the same key of en/fr/de

#### Scenario: No page renders text outside the dictionaries
- **WHEN** `npm run lint` runs over `src/` and the Playwright check renders every public page in `en`
- **THEN** lint reports zero `react/jsx-no-literals` violations, and no Spanish-only dictionary value (an es value that differs from its en value) appears in the rendered `en` page text

### Requirement: Language switcher keeps the page
Every language selector SHALL navigate to the same page in the target language (the options stay `<button>` elements because `styles.css` styles `.lang button`; RD-43): the same path after the locale, the same `?id` query on gracias, and the same `?propuesta` slug on the Confirmar form (`/[lang]/reservar?propuesta=<slug>`, R07-2), so the prefill and `origen` `propuesta` survive the switch. No other query key (personal form fields included) is carried along. Selectors exist in the header, the menu and the footer. Each page MUST keep exactly the selector groups it has today (OQ-29). The current language button MUST carry `.on` and `aria-pressed="true"`.

#### Scenario: Switch agua to English
- **WHEN** on `/es/experiencias/agua` the user clicks "en" in the header selector
- **THEN** the URL is `/en/experiencias/agua` and the document has `<html lang="en">`

#### Scenario: Switch the Confirmar form to English
- **WHEN** on `/es/reservar?propuesta=<slug>` of an active proposal the user clicks "en" in the header selector
- **THEN** the URL is `/en/reservar?propuesta=<slug>`, the form keeps the proposal's llegada, salida and huéspedes prefill, and its submission is stored with `origen` `propuesta` and `propuesta_slug` `<slug>`

### Requirement: Canonical and hreflang alternates
Every public page SHALL declare a canonical URL and exactly 5 `<link rel="alternate" hreflang>` entries (es, en, fr, de, x-default → es). All are absolute URLs built from `metadataBase` (`NEXT_PUBLIC_SITE_URL`, OQ-17).

#### Scenario: Five absolute hreflang links
- **WHEN** any public page (inicio, agua, tierra, reservar, aviso-de-privacidad) is fetched in any of the 4 languages
- **THEN** its head has exactly 5 `link[rel=alternate][hreflang]` elements with hreflang values `es`, `en`, `fr`, `de`, `x-default`, each with an absolute `https://` href, and `x-default` equals the `es` URL

### Requirement: Sitemap and robots exclude private pages
`src/app/sitemap.ts` SHALL list every public page in the 4 languages, each with `alternates.languages`. It MUST NOT include `gracias`, any `p/*` URL or `/panel`. `src/app/robots.ts` SHALL point to the sitemap. `gracias`, proposals and `/panel` MUST carry `<meta name="robots" content="noindex, nofollow">` and the response header `X-Robots-Tag: noindex` (OQ-21).

#### Scenario: Sitemap content
- **WHEN** `GET /sitemap.xml` is requested
- **THEN** it lists `/es/`, `/en/`, `/fr/`, `/de/` and the agua, tierra, reservar and aviso-de-privacidad pages in each language (20 `<loc>` entries), and contains no URL with `gracias`, `/p/` or `panel`

#### Scenario: Private pages are noindex
- **WHEN** `/es/gracias?id=x`, `/es/p/<slug>` and `/panel` are fetched
- **THEN** each response carries `X-Robots-Tag: noindex` and the HTML has a robots meta with `noindex`
