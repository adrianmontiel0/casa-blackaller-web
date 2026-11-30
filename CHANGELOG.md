# Cambios

Registro de cambios del sitio de Casa Blackaller. El proyecto no lleva número de versión en `package.json`; cada entrada se identifica por el cambio de OpenSpec que la define.

## [Sin publicar] — casa-blackaller-v2-nextjs (2026-11-30)

Cambio de OpenSpec: `openspec/changes/casa-blackaller-v2-nextjs/` (propuesta, diseño RD-01 a RD-59, 48 tareas en 9 grupos, 9 especificaciones y `coverage-map.json` con 81 entradas: 37 de R01 a R08, 43 de la intuición de interacción y 1 de stubs confirmados). Partió del sitio estático `6ae98cd`. Todavía no se publica en Cloudflare: no existe la cuenta del cliente y los identificadores y dominios siguen como `[placeholder]`.

### Cambia (incompatible: URL)

- Las seis páginas `*.html` se reemplazan por una aplicación Next.js 16 (App Router) en Cloudflare Workers con `@opennextjs/cloudflare`. Las rutas ahora llevan idioma (`/es/`, `/en/`, `/fr/`, `/de/`). `/` redirige con 307 según `Accept-Language`, con español por omisión. Las URL `.html` anteriores no se redirigen.
- `assets/` pasa a `public/assets/` con los mismos nombres. `styles.css` es idéntica byte por byte al original. `grano.png` se recodificó sin pérdida (mismos píxeles, menos peso, RD-52). El póster `terraza-atardecer.jpg` se recodificó con pérdida, mismo nombre y mismas dimensiones, por decisión del usuario (RD-57). El original queda en el historial de git como referencia de paridad.
- `assets/js/main.js` se sustituye por componentes de React (Header, MobileMenu, Footer, LanguageSwitcher, Section, ReviewsCarousel, FloorPlan, RoomsTabs, TimeOfDayGallery, ExperienceWorlds, PackageCard, Stepper, InquiryForm, Postcard, PostcardShare) y el hook `useReveal`, que respeta `prefers-reduced-motion`.
- Las tipografías se sirven desde el propio sitio con `next/font`; ya no se piden a Google Fonts.

### Agrega

- **Paridad visual (R01):** 18 comparaciones de píxeles (6 páginas × 3 tamaños de pantalla) contra capturas del sitio estático en `tests/visual/baseline/`, con un límite de 2 % por captura. También un presupuesto de Lighthouse en `/es/` (`npm run lighthouse`).
- **Idiomas (R02):** diccionarios `src/i18n/{es,en,fr,de}.json` con las mismas llaves. EN, FR y DE llevan `"_review": true` hasta que una persona nativa los revise. Incluye selector de idioma, canonical, hreflang, `sitemap.xml` y `robots.txt`. Las gracias, las propuestas, el panel y la API llevan `noindex`.
- **Aviso de privacidad (R03):** `/[idioma]/aviso-de-privacidad`, con las secciones de la LFPDPPP en cuatro idiomas. Todos los datos legales están entre `[corchetes]` y requiere revisión legal antes de publicarse. Hay un enlace en cada pie de página y junto a cada formulario.
- **Íconos y metadatos (R04):** favicon, `icon.png`, `apple-icon.png`, íconos de 192 y 512 px y manifiesto web, todos generados desde el isotipo sin modificarlo (`npm run icons:generate`). Cada página tiene su `og:image` absoluta.
- **Solicitudes (R05):** `POST /api/solicitud` es el único endpoint público de escritura. Valida con zod, verifica Turnstile antes de cualquier efecto, tiene honeypot y guarda la solicitud en D1 con Drizzle. Después manda dos correos con Resend (aviso a la casa en español y confirmación al huésped en su idioma) y anota el resultado en `correo_error`. Sin la llave de Resend en producción responde 503 y no guarda nada. Los formularios tienen Turnstile invisible, estado de envío, errores que conservan lo escrito y preselección de paquete. La postal de gracias se lee del servidor por id (`/[idioma]/gracias?id=…`), sin datos personales en la URL.
- **Panel (R06):** `/panel`, protegido con Cloudflare Access. El Worker verifica el token de Access en cada petición. Lista las solicitudes con filtros, de la más reciente a la más antigua, con paginación, y tiene una vista de detalle con cambio de estado. El acceso local sin Access (`ACCESS_DEV_BYPASS=1`) solo se respeta con `SITE_ENV=development`. Los textos del panel están solo en español.
- **Propuestas privadas (R07):** tabla `propuestas` en D1. Desde el panel se crean, editan, duplican y desactivan. La página pública es `/[idioma]/p/<slug no adivinable>` y su botón “Confirmar propuesta” reutiliza el flujo de solicitudes.
- **Despliegue y seguridad (R08):** `wrangler.jsonc` con los entornos `preview` y `production`, D1 (`DB`) y R2 (`MEDIA`; preparado, el código aún no lo usa). Encabezados de seguridad en cada respuesta HTML y de la API, incluida la redirección de `/`: CSP que permite solo Turnstile como origen externo, `Referrer-Policy`, `X-Content-Type-Options` y `Permissions-Policy`. `public/_headers` da caché larga a los archivos estáticos. El README trae la sección “Puesta en marcha en Cloudflare” y la lista de pendientes del cliente.
- **Pruebas:** 187 pruebas de vitest en 16 archivos (unitarias y de backend contra la D1 local) y 312 de Playwright en 33 archivos contra el Worker real: 294 de flujos, accesibilidad con axe-core y recorridos de integración, más las 18 de paridad visual. `npm test` también corre `scripts/check-readme-env.ts`, que comprueba que el README nombra solo variables y bindings que existen en la configuración. Se requiere Node 22.18 o superior, porque las pruebas y los scripts ejecutan TypeScript directamente con `node` (RD-59).

### Elimina

- `index.html`, `experiencias-agua.html`, `experiencias-tierra.html`, `reservar.html`, `gracias.html`, `propuesta-privada.html`, `assets/js/main.js` y `robots.txt` (ahora lo genera `src/app/robots.ts`).

### Pendiente del cliente

Sigue marcado como pendiente en el sitio, sin inventar nada: video de entrada, reseñas reales y calificación, planta del CAD y las fotos de 3 de sus puntos, datos y fotos de las habitaciones, las 3 fotos pendientes de la galería, datos de contacto, el feed real de Instagram, menú y horario del desayuno y condiciones de las cenas del chef, tiempos de traslado y el mapa real, contenido final de los paquetes y las fotos de los paquetes Sierra de la Laguna y Volcán de las Tres Vírgenes, los detalles por confirmar de las experiencias (plazas por salida, equipo, guías y certificaciones, acceso con guía autorizado, logística de traslado y horarios de salida), datos legales del aviso, revisión nativa de EN/FR/DE, dominio de envío y `FROM_EMAIL`, y la cuenta de Cloudflare (los `database_id`, el dominio del equipo de Access y el AUD). Detalle en el README, sección “Pendiente del cliente”.
