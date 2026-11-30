# Casa Blackaller — sitio web

B&B boutique en Pedregal, La Paz, Baja California Sur. Concepto: **lujo silencioso**: sereno, natural, cálido.

El sitio es una aplicación Next.js 16 (App Router) que corre en Cloudflare Workers mediante `@opennextjs/cloudflare`. Conserva el diseño aprobado del sitio estático original píxel por píxel y le suma:

- cuatro idiomas con rutas propias (`/es/`, `/en/`, `/fr/`, `/de/`);
- formularios que guardan cada solicitud en Cloudflare D1, protegidos con Turnstile, y que mandan dos correos con Resend (aviso a la casa y confirmación al huésped en su idioma);
- un panel privado en `/panel`, protegido con Cloudflare Access, para ver solicitudes y crear propuestas privadas con precios en `/[idioma]/p/<enlace no adivinable>`.

## Estructura

```
src/app/[lang]/            Páginas públicas: inicio, experiencias/agua, experiencias/tierra, reservar,
                           gracias (postal leída del servidor por id), aviso-de-privacidad, p/[slug]
src/app/api/solicitud/     POST /api/solicitud: el único endpoint público de escritura
src/app/panel/             Panel privado (Access): solicitudes y propuestas
src/middleware.ts          Redirección de / al idioma del navegador (español por omisión)
src/components/            Componentes del sitio y del panel
src/i18n/                  Diccionarios es/en/fr/de (más panel.json, solo español) y negociación de idioma
src/db/                    Esquema Drizzle (solicitudes, propuestas) y acceso a datos
src/lib/server/            Turnstile, Resend, plantillas de correo, guardia de Access, encabezados de
                           seguridad, registros sin datos personales
src/lib/validation/        Esquemas zod de la solicitud y del panel
src/styles/                Tipografías (next/font) y su mapa de familias
migrations/                Migraciones SQL generadas por drizzle-kit
public/assets/             css/styles.css, imágenes y video (mismos nombres que el sitio original)
public/_headers            Caché larga de archivos estáticos
scripts/                   Revisión de este README, generación de íconos, Lighthouse y servidor estático
                           de las capturas de referencia (serve-static.mjs)
tests/                     unit (vitest), e2e (Playwright contra el Worker real), visual (paridad de píxeles)
```

## Desarrollo local

Requiere Node 22.18 o superior: `npm test` y los scripts de `scripts/` y `tests/visual/` ejecutan TypeScript directamente con `node`, y Node solo lo hace sin opciones adicionales desde la versión 22.18.

```
npm install
cp .dev.vars.example .dev.vars      # llaves de PRUEBA de Turnstile, sin llave de Resend
npm run db:migrate:local            # crea las tablas en la D1 local
npm run preview                     # construye y sirve el Worker en http://localhost:8787
```

- `npm test`: pruebas unitarias y de backend contra la D1 local, más la revisión de este README.
- `npm run test:e2e`: toda la suite de Playwright (flujos, accesibilidad con axe-core en `tests/e2e/a11y.spec.ts` y paridad visual) contra el Worker local, más una simulación de producción en el puerto 8788.
- `npm run test:visual`: solo la paridad de píxeles contra el sitio estático original (capturas en `tests/visual/baseline/`).
- `npm run baseline:capture`: vuelve a capturar esas referencias desde el sitio estático original (commit `6ae98cd`), nunca desde esta aplicación.
- `npm run lighthouse`: presupuesto de rendimiento en `/es/`.
- `npm run lint`: ESLint.
- `npm run db:generate`: genera una migración nueva en `migrations/` después de cambiar `src/db/schema.ts`.

Sin `RESEND_API_KEY` en local los correos no salen: se registran en el log del Worker y la solicitud guarda `correo_error = mock_testing_authorized`. Es la única simulación permitida; todo lo demás corre contra el backend real. El panel funciona en local sin Access porque `.dev.vars` trae `ACCESS_DEV_BYPASS=1`, que solo se respeta con `SITE_ENV=development`.

