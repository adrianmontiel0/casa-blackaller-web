## ADDED Requirements

### Requirement: Committed media manifest
Every owner photo the site shows from R2 SHALL have one entry in `src/lib/medios/manifest.json` with a URL-safe id, its source path relative to the owner's media folder, its oriented width and height, its orientation and a non-empty alt text in es, en, fr and de. The manifest SHALL NOT contain the privacy-excluded photos DSC08474, DSC08508, DSC08616, DSC08399 nor the Airbnb-tour photos listed in `excluidasRecorrido`.

#### Scenario: Integrity
- **WHEN** the unit suite runs
- **THEN** every id referenced in `src/` resolves in the manifest, every entry has four alts, and no excluded photo is present

### Requirement: Derivatives
`scripts/medios/generar.ts` SHALL write, for every photo, AVIF, WebP and JPG at the widths 480, 800, 1200, 1800 and 2400 that do not exceed the original, EXIF orientation applied, with no filter or colour change and no metadata (EXIF, GPS, XMP, ICC); and for the video a 8–10 s, 1080p H.264 MP4 with faststart and a WebM, both without an audio track, plus a poster photo. Outputs go to the git-ignored `.medios/media/<id>/<size>.<ext>`.

#### Scenario: No location metadata
- **WHEN** a derivative is generated from a camera original
- **THEN** it carries no EXIF or GPS block

### Requirement: Served from R2 with immutable caching
`GET /media/<id>/<n>.<avif|webp|jpg|mp4|webm>` SHALL answer the object of the `MEDIA` bucket with its Content-Type, `Cache-Control: public, max-age=31536000, immutable` and its ETag (304 on a match), and byte ranges with 206 for video. A malformed key or a missing object SHALL answer 404 with `Cache-Control: no-store`.

#### Scenario: Every image of a page loads
- **WHEN** a visitor scrolls through `/es/`, `/es/la-casa`, `/es/experiencias/agua` or `/es/experiencias/tierra`
- **THEN** every image request is answered 200

### Requirement: Responsive picture
Each R2 photo SHALL render as `<picture>` with AVIF and WebP sources and a JPG `<img>` carrying srcset, sizes, width and height and `loading="lazy"`; the home hero SHALL be eager with `fetchpriority="high"` and preloaded. The home hero's LCP SHALL NOT be worse than before the change (median of 5, desktop and phone emulation, 10 % tolerance).

#### Scenario: Hero
- **WHEN** `/es/` loads
- **THEN** the head preloads the hero's AVIF srcset with high priority and the hero `<img>` is eager

### Requirement: Upload to a remote bucket
`scripts/medios/subir.ts --env <dev|preview|production>` SHALL upload every derivative of a manifest id with `wrangler r2 object put --remote`, the derivative's Content-Type and the immutable Cache-Control; `--simular` SHALL only print the commands.

#### Scenario: Dry run
- **WHEN** the Lead runs it with `--env preview --simular`
- **THEN** it prints one `wrangler r2 object put casa-blackaller-media-preview/media/… --remote --env preview` per object and uploads nothing
