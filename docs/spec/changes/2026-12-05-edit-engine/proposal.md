# Change 2026-12-05-edit-engine — every edit in a tile, the clock inside it (macro session 12)

**Status:** a study (Q-390 (a), his «yc» 5 Dec; Q-389 (a) folded in). Step 1 half done (the code
count below); next: the photos. Nothing built before his pick on the sheet (step 5).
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
**His use, export of 5 Dec:** 24 of 1,326 voci have a nota (10 esercizi, 8 sessioni, 2 passi,
2 movimenti, 2 diari).
