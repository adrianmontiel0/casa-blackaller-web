# Casa Blackaller — sitio web estático

B&B boutique en Pedregal, La Paz, Baja California Sur. Concepto: **lujo silencioso**: sereno, natural, cálido.

Este sitio en HTML, CSS y JS (sin dependencias ni build) es la traducción directa del diseño aprobado en el lienzo de Claude Design. Se puede abrir `index.html` en el navegador o publicar la carpeta tal cual (GitHub Pages, Netlify, Vercel, Cloudflare Pages).

## Estructura

```
index.html                 Inicio: hero, reseñas, la casa + planta, habitaciones, galería por hora del día,
                           experiencias (agua/tierra), la mesa, cómo llegar, bitácora (Instagram), postales, reservar
experiencias-agua.html     Centro de buceo · la paleta transita de arena a azules
experiencias-tierra.html   Sierra y desierto · la paleta transita de arena a tierras
reservar.html              Formulario de solicitud + WhatsApp + Airbnb (sin precios públicos)
gracias.html               Confirmación en forma de postal; lee los datos del formulario por query string
propuesta-privada.html     Plantilla de propuesta privada con precios (noindex, fuera del menú y de robots.txt)
assets/css/styles.css      Todo el sistema visual
assets/js/main.js          Carruseles, planta interactiva, galería, contadores, menú móvil, compartir, fundidos
assets/img/                Logos (sin modificar), isotipo, textura de grano y fotos optimizadas (2000 px)
assets/video/              Aquí va hero.mp4 (ver LEEME.txt)
```

## Sistema visual

- **Base (inicio, la casa, habitaciones, galería, cómo llegar, reservar):** marfil `#F6F1EB`, arena claro `#EFE4DA`, arena `#E7D2C3` (el punto del logo), tinta `#2A2829`, ciruela de marca `#5D4A50` / `#3A2F33`.
- **Agua:** `#DCE4E3 → #B4C8CA → #2E4A53 → #22393F`.
- **Tierra:** `#E8D3BE → #D9B596 → #6E4A3A → #4A3328`.
- **Cortes:** cada `.sec` define `--c`; su `.tab` es la pestaña que encapsula la sección siguiente.
- **Tipografías (Google Fonts):** Josefin Sans (sustituto de “Minimal” del brand book), Jost (texto), Courier Prime (rótulos), Mrs Saint Delafield (firma, solo como acento). Si el cliente entrega los archivos de “Minimal” y “Beyond Infinity”, cárgalos con `@font-face`.
- **Responsive:** usa *container queries* sobre `.cb`, con cortes en 1100, 980, 760 y 560 px.

## Pendiente (todo está marcado con [corchetes] en el sitio)

1. **Video de entrada:** `assets/video/hero.mp4`.
2. **Reseñas:** 10 reseñas reales de Airbnb y la calificación real (en `index.html`, sección `#huespedes`). No inventar cifras.
3. **Planta:** sustituir el SVG ilustrativo de `#casa` por la planta del CAD del cliente y ajustar las posiciones `left/top` de los 6 puntos.
4. **Habitaciones:** nombres, descripción, capacidad, amenidades y fotos. Las fotos originales están en el Drive del cliente (carpetas `day int`, `guesthouse`); pesan más de 10 MB y deben optimizarse.
5. **Galería:** completar las 3 fotos pendientes (amanecer y mediodía).
6. **Contacto:** correo, WhatsApp (`https://wa.me/52XXXXXXXXXX`), enlace al anuncio de Airbnb y cuenta de Instagram. Buscar `#whatsapp`, `#airbnb` e `#instagram`.
7. **Cómo llegar:** tiempos de traslado desde LAP, SJD y LTO, y el mapa real (Google Maps o Mapbox con estilo arena).
8. **Experiencias:** confirmar con el cliente los nombres y contenido de los paquetes, y las fotos de Sierra de la Laguna y Tres Vírgenes.
9. **Formularios:** hoy envían por GET a `gracias.html`. Conectarlos a un servicio real (Formspree, Netlify Forms, un endpoint propio o un correo) y conservar la redirección a `gracias.html?nombre=…&llegada=…`.
10. **Idiomas ES / EN / FR / DE:** el selector es visual. Implementar con carpetas `/en/ /fr/ /de/` o con un generador estático (Astro o Eleventy) e `hreflang`.
11. **Instagram:** reemplazar las 6 fotos fijas por el feed real (embed o API).
12. **Propuestas privadas:** duplicar `propuesta-privada.html` por cliente con un nombre de archivo no adivinable (`propuesta-<slug-aleatorio>.html`).
13. **Aviso de privacidad:** crear la página y enlazarla.
14. **SEO:** `og:image` con URL absoluta cuando exista el dominio, `sitemap.xml`, favicon en varios tamaños.

## Reglas del cliente

- Sin precios públicos (solo en las propuestas privadas).
- No inventar reseñas, calificaciones, horarios, precios ni datos de contacto.
- Sin sección de “Prensa y premios”.
- Nada de glassmorphism, degradados llamativos, emojis ni iconografía genérica.
- Movimiento sutil: fundidos y transiciones de color, sin capturar el scroll.
- El logo no se modifica.
