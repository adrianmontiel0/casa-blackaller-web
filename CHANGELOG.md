# Cambios

Registro de cambios del sitio de Casa Blackaller. El proyecto no lleva número de versión en `package.json`; cada entrada se identifica por el cambio de OpenSpec que la define.

## [Sin publicar] — paquetes-panel: los paquetes de Agua y Tierra se editan en el panel (2026-12-04, run cb9nav, etapa 2)

Cambio de OpenSpec: `openspec/changes/paquetes-panel/` (propuesta, diseño, 2 especificaciones: `paquetes-panel`, `paquetes-publicos`). Run 6, a pedido del dueño (decisión D-90). **Requiere la migración `0006` en cada D1 remoto antes de publicar.** Capturas pendientes de aprobación del dueño.

### Agrega

- **Sección «Paquetes» en el panel** (`/panel/paquetes`, junto a Ajustes): los paquetes de Agua y de Tierra en el orden en que se ven en el sitio; crear, editar, subir y bajar, ocultar y mostrar, y borrar con una confirmación en la misma página. Nombre y descripción corta en español obligatorios; duración, nivel e incluye opcionales; inglés, francés y alemán opcionales (lo que quede vacío se muestra en español; nada se traduce solo). Límites de largo en cada campo.
- **Migración `0006`:** tabla `paquetes` con los seis paquetes de ejemplo de hoy, con sus textos en los cuatro idiomas y sus claves de siempre.

### Cambia

- **Páginas Agua y Tierra:** muestran los paquetes visibles del panel, en su orden; cada tarjeta muestra duración, nivel e incluye solo si se capturaron. Si un mundo no tiene paquetes visibles, la sección «Paquetes» no aparece y la pestaña del formulario pasa a «03».
- **«Solicitar información»** preselecciona también los paquetes nuevos; el servidor comprueba que el paquete exista y sea de ese mundo (los paquetes ocultos se aceptan; las solicitudes guardadas con las claves de antes siguen funcionando). Los correos y el detalle de la solicitud muestran el nombre del paquete del panel.
- `scripts/check-readme-env.ts` acepta las variables que lee un script de `scripts/` (como `MEDIOS_ORIGENES`); antes fallaba.

### Quita

- La línea «[duración] · [nivel] · [incluye]» de las tarjetas de paquetes.

## [Sin publicar] — navegacion-home: navegación por secciones, «Volver arriba», encabezado más suave y ajustes del inicio (2026-12-04, run cb9nav)

Cambio de OpenSpec: `openspec/changes/navegacion-home/` (propuesta, diseño, 4 especificaciones: `navegacion-home`, `header-sobre-foto`, `volver-arriba`, `contenido-home`). Run 6. Capturas pendientes de aprobación del dueño.

### Agrega

- **«Volver arriba»:** botón discreto abajo a la derecha en el inicio (al pasar la foto principal) y en «La casa»; sube al inicio de la página y lleva el foco al encabezado. En los cuatro idiomas.
- **Entradas a las páginas desde cada sección del inicio:** «Ver la página de reserva» en «Reservar» (ya existían «Ver toda la casa», «Explorar el agua» y «Explorar la tierra»).

### Cambia

- **Encabezado y menú** llevan a las secciones del inicio (La casa, Galería, Agua, Tierra, Cómo llegar, Reservar) con desplazamiento suave (inmediato con «reducir movimiento»), desde el inicio o desde cualquier otra página. El botón «Reservar» sigue abriendo la página de reserva.
- **Encabezado al bajar («alternativa 3»):** se queda transparente sobre la foto y pasa a marfil solo cuando la foto ya quedó atrás, con un fundido de 0.7 s; el logo y el título de la foto se desvanecen antes de pasar por debajo del encabezado.
- **Bitácora:** nuevo título «Del mar a la sierra.» (opción recomendada de tres).
- **Experiencias:** los botones Agua / Tierra ya no cambian de lugar (siempre Agua, Tierra; el actual en tinta).
- Las pestañas del inicio quedan 01–08.

### Quita

- El elemento de video del inicio, que en iPhone mostraba un botón de «play» que no hacía nada (el archivo nunca existió).
- La sección «05 — la mesa» del inicio.
- «temperatura de esta página» y su tira de colores en las páginas de experiencias.
- Las fotos de animales (tiburón ballena, mantarrayas) de «Fotos adicionales» en «La casa» (los archivos se conservan).

## [Sin publicar] — medios-la-casa: fotos y video del dueño y página «La casa» (2026-12-04, run cb8llegar)

