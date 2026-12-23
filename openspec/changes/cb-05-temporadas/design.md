## Context

La migración 0006 registra seis fichas con clave estable. El panel crea claves por nombre, conserva la clave al editar, actualiza visibilidad con la ficha y ordena por mundo. Antes, DELETE borraba incluso fichas usadas. El formulario enviaba solo una clave. La API la resolvía en D1 para los correos y el panel, con respaldo del diccionario para claves históricas. La propuesta se vincula de manera independiente por slug. Agua y Tierra siguen leyendo el catálogo editorial sin cambiar su composición.

## Decisions

### Reuse Decisions

| Archivos añadidos | Decisión |
| --- | --- |
| src/lib/comercial.ts | Extender fechas civiles, monedas e idiomas existentes en un módulo de dominio puro. |
| src/db/comercial.ts | Componer las operaciones de Drizzle y paquetePublico. Aislar las columnas comerciales privadas de los consumidores editoriales. |
| migrations/0008_temporadas.sql y migrations/meta/0008_snapshot.json | Continuar la secuencia D1 y el registro Drizzle preservando el histórico. |
| tests/unit/migracion-0008.test.ts | Reutilizar el entorno aislado de migraciones para verificar la actualización con datos previos. |
| tests/unit/comercial.test.ts y expectations/comercial-unit.json | Reutilizar Vitest, D1 local y la convención de expectativas para el contrato nuevo. |
| tests/fixtures/comercial-cb06.ts | Importar los tipos del dominio en ejemplos de prueba excluidos del catálogo real. |
| proposal.md, design.md, tasks.md y specs/calendario-comercial/spec.md | Mantener el formato OpenSpec del proyecto, con un cambio independiente del panel editorial original. |

```mermaid
erDiagram
  paquetes ||--o{ paquete_temporadas : paquete_id
  paquete_temporadas ||--o{ paquete_salidas : temporada_id
  paquete_salidas o|--o{ solicitudes : salida_id
  paquetes o|..o{ solicitudes : clave_historica
```

La línea discontinua representa la relación lógica entre clave y solicitudes.paquete. Una solicitud histórica puede carecer de ficha o usar `aun-no-se`. Las demás relaciones se protegen mediante claves foráneas. El borrado comprueba dentro del DELETE las temporadas y el historial. Si hay dependencias devuelve 409 y el panel recomienda ocultar. Sin dependencias conserva 200 y para un id inexistente, 404.

### Datos y operaciones

- `src/db/schema.ts` conserva la ficha. Temporada guarda id, paquete, año comercial, etiqueta, notas, estado, visibilidad, orden y marcas de creación y edición. El año admite nulo en borrador, próximamente o cerrada. Dos periodos del mismo año se distinguen por etiqueta.
- Salida guarda id, temporada, inicio y fin, referencia, capacidad, plazas, estado, precio en centavos, moneda, modalidad, permiso de publicación, visibilidad, notas y marcas temporales. Diferenciar dos salidas simultáneas con referencias distintas. Los índices únicos comparan textos recortados y normalizados mediante lower de SQLite.
- `src/lib/comercial.ts` reúne reglas puras y validación Zod sin depender de D1. `src/db/comercial.ts` aplica esos esquemas y reutiliza Drizzle, paquetePublico y el idioma alternativo español. Las filas administrativas incluyen importes privados. Mantenerlas en el servidor.
- Usar crearTemporada, obtenerTemporada, listarTemporadas, editarTemporada y archivarTemporada. Archivar cierra y oculta. Usar crearSalida, obtenerSalida, listarSalidas y editarSalida. Enviar cambios parciales como `{ visible: 1 }`, `{ estado: "agotada" }`, `{ plazas: 5 }`, `{ estado: "cancelada" }` o `{ estado: "cerrada" }`. El último argumento de escritura es un Date. Predominan borrador y oculto al crear. Sin nuevos endpoints.
- Las fechas civiles reales YYYY-MM-DD admiten inicio y fin iguales. El año de inicio corresponde a la temporada y el fin puede cruzar año. Los disparadores impiden reasignar padres o cambiar el año con salidas. El reloj comercial usa todayInMazatlan, zona America/Mazatlan. Inyectar hoy en pruebas.

### Precedencia, de mayor a menor

1. Paquete inactivo, temporada o salida oculta o en borrador excluyen su rama.
2. Cancelación manual prevalece. Finalización manual o fin anterior a hoy da finalizada. Desde el inicio hasta el fin inclusive da iniciada.
3. Agotada manual o plazas cero da agotada. Temporada distinta de abierta o salida cerrada da cerrada en las demás fechas futuras.
4. Una o dos plazas dan últimos lugares, umbral operativo revisable con Julián. Las demás disponibles conservan su estado. Solo estas dos categorías admiten solicitudes. El catálogo distingue próxima por fecha y después por id. Si no hay próxima, utilizar la etiqueta de la temporada o sin fechas según contexto.

