# Casa Blackaller — sitio web

B&B boutique en Pedregal, La Paz, Baja California Sur. Concepto: **lujo silencioso**: sereno, natural, cálido.

El sitio es una aplicación Next.js 16 (App Router) que corre en Cloudflare Workers mediante `@opennextjs/cloudflare`. Conserva el diseño aprobado del sitio estático original píxel por píxel y le suma:

- cuatro idiomas con rutas propias (`/es/`, `/en/`, `/fr/`, `/de/`);
- formularios que guardan cada solicitud en Cloudflare D1, protegidos con Turnstile, y que mandan dos correos con Resend (aviso a la casa y confirmación al huésped en su idioma);
- un panel privado en `/panel`, protegido con Cloudflare Access, para ver solicitudes y crear propuestas privadas con precios en `/[idioma]/p/<enlace no adivinable>`;
- un calendario de ocupación en el panel (bloqueos manuales, propuestas confirmadas y fechas importadas de Airbnb), sincronizado con Airbnb por iCal en los dos sentidos; el formulario público rechaza fechas ocupadas;
- reseñas reales capturadas en el panel, traducidas automáticamente con la API de Claude y editables, que reemplazan las de ejemplo del carrusel;
- los datos del anuncio de Airbnb (calificación, número de reseñas, enlace) y los sellos Superanfitrión y Luxe, capturados en el panel.

Mientras el dueño no capture reseñas ni datos de Airbnb, las páginas públicas se ven exactamente como hoy, con sus `[corchetes]`.

## Estructura