Cambio de OpenSpec: `openspec/changes/medios-la-casa/` (propuesta, diseño, 3 especificaciones: `medios-r2`, `pagina-la-casa`, `fotos-inicio`). Run 5, parte B. Capturas pendientes de aprobación del dueño.

### Agrega

- **Página «La casa»** (`/es/la-casa` y en/fr/de): recorrido por espacios en el orden del anuncio de Airbnb (16 secciones, 88 fotos), cada una con sus amenidades del anuncio y un mosaico; índice de espacios; visor de fotos con teclado, deslizar y contador. El enlace «La casa» del encabezado y del menú abre esta página; el inicio suma «Ver toda la casa».
- **Fotos del dueño desde R2:** versiones AVIF/WebP/JPG en varios tamaños, sin datos de ubicación, servidas en `/media/…` con caché larga; scripts para generarlas, cargarlas en local y subirlas.
- **Agua:** video de buzos en bucle, sin sonido, que solo carga al acercarse y respeta «reducir movimiento».
- **Tierra:** «La salida a las pinturas», 15 fotos del viaje a la Sierra de San Francisco.

### Cambia

- Inicio: nueva foto principal; planta con Sala, Comedor, Recámaras, Gimnasio y la fosa de buceo como parte de la casa; cuatro recámaras con sus camas y fotos; capacidad 10 huéspedes; galería «Mañana» (antes «Amanecer»); nuevas fotos en Mediodía, Noche, La mesa y bitácora.
- Las solicitudes de estancia aceptan como máximo 10 huéspedes (las experiencias siguen en 24).
- Se quita toda mención a una casa de huéspedes en los cuatro idiomas.

## [Sin publicar] — como-llegar: mapa propio, tiempos de traslado y ubicación exacta para propuestas confirmadas (2026-12-04, run cb8llegar)

Cambio de OpenSpec: `openspec/changes/como-llegar/` (propuesta, diseño, 3 especificaciones: `como-llegar-mapa`, `como-llegar-traslados`, `ubicacion-privada`). Run 5, parte A. Capturas aprobadas por el dueño.

### Agrega

- **Mapa propio en «Cómo llegar»:** dibujo en línea de la bahía de La Paz hecho con datos de OpenStreetMap (costa, carretera a Pichilingue, carretera del aeropuerto, pista del aeropuerto, ciudad), con la zona de Pedregal como área aproximada (nunca un punto), escala de 5 km, atribución «© OpenStreetMap contributors» y el botón «Abrir en Google Maps» que busca la zona. Sin servicios de mapas ni llaves. Script reproducible `scripts/generar-mapa-llegar.ts`.
- **Tiempos de traslado:** se capturan en `/panel/ajustes` («Cómo llegar») para La Paz, Los Cabos y Loreto; el inicio muestra cada aeropuerto siempre y su tiempo solo si existe.
- **Ubicación exacta:** enlace de Google Maps de la casa e indicaciones de acceso en `/panel/ajustes`; aparecen solo en las propuestas confirmadas y vigentes («Ubicación y acceso», también en el PDF). Nunca en el inicio ni en una propuesta sin confirmar o vencida, ni siquiera en el código de la página.
- Migración `0005`.

### Cambia

- `/panel/ajustes` se titula «Ajustes» y tiene dos secciones: «Datos de pago» y «Cómo llegar».
- Se quitan del inicio el mapa provisional, el isotipo como marcador y «[tiempo de traslado]» en los cuatro idiomas.

## [Sin publicar] — pago-propuesta: pago del anticipo con tarjeta y por transferencia (2026-12-04, run cb7pago)

Cambio de OpenSpec: `openspec/changes/pago-propuesta/` (propuesta, diseño, 3 especificaciones: `pago-datos-transferencia`, `pago-tarjeta-stripe`, `pago-webhook-stripe`). Punto 8 de la lista de pendientes. El dueño aprobó las capturas de la etapa 1 antes de construir el cobro.

### Agrega

