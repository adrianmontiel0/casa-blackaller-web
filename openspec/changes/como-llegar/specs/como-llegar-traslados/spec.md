## ADDED Requirements

### Requirement: Transfer times captured in the panel
The `ajustes` singleton SHALL hold the nullable columns `traslado_lap`, `traslado_sjd`, `traslado_lto` (migration `0005`, additive). `/panel/ajustes` "Cómo llegar", behind Access, SHALL save them through `POST /panel/ajustes/llegada` as single-line text of at most 40 characters; an empty field SHALL be stored `NULL`. A refused save SHALL answer 400 with the field codes and write nothing.

#### Scenario: Too long refused
- **WHEN** the owner saves a 41-character time for La Paz
- **THEN** the answer is 400 with `fields.lap = "too_long"`, the field is marked invalid and nothing is written

#### Scenario: Saved
- **WHEN** the owner saves "00 min · prueba" for La Paz and leaves Los Cabos empty
- **THEN** D1 stores `traslado_lap = "00 min · prueba"` and `traslado_sjd = NULL`

### Requirement: Times on the home without placeholders
The home SHALL list the three airports (La Paz, Los Cabos, Loreto) always and show an airport's transfer time only when it is stored. It SHALL NOT show "[tiempo de traslado]" or any other placeholder for a missing time, in any language.

#### Scenario: Without times
- **WHEN** no time is stored
- **THEN** the three airports show with their codes and no `[data-traslado]` element

#### Scenario: With some times
- **WHEN** La Paz and Loreto have a time and Los Cabos has none
- **THEN** La Paz and Loreto show their times and Los Cabos shows its name and code alone