## Sistema visual

- **Base (inicio, la casa, habitaciones, galería, cómo llegar, reservar):** marfil `#F6F1EB`, arena claro `#EFE4DA`, arena `#E7D2C3` (el punto del logo), tinta `#2A2829`, ciruela de marca `#5D4A50` / `#3A2F33`.
- **Agua:** `#DCE4E3 → #B4C8CA → #2E4A53 → #22393F`.
- **Tierra:** `#E8D3BE → #D9B596 → #6E4A3A → #4A3328`.
- **Cortes:** cada `.sec` define `--c`; su `.tab` es la pestaña que encapsula la sección siguiente.
- **Tipografías:** Josefin Sans (sustituto de “Minimal” del brand book), Jost (texto), Courier Prime (rótulos), Mrs Saint Delafield (firma, solo como acento), servidas desde el propio sitio con `next/font`. Si el cliente entrega los archivos de “Minimal” y “Beyond Infinity”, se pueden cargar con `next/font/local`.
- **Responsive:** usa *container queries* sobre `.cb`, con cortes en 1100, 980, 760 y 560 px.

## Reglas del cliente

- Sin precios públicos (solo en las propuestas privadas).
- No inventar reseñas, calificaciones, horarios, precios ni datos de contacto.
- Sin sección de “Prensa y premios”.
- Nada de glassmorphism, degradados llamativos, emojis ni iconografía genérica.
- Movimiento sutil: fundidos y transiciones de color, sin capturar el scroll.
- El logo no se modifica.

## Puesta en marcha en Cloudflare

Todo se hace en la cuenta de Cloudflare del cliente. Hay dos entornos, definidos en `wrangler.jsonc`: `preview` (revisión) y `production`. Cada paso indica dónde va cada valor; lo que hoy dice `[placeholder]` es lo que hay que reemplazar. Antes de empezar: `npm install` y `npx wrangler login`.

1. **Base de datos D1 y migraciones.** Crea una base por entorno:

   ```
   npx wrangler d1 create casa-blackaller-preview
   npx wrangler d1 create casa-blackaller-production
   ```

   Si `wrangler` pregunta si quieres que agregue la base a tu configuración, responde **no**: aceptar escribe un binding en el nivel superior de `wrangler.jsonc`, que es el entorno local, y no en `env.preview` ni en `env.production`. Copia a mano cada `database_id` que imprime el comando en `wrangler.jsonc`: el de `casa-blackaller-preview` en `env.preview.d1_databases[0].database_id` y el de `casa-blackaller-production` en `env.production.d1_databases[0].database_id` (el binding se llama `DB`). Después aplica las migraciones:

   ```
   npx wrangler d1 migrations apply DB --remote --env preview
   npx wrangler d1 migrations apply DB --remote --env production
   ```

   Crea también los buckets de R2 del binding `MEDIA` (preparado para el video y las fotos; el código aún no lo usa): `npx wrangler r2 bucket create casa-blackaller-media-preview` y `npx wrangler r2 bucket create casa-blackaller-media`.