- **Datos de pago en el panel:** nueva página `/panel/ajustes` («Ajustes», sexto enlace del panel) para capturar banco, beneficiario, CLABE (se revisa el dígito de control) y el WhatsApp que recibe comprobantes. Migración `0003`.
- **Forma de pago en la propuesta:** después del anticipo, la transferencia (banco, beneficiario, CLABE en grupos, referencia = folio `CB-0042`, monto del anticipo) y el botón «Enviar comprobante por WhatsApp» con el mensaje «Hola, envío comprobante de la propuesta CB-0042». Cada parte aparece solo si hay datos; nada se inventa. Los botones no salen en el PDF.
- **Pago con tarjeta (Stripe Checkout):** «Pagar anticipo con tarjeta» aparece solo con las llaves de Stripe cargadas, la propuesta vigente, sin confirmar y con anticipo en pesos. El servidor vuelve a revisar todo y calcula el monto; nunca lo toma del navegador. Al volver de Stripe la propuesta muestra «tu pago se está procesando»; ese regreso no confirma nada.
- **Confirmación por webhook:** `POST /api/stripe/webhook` revisa la firma de Stripe y confirma la propuesta solo si el pago está hecho y el monto y la moneda coinciden con el anticipo actual. Bloquea las noches igual que «Confirmar reserva» del panel (la misma función) y una sola vez aunque Stripe repita el aviso. Nueva tabla `pagos_stripe` (migración `0004`) con cada pago y lo que se hizo con él.
- **Pruebas:** firma válida, inválida, vencida y ausente; aviso repetido y simultáneo; sesión no pagada; monto y moneda distintos; propuesta vencida o confirmada sin sesión. Playwright con un Worker propio (`:8790`) y un doble local de `api.stripe.com`; la prueba con Stripe real en modo de prueba espera a que se carguen las llaves.

### Cambia

- **Política de seguridad (CSP):** `form-action` permite también `https://checkout.stripe.com`, para que el navegador pueda ir a la página de pago después de pulsar el botón.
- **«Confirmar reserva» del panel:** misma respuesta que antes; su escritura ahora vive en `confirmarPropuesta`, compartida con el webhook.

### Pendiente del dueño

- Llaves de prueba de Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`), el webhook con el evento `checkout.session.completed` y dejar pasar `/api/stripe/webhook` por Cloudflare Access (README, «Pago con tarjeta (Stripe)»). Aplicar las migraciones `0003` y `0004` en el D1 remoto antes de publicar.

## [Sin publicar] — header-fijo-contraste-nombres, ajuste del dueño: transición más suave (2026-12-04, run cb6trans)

Cambio de OpenSpec: `openspec/changes/header-fijo-contraste-nombres/` (diseño D-18, tareas del grupo 5). El dueño vio el video y aprobó la «alternativa 2».

### Cambia

- **Contraste del header sobre la foto (punto 11):** ya no hay franja oscura detrás del header en computadora. En todos los tamaños la foto del inicio lleva el mismo velo más oscuro que ya tenía el teléfono (`rgba(42,30,28,.68)`), y ese velo se queda igual al bajar: la foto ya no se aclara de golpe cuando aparece la barra marfil. Contraste medido en el peor pixel, con el header arriba: 4.98 a 1440 y a 1280 («La casa», «Experiencias»), 4.98 a 834 (menú) y 5.05 a 390 (menú); todos pasan AA (4.5).
- **Transición del header:** el cambio a la barra marfil sigue ocurriendo al primer pixel de scroll, pero el fundido dura 0.45 s en vez de 0.3 s (fondo, línea, color del texto y el isotipo). Con «reducir movimiento» no se anima.
- Capturas aprobadas: solo se volvieron a tomar `header-inicio-1440x900.png` y `header-solido-inicio-1440x900.png` (la diferencia es únicamente el velo de la foto); las demás no cambiaron.
- Sin cambios: marfil `#F6F1EB`, texto carbón, línea de 1 px, hamburguesa, anclas, punto 12 y opacidades de los idiomas. `public/assets/css/styles.css` sigue idéntico.

## [Sin publicar] — header-fijo-contraste-nombres (2026-12-04)

Cambio de OpenSpec: `openspec/changes/header-fijo-contraste-nombres/` (propuesta, diseño D-1 a D-17, 4 grupos de tareas, 3 especificaciones: `header-fijo`, `header-contraste-hero`, `nombres-secciones`). Puntos 10, 11 y 12 de la lista de pendientes; elecciones del dueño del 2026-12-04.

### Agrega

- **Header fijo (punto 10):** en todas las páginas públicas el header ya no se pierde al bajar. Arriba se ve igual que antes; en cuanto se haría a un lado, pasa a una barra fija marfil con texto carbón y una línea de 1 px, sin sombras, desenfoque ni degradados. En el inicio usa el isotipo oscuro y el botón Reservar oscuro que ya existían (ningún archivo de logo cambió). El cambio de color dura 0.3 s y no se anima con «reducir movimiento». En reservar de computadora la barra ocupa solo la columna del formulario; en teléfono aparece cuando el header llega arriba, debajo de la foto. Al imprimir (por ejemplo la propuesta en PDF) no sale el header ni un espacio vacío.
- **Escape cierra el menú del teléfono** y el foco vuelve al botón del menú sin mover la página.
- **Pruebas:** nuevas pruebas del header fijo (Chromium y WebKit), del contraste medido sobre la foto real y de los nombres de las secciones; un juego nuevo de capturas aprobadas (proyecto `visual-header`).

