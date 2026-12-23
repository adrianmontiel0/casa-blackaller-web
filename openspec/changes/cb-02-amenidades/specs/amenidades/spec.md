## ADDED Requirements

### Requirement: Resumen localizado
La portada SHALL mostrar seis destacados de la casa y el acceso al inventario en los cuatro idiomas.

#### Scenario: Lectura del resumen
- **WHEN** el visitante llega a `#casa`
- **THEN** encuentra alberca, jacuzzi, fosa de buceo, terrazas, cocina equipada y gimnasio privado junto al acceso al inventario y al enlace al recorrido

### Requirement: Inventario por ubicación
El detalle SHALL agrupar el equipamiento sin duplicados y separar los espacios compartidos.

#### Scenario: Consulta del equipamiento
- **WHEN** se abre el inventario
- **THEN** aparecen seis grupos de la casa y las canchas de tenis únicamente en el grupo compartido del residencial
- **AND** la cuna corresponde a la recámara 1 y el wifi al gimnasio

### Requirement: Navegación accesible
El diálogo SHALL permitir la consulta con teclado y mantener el contexto de la portada.

#### Scenario: Abrir y cerrar
- **WHEN** se activa el botón con Enter
- **THEN** el foco entra en el diálogo con nombre accesible y se puede leer el último grupo sin desplazar el fondo
- **AND** Escape o el botón de cierre devuelven el foco al control inicial

#### Scenario: Continuar el recorrido
- **WHEN** se cierra el diálogo
- **THEN** siguen operativos el plano, las pestañas de recámaras y el enlace al recorrido de 16 secciones
