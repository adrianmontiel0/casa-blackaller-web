## ADDED Requirements

### Requirement: Volver arriba
The home and `/<lang>/la-casa` SHALL have a "Volver arriba" button (label from the dictionary in es, en, fr, de): 44 × 44 px, fixed 20 px from the bottom and right edges plus the safe-area insets, ivory with a 1 px ink line and an ink arrow, no shadow, gradient, blur or radius. It SHALL be hidden and out of the tab order until the hero (home) or one viewport (`/la-casa`) has been scrolled past. Activating it SHALL scroll to the top (smooth, instant under reduced motion) and move focus to the page header.

#### Scenario: Back to the top
- **WHEN** a visitor scrolled past the hero clicks "Volver arriba"
- **THEN** the page returns to `scrollY` 0, the header has focus and the button is hidden again
