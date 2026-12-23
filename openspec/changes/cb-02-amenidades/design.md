## Context

Las fuentes son los cuatro diccionarios de `src/i18n`. Las fotografías ilustran las estancias y no constituyen evidencia de equipamiento.

| Grupo | Inventario verificado | Claves de origen |
| --- | --- | --- |
| Agua y exteriores | Alberca, jacuzzi, fosa de buceo, terrazas, patio, balcón, camastros, mobiliario, parrilla, comedor exterior y regadera | `home.casa.spots`, `laCasa.secciones` de alberca, jacuzzi, patio y balcón |
| Recámaras y baños | Cuatro recámaras con baño y terraza propios, aire acondicionado, caja fuerte y TV. Queen y cuna portátil en la 1, dos matrimoniales y sofá cama en cada una de la 2 y la 3, king en la 4. Medio baño con agua caliente, gel y productos de limpieza | `home.rooms`, `laCasa.lead`, `laCasa.secciones` |
| Cocina y comedor | Estufa, horno, microondas, refrigerador, lavavajillas, cafetera, tostador, periquera, mesa, copas, aire acondicionado y botiquín del comedor | `laCasa.secciones.cocina` y `comedor` |
| Ejercicio y conectividad | Gimnasio privado con TV y wifi, equipo de ejercicio en gimnasio y zona de terrazas | `home.casa.spots`, `laCasa.secciones.gimnasio` y `balcon-terrazas` |
| Sala y lectura | Doble altura, dos sofás, aire acondicionado, juegos, libros y material de lectura | `home.casa.spots`, `laCasa.secciones.sala` |
| Lavado | Lavadora, secadora, plancha y tendedero | `laCasa.secciones.lavado` |
| Residencial | Canchas de tenis compartidas | Antigua `home.casa.amenities2` en `396bf67` |

## Decisions

El componente `Amenities` usa `Dictionary["home"]["casa"]["amenities"]`. La portada y el detalle comparten las seis etiquetas destacadas. Cada destacado aparece una vez en su grupo. Se consolidan las repeticiones de alberca y jacuzzi y se adopta el vocabulario del recorrido en inglés y alemán (hot tub, Whirlpool). El recorrido conserva sus descripciones editoriales sin analizarlas en ejecución.

El diálogo nativo sigue el patrón de `GaleriaFotos`. Permite consultar el detalle sin desplazar la fachada ni perder la posición de lectura. Incluye título accesible, cierre visible, desplazamiento interno y retorno de foco. Los estilos se limitan a amenidades y reutilizan tipografías y colores del sitio.

## Reuse Decision

`tests/e2e/amenidades.spec.ts` cubre el flujo nuevo según `expectations/amenidades.json`. Se reutilizan `home.spec.ts`, `la-casa.spec.ts`, `navegacion-home.spec.ts` y `header-marca.spec.ts` para comprobar la navegación, el recorrido y CB-01. Las referencias visuales aprobadas permanecen intactas.

## Risks / Trade-offs

Si cambia el equipamiento, contrastar el inventario localizado con el recorrido. Confirmar con Julián las condiciones del tenis y el alcance del wifi antes de publicar tarifas, disponibilidad u otras zonas de cobertura.
