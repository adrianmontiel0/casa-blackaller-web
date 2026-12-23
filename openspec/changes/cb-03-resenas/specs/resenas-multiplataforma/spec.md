## ADDED Requirements

### Requirement: Procedencia y privacidad
El servidor SHALL limitar la salida pública a reseñas visibles con plataforma confirmada e iniciales.

#### Scenario: Registro anterior
- **WHEN** se aplica la migración a un registro sin evidencia de origen
- **THEN** se conservan identificador, nombre privado, visibilidad, orden y traducciones
- **AND** se excluye de la portada hasta confirmar su plataforma

#### Scenario: Publicación
- **WHEN** el propietario confirma Airbnb o VRBO
- **THEN** los datos públicos incluyen iniciales y excluyen el nombre privado del HTML y de las propiedades cliente

### Requirement: Indicadores y enlaces independientes
El panel SHALL gestionar puntuación, total y enlaces de cada plataforma de forma independiente.

#### Scenario: Ambas plataformas
- **WHEN** hay información de ambas
- **THEN** se respetan las escalas sobre 5 y sobre 10 sin sumar recuentos
- **AND** solo Airbnb puede tener sellos

#### Scenario: Enlaces
- **WHEN** se muestra un testimonio
- **THEN** se usa el primer enlace público válido entre reseña, opiniones y alojamiento de la misma plataforma
- **AND** si faltan destinos válidos se omite el enlace

### Requirement: Selección editorial
La portada SHALL mantener un único carrusel ordenado, localizado y accesible.

#### Scenario: Sin testimonios
- **WHEN** no hay reseñas publicables
- **THEN** se conservan el destino #huespedes y los indicadores disponibles sin diapositivas ficticias

#### Scenario: Navegación y traducciones
- **WHEN** se publican reseñas
- **THEN** se muestra su traducción identificada o el original si falta la traducción
- **AND** con una sola reseña se omiten los controles y con varias se puede avanzar mediante teclado, botones y gesto táctil
