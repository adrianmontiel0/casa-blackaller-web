## ADDED Requirements

### Requirement: Transparent over the hero, ivory after it
On the home, once the header would leave the viewport, the bar SHALL be fixed at the top and stay transparent, with the hero's ivory text and white isotipo (`data-estado="sobre-foto"`), while any part of the hero is behind it; it SHALL turn ivory with charcoal text (`solido`) only once the hero's bottom edge has passed the bar's bottom edge, and turn back when scrolling up. The fixed bar SHALL keep the header's height and position in both states (no layout shift). Colours and the isotipo cross-fade SHALL transition in 0.7 s ease-in-out, with no transition under reduced motion. Pages without a hero SHALL be unchanged.

#### Scenario: Over the photo
- **WHEN** the home is scrolled halfway through the hero
- **THEN** the bar is `position: fixed`, `top: 0`, background transparent, text ivory, and the hero content has not moved

#### Scenario: After the hero
- **WHEN** the hero's bottom edge reaches the viewport top
- **THEN** the bar is ivory `#F6F1EB` with a 1 px line and charcoal text, at the same height

### Requirement: Contrast over the photo
Every header text item SHALL keep a WCAG ratio of at least 4.5 on its worst pixel while the bar is transparent over the photo, measured at a third and at two thirds of the hero at 1440 × 900 and 390 × 844.

#### Scenario: Measured
- **WHEN** `tests/e2e/header-contraste.spec.ts` runs
- **THEN** each header item's worst pixel is at least 4.5 in the `sobre-foto` state