La capacidad es positiva y las plazas son enteros desde cero hasta la capacidad cuando se conoce. Ambos admiten null. Una consulta no altera el inventario. La regla GRUPO_PERSONALIZADO de 6 a 10 se reserva exclusivamente para personalizadas. El alojamiento mantiene su calendario y su validación anterior.

Precio opcional en centavos enteros seguros, MXN o USD, por persona o grupo. Sin precio se omiten moneda y modalidad y se mantiene publicarPrecio en cero. El servidor solo incluye el objeto precio con autorización explícita. Las notas visibles son públicas, por lo que deben excluir datos confidenciales. Los textos de estado usan el diccionario comercial en es, en, fr y de. Las notas y etiquetas libres mantienen el texto capturado.

## Contrato de servidor para CB-06

```ts
import { catalogoComercial, proximasSalidas, salidaPublica } from "@/db/comercial";
import type { Db } from "@/db/client";
import { fechaSalida, precioSalida } from "@/lib/comercial";
import type { Locale } from "@/i18n/config";

async function consultar(db: Db, idioma: Locale, hoy: string) {
  const paquetes = await catalogoComercial(db, "agua", idioma, hoy);
  const siguiente = proximasSalidas(paquetes)[0];
  const detalle = siguiente ? await salidaPublica(db, siguiente.id, hoy) : null;
  return {
    paquetes,
    inicio: detalle && fechaSalida(detalle.inicio, idioma),
    importe: detalle?.precio && precioSalida(detalle.precio, idioma),
  };
}
```

El catálogo devuelve PaqueteComercial[] en una consulta con LEFT JOIN. Cada ficha añade mundo, temporadas y proximaSalidaId nullable. TemporadaPublica contiene salidas ordenadas. SalidaPublica incluye identificadores, clave, mundo, fechas, estado, admiteSolicitudes, plazas, notas y precio opcional. La consulta individual devuelve null si no se puede publicar. Pasar a componentes cliente solo esta proyección. En `tests/fixtures/comercial-cb06.ts`, ejemplosCB06 tipa siete respuestas alternativas de prueba para próximamente, sin fechas, varias salidas, agotada, precio público, precio privado y sin temporada. Un precio privado se representa igual que uno ausente.

POST /api/solicitud conserva llegada y salida de alojamiento. El campo adicional salida_id admite un entero positivo seguro, null u omisión. Si llega un id, verificar la salida pública, la clave y el mundo del origen de experiencias antes de guardar. El INSERT vuelve a exigir de manera atómica ficha activa y correspondiente, temporada abierta visible y salida futura visible disponible con plazas positivas o desconocidas. Si se cierra o agota durante el envío, la escritura afecta cero filas y la API responde 400 sin correo. Un fallo de lectura devuelve 500. Ningún envío constituye una venta.

## Migration Plan

1. En local, aplicar `npx wrangler d1 migrations apply DB --local`. Verificar claves, conteos, traducciones, orden, solicitudes y `PRAGMA foreign_key_check`. La migración 0008_temporadas.sql sigue a 0007 sin reescribir 0006. La inserción de anuncios solo cubre fichas de Tierra sin temporada anterior. Sierra y Volcán quedan próximos sin año y Pinturas queda por confirmar en 2027. Agua sigue sin fechas nuevas.
2. Producción requiere autorización separada. Confirmar el binding de producción y sus identificadores reales, inventariar migraciones pendientes, registrar el punto de recuperación de D1 y exportar una copia protegida. Ensayar la restauración en una base aislada. Pausar escrituras y cotejar los anuncios con Julián. Con 0007 aplicada y solo 0008 pendiente, ejecutar allí `npx wrangler d1 migrations apply DB --env production --remote` antes de actualizar el servidor. Repetir las comprobaciones locales y verificar las solicitudes antiguas con salida_id nulo.
3. Si falla la aplicación, volver a la versión anterior y mantener el esquema aditivo. Ante corrupción, detener escrituras, preservar los datos nuevos, restaurar el punto previo en una base aislada, conciliar cambios y comprobar integridad antes de cambiar el binding. Evitar eliminar tablas o volver a sembrar anuncios manualmente.

## Dev Environment

Vitest usa D1 aislada por ejecución. Playwright usa el Worker local. Verificar validaciones y proyección con la suite comercial, el panel y solicitudes. El propietario debe proporcionar las fechas, plazas, modalidades, importes y permisos reales. Confirmar también el umbral de últimos lugares. Las futuras experiencias quedan fuera del catálogo hasta que existan fichas autorizadas.