### Cambia

- **Contraste del header sobre la foto (punto 11):** en computadora, una franja oscura tenue detrás del header (opción A); en tableta y teléfono, la foto un poco más oscura (opción B). Los textos del header ahora pasan AA (antes «La casa» 1.53:1; ahora al menos 4.90:1). Los idiomas no seleccionados del inicio se ven al 100 % arriba.
- **Botón de menú en teléfono:** el botón «Menú» es ahora un ícono de hamburguesa (tres líneas), sin óvalo ni borde, del mismo tamaño táctil; su nombre para lectores de pantalla sigue siendo «Abrir menú». «Cerrar» dentro del menú sigue siendo texto.
- **Secciones (punto 12):** «La casa» es una sola sección y las habitaciones están dentro, después del plano. El menú y el header ya no tienen «Habitaciones»; las pestañas se recorren (03 galería … 09 reservar) en los cuatro idiomas. Los enlaces viejos a `#habitaciones` siguen llevando a las habitaciones.
- Las anclas (por ejemplo «Cómo llegar») quedan debajo de la barra, con la pestaña de la sección visible.
- En la barra fija, los idiomas no seleccionados se ven al 70 % (antes 60 %) para pasar AA sobre el fondo marfil.
- La comparación visual con el sitio estático ya no incluye las tres capturas del inicio (cambiaron a pedido del dueño); sus referencias no se tocaron.
- `public/assets/css/styles.css` sigue idéntico; los estilos nuevos están en `src/styles/header.css`.

### Cambios de apariencia aprobados (2026-12-04)

El dueño vio las capturas y eligió: «Para teléfono me gusta la opción B, se ve más limpia. En teléfono prefiero que en vez de menú, sea la hamburguesa, creo se ve mejor. El punto 12 me gusta La casa como una sola sección.» (opción A en computadora, B en teléfono; hamburguesa; alternativa 2).

## [Sin publicar] — propuesta-documento-anticipo (2026-12-04)

Cambio de OpenSpec: `openspec/changes/propuesta-documento-anticipo/` (propuesta, diseño D-1 a D-13, 6 grupos de tareas, 4 especificaciones: `propuesta-documento`, `propuesta-anticipo`, `propuesta-contenido-opcional`, `propuesta-fechas-ocupadas`). Cubre los puntos 4, 6, 7 y 9 de `requirements-ajustes/PENDIENTES.md` (fuera de este árbol). Construido sin commit sobre `d65409d`. **No está publicado.** Antes de publicar hay que aplicar la migración `0002` en el D1 remoto (ver README).

### Agrega

- **Anticipo por propuesta (punto 9):** cada propuesta guarda su porcentaje de anticipo (50 % por omisión) y, si se quiere, la fecha límite del saldo. En el panel se elige con tres botones de texto (30 %, 50 %, 100 %) o escribiendo otro porcentaje entre 1 y 100; una línea debajo muestra al momento «Anticipo $ 5,000 MXN · Saldo $ 5,000 MXN» y la fecha límite si hay. Con 100 % no hay saldo ni fecha. Duplicar copia el anticipo.
- **Fechas ocupadas (punto 6):** el panel ya no deja guardar, confirmar ni reactivar una propuesta en noches que están ocupadas por un bloqueo manual, por Airbnb o por otra propuesta confirmada. El aviso dice qué noches chocan, contra qué y cómo liberarlas, y aparece en el campo de llegada (con el resumen de errores), en la sección de reserva o en la fila de la lista. No se guarda nada. Quitar la confirmación, desactivar y duplicar nunca se rechazan.
- **Descargar PDF (punto 7):** la página de la propuesta tiene un enlace «Descargar PDF» que abre la impresión del navegador; la versión impresa sale limpia (con el logo, sin menú, pie ni botones) en A4 o carta.
- **Espacio reservado para la forma de pago:** un componente vacío (`PropuestaFormaPago`) donde irá el enlace de pago o la transferencia (punto 8, en una entrega posterior). Hoy no muestra nada.
- **Migración `0002`:** dos columnas nuevas en `propuestas` (`anticipo_pct`, `saldo_fecha`). Las propuestas existentes quedan en 50 % y sin fecha.
- **Pruebas:** nuevas pruebas de punta a punta para el anticipo, las fechas ocupadas, el contenido opcional y el documento, y una comparación visual del documento aprobado (proyecto `visual-propuesta`, referencias en `tests/visual/aprobadas/`).

### Cambia