```
src/app/[lang]/            Páginas públicas: inicio, experiencias/agua, experiencias/tierra, reservar,
                           gracias (postal leída del servidor por id), aviso-de-privacidad, p/[slug]
src/app/api/solicitud/     POST /api/solicitud: el único endpoint público de escritura
src/app/api/disponibilidad/ GET /api/disponibilidad: responde solo si unas fechas están libres
src/app/calendario/        GET /calendario/<token>.ics: el calendario que Airbnb importa
src/app/panel/             Panel privado (Access): solicitudes, propuestas, calendario, reseñas y Airbnb
src/worker.ts              Entrada del Worker: la de OpenNext más el Cron Trigger horario (sincroniza Airbnb)
src/middleware.ts          Redirección de / al idioma del navegador (español por omisión)
src/components/            Componentes del sitio y del panel
src/i18n/                  Diccionarios es/en/fr/de (más panel.json, solo español) y negociación de idioma
src/db/                    Esquema Drizzle (solicitudes, propuestas, bloqueos, liberaciones, ajustes,
                           resenas, resena_traducciones) y acceso a datos
src/lib/calendario/        Lectura y escritura de iCal (sin dependencias)
src/lib/server/            Turnstile, Resend, plantillas de correo, guardia de Access, encabezados de
                           seguridad, sincronización con Airbnb, traducción con Claude, registros sin
                           datos personales
src/lib/validation/        Esquemas zod de la solicitud, del panel, de bloqueos, reseñas y datos de Airbnb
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

- `npm test`: pruebas unitarias y de backend contra la D1 local, más la revisión de este README. Las tres pruebas de traducción real con Claude solo corren si el entorno trae `ANTHROPIC_API_KEY`; sin ella se omiten y el resto comprueba que la traducción queda «pendiente» sin bloquear el guardado.
- `npm run test:e2e`: toda la suite de Playwright (flujos, accesibilidad con axe-core en `tests/e2e/a11y.spec.ts` y paridad visual) contra el Worker local, más una simulación de producción en el puerto 8788. Los proyectos `calendario-global` y `estado-publico` corren en serie después de los demás porque cambian datos que comparten (enlace de exportación, URL de importación, reseñas visibles y datos de Airbnb).
- La primera vez, antes de `npm run test:e2e`, instala los navegadores de Playwright: `npx playwright install chromium webkit`. El proyecto `webkit` (`tests/e2e/webkit/`, motor de Safari) comprueba que los campos de fecha vacíos no muestran ninguna fecha; sin WebKit instalado ese proyecto falla al arrancar.
- `npm run test:visual`: solo la paridad de píxeles contra el sitio estático original (capturas en `tests/visual/baseline/`).
- `npm run baseline:capture`: vuelve a capturar esas referencias desde el sitio estático original (commit `6ae98cd`), nunca desde esta aplicación.
- `npm run lighthouse`: presupuesto de rendimiento en `/es/`.
- `npm run lint`: ESLint.
- `npm run db:generate`: genera una migración nueva en `migrations/` después de cambiar `src/db/schema.ts`.

Sin `RESEND_API_KEY` en local los correos no salen: se registran en el log del Worker y la solicitud guarda `correo_error = mock_testing_authorized`. Es la única simulación permitida; todo lo demás corre contra el backend real. El panel funciona en local sin Access porque `.dev.vars` trae `ACCESS_DEV_BYPASS=1`, que solo se respeta con `SITE_ENV=development`. Sin `ANTHROPIC_API_KEY` en `.dev.vars` las reseñas se guardan igual y sus traducciones quedan «pendiente». En local el Cron Trigger no se dispara solo; «Sincronizar ahora» en `/panel/calendario` corre la misma sincronización.

## Sistema visual

- **Base (inicio, la casa, habitaciones, galería, cómo llegar, reservar):** marfil `#F6F1EB`, arena claro `#EFE4DA`, arena `#E7D2C3` (el punto del logo), tinta `#2A2829`, ciruela de marca `#5D4A50` / `#3A2F33`.
- **Agua:** `#DCE4E3 → #B4C8CA → #2E4A53 → #22393F`.
- **Tierra:** `#E8D3BE → #D9B596 → #6E4A3A → #4A3328`.
- **Cortes:** cada `.sec` define `--c`; su `.tab` es la pestaña que encapsula la sección siguiente.
- **Tipografías:** Josefin Sans (sustituto de “Minimal” del brand book), Jost (texto), Courier Prime (rótulos), Mrs Saint Delafield (firma, solo como acento), servidas desde el propio sitio con `next/font`. Si el cliente entrega los archivos de “Minimal” y “Beyond Infinity”, se pueden cargar con `next/font/local`.
- **Formularios:** el selector de fechas propio (calendario en línea que muestra dos meses solo si su propio ancho deja cada día de al menos 40 px, como en `/reservar` a 1440 px, y uno en el formulario de inicio, en los de experiencias y en móvil; noches ocupadas tachadas), el resumen de errores, el color de error (`#9A3B26`; `#E39A7F` en secciones oscuras), la línea de foco de 2 px y los campos de texto largo que crecen viven en `src/styles/forms.css`; `public/assets/css/styles.css` no se toca.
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

   Las migraciones se aplican una vez por entorno, con `--remote` y `--env`, y siempre ANTES de publicar el código que las usa: la `0001` agrega las tablas del calendario (bloqueos y liberaciones), de las reseñas y sus traducciones, la fila de ajustes (URL de Airbnb, enlace de exportación, datos del anuncio) y la columna `confirmada` de las propuestas; no toca las solicitudes ni las propuestas existentes. Cada migración nueva se aplica igual en `preview` y en `production`.

   **Migración `0002` (anticipo de las propuestas): aplícala en el D1 remoto antes de publicar esta versión.** Agrega a las propuestas el porcentaje de anticipo (`anticipo_pct`, 50 por omisión) y la fecha límite del saldo (`saldo_fecha`); las propuestas existentes quedan en 50 % y sin fecha. El código nuevo lee esas columnas, así que publicar antes de migrar rompe las propuestas; el código anterior las ignora, así que migrar primero es seguro. Orden: `npx wrangler d1 migrations apply DB --remote --env preview` y luego `npm run deploy:preview`; lo mismo con `--env production` y `npm run deploy`.

   **Migraciones `0003` y `0004` (pago de la propuesta): aplícalas en el D1 remoto antes de publicar esta versión.** La `0003` agrega a la fila de ajustes los datos de pago que se capturan en `/panel/ajustes` (banco, beneficiario, CLABE y WhatsApp; vacíos al migrar). La `0004` crea la tabla `pagos_stripe`, donde el webhook de Stripe registra cada pago con tarjeta. Ninguna toca las propuestas ni las solicitudes existentes. Mismo orden: migrar con `--remote --env preview` y luego `npm run deploy:preview`; igual en `production`.

   **Migración `0005` (cómo llegar): aplícala en el D1 remoto antes de publicar esta versión.** Agrega a la fila de ajustes los tiempos de traslado desde los aeropuertos de La Paz, Los Cabos y Loreto, el enlace de Google Maps de la casa y las indicaciones de acceso (vacíos al migrar). La página de inicio lee los tiempos: publicar antes de migrar deja el inicio sin reseñas ni datos de Airbnb hasta migrar. Mismo orden: migrar con `--remote --env preview` y luego `npm run deploy:preview`; igual en `production`.

   **Migración `0006` (paquetes): aplícala en el D1 remoto antes de publicar esta versión.** Crea la tabla `paquetes` y carga los seis paquetes actuales (los de ejemplo, con sus textos en los cuatro idiomas y sus claves de siempre, así las solicitudes guardadas siguen mostrando su paquete). Las páginas Agua y Tierra y el formulario de experiencias leen esa tabla: publicar antes de migrar deja las páginas sin la sección «Paquetes» y el formulario rechaza los paquetes. Mismo orden: migrar con `--remote --env preview` y luego `npm run deploy:preview`; igual en `production`.

   Crea también los buckets de R2 del binding `MEDIA` (preparado para el video y las fotos; el código aún no lo usa): `npx wrangler r2 bucket create casa-blackaller-media-preview` y `npx wrangler r2 bucket create casa-blackaller-media`.

