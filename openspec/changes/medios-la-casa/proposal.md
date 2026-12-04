## Why

Run 5, part B (run `cb8llegar-20261204190000`): the owner's own photos and video replace the placeholders and mismatched photos of the site, the owner corrected the facts (one residence, no guest house; four bedrooms with full bathrooms; 10 guests; the dive pit is part of the house), and asked for a separate "La casa" page with the whole house as a photo tour like the Airbnb listing, keeping the home light (`.architect-team/clarifications/cb8llegar-20261204190000-20261204T1200.md`). The Lead later made the owner's downloaded Airbnb tour (`Airbnb-recorrido/`, 94 photos with the listing's own space labels and amenity lists) the primary source for `/la-casa` and the bedroom tabs.

## What Changes

- **Media pipeline.** A committed manifest (`src/lib/medios/manifest.json`: id, source relative to the owner's folder, oriented size, orientation, alt in es/en/fr/de, Airbnb space label) and `scripts/medios/generar.ts` (sharp + ffmpeg) produce AVIF/WebP/JPG derivatives at 480–2400 px (never upscaled, EXIF-rotated, metadata stripped) and the Agua loop video (9 s, 1080p, H.264 + VP9, no audio, faststart, poster) into the git-ignored `.medios/`. `scripts/medios/local.ts` loads them into the local R2 bucket `MEDIA`; `scripts/medios/subir.ts` uploads them to a remote bucket (`--env`), with Content-Type and an immutable Cache-Control.
- **Media route.** `GET /media/<id>/<n>.<ext>` reads `env.MEDIA`: strict key validation, 404 never cached, immutable caching, ETag/304, byte ranges for video.
- **`<Foto>`.** `<picture>` with AVIF/WebP sources and a JPG `<img>` (srcset, sizes, width/height, lazy; the hero eager, fetchpriority high and preloaded).
- **Home.** Hero DSC08996; floor plan Sala/Comedor photos, "Recámaras" (four bedrooms with full bathroom and own terrace), "Gimnasio" instead of the guest house, the dive pit "part of the house" with its photo; four bedroom tabs with their beds and photos (variable count); capacity 10; gallery "Mañana" and the Mediodía/Noche photos; La mesa; bitácora; "Ver toda la casa". Stay guests capped at 10 (form and schema); experience groups keep 24.
- **Agua / Tierra.** The Agua band plays the muted loop only near the viewport (poster otherwise and under reduced motion). Tierra gains "La salida a las pinturas" (15 photos, strip + lightbox) and the Pinturas package photo.
- **`/[lang]/la-casa`.** 16 sections in the Airbnb tour order, each with a listing amenity line and a mosaic; index (sticky on wide screens); accessible lightbox; metadata, OG, sitemap; "La casa" in the header and the menu opens it.
- Every guest-house mention removed in the four languages. `public/assets/css/styles.css` byte-identical; logos untouched.

## Capabilities

### New Capabilities
- `medios-r2`: manifest, derivatives, R2 serving, `<Foto>`, upload.
- `pagina-la-casa`: the `/la-casa` tour and its lightbox.
- `fotos-inicio`: the owner's photos and corrected facts on the home and experience pages.

### Modified Capabilities
- None in `openspec/specs/`.

## Impact

- Code: `src/lib/medios/{claves,fotos,la-casa,mosaico}.ts`, `manifest.json`, `src/lib/server/medios.ts`, `src/app/media/[...key]/route.ts`, `src/app/[lang]/la-casa/page.tsx`, `src/components/site/{Foto,GaleriaFotos,VideoBucle}.tsx`, `src/styles/{medios,la-casa}.css` (new); `src/app/[lang]/page.tsx`, `experiencias/{agua,tierra}/page.tsx`, `FloorPlan`, `RoomsTabs`, `TimeOfDayGallery`, `ExperiencePage`, `PackageCard`, `Header`, `MobileMenu`, `InquiryForm`, `src/lib/validation/{solicitud,limites}.ts`, `src/lib/seo.ts`, `cloudflare-env.d.ts`, the four dictionaries, `playwright.config.ts`, `package.json` scripts, `.gitignore`.
- Data: R2 objects under `media/` (uploaded by the Lead after approval, never by tests). No D1 change.
- Tests: unit `medios`, `validation`; Playwright `la-casa`, `medios`, `perf/lcp-inicio` and the updated home/shell/header/lang/seo/stepper/a11y specs; approved home shots re-captured.