- **La propuesta es un documento (punto 7):** sin la foto de portada en ninguna propuesta; fondo marfil, letra Josefin y Courier, líneas de 1 px, y este orden: encabezado (para quién, idioma, válida hasta), datos de la estancia, itinerario, inversión, qué incluye y qué no, anticipo y saldo. Debajo siguen «Confirmar propuesta», WhatsApp y la nota privada.
- **Itinerario, incluye y no incluye son opcionales (punto 4):** el formulario empieza sin días y con un botón «Agregar día»; cualquier día se puede quitar, también el último. Un día agregado sigue pidiendo título; su texto es opcional. En la página pública, lo que está vacío no aparece (ni su título ni su espacio).
- Los montos se escriben igual en el panel y en la página pública (misma función de formato y el mismo redondeo; el anticipo y el saldo siempre suman el total).
- La comparación visual con el sitio estático ya no incluye la página de la propuesta (su diseño cambió a pedido del dueño); sus referencias anteriores no se tocaron.
- Se quitaron de los diccionarios los textos que la página anterior usaba y la nueva ya no (foto, pestañas, días de ejemplo, textos de relleno de incluye / no incluye).
- `public/assets/css/styles.css` sigue idéntico al del sitio estático; los estilos nuevos están en `src/styles/propuesta-documento.css` y `src/styles/forms.css`.

### Cambios de apariencia aprobados (2026-12-04)

El dueño vio capturas del documento y del control de anticipo y aprobó, con dos cambios:

- El título de la sección de precios dice «Inversión» (en inglés «Your stay», en francés «Votre séjour», en alemán «Ihr Aufenthalt»).
- Se quitó la línea «montos e impuestos · por definir con el cliente» debajo del total (antes el título decía «Precios de esta propuesta»).

Quedan anotadas, sin hacer: **P1**, una imagen neutra para compartir los enlaces de propuestas en lugar de la foto del buzo; **P2**, la indicación «(opcional)» junto a incluye y no incluye.

## [Sin publicar] — ajustes-formularios-fechas (2026-12-03)

Cambio de OpenSpec: `openspec/changes/ajustes-formularios-fechas/` (propuesta, diseño D-1 a D-13, 4 grupos de tareas, 3 especificaciones: `selector-fechas`, `errores-formulario`, `campos-texto-largo`). Cubre los puntos 1, 2, 3 y 5 de `requirements-ajustes/PENDIENTES.md` (fuera de este árbol). Construido sin commit sobre `c986f7b`. **No está publicado.**

### Agrega

- **Selector de fechas propio (punto 1):** reemplaza todos los `<input type="date">` del sitio (formularios de inicio, reservar y experiencias; bloqueos y propuestas en el panel). Es un calendario en línea debajo de los campos que muestra dos meses solo cuando su propio ancho deja cada día de al menos 40 px y uno en los demás casos: en escritorio, `/reservar` a 1440 px muestra dos, y el formulario de inicio y los de experiencias (columnas más angostas) muestran uno, igual que en móvil. Lleva el estilo del sitio (Josefin / Courier, tinta y marfil, línea de 1 px, sin sombras). Se maneja con ratón, teclado (flechas, Inicio / Fin, RePág / AvPág) y lector de pantalla. Las noches ocupadas salen tachadas y no se pueden elegir; el día de salida de una ocupación sí se puede elegir como salida. El valor enviado sigue siendo `AAAA-MM-DD` y se puede escribir a mano; ningún contrato del servidor cambió. `vigente_hasta` usa la versión de una sola fecha.
- **Noches ocupadas para el público:** `GET /api/disponibilidad?desde&hasta[&propuesta]` responde `{ocupadas}`, solo fechas (sin origen, notas ni nombres), con un máximo de 400 noches por consulta. El modo anterior (`llegada/salida` → `{disponible}`) no cambia. En el panel las noches se leen en el servidor; al editar un bloqueo o una propuesta sus propias noches quedan libres.
- **Errores de formulario (punto 3):** un solo mecanismo en todos los formularios (solicitud pública, propuestas, bloqueos, reseñas, Airbnb, URL de importación, estado de una solicitud y avisos de las acciones). Al enviar con errores, la página se desplaza y enfoca el primer campo inválido en orden de pantalla; encima del botón aparece un resumen («Faltan 2 datos:» / «Revisa 1 dato:») con enlaces a cada campo, que es el único aviso para lectores de pantalla. La línea y el mensaje del campo usan el color de error aprobado: `#9A3B26` sobre fondos claros, `#E39A7F` en secciones oscuras (contraste de 4.76:1 o más en todos los fondos).
- **Campos de texto largo (punto 5):** empiezan con una línea, del alto de los demás campos, crecen con el texto hasta doce y después se desplazan. Llevan texto guía tenue y la misma línea de foco clara que los campos de una línea.
- **Prueba en WebKit:** el proyecto de Playwright `webkit` (motor de Safari) comprueba que los campos de fecha vacíos no muestran ninguna fecha (punto 2). Requiere `npx playwright install webkit` una vez.

