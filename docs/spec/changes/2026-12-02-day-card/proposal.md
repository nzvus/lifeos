# The day's card — W-47's build (2 Dec, a study; drawn rounds 1–6)

**Zoom:** Z3 (a place: the day's card «Il giorno») with Z4 pieces (the energy element, the
hours, sonno, creatina, the weather tile) and one Z2 rule (no card levels).
**ORCA cells:** ATT-04 (macro · reach), the day's kcal and consumo (PRD-23, MOD-63, MOD-65),
sonno (TR-sleep's night), creatina (FOOD-40), the weather (VIS-75). No new object.
**Premises checked:** below, §2.
**Why a study, not a 7th round:** his «aggiusta le criticità… stupiscimi» (2 Dec) came after six
rounds of the same card in one day; his rule (CLAUDE.md global, fleet P-028/P-051): «a third
patch on the same idea goes back to a study… never another build the same day, even after
"surprise me"». So: every fault Claude named in round 6 gets its fix decided here, with the lines
it rests on; the build starts from this file in the next session.

## Why (the user's words, by date; whole in BACKLOG W-47)
- 2 Dec, Q-214: «Dobbiamo ripensarla da sola… nella scheda del giorno tutte queste cose si devono estendere».
- Round 1: «Metterei le icone dei consumi… sulle barre… come per i macro, delle piccole barre sotto per i range… Lo stile deve essere lo stesso delle barre dei macro»; «Dovrebbe essere una cosa un po' più continua».
- Round 2: «quando tocchi… le macro… anche la barra delle calorie in alto diventa partizione di quelle macro»; lanes «mi piacciono tutti… Mi piace molto la 8».
- Round 3: «Togli i layer, semplicemente cosa tocchi si espande, come nelle schede del pasto»; the hours «a celle».
- Round 4: «devi seguire lo stile delle tile che abbiamo già di sonno e creatina»; the corner «un tasto che cambia la visualizzazione».
- Round 5: creatina «deve solo dimostrare un riempimento»; sonno «la tile di testo a sinistra… le fasce a destra… preferivo il cerchio»; «quando tocchi i macro cambia sia la barra su che i grafici giù».
- Round 6: «Ok, aggiusta le criticità che hai identificato. Stupiscimi.»

## 1. Reading list (read)
BACKLOG W-47 whole (Q-214…Q-225), W-46, W-31; `LIFEOS/review/2026-12-02/w47/context.md` (§1
instruments, §2 approved elements, §4 levels, §5 the energy decided before); rounds
`w47r1…w47r6/index.html` and `w47r6/scratch.diff` (the code to start from); visual.md VIS-50,
VIS-52, VIS-64, VIS-70, VIS-75, VIS-90, VIS-102, VIS-103; product.md §4 (x07); food.md FOOD-30 /
x07; `core/energy/hours.ts` (`dayHours`), `core/engines/expenditure` (`tefDone`, `SLEEP_OF_BMR`);
`features/day/score.ts` (`sleepGrown`), `features/day/compounds.ts` (`creatineDose`,
`caffeineLeft`); kit `DayHero.tsx`, `Andamento.tsx` (`tank`, `threads`), `MacroRings.tsx`,
`MacroBar.tsx`, `Voto.tsx`; memories `most-scientific-model`, `no-second-bar-in-a-box`,
`kit-css-change-checklist`, `build-against-the-round-photo`.

## 2. Premises checked (code opened)
- **The consumo by hour already has its parts.** `dayHours` builds `parts` by source — spans on
  foot and cadence steps (passi), each pasto's TEF along `tefDone` (digerire), sessions
  (allenamento), and the clock's share split asleep (`SLEEP_OF_BMR` × BMR) / awake — then pools
  them in `spentAt` (hours.ts 82–150). So «the consumo is a total» (round 6, fault 3) is a pooling
  choice, not a missing model.
- **Digerire already has a sourced curve** (`tefDone`, Q-190, Westerterp ≈ 10 h): eating's
  absorption can follow the same pattern (a curve per pasto, its pieces adding up to the pasto).
- **VIS-70** says «Il giorno (0 four thin bars, 1 every nutrient)» — the card's levels; his round-3
  rule replaces it for this card only; the weather and the week keep theirs.
- **x07** (product.md §4, food.md FOOD-30): «macros judged by origin or absorption beyond DIAAS:
  not now» — it is about *judging* macros, not *timing* energy; absorption timing is a new model
  (MOD), not x07 reopened. (Corrects context.md §5's reading.)

## 3. The faults of round 6 and their fixes (Claude's pick each)
1. **Sonno grown took the row, creatina left alone, an empty strip under the bands.** → Grown, a
   tile takes the full row and the other moves under it **at full width** (never a half-empty
   row); the bands are the threads alone (`Andamento` ground `threads` with a `bare` option: no
   words, its height its content: 8 nights × 10 px + the axis).
2. **The timeline keeps the old tiles.** → One piece: kit `SmallFact` (the circle for sonno, the
   fill for creatina, a number and its word), the timeline's sonno and creatina boxes show it
   shut and grow it the same way (rule 01; design.md 4). To check at the build: what the boxes
   show shut today (a gauge row), photographed before and after.
3. **The consumo by hour a total.** → `dayHours` keeps a tag on each part (`base`, `giornata`,
   `passi`, `allenamento`, `digerire`) and returns `spentAt(m, tag?)`; below the axis the parts
   stack in the consumo bar's own colours and order, so the bar's parts unroll into the hours
   (the same shapes: «le barre srotolate», his B8). Totals = parts: the tags add up to `spentAt(m)`
   (a test).
4. **Absorption a sketch.** → A model of its own (MOD, ADR if he wants one): each pasto's energy
   appears as it leaves the stomach — a lag, then a rate set by energy density (≈ 2–4 kcal/min in
   the classic studies), slower with fat and fibre; drawn as a **band** (low–high), never one line
   (memory `most-scientific-model`). Sources to read before it is written, not cited from memory:
   Hunt & Stubbs 1975 (energy density and gastric emptying), Brener et al. 1983 (rate of glucose
   delivery), Abell et al. 2008 (the scintigraphy consensus: what remains at 1, 2, 4 h). Until it
   lands, the build draws eating as dots on the axis only (no invented curve).
5. **The macros' order needs an eye.** → No change of order (protein first in the bar = nearest the
   axis in the stack, already); the picked macro is the only lit one in both, the rest 35 %. Said
   once in the gallery entry.
6. **The sun over the weather tile; the weather's growth not drawn.** → **Surprise:** the sun (or
   moon) leaves the sky and lives **inside the weather tile, on its arc** (VIS-75's sun arc): the
   tile shows «7° Quasi sereno» with the sun where it is in the day; the sky behind the card keeps
   only its clouds and rain. Tapped, the tile grows in place into VIS-75's levels (hours, air, the
   arc) at full width — the existing `WeatherCard`, nothing new.
