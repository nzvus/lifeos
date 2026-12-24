# Change 2026-12-05-edit-engine — every edit in a tile, the clock inside it (macro session 12)

**Status:** a study (Q-390 (a), his «yc» 5 Dec; Q-389 (a) folded in). The plan revised 5 Dec; steps 1–3 done (below, `delta.md`, `e2e/edit.spec.ts`); step 4a picked 5 Dec: Q-391 (B), Q-392 (a), Q-393 (a) by his «yc»; its second sheet drawn, his word due (Q-394, Q-395). Nothing built before his pick on a sheet (step 5).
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

## The plan, revised 5 Dec (his «revisiona il piano, aggiustalo, miglioralo, e eseguilo»)
What the first plan (Q-390 (a)) lacked, each found while doing step 1:
- **The gesture was not in it.** PAT-13's row says «taps a value»; the kit types on a long press in
  7 pieces (`useHold`: `MisuraNumber`, `FactRow`, `HoldHead`, `VariantRow`, `MacroRings`, `Stepper`, `Dock`;
  his «yc» on §241 (e), 23 Nov) and on a tap in the others (the nota, a riga's amount, the barcode, a time, a choice); W-123: «se tocco troppo non mi fa
  modificare, se tocco troppo poco mi clicca e basta… incomprensibile». A family is now a whole
  way to edit — the mark at rest, the gesture, the look while changing, the save — never a look alone.
- **Step 4 held three studies in one line.** Split: 4a the edit families, 4b the clock, 4c the hours
  engine (a model: its own export count, sources, drawing). His pick closes each; 4c never blocks 4a.
- **The marks at rest were not counted** (W-126 asked «vedere come si applicano ovunque»): step 1 now counts them.
- **No way to know when «every place moved» is true.** The check of step 3 lists today's offenders
  in a baseline that only shrinks; step 5 is done when it is empty.
- **Left out on purpose:** the 14 app files with their own `<input>` (obsolete pages, PRD-55: redone
  whole, then on the engine); the toasts' own design (W-130) and the «cos'è» tiles (W-131): their study.
The steps:
1. **Count and photograph** (done, below): every editor in code, then at 360 at rest · being changed · saved, box and field measured.
2. **His words into rules** (done, below), each rule with the words it rests on and what breaks it today.
3. **The rules as a pattern** (`delta.md`) **and a check** (`e2e/edit.spec.ts`: every editor of the `/kit`
   gallery driven, its tile and box measured before and during; today's offenders in a baseline).
4. **The sheets, his pick after each:** (a) 6–8 edit families, each a whole way (mark · gesture ·
   changing · save), drawn with the real kit in ≥ 3 places (a pesata's tiles, a cibo's facts, the gym's
   serie, the nota); (b) the clock's families in ≥ 3 places (a night's ends, the rail, the gym's pausa);
   (c) the hours engine: his export per type, the science by `deep-research`, the model drawn on one of his days.
5. **Build** after his pick: kit `Editable` and its editors, places moved slice by slice, the baseline of step 3 to empty.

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
## Step 1, the photos (5 Dec; local preview account at 360, `LIFEOS/review/2026-12-05/edits/`: `edits.mjs`, `edits2.mjs`…`edits4.mjs`, `gym.mjs`, logs `run*.txt`, `sheet-1.png`, `sheet-2.png`)
Each editor at rest and being changed, its box and field measured; every save undone, values read back:
| # | Editor, place | Gesture | Being changed | Box | Moves |
|---|---|---|---|---|---|
| A | number: Oggi pesata «Peso» | hold | a field the number's size, 1 px inset ring | 0 | no |
| B | yes/no: pesata «A digiuno» | tap | none: flips and saves at once (voto 41 → 60) | 0 | no |
| C | text: pesata «Nota» | tap | a «Nota» label above, a field with a 2 px outline (refused, W-134), 12 → 16 px | +45 | yes |
| D | time: sonno «a letto» | tap | the clock (276 × 368) opens in the rail, not in the box; the page scrolls 446 px | 0 | yes, the page |
| E | score: sonno «Qualità 4/5» | hold | as A, «/5» gone while typing | 0 | no |
| F | count: the dock's «Passi +500» | hold | the chip turns into «Passi [0]»: the hold types the count whole (W-123), not the +500 the chip shows; its rim lit | 0 | no |
| G | portions: a pasto's «× 1» | tap | «− 1 +» in the same tile | 0 | no |
| H | number: Elenco cibo «Di solito» | hold | as A; saved it reads «Di solito · tuo 4 ml» | 0 | no |
| I | list: cibo «Gruppo» (> 4) | hold | a native drop-down in the tile, 2 px outline; its row scrolls by itself | +5 | yes, the row |
| J | stato: cibo «Lessato» | tap | a pick (a lens on the box), not an edit: a band of words opens above | +65 | yes |
| K | code: cibo «Codice a barre» | tap | an input, 2 px outline | 0 | no |
| L | gym stepper: a serie's «9» | a tap shows its «cos'è», a hold types (`LiveRun`; the hold not driven) | on the tap: lit («on»), the page jumps 55 px | 0 | yes, the page |
| N | name: Elenco cibo's head | hold | a field 202 × 36 in the 60 px head, a green glow around it | 0 | no |
| O | amount: a pasto's riga «30 g» | tap | a field the amount's size (56 × 40), no ring, no outline: nothing says it is open | 0 | no |
| P | the dock's «Modifica» | tap | the dock grows upward 49 → 110 px, its chips with − / + | +61 | yes, up |
| Q | time: a voce's rail | tap | the same clock under the voce; the page scrolls 138 px | — | yes, the page |
**The mark at rest** (W-126), counted with every box open: the dashed line is one rule (`.k-misnum`,
`kit.css`) on 4 pieces (`MisuraNumber`, `FactRow` ×2, `ChartHead`) — a pesata 9, a night 3, a cibo 6;
the other editors have **no mark**: the steppers (1 in creatina, caffè, a pasto; 2 in the water), the
nota, a riga's amount, a name, the dock's chips, the rail.
**The saves:** A ««Peso» salvato · Annulla», C ««Nota» salvata · Annulla», H «Salvato · Annulla» — three
wordings; «Annulla» put each back (read after: 76,3 kg, «Nota: —», 275 ml; B «no», J none pressed).
**What it says:** six looks for «being changed» (inset ring A E H · 2 px outline C I K · glow N ·
lit rim F · «on» L · nothing O B G); two gestures with no sign of which (hold: A E F H I L N; tap:
B C D G K O P Q); seven places where something moves (C D I J L P Q); one adds a word (C).
**Not driven:** `VariantRow`'s rename and `MacroRings`' hold (same `useHold` + `MisuraNumber` as A, N).
**A slip of this step:** resuming the local 28 Nov Push to reach L stamped its end at today; put back to
58 min in the local database (the second is approximate). His data never touched.

## Step 2, his words into rules (5 Dec)
| # | Rule | His words | Broken today by |
|---|---|---|---|
| R1 | **Nothing moves**: the tile, its box and the page keep their place and size while a value is changed | W-134 «si rompe tutto lo spazio e il design e il padding… non va mai bene quando si interagisce… regola ferrea»; 4 Dec «Orribile, questa cosa non dovrebbe mai accadere» (a field that grew, W-92) | C +45 · I +5 and its row · D, Q the page (the clock) · P +61 · L's «cos'è» 55 px |
| R2 | **No word appears**: the field is the value's own place, with no new label | W-134 «sopra compare la scritta "nota"» | C |
| R3 | **One look for «being changed»**, the tile's own, never a glow | W-134 «orribile quel glow… non ci sta per nulla col design della tile… regola di uniformità e conformità» | six looks; the glow on C and N |
| R4 | **One mark for «you can change this»**, not the dashed line | W-126 «la linea tratteggiata sotto… è orribile… rompe tutti i design»; «vari tipi di design e vedere come si applicano ovunque» | 4 pieces dashed, the rest unmarked |
| R5 | **Up to four states: a tap goes to the next; more: a list** — and the list is not the native drop-down | W-124 «se tocchi la tile si cambia lo stato… se ce ne sono più di quattro, fai una tendina»; W-128 «le tendine anche vanno cambiate in tutta l'app, rompono molto vari design» | I (the native `select`) |
| R6 | **One gesture he can tell**: what a touch does is visible before it | W-123 «se tocco troppo non mi fa modificare, se tocco troppo poco mi clicca e basta… incomprensibile» | hold in 7 pieces, a tap in the others, no sign which; F shows +500 and types the total |
| R7 | **One save**: leaving or Enter saves, Esc puts back, one toast «… salvato · Annulla» | PAT-13, PAT-21; his §311 «si deve poter cambiare qualsiasi tile che apporta un dato» | three wordings |
| R8 | **Every setting gets back its advised value simply** | W-129 (14) «un modo semplice e intuitivo per ripristinare i valori consigliati»; VIS-86 «↺» | only `Field` has «↺» |
| R9 | **The nota in levels**: at rest a small icon tile beside «?» and the bin, on many types; touched, it grows in place to type | W-134 «una piccola tile con icona vicino punto interrogativo e cestino… se la tocchi si estende in una tile in cui scrivi in place» | C (a band, always there) |
| R10 | **One clock, smaller and richer**, the same piece and code everywhere, with the hours that suit that voce | W-133 «unificare il comportamento, codice, design, tutto dell'orologio… troppo grosso e il design troppo semplice… range di fasce orarie migliori… o piu probabili» | D, Q: 276 × 368, far from the value |
| R11 | **A press never moves or lights a tile on touch** (kept) | his §211 (memory no-active-motion-on-touch) | — |
**R1 and R9 pull apart** («nothing moves» · the nota «si estende»): read together as — a *value* is
changed inside its own box; only a thing opened *to write* (the nota, a list of choices, the clock)
may take room, and then as a tile of the row's own grid that pushes nothing above it and scrolls
nothing. Each family of step 4a shows how; his pick settles it.
**Step 3, the check** (5 Dec): `e2e/edit.spec.ts` opens each of the gallery's 11 editors (a hold by
`contextmenu`, a tap by a click) at 390 and 320 and fails on a box or row that changes height, a
row or page that scrolls, a new word. Measured: 3 cases a width, all three known from step 1 (the
nota +50, «Gruppo» +5, a name +2); with the nota's line taken out of the baseline the run fails on
it; the whole suite 18 passed. The nota had no gallery entry: added (`#nota`, no photo until his
pick). It cannot see: the clock (it opens outside its tile), the dock's «Modifica», R3 (the look).
**R6 is open** (hold, by his «yc» on §241 (e), against his W-123): each family of 4a carries its
gesture, so the pick settles it too — no separate question.

**His use, export of 5 Dec:** 24 of 1,326 voci have a nota (10 esercizi, 8 sessioni, 2 passi,
2 movimenti, 2 diari).

## Step 4a, the edit families (5 Dec; `LIFEOS/review/2026-12-05/families/`: `families.mjs`, `page.py`, `index.html`, `measures-360.txt`, `measures-320.txt`)
**Read for it:** this proposal, `delta.md`; BACKLOG W-123, W-124, W-126…W-129, W-131, W-133, W-134; `patterns.md`,
`visual.md`, `product.md` whole; `design.md`; `kit.css` (`.k-misnum`, `.k-misin.fit`, `.k-fact`, `.k-fact.on`,
`StepEnds`, `.k-hold`); step 1's scripts. Not read: `model.md` (4a holds no model; 4c will).
**Lines it rests on:** R1–R9 above; design.md 3 «one sheet of 6–8 different families, each named after its
source… drawn in ≥ 3 of its places, at the kit's own sizes»; W-124 «se tocchi la tile si cambia lo stato»;
W-123 «se tocco troppo non mi fa modificare»; W-134 «una piccola tile con icona vicino punto interrogativo e
cestino… se la tocchi si estende in una tile in cui scrivi in place».
**Drawn** on the real pages (his 28 Nov pesata and colazione, the Elenco's Cipolla) at 360 and 320, by CSS and
appended tiles only, the number typed in the app's real field and cancelled; nothing saved, no code changed.
| | Family | Its source | Mark at rest | Gesture | While changing | Weakness (seen or measured) |
|---|---|---|---|---|---|---|
| A | Il campo | kit `Field` (VIS-86) | a dark well around the value | tap | the well's 1 px ink rim | the ink rim is already «its cos'è is open» (`.k-fact.on`); nine wells heavy |
| B | La cella | a spreadsheet's cell | a 9 px corner in the tile's colour | tap | the tile's edge, 2 px inset, its colour | the corner is quiet on a faint tile |
| C | Il chip | VIS-85 «chips ink when on» | a 1 px outline in the tile's colour | tap | the tile turns ink, text dark | nine outlines; the drawing hidden while typing |
| D | La tile accesa | W-125 A, PAT-105's picked misura | the value in the tile's colour | tap | the tile lit in its colour, the number bold | colour alone (VIS-20), numbers not ink (VIS-03); 4.3:1 on the pesata's tile (measured on the photo; the kit asks 4.5) |
| E | La matita | the phones' «edit» pencil | a 9 px pencil in the corner | tap | today's rim, the pencil a green tick | the pencil is 2 px over the label on 7 of the pesata's 9 tiles (label ends 10 px from the edge, measured) |
| F | Modifica | the dock's «Modifica» (PAT-99) | none; a pencil key in the actions row | the key, then tap | wells (as A) while the key is on | two taps; five keys: a written nota has no room for its words at 360 |
| G | Il passo | kit `StepEnds` (W-48) | − and + as the ends of every number tile | tap an end, or the number | `StepEnds`' 2 px line under the number | +32 px a number tile (about 2.3 tiles in view, not 3.4); a choice has no mark |
**The same in every family** (so the pick is only the look): the dashed line gone (R4); a tap, the hold gone
(R6; F: its key first) — a tile's «cos'è» then needs another door, W-131's study; ≤ 4 states a tap (R5, built);
leaving or Enter saves, one toast (R7). **The nota** (R9, R1): a key in the actions row beside «?» and the bin
(empty: faint; written: the key grows along the row with its words); tapped, the row itself is the field —
36 px, the row's own height. **A list of more than four** (R5, R1): the facts row becomes the choices, the open
tile pinned at its left (opaque), the choices sliding under it, the one on marked with the family's look.
**Measured** (`measures-*.txt`): box height and each row's top before and during — Peso typed, the nota
written, the nota typed, porzioni open, «Gruppo» open: 0 px in every family at both widths (38 lines a width);
today's drop-down +5 px. `round-lib`'s findings are the drawn pieces' own (a choice tile has no label, an
appended key no `.k-glyph`): expected of a drawing, gone with real kit pieces.
**Critic pass** (design.md 6, on the 360 and 320 sheets): (1) the written nota shows ~13 letters at 360 and 4
at 320 («bila») — at the build it rolls (VIS-10) and the three keys beside it go to 44 px; if he wants the
words whole at rest, Q-392 (b); (2) porzioni open pushes its row's keys sideways (the bin leaves the view) in
every family — today's own behaviour, a row that scrolls, not the box; fixed at the build by `StepEnds` taking
the «× 1» key's own width; (3) fixed: the box photographed under the page's sticky band; (4) fixed: the
pinned «Gruppo» tile see-through over the choices, and the row's edge fade over it; (5) fixed: the nota's
field centred, and 12 px taller (a rule of mine wrapped it).
**Not drawn** (drawn with the picked family before any build, one small sheet): the gym's serie — opening a
live sessione locally rewrites its end (step 1's slip); the dock's chips; a name (N); «↺» (R8). The clock: 4b.
**Follows:** PAT-13 (in place), PRD-11, PRD-29, VIS-109, VIS-111, rule 05, R1–R9. **Asks to change:** PAT-13's
«held» for a number and a long list (→ a tap); VIS-85 «else drop-down» (→ the row of choices); PAT-108's nota
«a band» (→ a key); D alone would also change VIS-03.
**Claude's pick: B** — the only mark that touches neither the text nor the tile's width nor its drawing, the
same on a drawn tile, a plain one and a stepper; while changing it is the tile's own edge in the tile's own
colour (R3 «il design della tile»), and it takes no look that already means something (A, E, F reuse the
«cos'è» rim). Second: D's lit tile as the changing look on B's mark, if he wants it louder.

## Step 4a, his pick and the second sheet (5 Dec; `LIFEOS/review/2026-12-05/families2/`: `second.mjs`, `page.py`, `index.html`, `measures-*.txt`)
**His «yc», 5 Dec** on the three questions shown with their picks: Q-391 (B) La cella, Q-392 (a), Q-393 (a) —
written as PAT-13's addition in `delta.md`. It covers what the first sheet drew (design.md 3); what it left
out is drawn here with B, on the Elenco's Cipolla and his 28 Nov, 360 and 320:
- **«↺» (R8)** → Q-394: (a) the tile's name line reads «↺ 3,6 g» while the value is changed · (b) the emptied
  field shows the advised value faint. Box 683 → 683, tile 86 → 86 px in both (the width locked, as the build must).
- **A name (R6)** → Q-395: a head's tap opens its box (PAT-12), so (a) the name keeps its hold, or (b) a pencil
  key in the open box's actions row (four keys 71 px at 360, 61 at 320); the field has the tile's own edge, no
  rim of its own (today: a 1 px 60 % inset rim, measured), box 56 → 56.
- **The dock's passi** (decided under W-123, shown only): the chip adds, a count tile with the corner types the
  total (53 × 32 drawn, touched at 44); the dock 49 → 49. Built with Q-385 (a)'s redo. Seen: at 320 the water's
  chip leaves the view until the row is slid.
**Found:** a tap on a number's tile does nothing today (the pesata's Peso: no text changes, box 264 → 264), so
R6's tap takes nothing away there; a choice keeps its «cos'è» on the hold (W-124); the gym's serie swaps (a tap
types, the «cos'è» moves: W-131's study). **Not drawn:** the gym's serie — the stepper of the first sheet's
porzioni; photographed on a local sessione made for it when its slice is built, shown before it merges.
**Critic pass:** (1) (a)'s «↺» hides the tile's name while typing — named in Q-394; (2) fixed: the name's edge
drawn square over the voto chip; (3) fixed: the dock's count tile took the chip's «on» look; (4) the held
name's text starts at the field's edge, its first letter cut at 320 — today's own, fixed at the build by the
field's padding; (5) a tile whose width was not locked shrank 86 → 52 px with «↺» — the build locks it (R1).

## Step 4a, his W-136 on the second sheet (5 Dec; `families2/third.mjs`, `probe3.mjs`, `measures-c-*.txt`)
His words whole: BACKLOG W-136. (1) **«↺» in the tile's lower left corner** — drawn as Q-394 (c) on the Cipolla
(«Di solito · tuo», NOVA): tiles 40 px high with and without it, the mark ends 14 px from the left, the
narrowest value starts at 21; its quarter of a 48 px tile is 24 × 20 (PRD-12 asks 44; he accepts it). It is at
rest, so it is also VIS-86's «edited by him» mark. Claude's pick moves from (a) to (c). (2) **The pencil key
refused** («fuorviante»). His way — a tap on the name changes it, a tap on the icon goes to the Elenco — met
what the head is today: in the Elenco an open box's head is the name alone and its tap closes the box; on the
day a pasto's open name is already the Elenco's link (PAT-104). Asked back as Q-395 (a) the hold for the name
alone · (c) his, with a place to close. (3) **Preferiti:** a rule today (the star), no act on the icon; his
own choice per thing is W-80 (food-data task 3c, not built) — as a tile of at most three states, tapped
(W-124), never a pop-up (rule 05).


## His 5 Dec, on a riga's marca and confezione (chat, a crop of a pasto's riga on Oggi with its list open)
His words, whole: «la modifica della marca e confezione è ancora vecchia?» **Checked:** yes — the list under
the riga («Nessuna marca · Lidl · Lidl · 500 g») is the kit `ChoiceList` of before the study (`EntryRow.tsx`
177, «product|pack»). Its new form is decided, not built: R5 in `delta.md` (Q-393 (a): a choice of more than
four, tapped, turns its own row into the row of choices; no list pushed under it), step 5 (task 7). No new
question.

## Step 5 slice 1, built (5 Dec; `LIFEOS/review/2026-12-05/cella/`: `built.mjs`, `measures-360.txt`, `measures-320.txt`)
**Decided step** (Q-391 (B), his «yc»): read `delta.md`, this proposal's plan and step 4a, W-134, W-136, PAT-13,
`FactRow.tsx`, `MisuraNumber.tsx`, `hold.ts`, `kit.css` (`.k-misnum`, `.k-misin.fit`, `.k-fact`), `e2e/edit.ts`,
the sheet's `families.mjs` (B's CSS) and photos `B-1`, `B-2`.
**Built:** a fact's tile he can change is `.k-editable` (kit.css): the 9 px corner in the tile's colour (R4, the
dashed line gone there), a tap anywhere on the tile opens its field or its list (R6; `MisuraNumber` `tap`,
`ChoiceHold` `tap`), the tile's 2 px edge while it is changed and no rim on the field (R3; a refused number: the
edge tomato — the fitted field showed no refusal before). A tile with a «cos'è» that he can change gives it on
the hold (W-124's rule, now a cibo's «Gruppo» too: its tap was the «cos'è», its hold the list).
**Measured** on his 28 Nov pesata and the Elenco's Cipolla, 360 and 320: nine of nine pesata tiles marked, none
dashed; Peso tapped on its label → the field; box 263 → 263, tiles the same; «Gruppo» open: box 683 → 683
(673 at 320), its tile 58 → 147 px wide in its sideways row (the drop-down's own width, gone with R5).
`e2e/edit.spec.ts`: the drop-down's +5 px gone (the list takes its word's height), baseline 3 → 2 a width.
**Beside the sheet:** `cella/2-pesata-typing-360.png` against `families/B-2-pesata-typing-360.png` — the same
tile, edge and corner; the one difference is the nota's band, still there (R9, the next slice).
**Not in this slice:** the pieces whose tap already picks (a misura's cell, a ring) — the gym's and the cell's
«cos'è» wait for W-131's study; the dock, the stepper, an ingredient's row: each its slice.

## Step 5 slice 2, built (5 Dec; `LIFEOS/review/2026-12-05/cella/`: `nota.mjs`, `measures-nota-360.txt`, `measures-nota-320.txt`)
**Decided step** (Q-392 (a), his «yc»; R9): read `delta.md`, W-134, the sheet's photos `B-1`, `B-3`, `B-4`,
`PlanBox.tsx` `ActionRow`, `InfoTile.tsx`, `InPlace.tsx`, `EntryRow.tsx` (the nota's band), `field-save.ts`.
**Built:** `ActionRow` takes a `note` action — a key after «?» and before the bin, its icon faint while empty;
written, the key takes the row's free width with its words (cut with a fade) and the icon keys beside it are
44 px; tapped, the same row is the field (icon, words, the tile's 2 px edge), Enter or leaving saves, Esc puts
back; the day's toast «Nota salvata · Annulla» as before. The band he refused is gone: `InfoTile` `edit`,
`InPlace` `rest` and their CSS removed; a new `ui` icon `note` (icons.json, rebuilt).
**Measured** on his 28 Nov pesata: the box 263 → 223 px (the band's row gone); empty → typing → written →
emptied: 223 → 223 at 360 and 320, every row's top and height the same; keys 64 × 36 each empty, 44 · 44 ·
122 · 44 written at 360 (82 at 320: «bilancia» and a fade). `e2e/edit.spec.ts`: the nota's +50 px gone, baseline
2 → 1 a width (a name's +2 px left); the gallery's `#nota` now photographed (PAT-94).
**Beside the sheet:** `n1`, `n3`, `n2` against `families/B-1`, `B-3`, `B-4` at 360 — the same keys, order and
field. Differences: the written key is 122 px here, 196 on the sheet (the sheet's icon keys were 52, here 44
as its critic pass asked — fixed there: «the three keys beside it go to 44 px»).
**Critic pass:** (1) at 320 the written nota shows 8 letters — a tap shows it whole in the field; rolling
(VIS-10) — fixed 5 Dec night: the kit's `RollText` rolls every line cut with «…», the words now end so (my «no
rolling line» was wrong; the fade of their own read as a spill, #490's `kit-shots` red);
(2) the empty key says «nota» only by its icon — its name is in the aria-label, as «?» and the bin; (3) fixed:
the gallery sample had no ground (no family colour on its box); (4) a nota on a voce with its own page (a
pasto) is still a band to read — moved with that page's redo (PRD-55); (5) `round-lib` «one piece, two looks:
.k-btn ground» is the gallery's bare `ActionSample` against a box's keys, there before this slice.

## Step 5 slice 3, built (5 Dec night; `LIFEOS/review/2026-12-05/choices/`: `built.mjs`, `measures-360.txt`, `measures-320.txt`)
**Decided step** (Q-393 (a), his «yc»): read `delta.md` R5, «Step 4a» (the list's paragraph, critic pass 4), «His 5
Dec, on a riga's marca», W-128, `FactRow.tsx`, `ChoiceList.tsx`, `IngredientTable.tsx` 240–335, `hold.ts`,
`e2e/edit.ts`, kit.css (`.k-editable`, `.k-factsel`, `.k-kinrow`, the rows' edge fade), the sheet's
`families.mjs` (`fx-list`, `fx-open`, `fx-choice`) and photo `B-6-cibo-list-360`.
**Built:** a fact's choice of more than four, tapped, turns its own row into the choices (`FactRow` `Choices`,
kit.css `.k-facts.choosing`): its tile first, pinned at the row's left on the box's ground (`.k-factopen`, no
corner while open, its 2 px edge), every choice a tile, the one on with the same edge; a tap picks, saves and
the row comes back **where it was scrolled**; Esc, a tap on the pinned tile or outside the row: back unchanged; a
refusal turns the pinned tile's edge tomato. The row keeps its height (`--rh`) and its tiles theirs. The native
`<select>` is gone from `FactRow` and `ChoiceHold` (`.k-factsel` removed); a tile's «cos'è» stays on its hold.
**Decided by Claude** (cheap, undo = revert the lines): (1) at open the one on is in view with the choice before
it whole beside the pinned tile when both fit, else the one on beside it (the sheet scrolled by a fixed 70 px,
which left a 7 px sliver here); (2) `e2e/edit.ts`: a row's choices (`.k-choice`) are not «a word that appears»
(R2 is about hints; the drop-down's options were skipped the same way) and a row turned into its choices is not
«scrolls by itself» — height, box and page are still measured.
**Measured** on the Cipolla's «Gruppo» (18) and Lat pulldown's «Movimento» (23 and «—»), 360 and 320: box
683→683 and 695→695 at 360 (673, 695 at 320) open, after Esc, after a pick — nothing moved; the row back at its
scroll (29→29, 69→69, 0→0); a pick saved and put back; no `<select>`. `round-lib`: the open row adds one
finding, «2 looks in one row» — the edge on the pinned tile and the one on, R3's mark.
**Beside the sheet** (`c2-open-360` against `families/B-6-cibo-list-360`): the same pinned tile, edge, order and
choices' look. Differences: choices 4 px apart and as wide as their word (the sheet's drawn tiles were wider);
the choice before the one on whole, not cut (1 above).
**Critic pass:** (1) an esercizio's choices carry their examples («Tirata verticale (lat machine, trazioni)»,
204 px): at 320 the one on is cut by the row's edge — the caller's words, as the drop-down showed them; shorter
words with the examples in the «cos'è» would be a wording change, not made; (2) fixed: the open row's tiles
were 36 in a 40 px row (centred) — stretched, as at rest; (3) fixed: a long choice before the one on pushed it
out of view; (4) while the row is the choices its other tiles are not in view — as drawn on the sheet; (5) not
moved by this slice: a riga's marca and confezione (`IngredientTable` → `ChoiceList` under the riga, with its
sort keys, voti and stati) — its row form was never drawn, so it is drawn first (design.md 3), a round of its
own; `Field`, `Recurrence`, `LinePicks` and the old forms keep their `<select>` (W-128's rest).

## A riga's marca and confezione: the count, three families (5 Dec night; `LIFEOS/review/2026-12-05/marca/`: `draw.mjs`, `index.html`, `measures-360.txt`, `measures-320.txt`)
**Open step.** Read: this proposal (R1–R9, «His 5 Dec, on a riga's marca», slice 3), `patterns.md` whole, the
one-collection proposal §10–§13 (PAT-111, W-60, round 2 approved 4 Dec: the Elenco's `VariantChip` and the voto
cell), its delta PAT-111, BACKLOG W-128, W-141, W-102, `EntryRow.tsx` `brandChoice`, `IngredientTable.tsx`,
`ChoiceList.tsx`. Not read: `model.md`, `product.md` (no model or word changes here).
**Lines it rests on:** R5 «a choice of more than four… its row becomes the choices»; W-124 «se tocchi la tile si
cambia lo stato… se ce ne sono più di quattro, fai una tendina»; W-128 «le tendine anche vanno cambiate in tutta
l'app»; W-134 «si rompe tutto lo spazio… deve essere una regola ferrea» (R1); his 4 Dec «perché non usi lo stesso
codice?» (the options are the Elenco's own tiles); W-65 «impossibile… senza» (no marca is not a choice he wants).
**Counted on his 5 Dec export** (live `catalog_items`: food → product → format; a riga's choices = «Nessuna
marca» + every confezione): 121 cibi — 38 with 1 choice, 76 with 2, 7 with 3, none with more; 1 557 righe on
those cibi — 86 · 1 280 · 191; **none passes four**. So R5 as written never reaches a riga's marca, and W-124's
tap would, for 76 cibi, only swap the marca with «Nessuna marca».
**Today, measured** (his 28 Nov «Preworkout Savoiardi», 360 and 320): held, the list under the riga — the sort
band and two tiles for two choices — box +104 px; the dashed line under the marca (R4), a hold (R6).
**Drawn** on those two righe with the list's own tiles (cloned), 360 and 320; nothing saved, no code changed:
1 «Il tocco» (W-124) — the corner, a tap goes to the next and saves, 0 px; the other choice's price and voto
not seen before the tap. 2 «La riga è la scelta» (R5's form, built today on a fact) — the riga's row becomes the
choices, the name's tile pinned (112 px at most) with the edge, each choice the Elenco's tile with its price and
its voto cell, 0 px; at 360 one choice whole in view, the riga's amount and voto hidden while choosing.
3 «Una riga sotto» — the same tiles in one row under the riga, no sort band, +44 px (R1 broken, less than today).
**Not drawn:** a riga with stati (none on the local day; they are a row of today's list, PAT-113) — their door
is drawn with the pick; the composer's `LinePicks` (an obsolete page, PRD-55).
**Found:** in the Elenco a saved pasto's riga opens another, older list — plain rows, cut by the box's cap
(«Nessuna marca» half hidden, +26 px), and its marca reads «marca · confezione», on Oggi «confezione · marca»:
one piece, two looks (`elenco-0-oggi-360.png`). Fixed with the pick's build, in both places.
**Asked:** Q-409 (BACKLOG). **Claude's pick: 2** — the one way already built for a long choice, nothing moves,
and each choice shows its price and voto before it is picked.

**His words on the sheet, 5 Dec night (chat; verbatim, whole) — W-145:** «come faresti a rsolvere? preferisco sotto ma non so se farli piu sottili va bene, piu che altro per il padding, cioè ci sta anche per differenziare tra le altre cose dell'elenco ma... poi le tile di ordinamento sono quasi sempre troppo grosse.» **Answered 5 Dec:** Q-409 (c).
**Round 2, drawn 5 Dec night** (`marca/round2.mjs`, `r2-latte-*`, `measures-r2-*.txt`; the sheet's top): «sotto»
at three heights on his Latte riga, 360 and 320, no sort band (two or three choices have nothing to sort).
C1 a row 40 high — the tiles stay 30, an empty band under them, +44 px; **C2 thin, 30 px** — the height the
marca · confezione tiles already have in the Elenco (`--row-h`), 4 px above and below as every row of the box,
+34 px; C3 inset 16 px — the left edge no longer lines up, +44 px. **Claude's pick: C2**: «thin» is the approved
piece's own height, not a new size; the riga's name tile carries the 2 px edge while its row is open, which
tells whose choices they are. Not drawn: the stati's row under it (no riga with stati on the local day).
The sort keys «quasi sempre troppo grosse»: a pattern (PAT-42), its own round on every band — W-145.

## Q-409 (c) built: C2 (his «yc» on round 2, 5 Dec night; `marca/built.mjs`, `measures-built-360.txt`, `measures-built-320.txt`)
**Decided step** (Q-409 (c), C2): read the section above, `IngredientTable.tsx`, `ChoiceList.tsx`, `MealIngredients.tsx`
`brandChoice`, `EntryRow.tsx` `brandChoice`, kit.css (`.k-choicerow`, `.k-iswipe.lit`), `e2e/edit.ts`, round 2's photos.
**Built:** a riga with marche has the corner on its name's tile (R4; the dashed line and the hold gone, R6); a tap
lights the riga (as before) and shows its marca · confezione under it as **one sideways row** of the Elenco's
tiles (`ChoiceList` `row`: no sort band, no search, ordered by voto), the name's tile with the 2 px edge (R3); a
tap picks, saves and shuts the row; a second tap on the name, or Esc, shuts it; an amount typed opens nothing.
The same in the Elenco's saved pasti (`MealIngredients` now gives the day's tiles: «confezione · marca», the
marca's colour, a bare marca only where it is the riga's own, «Nessuna marca» last) — its older list is gone.
**Decided by Claude** (cheap; undo: the line): (1) the tap that lights the riga is the tap that opens its
choices — one gesture, no hold (`Row`'s `onClick`); (2) the row shuts after a pick, as a fact's row of choices;
(3) `e2e/edit.ts` measures this editor and lets it move what is below by one row at most (36 px): the one
exception to R1, his pick; (4) the Elenco's tiles carry no price and no voto — its page does not read them
(a read to add with the cleanup, named not built).
**Measured**, 360 and 320: his 28 Nov Latte riga — box +32 px open (104 before), 4 px above and below, tiles 28
high (the Elenco's own in this box; round 2 said 30), no band; a pick saved and put back; shut +0; an amount
typed +0. The Elenco's «Merluzzo al sugo…», Carote (3 choices) — +26 px (the band is capped and scrolls 6 px
inside, the row whole in view), a pick saved and put back. `round-lib`: one new finding open, «2 looks in one
row» — the tile on, the muted «Nessuna marca» and the voto cell, the approved tiles.
**Beside round 2** (`b-oggi-2-open-360` against `r2-latte-c2-sottile-360`): the same row; 28 px for 30.
**Not seen:** a riga with stati — their row is still under the tiles (`StatoTiles`, the approved piece, a second
row); no riga on the local day has them. To look at on his phone.
**Critic pass:** (1) two confezioni of «marca non indicata» are cut at 90 px («800 g · marca …», «1.250 g ·
marca…») — the size first tells them apart (Q-292's rule); (2) fixed: the Elenco's row opened under the box's
edge — it scrolls into view; (3) the corner sits on the name's tile, whose tap also lights: one tap, two
effects (decided 1); (4) the sort keys' size everywhere: W-145, its own round; (5) the composer's `LinePicks`
keeps its `<select>` (an obsolete page, PRD-55).

**His words on the built photos, 5 Dec night (chat; verbatim, whole) — W-146:** «perché non vedo sempre i voti? egli stati?» Checked and fixed in part the same night: «Nessuna marca» carries the cibo's own voto on Oggi (`readDayBrands`, `Brands` `score`); the Elenco's tiles carry their price (`brandsOf` with cents and size). Left, in BACKLOG W-146: a marca's voto in the Elenco's pasti (a read), the stati on a saved pasto's righe (a model question). Seen at 360: «Nessuna marca 62»; «800 g · marca non indicata 1,36 € · 1,70 €/kg».

## His 5 Dec night, after #494: a pasto's riga, the same in the Elenco and on the day (W-146, W-147, Q-410)
**His words** whole in BACKLOG under W-146 («perché non lo fai esattamente uguale alla timeline? dovrebbe no? unifica il
codice e i comportamenti di tutto»; «dov'è la regola che deve prendere tutto lo spazio in larghezza proporzionalmente?»).
**Decided step** (PAT-111, PAT-113 «one look everywhere», VIS-111 «A tile fills its row or fits the tiles beside it»):
read `EntryRow.tsx` `brandChoice`, `MealIngredients.tsx` `brandChoice`, `day/brands.ts`, `Library.tsx` `brandsOf`,
`ChoiceList.tsx`, kit.css `.k-choicerow`. **Slice 5:** (1) one builder of a riga's marca · confezione tiles for both
places (the two copies go); (2) the Elenco's tiles carry each marca's voto and «Nessuna marca» the cibo's (W-146's
leftover); (3) the row of choices fills its width, each tile growing by its share, still one sideways row when they
do not fit. **Open, not in this slice:** Q-410 (where a preset stato lives) and W-147 (the stato's square tile: a
round first).

## Slice 5 built: one builder, the Elenco's voti, the row filled (5 Dec night; `LIFEOS/review/2026-12-05/same/`: `same.mjs`, `measures-360.txt`, `measures-320.txt`, `measures-390.txt`)
**Built:** `features/box/marca-choice.ts` (`marcaOptions`, `marcaSorts`, `marcaPick`, `marcaOf`, its test) — the day's riga
(`EntryRow` `brandChoice`) and a saved pasto's (`MealIngredients` `brandChoice`) read it; their two copies are gone, so
the Elenco has the day's order too (by voto). On the pasti's shelf `readLibrary` judges each choice of the cibi some
pasto holds (`inMeals`, `lineScore`: no new read of the database — the refs are already there for the righe's own
voti) and sends `choiceScore` and each marca's `score`. kit.css: `.k-choices` tiles `flex: 1 0 auto`.
**Measured:** at 360 and 320, the Elenco's «Merluzzo al sugo…» Carote — three tiles, each with voto 70; its «Preworkout»
Latte — «1 l · Lidl 1,59 € · 1,59 €/l» 62 and «Nessuna marca» 62, the same tiles and sizes as Oggi's (171 and 141 px,
28 high). The fill: at 390 the Elenco's Latte row is 324 px and the two tiles take all of it (175 + 4 + 145, 0 px
free; 171 + 141 before). Kit gallery photos: unchanged (6 passed, none rewritten).
**Critic pass:** (1) at 360 — his phone — two tiles with their voto cells are 316 px in a row of 294 (Oggi 266): the
row scrolls 22 px (Oggi 50) and the last voto is cut; so on his phone the fill rarely shows, the tiles being wider
than the row. It is the look he approved on Oggi (round 2, C2); what shrinks a choice's tile is W-147's round (the
squares), not a patch here. (2) Carote's two «marca non indicata» tiles are 220 px each: three tiles scroll 295 px —
the same round. (3) `round-lib`: «2 looks in one row» on each photo — the tile on, the muted «Nessuna marca», the
voto cell: the approved pieces, as in Q-409's build. (4) the pasti's shelf sends more (a voto with its parts for each
choice of a cibo in a pasto); its weight not measured — to measure with W-10. (5) a riga's stati in the Elenco: not
here, Q-410.

## The row under a riga as the riga's own: six families (5 Dec night; `LIFEOS/review/2026-12-05/under/`: `draw.mjs`, `page.py`, `index.html`, `measures-360.txt`, `measures-320.txt`)
**His words** whole in BACKLOG under W-146 (third block): «togliessimo le tile dei voti da lì e semplicemente se clicco le
varie combinazioni… si modifica quella che sta in alto a destra»; «un'espansione… tramite il bordo o qualcosa, proponimi
vari design perché sennò è un po' troppo disordinato e sembra infilato a caso»; «lo stesso ovviamente vale per gli stati».
**Open step:** read PAT-13 (R1, R3), PAT-111, PAT-113, W-146, W-147, `IngredientTable.tsx`, `ChoiceList.tsx`,
`StatoTiles.tsx`, kit.css `.k-choices`, `.k-statorow`; today's look photographed (`0-oggi-*`).
**Drawn** (design.md 1: the real page, the app's pieces, CSS only; nothing built), in every family no voto cell beside
a choice and no voto number on a stato: A «Cornice», B «Linguetta», C «Filo», D «Cassetto», E «Riga alta», F «Barra» —
on his 30 Nov Carote and Patate (marca and stati), his 28 Nov Latte, the Elenco's Carote; 360 and 320.
**Measured:** the box A, E +12 px, B, D +8 px, C, F +0 px (R1's one exception grows by that); with no voto cells two
choices fill the row at 360 and 320 (Latte 141 + 111, 121 + 91; today 316 px in 266); three choices and the stati
still scroll (Carote 5 stati 75–95 px past, Patate 6 about 150) — W-147's squares.
**Critic pass, each with its way out:** A, E 10 px narrower (the frame takes the box's gap in the build); B drops R3's
edge (named in Q-411); C loses 20 px; D's notch weak; F reads as the time rail; all: two heights (28, 32) → one in the
build; a pick shuts the row → stays open in the build. **Asks to change:** PAT-113 «its border and number, the voto of
the thing after it» — the number goes (his words), the border's tone stays; Q-409's decided (2) «the row shuts after a
pick». **Q-411**, pick A. Q-410 (a) (his «yc») is built with the look he picks.

## Q-411 A built: «Cornice» (his «yc e trova soluzioni per i punti critici», 5 Dec night; `under/built.mjs`, `measures-built-360.txt`, `measures-built-320.txt`)
**Decided step** (Q-411 A; the delta's PAT-13 addition). **Built:** kit `IngredientTable` wraps a riga and its row in
`.k-iriga` (at rest `display: contents`: nothing changes; open, a 2 px outline in the riga's colour around the riga,
its choices and its stati); `ChoiceList` `row` draws no voto cell and stays open after a pick; `StatoTiles` draws no
voto number (its border keeps the voto's colour; `aria-label` «Al forno, voto 70»); the builder (`marca-choice.ts`)
and both readers carry no voto for a choice — `readDayBrands` judges no marca, the Elenco's pasti shelf judges none
(slice 5's `choiceScore` is gone); the row is ordered by € a kg.
**The sheet's weak points, each solved:** (1) «A is 10 px narrower» — an outline takes no room, and the panel that
scrolls the righe gives it 3 px on every side and takes them back (`.k-xorpanel:has(.k-itable)`): the riga is 266 px
open and shut (226 at 320), the frame whole on both sides; (2) two heights — both rows 28 px; (3) a pick shut the
row — it stays open: «1.250 g · marca non indicata» picked, row open, put back; (4) the stati bled 12 px left of
the choices — one left edge (+0).
**Measured** at 360 and 320: his 30 Nov Carote — box +0 (the band scrolls inside), no voto cell, no voto number;
«Al forno» tapped: the riga's voto 69 → 70, Lessato back: 69. His 28 Nov Latte — box +32 as before, two choices
146 + 116 in 266 (126 + 96 in 226): filled, no scroll. The Elenco's Carote — the same row, +26.
**Left, with its way out:** three choices and five or six stati still scroll (Carote 155 and 75 px past at 360) —
W-147's round, next: the stati as squares, a choice's words shortened. `round-lib`: «one piece, two looks: .k-stato
height 28 (gallery 32)» — under a riga the stato takes the row's height, the delta's rule; the gallery's own
ingredienti sample (not in a box) shows the frame in ink and cut at its sides: only the gallery.
**Decided by Claude** (undo: the line): the voto's number leaves a stato in every place, not only under a riga
(PAT-113 «one look everywhere»); the order by € a kg.

## Q-410 (a), the plan: a preset stato on a saved pasto's riga (his «yc per il resto», 5 Dec night; not built)
**Open step. Read** (5 Dec night): FD-96, PAT-113, MOD-23; `core/food/recipes.ts` `setRecipeFood`,
`setRecipeFoodBrand` (a part's `defaults`: `preferredProduct`, `preferredFormat`); `core/food/choices.ts`
`recipeChoices` (a part → `{ key, quantity, format }`); `core/things/log.ts` (a tap: `checkMealLines`, then each
riga's pack) and `core/plans/write-day.ts` (a previsto's righe: `checkMealLines`) — the two places a pasto becomes a
day's righe, both «as weighed»; `core/food/catalog.ts` `lineOnBrand` (a day's riga as eaten after its stati:
`eatenWith`); `core/food/states.ts` `lineStati`, `toggled`, `offered`; `app/(app)/oggi/day-brands.ts` `ciboStati`;
`features/box/stati-row.ts` `useStatiRows`; `features/library/MealIngredients.tsx`; `elenco/meal-box.ts` `mealBox`.
**The lines it rests on:** FD-96 «One per group… WHEN a pick has a cottura on a cibo bought cooked, a conservazione
with nothing cooked, or scaldato with no conservazione THEN it is refused… A riga's snapshot is as eaten after its
stati, each a number of the riga»; ADR-0007 a logged riga is a snapshot; MOD-23 a genitore's food changes in the
genitore; Q-410 (a) «a pasto put on a day starts each riga with them, and a day's riga changed after is its own».
**Slices, in order, each with its test:** (1) core: `setRecipeFoodStati(id, key, stati)` writes `defaults.stati` on
the pasto's own line, refused by the chain's own rule (a DB test: set, read back, a refused pick, a genitore's line
untouched); `recipeChoices` gives each part its `stati`. (2) the day: one helper that turns a part's riga into «as
eaten after its stati» (`eatenWith`, the stati as its numbers), used by `log.ts` and `write-day.ts` — a pasto with a
lessato riga put on a day gives that riga «stato.lessato» = 1 and the values after it; a part with none is as today
(a test on both paths, and the cross-user read). (3) the Elenco reads the pasto after its stati (its values, voto and
price by `mealBox`: totals = parts). (4) the screen: `MealIngredients` hands each riga its cibo's `StatiOf` and a
`kin.stati` action; the row is the day's own (`useStatiRows`), inside the frame of Q-411 A; photos at 360 and 320.
**Not in it:** a pasto's keeping row in the Elenco (W-102: on Oggi only) — asked after (4) is seen; a figlio's
righe follow MOD-23 as its marca does. No SQL migration (a key in a jsonb); his data is not rewritten.
**Then W-147's round** (the rows that still scroll): the stati as squares — 6 × 28 + 5 × 4 = 188 px in a row of 226
at 320, so every stato is in view; the one that is on keeps its name. A choice's words shortened where all the
choices are one marca. Both gestures drawn (a tap picks · a tap grows), on three places.


## Q-410 (a) slices 1–2 built: the preset in the core, a pasto on a day as eaten after it (5 Dec night, `ap`; `core/food/preset.db.test.ts`)
**Decided step** (the plan above; FD-96, MOD-23, ADR-0007, Q-302 (a)). **Built:** `core/food/preset.ts`
`setRecipeFoodStati(today, id, key, stati)` — the pick on the pasto's own line, `defaults.stati`, checked by the day's
own rule (`eatenWith`); `states.ts` `presetStati`; `recipeChoices` hands each part its `stati`; `choices.ts`
`statiCibo` (what the chain reads of a choice: `lineOnBrand` reads it too, its copy gone). The day: `meal.ts`
`recipeLines` (a pasto as righe, pure: the pack each names, each one's preset) and `onUsualBrand(…, stati)` (the
snapshot as eaten after them, on the marca and pack the riga lands on) — the one way for a tap (`things/log.ts`) and
for the Piano (`plans/write-day.ts`).
**Tested** (PGlite, the real migrations): set and read back beside the marca, the marca changed after; refused — a
conservazione with nothing cooked, a key that is no stato, two of one group, a line the pasto has not, another user's
pasto (and his read of it: none); a genitore's food not set from the figlio, the figlio reading the genitore's preset;
a tap: «stato.lessato» = 1, the share said, carbs → fibre and −2 kcal a gram after «in frigo»; a riga with none as
weighed, no «stato.» number; the riga logged before unchanged by a later change of the pasto; the Piano's previsto
the same. 256 tests of `core/food`, `things`, `plans` pass.
**Decided by Claude** (each: undo = the line named): (1) the pick a riga has by itself — only its parte edibile, or
nothing — is no preset: the key goes, the riga is written as weighed, as today (`preset.ts`, `usual`); (2) the Piano's
previsto now starts on the pack its ingredient names, else his usual marca · confezione, as a tap already did (Q-302
(a): «a new riga starts on the marca · confezione he uses most» — before, `write-day.ts` wrote the marca only); (3) a
preset the chain no longer allows on its cibo (its gruppo or marca changed after) is left out when the pasto is
logged: the riga as weighed, never a refused tap (`onUsualBrand`); (4) a figlio reads its genitore's preset as it
reads its confezione (`expandParts`: one line per cibo and marca, MOD-23 — untouched).
**Named, not fixed:** the old composer page of a saved pasto (`replaceRecipe`) writes its lines again without their
confezione — and now without their preset: an obsolete page (rule 12), under W-122's table; the add's row of a pasto
says its kcal as weighed (`foodTap` is pure, the preset applies when it is written).

## Q-410 (a) slices 3–4 built: the Elenco reads the pasto after its stati; the row under its riga (5 Dec night, `ap`; `LIFEOS/review/2026-12-05/preset/`: `built.mjs`, `measures-360.txt`, `measures-320.txt`)
**Decided step** (the plan; PAT-113 «one look everywhere», PAT-13's addition Q-411 A, W-10 «read on open»).
**Slice 3:** `choices.ts` `presetChoices` — a part with a preset reads its choice per 100 g as eaten after its stati
(the share inside, each stato a number, as a day's riga); `mealBox` reads through it (totals, kinds, micros, voto,
cost: totals = parts), `estimatesOf` hands the choice's values so `lineEstimates` reads the micros after them; each
riga's own voto in the band the same (`lineScore`). Test (`meal-box.test.ts`): patate lessate then in frigo — carbs
down, fibre up by the same grams, 2 kcal a gram less; the share applied once; a riga's own pick and a refused one
change nothing.
**Slice 4:** `MealIngredients` hands each own riga the day's row (`useStatiRows`, `statiTiles`: the same tiles, the
same chain) inside Q-411 A's frame; the cibi's stati are read when the righe open (`pasto-stati.ts` `pastoStati`,
by cibo, `ciboStati` — never with the list, W-10); a tap saves on the pasto (`kin-actions.ts` `pastoFoodStati`, no
toast, a second tap undoes it); a riga with no marca now opens its row too when its cibo has stati, as on the day.
A genitore's riga has no row (MOD-23).
**Seen** on the local app, his 5 Dec export, 360 and 320 — the Elenco's «Merluzzo al sugo con ceci e carote», Carote:
five stati (62–70 × 28 px), no voto number, the frame 2 px; «Lessato» tapped: the riga's voto 70 → 69, its «cos'è»
under the row; after a reload still on, 69; the pasto logged with it («Registra»): on Oggi its Carote riga 69,
«Lessato» on; put back: 70, the head as before; the test voce taken off the local day.
**Critic pass, each with its way out:** (1) the rows still scroll (360: choices 127 px, stati 47 px past; 320: 167
and 87) — W-147's round, next, as planned; (2) `round-lib`: «.k-stato height 28 (gallery 32)» — the delta's rule
under a riga (Q-411 A), known; (3) the stati arrive a moment after the row opens (one read when the righe mount:
choices, packs, the judge's refs) — its time not measured: to measure with W-10; a way out if slow: only the
pasto's cibi judged; (4) the pasto's own voto in its head is not said in words to the script (not checked by
number here: the riga's is; the box test checks the values); (5) the keeping row of a saved pasto (W-102) is still
only on Oggi — the plan's «asked after (4) is seen»: Q-412.

## W-147's round: the stati as squares that grow (5 Dec night, `ap`; `LIFEOS/review/2026-12-05/squares/`: `draw.mjs`, `page.py`, `index.html`, `measures-360.txt`, `measures-320.txt`)
**His words** whole in BACKLOG under W-146 (second block) and W-147: «semplici tile quadrate che contengono solo icone… quando
toccate si estendono in quelle attuali. però la visualizzazione è sempre minimizzata… si estendono leggermente
proporzionalmente»; «sullo sfondo si accumulano i disegni di quegli stati»; «richiedono tanti passaggi».
**Open step. Read:** W-147 (its «Against»: PAT-113 «a tap saves… a second tap undoes it»), W-141, W-72 (3), W-127
(«i disegni in trasparenza»), W-145, PAT-113, PAT-13's addition (Q-411 A), VIS-111, design.md 3 (a shared piece in
≥ 3 places, the kit's own sizes), `StatoTiles.tsx` (`said`: the «cos'è» of the last tapped), kit.css `.k-stato`,
`.k-statorow`, `.k-choicelist.row > .k-statorow`.
**Drawn** (design.md 1: the real page, the app's pieces, CSS only; nothing built) on three places — a riga on Oggi
(his 30 Nov Carote, Lessato on; Patate, Sbucciato + Lessato on), a pasto's keeping row («Purè e Ragù»), a cibo's
lens in the Elenco (Patate) — at 360 and 320: S1 all squares, S2 the one on with its name, S3 a tap grows a tile
not yet on, S4 the drawings of the stati that are on in the name's tile; and once, a riga's choices with the one on
whole and the others short.
**Measured:** today Carote's five scroll 75 px (115 at 320), Patate's six 147 (187), the lens 113 (153); as squares
none scrolls — Carote 5 × 50 px (5 × 42), Patate 6 × 41 (6 × 34), the lens 6 × 46 (6 × 39), 28 high under a riga, 32
in a box. S2: one on fits everywhere; two on (Patate) are 39 px past at 320. The keeping row (two tiles, 258 in 266;
218 in 226) fits with its names today: unchanged — squares only where the names do not fit. The choices: 155 px past
→ 39.
**Critic pass, each with its way out** (on the sheet): a drawing alone does not name a stato — the gesture's trade
(Q-413); on / off weak at this size — a stronger ground in the build, and Q-414 (a); the open tile + five squares
5 px past at 320 — its padding 6 px there; B does not fit with two on — named; a long name under the drawings — the
ellipsis before them.
**Asks to change:** PAT-113 «a tap saves… a second tap undoes it» — with Q-413 (A) a tap on a stato that is on
first opens it, the second undoes it; with (C) every pick takes two taps. **Q-413** (the gesture: A a tap picks and
opens the one tapped · B the ones on keep their name · C the first tap opens, the second picks), pick A; **Q-414**
(the drawings of the stati on, in the name's tile), pick (a). The choices and the sort keys: W-145's round, next.

## His answers on the squares (W-148), round 2, and the build (5 Dec night; `LIFEOS/review/2026-12-05/squares/index2.html`, `squares-built/`, `keeping/`)
**His words** whole in BACKLOG W-148: «yc, solo che indicherei un po meglio visivamente quali sono on e quali off… i disegni
stanno nella stessa riga di testo con la poszione e marca… la riga di testo scorre… il nome sopra… un glow uguale al
contorno»; then, on round 2: «è anche abbastanza forte il glow… mi sta bene… i disegni, non è molto importante
l'ordine… come vuoi tu. va bene, yc». **Answered:** Q-413 (A), Q-412 (a), Q-414 (a) changed by him, Q-415 (N1).
**Round 2 drawn** (`draw2.mjs`, `page2.py`; his 30 Nov Patate and Carote at 360 and 320): on / off as N1 opacity (off
42 %, on whole with the light edge) · N2 ink · N3 opacity + glow; the drawings first in the riga's second line; the
name's glow in the frame's colour. His pick: N1, the glow as drawn, the order mine (first: last, the «…» cuts them).
**Built, one branch (`stati-squares`):**
- **The squares** — kit `StatoTiles`: more than three stati are squares that share the row (class `sq`), the drawing
  alone, each named for a screen reader; the one last tapped is open with its name and its «cos'è»; a tap on a square
  that is off sets it and opens it, on one that is on only opens it, a second tap clears it (PAT-113 changed, in the
  delta). Off 42 %, on whole (`.k-statorow:not(.lens)`); a lens (a cibo's own box, `lens`) dims none.
- **The drawings in the line, the glow** — kit `IngredientTable`: a riga's stati on drawn first in its second line
  (`.k-metadraw`, 12 px), open or shut; the name's `text-shadow` in `--fam` while its frame is open.
- **Q-412 (a)** — `PastoBox` (`features/library/MealIngredients.tsx`): a saved pasto's box holds its cibi's stati (read
  when the box opens, W-10) and one `useStatiRows` for its keeping row (the box's `stati` slot, as on a day) and its
  righe's rows; `pastoKeepVoti` (`pasto-stati.ts`): the pasto's voto after a tap on each keeping stato, over its own
  righe, judged by `mealBox`. Kit `MealBox` passes `onOpened`.
**Seen** (local app, his 5 Dec export; `squares-built/measures-360.txt`, `-320.txt`, `keeping/measures-360.txt`):
Carote 5 squares × 50 px (42 at 320), Patate 6 × 41 (34), no row scrolls; open «Lessato» 58 px + squares 48 / 38
(Patate 38 / 30); a tap on one that is on leaves the voto (69 → 69), on one that is off sets it (Carote «Al vapore»,
voto 70) and Lessato tapped back gives 69; Patate shut says its two drawings; the lens dims none; «Merluzzo al sugo…»
in the Elenco: its keeping row «Scaldato» (voto 62, 294 px of 304, first in the box as on a day), tapped: on, kept
after a reload, put back (voto 63). Against round 2's photo at 360: the same widths (58 + 38), the same edge.
**Decided by Claude** (each: undo = revert its lines): (1) squares when a row has more than three stati — a pasto's
keeping row (at most three) keeps its names, as the sheet said («squares only where the names do not fit»);
(2) N1 also on the keeping row (one look for a stato's tile, PAT-113; his «far valere il tutto anche altrove»), never
over the kit's disabled look; (3) at rest no tile is open (the sheet's «all squares»); (4) the drawings first.
**Critic pass:** a square's width at 320 with six stati is 30 px, 28 high (under PRD-12's 44: the riga's row was 28
high already, Q-411 A) — named, his phone is 360 (38 px); the second line with drawings is longer (Carote 149 px in
130) and rolls by the standing rule, not checked in motion here — to look at on his phone; a riga in a figlio that comes
from its genitore shows no drawings (its stati are the genitore's, MOD-23) — named; `pastoKeepVoti` has no test of its
own (a server action over `mealBox` and `keepingNext`, each tested) — named as a debt.
**Not built, a study first:** his pasted note (W-148 (4)) — one rule for every in-place opening.

## W-163: a cibo's marche and porzioni changed and deleted in place, by the hold (his inbox, 11 Dec)
**His words (inbox, 11 Dec, from archlinux; verbatim, whole):** «Comunque l'inserimento di cibi tramite barcode ha dei problemi, cioè crea cose conflittuali. E poi ti avevo già detto delle robe tipo che non si possono modificare i micronutrienti quando si dovrebbe poter fare. Non si possono modificare i pesi attualmente delle porzioni, cosa che invece si dovrebbe fare. Non si possono eliminare singole marche o singole porzioni, cosa che si dovrebbe fare. Quindi Vanno implementate un po' di cose. Io propongo di utilizzare lo stesso meccanismo che si usa altrove, ovvero tab prolungato e si aprono i chip lateralmente eccetera, che per l'editing bla bla bla. Cioè o azioni particolari»
**Read as (Claude), five things:** (1) a cibo made or a marca added from a barcode «crea cose
conflittuali» — a defect, not yet said which (a twin cibo? a marca under the wrong cibo? values
against the cibo's?); (2) a cibo's micros cannot be changed and should be — said before: R-311
(«si deve poter cambiare qualsiasi tile che apporta un dato») and his 6 Dec (a micro not stored
shown as «—» and typed); (3) a porzione's weight cannot be changed; (4) one marca, or one
porzione, cannot be deleted — said before: W-149 (2) («non abbiamo modo per eliminare le marche»);
(5) his proposal: the mechanism used elsewhere — a long hold, the keys open sideways — for the
edits and for «azioni particolari».
**Placed:** session 12, this change (the edit engine: (2)–(5) are edits and actions on the
Elenco's cibo box); joins R-311, W-149 (2) and (4) (a tile says what a tap does), W-148 (4) (the
study of every in-place opening, next in the order), W-121 (2) (each type × each action). (1) joins
W-149 (3) and Q-305 (a) (a barcode in the add): session 1's defects.
**Checked in the code (11 Dec; read, not seen on the screen):** `core/food/edit.ts` has
`setPackSize`, `setPackPrice`, `setEstimate`, `createProduct`, `createFormat`, `joinPack` — and
no function that deletes or archives a marca or a confezione (grep `deleteBrand|removeBrand|
deleteVariant|removePack`: none), so (4) is a gap, as he says. (2) and (3): the core can set an
estimate and a pack's size; which tile lets him, and where it fails, is **not seen** — to be
reproduced on the local copy of his export with his own cibo, before any word on the cause
(memory reproduce-defect-on-screen). (1): not reproduced; which barcode and what came out is
not known — tried locally first with the codes of his export, asked only if nothing shows.
**Contradicts nothing; makes none obsolete.** His (5) is Q-391 (B)'s direction (the hold opens
the edit) carried to marche and porzioni: W-148 (4)'s study takes it as an input, with (3) and
(4) as its first cases; (2) is task 7's `NutrientColumns` slice. No question yet: the options
come from the study.

**His inbox again, 11 Dec evening (from archlinux; verbatim, whole — the same subject, so no new ID):** «Gli elementi archiviati sono irraggiungibili e non posso nemmeno eliminarli. Ho fatto vari casini perché tutti questi problemi si sono creati perché non si riesce a eliminare la confezione o la marca, quindi se premo qualcosa di sbagliato non posso più eliminarlo e dà conflitto. Ora forse hai risolto qualcosa di questi conflitti, però alcune cose credo tu non le abbia ancora implementate, tipo l'eliminazione di determinate cose. Magari va pensata meglio l'aggiunta del codice a barre, soprattutto a ingredienti che già esistono. Bisogna capire quali elementi va a modificare l'aggiunta del codice a barre, se sovrascrive alcuni elementi e se possiamo mantenere alcuni vecchi. Immagino qualche interazione intelligente di ingiallimento delle tile e di qualche roba di conferma. Ad esempio: 1. Aggiungo il codice a barre. 2. Il sistema rileva che c'è effettivamente un prodotto esistente. 3. Clicco "Aggiungi" e prima di confermarmi mi fa apparire una preview di come apparirebbero tutti i dati cambiati, evidenziandomi quelli che cambierebbero. 4. Tocca le tile di quelli che voglio modificare, facendo toggle delle tile in cui vorrei mantenere o no i valori. Semplicemente toccare la tile fa toggle di questo stato. 5. Poi c'è un tasto conferma che mi fa confermare la modifica. Ovviamente questo deve essere coerente con tutti i cambiamenti che apporteremo per l'aggiunta, modifica e eliminazione delle marche dei prodotti, delle marche delle confezioni, degli stati, dei micro e dei micronutrienti e di cos'altro.»
**Read as (Claude), five things:** (6) what is archived cannot be reached, nor deleted for good;
(7) the cause he gives: a marca or a confezione cannot be deleted, so a wrong press stays and
«dà conflitto» — (4) and (1) again, now as cause and effect; (8) «forse hai risolto qualcosa»:
he is not sure what was fixed; (9) a barcode added to a cibo that already exists: which facts it
changes, which it overwrites, which old ones can stay — to be known before the tap; (10) his
proposal, five steps: the code is typed · the app finds a product · «Aggiungi» first shows
every fact as it would become, the ones that change marked (yellowed) · a tap on a tile
switches it between «keep mine» and «take the new» · one «Conferma». And a rule: the same way
for every add, change and delete of marche, confezioni, stati and micros.
**Placed:** here (session 12; rule 2 of `/triage`: an open item on the same subject). (6) joins
W-149 (1) («i disusati sono il cestino?… aprire facilmente gli ingredienti del cestino») and
MOD-20; (9) and (10) join Q-305 (a) (a barcode in the add, session 4) and W-165 (1).
**Checked 11 Dec (the code opened, his export of 11 Dec counted; nothing seen on the screen):**
- (6) is right. His export holds **58 archived things** not deleted: 41 cibi, 10 pasti, 5 cicli,
  2 esercizi (13 of them archived since 5 Dec). The Elenco's lists read only what is not
  archived (`core/food/catalog.ts` 110, `core/verbs/index.ts` 193, `core/training/read.ts`
  128); the one «Archiviati» filter is the Piano's (`piano-list.tsx`). An archived cibo opens
  only by its address. The core can already put one back (`verbs` «restore»): the door is
  missing, not the function. The trash on a thing in use archives it (`use-object-verbs.tsx`
  217, MOD-20), so each wrong cibo he «deleted» went there.
- (7) stands as written on 11 Dec morning: no function deletes a marca or a confezione; the one
  delete is `joinPack`'s (a marca's sizeless confezione joined to another). The export's 14
  deleted marche and 6 deleted confezioni: by which path, **not traced**.
- (9), today: «Aggiungi come marca» (`addBrandFromCode`) makes a **new marca** with the label's
  values, its confezione and the code; when a marca of that name is there, the code goes on it
  and its values stay. The cibo's own values are never touched. So nothing is overwritten —
  and nothing is shown before it is written: a wrong product becomes a marca he cannot delete.
  That is his «conflitto», read from the code; **not reproduced** on the screen.
**Contradicts nothing; makes none obsolete.** (10) is a new piece of PAT-13 (a change shown
before it is written, per fact, with one confirm) and a new mark (a fact that would change):
both are inputs of W-148 (4)'s study — its «changed by» column — and are drawn there, on the
barcode's case first; in place, no sheet (PAT-100). (6) is a door, not a look: a chip
«Archiviati» beside «Disusati», each thing with «Ripristina» and «Elimina» — asked with the
study's sheet, since W-149 (1) asks whether the two are one. **Order:** the delete of a marca
and of a confezione ((4), (7)) is the first build after the study's pick — it is what stops
new wrong things; no question before the sheet.

## The in-place study: the count, seven families (11 Dec; `LIFEOS/review/2026-12-11/inplace/`: `probe.mjs`, `classify.py`, `probe-*-360.txt`; `sheet/`: `draw.mjs`, `families.css`, `page.py`, `index.html`, `measures-360.txt`, `measures-320.txt`)
**Open step** (W-148 (4): a new pattern). **Read:** this proposal whole, `delta.md`, tasks 4–7; BACKLOG W-148,
W-149, W-150, W-131, W-121, W-127, W-163, W-165, R-311; `patterns.md` PAT-12, PAT-13, PAT-100, PAT-112, PAT-113;
`design.md` «How we design» 0–6; kit `hold.ts`, `hold-away.ts` and the nine `useHold` callers (`HoldHead`,
`MisuraNumber` ×2, `Stepper`, `Dock`, `FactRow` ×2, `VariantRow`, `StatoTiles`); kit.css `.k-iriga`, `.k-editable`.
Not read: `model.md`, `product.md` (no model, no word).
**Lines it rests on:** W-148 «deve essere chiaro cosa si riferisce a cosa, cosa si apre con cosa, la gerarchia…
tramite cambiamento non delle dimensioni, ma magari del glow… il bordo è una di queste… le cose anche che variano
con quelle selezioni… forse anche quello col glow… possiamo applicarlo a tutte le aperture in place»; R1 «nothing
moves»; R3 «one look for being changed, the tile's own, never a glow» (W-134, on the nota's field) — **against**
W-148's glow, the same night and later: read as two things, the field being typed keeps its edge (R3), a relation
(what opened what, what changed) may glow; Q-411 A «Cornice» and the name's glow, built («è anche abbastanza forte
il glow… mi sta bene»); Q-415 N1 (off = 42 %); design.md 3 «6–8 different families, each named after its source…
in ≥ 3 of its places»; W-161 (whole looks, one question).
**The count** (design.md 6: on the screen, then against the code). `probe.mjs` opened 20 places at 360 on the local
copy — Oggi's sonno, pesata, creatina, caffè, acqua, passi, percorso, sessione, sessione prevista, a pasto, a pasto of
one cibo; the Elenco's cibo, frozen cibo, assunzione, pasto; inside them a cibo's micro label, its Nutrienti, its
voto, its marche with one picked, a pasto's open riga — and tapped and held each of **319 keys** (delete, merge,
register and the heads listed, never pressed). Sorted by `classify.py` (a script's sorting: read as sizes, not to
the unit):
| A tap | Keys | Marked at rest |
|---|---|---|
| opens a piece, the box grows (+16 … +324 px) | 81 | 0 say so (13 carry the hold's class, unseen) |
| a pick: other pieces drawn again, nothing opens | 63 | 0 |
| nothing | 34 | 16 answer only to a hold; 12 (the micro values) still dashed |
| a field in the key | 25 | 24 the corner (R4) |
| a field in the key's row (nota, porzioni, the water's glasses, «+ Marca», «+ Confezione») | 23 | 0 |
| a link to another page | 16 | 0 |
| saves at once («Previsto», a yes/no, «Aggiungi 250 ml») | 14 | 3 the corner |
| its row becomes the choices | 9 | 9 the corner |
| the head · an action, not pressed | 19 · 19 | — |
| the rest (6 a field under the key: a find window, a marca's name, an amount with another riga open; 4 shut a piece; 2 the clock outside the box; 1 leaves the page; 3 not read) | 16 | — |
**What it says.** (1) **Where a piece lands:** of the 81, 55 start within 8 px of their key, 12 at 10 px (a micro's
«cos'è»), **14 far**: a serie's steppers 158 px under its bar (6), a pasto's ingredienti 125–149 px under its cost
tile (3), a criterion's «cos'è» 70–132 px under it (5). (2) **Two gestures, no sign:** on 49 keys a hold does
another thing than a tap (16 nothing → a field; 12 a pick → a field: the Elenco's rings; 11 a stato's lens → off for
that cibo, saved; 3 the list → the «cos'è») — R6 holds on a fact's tile only. (3) **The corner means three things**
(a field 24, a row of choices 9, a save at once 3). (4) **An actions row, five jobs, one look:** a field (nota,
porzioni), a save («Previsto»), a page («?»), delete, merge — his W-149 (4). (5) **R1 broken while typing:** an
amount typed on a riga while another riga is open shuts that one (box −26 px, the page scrolls 26) — the five other
righe of the pasto; the page scrolls on 19 taps (8 on that open riga, 26 px; the clock 364 px, twice; a voto on the
gym 125, twice; the halves 39–162, four; a voto shut 280; «ultimi 90 giorni» 404; «Aggiungi un figlio» 16). (6) **One riga at a time**
is the only rule today for what shuts what; a «cos'è» stays until its key is tapped again.
**Against the code:** the nine `useHold` callers are the 49 keys' pieces (`FactRow` the «cos'è» of a choice,
`MisuraNumber` the rings and micros, `VariantRow` a marca's name, `StatoTiles` the lens off and the lock, `HoldHead`
a name — not pressed); `Stepper` and `Dock` were not in an open box. Nothing on the screen without its caller.
**Not counted:** the day's own riga (its locator found no row; it is the Elenco's piece, `IngredientTable`, and the
sheet's place 1 opens it); the gym's live screen; the dock; the add. **Not reproduced:** the hold on «ultimi 30
giorni» that ended on `/oggi/piano` (the planned Push is not on the local 10 Dec after the restore; the chip is 22 px
wide) — a defect to try on a day that has one.
**Drawn** (design.md 1, memory options-as-css-over-real-markup): the real pages on the local copy, each place
reached by its real taps, the key · its piece · the changed values tagged by a script, one CSS file switched per
family; 360 and 320; nothing built. Places: 1 a pasto's riga on the day (Carote: marca, stati, a stato's «cos'è» —
two levels); 2 a cibo's lens in the Elenco («Al forno»: its «cos'è», the micro title and two bars changed); 3 the
gym's sessione (a serie's bar and its steppers, 158 px apart); 4 a cibo's voto (a criterion and its «cos'è», 101 px
apart).
| | Family | Its source | The key | Its piece | What changed | Weakness (seen at 360 and 320) |
|---|---|---|---|---|---|---|
| A | Cornice | Q-411 A, built | 2 px edge, its colour | framed in that colour (1 px at level 2) | the text glows | two frames where the piece lands far (3, 4) |
| B | Faro | W-148 «del glow» | a glow | a softer glow | the text glows | cut by the rows that scroll sideways |
| C | Filo | a file tree's line | a thread on its left | the thread down its left, two at level 2 | underlined | over a «cos'è» tile's own left edge; reads as a link |
| D | Luce | Q-415 N1 | — | — | — (the rest at 42 %) | 42 % already means «off»; the rest under 4.5 : 1 |
| E | Tinta | W-125 A | washed | the same wash | a wash behind | a stato's fill is data (PAT-113) |
| F | Linguetta | the box's own halves | a bar under | a bar on top | a 5 px dot | the dot reads as a full stop |
| G | Cornice e luce | A + D | as A | as A | as A (the rest at 72 %) | a third opacity beside on and off |
**Measured** (`measures-*.txt`): in every family, at both widths, the box's height and every tagged piece's box are
those of today (868, 696, 654, 968 px at 360: 64 lines «every tagged piece where it was», none moved).
**Critic pass** (each with its way out, on the sheet): (1) no family ties a piece that lands far — the rule below;
(2) a changed value that is a 2 px bar shows no mark in any family — the mark goes on the column's label at the
build; (3) place 1: the «cos'è» of a stato on the last riga opens under the panel's cut — the panel scrolls it into
view at the build (the photos show it after the scroll); (4) the pick shown on place 1, «In frigo» on Carote, says
«Nessun dato: non cambia nulla»: the riga's second line is the only change there — place 2 shows more; (5) level
2's 1 px line in A is quiet — named in Q-461.
**Follows:** R1, R3 (as read above), PAT-13's addition (Q-411 A), PAT-100, rule 05, VIS-111. **Asks to change:**
PAT-13 gains «an open piece» (the key's edge, its piece framed, what changed lit; a piece opens under its key's row
or in its place); with D or G, VIS-20 (opacity as a third level).
**Asked:** Q-461 (BACKLOG). **Claude's pick: A**, with the landing rule — the look he approved, the two marks his own
note names, no mark that already means another thing. **Next sheet, not this one:** a tile at rest says what a tap
does (W-149 (4); the count's (2), (3), (4)); W-163's delete of a marca and a confezione and the barcode's preview
are drawn there, on the look he picks here.
**Answered 11 Dec:** Q-461 (A) — his «yc» on the sheet. The rule is in `delta.md` (PAT-13, «an open piece»). Next: the tile at rest (the second sheet), then the build — the 14 far pieces first.

## The second sheet: a tile at rest, the delete, a barcode's preview, the archive (11 Dec; `LIFEOS/review/2026-12-11/inplace/sheet2/`: `kinds.py`, `rest.mjs`, `rest.css`, `draw2.mjs`, `bar.mjs`, `looks.css`, `page.py`, `index.html`, `measures-*.txt`)
**Open step** (a new mark, a new piece of PAT-13, MOD-20's «elimina»). **Read:** «The in-place study», «W-163» (both halves), R1–R11, `delta.md`, tasks; BACKLOG W-149, W-163's row, W-165, W-150, W-131, W-121; `patterns.md` PAT-13, PAT-100, PAT-112, PAT-113; MOD-20; `design.md` «How we design»; the five `probe-*-360.txt` through `classify.py -v`; kit `hold.ts`, `VariantRow`, `BarcodeBand`, kit.css `.k-editable`; `core/verbs/index.ts`, `core/food/edit.ts`, `core/catalog/disused.ts`, `Library.tsx` `disusedFilter`, `food-actions.ts` `addBrandFromCode`; the four memories the handoff names. Not read whole: `FactRow`, `StatoTiles` (their hold is in the count), `product.md`.
**Lines it rests on:** W-149 (4) «va capito al volo cosa fanno se le tocco, cioè va intuito anche solo al vederle»; W-123 «se tocco troppo non mi fa modificare… incomprensibile»; R4 «one mark for "you can change this"»; R6; W-163 (5) «tab prolungato e si aprono i chip lateralmente… o azioni particolari», (10) his five steps; W-149 (1) «Uniamo le stesse cose, disusati e cestino»; MOD-20 «elimina (only if unused, else archive)»; Q-461 (A); W-156 (an action is its icon); W-150 (the «?» goes); W-167 (the stati in the cibo's box rethought); W-161 (whole looks, one question a piece).
**Part 1, the tile at rest.** Of his four kinds, an edit has its corner (R4) and an action its icon in the actions row; a pick shows when on. Missing: «opens a piece» (81 keys) and «a hold does more» (49). `kinds.py` gives each counted key its kind; `rest.mjs` tags them on three real boxes (all matched: Carote 35 keys, the pasto 17, the gym 28) and appends a mark to 27 that open and 7 that are held. Four families, 360 and 320, every box and key unchanged: A «Angoli» (Q-391 B's corner: bottom right opens, top left hold) · B «Caret» («⌄», «⋯») · C «Maniglia» (a grabber under, one on the side) · D «Forma» (a tab, a bite, actions as pills). Four, not 6–8: the pencil is refused (W-136), dots are VIS-21's, a dashed edge is «previsto» and «off», opacity is «off» (Q-415). Not marked: the halves (tabs already), the «?» (W-150), the hold on a cottura (W-167).
**Part 2, the delete** (W-163 (3)(4)(7), W-149 (2)), on Carote's box, the box 631 → 631 px: M1 the hold (real on «Barilla»: its name field) with its bin beside, one frame (Q-461 A); a confezione held: grams typed, price, bin · M2 the box's bin asks which of three · M3 a × on the picked tiles. The delete itself follows MOD-20; on his export 62 of 100 marche and 98 of 104 confezioni are used or priced, so most would be archived.
**Part 3, a barcode's preview** (W-163 (9)(10)): a wrong code really added on the local copy. **Found:** the marca is named by the brand alone («Ferrero»), written at once, «Marca aggiunta» stays (W-149 (3)); 10 of 14 tiles change with it picked. P1 the box is the preview (the new marca dashed, changed tiles yellowed in `--warn`, a tap keeps his) · P2 a row of old → new tiles under the code.
**Part 4, the archive** (W-163 (6), W-149 (1)): disusato is computed, archiviato is his bin; D1 one chip for both, the archived with the bin in the star's place · D2 a second chip; open: «Ripristina» and «Elimina». MOD-20 refuses a delete of a used thing: Q-466.
**Critic pass** (each with its way out, on the sheet): (1) a row where every tile opens repeats the mark six times — once, on the row's first tile, at the build; (2) M1 is found only with the hold's mark — Q-462 and Q-463 go together; at 320 the «+» leaves the view while a confezione is held; (3) P1: a tile that would disappear («Di solito») shows nothing — it stays as «—», yellowed, at the build; the band's line wraps to three lines at 320 — the product's name alone; (4) P2 says each value twice and shows 2½ of 7 changes; (5) the two archived rows are copies of a disused row (name and uses real, voto and ribbon not) — said on the sheet.
**Follows:** R1 (sizes), R3, R4, R6 (a name on a hold), PAT-100, rule 03, rule 05, MOD-20, Q-461 (A). **Asks to change:** PAT-13 gains the two marks and «a change shown before it is written»; R6 widens (a hold changes the thing itself: name, grams, delete); MOD-20 with Q-466 (a).
**Asked:** Q-462 … Q-466 (BACKLOG, «Needs your answer»). **Claude's picks:** A · M1 · P1 · D1 · (a). Nothing built. **A slip of this step:** a reset script's `pgrep -f` matched its own shell (memory pkill-matches-own-shell) and died before the restore; the local data was put back by hand right after.
**Built 11 Dec night, the delete's tile** (decided step: Q-463 (M1), Q-461 (A); `LIFEOS/review/2026-12-11/inplace/build/`: `m1.mjs`, `flows.mjs`, `day2.mjs`, `grams.mjs`, `cmp-360.png`, `cmp-320.png`). Seen on the local copy: the hold on «Barilla» and on «1.250 g» against the approved photos, the box 631 → 631 px; the bin on «Barilla» (unused) says «Barilla · Eliminato», «Annulla» puts it back; on «800 g» of Lidl (on 65 righe) «800 g · Archiviato». **Found and fixed:** the riga of 10 Dec on that confezione read «Nessuna marca» — the day now keeps «800 g · Lidl» on that riga only (`keptNames`, `marcaOptions` `gone`). **Decided by Claude (cheap; undo: revert the lines):** the frame is an outline in room the row lends (a sideways row clips; no tile moves); the price's tile in a held confezione's frame opens the price's field (its corner would lie otherwise); the grams typed say «Salvato · Annulla»; a saved pasto that preferred an archived marca reads its cibo with no marca, as its reader already did for one no longer a choice (6 parts name a marca of Carote on the local copy) — its `preferredProduct` is not touched, so «Annulla» and the archive's «Ripristina» bring it back. Not seen: his phone.
**The far pieces, round 1 (11 Dec night; `LIFEOS/review/2026-12-11/inplace/far/`: `where.mjs`, `serie.mjs`).** Open step: the delta says where a piece starts («right under its key's row or in the key's place»), no photo drew a piece moved — design.md 3: drawn first, one screen at a time. **Found on the screen** (`where.mjs`, 360): (1) a serie's steppers (`.k-livesteps`) are a sibling after the whole view (bars, legend, chart): 158 px under the bar; (2) a pasto's cost tile turns «on» and opens the box's half «Ingredienti», 125–149 px under it, past the contesto, the actions and the halves — the cost tile is a second door to a tab; (3) a criterion's «cos'è» is drawn after the whole grid of criteria (two columns: names, points), 70–132 px under its cell. **Drawn, (1) only:** today | U, the steppers moved right under the bars' row by the script — Q-468. **Critic pass:** (a) in U the legend and the chart jump 108 px down at each tap on a serie and back — the price of the rule; (b) keeps them still; (b) Q-461's frame is not drawn on it — at the build, compared with `sheet/` place 3; (c) the mark of Q-462 stays on the first bar while another is picked — as decided (once a row). **Next rounds, one screen each:** (2) the cost tile — Claude's first read: it stops opening the half (a pick: the costs lit in the half already open, or the half's own tab is the one door); (3) the «cos'è» of a criterion, with W-131 and W-150 (the «cos'è» pieces are being rethought: maybe one answer for all).

**Answered 11 Dec:** Q-468 (U) — his «yc». **Built 11 Dec night** (`far/built.mjs`, the real Pull of 10 Dec, 360 and 320): the steppers are the card's own (`LiveCard` `steps`, after the bars in the first view; `PlanBox` passes them), at 291–399 px, the legend at 405, the box 654 — the round's numbers; side by side with `serie-U-360.png`: `far/built-cmp-360.png`. Q-461 (A) on it as `sheet/serie-A-360.png`: the picked bar's ring and a 2 px frame around the steppers in the box's colour (`--fam`). **Decided by Claude (cheap, undo: one line each):** the bar's ring stays outside the bar, as today's white one (inside, the bar's own fill covers it); on the card's second view (the sessione's blocks) the steppers are not drawn while it is shown — their bar is not on screen; the live gym's steppers stay under its card (not counted, its own study: W-161).

**The far pieces, round 2 (11 Dec night; `far/pasto-probe.mjs`, `far/pasto.mjs`).** Open step (a tile opens a new piece). **Read:** round 1 above, the delta's «an open piece», `PlanBox` 719–742 (`press.set`: `setPart(PRICE_LIT)`, and with parts `setPickedM(null)`, `setOpen(true)`), `IngredientTable` `priceBackground`, `FactRow`, kit.css `.k-sfact`, `.k-facts`; memories rule-03, rule-05, usability-study-before-a-screen. **Found on the screen:** at rest the halves are shut (box 544 px at 360); a tap on the cost tile (387–415) opens the half «Ingredienti» at 540 — 125 px under, past the contesto, the actions and the tabs — and fills each name's ground by its share of the cost; a second tap puts the light out and leaves the half open. What he asks the tile: «what costs most here»; its own bar already cuts the six shares, unnamed. **Options weighed:** (S) the shares named right under the tile, as the box's own fact tiles — the delta's rule to the letter, +44 px, no tab switched; (b) today with Q-461's frame; dropped: the tile only lights (with the half shut a tap would show nothing), the whole half drawn under the tile (300 px jump, the tabs then lie), the tile moved into the half (the cost would leave the box at rest). **Drawn:** at rest | today | S, 360 and 320 — Q-469, pick S. **Critic pass:** (1) the names are said twice when the half «Ingredienti» is open — fixed at the build: with the half open the tap lights the rows as today and opens no row (the answer is on screen), a pick inside S's question, shown at the build; (2) two tiles and a sliver at 360, two at 320 — the dearest first, the two are 82 % of the cost; a swipe for the rest; (3) a long name is cut («Macinato misto di …») — as in the half's rows; (4) the frame is in the cost's colour (`--price-fill`), the serie's in the box's — each a key's own colour, as the delta says; (5) the tiles are 124 px (the fact tiles' own least width), not resized.

**Answered 11 Dec:** Q-469 (S) — his «yc». **Built 11 Dec night** (`far/pasto-built.mjs`, the real Ragù (2) of 10 Dec, 360 and 320; `far/pasto-elenco.mjs`, the saved Ragù in the Elenco): the kit's `SmallFacts` takes the tile's parts named (`own`, in `parts`' order) and, on, draws them under the tile as the box's fact tiles; the callers give them (`EntryRow` from the voce's lines, `mealPrice` from the pasto's righe). On the day: the tile 387–415 px, its tiles 419–459, the box 588 (rest 544), six tiles of 124 × 40, two and a sliver at 360, two at 320 — the round's numbers; the photo against `pasto-S-360.png`, same size, under the bars the only pixels that differ are in the tile's own line (`far/pasto-built-cmp-360.png`). In the Elenco: the tile 334–362, its tiles 366–406, the box 517 → 561. The critic pass's (1) built: with the half «Ingredienti» open the tap lights its six rows and opens no row; the half shut again, the row is back. **Differences from the round's photo, each named:** the bars and the rings above dim while the tile is on, and the tile's own line is drawn as today's «on» (its bar a few px shorter) — the price's light, as before this build; the script had not lit it. **Decided by Claude (cheap, undo: one line each):** a tile is filled against the dearest (as drawn), not against the whole as a riga's name is; the white ring on the tab «Ingredienti» is not drawn while the tiles are under the tile (the answer is not there); an ingrediente with no price says «—», last; the box's `parts` flag is gone (the tile opens no half any more: `MealBox`, `PlanBox`).

**The far pieces, round 3 (11 Dec night; `far/voto-probe.mjs`, `far/voto.mjs`).** Open step (a piece changes place). **Read:** rounds 1 and 2 above, the delta's «an open piece», BACKLOG W-131, W-150 (W-116 is not in the backlog's live text), `far/voto-now-360.png`, the open voto's tree on the page. **Found on the screen:** the criteria are two columns side by side (`.k-kcells` the names, `.k-knums` the points) in a panel 152 px high that scrolls (8 criteria, 5 show); the «cos'è» tile (`.k-infotile.explain`) is a sibling after the whole voto, 101 px under the tapped row at 360; it has its own «?» (a link to «Come valutiamo», W-150) and two cut lines (W-131). **Options weighed:** (V) the tile in the panel, right under its row — the delta's rule; the names and points then need one grid of rows, not two columns (the script does it with `display: contents` and `order`); (b) today with Q-461's frame; dropped: the tile over the three view keys at the box's whole width (it would cover the keys). **Drawn:** today | V, 360 and 320 — Q-470, pick V. **Critic pass:** (1) the tile is 40 px narrower in V, its lines cut sooner — named in the question; its text whole on a tap is the tile's own, not tried; (2) the criteria under it jump 52 px at each tap — the price of the rule, as round 1's legend; (3) the three view keys keep their size (fixed in the drawing: they had stretched with the panel); (4) the «?» and the text are W-150's and W-131's round, not bundled (one question, one thing); (5) a criterion low in the panel: not drawn, checked at the build.

**His answer to round 3, 11 Dec night (W-169, verbatim in BACKLOG):** «Ma non vedi che crea evidenti problemi di rendering? Cioè, crea lo spazio questa cosa. Cioè, ci sta anche, però a questo punto devi rendere tipo la colonna a sinistra dei tasti che si riadatta allo spazio che ha disponibile, e questa regola ti ho detto che deve valere sempre.» **Read as:** V stands («ci sta anche»); the empty space under the three view keys is the defect — the critic pass's (3) had «fixed» the stretched keys the wrong way; the rule is a pattern, in the delta (PAT-13: what stands beside a piece that grows fills the new space). **Answered 11 Dec:** Q-470 (V). **Built 11 Dec night** (`far/voto-built.mjs`, the real Ragù (2), 360 and 320; `far/voto-elenco.mjs`, Carote's voto in the Elenco): a new kit piece `VotoAsk` — the info tile as a row of the criteria's grid (`.k-kcols.asked`: the two columns become one grid, each cell's `order`), under its criterion, the frame over the whole tile; it tells its height, the body grows by it, the keys' column (already `flex: 1`) fills it. On the day at 360: the row 511–539, the tile 542–591, the panel and the keys' column both 480–684 (no space under the keys), the box 845; the text opened whole: the tile 542–673, the panel and the keys 480–766; the last criterion asked: its tile whole in the panel (635–684); put back: 793 as at rest. In the Elenco: the keys 558–762 as the panel. today | round | built: `far/voto-built-cmp-360.png`. **A defect found and fixed before showing:** the first build used `scrollIntoView`, which moved the whole page to the tile (the gallery's page jumped under an open sheet): now only the panel scrolls. **Checked for twins (the rule «sempre»):** the two other far pieces open at the box's whole width, nothing stands beside them.

**Built 12 Dec, a barcode's preview (Q-464 (P1))** (decided step; `LIFEOS/review/2026-12-12/preview/`: `built.mjs`, `cmp-360.png`, `built-*-320.png`, `measures-*.txt`). The server reads the box as the code would leave it — the marca made and the box read in a transaction rolled back (`core/db/dry-run.ts`, `offerFromCode`), so every number is the app's own; `addBrandFromCode` writes only on «Conferma», the kept fields left the cibo's. Kit `Preview` marks each tile by its field (`data-f`) while the planned marca is on; a tap keeps (the box read again with that field kept). **Seen on the local copy** (Carote, the Nutella code, 360 and 320): 7 tiles yellowed (kcal, the four rings, NOVA, the voto as `drawn`), Ferrero and its 400 g dashed and picked, box 679 px as the sheet's; a tap on NOVA: «NOVA 1», a thin edge; × → Lidl and Barilla only, read again the same (nothing written); «Conferma» → «Marca aggiunta», Ferrero written with NOVA 1 and 533 kcal. **Found and fixed:** each marca's colour moved while the new one was there (colours by sorted id) — the new one's last now; the band's line wrapped to three lines at 320 — the product's name alone (the critic pass (3)). **Differences from the sheet, each decided (cheap, undo: one line each):** the stati row and the micro bars are not yellowed (only their drawing differs, no value he can see); the dashed confezione has no «– €» tile (a price on what is not written would write nothing); the changes are judged against the cibo's own values (a kept field is the cibo's, so «keep his value» means the same thing); a code on a marca already there marks nothing (its values stay). **Not built:** a tile that would go shows «—» (the critic pass (3)) — no tile goes on Carote; to see on a cibo with «Di solito». Not seen: his phone.

**The «cos'è» tile, round 1 (12 Dec; `LIFEOS/review/2026-12-12/cose/`: `probe.mjs`, `looks.css`, `draw.mjs`, `sheet-*.png`, `measures-*.txt`).** Open step (a look changes; the «?» goes). **Read:** BACKLOG W-131 (with his 8 Dec crop and its «a defect first»), W-150, W-169; this proposal's round 3; delta PAT-13 «an open piece»; kit `InfoTile` `explain`, `About`, `StatoTiles`, `VotoAsk`, `RollText`; kit.css the marks (Q-462 (A)) and `.k-infotile.explain`. **Lines it rests on:** W-131 «il design dei consigli è rotto»; W-150 «il tasto del punto interrogativo… è completamente inutile»; rule 04 (free text two lines at most in a tile); W-114 (a cut line rolls); Q-462 (A) (bottom right: a tap opens). **Found on the screen** (Carote, 360 and 320): in the gruppo's (a hold), a stato's and a criterion's tile the text needs 2–3 lines and shows 1; nothing says a tap opens it; the «?» is a 40 × 49 `k-chip`, darker than its tile — his crop; RollText does not roll the line (cut by `line-clamp`, not by «…»). **Drawn** (CSS over the real markup), each without the «?» and with the corner in the tile's colour: A two lines · B the whole text · C one line rolling — Q-471, pick A. **Critic pass:** (1) A's corner would lie where two lines hold it all and no source is given — at the build, the corner only where a tap shows more; (2) B doubles a criterion's tile and the panel with it at each tap; (3) C: ≈ 20 s a pass, nothing moves under reduced motion; (4) every look leaves «Come valutiamo» without a door from a «cos'è» (W-150 asks it; the page keeps its own door); (5) A: a criterion's title stays cut until the tap, as today. **Not drawn:** the gym's advice (`LiveRun`, the same piece: not reachable on the local copy without a live session), «Come valutiamo» itself (`open`: whole, unchanged). After it: W-131's two questions (when a tile shuts; the kit's colours in its words), one each.
**Answered 12 Dec:** Q-471 (A) — his «yc». **Built 12 Dec** (`cose/built.mjs`, Carote, 360 and 320): the same heights as A in the three places, shut and tapped (`cose/built-cmp-360.png`); the corner on in all three (each has a source or more words); a tile with nothing more has none (a kit test). The gym's advice lost its «?» too (the gallery's `dal-vivo`). **Decided by Claude (cheap, undo: one line each):** the corner stays on while the tile is whole (the tap folds it again); the callers' `why` is left as data, not drawn, until W-131's next questions say where «Come valutiamo» is reached from.

**The «cos'è» tile, round 2: when it goes (12 Dec; `cose/shut-probe.mjs`, `shut-draw.mjs`, `shut-sheet-*.png`, `shut.html`).** Open step (a behaviour of a pattern). **Read:** BACKLOG W-131 (1), W-130, W-150; the delta's PAT-51 «a cos'è tile»; kit `InfoTile`, `PlanBox` (`setCrit` on a misura's pick), `FactRow` (its outside tap for the choices). **Found on the screen** (5 gestures × 3 places, 360): the gruppo's and a stato's tile shut only at their own key; a criterion's also at a tap on a misura or outside the box (§191: one state for misure and voto). **Drawn:** open | (a) | (b) after one tap on the kcal tile, 360 and 320 — Q-472, pick (b). **Answered 12 Dec:** Q-472 (b); built 12 Dec (slice 17: after a tap elsewhere or outside the box each place shuts, a scroll keeps it, a stato stays picked). **Critic pass:** (1) under (b) the gruppo's needs another hold to read again; (2) under (b) a scroll keeps it — (c) adds that; (3) (a) changes §191 (a misura picked would leave the criterion open); (4) under (b) a tap on another key does its job and shuts the tile — as any piece that shuts on an outside tap; (5) the tiles nobody opened stay — his «alcune permanenti».

**The «cos'è» tile, round 3: the app's words in it (12 Dec; `LIFEOS/review/2026-12-12/parole/`: `probe.mjs`, `draw.mjs`, `looks.css`, `sheet*.png`, `measures-*.txt`).** Open step (a look of a pattern). **Read:** BACKLOG W-131 (2), W-150, Q-471, Q-472; kit `About` (`AboutTile`, `AboutText`), `InfoTile` `explain`, `Glyph`, `tokens.css`, kit.css `--crit-*` and `.nut-*`; `i18n/about.ts`, `judgements.ts`; VIS-21. **Lines it rests on:** W-131 «usa i loro kit, quindi colori e stili del carattere? O icone? E colori come misura di bonta di alcune percentuali?»; VIS-21 «≥ 70 filled dot, herb … < 40 ring, tomato»; rule 03 (a channel never repeats another); rule 04 (two lines at most). **Found:** the words are one string (`what + touches`); the app words in them are criteria names (seven names quoted «…», 23 written in `about.ts`, counted) and nutrients, which have a kit colour and glyph; a criterion's colour is by its place in its voto (`--crit-${i % 6 + 1}`), not its own — so a name gets the criteria's type, not a colour; the percentages are rules («almeno il 10 %», «all'80 %»), and the one judged number is a criterion's points in the head. **Drawn** (spans over the real markup, Carote, 360 and 320, shut and tapped): A today · B words in their colours · C B with glyphs — Q-473, pick B. **Critic pass:** (1) C: a line more on the criterion at 320, a glyph wrapped from its word at 360 (would need `nowrap`); (2) the head's «0 su 27» already repeats the row's «−27/27» (in A too: rule 03, named, not this question's); (3) a build needs the words marked in the text (a term list per family, or «…» read as a criterion), not only CSS — the kit learns words by key, as `AboutWords` does; (4) colour alone carries no meaning for a reader who cannot tell the hues: the word stays, so nothing is lost (B is a second channel, not the only one); (5) not drawn: the gym's advice and Trend's tile — the same `InfoTile`, its words have no nutrient names today.
**Answered 12 Dec:** Q-473 (C) — his «yc», then, during the build, «Wait, do c, i prefer with icons too». **Built 12 Dec** (`parole/built.mjs`, `built-cmp.png`, `measures-built-*.txt`; Carote, 360 and 320, shut and tapped): the heights are C's in all three places (criterion 214×114 tapped at 320, as drawn); 11 words marked by the app's list, none wrapped from its icon (the drawing's defect at 360, fixed by `nowrap`); «0 su 27» with its ring, tomato. **Decided by Claude (cheap, undo: one line each):** «100 kcal» marks «kcal» only (a number is not an app word); the icons are the kit's `xs`, 12 px, against the drawing's 14; the criteria names keep no icon, as drawn. Kit photos: `scelta`, `voto` changed (the rest reverted by pixel diff, noise).

**Built 11 Dec night, the marks (Q-462 (A)):** only CSS; what differs from the sheet's photos and why is in tasks, slice 11. **Decided by Claude (cheap, undo: one selector each in kit.css):** no mark on the views' dots, the live gym's steppers, the dock's chips, a number in a line.

**Answered 11 Dec:** Q-462 (A), Q-463 (M1), Q-464 (P1), Q-465 (D1), Q-466 (a) — his «yc» on the sheet. In `delta.md`. **Decided by Claude (cheap, undo: swap the slices):** the build starts with the delete of a marca and a confezione, before the 14 far pieces — it is what stops new wrong things (this proposal, «W-163», «Order»).

**Built 12 Dec, the archive's door (Q-465 (D1), Q-466 (a))** (decided step; `LIFEOS/review/2026-12-12/archive/`:
`shots.mjs`, `count.mjs`, `day.mjs`, `held.mjs`; `list-*.png`, `open-*.png`; `day-before.txt` = `day-after.txt`,
`open-before.txt` = `open-after.txt`). **Seen on his 10 Dec copy:** under «Disusati» 32 cibi and 10 pasti with the
bin, the export's count exactly (his 2 archived esercizi are merged ones); one open: «Ripristina» green, the bin
red; «Ripristina» → «Ripristinato», back in the list; the bin on it again → «Archiviato» (it is used); «Elimina»
from the archive → «Eliminato», gone from every list; his 4 Nov, with Muffins and its marca Vale deleted, reads the
same text, shut and with its pasto open (macros, micros, 851 kcal); Caffè macinato → «È ancora in «CAFFÉ»: toglilo
da lì». Measures at 360, 390, 320: none. The local copy put back after. **Found on the way:** 9 of his 32 archived
cibi could never go — their own marca counted as «a child that holds it». **Decided by Claude (cheap, undo: one
line each, the build's commit):** (1) a cibo's marche and confezioni go with it and come back with its «Annulla»
(one stamp; a marca of a deleted cibo would otherwise still answer a barcode); (2) a thing merged into another
(«Unisci») is not listed — it lives on in the kept one, restored it would be a twin (10 of the 58); (3) a pasto
holding it refuses even when that pasto is archived too (restored, it would have lost a part); a ciclo naming it
refuses too (a ciclo is a plan, not a day); (4) the refusal names the pasto and never offers «Archivia» again; (5)
the archive's read is one statement, paid for by the Elenco's second read of the prefs (`notTwins` now comes with
`readClock`). **Not reached:** his 5 archived cicli — the Elenco has no list of cicli (session 10, «Il Piano»).
**Differences from the drawing** (`sheet2/arch-D1-360.png`, `arch-open-360.png`): the shut row has its uses but no
voto, strip or group drawing (the drawing copied a live row's; the archived are not judged), and open it shows its
name and the two keys only, where the drawing kept a live box's contents above them — Q-474.

**Q-474** (12 Dec; Q-465 (D1)'s open box): **an archived thing, open: what does it show?** See the backlog. **Answered 12 Dec:** Q-474 (a) — his «yc»: as built, nothing to add.


## W-145, the sort keys' round (12 Dec; `LIFEOS/review/2026-12-12/sort/`: `probe.mjs`, `A.css`, `B.css`, `C.css`, `measures-*.txt`, `sheet-360.png`, `sheet-320.png`, `index.html`)

His words (W-145, 5 Dec night): «poi le tile di ordinamento sono quasi sempre troppo grosse.» The lines it rests on:
PAT-42 «the keys are one band of tiles, no label tile, one row that scrolls sideways, never wraps»; VIS-105 «controls
drawn 40 … and 32 (a pill, a chip, a door) with 14 px words … every one touched over 44»; PRD-30 «a new piece copies
the look of the pieces he approved»; Q-411 (A) the riga's rows at one height, 28 px; W-40 the marche row «più sottili».

**The count.** One band for every list: `.k-sortband` in kit `Collection` (the Elenco's lists, `ShelfList`,
`RouteShelf`, the add's `AddTile`), `SortChips` (the gallery) and `ChoiceList` (a riga's marca choice). Measured today:
every key 32 px, 14 px words, 8 px apart, 12 px above and below the band. Cibo: 8 keys and «Disusati», 5 in view at 360,
4 at 320; Corpo: 4, all in view; the add: 7 type chips, «Disusati», then «Adesso · Uso · Nome» — 3 of 10 in view, no
sort key.

**Three looks, each 28 px with 12 px words** (VIS-105 would gain a third control height, so the one already approved
for a row under a riga is the one used): A «Sottile» framed as today, 4 px apart; B «Segmenti» the keys joined;
C «Quieto» no frame when off. Each: 6 of Cibo's keys in view at 360, 5 at 320; band 28 px. Pick A — the only one
that copies an approved look; C drops the tiles' frames (VIS-111), B is a shape he has not seen. **Q-489**, in the
backlog. Next, after it: the add's order (no sort key in view).

**His answer (12 Dec, chat; verbatim, whole):** «yc, ricordati che vengono usate anche altrove» — Q-489 (A). Read as
(Claude): A on every place the band is drawn, not only the two photographed. **Built 12 Dec** (`kit.css` `.k-sortband`,
one rule for its three pieces; the band's own 2 px padding dropped too, so `SortChips` alone is 28 px, not 32):
`probe.mjs built` pixel-equal to `A-*.png` on the Elenco (Cibo, Corpo) and the add at 360 and 320 (0 pixels off);
`other.mjs` — the gallery's four bands (`#cerca`, `#aggiungi-tile`, `#collezione` ×2) 28 px, keys 28, words 12.
Not opened: a pasto's add of righe (`LineAdd`, the same `Collection`). A riga's marca choice draws no keys (`ChoiceList`
in row mode). The area chips and the Elenco's shelves are not this band (PAT-95, navigation): unchanged.
**Critic pass (320):** (1) 12 px words on keys 28 high — the size of the marche row's meta (W-40), read at 320: fixed,
nothing cut; (2) the band's 44 px finger strip reaches 8 px past each key, inside the 12 px gaps: no overlap with the
search field or the first row; (3) a key's text no longer matches the shelf chips above it (14 px) — named in the
delta: the shelves are navigation, a different piece; (4) the add still hides its sort keys at the end — the next
question; (5) not seen on his phone.

**The add's order (12 Dec night, his «yc go on»): already decided, never built.** Q-290 (a), his «yc» 3 Dec
(one-collection proposal §11): «the sort keys first on the band, a thin line, then the filter chips — the key on
is always seen». The kit drew the filters first since. Built in kit `Collection` (one band, every place):
`probe.mjs keys` at 360 — the add «Adesso ↓ · Uso · Nome», the line, then the types (Ingredienti, Assunzioni in
view); Corpo all in view; **Cibo's «Disusati» now past the edge at 360 and 320** (after 7 keys) — the cost Q-290 (a)
took (food-data proposal: «the one he will use least»). The two deltas that still said «filters first» fixed.
Undo: `git revert` the commit.

## A number in a line, round 1 (13 Dec; `LIFEOS/review/2026-12-13/misnum/`: `count.mjs`, `oggi.mjs`, `looks.css`, `draw.mjs`, `sheet.py`, `sheet-360.png`, `sheet-320.png`, `index.html`)

Open step (a look changes on a pattern; tasks 7's «not moved»). **Read:** this proposal's R4 and «The mark at rest»; kit.css
the marks' note (Q-462 (A)) and `.k-editable` (Q-391 (B)); kit `MisuraNumber`, `MicroSky`; BACKLOG W-126, W-149, W-165, R-311.
**Lines it rests on:** W-126 «la linea tratteggiata sotto… è orribile… rompe tutti i design»; R4 «one mark for "you can
change this"»; Q-391 (B) «a tile he can change carries a small corner in its own colour, top right… while it is changed the
tile's own edge is drawn 2 px inside»; Q-462 (A) «a row where every tile opens carries the mark once, on its first tile»;
Q-304 (a) a micro's name, tapped, says what it is.
**The count** (the local copy, every box open, `.k-misnum` outside a `.k-editable` tile): a cibo's box — 16, every micro's
amount (Carote; a factor too when a stato is lit on its own box); Oggi — 3: the dock's count (W-123, its own study) and the
sonno's two times (the clock, tasks 5, W-133); Andamento's chart head (an old page, rule 12). So this round is the micros.
**Drawn** (CSS over the real markup, nothing built), each with no dashed line and the field with no rim:
A «La cella» — every row he can change carries the fact tiles' corner; typed, the row's 2 px edge · B «Una volta» — the corner
once, on the grid's first row · C «Il numero in cella» — the amount alone a small darker tile with the corner. Gesture in all
three: a tap on the amount opens its field (R6; today a hold), a tap elsewhere on the row says what it is (Q-304 (a), kept).
**Measured** (360 and 320): the grid 236 → 228 px (the dash took 1 px a row), the same typed or not; C's amount cell 39 × 22.
**Critic pass:** (1) A puts 16 corners in one grid — the same as a row of fact tiles, one each; B saves them but the other 15
rows say nothing (W-149 «va intuito anche solo al vederle»); (2) C is a new shape (a tile in a row of tiles), PRD-30;
(3) the amount's target is its own 44 px, not the whole row (the row's tap is the «cos'è»); (4) a lit stato's factor is a second
number in the same row — in A and B one corner says both, in C each its cell; not drawn (no lit stato on the copy);
(5) R-311, a micro not stored, typed from «—»: not in this round. **Q-490**, pick A (it copies the approved fact tile).

**Answered 13 Dec:** Q-490 (A) — his «yc». **Built 13 Dec** (tasks, slice 26): the drawn CSS moved into `kit.css` under
`.k-msky-row.k-editable` (the one corner rule, `.k-editable::before`), `MicroSky` marks the row and opens the amount and the
factor on a tap. Measured: 0 pixels off the drawn A (`misnum/drawn/`, `tap.mjs` for the gestures).
**Decided by Claude (cheap, undo: drop `tap` on the factor's `MisuraNumber`):** a lit stato's factor is typed by a tap too,
one gesture for every number in the row.

## A number in a line, round 2: the dock's count (13 Dec; `LIFEOS/review/2026-12-13/dockn/`: `probe.mjs`, `looks.css`, `draw.mjs`, `ring.mjs`, `sheet-360.png`, `sheet-320.png`, `index.html`)

Open step (a look changes on a pattern; tasks 7's «not moved», the next after slice 26). **Read:** round 1 above; kit `Dock`
(`Chip`, the count's `MisuraNumber` with `tap` since Q-476 (a)), kit.css `.k-dockchip.count`, `.k-editable`; BACKLOG W-123, W-126,
W-156, Q-476. **Lines it rests on:** W-126 «la linea tratteggiata sotto… è orribile»; R4 «one mark for "you can change this"»;
Q-391 (B) the corner top right, the tile's edge 2 px while typed; W-123 «se tocco troppo non mi fa modificare» → Q-476 (a) two
visible targets, the count typed by a tap, the step added.
**The count** (round 1's `oggi.mjs`): on Oggi three dashed numbers left — the dock's count and the sonno's two times (the clock,
W-133, its own study). This round is the count; the gesture is already a tap, only the look is open.
**Drawn** (CSS over the real chip; the passi chip, 4.704): A «Il chip» — the corner at the chip's top right; typed, the chip's
2 px edge · B «Il numero» — the number's half (up to the hairline) is the cell: the corner at its top right, by the hairline;
typed, the edge round the number only. Both: no dash; the chip's 2 px green focus outline (`ring.mjs`: the chip's own
`outline` while its field has the focus) goes while typed, as slice 23 did for a ring.
**Measured** (360 and 320, the same): today and A 131 × 32, B 126 × 32 (the 8 px gap becomes the number's padding); the step
49 × 30 in all.
**Critic pass:** (1) A's corner falls over «+500», a key that adds, not a value typed (R4 says what the tile does — here half of
it lies); (2) B's cell is the number alone, the glyph stays outside it, so its typed edge starts mid-chip, square on the
hairline's side; (3) B narrows the chip 5 px — at 360 the strip shows the same chips whole; (4) the water chips have no count,
untouched. **Q-491**, pick B.

**Answered 13 Dec:** Q-491 (B) — his «yc». **Built 13 Dec** (tasks, slice 27): the drawn CSS moved into `kit.css` under
`.k-dockchip.count`; 0 pixels off the drawn B (`dockn/drawn/`).

## The clock, its count before step 4b (13 Dec; `LIFEOS/review/2026-12-13/clock/`: `count.mjs`, `profilo.mjs`, `sheet-360.png`)

Decided step (Q-389 (a) folded in Q-390 (a): «1 every place counted… with a photo at 360»; this proposal's step 4 (b)).
**Lines it rests on:** W-133 «unificare il comportamento, codice, design, tutto dell'orologio, vedere dove compare, dove no,
dove dovrebbe… molto spesso è troppo grosso e il design troppo semplice».
**On screen** (the local copy, his 10 Dec day, 360; `count.mjs`): one piece everywhere — kit `ClockPicker`, two rings of
hours, then the minutes, three keys (save · «Senza orario» · cancel). (1) Oggi's rail: 12 voci, each time a tap opens the
clock under its voce, 276 × 368 px; (2) the sonno's box: «00:30–07:00», each end opens the same clock (no «Senza orario»: a
span's end stays), 276 × 368; the ends are still dashed (W-126) and so is «Qualità —»; (3) Profilo «La giornata inizia alle»:
`Field` `time` → `TimeInput` → the same clock, 304 × 368. On his phone (649 px in Chrome) the clock takes 57 % of the screen.
**By code** (the second list, `ClockPicker`, `TimeInput`, `type="time"`): the same `Field` `time` on old pages only (rule 12) —
`/voce/[id]` and `/aggiungi/[kind]` (`EntrySheet`, start and end), the composer's «Quando» (`MealWhen`), the Piano's «Questa
volta» (`ThisTime`), a blocco's «at» (catalog field), the Spesa (`MovementForm`). The two lists agree: one clock, three current
places.
**Shown, never set:** the gym's `ClockKey` (a timer), the sonno's chart and «di solito 01:01–08:40», the week's 24-hour
columns. **Where a time should be set and is not:** the gym's setup time (W-129 (1)) — no clock there.
**Next (step 4b, tasks 5):** the clock's 6–8 families drawn in the night's ends, the rail and the profilo, his pick; the
sonno's dashed ends go with it.

## The clock's families, round 1 (13 Dec; `LIFEOS/review/2026-12-13/clockfam/`: `families.js`, `looks.css`, `draw.mjs`, `bands.json`, `sheet.py`, `sheet-360.png`, `sheet-320.png`, `index.html`)

Open step (a kit piece's look; step 4b, tasks 5). **Read:** this proposal's step 4, R1, R6, R10 and «The clock, its count»; BACKLOG
W-133 (and its Q-389), W-129 (1), W-177 (1); `visual.md` VIS-60, VIS-86; `design.md` rules 3–6; kit `ClockPicker`, kit.css `.k-clock`.
**Lines it rests on:** W-133 «unificare… tutto dell'orologio… troppo grosso e il design troppo semplice… range di fasce orarie
migliori… o piu probabili»; design.md 3 «one sheet of 6–8 different families, each named after its source… in ≥ 3 of its places,
at the kit's own sizes»; VIS-86 «hours… then minutes… three icon tiles save · no time · cancel»; R10.
**The bands** (`bands.json`, his export of 12 Dec): how often he did that thing at each hour — the Porridge (91, middle half
09:08–15:37), a night's start (62, 23:39–01:00), a night's end (06:44–08:22), the day's start: the share of nights asleep at each
hour (≥ 95 % 03:00–05:59). Only «his usual» is drawn; «the advised» band is step 4c (the hours engine), not here.
**Drawn** (over the real clock, its keys cloned; nothing built): A «Il quadrante» (today's `ClockPicker`) · B «La rotella» (the phones'
wheel) · C «Il righello» (VIS-60's hours across, the sonno chart's axis) · D «Le ore probabili» (R5's row of choices) · E «Il passo»
(kit `StepEnds`) · F «La griglia» (a calendar's grid). In all: a tap on the time types it (Q-490 (A)'s gesture), the three keys kept.
**Measured** (height; 360 and 320 the same): today 368 (rail and sonno 341 at 320) · A 184 · B 168 (140 with no «no time») · C, D, E
118 · F 220. Widths: the clock's own (276 the rail and sonno, 304 Profilo at 360; 236, 264 at 320).
**Critic pass** (on the 320 sheet): (1) fixed: D's ✕ and E's numbers spilled at 236 px — ± became the ends of the value's tile;
(2) fixed: A's time beside the dial was cut at 320 — it sits in the dial's middle; (3) fixed: a night's band was split at the ruler's
two ends — the ruler and the strip start 12 h from his peak; (4) the band is green everywhere (the drawing's fallback): at the build
it takes the voce's own colour (`--fam`; the sonno's lilac); (5) named: F's keys are 37 px wide at 320 (under 44), E's strip has no
hours on it, B shows his hours only for the three rows in view — each a reason C is the pick. `round-lib`'s findings left: the dial's
hole (an «empty band», A's own shape), the sonno's «column off 12 px in k-section» (on today's clock too), D at 320 the time's tile
6 px off the tiles above. **Q-492**, pick C.

**Answered 13 Dec:** Q-492 (C), his «c ma fallo meglio, tile migliori eccetera».

## The clock's families, round 2: C's tiles (13 Dec; same folder: looks C1–C3 in `families.js`, `looks.css`, `sheet2.py`, `round2-360.png`, `round2-320.png`)

Open step (a look of the picked family). **Lines it rests on:** his «c ma fallo meglio, tile migliori»; Q-391 (B) the corner «you can
change this»; W-127 the drawing behind, the tile washed in its colour; R10; PRD-30 the approved look.
**What was plain in C:** «−15 · +15» bare keys, a flat grey time, the skyline thin with 10 px hours, the line over the hour labels.
**Drawn** (same places, widths and data as round 1): C1 «Due tile» — the ruler a tile washed in `--cf`, bars drawn behind (the
middle half of his hours lit, the rest faint), hours 12 px, the line with a dot, − · + as the tile's ends; the time a tile with the
corner · C2 «Il solito» — C1 + his usual in the ruler's corner · C3 «Sull'ora» — the time a light tile riding the line, the ruler
taller, the keys the whole row. **Measured:** C1, C2 126 px; C3 138; keys ≥ 44 px at 320 in all.
**Critic pass** (320): (1) fixed: C3's «+15» spilled at 236 px — ± moved to the ruler's ends; (2) fixed: C2's note was cut in the
time's tile — moved into the ruler's empty corner; (3) fixed: C2's line crossed its note — the line starts under it; (4) named,
for the build: C3's time tile at a ruler's end (00:05) must be held inside the tile (its left clamped in code; the drawing's CSS
does not); (5) named: the band is still the drawing's green (the voce's `--fam` at the build). **Q-493**, pick C3.

**Round 3 (13 Dec, his «perché l'hai fatto verde?… prendere gli stili generali dell'app… più sottile»; same files, round 2's
photos kept in `clockfam/round2/`, its CSS in `looks-round2.css`):** the green was a slip of the drawing (no `--fam` outside a
voce's box, so `--herb`); now the look every box shares (`--vt`/`--vs`, the voto's tile ground), bars in ink (lit 50 %, the rest
16 %), no hue — so the build needs no colour per voce. Thinner: the ruler 40 px (C3 52), the keys drawn 36 and touched at 44
(PRD-12, as the live gym's keys), the time at 16 px. The drag drawn working (`drag.mjs`): the time follows the finger, 5 minutes a
step, 0.05 ms a move (max 0.10), saved only by ✓. **Measured:** C1, C2 98 px; C3 110. **Critic:** C1, C2 «2 looks in one row»
(the time's tile beside the kit keys) — C3 has none; the rest as round 2. Q-493 stands, pick C3.


## A number in a line, round 3: the sonno's ends (13 Dec; `LIFEOS/review/2026-12-13/sonnoends/`: `probe.mjs`, `looks.css`, `draw.mjs`, `sheet.py`, `sheet-360.png`, `sheet-320.png`, `index.html`)

Open step (a look changes on a pattern; tasks 7's «not moved», the last dashed numbers on Oggi). **Read:** rounds 1 and 2
above; kit `ChartHead` (`parts` with `onTap`, Q-387 (a)), kit.css `.k-chead-val`, `.k-misnum`, `.k-editable`; `useVoceClock`;
BACKLOG W-126, W-133, Q-490, Q-491. **Lines it rests on:** W-126 «la linea tratteggiata sotto… è orribile… rompe tutti i
design»; R4 «one mark for "you can change this"»; Q-391 (B) the corner top right, the tile's edge 2 px while changed; Q-491 (B)
«the corner on the count's own half… the edge only round the number» (two targets in one tile: each its own cell).
**The count** (`probe.mjs`, the sonno's box open on the local copy): two dashed pieces, the ends «00:30» and «07:00» in the chart
head's value tile (`ChartHead` `parts`), each 32 × 20; a tap on either opens the clock under the voce. «Qualità» already carries
the corner (`FactRow`, slice 1). After this, no `.k-misnum` on Oggi keeps its dash.
**Drawn** (CSS over the real head, nothing built; the open end marked by a class, the build's `aria-expanded`): A «Il tile» — the
value tile carries the corner once; an end open, the whole tile's 2 px edge · B «Due celle» — each end its own tile with the
corner, the «–» becomes the 4 px gap, the cells share the row; an end open, only that cell's edge.
**Measured** (`draw.mjs`): at 360 the head one row in all (246 × 28): today and A the value 97 wide, its ends 32 × 20; B the value
99, each cell 48 × 28. At 320 the «di solito» tile takes its own row today and in both (not new); B's cells 88 × 24.
**Critic pass:** (1) fixed: B's first draw put «di solito» on a second row at 360 — the cells' padding 12 → 6 px; (2) fixed: at
320 B's cells left half the row empty (rule 04) — they grow to fill it; (3) A marks one tile with two targets: which end is open is
said only by the clock's own time (R6 «what a touch does is visible before it»); B marks each target, as Q-491 (B); (4) B drops
the «–»: the span reads as two tiles, bed then wake; the labels keep «A letto», «Sveglia» and the chart under it draws the
span; (5) B's cells are 48 wide, the touch 44 or more (PRD-12), A's ends 32 wide (their 44 is the `::after` alone).
**Q-494**, pick B.

**Answered 13 Dec:** Q-494 (B) — his «yc». **Built 13 Dec** (tasks, slice 30): kit `ChartHead` draws each part with a tap as
its own cell (no «–»), `aria-expanded` from `useVoceClock`; the CSS in `kit.css` `.k-chead-val.ends`. 0 pixels off the drawn B
(`sonnoends/drawn/`) at 360 and 320, at rest and open; each end marks itself open, a second tap shuts (`built/see.mjs`).

## Step 4c, the hours engine: «the advised» band (13 Dec; `LIFEOS/review/2026-12-13/hours/`: `reports/Best hours per daily thing.md`, its three notes, `model/draw.py`, `model/model-10dec.png`)

Open step (a model, rule 1; tasks 6). **Reading list:** W-133 and Q-389 (a) step 3–4; this proposal's step 4 and rounds 1–3 of
the clock («Only "his usual" is drawn; "the advised" band is step 4c»); `model.md` §5–§7 (MOD-43 references, MOD-51, MOD-60,
MOD-64, MOD-65); `core/day/hours.ts` (the usual, built); `core/engines/time/relations.ts` (`MEAL_SESSION`, ISSN 2017);
`core/food/compounds.ts` (the last coffee, Gardiner 2023; his usual bedtime); `core/engines/hydration/hydration.ts` («≤ 0.3 l in the
2 h before bed»); memories most-scientific-model, usual-inside-a-standard, model-as-picture.
**Lines it rests on:** W-133 «range di fasce orarie migliori per quella cosa... o piu probabili... un motore molto intelligenete e
completo»; Q-389 (a) «3 the science per type... sourced, as bands; 4 the engine's model in `model.md` (layers: his usual, the advised,
what the day already holds, now) drawn on one of his real days»; MOD-60 «Relations are declared on types and computed, never typed:
before/after with a gap (pre-workout 0–3 h, post 0–2 h, pre-sleep 0–3 h, caffeine 6 h before bed)».
**His export, per type** (`(5)`, done voci with a time; middle half of the hour): meal 442 (11:01–19:26), water 205, intake 128
(creatina 62, caffè 69; 07:30–12:35), sleep 62 (bed 00:00–01:00 over the last 30 nights, median 00:43; wake 06:44–08:58), session 53
(08:01–11:39), weigh_in 48 (07:04–09:28), steps 31.
**The science** (`deep-research`, three Sonnet researchers and a writer; abstracts and position stands, the report says where):
the evidence speaks **relative to an anchor** almost everywhere — his bedtime, his wake, the session, a meal — and almost never in
clock hours (the one absolute, «bed 22:00–22:59», Nikbakhtian 2021, is observational and not significant in men: not adopted).
| | Thing | Band | Anchor | Evidence |
|---|---|---|---|---|
| A | bed | his own regular hour (regularity beats duration) | his usual | strong, observational (Windred 2024) |
| B | wake | bed + 7–9 h | that night's bed | guideline (AASM/SRS, NSF 2015) |
| C | weigh-in | wake → first food or drink | wake | convention (Turicchi 2020) |
| D | pre-workout meal | session − 3 h → start | session | weak (Burke 2011; ISSN 2017; already `MEAL_SESSION`) |
| E | meal after | session end → + 2 h | session | moderate; total protein matters more (Schoenfeld 2013) |
| F | coffee | until bed − 8,8 h (107 mg; 13,2 h for 217 mg) | bed | meta-analysis (Gardiner 2023; already `compounds.ts`) |
| G | last meal | until bed − 2…4 h | bed | weak, a judgment (Vujović 2022) |
| H | protein snack | bed − 30 min, 30–40 g | bed | position stand (ISSN 2017) |
| I | water | until bed − 2 h | bed | consensus (AAFP 2025; already `hydration.ts`) |
| J | session | ends ≥ 2 h before bed | bed | weak–moderate (Stutz 2019, Frimpong 2021) |
| K | creatina, first meal, steps | no band: any hour | — | creatina timing «not supported» (Candow 2022) |
Not supported, so not drawn: «wait 90–120 min after waking for coffee» (no trial; Lovallo 2005).
**The model** (for `model.md`, after his pick; one truth: MOD-60 grows, no new engine): a type declares its **advised hours** as
MOD-60 relations — an anchor (wake · bed · a session's start or end · a meal), a gap [min, max], its source and its strength
(guideline · meta-analysis · position stand · convention · «stima»). The anchors are read from the day itself — its own night, its
sessione, done or previsto — else his usual (bed and wake: the middle of his last 30 nights). The band behind the clock is two
layers on the same ruler: his usual (built, slice 29) and the advised (these rules); a type with no rule draws none. The rules
already in code move into the one declaration (`MEAL_SESSION`, the last coffee, water before bed) — the numbers unchanged.
**Drawn** on his 10 Dec (woke 06:30, Pull 07:35–08:33, usual bed 00:43): `model/model-10dec.png`, the rows lettered A–K as the
table. On that day: weigh-in 06:36 (C ✓), Savoiardi 06:50 (D ✓), Porridge 09:45 (E ✓), coffee 06:51 and 13:35 (F ✓, the band ends
15:55), woke 06:30 after bed 00:00 (B: 6 h 30, under the 7 h band), the 21:33 Purè (G: in band, bed − 3 h 10) and the 21:34
Porridge (H: a protein snack 3 h before bed, not 30 min) — G and H say different things about the same evening.
**Critic pass:** (1) G and H overlap (a meal 2–4 h before bed against a protein snack 30 min before): a pasto's role decides which
rule reads it — Q-504; (2) the strength drawn as the band's shade is a new mark (a look, not decided here: the clock's next round);
(3) the weak rules (D, G, I, J) shown with the strong ones could read as equally sure — Q-503 (b) is the other way; (4) named: a
day with no night yet (today before sleeping) takes his usual bed, so the bands move once the night is typed.

- **Q-503** *(the advised band's rules, a model — rule 1; Rests on: the report's table, his export `(5)` per type, `relations.ts`,
  `compounds.ts`, `hydration.ts` opened 13 Dec)* Which rules draw «the advised» band behind the clock? **(a) recommended:** all
  ten rows A–J, each anchored on the day's own voci (else his usual), its source in «Come valutiamo», the weak ones said «stima»
  (PRD-22); none where the evidence gives none (K) · **(b)** only the ones with a guideline or a meta-analysis (A, B, E, F) — the
  rest drawn nothing · **(c)** no advised band: the clock keeps only his usual (built). Answer «Q-503 a/b/c».
- **Q-504** *(one evening, two rules — G and H; Rests on: his 10 Dec, the 21:33 Purè and the 21:34 Porridge proteico, 3 h 10 before
  his usual bed)* What is a late Porridge proteico? **(a) recommended:** a pasto with mostly protein and few kcal (the line between
  them a number I propose from ISSN's 30–40 g) reads H, the protein snack, «≈ 30 min before bed»; every other pasto reads G, «until
  bed − 2…4 h» · **(b)** every pasto reads G; H is left out · **(c)** you mark a pasto as «spuntino prima di dormire» yourself. Answer
  «Q-504 a/b/c».

**Answered 13 Dec:** Q-503 (a), Q-504 (a) — his «yc». Q-504 (a)'s line, counted on his export `(5)` (his pasti after 20:00,
median of each): ≥ 30 g protein (ISSN's low end) and ≥ half the kcal from protein — the Porridge proteico (533 kcal, 31 g, 23 %)
is a pasto, «MERLUZZO al sugo» (262 kcal, 38 g, 58 %) a snack, «Merluzzo al sugo con ceci e carote» (340, 42 g, 49 %) just a
pasto. So on his 10 Dec the 21:34 Porridge reads G (in band), not H. The snack's band is bed − 60 → bed (ISSN «≈ 30 min», a
reading of it, stima). Undo: `git revert` of this commit and of the build's; the clock keeps only his usual (Q-503 (c)).

## Step 4c, round 1: «the advised» on the clock (13 Dec; `LIFEOS/review/2026-12-13/advised/`: `probe.mjs`, `advised.js`, `looks.css`, `draw.mjs`, `sheet.py`, `sheet-360.png`, `sheet-320.png`, `index.html`)

Open step (a look: a new layer on the clock; his «yc», bare, 13 Dec, read as the order's next step up to this stop).
**Reading list:** this proposal's clock rounds 1–3 and «Step 4c» (its critic pass (2): «the strength drawn as the band's shade is a
new mark … the clock's next round»); kit `ClockPicker` (`.k-clock-sky`, `.k-clock-ticks`, `.k-clock-mark`), kit.css the clock, `.k-tb
.band` and `.k-tb .plan` (the bullet's zones and its planned hatch), `.k-shape.planned` (a previsto's hatch), `Fascia` (PAT-52, a
ruler under its bar); `advised.test.ts` (the spans on his 10 Dec); rules 03, 10; memories options-as-css-over-real-markup,
no-hue-fallback. **Lines it rests on:** his round 3 «perché l'hai fatto verde?… prendere gli stili generali dell'app… più sottile»;
Q-503 (a) «the weak ones said "stima"»; «The band behind the clock is two layers on the same ruler: his usual … and the advised».
**Drawn** (CSS over the built clock, his 10 Dec on the local copy; the spans of `advised.test.ts`; where two overlap a sure rule wins
over a stima; no hue, the kit's ink): A «La fascia» — a 4 px strip on the bars' foot, PAT-52's ruler under a bar: solid where the
rule is sure, the k-tb plan's hatch where it is a stima · B «Il fondo» — the ruler's ground washed over the advised hours behind the
bars (the k-tb band's wash), a stima hatched as a previsto · C «L'ombra» — the hours outside veiled, a stima half veiled. Places:
the Porridge 09:45 (D 06:30–07:35 stima, E 08:33–10:33 sure, G 06:30–22:43 stima), a coffee 06:51 (F 06:30–15:43), the sonno's wake
06:30 (B 07:43–09:43: he woke before the band, 6 h 30 asleep). **Measured:** the clock 110 px in every look and place, 360 and 320
(no look adds height; A moves the bars up 5 px).
**Critic pass:** (1) fixed: C's veil covered the time tile — the time and its line go over it; (2) fixed: A's sure part read as the
hatch — 4 px, the sure part darker; (3) B and C draw on the bars' own place, so his usual and the advised share one channel (rule
03); A gives each its own; (4) named: G (a pasto until bed − 2 h) hatches most of the day in every look — Q-503 (a)'s price, little
said; (5) named: in A the line's dot sits on the strip, so the span under the time is hidden where it matters most (09:45 in E) —
at the build the dot goes to the bars' foot above it; (6) named: whether the time is in or out of the band is said only by the
drawing, no word (rule 03); (7) `round-lib`'s two findings («gaps 8/12/16 px in k-section», «empty band 24 px») are the open clock's
own, the same on today's clock — not this round's. **Not drawn:** the sonno's bed (A, a stima ± 30 min on his usual bed: it repeats
his usual bars, rule 03 — at the build none drawn where the rule's anchor is his usual itself), water, the weigh-in, a sessione.

- **Q-505** *(the advised hours' look on the clock; Rests on: the three places on his 10 Dec, `sheet-360.png`, `sheet-320.png`, the
  clock 110 px in each, kit.css `.k-tb .band`, `.k-tb .plan`, `Fascia` opened 13 Dec)* How is «the advised» drawn on the clock?
  **(A) recommended:** a thin strip under the bars, solid where the science is sure, hatched where it is a stima — your usual stays
  the bars, the advised the strip, one place each · **(B)** the ruler's ground lit behind the bars over the advised hours · **(C)**
  the hours outside the advised darkened. Answer «Q-505 A/B/C».

**Answered 13 Dec:** Q-505 (A), his «yc». Undo: `git revert` of the build's commit (the clock keeps only his usual).
**Built 13 Dec (slice 32):** the anchors and each voce's spans from the page's own data (`features/day/advised.ts`, no read of
its own; the floors' row of `/oggi` says the 1,5 KB it adds and the next cut), the strip in the kit (`ClockPicker` `advised`,
`advisedRuns`, kit.css `.k-clock-advised`). **Against round A** (`advised/built-cmp-360.png`, `-320.png`, the same three
places): the same strip, height 110 px; differences, each decided: the line's dot sits over the strip (critic (5)); the
Porridge's G ends 23:00, not 22:43, and the wake's B is 07:00–09:00, not 07:43–09:43 — the day's own night and tonight's
logged bed, not his usual (Q-503 (a) «anchored on the day's own voci»; the round had used his usual for all). Named, open:
the line is 9 px between the time and the dot (15 before); on 10 Dec he woke at 06:30, before B's band — said by the
drawing only.

## W-177 (1), taps against holds: the count (13 Dec; code only, not yet on the screen)

Open step (a gesture rule; his «intanto andiamo avanti?» 13 Dec, the order's 4: tasks 7's «not moved» pieces, which led here).
**Reading list:** BACKLOG W-177 (1), W-149 (4), W-121 (2), W-123, W-124; the delta's PAT-13 R6 and «a tile at rest says what a
touch does» (Q-462 (A)); every `useHold` / `useHoldAway` caller and every `onHold` given (kit `FactRow`, `MisuraNumber`,
`MacroRings`, `VariantRow`, `StatoTiles`, `HoldHead`, `Stepper` `StepEnds`, `CubeKeys`, `LiveRun`; `stati-row.ts`, `Gym.tsx`).
**Lines it rests on:** his W-177 «determinate modifiche tipo tasti entrano in conflitto con altre funzionalità che si aprono con il
tocco continuato o il tocco singolo»; the delta (R6, widened, Q-462 (A)) «A hold means one thing everywhere: it changes the thing
itself — its name, its own number, its delete — never a second pick».
**Found** (every piece with both a tap and a hold, from the code; 8):
| | Piece | Tap | Hold | R6 |
|---|---|---|---|---|
| 1 | a box's title (`HoldHead`) | opens, shuts | renames | ✓ (the named exception) |
| 2 | a ring, a cell (`MacroRings`, `MisuraNumber` cell) | opens its kinds | types its number | ✓ |
| 3 | a marca, a confezione (`VariantRow`) | picks it | its frame: name, size, bin | ✓ |
| 4 | a stato in a cibo's lens (`StatoTiles`) | picks it | hides or shows it there | ✓ (the thing's own setting) |
| 5 | the gym's chips (`CubeKeys`, `LiveRun`) | goes to the esercizio | its verbs: salta, cambia, togli | ✓ (its delete among them) |
| 6 | a fact's tile (`FactRow`, with words) | changes it | its «cos'è» | ✗ explains, changes nothing |
| 7 | a number with a tap (`MisuraNumber` `tap`) | the caller's | its «cos'è» | ✗ the same |
| 8 | a stato with chips (`StatoTiles` `chips`) | picks it | opens its chips | ✓ corrected 13 Dec: the lens's lock, the cibo's own (W-165) |
`StepEnds` (a stepper's number) has a hold that types only when it also has a tap: no caller gives one, so it types on a tap today
— only its look is left (R3, R4: the corner, the edge; a round of «a number in a line»).
**Critic pass:** (1) not checked on the screen: which of 6–8 he met (W-177 names no piece) — the next step reproduces each on his
data before any build (memory reproduce-defect-on-screen); (2) the marks: 1–4 carry «top left, a hold»; 5 and 6–8 carry none
(the delta's «not marked yet»), so nothing says a hold is there; (3) 6 and 7 came first (W-124, 5 Dec), the widened R6 after
(11 Dec): the rule changed under them, nothing moved them.

- **Q-506** *(where a tile's «cos'è» goes when its tap changes it — pieces 6 and 7, and 8's chips; Rests on: the eight pieces
  above, from the `useHold` and `onHold` callers opened 13 Dec, the delta's R6 widened; not seen on the screen)* **(a)
  recommended:** the tap that changes a tile also shows its «cos'è» under it while it is changed (the R3 edge on, its words in
  the row's grid, gone when it is saved), and a stato's chips open on its tap — so a hold only ever changes the thing itself,
  as R6 says · **(b)** «cos'è» stays on the hold: R6 says «a hold changes the thing or explains it» · **(c)** «cos'è» leaves
  these tiles: only in «Come valutiamo». The look of (a) is its own round after. Answer «Q-506 a/b/c».

**Answered 13 Dec:** Q-506 (a), his «yc». Undo: `git revert` of this line and of the build's; the holds stay as counted.

## Q-506 (a), round 1: the «cos'è» with the tap that changes (13 Dec; `LIFEOS/review/2026-12-13/holds/`: `probe.mjs`, `draw.mjs`, `looks.css`, `words.json`, `sheet.py`, `sheet-360.png`, `sheet-320.png`, `index.html`)

Open step (a look of a shared kit piece, `FactRow`'s choices). **A correction to the count above:** piece 8 (a stato's chips) is
not against R6 — its hold is the lens's lock, which sets what the cibo is when bought (the thing itself), and it is his own W-165
«tenendo premuto». So 2 of 8 are against R6, both the same piece: a fact's tile with words (6 and 7: a choice and a number).
**Reproduced on his copy** (`probe.mjs`, 360): Carote's «Gruppo» and the Panca's «Movimento» — a tap turns the row into the
choices; a hold opens the «cos'è» under the row (box +81 px); at rest the tile has the «tap changes» corner and no «hold» corner.
**Lines it rests on:** Q-506 (a) «the tap that changes a tile also shows its «cos'è»»; R5 (the row becomes the choices, a tap
picks and the row comes back); Q-471 (A) (the «cos'è» in two lines); rule 02 (condense), rule 04 (two lines in a tile).
**Drawn** (over the real markup, the words from `i18n/about.ts`; three places: Carote's «Gruppo», the Panca's «Movimento» and
«Attrezzo», 360 and 320): A «Sotto la scelta» — today's «cos'è» tile of the value that is on, under the choices (+81 px) · B
«Nella scelta» — the on choice carries its words in two lines (+27) · C «In ogni scelta» — every choice carries its own words in
two lines, 170 px wide (+19).
**Critic pass** (320): (1) A and B explain only the value already on: R5 saves at the tap and shuts the row, so he never reads a
choice before picking it — C is the one that does; (2) fixed: B's tile slid under the pinned tile — the row scrolls to it; (3)
fixed: C's words were centred and its tile filled the row — left, 170 px; (4) named: C's «Movimento» choices have long names,
so at 320 the next choice does not show beside the pinned tile (the row scrolls sideways, rule 05); (5) named: two lines cut a
choice's words in B and C («…»), the whole only in A's tile (a tap opens it, Q-471 (A)); (6) the «hold» goes from these tiles
in every look (Q-506 (a)): a fact's tile then has one gesture.

- **Q-507** *(how a choice row shows its words; Rests on: the three places drawn on his copy 13 Dec, `sheet-360.png`,
  `sheet-320.png`, the boxes measured +81, +27, +19 px)* **(C) recommended:** every choice carries its own words in two lines,
  so you read what each one is before you pick it, and the box grows least · **(A)** the «cos'è» tile of the value that is on,
  under the choices · **(B)** the value that is on carries its words in two lines. Answer «Q-507 A/B/C».

**Answered 13 Dec:** Q-507 (C), his «yc». Undo: `git revert` of the build's commit (the hold shows the «cos'è» again).
**Built 13 Dec (slice 33):** kit `FactRow` — a choice with `of` (its words' family) opens its row on a tap whatever its count
(decided here, one line: «Lati», two states, would cycle with no row to say its words; undo: drop `of` from its caller), each
choice its words (`useAboutFamily`, `.k-choicewhat`); the explaining holds gone (a choice's and a number's: the number's had no
caller). **Against round C** (`holds/built-cmp-360.png`, `-320.png`): boxes +19 px as the round (650, 189 at 360; 640, 189 at
320); one difference, named: the on choice sits 4 px further left, placed by the row's own scroll rule (the drawing used a 6 px
gap). A first build was 8 px taller (its 6 px padding; the round's had lost to the tile's 2 px): fixed. Kit photos unchanged.