### Cambia

- Los campos de fecha vacíos muestran el texto guía («Elige la fecha de llegada») y nunca una fecha que nadie eligió (punto 2).
- El foco de todos los campos se ve como una línea de 2 px en el color del texto, también en las secciones oscuras, donde antes no se veía.
- Guardar el estado de una solicitud en el panel ya no recarga la página ni muestra un JSON crudo cuando falla: con JavaScript, `POST /panel/solicitudes/<id>/estado` responde `200 {id, estado}`, la página muestra «Estado guardado.» y relee el valor; sin JavaScript sigue el `303` de antes.
- `enviarPanel` acepta `formulario` (cuerpo `x-www-form-urlencoded`) y envía siempre `Accept: application/json`.
- Los mensajes de cada campo dejaron de ser `role="alert"`; cada formulario tiene un solo aviso.
- En el calendario, el día enfocado con el teclado ya no se pierde si las noches ocupadas terminan de cargar entre dos teclas.
- Los campos de llegada y salida de los formularios públicos siguen marcados como obligatorios (`required` y `aria-required="true"`), igual que los controles nativos a los que reemplazan; la validación no cambia (el formulario usa `noValidate` y revisa las fechas por su valor).
- Estilos nuevos en `src/styles/forms.css`; `public/assets/css/styles.css` sigue idéntico al del sitio estático.
- La comparación visual tapa solo el texto de los campos de fecha y de texto largo de los formularios (la caja se conserva); las referencias no se regeneraron.

### Cambios de apariencia aprobados (2026-12-03)

El dueño vio capturas de antes y después y aprobó:

- **P1:** la fecha elegida se lee en formato largo dentro del campo, en el idioma de la página («lun, 14 dic 2026», «Mon, Dec 14, 2026»). El valor del campo y lo que se envía siguen siendo `AAAA-MM-DD`; mientras alguien escribe a mano ve lo que escribe, y al salir del campo vuelve el formato largo. Aplica también al panel.
- **P2:** en los formularios públicos los días anteriores a hoy (hora de Mazatlán) salen tenues y no se pueden elegir. En el panel sí se pueden, para registrar bloqueos o propuestas pasadas.
- **P4:** todos los campos de una línea usan el mismo tono tenue de texto guía que los campos de texto largo.
- Los campos de texto largo empiezan con una línea (48.8 px) en lugar de tres (96 px): vacíos, se veían como un hueco en el formulario.

Rechazada: **P3**, un botón «Elegir fechas» junto a los campos (tocar el campo ya abre el calendario).

La comparación visual también tapa el texto guía de los campos de una línea y mantiene el cuadro de texto largo en los 96 px de la referencia, para que lo de abajo no se mueva; el alto nuevo y el tono se comprueban en `tests/e2e/form-apariencia.spec.ts` y `form-fechas-publico.spec.ts`.

### Verificación

Sobre el árbol final, después de la corrección de la columna estrecha del calendario y de la revisión final (2026-12-03, detalle en `.architect-team/checks/master-fix-r1/`): `npm run lint` y `npx tsc --noEmit` sin errores; `npm test`: 660 pruebas de vitest aprobadas y 3 omitidas en 41 archivos (las 3 de traducción real con Claude), más la revisión del README; `npx playwright test` con todos los proyectos: 472 de 472 aprobadas en 53 archivos (`e2e` 422, `visual` 18 sin regenerar referencias, `calendario-global` 14, `estado-publico` 12, `webkit` 5, `visual-reset` 1), en dos corridas completas seguidas; `openspec validate --all --strict` sin errores. La primera corrida completa sobre este árbol falló en dos pruebas y llevó a dos correcciones: el foco del teclado en el calendario podía quedarse en el día anterior cuando llegaban las noches ocupadas justo entre dos teclas (ahora el calendario recuerda qué día debe enfocar), y la prueba de los campos de texto de las reseñas pasó a `panel-resenas.spec.ts`, porque crear una reseña desde otra prueba en paralelo hacía que el servidor rechazara, con razón, el «Bajar» de esa otra. Antes, durante la tarea 4.6, se corrigió la altura del campo de fecha (47 px en el primer borrador; el control nativo mide 48.8 px y la paridad visual lo detectó) y dos choques entre pruebas que compartían datos. Nada de esto corrió en un Worker publicado.

