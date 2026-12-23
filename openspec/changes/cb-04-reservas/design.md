## Solicitud directa

La portada conserva `#reservar`, el enlace `data-ver-reservar` y el mensaje «Confirmamos disponibilidad personalmente. Cuéntanos tus fechas y te respondemos con todo lo necesario.». En la página completa se pide al visitante indicar cuándo quiere venir y cuántas personas lo acompañan.

`InquiryForm` mantiene los orígenes `inicio` y `reservar`. Una propuesta vigente conserva su precarga, su identificador y el origen `propuesta`. El calendario orienta al visitante. La salida queda fuera de las noches ocupadas. El servidor vuelve a comprobar los bloqueos antes de registrar la solicitud en D1 y tramitar las notificaciones. Una solicitud recibida queda pendiente de respuesta personal.

## Consultas externas y privacidad

`cargarDatosPublicos` entrega las URL de anuncios de CB-03. Las consultas se abren en una pestaña nueva, sin enviar la página de procedencia, las fechas, el identificador de propuesta ni los datos del formulario. No hay un formato de fechas confirmado para ambos destinos. Los enlaces de reseñas y los calendarios privados tienen otros usos y quedan fuera de estas consultas.

La dirección que recibe avisos y el teléfono para comprobantes de pago no acreditan autorización para contacto público. Julián debe confirmar los canales comerciales que desee publicar.

## Guía para Julián

1. En el entorno de pruebas, abre **Airbnb y VRBO** en el panel. Comprueba en una ventana privada que cada enlace público corresponde a Casa Blackaller. Guarda la dirección directa del alojamiento en su plataforma y deja vacío cualquier anuncio pendiente de verificar.
2. Abre `/es/#reservar` y `/es/reservar`. Comprueba el mensaje personal y que solo aparecen los anuncios configurados. Verifica también el enlace desde La Casa.
3. Escribe datos ficticios y selecciona fechas. Abre cada anuncio, comprueba el alojamiento y vuelve a la pestaña inicial. Deben conservarse los datos.
4. En una prueba local con correo simulado, intenta seleccionar noches ocupadas. Después elige fechas libres y envía una solicitud. Comprueba el agradecimiento y una sola entrada nueva en `/panel`. Verifica fechas, número de huéspedes y origen.
5. Repite el recorrido en móvil y abre una propuesta vigente para comprobar la precarga. Cambia de idioma desde el encabezado y revisa los textos en inglés, francés y alemán.
