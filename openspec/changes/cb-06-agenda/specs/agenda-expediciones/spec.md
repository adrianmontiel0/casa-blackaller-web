## ADDED Requirements

### Requirement: Agenda pública por temporada

El sitio SHALL presentar en los cuatro idiomas la proyección comercial visible de cada paquete activo, con el orden editorial del panel y las salidas cronológicas de cada temporada.

#### Scenario: Anuncios iniciales de Tierra
- **WHEN** se consulta Tierra con la configuración inicial de 0008
- **THEN** Sierra y Volcán anuncian próxima apertura sin año, y Pinturas rupestres presenta 2027 con fechas por confirmar

#### Scenario: Salidas publicadas
- **WHEN** una temporada contiene salidas agotadas y disponibles
- **THEN** ambas muestran estado y fecha, solo las que admiten solicitudes tienen acción de selección y solo la tarifa autorizada llega al navegador

#### Scenario: Catálogo incompleto
- **WHEN** falta una foto o una temporada o el mundo no tiene paquetes activos
- **THEN** se omite el contenido ausente y se conserva la consulta genérica sin inventar disponibilidad

### Requirement: Selección explícita

El formulario SHALL reflejar la clave estable y la salida elegida, conservando los datos de contacto al cambiar de selección.

#### Scenario: Cambio de temporada
- **WHEN** el visitante solicita otra fecha de una temporada diferente
- **THEN** el resumen y el identificador de envío corresponden únicamente a esa fecha

#### Scenario: Cambio de paquete
- **WHEN** el visitante cambia de paquete o quita la salida
- **THEN** desaparece el resumen y se recuperan los campos del flujo genérico

### Requirement: Validación independiente de actividades

El servidor SHALL comprobar mundo, paquete, estado, fechas y cupo a partir de D1 y guardar la solicitud sin descontar plazas ni confirmar una venta.

#### Scenario: Actividad de un día y casa ocupada
- **WHEN** una persona solicita una actividad disponible de un día con la propiedad ocupada
- **THEN** se guarda la misma fecha como inicio y fin y el identificador de la salida sin consultar la ocupación de la casa

#### Scenario: Cambio de disponibilidad
- **WHEN** la salida ya no admite solicitudes o el grupo supera las plazas restantes al guardar
- **THEN** se rechaza el envío, se conserva el contacto y se actualiza la agenda sin sustituir la selección

#### Scenario: Estancia
- **WHEN** la solicitud de alojamiento comprende noches bloqueadas o tiene entrada y salida iguales
- **THEN** se siguen aplicando las restricciones del alojamiento

#### Scenario: Comunicación
- **WHEN** se registra una solicitud programada
- **THEN** el agradecimiento, las notificaciones y el detalle del panel identifican la actividad sin publicar importes privados