## [Sin publicar] — casa-blackaller-admin-panel (2026-12-01)

Cambio de OpenSpec: `openspec/changes/casa-blackaller-admin-panel/` (propuesta, diseño D-1 a D-18 y AD-1 a AD-33, 41 tareas en 8 grupos, 6 especificaciones y `coverage-map.json` con 47 entradas). Cubre R09 a R12 (`requirements-admin/`, fuera de este árbol). Parte de `casa-blackaller-v2-nextjs` y se construyó en el árbol de trabajo sobre `0e85b67`. **No está publicado**: no existe todavía la cuenta de Cloudflare del cliente, así que nada de esto corrió en un Worker desplegado, ni contra Cloudflare Access real, ni contra un calendario real de Airbnb.

### Agrega

- **Calendario (R09):** tabla `bloqueos`, la única fuente de noches ocupadas: bloqueos manuales, propuestas confirmadas y fechas importadas de Airbnb. Las noches son `[llegada, salida)`: el día de salida queda libre. En el panel, `/panel/calendario` muestra tres meses, permite crear, editar y borrar bloqueos manuales (con aviso si se empalman) y lista en solo lectura los de Airbnb y de propuestas. En el editor de una propuesta, «Confirmar reserva» y «Quitar confirmación» bloquean o liberan sus fechas; ambas acciones se pueden repetir sin efecto adicional.
- **Sincronización con Airbnb por iCal (R09):** la URL de exportación de Airbnb se guarda en el panel (solo `https://` de los 72 dominios de Airbnb; en el panel se ve enmascarada). El Worker la lee cada hora con un Cron Trigger (`src/worker.ts`, `triggers.crons: ["0 * * * *"]`) y con «Sincronizar ahora»: timeout de 15 s, máximo 1 MiB y 3 redirecciones (cada una se vuelve a validar), un lector de iCal propio sin dependencias y el reemplazo de las fechas de Airbnb en un solo lote de D1, así que una sincronización fallida no borra nada. El panel muestra la fecha y el resultado de la última sincronización.
- **Exportación (R09):** `GET /calendario/<token>.ics` (RFC 5545, `noindex`, sin caché) con los bloqueos manuales y las propuestas confirmadas, sin notas ni nombres y nunca las fechas de Airbnb. El enlace se copia y se regenera desde el panel; el anterior responde 404.
- **Eco de Airbnb (R09, D-17 y D-18):** las fechas que Airbnb devuelve como «no disponible» se distinguen de sus reservas. Al liberar noches en el panel se liberan también en el sitio al momento (tabla `liberaciones`, con vida máxima de 48 horas), y el aviso de empalme y la confirmación de una propuesta no chocan con su propio eco. Las noches que Airbnb cierra por sus ajustes de disponibilidad cuentan como ocupadas.
- **Disponibilidad en el formulario público (R09):** `POST /api/solicitud` rechaza fechas ocupadas (400, «Esas fechas no están disponibles. Prueba con otras o escríbenos.», en los cuatro idiomas). El formulario lo comprueba antes de enviar con el nuevo `GET /api/disponibilidad`, que responde solo `{disponible}`. Turnstile se reinicia ante cualquier respuesta distinta de 200.
- **Reseñas (R10):** tablas `resenas` y `resena_traducciones`. `/panel/resenas` permite crear, editar, ordenar, ocultar y borrar reseñas, con un máximo de 10 visibles que se aplica dentro de la misma escritura. Al guardar, las traducciones a los otros idiomas se piden a la API de Claude (`ANTHROPIC_API_KEY`, modelo `ANTHROPIC_MODEL`); una falla o la falta de llave nunca impide guardar y deja la traducción «pendiente». Cada traducción se puede corregir a mano o volver a pedir, y una traducción lenta no pisa una edición más reciente. El carrusel de inicio muestra las reseñas visibles en su orden, en el idioma de la página, con nota «traducido de…» cuando corresponde.
- **Datos y sellos de Airbnb (R11):** `/panel/airbnb` guarda la calificación, el número de reseñas, la URL del anuncio y los sellos Superanfitrión y Luxe. Con datos, inicio y reservar muestran la calificación real, el número de reseñas, los enlaces al anuncio (pestaña nueva) y los sellos con el diseño aprobado «Etiqueta editorial B». Para lectores de pantalla, cada sello se anuncia en el mismo orden en que se ve: «Airbnb Superanfitrión» (en inglés y alemán «Airbnb Superhost», en francés «Airbnb Superhôte») y «Airbnb Luxe». R11 pedía «Superanfitrión en Airbnb», pero ese orden invertido no coincide con el texto visible y falla la regla de axe `label-content-name-mismatch` (WCAG 2.5.3, la etiqueta debe estar en el nombre) en el sello con enlace, lo que contradice el «axe sin violaciones nuevas» del propio R11. Fue una decisión del Lead (diseño D-12).
- **Panel:** la navegación pasa a cinco secciones y se acomoda en tableta y teléfono. Las acciones nuevas usan `enviarPanel`, que distingue una sesión de Access caducada, una falla de red y un rechazo, y muestra el estado solo cuando el cambio se guardó.
- **Configuración (R12):** migración `0001` (tablas `bloqueos`, `liberaciones`, `ajustes`, `resenas`, `resena_traducciones` y la columna `propuestas.confirmada`; no reescribe tablas existentes), `main: "src/worker.ts"` y `triggers` en `wrangler.jsonc`, `ANTHROPIC_MODEL` en los tres entornos y `ANTHROPIC_API_KEY` en `.dev.vars.example` y `cloudflare-env.d.ts`. `.superpowers/` va en `.gitignore`. El README explica la llave de Anthropic, el Cron Trigger, el acceso por código de correo de Access, la regla del plan de Workers y la nueva sección «Conectar el calendario con Airbnb».

