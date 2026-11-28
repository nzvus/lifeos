# The kit shell — proposal

**Zoom:** Z3 (patterns: how `PlanBox` draws a slot, PAT-102, PAT-105; the kit-wide checks of
VIS-111) → Z5 (FD-55's kcal zones drawn). No Z2: the model is «one model»'s. No new look.
**ORCA cells:** no new row. Read: the Instrument and Level columns of all 138 rows of
`orca/attributes` (what the shell must draw). Changed at stop A only if a row's instrument
has no approved piece (three word kinds, table 2).

## Why (the user's words)
- **27 Nov (five-places §354):** «ti ricordi il nostro obiettivo principale qual era? abbiamo
  costruito un framework sull'astrazione» — a page-by-page pass «non ha senso… se non creiamo
  un kit».
- **27 Nov (§369):** «hai semplicemente rimpicciolito… son brutte. Non puoi prendere gli stili
  che usiamo tuttora per le tile che ti ho confermato e vedere di copiare da lì? Soprattutto
  per la palestra nella timeline e i pasti… perché non mettere anche una barra per le calorie
  con i consumi e anche gli stessi range per il pasto?… Gli ingredienti e gli elementi vanno
  indicizzati… devi mettere un'altra colonna di tile per andare a linkare con le cose, con gli
  ingredienti nell'elenco… la creatina… la preferisco come ora. Molti design che hai fatto…
  son belli, perché non li riprendi?… quelli che stanno tuttora nell'app.»
- **27 Nov (§367):** «molte cose puoi sovrapporle… usare la trasparenza… più densità».
- **27 Nov (W-12):** «tutte le tile prendono sempre tutto lo spazio in orizzontale, o si
  adattano a altre tile.»
- **28 Nov:** «continue» (after «one model» closed; BACKLOG «Ready» 2 is next).

## Plan (28 Nov) — reading list, what it rests on, the stop
**Read whole:** `archive/2026-11-14-five-places/distill.md`; that proposal's §354–§374;
`visual.md`; `patterns.md`; `model.md`; `product.md`; `orca/attributes.md` and README;
`.claude/rules/design.md`, `kit.md`, `spec.md`; `archive/2026-11-28-one-model/proposal.md` and
`tables.md`; `bars-study.md` §21–§22; `andamento.md`; `BACKLOG.md` to «Waiting for you»; kit
`PlanBox.tsx`, `MealBox.tsx`; `core/engines/view/box.ts`; `features/box/slots.ts`;
`features/day/EntryRow.tsx`; `core/food/portion-read.ts`; the ten `rule-NN` memories.
**Read at the lines cited:** `domains/food.md` FD-55; `nutrient-rows.ts` (the kcal row, its
`zones` and `spend`); `Andamento.tsx` (its panels); `features/day/nutrients.ts` `mealL0`;
`e2e/conformity-baseline.json`. **Photos opened (2):** `2026-11-27/tile/now-bilancio-320.png`,
`2026-11-28/one-model/porzione-320.png`. **Not read:** `Cube.tsx`, `Nutrients.tsx`,
`Criteria.tsx` bodies (the shell wraps them, it does not change them); the other domains.

**It rests on:**
- PRD-30 «a new piece copies the look of the pieces he approved; the kit is extracted from
  them, never drawn new or shrunk» — and distill's loop: four Tile rounds rejected because each
  was drawn beside the pieces, not from them.
- §132 «one builder (`PlanBox`) draws a slot by its instrument, never by type; a type gives
  only data»; PAT-102 «from `PlanBox`, never placed by the type».
- §354 «`BOX_PLAN` drives level 1 only… `PlanBox` takes 5 shapes of the 12 instruments… So a
  fact the plan has can still be drawn as a sentence».
- §370 «the Tile is a shell, never a look of its own: each kind is one approved piece,
  imported».
- FD-55 «the kcal zones on a pasto's bar: not built»; MOD-64 «its range is the whole's range
  × its share».
- PRD-29 (nothing twice), PRD-31 (measured), VIS-111 (no loose text; a tile fills its row).

## 1. What is there today (counted 28 Nov)
- `orca/attributes`: 138 rows. By instrument (level 0 · 1 · 2): bar 37 (19 · 18 · 0), word 34
  (10 · 20 · 4), cells 15 (9 · 6 · 0), parts 13 (0 · 13 · 0), rail 11 (7 · 4 · 0), skyline 11
  (10 · 1 · 0), line 7 (2 · 5 · 0), rows 4 (0 · 0 · 4), fan 3 (1 · 2 · 0), band 1, tank 1,
  ghost 1.
- `PlanBox` has 5 slot shapes (`word`, `words`, `trend`, `nutrients`, `rows`) and **5 open
  holes** a caller fills with its own drawing: `before`, `misure`, `between`, `children`,
  `facts`. Every approved piece reaches a box through a hole, placed by the caller.
- `EntryRow` (a voce on Oggi) picks one of **three boxes by what data it was handed**, so by
  type: `MealBox` (pasto) · `PlanBox` with a `Cube` or an `Andamento` in `before`
  (sessione, assunzione, pesata, sonno; acqua in its own `WaterRow`) · the old `Box` with
  `EntryDetails` (every other voce: tragitto, passi, come stai, cucinato…).
- The Elenco: `features/library/boxes.tsx` (553 lines) and `exercise-box.tsx` (283) fill the
  same holes by hand.
- So the look he approved is right, and the **wiring is by hand in four files**. A new type
  has no path but a new hand-made branch — where the free text came from each time.

## 2. The map — each instrument is a piece that exists (nothing drawn new)
| Instrument | Rows | The approved piece (as it is now) | In `PlanBox` today |
|---|---|---|---|
| bar | 37 | the misure cell (`MisuraCell`: icon · number · unit · chevrons over its bar); for kcal the `Nutrients` kcal row (zones, planned hatched, the balance) | the `misure` hole |
| skyline | 11 | the head's chip shut, `CriteriaTiles` open | ✓ a shape |
| parts | 13 | the bars cut by member + `IngredientTable`; the `Cube` (serie); `KinRows` | holes |
| cells | 15 | `Andamento` `strip` and `glasses` | the `before` hole |
| rail | 11 | the Box's rail + `ClockPicker`; `Andamento` `threads` | a Box prop; a hole |
| line | 7 | `Andamento` `ground` | `trend` → the old `Chart` door, not the approved look |
| fan | 3 | `ground`'s fan; the kcal row's hatch | hole |
| band | 1 | `threads`' usual band | hole |
| tank | 1 | `Andamento` `tank` | hole |
| ghost | 1 | the kcal row's balance; the `Cube`'s last time | hole |
| rows | 4 (level 2) | `IngredientTable`; `Nutrients` «da dove» | `rows` → a `List` of old Box rows |
| word: choice · number | 20 | `FactRow` (a tile, held to edit) | `facts` hole; `word` is a door with no edit |
| word: scale · flag · note | 11 | **none approved** (§364's marks were rejected with the Tile) | — |
| word: method | 3 | «Perché?» (PAT-51), never a tile | — |

124 of 138 rows have an approved piece. The 11 «scale · flag · note» rows (qualità, RIR, NOVA,
a digiuno, stima, nota…) have none: they stay as they are drawn today (a `FactRow` tile with
its word) and are **not** redrawn in this change (group 3, with R-311's text tile).

## 3. Options (Q-66)
- **(a) recommended — the shell as plumbing, proven by equal photos.** `PlanSlot` gets one
  shape per instrument, each *holding* the approved piece's own data type and drawing that
  piece unchanged; `PlanBox` places slots by PAT-102/105's zones; the five holes close one by
  one; `planSlots` refuses a fact with no shape; `EntryRow`'s three branches and the Elenco's
  two files become data. **No gallery of new tiles, no stop B on a new look:** the approved
  boxes (pasto, ingrediente, esercizio, sessione, assunzione, acqua, pesata, sonno) must come
  out **pixel-equal** before and after (memory pixel-compare-before-after). The only new
  sights are his §369 asks: the kcal row's zones and spend on a pasto (§4), the column of link
  tiles (§5). Then the two checks kit-wide (§6). Most coherent with PRD-30, §132, §370 and
  rule 1 (abstract first); the largest slice; nothing for him to look at until the two sights.
- **(b) only the two sights and the checks**, no plumbing. Cheaper now; but the next types
  (group 3) are again hand-made branches — the loop distill names.
- **(c) nothing here; go to 1b** (the other budgets). The shell is what groups 3–5 wait for.

## 4. The pasto's kcal row (FD-55's zones; Q-72 for the spend)
*Rejected as drawn, 28 Nov («His word on the photo»): no track in a pasto's band; W-17.*
The piece exists: a picked «kcal» misura opens `Nutrients`' kcal band; `mealL0` hands it
`{v, t: the day's target}` — no `zones`, so no ruler and no verdict (the kcal tile reads
«591 kcal —» on `porzione-320.png`). The portion already holds the kcal range (centre c, ±15 %
ottimo, ±40 % ok). **Build:** `mealL0` hands `kcal.t = c` and `kcal.zones` from the portion,
as it does for the macros — the tile gets its chevrons, the band its ruler. Data only.
**The spend (Q-72, his «con i consumi»):** (a) recommended — the day's spend × the pasto's
share (E × c ÷ T), drawn by the same balance channel (dashed mark, ± band, bracket with its
number): MOD-64's rule on the spend, one number more, no new piece; (b) what he spent since
the pasto before (by the hour) — closer to «quello che hai consumato», but it needs the
spend by the hour for every past day and reads badly for a breakfast; (c) zones only on a
pasto, the spend only on the day.

## 5. The link column (§369)
`IngredientTable` already takes a row's `href` and draws a link in the row. His words ask for
the tap on a row to light what it makes (built, `PartLight`) and «un'altra colonna di tile» to
go to the thing. **Build:** the link as its own last tile of each row (the actions' `link`
icon), in every members table (ingredienti, a sessione's esercizi, a scheda's). Shown at 320
before the push (design.md rule 1).

## 6. The checks kit-wide (W-12, VIS-111)
`measureConformity` runs on pages with a baseline. **Build:** the same measures on the `/kit`
gallery (every piece, 390 and 320): text outside a tile, a tile row narrower than its parent;
the baseline only shrinks.

## His word on stop A (28 Nov)
- **28 Nov, on Q-66 and Q-72 (picked in the question dialog):** «Plumbing (Recommended)» and
  «Its share of the day (Recommended)». So: the shell as plumbing, one slot shape per
  instrument drawing its approved piece unchanged, equal photos as the proof, no new tile
  look; a pasto's kcal bar carries its zones (FD-55) and the day's spend × its share, on the
  balance channel. The rows: `delta.md` (PAT-108, FD-55, VIS-111).

## Task 3 built (28 Nov) — and what his data shows
`mealL0` hands the portion's centre, its kcal zones and the day's spend × the centre ÷ the
day's target; the kcal track is one kit piece (`KcalTrack`, lifted out of `Nutrients`
unchanged) drawn on the day's card and, with zones, at the top of a pasto's picked kcal band —
no number there, the picked cell has it (PRD-29). The cell gets its chevrons from the zones.
Seen at 320 on his 26 Nov (`LIFEOS/review/2026-11-28/kit-shell/kcal-320.png`, script
`kcal.mjs`): «591 kcal ⇈», the track with 341 · 482 · 653 on its ruler and «−80 kcal» on the
bracket; measured: the track 226 of the box's 236 px, no word over another, nothing outside.
**Critic pass, counted on his export (the rows of `one-model/replay.json`, 323 pasti with a
porzione, 175 ruolo-days):**
1. **A ruolo is often several pasti, and the bar judges one.** 231 of the 323 pasti (72 %)
   sit in a ruolo with two or more pasti that day (83 of 164 ruolo groups). FD-55 judges the
   ruolo («a ruolo's pasti of a day are one part»), but the box draws one pasto's own kcal —
   and, since «one model», its macros — against the ruolo's zones. On 26 Nov the cena was
   three pasti, 1.537 kcal on a centre near 570: each reads «ottimo» alone while «porzione»
   scores the cena low. The chevrons and the criterion disagree. **Q-73.**
2. **Most of his ruoli read «over».** Per ruolo-day: 107 of 175 are over 1,4 × the centre,
   19 a bit over, 24 in range, 10 a bit under, 15 under. 82 of the 175 sit at the floor (half
   his usual share), because his days end over the target (`one-model/tables.md` §4.4). With
   the floor at 0,75: 73 over, 46 in range; at 1,0: 48 over, 38 in range (the centre raised
   on the saved rows, bed-capped ones kept; not a full replay). The bar now shows it on every
   pasto. The floor is Claude's number («Decided by Claude», one-model). **Q-74.**
3. The spend's share is not counted on his export (it needs the energy engine per day): seen
   on one day only.
4. The bracket's number sits 8 px under the two halves' buttons: tight, as on the day's card.
5. Nothing says the dashed mark is the spend but the day's card, where he learnt it.

## His word on Q-73 and Q-74 (28 Nov)
- **28 Nov (picked in the question dialog):** «The whole ruolo (Recommended)» and «0,75 of
  usual (Recommended)». So: a pasto's kcal bar shows its ruolo — the ruolo's other pasti a
  lighter piece before its own — and its chevrons (kcal and macros) are the ruolo's, as
  «porzione» is; the centre's floor is 0,75 × his usual share (was 0,5), replayed on his
  export before the merge. The rows: `delta.md` FD-55.

## Built on Q-73 and Q-74 (28 Nov) — the effect on his export
- **The floor 0,75** (`core/food/portion.ts` `FLOOR`). Full replay with the app's readers
  (his export of 27 Nov; `LIFEOS/review/2026-11-28/kit-shell/replay-075.json`, read by
  `one-model/replay-read.py`), 175 ruolo-days, kcal against the centre: over 110 → 76, a bit
  over 16 → 20, in range 24 → 46, a bit under 10 → 15, under 15 → 18. «Porzione» on 169
  ruolo groups: median 51 → 60; ≥ 70: 38 → 53, 40–69: 109 → 97, under 40: 22 → 19; one centre
  left at the old floor (was 75). The 274 voti: mean 54,0 → 54,4; they fall a band in 35 (was
  39), rise in 14 (13). The cost, said: the small pasto that takes exactly what an excess
  left now reads «a bit under» on kcal (its «porzione» 0,79, was over 0,9; still the top band).
- **The ruolo judged** (kit `nutrient-rows.ts` `others`, `KcalTrack`'s `.k-kothers`; `mealL0`
  hands what the ruolo's other pasti hold): on the kcal track the others are the fill's first
  piece under a veil of the track's ground, this pasto's piece the full one after it; the
  tip, the bracket and the chevrons (kcal and macros) count both. A macro's cell keeps its
  bar of proportions: only its chevrons change. Seen at 320 on his 26 Nov, the cena of three
  pasti (`kcal-320.png`, the same box as before): «591 kcal» now reads low, the track holds
  1.537 on 484 · 686 · 928 · 1.129, the bracket «+580 kcal»; measured: no word over another,
  nothing outside the box.
- **Critic pass at 320:** (1) the cell writes «591 kcal» with the ruolo's verdict: the number
  is the pasto's, the judgement the cena's — only the open track says why; (2) the veil is a
  shade, not a pattern: on a short «others» piece it is hard to see; (3) the spend's share is
  still seen on one day only; (4) a pasto with no ruolo is judged alone, as before; (5) the
  Elenco's pasto has no day, so no zones and no track: unchanged.

## His word on the photo (28 Nov)
- **28 Nov, on `kcal-320.png`, opened for him with no context (verbatim):** «cosa mi dovrebbe
  significare questa foto? ti rendi conto di tutti i problemi che ci sono?» **Read as:** the
  photo is not a stop B — one cropped PNG, cut by the page's top band and the dock, no before
  and after, nothing saying what to look at; and what it shows has defects Claude named only
  in part. Not approved. Claude's list and his own are to be set side by side before any fix.

- **28 Nov, his answer to Claude's list of the photo's problems (verbatim):** «"«macro» is
  written sideways" è voluto. "The voto tiles are half greyed out" c'era un motivo per questo
  comportamento ma non so se è ben applicato. "The new bar is hard to read." mica solo quello,
  senza tile, sembra copiata e incollata senza criterio, poi ripetitiva, dato che a questo
  scopo si puo creare un sistema intelligente con la barra di sopra che minimizza la scheda
  giornaliera, certo, se opportunamente rifatta magari, inoltre rompe completamente il
  design. oltre che essere ripetitiva. se vuoi cambiare il design delle tile delle macro e
  micro e dei voti e andamenti ok, ma che è sta roba?»
  **Read as:** (1) the sideways «macro» label stays (his); (2) the dimmed criteria are the
  filter between misure and voto (PAT-105, F1 + F3): the rule stays, how it looks is to be
  checked, not now; (3) **the kcal track pasted into a pasto's band is rejected**: outside a
  tile (VIS-111), a copy of the day's bar (PRD-29, his §143), against the box's design. Where
  a pasto stands in its ruolo and its day belongs to **the band on top that the day's card
  shrinks into** (`PartsBand`, his §150), redone with the day's card — one place, not a second
  bar in every box; (4) the tiles of misure, voti and andamenti may be redesigned, as tiles.
  **Done at once (Claude; undo: revert the commit):** the track is out of the pasto's band,
  with its veil (`.k-kothers`), its word and the spend's share (Q-72 (a) has no place to be
  drawn now: it waits for the band on top); `kit.css` is main's again. **Kept:** the model —
  the floor 0,75 (Q-74), the ruolo judged in the chevrons of kcal and macros (Q-73), the
  kcal's centre and zones as data; `KcalTrack` as the day's card's own piece (no look
  changed). His words on the band: BACKLOG **W-17**, with group 4.

## Task 4, the holes closed so far (28 Nov, his second «yc») — and the plan for `between`
Closed, each with byte-equal markup before and after (`tasks.md` 4a–4d): `before` (instruments:
an `Andamento` panel, a `Cube`, a `pick` row), `misure` (`PlanMisure`: nutrients' cells, their
shimmer, or fact tiles), `children` (no caller). `facts` was data already (`Fact[]`). The box
says it opened (`onOpened`); the caller reads then (W-10). Decided by Claude, cheap (undo:
revert `6052fd8f`, `55a74681`, `6d10b9a5`).

**`between` — read:** its three callers and their pieces (`Library.tsx` l. 483 `MealKin` → kit
`KinRows`, PAT-103; `boxes.tsx` l. 491 `Load` + `DoubtTile` (FD-08, his §227) + `CodeBand` → kit
`BarcodeBand`, his §226; `WaterRow.tsx` l. 184 `DrinkTiles` → kit `ActionRow` steps, his §272).
**What it rests on:** §370 «the Tile is a shell… each kind is one approved piece, imported»;
PAT-81 «the kit knows no type: it takes labels, values and callbacks». Each of the three is
already a kit piece inside a feature wrapper that holds only state (a timer, a camera, a
server call). **Options:**
- **(a) recommended — a list of bands as data.** `PlanBox` takes `bands: PlanBand[]`, each one
  kit piece's own props: `{kin}` (`KinRows`), `{barcode}` (`BarcodeBand`), `{steps}` (an
  `ActionRow` of steppers), `{note}` (the doubt's info tile, which becomes a kit piece — today
  a `<p>` by hand in a feature). The wrappers' state becomes hooks in the feature
  (`useMealKin`, `useCodeBand`, `useDrinkSteps`); `Library`'s pasto row becomes a component so
  its hook has a place. `Load` goes: the cibo reads in an effect on `onOpened` and the page's
  stamp, as the esercizio does. Coherent with 4a–4c and PAT-81; four small slices, each
  byte-equal; the note tile is the one new kit piece (extracted, not drawn new: PRD-30).
- **(b) keep `between` as the one named hole** for a feature's stateful band. Nothing to build;
  but a new type can again place free text there — the loop §1 names.
- **(c) move only `Load` out** (the effect), leave the rest. Half of (b)'s risk stays.
Claude takes **(a)** next, in this order: `Load` → the note → the drinks → kin → barcode; then
`planSlots` refuses a fact with no shape and `EntryRow`'s three branches hand data.

## `between` closed (28 Nov, his third «yc» took (a)) — task 4e
- **28 Nov (verbatim):** «yc» — after the plan above; so option (a), in the order given.
- **Built:** `PlanBox` takes `bands: PlanBand[]` — `{kin}` (`KinRows`' own props), `{barcode}`
  (`BarcodeBand`'s), `{steps}` (an `ActionRow` of steppers), `{note}` (`InfoTile`, the one new
  kit piece: the doubt's `<p>` lifted as it was, also used where a feature wrote that `<p>` by
  hand — the Elenco's empty list, a cibo's «Usato in», an esercizio's guide; the gallery's
  sample). `between` is gone from `PlanBox` and `MealBox`: **no hole left takes a drawing**
  but `halves.panel` (a band's content by the misura picked; PAT-105) and `MealBox`'s
  `ingredients`. State moved to the feature: `useDrinkSteps` (the water's timers),
  `useCodeBand` (the camera, what was asked), `mealKin` (a plain function: `KinRows` keeps
  its own state, so no hook and no row component in `Library`). `Load` and `on-open.tsx` are
  deleted: the cibo reads in an effect on `onOpened` and the page's stamp, as the esercizio.
- **Proof:** in the kit, the four bands through the old hole and as data: 6.036 bytes, equal
  (a temporary test, deleted); `plan-box.test.tsx` keeps «each band is its piece's own markup,
  in order, after the facts and before the actions». In the app at 320, the open box's zones
  before and after (`LIFEOS/review/2026-11-28/kit-shell/bands.mjs`): cibo «Fiocchi d'avena»
  24.861 bytes, pasto «Porridge Proteico…» 31.702, acqua of 10 Nov 6.816 — each equal byte by
  byte. Behaviour seen after: the cibo reads on open (6 cells, no shimmer left), a barcode
  asked answers and a shut box opens idle again; «+ genitore» opens its search; a drink's
  tile opens its stepper.
- **Kept as it was, on purpose:** a box shut drops what its bands held (the camera, an answer,
  a drink's stepped number not yet saved — 700 ms). **One fix:** a drink that arrived while the
  box was open stepped from 0 (the map was filled once); it now steps from its own ml.
- **Not seen:** a cibo with a doubt in the local data (the note tile is proven by its markup
  test only). **Found, not this change's:** Oggi of 10 Nov logs React's «unique key» warning
  before and after, from a server component at load — BACKLOG **W-18**.

## Task 6 built (28 Nov) — the gallery under the conformity check
`e2e/layout.spec.ts` «conformity» now measures `/kit` too, as it stands (nothing opened by the
test), at 390 and 320. Seeded into `e2e/conformity-baseline.json`: **319 cases at each width,
the same 319** — 316 «text outside a tile», 3 «an action after a list» («+ data» in «Ogni
quanto», «Aggiungi un figlio» in «Genitori e figli», «Nuova scheda» in the empty state); no
row narrower than its parent, no scrollbar, nothing spilling. By element: `span.lb` 79,
`span.nm` 52, `b.n` 46, `span.k-help` 33, `span.k-meta` 31, `span.k-label` 24, the rest 51 in
22 kinds. A new case fails; the list only shrinks. **Said, not hidden:** 8 of the 316 are the
gallery's own captions (`figcaption`), not kit pieces; the other 308 are inside the pieces
shown — not read one by one: which piece each belongs to is counted when groups 3 and 4 redo
them. Run once more without seeding: green at both widths.

## Next: `planSlots` as the one door, and the day's third box — **Q-75** (not built)
**Read:** `features/box/slots.ts` and its test, `core/engines/view/box.ts` (`BOX_PLAN`, 138
rows' level 1), `EntryRow.tsx` whole, `boxes.tsx`, `exercise-box.tsx` (its box), `WaterRow`,
`features/box/meal.ts`, `shelves.tsx` (the scheda). **Not read:** `features/day/details.ts`
(what a voce's `details.stats` and `grownFacts` hold) — the day's rows below are not counted.
**What is there:** `planSlots` checks only the doors (`slots`). Since 4a–4e everything else
reaches the box as typed data (`misure`, `instruments`, `facts`, `bands`) but **by no slot
key**, so the plan cannot refuse it: a cibo calls `planSlots("food", {})` — nothing — and
hands, around it: its nutrients (ATT-35 ✓), usual (ATT-117 ✓), NOVA (ATT-38 ✓), the doubts'
note (ATT-119 ✓), its price as a word tile (ATT-118 says reach → bar), zuccheri · saturi ·
sale as three tiles (no row of their own), its packs (rows of another type, `format`:
ATT-122, ATT-123), its group (ATT-37, a level-0 row), the barcode band (an action, no
attribute); and the plan's `uses` (ATT-109) is drawn nowhere. So for one type: 4 of its 6
level-1 rows drawn as planned, 1 with another instrument, 1 missing, and 4 kinds of tile with
no row. The tiles' order on screen is the caller's, not the plan's.
**Options:**
- **(a) recommended — one door with a list that only shrinks.** `planBox(type, supplied)`
  returns every data prop of `PlanBox`; each thing is handed by its slot key in a shape; a key
  outside the type's level 1, or a shape that is not its instrument, is refused **unless it
  is in `box-baseline.json`** (today's cases, counted per type). The order on screen stays as
  it is (markup byte-equal). Each baseline line then becomes an ORCA row to settle with him,
  type by type, in group 3 — where the types are redone anyway. As lint's and conformity's
  baselines: the same habit (PRD-31).
- **(b) ORCA first.** Settle the rows now (add the missing ones, change price's instrument,
  say where `uses` goes), then refuse with no list. Truer; but it is a question per row
  before any code, and group 3 would ask them again with the tiles in front of him.
- **(c) leave it.** `planSlots` stays the doors' check; PAT-108's «refuses» is the type system
  (`PlanBand`, `PlanInstrument`, `PlanMisure` take only kit shapes). Nothing to build; but a
  type can still hand a tile no ORCA row names — only free text is shut out.
**The day's third box** (`EntryRow`: the old `Box` + `EntryDetails` for tragitto, passi, come
stai, cucinato…): moving it to `PlanBox` changes how those boxes look — not plumbing, a sight
he has not seen. It goes with group 3 (the types left), whatever Q-75 takes.

## Task 5, the premise checked (28 Nov) — **Q-76** (not built)
§5 above says «Build: the link as its own last tile of each row». **Found: it is built
already** — `IngredientTable`'s `.k-igo` (his §241 (g), 23–24 Nov): a row with an `href` ends
in its own tile with the Elenco's icon, the name's tap still lights the part (A4); tested
(`ingredient-table.test.tsx` «a row with a page ends in a link to it»). It is drawn in a
pasto's ingredients on Oggi (`details.ts`) and in the Elenco (`MealIngredients`), and in a
cibo's «Usato in». What does **not** match his §369 «andare a linkare… con gli ingredienti
nell'elenco»:
1. the tile opens the **old page** (`/cibo/cibo/<id>`, `/cibo/pasto/<id>`) — pages rule 12 and
   Q-59 call deprecated — not the thing in the Elenco;
2. a sessione's esercizi (tiles and the `Cube`) and a scheda's esercizi (a row of names) are
   not tables: they have no link at all.
**Options:** (a) **recommended** — repoint the tile to the Elenco with that thing open
(`/cibo/elenco?vista=cibi&cerca=<name>`, as a pasto's name already does, his §160, §210):
data only, no new sight, checked by tapping it in the app; the sessione's and the scheda's
members wait for group 3, where their boxes are redone (a table there is a new sight);
(b) also draw the sessione's and scheda's members as the table now, shown at 320 → stop B;
(c) leave the links on the old pages until Q-59 deletes them.

## Q-76 built (28 Nov, his fourth «yc» took (a)) — task 5
- **28 Nov (verbatim):** «yc» — after the two questions; so (a) on Q-76 and on Q-75.
- **The premise counted first** (memory check-premise-on-export): (a) said «as a pasto's name
  does» (`?cerca=<name>`). On his 27 Nov export, of 2.090 food lines 325 (15,6 %) carry a name
  that is not their cibo's today — 19 pairs, e.g. «Capsula Caffè Lavazza Miscela Nera» →
  «Caffè macinato» (40 lines), «Passata di pomodoro (Mutti)» → «Passata di pomodoro» (33). By
  name the tile would open nothing for them. **So by id** (decided by Claude, cheap; BACKLOG).
- **Built:** `inElenco(shelf, id)` (`core/kinds/catalog.ts`) → `/cibo/elenco?vista=cibi|pasti
  &apri=<id>`; the Elenco's page reads `apri`, `nameOfId` gives the row's name today, and the
  list opens it as it does for `?cerca=` (§210). Three places hand it: a pasto's ingredients on
  Oggi (`details.ts`), a pasto's ingredients in the Elenco and a cibo's «Usato in»
  (`library-data.ts`). No new sight: the tile, its icon and its place are §241 (g)'s.
- **Seen in the app** (`LIFEOS/review/2026-11-28/kit-shell/links.mjs <day>`, 320): every link
  tile on Oggi of 9 and 10 Nov (each box opened), on one pasto's ingredients and one cibo's
  «Usato in» — 16 and 18 distinct addresses, each opens exactly one box, the thing named in
  its row; none goes to an old page.
- **Left as it is:** a cibo archived or deleted is not in the list — the Elenco opens with
  nothing open (45 lines on the export point at an archived cibo). The old pages' own links
  (`food-extra.tsx`, `mealPage`) are not touched: rule 12, they go with Q-59. A sessione's and
  a scheda's esercizi: group 3.

## Q-75 built (28 Nov, his fourth «yc» took (a)) — task 4f
- **Built:** `features/box/plan.ts` — `planBox(type, given)` is the one door: doors, misure,
  instruments, tiles and bands are handed **by slot key** (`slot`), checked, and given back as
  `PlanBox`'s data props in the order handed. `HANDS` is the list of what each type's box
  hands today (11 types: food, product, exercise, routine, meal, recipe, water, intake,
  weigh_in, sleep, session; a voce adds each field it shows as a tile). A key or a shape not
  in the list is **refused**. A line is «as planned» when its slot is a level-1 row of the
  type and its shape draws that row's instrument (`DRAWS`, VIS-102); every other line must
  be in `box-baseline.json`, tested both ways: a new one fails, one fixed must leave.
  `slots.ts` and `planSlots` are gone (one door).
- **The baseline, counted: 41 lines** — exercise 4, food 7, intake 2, product 9, recipe 3, session 4, sleep 3, water 1, weigh_in 8. E.g. `food.price:tile` (ATT-118 asks a bar),
  `food.sugars:tile` (no row), `exercise.uses:pick` (its sessions' row), `recipe.kin:kin`,
  `water.drinks:steps`, `weigh_in.weightKg:panel` (a level-0 row grown in the box). Each is an
  ORCA row to settle with him in group 3.
- **Every caller on it:** the Elenco's cibo and each marca, pasto, esercizio, scheda; on Oggi
  the pasto, the box of an assunzione · pesata · sonno · sessione, the water. A test reads the
  sources: no `<PlanBox>` or `<MealBox>` outside the gallery writes `slots`, `misure`,
  `instruments`, `facts` or `bands` by hand. A voce's `details.stats` now carry their field's
  key (the tile's slot); the Elenco's pasto is checked as «recipe», no longer as «meal».
- **Proof, the screen unchanged:** `LIFEOS/review/2026-11-28/kit-shell/door.mjs <out> <days>`
  at 320 — every box of Oggi of 28 and 30 Oct, 10 and 12 Nov opened (a corsa, a sessione,
  pasti, the water, a creatina), the Elenco's cibo «Fiocchi d'avena» and «Gnocchi» (its marca
  on), a pasto, an esercizio with three sessions picked, a scheda: **24 boxes, each equal
  byte by byte** before (stash) and after; no refusal in the console.
- **Decided by Claude (cheap, BACKLOG):** a refusal throws in tests and in development; in
  production it is written to the console and the box is drawn (PRD-22: his data is never
  hidden by a missing line). The slot each piece goes under is Claude's reading of the ORCA
  rows (an esercizio's andamento under `e1rm`, its records under `record`, its sessions' row
  under `uses`; an assunzione's grown tile under `compound`) — the baseline says where the
  reading does not fit.
- **Not seen in the app:** a pesata and a night (none in the local data): their lines are
  covered by the tests on `hands` only. **Left, as Q-75 said:** the day's third box (old
  `Box` + `EntryDetails`: tragitto, passi, come stai…) → group 3; `halves.panel` and
  `MealBox`'s `ingredients` stay the two holes that take a drawing.

## Task 7 (28 Nov, his fifth «yc») — the delta merged, the change archived
- **28 Nov (verbatim, a new chat, nothing asked before it):** «yc». **Read as:** no question
  was open (handoff: «Nothing waits for him in this change»), so it is «go on with the next
  step by your own picks»: task 7.
- **Merged:** PAT-108 → `patterns.md` §3; FD-55 → `domains/food.md` §6 (rewritten whole);
  VIS-111 → `visual.md` §13 (rewritten whole). `ARCHITECTURE.md` names the box's door.
- **Decided by Claude (cheap; BACKLOG):** no `distill.md` for this change — the proposal is
  408 lines and read whole in one go (five-places' was 4.665; one-model was archived as it
  was); what is still open is carried by name: W-17 (the band on top, with Q-72's spend),
  the 41 baseline lines and the day's third box (group 3), W-18.

## Not in this change
- Any new tile look; the «scale · flag · note» words; a text or multi-choice tile (R-311).
- The types left (group 3), the day's card (4), the pages (5); MOD-64's other budgets (1b).
- Level 2 as a page: PAT-105 «everything is in the box» — the 4 «rows» slots open in the box.

## Stop
- **Stop A (now):** his word on Q-66 (the option) and Q-72 (the spend on a pasto).
- **Stop B:** only the two new sights (§4, §5), as photos of the real boxes at 320 with his
  data. The plumbing has no stop: equal photos are its proof, reported with the numbers.
