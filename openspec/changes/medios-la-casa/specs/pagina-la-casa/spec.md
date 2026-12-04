## ADDED Requirements

### Requirement: The house as a photo tour
`/[lang]/la-casa` SHALL show, in the order of the owner's Airbnb photo tour, one section per space (each "Baño completo N" inside its "Recámara N"; balcony and terraces together): its number, title, the listing's own amenity line for that space when it has one (es, en, fr, de) and a mosaic of its photos in which no photo is cropped. Only the page's first photo SHALL load eagerly. An index of the sections SHALL link to each one (sticky beside them on wide screens, one scrollable row on phones). The page SHALL have its title, description, canonical, hreflang alternates and Open Graph image, and be listed in the sitemap in the four languages.

#### Scenario: Order
- **WHEN** a visitor opens `/es/la-casa`
- **THEN** the sections are Alberca, Patio, Sala, Cocina, Comedor, Recámara 1–4, Medio baño, Balcón y terrazas, Gimnasio, Área de lavado, Jacuzzi, Exterior, Fotos adicionales

### Requirement: Accessible lightbox
Activating a photo SHALL open a modal dialog named after its section that shows that photo, its alt text as caption and a counter "n / total"; ArrowRight/ArrowLeft and a horizontal swipe SHALL move through the section's photos, wrapping; focus SHALL stay in the dialog; Escape or "Cerrar" SHALL close it and return focus to the photo that opened it.

#### Scenario: Keyboard
- **WHEN** a keyboard user presses Enter on the first photo of "Sala", then ArrowLeft
- **THEN** the dialog shows "13 / 13", and Escape closes it with focus back on the first photo

### Requirement: Navigation
The header and menu link "La casa" SHALL open `/[lang]/la-casa` in the page language, and the home's "La casa" section SHALL link to it ("Ver toda la casa").

#### Scenario: From the home
- **WHEN** the visitor clicks "Ver toda la casa"
- **THEN** `/es/la-casa` opens