7. **A day still going not seen.** → A test fixture (a day with two pasti, now 13:00,
   Playwright's fixed clock) photographed with the running balance («adesso −310») at the hours'
   «now», where the dashed consumo stops and the ± fan goes on to the day's end (the fan
   instrument, context §1 «prediction»).
8. **Micro and limits not drawn.** → Q below: a design he has not seen.
9. **The band at the top.** → The same two bars, small (the band's macro bar height, 24 px), with
   the balance after «mangiato» as in the card; the band's `KcalTile` goes.
10. **His photo of «1.891 −740 / 2.630 ±110».** → asked again (no fix guessed).

## 4. The build, in order (one PR, his merge)
1. Spec: this change's delta (VIS-70 for the day's card; the energy element; the hours; the small
   facts; the weather tile); `check.py`.
2. `core/energy/hours.ts`: tagged parts (fault 3), test «tags add up».
3. Kit: `EnergyBars` (round 6's `TwoBars` v8, icons white on parts ≥ 14 px), `DayHours` (cells,
   ritmo ↔ saldo morph, macro split), `RingBar` (a ring grown), `SmallFact`, the weather tile
   with its sun; tests citing the IDs; gallery entries; `npm run shots`.
4. The day's card: no levels; `Nutrients` rows and the level-2 boxes go from it (their content:
   the grown pieces); the band (fault 9).
5. The timeline's sonno and creatina boxes (fault 2).
6. Photos at 360/320 on his 30 Nov and the fixture day, compared side by side with round 6
   (memory `build-against-the-round-photo`); `verify`.
Then, its own change: the absorption model (fault 4).

