## ADDED Requirements

### Requirement: Deposit stored per proposal with an additive migration
The `propuestas` table SHALL gain `anticipo_pct INTEGER NOT NULL DEFAULT 50` and `saldo_fecha TEXT` (nullable ISO date) through migration `migrations/0002_propuesta_anticipo.sql`, consisting only of two `ALTER TABLE propuestas ADD` statements. Existing rows SHALL read `anticipo_pct = 50` and `saldo_fecha = NULL` and keep every other value. Create, save and duplicate SHALL store / copy both columns.

#### Scenario: Migration on a database holding rows
- **WHEN** `tests/unit/migracion-0002.test.ts` applies 0000 and 0001 to an unmigrated D1, seeds proposals (dated, undated, inactive, confirmed) and applies 0002
- **THEN** every row keeps its previous values, each has `anticipo_pct = 50` and `saldo_fecha IS NULL`, and `PRAGMA table_info(propuestas)` lists the two columns with `anticipo_pct` `notnull = 1`, default `50`

#### Scenario: Duplicate copies the deposit
- **WHEN** a proposal with `anticipo_pct = 30` and `saldo_fecha = '2032-07-01'` is duplicated
- **THEN** the copy has `anticipo_pct = 30` and `saldo_fecha = '2032-07-01'`

### Requirement: Deposit validation and the amounts rule
`parsePropuesta` SHALL accept `anticipo_pct` as an integer 1..100 (number or numeric string); absent, `null` or `""` SHALL mean 50; a fraction or non-number SHALL be `invalid`; a value outside 1..100 SHALL be `out_of_range`. `saldo_fecha` SHALL be optional (absent / `null` / `""` → `NULL`), a calendar date otherwise (`invalid`), and SHALL be stored `NULL` when `anticipo_pct` is 100. The amounts SHALL be computed by one function `montosAnticipo(total, pct)`: anticipo = `floor((total.monto × pct + 50) / 100)` centavos (half-up), saldo = total − anticipo, same currency, used by both the panel and the public page.

#### Scenario: Rounding table
- **WHEN** `montosAnticipo` runs on `{monto: 100001, moneda: "MXN"}`
- **THEN** 50 % gives anticipo 50001 and saldo 50000; 30 % gives 30000 and 70001; 100 % gives 100001 and 0; 1 % gives 1000 and 99001

#### Scenario: Parse matrix
- **WHEN** `anticipo_pct` is absent, `"35"`, `0`, `101`, `"12.5"`
- **THEN** the results are 50, 35, `out_of_range`, `out_of_range`, `invalid`; and with `anticipo_pct: 100, saldo_fecha: "2032-07-01"` the stored `saldo_fecha` is `NULL`

### Requirement: Editorial deposit control with a live line
The proposal form SHALL show, after the total, a fieldset `[data-anticipo]` with three text buttons "30 %", "50 %", "100 %" (`aria-pressed`, in a group labelled "porcentaje de anticipo"), a numeric field `#p-anticipo_pct` labelled "anticipo (%)" holding the current percentage (default 50 for a new proposal, the stored value when editing), and an optional "fecha límite del saldo" `#p-saldo_fecha` chosen with the run-1 `FechaUnica`, hidden at 100 %. No range input, slider, icon, shadow or gradient SHALL be used. A live line `[data-anticipo-linea]` (`aria-live="polite"`) SHALL show "Anticipo $X · Saldo $Y" computed from the total with `montosAnticipo`, plus " · fecha límite del saldo <fecha>" when a date is set, "Anticipo $X · sin saldo" at 100 %, and "Anticipo {n} % del total" when no total can be computed. An invalid percentage refused by the server SHALL be shown on `#p-anticipo_pct` through the run-1 mechanism.

#### Scenario: Quick options and free percentage update the line
- **WHEN** on `/panel/propuestas/nueva` the user fills "concepto 1" "Estancia" and "monto del concepto 1" "10000"
- **THEN** the "50 %" button has `aria-pressed="true"`, `#p-anticipo_pct` has value "50" and the line reads "Anticipo $ 5,000 MXN · Saldo $ 5,000 MXN"
- **WHEN** the user clicks "30 %"
- **THEN** the line reads "Anticipo $ 3,000 MXN · Saldo $ 7,000 MXN" and `#p-anticipo_pct` has value "30"
- **WHEN** the user types "35" in `#p-anticipo_pct`
- **THEN** no quick button is pressed and the line reads "Anticipo $ 3,500 MXN · Saldo $ 6,500 MXN"
- **WHEN** the user clicks "100 %"
- **THEN** the line reads "Anticipo $ 10,000 MXN · sin saldo" and `#p-saldo_fecha` is not visible

#### Scenario: Saldo date and persistence
- **WHEN** the user sets 30 %, picks the saldo date 2032-07-01 with the calendar of `#p-saldo_fecha`, completes the proposal (2032-07-10..2032-07-13) and saves
- **THEN** the line ends with " · fecha límite del saldo" and a date of 1 July 2032, the row has `anticipo_pct = 30` and `saldo_fecha = '2032-07-01'`, and the edit page shows "30 %" pressed and `#p-saldo_fecha` "2032-07-01"

#### Scenario: Out-of-range percentage
- **WHEN** the user types "150" and saves
- **THEN** the answer is 400 with `fields.anticipo_pct = "out_of_range"`, `#p-anticipo_pct` is focused with `aria-invalid="true"` and the summary links "anticipo (%)"

#### Scenario: Editorial look
- **WHEN** the control is rendered
- **THEN** `[data-anticipo]` contains no `input[type=range]`, `svg` or `img`, the pressed button has computed `text-decoration-line` `underline` and `box-shadow` `none`

### Requirement: The public document shows the deposit to pay now and the saldo
When the proposal has a total, the document SHALL show an `anticipo` section with the percentage, the anticipo amount labelled to pay now, and — below 100 % — the saldo amount and, when set, its due date as a long date in the proposal's language. The amounts SHALL equal `montosAnticipo` of the stored total.

#### Scenario: 30 % with a due date
- **WHEN** a proposal with total 10000 MXN, `anticipo_pct = 30`, `saldo_fecha = '2032-09-01'` is opened at `/es/p/<slug>`
- **THEN** `[data-doc-seccion="anticipo"]` contains "30 %", "$ 3,000 MXN", the "a pagar ahora" text, "$ 7,000 MXN" and a long date of 1 September 2032

#### Scenario: Existing proposal reads 50 % without date
- **WHEN** a proposal seeded before the migration (no deposit set) with total 10000 MXN is opened
- **THEN** the section shows "50 %", "$ 5,000 MXN" twice and no "fecha límite" text

#### Scenario: 100 %
- **WHEN** `anticipo_pct = 100`
- **THEN** the section shows "$ 10,000 MXN" and no "saldo" label

### Requirement: Appearance approval before the item-7 and item-9 groups close
Because the appearance mode is `propose`, screenshots of the anticipo control (panel) and of the proposal document (screen at 1440 / 834 / 390 and the print PDF) SHALL be captured into `.architect-team/visual-fidelity/cb4prop/` and presented to the owner, and the corresponding task groups SHALL NOT close until the owner's approval (or the applied, re-captured changes) is recorded by the Lead.

#### Scenario: Gate recorded
- **WHEN** the panel group and the public group reach their gate tasks
- **THEN** the capture files exist under `.architect-team/visual-fidelity/cb4prop/` and the Lead's approval record names them before either group is marked complete