2. **Widget de Turnstile en modo Invisible.** En el panel de Cloudflare: Turnstile → Add widget. Nombre: Casa Blackaller; hostname: el dominio del sitio; Widget Mode: **Invisible**. Copia la **Site Key** en `.env.production` como `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (primero `cp .env.production.example .env.production`); se incrusta al construir. Guarda la **Secret Key** para el paso 5 (`TURNSTILE_SECRET`). El entorno `preview` puede seguir con las llaves de prueba de `.env.preview`.

3. **Cloudflare Access para `/panel`.** En Zero Trust → Access → Applications → Add an application → Self-hosted. Dominio: el del sitio, ruta `/panel` (añade también `/panel/*`). Política: Allow, con los correos autorizados del dueño ([placeholder]). Como método de acceso usa **One-time PIN** (código por correo): el dueño escribe su correo, recibe un código y entra, sin contraseñas ni cuentas extra; el plan gratuito de Cloudflare Zero Trust cubre hasta 50 usuarios, de sobra para el panel. Copia el **Application Audience (AUD) Tag** (en la pestaña Overview o Basic information de la aplicación) en `ACCESS_AUD` y el dominio del equipo, de la forma `<equipo>.cloudflareaccess.com`, en `ACCESS_TEAM_DOMAIN`. El dominio del equipo aparece en Zero Trust → Settings (como “Team domain”, en Custom Pages o en General según la versión del panel); es el mismo que se muestra al iniciar sesión en Access. Ambos valores van en `env.production.vars` (y en `env.preview.vars` si el preview también se protege). El Worker verifica la firma del token en cada petición. `ACCESS_DEV_BYPASS` nunca se define en un entorno desplegado. Cuando la sesión de Access caduca con el panel abierto, el siguiente cambio no se guarda y el panel muestra «Tu sesión del panel caducó y este cambio no se guardó»: recarga la página e inicia sesión de nuevo con el código por correo.

4. **Dominio de envío en Resend (SPF, DKIM y DMARC).** En Resend → Domains → Add Domain, registra el dominio de envío ([placeholder]). Resend muestra los registros DNS: agrégalos en Cloudflare → DNS → Records tal como aparecen: el TXT de **SPF**, los registros **DKIM** y un TXT `_dmarc` de **DMARC** (por ejemplo `v=DMARC1; p=none; rua=mailto:[placeholder]`). Espera a que Resend marque el dominio como verificado. Luego, en `wrangler.jsonc` → `env.production.vars`, pon `FROM_EMAIL` (una dirección de ese dominio), `FROM_NAME` (Casa Blackaller) y `OWNER_EMAIL` (el correo que recibe los avisos). Crea una API key con permiso de envío para el paso 5 (`RESEND_API_KEY`).

5. **Secretos y variables.** Los secretos nunca van en el repositorio; se cargan por entorno:

   ```
   npx wrangler secret put TURNSTILE_SECRET --env production
   npx wrangler secret put RESEND_API_KEY --env production
   npx wrangler secret put TURNSTILE_SECRET --env preview
   npx wrangler secret put ANTHROPIC_API_KEY --env production
   ```

   Qué valor escribir en cada uno cuando `wrangler` lo pide:

   - `TURNSTILE_SECRET` en `production`: la **Secret Key** real del widget que creaste en el paso 2.
   - `RESEND_API_KEY` en `production`: la API key de Resend del paso 4.
   - `ANTHROPIC_API_KEY` en `production` (y, si quieres probar las traducciones en el preview, también con `--env preview`): una API key de Claude. Se crea en https://console.anthropic.com → API Keys → Create Key, en una cuenta con saldo o método de pago; Anthropic cobra por uso, según la cantidad de texto traducido. Es opcional: sin ella las reseñas se guardan igual y sus traducciones quedan «pendiente», con el texto original visible, hasta que se cargue la llave y se pulse «Volver a traducir». El modelo es la variable `ANTHROPIC_MODEL` de `wrangler.jsonc` (hoy `claude-sonnet-5-5`).
   - `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET` (opcionales): activan el botón «Pagar anticipo con tarjeta» de las propuestas. Se explican en «Pago con tarjeta (Stripe)»; sin los dos, el botón no aparece y la transferencia sigue igual.
   - `TURNSTILE_SECRET` en `preview`: la llave secreta de PRUEBA de Cloudflare que siempre aprueba, `1x0000000000000000000000000000000AA` (la misma de `.dev.vars.example`). El preview se construye con la llave de sitio de prueba de `.env.preview`, y esa llave solo funciona con este secreto de prueba; con la Secret Key real, todas las solicitudes del preview responderían 403. Sin `RESEND_API_KEY`, el preview no manda correos: los registra en el log (`mock_testing_authorized`).

   Las variables no secretas viven en `wrangler.jsonc`, por entorno: `SITE_ENV`, `OWNER_EMAIL`, `FROM_EMAIL`, `FROM_NAME`, `NEXT_PUBLIC_SITE_URL`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` y `ANTHROPIC_MODEL`. Regla de seguridad: `SITE_ENV` debe valer `preview` o `production` en cada entorno desplegado; si falta, el Worker se comporta como producción. En producción, sin el secreto `RESEND_API_KEY`, `POST /api/solicitud` responde 503 y no guarda nada (falla cerrado), así que carga la llave antes de abrir el sitio. Publica con `npm run deploy` (producción) o `npm run deploy:preview`.

6. **Conectar el dominio.** En Workers & Pages → `casa-blackaller-production` → Settings → Domains & Routes → Add → Custom Domain, escribe el dominio del sitio ([placeholder]); Cloudflare crea el registro y el certificado. Pon la misma dirección (`https://<dominio>`) en `NEXT_PUBLIC_SITE_URL`, en `env.production.vars` de `wrangler.jsonc` y en `.env.production`: de ahí salen las URL absolutas (canonical, hreflang, og:image, sitemap, enlaces de los correos y de las propuestas). Vuelve a publicar con `npm run deploy` y comprueba que `https://<dominio>/es/` responde.

**Sincronización horaria con Airbnb (Cron Trigger).** No hay que crearla a mano: `wrangler.jsonc` declara `"triggers": { "crons": ["0 * * * *"] }`, que se registra al publicar y vale para `preview` y `production`. Cada hora, en punto, el Worker lee el calendario de Airbnb (si hay una URL guardada en el panel) y actualiza las fechas importadas. Para comprobarla: Workers & Pages → `casa-blackaller-production` → Settings → Triggers debe mostrar `0 * * * *`, y en `/panel/calendario` la línea «Última sincronización» debe avanzar cada hora. Conectar el calendario se explica en «Conectar el calendario con Airbnb».

**Plan de Workers.** Empieza en el plan gratuito (Workers Free); no hace falta cambiar nada en `wrangler.jsonc`. Ese plan da 10 ms de CPU por petición y por ejecución del Cron Trigger (el tiempo de espera de la red no cuenta). La sincronización se midió con un calendario de 2000 eventos, el máximo que acepta: de 43 a 202 ms de CPU, según la carga de la máquina de prueba. Un anuncio real exporta unos 10 a 60 eventos, que se estiman en 1 a 3 ms (estimación, no medida en un Worker publicado). El riesgo mayor en el plan gratuito es la página de inicio, que ahora se genera en cada visita para mostrar las reseñas y los datos de Airbnb. Si una ejecución pasa el límite, Cloudflare la corta (error 1102) y esa sincronización no guarda nada: la «Última sincronización» del panel deja de avanzar en vez de mostrar un error. Vigila en Cloudflare (Workers & Pages → el Worker → Metrics) el tiempo de CPU y los errores 1102, y revisa que la «Última sincronización» avance cada hora. Si se alcanzan los límites, cambia a Workers Paid (USD 5 al mes; es un cambio de plan en la cuenta, sin tocar el código).

## Conectar el calendario con Airbnb

El calendario del panel (`/panel/calendario`) y el de Airbnb se conectan en los dos sentidos con enlaces iCal: el sitio lee el calendario de Airbnb (importar) y Airbnb lee el del sitio (exportar). Se hace una sola vez, con el sitio ya publicado. En Airbnb los nombres de los menús pueden variar un poco según la versión; la ruta habitual es Calendario → el anuncio → Disponibilidad → Sincronizar calendarios (Connect calendars).

1. **Copia el calendario de Airbnb.** En Airbnb, en Sincronizar calendarios, elige «Exportar calendario» y copia el enlace (termina en `.ics`).
2. **Pégalo en el panel.** En `/panel/calendario`, sección «Importar desde Airbnb», pega el enlace y pulsa «Guardar URL». El panel solo acepta enlaces `https://` de un dominio de Airbnb (los 72 dominios de Airbnb que acepta el panel, casi todos de país, como airbnb.mx o airbnb.es, más airbnb.com y airbnb.cat, y sus subdominios). Si rechaza un enlace que sí copiaste de Airbnb (por ejemplo, de un dominio de país nuevo), pega la misma ruta bajo `https://www.airbnb.com`: cambia solo el principio, de `https://www.airbnb.<país>/calendar/ical/…` a `https://www.airbnb.com/calendar/ical/…`, y conserva todo lo demás, incluido lo que va después de `?`.
3. **Sincroniza y comprueba.** Pulsa «Sincronizar ahora». La línea «Última sincronización» debe decir «Resultado: correcta» con el número de fechas importadas, y las noches de Airbnb aparecen en arena en el calendario. Si dice error `403` o `429`, Airbnb rechazó la petición o pidió esperar: espera unos minutos y vuelve a sincronizar; si sigue igual, copia de nuevo el enlace de exportación desde Airbnb, guárdalo y sincroniza otra vez, y si aun así persiste, repórtalo a quien mantiene el sitio. Después de esto el sitio vuelve a leer Airbnb solo, cada hora.
4. **Copia el calendario del sitio.** En la sección «Exportar a Airbnb» del mismo panel pulsa «Copiar» junto al enlace para Airbnb (`https://<dominio>/calendario/<código>.ics`). Ese enlace solo incluye los bloqueos manuales y las propuestas confirmadas, sin notas ni nombres, nunca las fechas que vinieron de Airbnb.
5. **Pégalo en Airbnb.** En Sincronizar calendarios, elige «Importar calendario», pega el enlace y ponle un nombre, por ejemplo «Casa Blackaller sitio».
6. **Comprueba que Airbnb lo aceptó.** Al día siguiente revisa en Sincronizar calendarios que el calendario importado aparece sin error y con una fecha de última actualización. Un calendario sin bloqueos es válido, pero que Airbnb acepte uno vacío no se pudo probar fuera de Airbnb; si marca error, repórtalo a quien mantiene el sitio.
7. **Ajustes de disponibilidad de Airbnb.** En el calendario de Airbnb, en Disponibilidad, pon la ventana de disponibilidad en «Todas las fechas futuras» y revisa la antelación (aviso previo) y el tiempo de preparación. Airbnb exporta como «no disponible» las noches que cierran esos ajustes, y el sitio las trata como ocupadas: con una ventana de pocos meses el formulario del sitio rechaza todas las fechas posteriores; con antelación, rechaza las llegadas de último momento; con tiempo de preparación, rechaza una llegada el mismo día en que sale un huésped de Airbnb.
8. **Si hace falta otro enlace.** «Regenerar enlace» crea un enlace de exportación nuevo y el anterior deja de funcionar de inmediato: pega el nuevo en Airbnb en lugar del viejo. «Quitar URL» desconecta la importación y borra del calendario del sitio todas las fechas que habían venido de Airbnb.

Lo que hay que saber al operar:

- **Airbnb no se entera al instante.** Airbnb vuelve a leer los calendarios importados cada pocas horas (Airbnb indica cada 3 horas; a veces tarda hasta un día), y el sitio lee el de Airbnb cada hora. En ese intervalo puede entrar una reserva doble. Por eso una renta de último momento (por WhatsApp o directa) se bloquea en el panel Y también en Airbnb a mano.
- **Bloquea siempre en el panel**, nunca solo en Airbnb: el panel es lo que el sitio y Airbnb comparten.
- **Liberar fechas.** Las noches que liberas en el panel (borrar o acortar un bloqueo, quitar la confirmación de una propuesta) quedan libres en el sitio al momento, pero siguen bloqueadas en Airbnb hasta que Airbnb vuelva a leer el calendario del sitio. Si en Airbnb no se liberan nunca, desbloquéalas allí a mano.
- **Hasta dos días después de liberar noches en el panel**, una noche «no disponible» que se agregue en Airbnb sobre esas mismas noches (un bloqueo hecho solo en Airbnb, una venta de otro canal conectado a Airbnb o una noche cerrada por los ajustes de disponibilidad) no llega al formulario del sitio, que aceptará solicitudes para ellas. Las reservas de Airbnb sí llegan siempre.
- **Quitar la URL de importación** borra del sitio las fechas importadas de Airbnb; vuelven al guardar la URL y sincronizar.

## Pago con tarjeta (Stripe)

La propuesta muestra «Pagar anticipo con tarjeta» solo si el Worker tiene `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`, la propuesta sigue vigente, no está confirmada y su anticipo es mayor que cero y en pesos (MXN). Una propuesta en dólares no muestra el botón: no se inventa un tipo de cambio. Solo tarjeta; la comisión de Stripe la absorbe la casa (el huésped paga exactamente el anticipo). No hace falta la llave publicable: el sitio crea la sesión de pago en el servidor y lleva al huésped a la página de pago de Stripe.

Cómo funciona: el botón envía la propuesta al Worker (`POST /api/propuestas/<enlace>/pago`), que vuelve a revisar las condiciones, calcula el anticipo con el total y el porcentaje guardados (nunca con lo que mande el navegador) y crea una sesión de Stripe Checkout por 1 concepto, «Anticipo propuesta CB-0042». Al terminar, Stripe regresa al huésped a la propuesta con un aviso: «tu pago se está procesando». Ese regreso **no confirma nada**. La reserva se confirma solo cuando Stripe avisa al sitio con un mensaje firmado (el webhook): entonces la propuesta queda confirmada y sus noches se bloquean igual que con «Confirmar reserva» del panel, una sola vez aunque Stripe repita el aviso. Si el monto pagado ya no coincide con el anticipo (porque la propuesta se editó después), si la moneda no es MXN o si las noches ya están ocupadas, el pago queda registrado en `pagos_stripe` con ese motivo y la propuesta **no** se confirma: revísalo en Stripe y confirma o reembolsa a mano.

1. **Llaves de prueba.** En https://dashboard.stripe.com activa el **modo de prueba** (interruptor «Test mode»), ve a Developers → API keys y copia la **Secret key**, que empieza con `sk_test_`. Usa siempre llaves de prueba hasta que el dueño decida cobrar de verdad; entonces se repiten estos pasos con la llave real (`sk_live_`) y un webhook creado en modo real.
2. **Webhook.** En Developers → Webhooks → Add endpoint (en modo de prueba):
   - URL del endpoint, en el preview: `https://casa-blackaller-preview.casablackaller-admin.workers.dev/api/stripe/webhook` (en producción, `https://<dominio>/api/stripe/webhook`).
   - Evento: **`checkout.session.completed`** (solo ese; los demás se aceptan y se ignoran).
   - Al guardarlo, abre el endpoint y copia el **Signing secret**, que empieza con `whsec_`.
3. **Secretos en Cloudflare.** Con la llave del paso 1 y el secreto del paso 2:

   ```
   npx wrangler secret put STRIPE_SECRET_KEY --env preview
   npx wrangler secret put STRIPE_WEBHOOK_SECRET --env preview
   ```

   (y lo mismo con `--env production` cuando toque). No hace falta volver a publicar: los secretos se aplican al Worker en cuanto se guardan.
4. **Dejar pasar a Stripe por Cloudflare Access.** Si el preview está protegido por Access en todo el dominio, Stripe no puede iniciar sesión y su aviso nunca llega. En Zero Trust → Access → Applications, agrega una aplicación **Self-hosted** para el mismo dominio con la ruta `/api/stripe/webhook` y una política con acción **Bypass** e «Include: Everyone». La ruta se protege sola: el Worker rechaza (400) todo mensaje sin la firma de Stripe. Igual, si las propuestas `/es/p/...` del preview están detrás de Access, el huésped tendría que iniciar sesión para verlas y pagar. El código no necesita cambios para esto: el único middleware del sitio atiende solo `/`.
5. **Comprobarlo.** Abre una propuesta vigente en pesos, pulsa «Pagar anticipo con tarjeta» y paga con la tarjeta de prueba `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC. De vuelta en la propuesta verás el aviso de pago en proceso; al recargar unos segundos después debe decir «Reserva confirmada.» y las noches aparecen bloqueadas en `/panel/calendario`. En Stripe, Developers → Webhooks → el endpoint, cada entrega debe mostrar 200.

En local: pon `STRIPE_SECRET_KEY=sk_test_…` en `.dev.vars` y corre `stripe listen --forward-to localhost:8787/api/stripe/webhook` (Stripe CLI), que imprime su propio `whsec_…` para `STRIPE_WEBHOOK_SECRET` en `.dev.vars`; reinicia `npm run preview`. Con esas llaves corre también la prueba real de Playwright: `npx playwright test --project=pago-stripe pago-real` (con `STRIPE_E2E_ESPERAR_WEBHOOK=1` además espera la confirmación). Sin llaves esa prueba se salta; el resto del proyecto `pago-stripe` corre siempre contra un Worker propio en `:8790` y un doble local de `api.stripe.com` (`STRIPE_API_BASE`, que el código solo respeta con `SITE_ENV=development`), con secretos de prueba generados en `.wrangler/state-pago/`.

## Pendiente del cliente

Todo lo pendiente aparece marcado en el sitio, entre `[corchetes]` o con la nota «· pendiente»; no se inventa nada.

1. **Video de entrada:** el archivo del hero (ver `public/assets/video/LEEME.txt`). Hoy el inicio no lleva elemento de video (Run 6): al llegar el archivo se agrega al manifiesto de medios y se muestra con el mismo componente del video de Agua, que nunca enseña un botón de «play».
2. **Reseñas y datos de Airbnb:** hasta 10 reseñas reales de Airbnb (las capturas en `/panel/resenas`: nombre, mes y año, texto e idioma original) y la calificación real, el número de reseñas y la URL del anuncio (en `/panel/airbnb`), copiados tal como aparecen en Airbnb. Los sellos Superanfitrión y Airbnb Luxe se activan en `/panel/airbnb` solo si el anuncio los tiene hoy. Mientras no se capturen, el sitio sigue mostrando las 10 reseñas de ejemplo y la calificación entre `[corchetes]`; nada se inventa. Mientras no se cargue `ANTHROPIC_API_KEY` (paso 5), las reseñas se muestran en su idioma original en las cuatro versiones del sitio.
3. **Planta:** la planta del CAD del cliente para sustituir la ilustración de la casa, y las fotos de 3 de sus 6 puntos (Habitaciones, Casa de huéspedes y Fosa de buceo), que hoy muestran «foto del espacio · pendiente».
4. **Habitaciones:** nombres, descripción, capacidad, amenidades y las fotos de las habitaciones. Los originales están en el Drive del cliente (carpetas `day int`, `guesthouse`), pesan más de 10 MB y deben optimizarse.
5. **Galería:** completar las 3 fotos pendientes (amanecer y mediodía).
6. **Datos de contacto:** correo, WhatsApp e Instagram. (El enlace del anuncio de Airbnb ya no es un pendiente de código: se captura en `/panel/airbnb`, punto 2.)
7. **Instagram:** reemplazar las 6 fotos fijas de la bitácora por el feed real de la cuenta del cliente (embed o API).
8. **La mesa:** la sección se quitó del inicio a pedido del dueño (Run 6); ya no hay pendiente.
9. **Cómo llegar:** en `/panel/ajustes`, sección «Cómo llegar»: los tiempos de traslado desde los aeropuertos (opcionales; sin tiempo, el aeropuerto aparece solo con su nombre), el enlace de Google Maps de la casa y las indicaciones de acceso, que solo ven las propuestas confirmadas. El mapa de la página de inicio ya es propio (datos de OpenStreetMap, ver «Mapa de Cómo llegar»).
10. **Experiencias:** los paquetes se capturan en `/panel/paquetes` (Agua y Tierra: nombre, descripción corta y, si se quiere, duración, nivel y qué incluye; inglés, francés y alemán opcionales, y lo que quede vacío se muestra en español; ordenar, ocultar y borrar). Los seis paquetes actuales son de ejemplo y se pueden editar o borrar ahí; su contenido final (duración, nivel, qué incluye) sigue pendiente, igual que las fotos de los paquetes (Sierra de la Laguna, Volcán de las Tres Vírgenes y cualquier paquete nuevo muestran «foto · pendiente»; las fotos se asignan en el código por la clave del paquete). También los detalles marcados como pendientes o por confirmar: en agua, el número de plazas por salida y el equipo, guías y certificaciones; en tierra, el acceso a los sitios con guía autorizado y la logística de traslado y horarios de salida.
11. **Aviso de privacidad:** datos legales (razón social, domicilio, RFC, correo de privacidad, plazo de respuesta a las solicitudes de derechos ARCO, fecha de última actualización y el detalle de las cookies técnicas) y revisión legal (ver abajo).
12. **Traducciones:** revisión nativa de los textos en inglés, francés y alemán (EN/FR/DE).
13. **Correo:** el dominio de envío y `FROM_EMAIL` siguen como [placeholder] hasta que el dominio esté verificado en Resend (paso 4).
14. **Cloudflare:** la cuenta, los `database_id`, el dominio del equipo de Access y el AUD (pasos 1 a 3).
15. **Claude:** la API key de Anthropic para las traducciones (paso 5).
16. **Calendario de Airbnb:** conectar los dos calendarios con los enlaces iCal (sección «Conectar el calendario con Airbnb»).
17. **Pago con tarjeta:** las llaves de Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`), el webhook y el paso de `/api/stripe/webhook` por Access (sección «Pago con tarjeta (Stripe)»). Los datos bancarios y el WhatsApp de la transferencia se capturan en `/panel/ajustes`.

No son pendientes del cliente los `[corchetes]` de la postal de gracias (`[Nombre]`, `[fecha]`, `[correo]`…), que solo aparecen cuando falta la solicitud, ni los de la plantilla de propuesta (`[nombre del grupo]`, `[monto]`, `[sitio]`…), que se llenan desde el panel en cada propuesta. La nota «montos e impuestos · por definir con el cliente» forma parte del texto fijo de toda propuesta.

## Mapa de Cómo llegar

El mapa de la sección «Cómo llegar» es un dibujo propio hecho con datos de OpenStreetMap (© OpenStreetMap contributors, licencia ODbL; la atribución aparece bajo el mapa). No usa mosaicos ni servicios de mapas ni llaves: la página dibuja las líneas guardadas en `src/components/site/mapa-llegar.geo.ts`. Ese archivo lo genera `node scripts/generar-mapa-llegar.ts` a partir del extracto guardado en `scripts/mapa-llegar/osm-extract.json` (siempre el mismo resultado, sin red). Para actualizar los datos de OpenStreetMap: `node scripts/generar-mapa-llegar.ts --descargar` (consulta `scripts/mapa-llegar/consulta.overpassql` en la API de Overpass, reintenta si está ocupada) y revisa el mapa antes de publicar. La casa nunca se marca: el mapa muestra la ZONA de Pedregal como un área aproximada, y «Abrir en Google Maps» busca esa zona, no la casa. La ubicación exacta (enlace e indicaciones de `/panel/ajustes`) solo aparece en las propuestas confirmadas y vigentes, en la página y en el PDF.

## Fotos y video del dueño

Las fotos y el video vienen de la carpeta del dueño (`/Users/adrianmontiel/Julian`: «final ALL», «Viaje a Pinturas Rupestres», «Airbnb-recorrido» y `GX010354.MP4`) y nunca se guardan en el repositorio. El manifiesto `src/lib/medios/manifest.json` dice qué foto se usa, con su texto alternativo en los cuatro idiomas.

1. `npm run medios:generar` crea las versiones web en `.medios/` (AVIF, WebP y JPG de 480 a 2400 px, sin datos de ubicación; el video de Agua de 9 s sin audio). Lee los originales de `MEDIOS_ORIGENES` (por omisión, `../medios-originales` junto al repo): `MEDIOS_ORIGENES=/ruta npm run medios:generar`.
2. `npm run medios:local` las carga en el R2 local (lo hace solo Playwright antes de levantar el sitio).
3. `npm run medios:subir -- --env preview` (o `dev`, `production`) las sube al bucket de ese entorno; con `--simular` solo muestra los comandos. Hay que subirlas ANTES de publicar una versión que use fotos nuevas.

El sitio las sirve en `/media/<id>/<ancho>.<formato>` con caché de un año: para cambiar el recorte de una foto ya publicada se le da un id nuevo. Las fotos que muestran la calle, casas vecinas o placas no se publican (lista en el manifiesto).

## Traducciones

Los textos en inglés, francés y alemán (`src/i18n/en.json`, `fr.json`, `de.json`) son borradores: cada archivo lleva `"_review": true` hasta que una persona nativa los revise. Al aprobar un idioma, corrige el texto y quita esa marca. Los `[corchetes]` se conservan tal cual en los cuatro idiomas.

## Iconos

Los íconos (`src/app/favicon.ico`, `src/app/icon.png`, `src/app/apple-icon.png`, `public/icons/icon-192.png` y `public/icons/icon-512.png`) se generan a partir de `public/assets/img/isotipo.png`, que nunca se modifica:

```
npm run icons:generate
```

## Aviso de privacidad

El aviso de privacidad (`/[idioma]/aviso-de-privacidad`) es un borrador con todos los datos legales entre `[corchetes]`. Requiere la revisión legal de un abogado antes de publicarse. La revisión debe confirmar también lo que el aviso afirma sobre la operación del sitio: no se recaban datos sensibles ni de pago, no hay cookies de publicidad ni de analítica, los datos no se venden y Cloudflare (alojamiento y protección contra spam) y Resend (envío de correos) los tratan por cuenta de la casa. Con la API key de Anthropic cargada, el texto de cada reseña que el dueño captura (sin el nombre de quien la escribió) se envía a Anthropic para traducirlo; la revisión legal debe considerar también ese tratamiento.
