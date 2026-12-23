## 1. Diagnóstico

- [x] 1.1 Revisar entradas, disponibilidad, contactos y configuración de CB-03.
- [x] 1.2 Capturar las dos superficies antes del cambio y documentar el recorrido de validación.

## 2. Experiencia

- [x] 2.1 Priorizar la solicitud, retirar destinos provisionales y adaptar los textos en cuatro idiomas.
- [x] 2.2 Compartir los anuncios válidos y preservar los datos al consultar una plataforma.

## 3. Verificación local

- [x] 3.1 Ampliar pruebas de enlaces, privacidad, mensajes y estados del formulario.
- [x] 3.2 Ejecutar lint, pruebas, compilación y Playwright con correo simulado. Documentar resultados y límites.
- [x] 3.3 Revisar siete tamaños, conservar capturas y contrastar la entrega con el alcance.

## Resultados

Lint, TypeScript y compilación correctos. Vitest registró 964 pruebas aprobadas y 3 omitidas. Playwright aprobó 11 de 11 pruebas de estado público y 144 de 146 del conjunto general seleccionado. Las dos excepciones dependen de imágenes del hero y de la cuarta recámara que ya devolvían 404 localmente en CB-03. Se verificaron 112 combinaciones de motor, tamaño, idioma y superficie sin desbordamiento horizontal. Queda pendiente comprobar teclados virtuales en dispositivos reales.