2. **Widget de Turnstile en modo Invisible.** En el panel de Cloudflare: Turnstile → Add widget. Nombre: Casa Blackaller; hostname: el dominio del sitio; Widget Mode: **Invisible**. Copia la **Site Key** en `.env.production` como `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (primero `cp .env.production.example .env.production`); se incrusta al construir. Guarda la **Secret Key** para el paso 5 (`TURNSTILE_SECRET`). El entorno `preview` puede seguir con las llaves de prueba de `.env.preview`.

3. **Cloudflare Access para `/panel`.** En Zero Trust → Access → Applications → Add an application → Self-hosted. Dominio: el del sitio, ruta `/panel` (añade también `/panel/*`). Política: Allow, con los correos autorizados del dueño ([placeholder]). Copia el **Application Audience (AUD) Tag** (en la pestaña Overview o Basic information de la aplicación) en `ACCESS_AUD` y el dominio del equipo, de la forma `<equipo>.cloudflareaccess.com`, en `ACCESS_TEAM_DOMAIN`. El dominio del equipo aparece en Zero Trust → Settings (como “Team domain”, en Custom Pages o en General según la versión del panel); es el mismo que se muestra al iniciar sesión en Access. Ambos valores van en `env.production.vars` (y en `env.preview.vars` si el preview también se protege). El Worker verifica la firma del token en cada petición. `ACCESS_DEV_BYPASS` nunca se define en un entorno desplegado.

4. **Dominio de envío en Resend (SPF, DKIM y DMARC).** En Resend → Domains → Add Domain, registra el dominio de envío ([placeholder]). Resend muestra los registros DNS: agrégalos en Cloudflare → DNS → Records tal como aparecen: el TXT de **SPF**, los registros **DKIM** y un TXT `_dmarc` de **DMARC** (por ejemplo `v=DMARC1; p=none; rua=mailto:[placeholder]`). Espera a que Resend marque el dominio como verificado. Luego, en `wrangler.jsonc` → `env.production.vars`, pon `FROM_EMAIL` (una dirección de ese dominio), `FROM_NAME` (Casa Blackaller) y `OWNER_EMAIL` (el correo que recibe los avisos). Crea una API key con permiso de envío para el paso 5 (`RESEND_API_KEY`).

5. **Secretos y variables.** Los secretos nunca van en el repositorio; se cargan por entorno:

   ```
   npx wrangler secret put TURNSTILE_SECRET --env production
   npx wrangler secret put RESEND_API_KEY --env production
   npx wrangler secret put TURNSTILE_SECRET --env preview
   ```

   Qué valor escribir en cada uno cuando `wrangler` lo pide:

   - `TURNSTILE_SECRET` en `production`: la **Secret Key** real del widget que creaste en el paso 2.
   - `RESEND_API_KEY` en `production`: la API key de Resend del paso 4.
   - `TURNSTILE_SECRET` en `preview`: la llave secreta de PRUEBA de Cloudflare que siempre aprueba, `1x0000000000000000000000000000000AA` (la misma de `.dev.vars.example`). El preview se construye con la llave de sitio de prueba de `.env.preview`, y esa llave solo funciona con este secreto de prueba; con la Secret Key real, todas las solicitudes del preview responderían 403. Sin `RESEND_API_KEY`, el preview no manda correos: los registra en el log (`mock_testing_authorized`).

   Las variables no secretas viven en `wrangler.jsonc`, por entorno: `SITE_ENV`, `OWNER_EMAIL`, `FROM_EMAIL`, `FROM_NAME`, `NEXT_PUBLIC_SITE_URL`, `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD`. Regla de seguridad: `SITE_ENV` debe valer `preview` o `production` en cada entorno desplegado; si falta, el Worker se comporta como producción. En producción, sin el secreto `RESEND_API_KEY`, `POST /api/solicitud` responde 503 y no guarda nada (falla cerrado), así que carga la llave antes de abrir el sitio. Publica con `npm run deploy` (producción) o `npm run deploy:preview`.

6. **Conectar el dominio.** En Workers & Pages → `casa-blackaller-production` → Settings → Domains & Routes → Add → Custom Domain, escribe el dominio del sitio ([placeholder]); Cloudflare crea el registro y el certificado. Pon la misma dirección (`https://<dominio>`) en `NEXT_PUBLIC_SITE_URL`, en `env.production.vars` de `wrangler.jsonc` y en `.env.production`: de ahí salen las URL absolutas (canonical, hreflang, og:image, sitemap, enlaces de los correos y de las propuestas). Vuelve a publicar con `npm run deploy` y comprueba que `https://<dominio>/es/` responde.

## Pendiente del cliente

Todo lo pendiente aparece marcado en el sitio, entre `[corchetes]` o con la nota «· pendiente»; no se inventa nada.

1. **Video de entrada:** el archivo del hero (ver `public/assets/video/LEEME.txt`).
2. **Reseñas:** 10 reseñas reales de Airbnb y la calificación real.
3. **Planta:** la planta del CAD del cliente para sustituir la ilustración de la casa, y las fotos de 3 de sus 6 puntos (Habitaciones, Casa de huéspedes y Fosa de buceo), que hoy muestran «foto del espacio · pendiente».
4. **Habitaciones:** nombres, descripción, capacidad, amenidades y las fotos de las habitaciones. Los originales están en el Drive del cliente (carpetas `day int`, `guesthouse`), pesan más de 10 MB y deben optimizarse.
5. **Galería:** completar las 3 fotos pendientes (amanecer y mediodía).
6. **Datos de contacto:** correo, WhatsApp, anuncio de Airbnb e Instagram.
7. **Instagram:** reemplazar las 6 fotos fijas de la bitácora por el feed real de la cuenta del cliente (embed o API).
8. **La mesa:** menú y horario del desayuno, y condiciones de las cenas del chef.
9. **Cómo llegar:** tiempos de traslado desde LAP, SJD y LTO, y el mapa real (Google Maps o Mapbox con estilo arena).
10. **Experiencias:** contenido final de los paquetes (duración, nivel, qué incluye) y las fotos de los paquetes Sierra de la Laguna y Volcán de las Tres Vírgenes, que hoy muestran «foto · pendiente». También los detalles marcados como pendientes o por confirmar: en agua, el número de plazas por salida y el equipo, guías y certificaciones; en tierra, el acceso a los sitios con guía autorizado y la logística de traslado y horarios de salida.
11. **Aviso de privacidad:** datos legales (razón social, domicilio, RFC, correo de privacidad, plazo de respuesta a las solicitudes de derechos ARCO, fecha de última actualización y el detalle de las cookies técnicas) y revisión legal (ver abajo).
12. **Traducciones:** revisión nativa de los textos en inglés, francés y alemán (EN/FR/DE).
13. **Correo:** el dominio de envío y `FROM_EMAIL` siguen como [placeholder] hasta que el dominio esté verificado en Resend (paso 4).
14. **Cloudflare:** la cuenta, los `database_id`, el dominio del equipo de Access y el AUD (pasos 1 a 3).

No son pendientes del cliente los `[corchetes]` de la postal de gracias (`[Nombre]`, `[fecha]`, `[correo]`…), que solo aparecen cuando falta la solicitud, ni los de la plantilla de propuesta (`[nombre del grupo]`, `[monto]`, `[sitio]`…), que se llenan desde el panel en cada propuesta. La nota «montos e impuestos · por definir con el cliente» forma parte del texto fijo de toda propuesta.

## Traducciones

Los textos en inglés, francés y alemán (`src/i18n/en.json`, `fr.json`, `de.json`) son borradores: cada archivo lleva `"_review": true` hasta que una persona nativa los revise. Al aprobar un idioma, corrige el texto y quita esa marca. Los `[corchetes]` se conservan tal cual en los cuatro idiomas.

## Iconos

Los íconos (`src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png`, `public/icons/icon-192.png` y `public/icons/icon-512.png`) se generan a partir de `public/assets/img/isotipo.png`, que nunca se modifica:

```
npm run icons:generate
```

## Aviso de privacidad

El aviso de privacidad (`/[idioma]/aviso-de-privacidad`) es un borrador con todos los datos legales entre `[corchetes]`. Requiere la revisión legal de un abogado antes de publicarse. La revisión debe confirmar también lo que el aviso afirma sobre la operación del sitio: no se recaban datos sensibles ni de pago, no hay cookies de publicidad ni de analítica, los datos no se venden y Cloudflare (alojamiento y protección contra spam) y Resend (envío de correos) los tratan por cuenta de la casa.
