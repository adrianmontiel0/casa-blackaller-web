## ADDED Requirements

### Requirement: Solicitud directa localizada
El sitio SHALL dar prioridad a la solicitud personal en español, inglés, francés y alemán.

#### Scenario: Acceso desde la portada
- **WHEN** el visitante llega a `#reservar`
- **THEN** encuentra la invitación a compartir sus fechas, el formulario de inicio y el enlace a la página completa
- **AND** ambas superficies omiten las explicaciones sobre la ausencia de precios y los contactos provisionales.

#### Scenario: Propuesta vigente
- **WHEN** se abre la página completa con una propuesta válida
- **THEN** se conservan los valores disponibles y la relación con la propuesta al enviar.

### Requirement: Consulta externa opcional
El sitio SHALL ofrecer únicamente los anuncios públicos válidos configurados en CB-03.

#### Scenario: Cero, uno o dos anuncios
- **WHEN** se configura cualquier combinación de anuncios válidos, ausentes o inválidos
- **THEN** aparece un enlace por anuncio válido y el formulario sigue operativo incluso si no aparece ninguno
- **AND** los sellos activos de Airbnb conservan su atribución.

#### Scenario: Regreso al formulario
- **WHEN** el visitante abre un anuncio
- **THEN** se anuncia la apertura en otra pestaña y la pestaña inicial conserva el formulario
- **AND** el destino no recibe datos del visitante, parámetros de propuesta ni enlaces privados.

### Requirement: Disponibilidad y envío
El servidor SHALL conservar la validación final del intervalo de noches y las excepciones de propuestas existentes.

#### Scenario: Calendario inaccesible
- **WHEN** falla la consulta de noches ocupadas
- **THEN** se comunica la necesidad de confirmar las fechas sin declarar disponibilidad.

#### Scenario: Conflicto o error recuperable
- **WHEN** aparece un bloqueo antes del envío o falla la validación
- **THEN** se explica el error y se mantienen los valores para corregir la solicitud.

#### Scenario: Envío válido
- **WHEN** el visitante envía una solicitud válida
- **THEN** se indica el progreso y se impiden envíos duplicados
- **AND** la solicitud queda registrada y se muestra el agradecimiento sin confirmar automáticamente la estancia.
