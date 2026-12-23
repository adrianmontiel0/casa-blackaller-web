# CB-06 · Agenda y solicitudes de expediciones

## Context

En la versión 3276840 el usuario elegía una tarjeta mediante su posición y el formulario pedía dos fechas libres. La ocupación de la propiedad podía impedir solicitar una actividad independiente y una actividad de un día no satisfacía el intervalo de estancia.

## Decisions

- Las dos rutas pasan por `cargarPaquetes(mundo, lang)` y `catalogoComercial`. Un catálogo por mundo mantiene orden, traducción con respaldo en español y visibilidad de CB-05. La foto se resuelve por clave. Si falta se presenta la ficha tipográfica.
- `ExperiencePage` formatea las fechas civiles con `fechaSalida` y los importes publicados con `precioSalida` antes de hidratar. Los intervalos incluyen ambos extremos y el día único aparece una sola vez. El navegador recibe la tarifa localizada o un valor nulo. El estado lo resuelve CB-05 en America/Mazatlan.
- Cada temporada tiene su propio identificador, incluso en el mismo año. Agruparlas con encabezados evita ocultar una selección detrás de una pestaña. Se ven las tres primeras fechas actuales por temporada y se puede desplegar el resto. Las finalizadas tienen un historial aparte. Una fecha agotada publicada sigue siendo legible. La acción corresponde exclusivamente a `admiteSolicitudes`.
- La selección mueve el foco al resumen en `#solicitar`. La preferencia de movimiento reducido evita la animación de desplazamiento. Una respuesta comercial adversa actualiza el catálogo mediante `router.refresh()`, conserva el contacto y exige una nueva elección explícita.
- Se conserva la arquitectura de 0008. No hay migraciones nuevas ni descuentos automáticos de cupo. Las pruebas de `tests/e2e/estado-publico/agenda.spec.ts` reutilizan los siete ejemplos de CB-05 en D1 local, ajustando el año hacia el futuro. Se ejecutan en serie y retiran sus datos al finalizar. La variable opcional `CB06_CAPTURE_DIR` activa las capturas de prueba.

## Reuse Decisions

- `src/styles/agenda.css` hereda la paleta y las clases tipográficas del sitio. El archivo específico agrupa las reglas de agenda, foco y adaptación de las tarjetas para mantener acotado el cambio.
- `tests/e2e/estado-publico/agenda.spec.ts` reutiliza `queryLocal`, los ejemplos tipados y la ejecución serial del proyecto. El archivo separa la preparación y limpieza de temporadas del ciclo de altas, ediciones y bajas de paquetes de `paquetes.spec.ts`.
- `proposal.md`, `design.md`, `tasks.md` y `specs/agenda-expediciones/spec.md` siguen la estructura de CB-05. El nuevo cambio documenta las interacciones públicas y el contrato de solicitud sin alterar las especificaciones históricas del modelo comercial.

## CONTRATO TÉCNICO PARA CB-07

### Componentes y estado

`src/components/site/PackageCard.tsx` contiene `PackageSelection`, `PackageCards`, `Agenda` y `PackageInquiry`. El proveedor de contexto mantiene `Choice = { key: string; id?: number; issue?: "capacity" | "unknown" }`. La clave destacada se comprueba en el catálogo y se usa `AUN_NO_SE` como alternativa. Nunca se elige una salida inicialmente. El identificador es el de la salida. La temporada se obtiene buscando esa salida en el paquete elegido.

`PackageInquiry` mantiene montado `InquiryForm`. Sus propiedades `selectedPackage` y `onPackageChange` controlan la clave. Al cambiar de paquete se elimina el identificador anterior. La propiedad opcional `departure` aporta identificador, plazas, resumen, texto de límite, estado de vigencia y función de recuperación. `onSending` coordina el envío. El componente `Stepper` gestiona el tamaño del grupo.

### Envío y persistencia

Un solo `POST /api/solicitud` recibe JSON. Se conservan el límite de solicitudes, Turnstile y el campo trampa. Los campos comunes del formulario son `nombre`, `correo`, `origen`, `idioma`, `turnstileToken` y `sitio_web` vacío. `mensaje` y `telefono` son opcionales. Se mantienen los límites de `src/lib/validation/limites.ts`.

| Caso | Datos y controles |
| --- | --- |
| Consulta genérica | Sin `salida_id`. Acepta una clave o `aun-no-se` en experiencias. Requiere fechas civiles `llegada < salida`. Mantiene la consulta previa `GET /api/disponibilidad` y la comprobación de empalmes del servidor, incluida la excepción de propuesta propia. |
| Salida programada | `origen` es `experiencias-agua` o `experiencias-tierra`. Requiere `paquete`, `salida_id` entero positivo y `huespedes` entre 1 y 24, sin superar las plazas conocidas. Omite las fechas y no admite propuesta. El servidor obtiene el intervalo inclusivo de D1. |
| Alojamiento o propuesta | Conserva el rango de noches, el límite de ocupación de la propiedad y la comprobación de la propuesta si corresponde. No admite `salida_id`. |

`parseSolicitud` distingue los casos. El servidor consulta `salidaPublica`, coteja mundo, clave, visibilidad, estado, fecha y cupo. El `INSERT … SELECT` vuelve a exigir esas condiciones y las fechas leídas. Si cambian entre lectura y escritura y la operación no cumple las condiciones, se insertan cero filas. Con salida programada, `solicitudes.llegada` y `solicitudes.salida` guardan inicio y fin de actividad, incluso iguales. La clave histórica se conserva junto con `solicitudes.salida_id`. El cupo desconocido no impide solicitar.

El éxito devuelve `id` y permite ir a `/[lang]/gracias?id=…`. El estado inicial es `nueva`. El panel y los correos distinguen actividad de alojamiento. Un 400 con `fields.salida_id` igual a `unknown` o `capacity` requiere revisar la selección. Un error de almacenamiento o conexión permite reintentar.

### Extensión recomendada

Para una futura consulta personalizada, añadir un discriminante explícito de modalidad en cliente y servidor y reutilizar el formulario de contacto y el contador. La ausencia de `salida_id` ya identifica solicitudes históricas y genéricas. No basta para inferir que son personalizadas. `GRUPO_PERSONALIZADO` en `src/lib/comercial.ts` define el rango inclusivo de 6 a 10 personas, reservado para esa modalidad futura. Antes de extender la persistencia, acordar las fechas que requiere una consulta personalizada y su semántica si aún no hay fecha definitiva.
