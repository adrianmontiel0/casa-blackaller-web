## Decisiones

El sitio ya tiene un panel protegido, una fila de ajustes por instalación y un carrusel con traducciones. Se conservan `/panel/resenas`, `/panel/airbnb`, sus controles de acceso y origen, el orden global y el máximo de diez visibles. La configuración se guarda en una sola actualización. Los clientes antiguos que omiten los campos nuevos conservan sus valores.

La migración `0007_resenas_plataformas.sql` añade columnas opcionales sin reconstruir tablas.

| Tabla | Campos | Uso |
| --- | --- | --- |
| resenas | plataforma, iniciales, url | Origen airbnb o vrbo, iniciales públicas editables y URL del testimonio |
| ajustes | airbnb_resenas_url | Página de opiniones de Airbnb |
| ajustes | vrbo_url, vrbo_resenas_url, vrbo_calificacion, vrbo_resenas | Anuncio, opiniones, puntuación en centésimas y total de VRBO |

El origen nulo mantiene la reseña fuera de la salida pública aunque el indicador de visibilidad siga activo. Esta decisión conserva el orden, las traducciones y las plazas visibles durante la migración. La columna histórica `nombre` se conserva en privado. Los registros nuevos reciben iniciales. El servidor construye una proyección pública antes de renderizar la página. La revisión editorial del texto libre y sus traducciones sigue siendo imprescindible.

Las puntuaciones usan centésimas enteras y se muestran en su escala, Airbnb sobre 5 y VRBO sobre 10. El recuento corresponde al anuncio, independientemente de la selección editorial. No hay evidencia de calificaciones individuales, por lo que no se asignan estrellas a los testimonios.

Se reutiliza la lista de dominios nacionales de Airbnb y se separa la validación pública en `src/lib/validation/plataformas.ts`. Las reglas de calendario no bastan para decidir qué publicar. Se aceptan rutas HTTPS directas de alojamientos y reseñas, con selectores de reseña reconocidos. Se rechazan credenciales, paneles privados, calendarios y parámetros desconocidos. La validación se repite al leer. No se visita el destino desde el servidor. El propietario comprueba la identidad del anuncio y la accesibilidad del enlace.

## Guía para Julián

1. En **Airbnb y VRBO**, abre cada anuncio en una ventana privada. Comprueba que se ve sin iniciar sesión. Copia su URL directa, el enlace de opiniones si existe, la nota y el total oficiales. Deja vacíos los datos desconocidos. Activa únicamente los sellos vigentes de Airbnb y pulsa **Guardar**.
2. En **Reseñas**, filtra por **Por confirmar**. Contrasta cada registro anterior con el original. Si no puedes confirmar el origen, déjalo pendiente. Si lo confirmas, edita la plataforma, comprueba las iniciales y decide si debe quedar visible.
3. Para cada testimonio nuevo, elige **Nueva reseña**, selecciona la plataforma e introduce las iniciales con puntos o espacios. Si solo tienes un nombre, usa una inicial. Comprueba la vista previa.
4. Copia el texto autorizado sin alterar su significado. Indica mes, año e idioma original. Pega el enlace específico solo si abre la reseña. Si el texto revela datos privados, mantenlo oculto y elige otro testimonio.
5. Guarda, revisa las traducciones y publica con **Mostrar**. Vuelve a todas las plataformas para ordenar con **Subir** y **Bajar**. Comprueba el resultado y el destino de los enlaces en la portada.

Una buena primera selección incluye dos o tres originales autorizados de ambas plataformas, si están disponibles. Solicitar a Julián los originales, iniciales, meses, años, idiomas, enlaces públicos, notas y totales antes de cargarlos. Un enlace general al anuncio no acredita por sí solo la procedencia de un testimonio.

## Migración y recuperación

Para desarrollo local, usar un checkout aislado y `npm run db:migrate:local`. En la base anterior comprobar primero el número de reseñas y traducciones, sus identificadores, orden y visibilidad. Repetir después de aplicar 0007, comprobar las relaciones y verificar que la plataforma antigua quedó nula.

**Procedimiento futuro para producción, sin ejecutar en CB-03.**

1. Confirmar autorización, cuenta, entorno y binding `DB`. Resolver el identificador de producción marcado como `[placeholder]` en `wrangler.jsonc` con el responsable de la infraestructura. No usar el identificador de preview.
2. Ensayar en una copia aislada. Pausar cambios editoriales y restringir la portada durante la transición para impedir que el código previo exponga nombres. Registrar el punto de recuperación y exportar una copia protegida fuera del repositorio. Verificar la restauración en una base aislada.
3. Revisar las migraciones pendientes y detenerse si no corresponden a la versión prevista. Aplicar 0007 antes de activar el código nuevo. Los siguientes comandos son una referencia para el operador autorizado desde la raíz del proyecto.

   ```sh
   npx wrangler d1 export DB --remote --env production --output "$DIRECTORIO_PRIVADO/casa-antes-cb03.sql"
   npx wrangler d1 migrations list DB --remote --env production
   npx wrangler d1 migrations apply DB --remote --env production
   ```

4. Comprobar integridad y datos como en local. Verificar en la nueva versión la privacidad del HTML y la hidratación, los enlaces y la cola **Por confirmar** antes de reabrir el acceso.
5. Si falla la aplicación, mantener la portada restringida y corregir hacia delante conservando las columnas aditivas. No reactivar el carrusel antiguo con nombres. Si hay pérdida de datos, congelar escrituras, preservar el estado actual y restaurar la copia verificada en otra base. Conciliar los cambios posteriores, incluidas operaciones ajenas a reseñas, antes de autorizar un cambio de binding. Nunca eliminar tablas para deshacer 0007.
