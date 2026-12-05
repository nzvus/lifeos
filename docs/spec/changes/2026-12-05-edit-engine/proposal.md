# Change 2026-12-05-edit-engine — every edit in a tile, the clock inside it (macro session 12)

**Status:** a study (Q-390 (a), his «yc» 5 Dec; Q-389 (a) folded in). Step 1 done but for four places (the code count and the photos below); next: step 2. Nothing built before his pick on the sheet (step 5).
**Zoom:** Z2 (patterns: PAT-13 Modifica and the editors) and Z3 (kit pieces); the hours engine
(step 4) a model, Z5. **ORCA cells:** the action «modifica» on every object's attributes — which
cells, at step 2. **Premises checked:** «the nota is used mostly at the gym» — his export of 5 Dec,
counted (below); «the editors are many pieces» — the grep below (23 kit files).
**Why:** W-134 (the nota band refused 5 Dec: «sopra compare la scritta "nota", si rompe tutto lo
spazio e il design e il padding… deve essere una regola ferrea… quel glow… non ci sta per nulla»),
W-133 («unificare il comportamento, codice, design, tutto dell'orologio… troppo grosso e il design
troppo semplice… range di fasce orarie migliori… o piu probabili… un motore molto intelligente»).
**Reading list (read before each step):** BACKLOG W-123, W-124, W-126, W-127, W-128, W-129 (1)
(15), W-131, W-133, W-134, Q-387; `patterns.md` PAT-13 (Modifica), PAT-61, PAT-63; `visual.md`
VIS-60, VIS-85, VIS-86; `design.md` rules 3–6; memories no-active-motion-on-touch,
reused-piece-same-look, factors-in-existing-columns, objectform-in-page, flex-trims-unit-space.

## The steps (Q-390 (a))
1. Every editable thing in every place: counted in code (below), then photographed at 360 —
   at rest · being changed · saved — with its box measured in each state (`round-lib`).
2. His remarks on edits gathered into rules (the box never moves or grows a label; one «being
   changed» look, no glow; one save and «Annulla»; a nota's levels: an icon tile → grown).
3. The rules as one pattern in `patterns.md`, and a CI check measuring a tile before and during.
4. A sheet of 6–8 families for «being changed», each in ≥ 3 places; the clock's families; the
   hours engine (Q-389: his export per type, the science by `deep-research`, the model drawn on
   one of his days: his usual · the advised · what the day holds · now).
5. His pick → one kit engine (`Editable` and its editors), every place moved to it.

## Step 1, the code count (5 Dec; grep of `packages/kit/src` and `src`, tests and gallery out)
Kit pieces that take input, by the kind of editor (23 files):
| Editor | Kit pieces | Seen on a current page (rule 12) |
|---|---|---|
| a number on its tile | `MisuraNumber` (`k-misnum`), `FactRow` | Oggi: a voce's numbers (#412) |
| yes/no, a choice | `FactRow` `ChoiceHold`, `ChoiceList`, `IngredientTable` | Oggi: pesata (W-124) |
| a text (a name, the nota) | `InPlace`, `InfoTile` `edit`, `MergeInPlace`, `HoldHead`, `ListHead` | Oggi nota (refused), Elenco names |
| a count −/+ | `Stepper` in `Dock`, `PlanBox`, `KinRows`, `LiveRun`, `Recurrence`, `Field` | dock water/passi, porzioni, the gym |
| a time | `ClockPicker`, `TimeInput` (in `Field`), `ChartHead` `parts` | the rail, the night's ends, forms |
| an amount in a list | `IngredientTable`, `Composer`, `VariantRow` | Elenco pasto, Oggi riga |
| a code | `BarcodeBand` | Elenco cibo |
| a form field | `Field` (input, select, stepper, time) | sheets and old pages (`ObjectForm`) |
App files still with their own `<input>`/`<select>`: `profilo/page.tsx`, `TrackerForm`, `EntrySheet`,
`Composer` (food), `MealWhen`, `FoodForm`, `MovementForm`, `ActivitySheet`, `BarcodeBox`,
`WeightsForm`, `AuthForm`, `FromV1`, `doppioni/page.tsx`, `LinePicks` — most on obsolete pages.
## Step 1, the photos (5 Dec; local preview account at 360, `LIFEOS/review/2026-12-05/edits/`: `edits.mjs`, `gym.mjs`, `run.txt`, `sheet-1.png`, `sheet-2.png`)
Each editor at rest and being changed (saved too where a tap saves), its box and field measured:
| # | Editor, place | Being changed | Box | Moves |
|---|---|---|---|---|
| A | number held: Oggi pesata «Peso» | a field in the tile, 1 px inset ring, radius 8 | 0 | no |
| B | yes/no tapped: pesata «A digiuno» | none: flips and saves at once (voto 41 → 60) | 0 | no |
| C | text: pesata «Nota» | a «Nota» label above, a field with a 2 px outline (the glow W-134 refused), 12 → 16 px | +45 | yes |
| D | time: sonno «a letto» | the clock opens in the rail, away from the tile; the page scrolls | 0 | yes, the page |
| E | score held: sonno «Qualità 4/5» | as A, the «/5» gone while typing | 0 | no |
| F | count held: the dock's «Passi» | the chip turns into «Passi [0]», the field empty, its rim lit | 0 | no |
| G | portions tapped: a pasto's «× 1» | «− 1 +» in the same tile | 0 | no |
| H | number held: Elenco cibo «Di solito» | as A | 0 | no |
| I | list held: cibo «Gruppo» (> 4) | a native drop-down in the tile, 2 px outline; the row scrolls by itself | +5 | yes, the row |
| J | stato tapped: cibo «Lessato» | a pick, not an edit: a band of words appears above | +65 | yes |
| K | code: cibo «Codice a barre» | an input with a 2 px outline | 0 | no |
| L | gym stepper: a serie's «9» tapped | lit («on»), typing does nothing (a hold types); the page jumps 55 px | 0 | yes, the page |
**What it says:** five looks for «being changed» (1 px inset ring A E H · 2 px outline C I K · lit rim F ·
«on» L · none B G); four places where something moves (C, D, I, L); one adds a word (C). Saved
photographed only where a tap saves (B, J). **Not reached:** a name (`HoldHead`, Elenco), a riga's
amount (`IngredientTable`), the dock's «Modifica», the rail's clock on a voce (D's clock).

**His use, export of 5 Dec:** 24 of 1,326 voci have a nota (10 esercizi, 8 sessioni, 2 passi,
2 movimenti, 2 diari).