## 5. Questions
- **Q-226** *(a design he has not seen; rule 1)* Micro and limits in the card: (a) **recommended**:
  under the rings one row of the same small tiles — sale, zuccheri, saturi each a fill against its
  limit (a limit fills toward red, the reverse of a target), and «micro» a tile showing how many of
  the micros are in range («14/22»), tapped it grows into the micro bars (the macro bar's look,
  one per micro, sideways rows, Q-204 (a)) · (b) inside the rings' row as a fifth tile · (c) he says.
  **His answer, 2 Dec (verbatim, whole):** «Per quanto riguarda zuccheri e saturi, puoi mettere una specie di range rosso sulla partizione degli zuccheri e dei saturi nei due quadranti dei grassi e dei carboidrati? Per quanto riguarda i micro e il sale, potresti incorporare il sale nei micro e quindi mettere un limite semplicemente al sodio. Per gli altri, metti altri range, magari anche range con limiti. Per i micro, in particolare, pensavo di fare delle tile che scorrono orizzontalmente che hanno delle barre verticali, però non abbiamo icone per ogni tipo di micro. Non abbiamo colori per ogni tipo di micro, abbiamo colori per le macro categorie, se non sbaglio. Le vitamine potremmo indicarle in qualche modo, credo, ma le altre non lo so. Come faresti? Stupiscimi.» — **Read as (Claude):** Q-226 (c): (1) zuccheri and saturi a red limit on their own part inside the carbs and fat rings; (2) sale folded into the micros as sodium, a limit only; (3) every other micro its range, with an upper limit where one exists; (4) the micros as tiles scrolling sideways, each a vertical bar; (5) no icon and no colour per micro (true: `microShade` gives each group's colour lighter per item, `nutrient-rows.ts` 208) — how to tell 12 micros apart.
  **Claude's answer (premises: `features/day/nutrients.ts` `MICRO_GROUPS`: 5 vitamins A, C, D, B12, folati; 7 minerals calcio, ferro, magnesio, potassio, sodio, iodio, selenio; each item has `zones`):**
  - **Identity by symbol and shape, never by colour** (colour stays the zone's, VIS-52; nothing twice, rule 03): each **mineral a periodic-table cell** — its symbol big (Ca, Fe, Mg, K, Na, I, Se), its atomic number small in the corner, a square tile; each **vitamin a capsule** — its letter as on a supplement label (A, C, D, B12, B9 for folati), a rounded tile. Two groups, two shapes; a third group later (omega-3, fibre kinds, caffeine) gets a third shape.
  - **The bar:** in each tile one vertical bar filled to eaten ÷ target, lit from the top in its zone's colour (the macro bar's look turned upright), its zones ruler a 4 px strip on its side: short (warn) → the range (green) → the upper limit (red) where one exists (vitamin A, D, ferro, iodio, selenio, calcio, magnesio have one); **sodio** fills toward its limit only (red edge), so the sale needs no tile of its own.
  - **At rest, one tile in the rings' row's grammar:** «micro 9/12» with a skyline of the 12 bars in miniature (each a 3 px stick in its zone's colour) — the whole picture before any tap; tapped, it grows into the sideways row of the 12 tiles (Q-204 (a)), the short ones first.
  - **Zuccheri and saturi:** in the carbs ring their part keeps its place; outside the ring, over that part's arc, a thin red arc from 0 to the limit (WHO free sugars ≤ 10 % of kcal; saturi ≤ 10 %), lit when the part passes it — the green range arc's grammar, in red.
  - W-46 is in a refusal loop (6 rounds): the drawing is a **sheet of families first** (design.md 3): this pick is one family; the others from their sources (a periodic strip, Apple Health's vertical bars, a radar, a bead row, a nutrition label's % column, a heat grid).
- **Q-228** *(a design he has not seen; rule 1)* The micros: (a) **recommended**: the sheet of 6–8 families drawn in the next session on his 30 Nov, the pick above among them, he points at one · (b) straight to the pick above, drawn · (c) he says.
- **Q-233** *(a design he has not seen; rule 1; found building task 4, 2 Dec)* The card loses its
  levels (delta VIS-70), but four things live only there today (`day-page.tsx` 680–708, code
  opened): the goal line («76,3 → 72,3 kg entro…», `DayEnergy`), the cost («≈ 4,60 €»), the
  action «Ricalcola la settimana», and the limits and micros (`Nutrients` «main»/«rest», whose
  new form is task 7's sheet). Round 6 hid them without saying so; nothing he sees may go
  unasked (design.md «what the real screens hold»). (a) **recommended**: goal and cost join
  sonno and creatina as two more small facts (same tile, a number and its word; grown: the goal
  its weight chart, the cost its rows); «Ricalcola» at the head of the hours when grown (an
  action at the head, VIS-110); limits and micros stay as today's rows under the rings until
  task 7 — drawn as photos first, then built · (b) keep the two levels for these four until task
  7, the new pieces at level 0 · (c) he says.
  **His answer, 2 Dec (verbatim, whole):** «Allora, riguardo alla domanda, your call per ora, anche perché non ci abbiamo pensato ancora, ma come dobbiamo pensarci per i micro, se non l'hai già fatto, per altre cose che si rifletteranno poi sulle schede, perché dobbiamo uniformare, no? Per esempio, ci sono dei problemi che ho evidenziato nelle schede nell'Inbox che potrebbero essere riflessi anche nella scheda del giorno generale. Quindi immagino tu debba fare un triage.» — **Taken (a) by his «your call per ora»**, drawn as photos before it is built; what every card shares is settled with the inbox's card remarks (triage first). Undo: a new answer here (nothing built on it yet).
- **Q-227** *(rule 1)* This plan as the build: (a) **recommended**: as §3–§4, the absorption model
  its own change after · (b) changes he names.
  **Taken 2 Dec by his «yc» (with Q-228 (a)):** Q-227 (a) — the build as §3–§4, the absorption
  model its own change after; Q-228 (a) — the micros as a sheet of 6–8 families before any pick
  is built. Undo: a new answer here; the build's commits revert with git (branch `w47-day-card`).
