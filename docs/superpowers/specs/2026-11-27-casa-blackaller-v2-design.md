# Casa Blackaller v2 — diseño corto (aprobado 2026-11-27)

**Intención:** migrar el sitio estático aprobado a Next.js en Cloudflare Workers con paridad visual, cuatro idiomas, formularios reales (Turnstile + D1 + Resend), panel privado con Cloudflare Access y propuestas privadas con precios. Fuente: `requirements/` (R01–R08, 00-contexto).

**Metas:** R01–R08 con sus criterios de aceptación. **No metas:** contenido real del cliente (video, reseñas, CAD, fotos, contacto: quedan `[placeholder]`), despliegue a la cuenta real de Cloudflare. **Anti-metas:** cualquier cambio visual no pedido; precios públicos; datos inventados (principios P-01..P-07).

**Enfoques considerados:**
1. *Elegido:* Next.js App Router `app/[lang]`, `styles.css` global sin cambios, interacciones de `main.js` como componentes cliente, `middleware` para `/` → idioma por `Accept-Language`, Drizzle sobre D1, un endpoint `POST /api/solicitud`, panel y sus acciones bajo `/panel` (cubierto por Access).
2. *Rechazado:* rewrites sin prefijo para español (patrón de tribumarina) — R02 exige `/es/`.
3. *Rechazado:* mantener HTML estático + Pages Functions — R05–R07 requieren servidor y panel.

**Decidido con el usuario:** ver `docs/INTERACTION_INTUITION_MAP.md` (confirmed 2026-11-27): Turnstile invisible, botón deshabilitado sin cambiar texto, error general en línea, honeypot 200 con id falso, id de solicitud no adivinable, Compartir comparte el inicio, postal conserva correo/teléfono, "Confirmar propuesta" → `/[lang]/reservar?propuesta=<slug>` prellenado, defaults del panel y del formulario de propuestas.

**Para el constructor:** nombres de variables, verificación de JWT de Access, CSP, forma de la capa Drizzle y harness de pruebas (OQ del INTEGRATION_MAP), con Reuse Decisions en `design.md`.

**Orden:** un change de OpenSpec, grupos R01 → R02/R04 → R03 → R05 → R06 → R07 → R08.
