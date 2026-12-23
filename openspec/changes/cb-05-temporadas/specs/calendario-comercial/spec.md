## ADDED Requirements

### Requirement: Identidad e historial
El sistema SHALL conservar las claves editoriales y admitir varias temporadas por paquete y varias salidas por temporada.

#### Scenario: Paquete con historial
- **WHEN** el administrador intenta borrar un paquete asociado a solicitudes o temporadas
- **THEN** el panel recibe 409 y conserva el paquete y todas sus referencias.

#### Scenario: Anuncio inicial
- **WHEN** se migra un catálogo original
- **THEN** Sierra y Volcán aparecen en el servicio como próximos y Pinturas en 2027 por confirmar, sin nuevas salidas ni precios.

### Requirement: Visibilidad y disponibilidad
El catálogo SHALL omitir fichas inactivas, borradores y filas ocultas, respetando la jerarquía.

#### Scenario: Temporada sin fechas
- **WHEN** una temporada visible carece de salidas publicables
- **THEN** mantiene su estado comercial y su lista vacía.

#### Scenario: Cupo y fechas
- **WHEN** una salida visible está agotada, cancelada, cerrada, iniciada o finalizada
- **THEN** se distingue su estado y queda excluida de las próximas solicitables.

#### Scenario: Inventario manual
- **WHEN** una salida futura se declara disponible en una temporada abierta sin conteo
- **THEN** conserva plazas desconocidas y admite consultas.

### Requirement: Precio y privacidad
El servidor SHALL validar importes enteros, moneda y modalidad y exigir autorización positiva de publicación.

#### Scenario: Precio privado
- **WHEN** se consulta la salida o el catálogo
- **THEN** la respuesta omite el objeto precio completo para importes privados o ausentes.

### Requirement: Solicitudes compatibles
El servidor SHALL validar una salida opcional contra el paquete, el mundo y el estado comercial actuales.

#### Scenario: Consulta válida
- **WHEN** una solicitud identifica una salida admisible
- **THEN** se guarda su identificador sin descontar plazas ni bloquear la propiedad.

#### Scenario: Solicitud tradicional
- **WHEN** se omite la referencia de salida
- **THEN** se conservan las reglas de alojamiento y los flujos de paquetes, propuestas y recomendaciones.

#### Scenario: Referencia inválida
- **WHEN** la salida no existe, pertenece a otra experiencia o no admite solicitudes
- **THEN** se rechaza la petición sin persistencia ni correo.
