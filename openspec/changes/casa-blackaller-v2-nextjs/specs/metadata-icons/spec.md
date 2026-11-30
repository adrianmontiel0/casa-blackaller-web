## ADDED Requirements

### Requirement: Icons and manifest from isotipo.png via Next metadata file conventions
The app SHALL provide `src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png` (180×180, ivory background `#F6F1EB` — user decision RD-45, so the `#E7D2C3` dot of the isotipo stays visible) and `src/app/manifest.ts`, which Next serves as `/manifest.webmanifest`. It SHALL also provide `public/icons/icon-192.png` and `public/icons/icon-512.png`, referenced by the manifest. All are generated from the unchanged `public/assets/img/isotipo.png` by a committed script (P-06). The manifest MUST declare `theme_color` `#E7D2C3`. Each page MUST keep the `theme-color` meta it has today (OQ-27).

#### Scenario: Icon endpoints respond
- **WHEN** `GET /favicon.ico`, `GET /apple-icon.png` and `GET /manifest.webmanifest` are requested
- **THEN** each responds 200. `apple-icon.png` is a 180×180 PNG. The manifest JSON has `theme_color` `#E7D2C3` and icons of 192 and 512 px

### Requirement: Absolute Open Graph metadata per page
The root layout SHALL set `metadataBase` from `NEXT_PUBLIC_SITE_URL`. Every public page MUST emit `og:title`, `og:description` and an absolute `og:image` in the page language. The image is `terraza-atardecer.jpg` on inicio, `agua-tortuga.jpg` on agua, `tierra-sierra-san-francisco.jpg` on tierra, and the static site's current image on the other pages (reservar: `silla-tejida.jpg`).

#### Scenario: OG tags on every public page
- **WHEN** inicio, agua, tierra, reservar and aviso-de-privacidad are fetched in each of the 4 languages
- **THEN** each has non-empty `og:title` and `og:description`, and an `og:image` whose content starts with the configured `https://` origin. Inicio's image ends with `/assets/img/terraza-atardecer.jpg`, agua's with `/assets/img/agua-tortuga.jpg` and tierra's with `/assets/img/tierra-sierra-san-francisco.jpg`