### Cambia

- La página de inicio deja de prerenderizarse y se genera en cada visita (`force-dynamic`) para leer reseñas y datos de Airbnb de D1. Lighthouse en `/es/` después del cambio: mediana Performance 88, Accessibility 95, CLS 0. Sin datos capturados, las páginas públicas se ven igual que antes (paridad visual de 2 %).
- `reservar` lee siempre los datos de Airbnb. Si la lectura falla, la página muestra los `[corchetes]` de siempre.
- Las pruebas de Playwright se reparten en los proyectos `e2e`, `visual`, `visual-reset`, `calendario-global` y `estado-publico`.

### Verificación

Sobre el árbol final, después del barrido de interacción y de la corrección de la revisión maestra (2026-12-01; detalle en `.architect-team/checks/mr-r1-fix/`): `npm test` sin `ANTHROPIC_API_KEY`: 587 pruebas de vitest aprobadas y 3 omitidas en 37 archivos, más la revisión del README; las 3 omitidas son las de traducción real con Claude, que solo corren con la llave. `npm run lint` y `npx tsc --noEmit` sin errores. `npx playwright test`, con 2 workers: 415 de 415 pruebas aprobadas en 49 archivos (`e2e` 370, `visual` 18, `calendario-global` 14, `estado-publico` 12 y `visual-reset` 1), en dos corridas completas seguidas. Recuento del doc-updater sobre el mismo árbol (2026-12-01, después del barrido y de esa corrección): `npm test` volvió a dar 587 aprobadas y 3 omitidas en 37 archivos, más la revisión del README; `npx playwright test --list` lista 415 pruebas en 49 archivos con el mismo reparto por proyecto (es una lista, no una corrida). La revisión maestra encontró la suite en rojo por dos causas del arnés de pruebas, no del producto: una prueba del recorrido (b) suponía que la primera fila del panel era la suya, y las escrituras de prueba en la D1 local desde un segundo proceso (`wrangler d1 execute`) chocaban con las del Worker (`database is locked`), lo que daba un 500 a una solicitud válida. Ahora las pruebas escriben en la D1 a través del propio Worker local. En producción el Worker es el único cliente de D1. Resultados anteriores, de la tarea 8.3 sobre un árbol previo al barrido de interacción: traducción en vivo con Claude (con una llave real del dueño en `.dev.vars`, que no se copia a ningún archivo), donde `tests/unit/anthropic.test.ts` y `tests/unit/traduccion.test.ts` pasaron 33 de 33, sin omitidas (`.architect-team/checks/adm-live-anthropic.txt`); Turnstile verificado contra Cloudflare con sus llaves de prueba; `npm run preview` arranca sobre una D1 local limpia con las migraciones 0000 y 0001 y sirve `/es/`, las tres secciones nuevas del panel, `/api/disponibilidad` y el `.ics` (un token equivocado responde 404); sin secretos en los archivos versionados ni en los que se van a agregar, salvo las llaves públicas de prueba de Turnstile. `ACCESS_DEV_BYPASS` solo se respeta con `SITE_ENV=development`. Nada de esto corrió en un Worker publicado, contra Cloudflare Access real ni contra un calendario real de Airbnb.

### Pendiente del cliente

Además de lo pendiente de `casa-blackaller-v2-nextjs`: capturar en el panel las reseñas reales, la calificación, el número de reseñas, la URL del anuncio y los sellos que tenga hoy; la API key de Anthropic; y conectar los dos calendarios con Airbnb. Detalle en el README.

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
