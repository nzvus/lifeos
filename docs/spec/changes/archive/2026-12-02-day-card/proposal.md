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
  **Answered 2 Dec:** Q-226 (his words, below; the red ranges became Q-243). **His answer, 2 Dec (verbatim, whole):** «Per quanto riguarda zuccheri e saturi, puoi mettere una specie di range rosso sulla partizione degli zuccheri e dei saturi nei due quadranti dei grassi e dei carboidrati? Per quanto riguarda i micro e il sale, potresti incorporare il sale nei micro e quindi mettere un limite semplicemente al sodio. Per gli altri, metti altri range, magari anche range con limiti. Per i micro, in particolare, pensavo di fare delle tile che scorrono orizzontalmente che hanno delle barre verticali, però non abbiamo icone per ogni tipo di micro. Non abbiamo colori per ogni tipo di micro, abbiamo colori per le macro categorie, se non sbaglio. Le vitamine potremmo indicarle in qualche modo, credo, ma le altre non lo so. Come faresti? Stupiscimi.» — **Read as (Claude):** Q-226 (c): (1) zuccheri and saturi a red limit on their own part inside the carbs and fat rings; (2) sale folded into the micros as sodium, a limit only; (3) every other micro its range, with an upper limit where one exists; (4) the micros as tiles scrolling sideways, each a vertical bar; (5) no icon and no colour per micro (true: `microShade` gives each group's colour lighter per item, `nutrient-rows.ts` 208) — how to tell 12 micros apart.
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
  **Answered 2 Dec:** Q-233 (a) (his «your call»). **His answer, 2 Dec (verbatim, whole):** «Allora, riguardo alla domanda, your call per ora, anche perché non ci abbiamo pensato ancora, ma come dobbiamo pensarci per i micro, se non l'hai già fatto, per altre cose che si rifletteranno poi sulle schede, perché dobbiamo uniformare, no? Per esempio, ci sono dei problemi che ho evidenziato nelle schede nell'Inbox che potrebbero essere riflessi anche nella scheda del giorno generale. Quindi immagino tu debba fare un triage.» — **Taken (a) by his «your call per ora»**, drawn as photos before it is built; what every card shares is settled with the inbox's card remarks (triage first). Undo: a new answer here (nothing built on it yet).
- **Q-227** *(rule 1)* This plan as the build: (a) **recommended**: as §3–§4, the absorption model
  its own change after · (b) changes he names.
  **Taken 2 Dec by his «yc» (with Q-228 (a)):** Q-227 (a) — the build as §3–§4, the absorption
  model its own change after; Q-228 (a) — the micros as a sheet of 6–8 families before any pick
  is built. Undo: a new answer here; the build's commits revert with git (branch `w47-day-card`).

## 6. The build refused (2 Dec) — the study
**His words (verbatim, whole):** «Scusami, che cosa hai fatto? Gli altri grafici dove sono? Sono scomparsi, dove li hai messi? Li hai nascosti. E poi non ci siamo, devi ancora fare le altre cose. Ti ho detto che le tile costo, peso, con le cose e creatina sono troppo grosse e ci sono eccessive. Anche quando sono molto estese puoi farle molto più sottili, non danno tante informazioni, non hanno grafici, quindi puoi farle molto molto più sottili. Il sonno ho capito che deve avere la sua versione più estesa. Ti direi che il peso potresti fare in una sua versione estesa l'andamento, mostrare l'andamento nel tempo di quello e anche una linea per le misure, se c'è. Anche del costo la stessa identica cosa. Quando sono più piccole devono essere molto più cioè devono essere molto piccole. E poi non hai fatto ancora la cosa che ti avevo detto dei range degli zuccheri e dei grassi saturi sulle ruote, cioè sui rotori, fare dei così rossi per quanto riguarda. E poi i previsti non si capiscono bene, non le non hai fatto il creato il pattern dei previsti, non li hai messi. E non si vede tutti i range con tutti i valori poi considerati con i previsti, non li hai messi, non li hai creati. Insomma devi rifare tutte queste cose, rivedi le conversazioni precedenti e anche gli artifact precedenti, avevamo costruito già un bel po' di cose e fatto già considerazioni a riguardo.»

**Why it failed (Claude):** built against round 6's photo alone; his answers after it were not gathered (RULES_LOG, 2 Dec), and the build removed what the old levels showed without asking.

### 6.1 What the card showed before (main, code `DayHero` + levels) and where it is now (`w47-kit`)
| Before | Now | Lost? |
|---|---|---|
| L0 the energy curve through the day (eaten steps, the target's pace line, the planned dashed, now) | gone; the hours chart only on a tap of the bars, and without the eating curves (§3 fault 4: dots until the absorption model) | **yes** — the one chart seen at rest |
| L0 «1.891 / 2.205 kcal», «89 raggiunto» | the eaten bar's «1.891 −740»; the voto strip «89» | the voto's word |
| L1 each macro's row with its zones ruler; the kcal bar with the consumo | the rings with their range | the zones' grams on each change |
| L1 the criteria (`Voto`) | the voto strip at the top | no |
| L1/L2 zuccheri, saturi, sale; vitamine e minerali | the same rows, under the small tiles | no (to become the Skyline, Q-236) |
| L2 the energy rows (base, giornata, passi, allenamento, digerire, each with ±) + «La settimana in Andamento ›» | the consumo bar's parts (no ± per part); the link at the hours' head | **the ± per part** |
| L2 the cost: eaten · still to eat · at the day's end | one number «≈ 4,60 €» | **eaten / planned / end** |
| L2 the goal: «76,8 → 72,3 kg entro… · vai a … ne servono …» | «76,8 → 72,3 kg / entro il 20 dic» | **the pace** |
| Round 6 hours: each pasto's eating curve (a sketch) | not drawn (§3 fault 4) | **yes** |

### 6.2 His asks after round 6, still not built (each with where he said it)
1. Red ranges for zuccheri and saturi on the carbs and fat rings — Q-226's answer («una specie di range rosso sulla partizione degli zuccheri e dei saturi»).
2. The planned pattern — VIS-22 (outline + hatch; «previsto · fatto · saltato is the box's shape»); today a planned part is only a lighter shade (`energy.ts` 156 `dimmed`, `macro-rings.ts` 108).
3. The ranges judged with what is planned — FD-34 («a day still going is judged on eaten + planned («→»)»): the rings show eaten + planned as one number, the range does not say «with the planned».
4. Creatina's tile: «deve solo dimostrare un riempimento… eccessivamente grossa» (round 5); now goal and cost too: «molto molto più sottili».
5. Grown: sonno its own (as built); peso its trend over time with the waist as a second line when measured; costo its trend over time.

### 6.3 Data checked (his 30 Nov export)
30 Nov has 1 planned meal (the planned pattern shows there); 40 weigh-ins from 2 Oct to 30 Nov, 33 of them with the waist (the peso tile's two lines); 1.076 logged lines with a priced pack (a cost per day for its trend).

### 6.4 Questions (his)
- **Q-240** *(rule 1)* The charts at rest: (a) **recommended**: the hours chart open in the card at rest under the two bars (tapping the bars only switches pasti ↔ macro), the eating curves back as round 6 drew them, marked «stima» until the absorption model · (b) as now, the hours on a tap · (c) he says which charts he misses.
- **Q-241** *(rule 1)* The small tiles: (a) **recommended**: shut, one thin line each (≈ 32 px: icon · number · word), sonno with its small circle, creatina its fill behind the line; grown: sonno as now, peso its weight trend with the waist line, costo its trend per day, creatina its tank · (b) he says.
- **Q-242** *(rule 1; VIS-22, FD-34)* The planned: (a) **recommended**: every planned part hatched (VIS-22's 135° hatch) in the rings, the eaten bar and the hours; the range judged on eaten + planned with the number «→ 245 g» when something is planned · (b) he says.
- **Q-243** *(rule 1; Q-226)* Zuccheri and saturi: (a) **recommended**: as Claude answered under Q-226 — a thin red arc outside the ring over that part, from 0 to the limit (WHO ≤ 10 % of kcal each), lit when passed · (b) he says.
**Answered 2 Dec:** Q-240…Q-243 (a). **His answer, 2 Dec:** «yc» — **Taken:** Q-240 (a), Q-241 (a), Q-242 (a), Q-243 (a). Undo: a new answer here; the redo's commits revert with git.
**Built 2 Dec** (tasks 4b): all four as recommended. Not seen on his data: the planned hatch (30 Nov's
one planned meal counts as saltato on a past day): seen on the gallery's card at 360 and 320. Named, not
fixed: tiles under 44 px (32, his «molto molto più sottili» against PRD-12's 44: a named exception to add);
the 14 days of cost read on every Oggi visit (13 more days of rows over the same statements).

## 7. His word on the redo (2 Dec) — the study
**His words (verbatim, whole):** «Secondo me, anche da estese, puoi fare le tile molto più sottili riguardo creatina, pesi e costo. A parte che sono fatte male, c'è un sacco di spazio vuoto che non utilizzi. Poi mi piacerebbe che utilizzassi colori anche per le scritte di sonno, creatina e pesi per capire il trend. Il peso e gli altri parametri hanno tutti degli andamenti, quindi devono avere anche loro dei voti, quindi potresti metterli pure a fianco, magari metterli nella parte destra delle tile. Non lo so, come lo faresti? In modo simile a come avviene per... No, però in effetti forse non ha senso perché il voto della giornata si basa anche su questi, quindi non avrebbe senso. Però ci sta avere i voti singoli o no? No, no, vabbè, lasciamo perdere, altrimenti qualsiasi cosa dovrebbe averli. E poi non vedo i micro. Dove sono i micro? Ti mancano quelli. E poi quali altri problemi vedi? Io vedo la settimana in andamento, ricalcola la settimana. A parte che non mi ricordo nemmeno la funzione di quel tasto, non so nemmeno se è deprecata. Poi il giorno con la sua icona in alto a sinistra, anche quello dovrebbe stare in una tile, centrato, bene. Poi cos'altro ti avevo detto? Quali altre criticità trovi? Spero che nella versione minimizzata siano applicati anche i cambiamenti riguardo alle previsioni eccetera. E poi le previsioni riguarderanno anche il consumo, perché se io poi vorrò pianificare delle sessioni varrà anche per quello, no? Ma magari lo vediamo dopo, non lo so.»

**Read as (Claude):** the grown peso, costo and creatina tiles are a third build of one element: a sheet of families first (design.md 3). Dropped by him: a voto per tile («lasciamo perdere»).

**Facts checked:**
- «Ricalcola la settimana» (`recomputeTargets` → `recomputeWeekTargets`) redoes this week's automatic targets (kcal, macros) from today's data; they are otherwise made once, on the week's first open (`ensureWeekTargets`). Live, not deprecated.
- The band (minimised): its macro bar drew the planned a shade lighter — **fixed 2 Dec** with the ring's bar (the twins of Q-242 (a)), hatched.
- Planned sessions already add to the consumo (`day-energy.ts`: spread from now to the day's end on «allenamento»), drawn as done: not hatched.
- The micros: the skyline built (task 7, 2 Dec), under the rings; the old rows gone.

**The sheet to draw (families for a thin grown tile, each from its source):** A sparkline row (Tufte): the line at the tile's right, 40 px; B kit `Trend` (VIS-115, the esercizio's strip); C kit `Andamento` ground cut to 64 px, its words one line; D bullet chart (Few): now against the goal, the average or full, with zones; E kit `FasciaBar` (VIS-52) with the days as ticks; F a Skyline of the days (VIS-43, his pick for the micros today).

**Critic (Claude, the redo's photos):** 1 the card at rest is 841 px at 360 (769 before): the hours open and four tile rows; 2 the tiles fall one per row (their words are long) — half-empty rows; 3 the zuccheri and saturi rows repeat the rings' red arcs (rule 03), sale alone has no arc; 4 the title and the weather tile differ in height and look; 5 the trend words are all grey (his point).

### Questions (his)
- **Q-244** *(rule 1; design.md 3)* The grown tiles: (a) **recommended**: the sheet A–F drawn on his 30 Nov, peso, costo and creatina each in every family, 360 and 320 · (b) he names a reference.
- **Q-245** *(rule 1)* Trend words in colour: (a) **recommended**: each fact's trend word in its tone (good = herb, against = warn, nothing to say = muted), the tone from its own rule (peso: toward the goal; creatina: rising or full; sonno: ≥ 7 h and near his usual) · (b) he says.
- **Q-246** *(rule 1)* The title: (a) **recommended**: «Il giorno» with its icon in a tile as tall as the weather tile, both on one row, centred · (b) he says.
- **Q-247** *(rule 1)* «Ricalcola la settimana»: (a) **recommended**: off the card — the week's targets stay fixed for the week; the button moves to Andamento's week, beside the targets it changes; the card keeps «La settimana in Andamento ›» · (b) recompute on its own at each weigh-in or goal change, no button · (c) as now.
- **Q-248** *(rule 1; VIS-22, Q-242's twin)* Planned sessions in the consumo: (a) **recommended**: their part in the consumo bar and in the hours hatched, as the food's · (b) later.
- **Q-249** *(rule 03)* The limits rows: (a) **recommended**: with the Skyline (task 7) the zuccheri and saturi rows go (the arcs say them), sale joins the Skyline as a limit · (b) keep them.
**Answered 2 Dec:** Q-244…Q-249 (a). **His answer, 2 Dec:** «yc» — **Taken:** Q-244…Q-249 (a). Q-245, Q-246, Q-247 drawn with Q-244's sheet before any build (design.md 3); Q-248 built (the hatch he has seen); Q-249 with task 7. Undo: a new answer here.

## 8. His direction on the sheet (2 Dec)
**His words (verbatim, whole):** «Allora, il titolo deve prendere tutto lo spazio che può, non è che la tile deve essere solo un pezzo. C'è una regola apposita per prendere tutto il spazio in orizzontale per le tile. Per quanto riguarda la A24, la A già è meglio, solo che toglierei le scritte costo perché c'è già l'unità di misura dell'euro, quindi è inutile. Toglierei scorte in aumento, metterei le freccette semplicemente. E i grafici li metterei, rinchiuderei nelle tile, in delle tile, come quando i voti minimizzati nell'elenco, esattamente come quello. Poi da esteso sì, farei tipo la B, però comunque più sottili, ok? Cioè non così. Più sottili, cioè non serve fare e poi ripeti costo e costo, cioè ripeti le leggende più volte, quindi non avrebbe senso. Potresti condensare mettendo, quando sono estesi, in alto la percentuale. Più che altro, secondo me, questo tipo di grafici dovresti uniformarli, perlomeno per la base. Cioè, per esempio, trova ovunque dove sono e cerchiamo di uniformarli perché, per esempio, nella scheda del giorno per i grafici avevo messo sopra le unità di misura. I colori per le leggende e le cose dove le abbiamo messe? Nel caso in cui sono poche, secondo me, possiamo metterle magari sempre in celle tile sul grafico, non so come. E il titolo, la cosa, io guadagnerei spazio mettendolo altrove, cioè o in verticale a sinistra oppure, sì, probabilmente sì. Magari ruoti i numeri, cioè li fai li ruoti a 90° così li metti li metti di lato. E ti avevo detto anche di usare i colori, cioè anche i colori sono indice di qualità, bontà, eccetera, quindi su quei numeri usi proprio dei colori.»

**Read as (Claude):** (1) the title tile grows, the weather tile keeps its size — built 2 Dec (rule 04). (2) Q-244 shut = A: no word where the unit says it («costo»), the trend an arrow (no «scorte · in aumento»), the number in its quality colour (Q-245), the little chart enclosed in a chip tile as the voto's minimised chip in Elenco (VIS-43). (3) Grown = B (kit `Trend`, VIS-115) thinner: the value at the top, no legend repeated, the window chips («14») turned 90° in a thin column at the left, legends as tile cells on the chart when few. (4) **One base for every chart**: units at the top as in the day card's hours, legends as tiles on the chart — first an inventory of every chart, then one base, drawn in ≥ 3 places (design.md 3, a shared kit piece).

**The inventory (grep of the kit and app, 2 Dec, every use):** four pieces draw a measure over time —
`Chart` (PAT-53: `PlanBox`, Andamento's tracker page), `Trend` (VIS-115, his round 17: `Cube` the
esercizio, `PlanBox`), `Andamento` (its ground, bars, threads, glasses, tank: `PlanBox` a voce grown —
pesata, notte, acqua, dose —, `SmallFact`), `DayHours` (the day card). Four looks of one idea (rule 01).

**Plan (Claude), the next round, drawn before any build:** the base = `Trend` (the look he approved,
rule 10), thinned: the units on top as in the hours (his «sopra le unità di misura»), the value at the
top, legends as tile cells on the chart only when 2+ lines, the window chips a thin column at the left
with the numbers turned 90°, numbers in their quality colour. Drawn in ≥ 3 places (design.md 3): the
day card's peso / costo / creatina grown, the esercizio's cube, a pesata's box grown; the shut tiles as A
with the chart in a chip (the Elenco voto chip, VIS-43), the arrow for the trend, no word the unit says.
`Chart` and `DayHours` follow after his word on the base (a second step of the same change).

**The round, drawn 2 Dec** (`LIFEOS/review/2026-12-02/w47r8/index.html`, `scratch.diff`; kit `Trend` changed in
scratch, so every place it is drawn shows it): the base = `Trend` 64 px high (was 112), the value, unit
and arrow at its top in the quality colour, the legend only for 2+ lines as tiles on the top row (under
the value when they do not fit), the window chips a 22 px column with the numbers turned 90°. Places: the
day card's creatina, peso (with the waist), costo grown; the esercizio's cube (Forza · Volume · Voto). The
shut tiles: A — the number in its colour, the arrow, the chart in a chip as the Elenco voto's; no
«costo», no «scorte · in aumento»; the goal's date moves to the grown head. Named: the peso's «15» is the
weigh-ins' count, not days (the drawing's data; the build reads days); sonno keeps its dial and words.

**His word on the round, 2 Dec (verbatim, whole; five crops: the peso's head with the «peso · vita» pills under it; the cube's «Forza · Volume · Voto» pills; the cube's «fatto · di solito · l'ultima volta» tiles under its chart; «97 % scorte ↗»; «≈ 4,60 € ↘»):** «non mi piace qui» — **Refused 2 Dec** (the chart's head and legends).
**Read as (Claude):** the value written loose over the chart (free text, rule 04), and two looks of legend in one box (pills on top, the round-17 tiles under the cube) — one thing drawn two ways.
- **Q-250** *(rule 1; rule 04, rule 10)* The chart's head and legend: (a) **recommended**: one row of equal tiles above the chart, in the look of the cube's round-17 tiles (his approved): the first the value · unit · arrow in its colour, then a tile per line only when 2+ (with its line's mark); the cube's own row the same piece · (b) the value as a tile inside the chart's top-left corner, the legends as the cube's row of tiles under the chart · (c) he shows a reference (a screenshot).
**His answer, 2 Dec (verbatim, whole):** «Sì, non mi piacciono in generale le parti di sopra. Sono tutte poco uniformi, quindi vanno uniformate. Come vogliamo risolvere?»

**The Q-250 sheet, drawn 2 Dec** (`LIFEOS/review/2026-12-02/w47s9/index.html`, `scratch.diff`, his «YC»): six
heads on one chart base (Trend 64 px, the window column turned), on his 30 Nov creatina · peso+vita ·
costo: **A** one row of round-17 tiles above (value tile first, a tile per line only with 2+) —
recommended; **B** the same row under the chart; **C** the value a tile in the chart's corner, the
legend under (covers the line); **D** an Elenco box's head (icon · name · value chip); **E** the value a
tile above, lines labelled at their ends (Tufte); **F** Andamento's words closed in one tile at the left.
Found on the way: a React «unique key» warning in DayCard's render on /oggi, already on the branch (not
the sheet's); to find in the build slice.
**Answered 2 Dec:** Q-250 (a) (with the icon). **His pick, 2 Dec (verbatim, whole):** «Ok, magari fai A, però in alto a sinistra metti l'icona, perché tutto deve avere un'icona, quindi l'icona di quello. Che ne dici? Ovviamente in una tile piccola.» — **Q-250 (a) + the icon**: the head row = a small square tile with the chart's glyph, the value tile, a tile per line only with 2+.

**His word on the build, 2 Dec (verbatim, whole; six crops: sonno grown, a pesata, acqua, the hours' head, creatina's and the esercizio's icon tile over the window column):** «Non ti rendi conto che ci sono dei problemi. Guarda il sonno: le tile non sono allineate della stessa dimensione e spreca inutilmente tantissimo spazio, quando potresti tranquillamente rimpicciolire tutto. Insomma, è una gestione dello spazio tremenda. Lo stesso per le pesate: è inutile dedicare tutto quello spazio. Vedo anche simili difetti di disallineamento con l'acqua. Insomma, vanno aggiustate queste cose. Anche la cosa del ritmo dopo: vedo che le tile sono disallineate e dimensionate in modo sbagliato. Oppure anche questi angoli qua: vedo che non sono ben allineati. Per il resto, your call.»
**Read as (Claude):** the head's tiles one height in a row; the icon tile exactly the column under it (width, corners); Andamento's tiles still sized for the words they no longer hold — the instrument fills them, the tile shrinks. Fixed in `ChartHead` and Andamento's sizes (every place), checked by script (rule 09).

**His word on the fix, 2 Dec (verbatim, whole; crops: sonno grown, «saldo», the gallery's «Mangiato per giorno · la linea è il consumo appreso», acqua):** «Sì, secondo me quella del sonno puoi zoomarla più lateralmente, cioè in tutte le sue posizioni puoi zoomarla più lateralmente, cioè mostrare solo da 21 fino a 10. Non lo so, secondo te? Tanto gli altri raggi sono vuoti, quindi si creano dei vuoti ai lati che non hanno senso. Per il resto, perché saldo non ha una tile in questa foto? E poi, per esempio, la scritta "mangiato per giorno" la linea il consumo ha preso, ha senso ancora che ci sia? Perché nel caso almeno c'entra la. Inoltre, per quanto riguarda la questione dell'acqua, potresti tranquillamente spaziare di meno ai contorni della tile di sfondo, perché non ha senso che lasci così tanto spazio. E soprattutto, perché c'è questo carattere strano? Assicurati che tutte le tile abbiano lo stesso kit di caratteri, dei numeri, delle cifre, dei testi, dell'utilizzo dei colori, delle sfumature, dei volumi, dei padding, insomma tutte queste cose, delle ombre. E poi un'altra cosa, quando sono minimizzati non ha senso che siano così stretti, cioè puoi allargarli, intendo i grafici, cioè quando sono minimizzati nelle tiles, puoi tranquillamente allargarli o no? Dimmi tu. E poi vorrei che mettessi anche come per gli altri un'icona per il sonno e semplicemente la ruota la sposti a destra nella tile, in una tile appositamente, oppure non fai la ruota e fai anche lì una specie di grafico, oppure semplicemente solo la prima barra del grafico esteso del sonno, cioè solo quella odierna. Una cosa simile, che ne pensi?»
**Read as (Claude):** (1) the nights' hours fitted to the data in every place (no empty hours at the sides); (2) «saldo» keeps its tile when pressed; (3) a line is named in the chart's head as a tile, never a caption; (4) acqua's glasses closer to their tile's edge, the unit not a lone «l» that reads as a bar; one look for every head tile, checked by script; (5) the shut facts' small charts take the free width; (6) sonno shut as the others: icon, value, and tonight's night bar (the grown chart's first row) as its small chart. Claude's pick on his «che ne pensi?»: tonight's bar (the same drawing as the grown chart, rule 03 and PAT-102), not the ring.

**His word on the shut facts, 2 Dec (verbatim, whole; crop: sonno's chip, tonight's thread alone):** «Ritengo che le barre siano troppo alte, quindi dovresti restringerle tutte, non ha senso mantenerle tutte della stessa lunghezza. Per quanto riguarda quella del sonno, singola non mi piace. Dovresti mostrare anche i numeri, quindi non ha senso. Come faresti secondo te? Magari riusciresti a mettere più righe riferite anche ai giorni scorsi e anche dei numeri minuscoli per indicare le fasce temporali, però poi non si può fare. Non lo so, tu come faresti?»
**Read as (Claude):** (1) the four shut facts thinner and each as wide as it needs, not four full rows; (2) sonno's chip refused: a lone thread without its hours says nothing. Fourth refused round of W-47: a study, then his pick (design.md 3).

**The study (Claude, 2 Dec), his «tu come faresti?»** — what a shut fact must say: its number, its own past, at a glance, in a line no taller than its words (rule 04, VIS-43). His idea (several nights with tiny hours) asks 7 threads and labels in a 24 px chip: at 2 px a thread and 7 px type it cannot be read, as he guessed. Six families, each from a source:
- S1 *the other facts' chip (Trend, VIS-43)*: hours slept per night as a line, last 14, the 7–9 h band dashed; the word «00:28–06:44». One look with creatina, peso, costo.
- S2 *Andamento's «ore per notte» bars*: 7 thin columns, tonight lit, the band faint; the word the bed–wake.
- S3 *the day's hours lane (DayHours)*: tonight's bar with «00:28» and «06:44» written at its ends.
- S4 *the grown threads, shrunk (his idea)*: 4 nights as 3 px threads, «21» and «10» at the ends.
- S5 *Apple's sleep clock (round 6, his «preferivo il cerchio»)*: the dial in its own small tile at the right.
- S6 *the grown head*: no chip; «6 h 16 · 00:28–06:44» as number and word.
- **Q-251** *(rule 1; a design he has not seen: drawn after his word)* Sonno shut: (a) **recommended** S1 — the same chip as the three facts under it (rule 07, rule 10), its past in it, the times as its word · (b) S2 · (c) S3 · (d) S4 · (e) S5 · (f) S6. How to answer: «Q-251 a» (or b…f).
- **Q-252** *(rule 1)* The facts' size: (a) **recommended** thinner (28 px, the chip 20) and each as wide as it needs, two in a row when both fit (sonno · creatina, then peso, then costo), the chip a fixed 60 px so the charts still read alike · (b) thinner, kept one per row · (c) a 2 × 2 grid of equal halves. How to answer: «Q-252 a» (or b, c).
**Answered 2 Dec:** Q-251 (a), Q-252 (a). **His answer, 2 Dec: «yc»** — Q-251 (a) and Q-252 (a) taken (undo: revert the commit that builds them). Drawn on his days and shown before he sees anything else (design.md 3).

**His word, 2 Dec (verbatim, whole; crop: creatina's tile, its fill short of the right edge):** «Senti, giusto una cosa: non mi piace che quando clicchi, quindi quando c'è la selezione, parte della tile non viene evidenziata. Questa cosa la riscontro spesso, mi capita spesso. Cioè, taglia le selezioni, gli evidenziamenti, oppure li fa male. Insomma, è un po' strano.»
**Read as (Claude), fixed as a pattern:** a part-filled background reads as a highlight cut short. Scanned every lit thing (pressed, selected, expanded, current, fills) on Oggi, Elenco and the gallery for a clipping parent or a fill short of its tile (`w47b10/lit.mjs`): the only visible one was the facts' fill (4 px short on his day, 51 px in the gallery); the open boxes' head buttons pass their box by 7 px, an invisible hit area only. A level with its chart gets no fill (rule 03); alone, a 3 px bar on the tile's floor.

## His 2 Dec on the task 7 build (verbatim, whole)
«falle piu strette, e togli questo» [a photo of «La settimana in Andamento › · Ricalcola la
settimana»] — «inoltre queste si devbono adattare a tutta la larghezza» [a photo of the four small
facts]. **Read as (Claude):** the micro bars thinner (10 px in their column, the symbols and the
label unchanged); the row over the hours gone (DayCard's `hoursHead` removed; the parked React key
warning of tasks 4d went with it); each small fact the card's whole width, its chart at the end —
this replaces Q-252 (a)'s «each as wide as it needs». **Done 2 Dec** (#446). Named: «Ricalcola la
settimana» (`recomputeTargets`) has no button left anywhere; the week's targets are still made by
`ensureWeekTargets` when the week is read. At 320 the facts' words stay hidden (peso's row needs
about 290 of 264 px).

**His next word, 2 Dec:** «si deve poter scorrere ti ricordo». **Read as (Claude):** the skyline
scrolls sideways, as he asked at Q-236; after «falle più strette» every bar fitted at 360, so
nothing scrolled. **Done:** fixed 28 px columns (the thin bar in each), the row runs past the tile;
the scroller a plain box around the tap button. Checked with a finger drag (raw touch,
`w47m/swipe.mjs`): 360 moves 152 px, 320 the same way; the drag never opens the label, a tap does.
The old button scrolled too at 320 (same drag): the fault was the fit, not the element.

## 9. His 2 Dec evening (inbox; the part on this card, verbatim — the whole in BACKLOG W-53)
«Stavo pensando che ai rotori dei macro, quando li clicchi, oltre alle funzionalità di selezione, sia nella cosa del giorno che nelle varie schede di pasti e ingredienti, devi fare una cosa intelligente che sotto compare una griglia. In pasti e ingredienti accade già quando clicchi nutrienti, che ti compare le qualità o i sotto nutrienti di quel macronutriente partizionati in modo giusto, eccetera, con le griglie, le quantità, eccetera. Però mi sa che nella scheda del giorno questo non avviene e invece deve avvenire. Ovviamente per ogni macro è diverso, per le fibre sono tutti i tipi di fibre. Per i grassi non so se solo saturi e insaturi, penso anche altro, tipo l'omega-3, che tra l'altro non abbiamo come obiettivo e dovremmo metterlo, magari come altro range sul rotore, penso, però verde o di un colore diverso, non lo so. O forse no perché sarebbe minuscolo, quindi non si vedrebbe. O forse un pallino, non so. Anche le proteine penso le qualità, i carbo penso anche quelli, insomma quelle cose che abbiamo registrato. Sarebbe bello avere delle icone per ognuno di questi, però non so se ce le abbiamo.»
**Placed (Claude):** true in the code — `DayCard.tsx` draws a `RingBar` under the ring picked, the
boxes draw `MacroColumns`. He named the model, so the card reuses `MacroColumns` itself under the
ring picked (design.md 4, rule 01), with an icon per kind (new: none exists). Omega-3 on the ring:
Q-258. One round on his 30 Nov before the build (W-53's order).

## 10. W-53's round (3 Dec) — the plan
**Reading list (read):** BACKLOG W-53 (whole), Q-258 (a), Q-259 (a); §9 above; design.md 1–6;
VIS-04, VIS-113/114; kit `DayCard.tsx`, `RingBar.tsx`, `NutrientColumns.tsx` (`MacroColumns`),
`Nutrients.tsx` 200–223, `nutrient-rows.ts` `nutrientsL1`/`KINDS`, `Voto.tsx` 526–571, kit.css
`.k-voto-shut`; features `day/nutrients.ts` `presentDay`; `boards-tools/icons.json` + `icons_build.py`;
memories local-signed-in-screenshots, fewer-photos, generated-files-edit-the-source.
**Lines it rests on:** W-53 «In pasti e ingredienti accade già… Però mi sa che nella scheda del
giorno questo non avviene e invece deve avvenire»; design.md 4 «the change reuses that piece's own
component, never a lookalike»; VIS-04 «No card in a card»; W-53 «fare semplicemente due tile
affiancate, quella con le barre e quella col voto… togliere la tile di sotto»; Q-258 (a).
**Checked:** `presentDay` already gives the day's macros `parts`, `partZones` (omega-3's range
among them) and `sources`: `MacroColumns` reads them as they are — no new data.
**The round (Claude's picks), drawn on his 30 Nov, 360/320, before | after:**
1. The ring tapped: `RingBar` stays (the pasti, by time), `MacroColumns` under it (the kinds with
   their ranges, «da dove» by cibo) — not twice (rule 03): the bar splits by pasto, the grid by kind and cibo.
2. An icon per kind (18, Tabler, by the food the kind comes from: uovo, legumi, cereali; grano,
   baguette, mela, lecca-lecca; avocado, noci, pesce, formaggio, biscotto; foglia, riso, avena,
   ciliegia, pianta, germoglio), in `icons.json` `nutrients` as «macro:kind», drawn in the grid's
   name cell: in the day's card and in every box (one piece, ≥ 3 places).
3. The voto shut: its ground (`.k-voto-shut`'s `--vt`) moves to the strip; two tiles side by side,
   in the day, a pasto, an esercizio.
4. The tile levels counted by script (a `--vt` ground inside another) in the day's card, a pasto, a
   cibo, an esercizio; the nested ones named.
**His word, 3 Dec: «yc»** — the round approved as drawn, Q-260 (a) (the day's grid keeps «da dove»). Built in #451.

## 11. His 4 Dec inbox: the voto's bars, the weather, the card redone in the app's style (W-97, W-98, W-99)
- **W-97** (verbatim, whole): «Le visualizzazioni delle tile di voto sono un po' rotte. Ci sono troppi spazi e padding tra le barre e sono formattate male. Dovresti avvicinarle di più e soprattutto allargarle. Inoltre, non voglio che ci sia spazio sullo sfondo. Controlla i padding e come vengono formattate con la larghezza, diventano un po' strane. Questo accade anche nei vari livelli di minimizzazione e non, cambiano stile quando selezioni il grafico a barre alla massima estensione. È un po' strano.» Photos: `LIFEOS/review/2026-12-04/triage/image-5.png`, `image-6.png` (the
  day card, two levels), `image-7.png` (a pasto's box).
- **W-98** (verbatim, whole): «Comunque è un po' strano quello che succede con il meteo nella scheda del giorno che è formattato male. A parte che non dovrebbe permettermi di aprirlo solo tramite i puntini, ma cliccando tutta la scheda. E poi formatta male quella scheda del giorno, sarà che anche il design non è coerente, poi il padding è tutto sbagliato, insomma va rivisto.» Photos: `LIFEOS/review/2026-12-04/triage/image-2.png`, `image-3.png`,
  `image-4.png` (the card closed, the weather at level 1 and 2).
- **W-99** (verbatim, whole): «In realtà, se proprio devo dirti, va rivista un po' tutta la scheda del giorno perché avevamo usato questo tema per farlo un po' in trasparenza, opacizzato per le animazioni del meteo, ma credo che adesso sia meglio non fare una cosa del genere, ma conformarci e uniformarci allo stile generale dell'app e quindi così tutte le tile eccetera. Poi magari studiamo meglio anche padding, misure e tutte queste robe e facciamo anche uno studio di priorità perché non viene denotato bene né il voto né il deficit rispetto al consumo effettivo e rispetto al deficit previsto dal piano, deficit o surplus ovviamente, né altri valori che magari vorrei evidenziare di più, magari quelli critici e cose così.»
- **Read as (Claude):** W-97 is the kit `Voto`'s bars (VIS-115), in every box, not only the card:
  gaps and inner padding too wide, bars too narrow, the tile's ground showing around them, and a
  different look at each level of the card (a pattern change, design.md 4: drawn in ≥ 3 places).
  W-98: the weather twice (a small «3° Sereno» tile and the weather band under it), opened only
  by its dots — the whole band should open it (VIS-70's levels on a tap of the piece). W-99 asks
  the whole card again: the translucent, frosted ground made for the weather's animations goes
  (**against** the card's earlier look, VIS-75 / §7–§8 of this proposal: his later words win),
  the card takes the tiles every box has; then a **priority study** (design.md 0, VIS-110): what
  comes first — the voto, the balance against what he really burnt and against the plan's
  deficit or surplus, the critical values — measured paddings and sizes.
- **Formalized:** one study of the card, as W-41 and W-46 taught (usability study first, memory
  usability-study-before-a-screen): what he reads on it and in which order, counted on his days;
  W-97 and W-98 are parts of it, drawn in the same round (the voto's bars also in a pasto and a
  cibo box, rule 07). No build before his word on the study. Joins W-47 (the chart base, §6–§8),
  W-31 (the weather). Order: session 6's next step.

## 12. His 5 Dec: no «Fatto · Salta» on a previsto, the tick on the rail (W-137) — the round
His words: BACKLOG W-137 (verbatim, whole). **Step: open** (a pattern on every previsto voce; Z3).
**Reading list (read):** BACKLOG W-137; PAT-15, PAT-74, PAT-97; VIS-22, VIS-60, VIS-61 (the
pasto's band tick), VIS-62; MOD-10…15; `features/day/entry-acts.ts`, `EntryRow.tsx` (acts, the
band's `onTick`, the `tick` key), `voce-face.ts`, `present.ts`, `DayPlanBar.tsx` (a ciclo's step
skipped: another thing, untouched); `core/entries/timing.ts`, `write.ts` (`setEntryStatus`); kit
`Box.tsx` (`.k-rail`), `kit.css` (`.k-rail`, `.k-row.planned`); `design.md` 3–6; his export of 5 Dec.
**Lines it rests on:** VIS-22 «Previsto · fatto · saltato is the box's shape, never an icon»;
VIS-60 «it gains space, never takes it» and «a tap on a voce's rail opens its clock under it»;
MOD-13 «"Fatto" on a previsto voce sets its time to now»; MOD-15 «a past previsto never done
follows a setting: saltato (default)»; PAT-74 «after "Fatto"… "tieni le 20:00" puts the planned
time back».
**Premises checked:**
- *Counted on `lifeos-2026-12-05.json` (top-level entries, 1,258; script in the chat's run):*
  status `skipped` 5 in all (4 typed, 1 import), **all 5 deleted afterwards**; 0 saltato alive.
  Typed previsti deleted while `planned`: 30 (22 pasti, 7 sessioni, 1 pesata; 26 on their own
  day). Typed voci born ≥ 20 min ahead and fatto today: 71 (65 pasti). `blockId` set on 0 voci:
  no ritmo writes a voce yet, so no ritmo's count changes. One import left `planned` (21 Oct).
- *The code, opened:* `entryActs` gives a previsto «Fatto» + «Salta» (a sessione «Inizia» +
  «Salta», a running one «Riprendi»), a saltato «Ripristina»; `EntryRow` adds a second tick (the
  pasto's band `onTick`, every other voce's `tick` key in its actions row); `pastState` makes a
  past `planned` saltato on read, by the setting — «saltato» does not need the key; a trashed
  voce of a blocco is not written again (`facts.ts`, the «never twice» index, PL-40).
- *Measured on his 28 Nov at 360* (`LIFEOS/review/2026-12-05/tick/`, `geo.mjs`, `sheet.mjs`):
  the rail 20 px wide, 8 px free each side; the hour's text 12 × 27 from its top; the keys row
  32 px: a shut creatina 78 → 46 px without it, the colazione 88 → 56, the open creatina 202 → 166.
**In every option:** the «Fatto · Salta» row and the previsto's ✓ key and band tick go (rule 03:
the rail says it); a sessione keeps «Inizia»/«Riprendi» (a door, not a state); «saltato» stays
as the past previsto's derived state with «Ripristina»; a fatto box is unchanged; the toast of
PAT-74 unchanged.
**The sheet** (`LIFEOS/review/2026-12-05/tick/index.html`; three previsti — creatina, pasto,
sessione — 360 and 320; drawn by CSS on the real page, nothing built):
- **Q-396** *(the look; Rests on: the measures above, `kit.css` `.k-rail`)* Where the tick is:
  (a) **recommended:** «Sotto l'ora» — a see-through ✓, 16 px, in the rail's column under the
  hour, in the voce's colour: his own words, room empty today, the same place at every height;
  (b) «Il nodo sulla barra» — the ✓ in a dashed ring on the bar (a timeline's node), 18 px, 7 px
  out into the page's margin: reads more as a key, a new shape on the rail; (c) «Lo scorrimento»
  — nothing drawn, a slide to the right is fatto as the left one deletes: no room and no clash,
  but nothing says it is there and an open box's tile rows also slide sideways.
- **Q-397** *(the touch; Rests on: `Box.tsx` — the rail is one button, `onTime`; zones measured
  36 × 28 and 36 × 18…50)* What a tap on a previsto's rail does: (a) **recommended:** two zones —
  the hour opens the clock (VIS-60 kept), the ✓ marks it fatto; both under 44 px (a named
  exception, PRD-12), a wrong tap cheap (the clock shuts, the toast has «Annulla»); (b) the
  whole rail marks it fatto (36 × 46 at least); a previsto's hour then changes only with «Orari»
  on — VIS-60's tap changes for previsti. With «Orari» on, in both: the dashed icon ring is the
  tick, the hour the clock.
**Critic pass (design.md 6):** 1 the ✓ zone is 18 px high on a shut one-line box — Q-397 names
it; 2 A's ✓ is a mark without a word — its word is the rail button's label (`aria-label`) and the
toast «Fatto»; 3 in «Orari» Push's own icon tile is empty today (not this round's; named);
4 no way back from fatto on the rail — the open fatto box keeps its ✓ key, unchanged;
5 PAT-15's row («taps the pill») is rewritten by the delta once he picks. `round-lib`: siblings
none at 360 and 320.
**Stop:** his pick on Q-396 and Q-397; then the delta (PAT-15, VIS-22, VIS-60 rewritten), the
build with its `Places:` line.

## 13. His 5 Dec answer on §12 and the «tile fantasma» (W-138) — the second sheet
His words: BACKLOG W-138 (verbatim, whole). **Answered:** Q-396 — compact (b) the ring on the bar
and (c) the slide, both; «Orari» as drawn; (a) «Sotto l'ora» **Refused 5 Dec**.
**Premises checked** (the kit `Box`'s `acts`, every caller opened): eight keys come and go with a
box's state, all in `Box.tsx` `.k-acts` (32 px + its gap) — `entry-acts.ts`: the previsto's origin,
«Fatto», «Salta», «Inizia», «Riprendi», «Ripristina», «Ripeti nel Piano»; `WaterRow.tsx`: its step
keys while `busy`. `ThisTime.tsx`'s one key is always there (not a ghost).
**The sheet** (`LIFEOS/review/2026-12-05/tick/index2.html`, `sheet2.mjs`, 360 and 320, siblings
none): the ring's mark says what its tap does — ✓ fatto, ▶ «Inizia»/«Riprendi»; the slide to the
right does the same; no keys row on a previsto (78 → 46, 88 → 56, 78 → 46 px). Q-397 (zones, with
the ring: hour 36 × 28, ring 36 × 18 on a one-line box), **Q-398** (the play: in the ring, or by
the minutes — the tile 77 → 97 px), **Q-399** (the rule for all eight ghost keys, or only the
four drawn): whole in BACKLOG W-137, W-138.
**Critic pass:** 1 the ring's zone is 18 px high — the slide is the comfortable way, said on the
sheet; 2 ▶ and ✓ are marks without a word — the rail button's label and the toast say it; 3 a
sessione marked fatto without the gym has no key under (a) — its open box's ✓ key stays for
that (not drawn: named for the third sheet); 4 the slide is invisible — the ring is its visible
twin; 5 four ghost keys not drawn — Q-399.
**Stop:** his word on Q-397, Q-398, Q-399; then the delta and the build.

## 14. The third sheet: the ghost keys left (W-138, Q-399 (a)) — the round
His words: BACKLOG W-138 (verbatim, whole). **Step: open** (drawn before any is built, Q-399 (a)).
**Reading list (read):** §12–§13; BACKLOG W-137, W-138; delta PAT-15, VIS-60; `entry-acts.ts`,
`from-tag.ts`, `EntryRow.tsx` (the band's `onTick`, the open row's `tick` key), `WaterRow.tsx`
(`busy`), kit `Box.tsx` (`.k-acts`, `.k-doorbar`, `.k-moment`, `railKey`), `kit.css` `.k-railkey`;
`tick/sheet2.mjs`, `setup.mjs`; `design.md` 3, 4, 6; his export of 5 Dec.
**Lines it rests on:** PAT-15 (delta) «A box's size never depends on its state: no keys row… a
state's key is a ring on its rail's bar»; Q-399 (a) «a mark on the rail or an icon key in the open
box's own row»; §12 «In every option: … the previsto's ✓ key and band tick go (rule 03)»; PRD-02
«a domain without data gets no new structure»; `EntryRow.tsx` «A session: begun in gym mode
(«Inizia»), never ticked done with no set».
**Premises checked:**
- *Counted on `lifeos-2026-12-05.json`:* `blockId` set on 0 of 1,895 voci — no previsto shows an
  origin today; 54 sessioni fatte alive (32 import, 22 typed), 0 with no serie.
- *The code, opened:* a saltato's «Ripristina» and a fatto's «Ripeti nel Piano» are `entryActs`
  words: shut, the `Box` `.k-acts` row; open, a `.k-doorbar` row of their own. The water's steps
  are in its open actions row and leave it while `busy`. A pasto's band always holds its tick;
  a plain voce's open row holds one only when it is not a previsto.
- *Measured on the local copy of his 28 and 30 Nov* (`LIFEOS/review/2026-12-05/ghost/`,
  `measures-*-360.txt`): a saltato 78 → 46 px without its row (the pasto 88 → 56; open, the
  creatina 202 → 162, Push 154 → 114); the pesata 78 → 46 shut, 264 → 224 open, its four keys 64 px
  (54 at 320); the water's «?» 86 → 266 px while saving; the band's word 194 → 230 px.
**The sheet** (`…/ghost/index.html`, `sheet3.mjs`; CSS and cloned nodes on the real page):
Q-400 «Ripristina» (the ring with «↺» and the slide, or an icon key open), Q-401 «Ripeti nel
Piano» (an icon key in the open row, or as today), Q-402 the origin (wait for a real ritmo, or a
link key now), Q-403 the water's steps while saving (dimmed in place, or as today), Q-404 the
pasto's band tick (gone while previsto, or always), Q-405 a sessione's ✓ (gone, or kept) — whole
in BACKLOG W-138; (a) recommended in each.
**Critic pass (design.md 6):** 1 «↺» and the repeat mark are marks without a word — fixed: the
key's label (`aria-label`), the slide's word «Ripristina» under the box, the toast; for the origin
an icon cannot name its ritmo — Q-402 (a) waits. 2 Q-405 (a) leaves the bin alone in its row
(266 px, a wide delete) — named on the sheet; fix at the build: the row's keys keep their width
(Q-405's own line then). 3 Q-404 (a) makes the band's ✓ come with fatto: the word tile changes
width (194 ↔ 230), never the box's height — the rule's letter holds; (b) is there for it.
4 the water's dimmed keys and the saving state are drawn by hand (the moment is too short for a
photo) — said on the sheet. 5 `round-lib` findings: «column off 9 px» only on the (b) options'
cloned keys (an artefact of the clone); the page's own, not this round's: «empty band 40 px» on
30 Nov, «+250/+500 no glyph», the band's «2 looks in one row», a `.k-fact` 42 px against the
gallery's 40 on the open pesata — named for the build's verify.
**Stop:** his word on Q-400…Q-405; then the delta (PAT-15's «Today» line) and the build.

## 15. His 5 Dec on the third sheet: «a cosa serve saltato?», the strip under a sessione (W-139)
His words: BACKLOG W-139 (verbatim, whole). **Checked** (whole there): «saltato» is what a past
previsto becomes by a setting (`timing.ts` `pastState`); nothing of his uses it (5 `skipped` ever,
0 alive; no ritmo writes a voce) — **Q-406**: it stays previsto until ticked or deleted (a,
recommended), as today (b), or leaves by itself (c); Q-400 waits on it.
**Parked 5 Dec:** Q-401 («per ora lascio»). The strip of exercise drawings under a sessione that is not fatto
(`drawnAsCube` false → `voce-face.ts` `members`) is a ghost row §14 missed and an older look: a
round of its own, next — a previsto sessione's open box as its scheda of the day (PAT-106).

## 16. W-139 (2): a sessione not fatto, open — the round (5 Dec)
Read: BACKLOG W-139; §15; PAT-106, PAT-63, PAT-108, PAT-15, MOD-62, TR-30, TR-31, TR-37; `session-cube.ts`, `session-grown.ts`, `session-score.ts`, `voce-face.ts`, `present.ts` `members`, `AddThings.tsx`, `GymK.tsx`; his 5 Dec export. **Counted:** 0 previsto sessioni alive; a scheda picked in the add starts at once (Q-296 (a)); a begun sessione with no serie shows only its head and the bin (86 px); the strip shows only esercizi with a serie. Sheet: `LIFEOS/review/2026-12-05/scheda/index.html`, three forms on his Push; **Q-407** in BACKLOG (pick: a). Nothing built: `proto-A.patch` beside the sheet. Named, not fixed: the fatto box's chart rows measure a spill at 320; a fatto sessione's lit ✓ still puts it back to previsto.
**Built 5 Dec, Q-407 (a) by his «407 yc»:** the fatto box's own cube with every proposed serie dashed (`session-score.ts` `drawnAsScheda`: not fatto, its esercizi, no working serie — put ahead, or begun and left), no voto, the head «≈ 53 min» (the gym's own count, `gym-control.ts` `secondsLeft`, now shared), and «Volume · Voto» without a point for today until a working serie is done (`sessionTrend`). Compared with the round's photo at 360 (`scheda/built-push-360.png` | `A-push-360.png`): the same box, 503 px; the two differences are the sheet's own fixes 2 and 3. The EntryRow line of `proto-A.patch` was form C's and is not in the build.

## 17. His 5 Dec inbox: the previsto in the micros and the voti, a legend, the card and its band redone (W-142); vitamin D and the limits (W-143)
- **W-142** (verbatim, whole): «Alcuni valori, tipo quelli nelle barre dei micronutrienti, non tengono conto delle cose previste, il che non è una gran cosa. Inoltre, probabilmente ci dovrebbe essere un po' più una legenda anche nella scheda del giorno. In realtà la scheda del giorno voglio rifarla graficamente, te l'ho detto più volte, perché almeno il suo stile è perfetto. Le tile all'interno vanno più o meno bene, magari dovremmo adattarle poi, magari aggiungere qualche tipo di animazione, qualche cosa carina, qualche minimizzazione in più perché è un po' troppo grossa, qualche priorità visiva e ingrandimento di certe cose. Poi c'era, ti ricordi, la cosa del meteo che non andava bene. Insomma, un po' di cose. Per il resto, sì, poi tra l'altro anche la barra di sopra, ti ho sempre detto che va modificata completamente, quella che compare come versione minimizzata nella scheda del giorno. Per il resto, anche tipo i voti non tengono conto delle cose previste e dovrebbero, no? Quindi dobbiamo aggiornare il design per tutte queste cose senza aggiungere tile, a parte forse per la legenda, ma più o meno. Più che altro linee su grafici o forme o pattern o stili su grafici eccetera. E questo estensivamente e coerentemente in tutto il resto.»
- **W-143** (verbatim, whole): «Senti, ma ha senso mostrare la vitamina D? Mica si ingerisce, quella si assorbe col sole, che senso ha metterla? È sempre bassissima, quindi non ha senso. Piuttosto dovremmo mettere altri altri micronutrienti e altri limiti, se si può. Io, per esempio, la caffeina la metterei anche tra i micronutrienti, tu invece non l'hai messa. Ah no, sì sta, caffeina, ok. Però non viene messa come limiti, o sbaglio? Cioè, non viene, né il sale né la caffeina si capiscono che rispetto agli altri sono dei limiti invece di... vabbè.»
- **Checked (code opened, his 5 Dec export counted):** the micros' bars read only what is fatto
  (`nutrients.ts` `dayMicros(meals.filter(status === "done"))`, and `withOthers` for the composti),
  while the macros already draw the previsto hatched (`dayFood` → `eaten` + `planned`, VIS-50
  «planned hatched»): his remark is true. The voti: the pasti's parts skip a previsto
  (`day-score.ts` `proteinSpreadPart`: `status !== "done"`); each part of the day's voto is still to
  list at the study. Vitamin D: on the 60 days over 1,200 kcal the food's vitamin D (the catalog's
  values × the righe, a rough count: no stato, ml as g) has a median of 3.4 µg against the AI of
  15; 1 day reaches 15, 4 reach 7.5 — so the row is red nearly every day. And FD-40 says «an
  AI-only nutrient is never pessimo», but `microsOf` gives «bad» under half of any target, the AI
  too (`nutrients.ts`: `v >= t.value / 2 ? "warn" : "bad"`): **the spec and the code disagree**, for
  D, E, K, iodio, selenio. Sodium: 42 of those 60 days pass 5 g of salt (2 g of sodium, FD-40's
  upper aim); it is judged as a limit (`microState` `kind === "safe"`) but drawn as every other
  row. Caffeina is in «Composti» with its day limit of 400 mg and zones (`compoundItems`, FD-65).
- **Read as (Claude):** W-142 is five things on one card: (1) what is previsto counts in the
  micros' bars and in the voti, drawn as the macros draw it (hatched on top of the fatto, VIS-22),
  the same in every chart of the app — a pattern, not this card only; (2) a legend on the card;
  (3) the card redone graphically: smaller, more levels of minimizzazione, a visual priority, some
  things larger, maybe motion — **joins W-99** (the app's tiles, the priority study), the tiles
  inside mostly stay; (4) the weather — **joins W-98**; (5) the sticky band on top (the card's
  small form, `PartsBand`; memory barra-in-alto-is-the-band) redone whole. His frame: no new
  tiles but perhaps the legend — lines, shapes, patterns and styles on the charts. W-143: (1) is
  vitamin D worth showing, since the sun makes it — Q-408; (2) a limit (sale, caffeina) must read
  as a limit at a glance, unlike a target to reach (VIS-50's row has one look for both); (3) more
  micros and more limits «se si può» — which ones his foods carry is counted at the study.
- **Formalized:** all of it is §11's study of the card (W-97…W-99), now with two patterns added
  to draw in ≥ 3 places (design.md 4): «the previsto in a chart» (micros, voto, kcal, each box
  that has a bar) and «a limit against a target» (the micros' row, the composti, the kcal's
  zones). The model's side (a voto that counts the previsto: MOD-43; FD-40's AI rule; FD-41's
  coverage with planned foods) is a delta at that study, not before. Nothing built on the card
  until his word on the study (memory usability-study-before-a-screen). Order: session 6's next
  step, unchanged.

## 18. W-164: «Ripeti nel Piano» goes (his inbox, 11 Dec)
**His words (inbox, 11 Dec, from archlinux, with a photo of Oggi — a «Pesata» and a tragitto
«Casa – Lidl», each with a row «Ripeti nel Piano» under its tiles:
`LIFEOS/review/2026-12-14/inbox/lifeos-2026-12-11-1.png` (moved off Syncthing 14 Dec, W-157); verbatim, whole):** «non vedi che "ripeti nel piano" è una cosa deprecata? non l'abbiamo nemmeno fatto ancora il piano. elimina questi tasti. tanto anche se implementeremo funzionalità simili non sarà sicuramente così»
**Read as (Claude):** the key «Ripeti nel Piano» leaves every place it is drawn, now; whatever
the Piano's redo brings will not look like it.
**Placed:** session 6 (this change: the row is a keys row of a voce's box, which PAT-15 already
forbids — «A box's size never depends on its state: no keys row»); it was session 10's «Ripeti
nel Piano (Q-401, left as it is by him until then)».
**Supersedes:** Q-401's park of 5 Dec («per ora lascio, al massimo dopo lo togliamo») — his
later words on the same thing win. PL-44 («Ripeti on any logged voce opens a new blocco») and
ACT-38 go with it; the Piano's redo (session 10, W-32) starts without them.
**Checked in the code (11 Dec):** three doors draw it — a fatto voce edited in place on Oggi
(`features/day/entry-acts.ts` `entryActs`: his photo's two), the old voce sheet
(`features/day/EntrySheet.tsx` `repeatHref`), the old composer page of a logged pasto
(`features/food/Composer.tsx` `repeatHref`, from `app/(app)/voce/[id]/page.tsx`); all lead to
`/oggi/blocco/nuovo?voce=<id>` or `/aggiungi/pasto?da=<id>`. What he gives up, named: making a
blocco of the Piano from a logged voce in one tap; a blocco is still made from the Piano's own
page. **To do (decided: his words):** the three doors removed, with the `?voce=` seed
(`blocks.ts`, `block-forms.tsx`, `block-actions.ts`) if no other door reaches it — counted
before it is deleted (memory delete-needs-coverage-count); PL-44 and ACT-38 removed in the delta.


## 19. W-170: the card now, or Andamento and Piano first? (his 12 Dec, chat, at the study's start)
**His words (chat, 12 Dec, verbatim, whole):** «Sì, penso il refactoring di questa cosa come una cosa momentanea, nel senso che, o meglio estendibile perché dobbiamo ancora fare la pagina andamento e quella piano. Non so se si chiameranno così e se saranno vere e proprie pagine, ma diciamo quelle parti perché e quindi come e quanto e se la card del giorno rifletterà gli stessi elementi che utilizzeremo altrove, anzi che verranno create appositamente per andamento e piano. E quindi forse non so se conviene prima fare quelle oppure fare questa, prima uniformare la pagina del giorno a tutto il resto, lasciare spazio per estendibilità e astrazione e generalizzazione e poi per poi considerare che ritornarci oppure fare prima le altre pagine, ecco, se pagine sono, non lo so»
**Read as (Claude):** the card's redo is provisional — or rather extendable: Andamento and the Piano (pages or parts, not decided) will make their own elements, and the card should show those same elements. So: either the card first, made uniform with the app and left open to abstraction, coming back to it later; or those parts first. He does not know which.
**Touches:** Q-136 (a) (the Piano after sessions 6–8), session 11's «waits for session 6 (the chart base)», rule 01 (abstract first: one kit, never one card first).
**Rests on (opened 12 Dec):** `DayCard.tsx` is 97 lines built from 9 kit pieces (`Voto`, `EnergyBars`, `DayHours`, `MacroRings`, `RingBar`, `MicroSky`, `SmallFacts`, `WeatherTile`, `WeatherSky`); the facts' charts are `ChartHead`/`Trend` (task 4d), the piece Andamento's tiles already use. Measured on his 9 Dec at 360: the card 762 px (his screen shows 649 in Chrome); head 44, voto 48, the two bars 52, the hours 226, rings 97, micros 123, facts 124.
→ **Q-477** (below, «Needs your answer»).
**Counted 12 Dec (what the card says on his 14 days, 27 Nov–10 Dec, local copy of his 10 Dec export, `LIFEOS/review/2026-12-12/card/count.mjs`):** what moves day to day — the voto 61–89, the balance −2.110…+1.140 kcal (7 days over ±250), sonno 5 h 12–9 h 30, the cost 0,60–9,70 €; what barely moves — creatina 96–100 %, the goal «76,5–76,9 → 72,3 kg · 20 dic» the same line on all 14. So two of the four facts say the same thing every day: a first fact for the priority study. Not counted: the micros' red rows (the script's selector found none; to read again).

## 20. Round 1: the card as three whole looks (12 Dec, under Q-477 (a))
**Rests on:** §11 (W-99 «conformarci e uniformarci allo stile generale dell'app… non viene denotato bene né il voto né il deficit rispetto al consumo effettivo e rispetto al deficit previsto dal piano»), §17 (W-142 «qualche minimizzazione in più perché è un po' troppo grossa, qualche priorità visiva e ingrandimento di certe cose… senza aggiungere tile»), §19 (762 px against his 649; two of the four facts the same on 14 days). Opened: `DayCard.tsx`, `energy.ts` (`eatenStrip`: the good stretch is the goal's deficit range from the day's consumo; `energyGeo`: the notch is the target).
**Drawn** on his 9 Dec at 360, CSS over the real card (`LIFEOS/review/2026-12-12/card/round1/`: `looks.css`, `looks.mjs`, `index.html`, `sizes.json`; the nodes B and C add are made by the script, not in the kit). Every look: the app's box ground, no sky and clouds behind (W-99).
- **A, 698 px** — the same order, the facts two by two (124 → 60). Nothing enlarged.
- **B, 453 px** — the first row is the verdict: the voto (64 px), the balance on the consumo as the large number with a small scale (the goal's good stretch, a dashed mark at the plan's target, his day's mark), the weather small; the title «Il giorno» goes (the page's head says the day). The hours shut to their head (226 → 28), a ring's range only once tapped (97 → 73), the micros in order dimmed so the red and yellow ones stand out, the facts two by two.
- **C, 317 px** — B's first row, then one line each: no voto strip, the micros as their head with the ones not in order named («D · Ca · Se»), the four facts in one row; the pasti start on the first screen.
**Counted on that day (the script, from the card):** consumo 2.600, eaten 2.380 (−220), the target 2.224, the good deficit 422–845.
**Critic:** (1) B and C shut the hours, against his Q-240 (a) «open at rest» — the cost of the size, named in the question; (2) the taps (a line growing in place) are not drawn, only the rest state; (3) the band is not drawn: it becomes the look's first row after his pick (the script's band photo of B failed, not shown); (4) the scale under the balance is a new small mark, the only one added; (5) in C the goal's fact is tight at 360, to measure at 320; (6) **found:** «Calcio 17.576 mg su 1.000 mg» on 9 Dec — a cibo's calcium is stored wrong (a unit), to find on the export; (7) W-97's voto bars and W-98's double weather read as already redone since 4 Dec (one weather tile, a whole-tile tap) — to confirm with him; (8) the previsto in the micros and the voti (W-142 (1)) and a limit's own look (W-143 (2)) are not in this round: they are the next one, on the picked look.
→ **Q-479**.
**His 12 Dec, chat (verbatim, whole):** «yc» **Read as (Claude):** Q-479 (b).
**Built 12 Dec:** `BalanceTile` (new, the kit; `energy.ts` `balanceScale`, tested), `DayCard` (the head: the voto's `NumberTile` at 64 px as a key, the balance, the weather; no `WeatherSky`, no title), `DayHours` (`shut`, `onShut`: its «stima» tile is the key), the look's rules moved from `looks.css` into kit.css under `.k-dc`. Against the round's photo: the voto's number is the approved number tile with its wave, not the flat square drawn; the micros keep their height (the round drew them 27 px lower: it would cut the open table's bars) — so 476 px, not 453. The band is as before (round 2).
**His 12 Dec, chat, during the build (W-173; dictated, verbatim, whole):** «Controlla anche tutte le estensioni se sono compatibili quando si tocca Stend e compaiono anche le spiegazioni. E anche ovviamente i grafici, cioè devono essere estendibili eccetera E il meteo se è corretto ovviamente Porché non so se ti ricordi ti avevo detto che se quando si estende a una visualizzazione precata» **Read as (Claude):** every piece that grows on a tap still works in the new card, its explanations too; the charts grow; the weather grown is still the deprecated look (W-98). **Checked:** BACKLOG W-173 (11 taps, 0 pieces outside the card; two defects fixed). **Next:** the weather grown, as tiles — a round.
**His 12 Dec, chat, on the built card's photos (dictated, verbatim, whole):** «Sì, diciamo che quando si allarga la tail del meteo diventa ridondante metterne due. Non ha senso mettere sia, cioè, entrambe. E poi ti ricordo che vanno, se non l'hai già fatto, vanno uniformate.» **Read as (Claude):** one «7° Coperto» only once the weather is grown, and its facts as the app's tiles. **Built 12 Dec:** `WeatherCard` without its head and its three levels, every fact a tile (BACKLOG W-173). Decided by his words, VIS-70 («what is tapped grows», no levels) and rule 04; drawn first over the old piece (`card/wx/both.png`), then built.
**His 12 Dec, chat, on the tiles' photo (verbatim, whole):** «Sì, comunque per quanto riguarda il meteo mi piaceva come era prima. Certo andava semplicemente uniformato, adesso non ha senso che si creano, a parte che la tile con gli spazi e tutte queste cose. Cioè quello che dicevo era uniformare, cioè però mi piaceva come era compatto prima, capito? Non mi piaceva che si ripetessero più tile ridondanti» **Read as (Claude):** compact as before, in the app's style, nothing said twice. **Refused:** each weather fact as its own tile. **Built in its place:** the old compact card on the tile ground, in the small tile's place while open, no dots (BACKLOG W-173).
**His 12 Dec, chat, on the compact card's photos (dictated, verbatim, whole):** «Sì, magari tailifica meglio le scritte e le cose, cioè non mi piace così troppo libero. Una via di mezzo tra la cosa di prima e adesso. E tra l'altro c'è uno spazio adesso tra la tile del voto e quella dei key local. In realtà c'era anche prima. Perché fai questo spazio orribile? Cioè controlla meglio i padding eccetera e gli spaziamenti» **Read as (Claude):** the weather between the two — compact, its words as tiles; the 20 px hole between the voto and the balance closed; gaps measured, not judged by eye. **Built and measured:** BACKLOG W-173 (`card/gaps.mjs`).

## 21. Round 2: the previsto in the micros, a limit's look, the legend, the band (12 Dec; his «yc go on»)
**Why now:** his «yc go on» with no question open = the order's next step up to its stop (memory yc-with-no-question-open); #527 merged 12 Dec (its five commits checked in main).
**Read:** §11, §17, §19, §20; product.md, model.md, patterns.md, visual.md, design.md whole; FD-31, FD-33, FD-34, FD-40, FD-54, FD-65; `DayCard.tsx`, `PartsBand.tsx`, `MicroSky.tsx`, `micro-sky.ts`, `nutrients.ts` (`presentDay`, `microsOf`, `withOthers`, `compoundItems`), `day-score.ts`; his words on the band (24 Nov §272, 28 Nov W-17, 2 Dec Q-257, 5 Dec W-142).
**Rests on:** §17 (W-142 «le barre dei micronutrienti non tengono conto delle cose previste… anche la barra di sopra… va modificata completamente… senza aggiungere tile, a parte forse per la legenda… linee su grafici o forme o pattern»; W-143 «né il sale né la caffeina si capiscono che rispetto agli altri sono dei limiti»); FD-34 («A day still going is judged on eaten + planned»); VIS-22, VIS-50 («planned hatched»); Q-257 (his 2 Dec: the band «solo le due barre intake e consumi»); his 24 Nov («quando diventa una barra sopra è orribile… troppo piccole»).
**The day drawn:** a day still going, local test data only — his 9 Dec pasti and assunzioni copied to 12 Dec at their hours, those after 12:00 previsti (`LIFEOS/review/2026-12-12/card/round2/seed.mjs`; the local DB copied aside first, `review/2026-12-12/pglite-before-round2`). Seen on it at noon, before: 2 of 11 micros «coperti», nine bars red or yellow, while the macros' rings and the eaten bar already draw the previsto hatched.
**Decided, built on the branch (FD-34, VIS-22: no new pattern; `day-card-round2`):** the data — a micro's and a composto's `planned` (`presentDay`, `microsOf`, `compoundItems`), its bar's `plan` height and verdict on eaten + previsto (`micro-sky.ts`), «→» before an amount that counts a previsto (as the rings), the micros in the day's voto counted with their previsto while the day goes (`targetsPart`); a `limit` mark on sale, caffeina, taurina. Tests: `nutrients.test.ts`, kit `micro-sky.test.tsx`. On the seeded day: «2 su 11» → «9 su 11 coperti»; the voto 85 before and after (the micros are one item of «obiettivi»). **Not in kit.css yet:** the hatch and the limit's look — the round's `looks.css`, his word first.
**Drawn** (CSS over the real card and band, `round2/looks.css`, `looks.mjs`, `index.html`, `sizes-360.json`, `sizes-320.json`):
- *The micros' row (Q-480)* — in both looks: the fill is the fatto, the hatch where the previsto takes it, both in the colour of the day's end; the limits (sale, caffeina) together and first, a gap, then the things to reach; the legend the card's last row, one thin tile (fatto · previsto · fabbisogno · limite), 24 px. **A «il tetto»:** a limit's line is solid (a lid), the track over it hatched red. **B «dall'alto»:** a limit hangs from the top down to its line.
- *The band (Q-481)* — in all three: the app's ground, no sky. **A «il verdetto»** 41 px: the card's first row small, the voto and the balance on its scale; no pasto lit. **B «verdetto + mangiato»** 69 px (as tall as today): that row, and under it the eaten bar with the pasto in view lit. **C «una riga»** 41 px: the voto, then the eaten bar with its balance at the end, the pasto in view lit.
**Measured** (the script): the card 476 → 512 px with the legend at 360 (466 → 502 at 320); nothing past the card's edge at 360 or 320; the legend spilled 5 px at 320 with «da raggiungere» — fixed: «fabbisogno»; the band's pieces inside it at both widths.
**Critic:** (1) the legend costs 36 px and says what the hatch already says in the rings — its own choice in Q-480; (2) sale shows two lines close together (its lid and the week's mean tick, FD-36) — to tell apart at the build (the mean a dot, Claude's pick) ; (3) in B a hanging bar reads less at once than every other bar growing up — why A is the pick; (4) band A drops the pasto in view (his 28 Nov «un sistema intelligente con la barra di sopra») — why C is the pick; (5) the label's rows keep the old order (sale after K), the bars put the limits first — the build orders both alike; (6) «proteine distribuite» still counts only eaten pasti (FD-54 says «eaten meals»): a model line, asked with the next model step, not here; (7) the limit's look is drawn only in the card: a cibo's and a pasto's `MicroSky` take it at the build (design.md 4: three places) — photos then.
→ **Q-480**, **Q-481**.
**His 12 Dec, chat, on the round's page (verbatim, whole):** «yc» **Read as (Claude):** Q-480 (a), Q-481 (a).
**Built 12 Dec** (#528; delta VIS-50, PAT-102). Places: (a) kit `micro-sky.ts` (the limits first, `gap`), `MicroSky.tsx` (the hatch, the limit's column), `DayCard.tsx` (the legend, `WORDS.legend`), `PartsBand.tsx` (the voto's `NumberTile`, `EnergyBars` `eatenOnly`), kit.css (the round's rules moved in), `day-page.tsx`; (b) his answers: Q-480 (a), Q-481 (a) over Q-257; (c) off his screen: the consumo bar in the band (it stays in the card), the band's sky, the micros' old order (sale in sodium's place). Against the round's photos at 360 (`round2/built/vs-card.png`, `vs-band.png`, `built.mjs`): the card 512 px as drawn, the band 41 px as drawn; differences, each by choice — the gap after the limits 8 px (the scale's, drawn 10), sale's week mean a dot (critic 2), the band's voto the approved number tile with its wave (as §20's build), the label's rows in the bars' order (critic 5). Measured at 360 and 320: nothing past the card's or the band's edge, the legend spills 0 px. The limits first also in a pasto's box on the day and a cibo's box in the Elenco (`built/boxes-sky.png`: «Sale», a gap, then A, C, D…). Not seen: production; the gallery's photos (CI's).
**His 12 Dec, chat, on Q-482 (verbatim, whole):** «yc» **Read as (Claude):** Q-482 (a). **Built 12 Dec** (#528; delta FD-54): `proteinSpreadPart` counts the previsti while the day goes. Seen on the local test day at noon (`round2/voto.mjs`): «proteine distribuite» «–» → «−6 / 18», the day's voto 85 → 82 (three of its pasti reach 0,3 g/kg with the previsti; the part now weighs in).

## 22. The card's rest: the voto's number twice, the keys' width, the caffè's box (12 Dec; his «yc go on»)
**Why now:** his «yc go on» with no question open = the order's next step (handoff «Order now»: the voto's number twice, W-25, W-11, W-155). **Decided or open:** W-11 and W-155 decided (a measure against rules already written: VIS-60's full width, rule 10's approved pieces); the voto's number open → Q-483.
**Read:** §17, §21; BACKLOG's table row 6, W-173, W-25, W-11, W-155; kit `DayCard.tsx`, `Voto.tsx` (the open side), `Andamento.tsx` (`k-at-under`), kit.css's `k-dose` rules; `features/day/compounds.ts`, `core/food/compounds.ts` (`lastDoseAt`); his 9 Dec photo.
**Rests on:** W-173 (2) «the voto open shows its number twice»; rule 03 (a fact once); W-11 «dovrebbe prendere tutta la larghezza dello schermo, dato che è fuori timeline»; W-155 «numerosi problemi con questa scheda» and its six readings.
- **The voto's number** — «82» twice on the local 9 Dec (the head's key and the open voto's side tile). Drawn as CSS over the real card (`LIFEOS/review/2026-12-12/card/voto2/`): without the side column the rows are 249 px against 181. → **Q-483**.
- **W-11** — measured: the two keys and «Fine giornata» already span the full width; «Senza orario» not seen. Nothing built.
- **W-155** — (1)(2) the facts 28 px over the curve: a kit.css rule puts them 4 px under it (the head left the tile on 2 Dec, task 4d, and the offset stayed); (4) «ultimo caffè» warn past its hour (`caffeineDose` takes the voce's start; the pill's rule, no new model line); (3)(6) not defects on the screen; (5) is W-127's. Places: (a) the facts over a curve are drawn only by a caffè's box (`k-dose.g-ground` with facts: no other feature supplies both; the gallery has no such sample, so no gallery photo moves); (b) his answers: none asked — a defect against the piece's own name («under»); (c) off his screen: nothing.
**His 12 Dec, chat, on Q-483 written out with its two photos (verbatim, whole):** «yc» **Read as (Claude):** Q-483 (a). **Built 12 Dec** (#529): kit.css, one rule — in the card the open voto's side column is not drawn. Places: (a) the number is drawn twice only in the day's card (every other place has no head key: a box's voto is its own); (b) his answer: Q-483 (a); (c) off his screen: the open voto's own shut key in the card — the head's number shuts it, and a tap on it was that key's twin. Seen on the local 9 Dec at 360 and 320: «82» once, rows 249 and 209 px, 0 px past the edge.
**Left of session 6:** W-25 (Q-181 (a): the spec rows and the Elenco's second mark — a look he has not seen, a round), W-143 (3) more micros with W-151, the chart base, W-152 last.

## 23. W-25: a pasto's moment — «prima di una sessione» (12 Dec; his «yc go on»)
**Why now:** his «yc go on» with no question open = the order's next step (handoff «Order now»: W-25). **Decided or open:** the model line decided (Q-181 (a), 1 Dec); its formula's detail, a consequence the 1 Dec page did not show, and the Elenco's look open → Q-484, Q-485.
**Read:** BACKLOG W-25 whole (its study), Q-181; MOD-43, MOD-64, FD-50…FD-55 whole; `LIFEOS/review/2026-12-01/w25/index.html` (blocks A–G) and its replay tool; `core/food/score.ts`, `portion-day.ts`, `judgements/model.ts` and `registry.ts`, `features/food/lines-score.ts`, `features/day/score.ts`, `i18n/judgements.ts`, `elenco/meal-box.ts`, `library-data.ts`, kit `Voto.tsx` (`compare`, VIS-113).
**Rests on:** W-25 «e il preworkout savoiardi? cioe, nella sua funzione non è ottimo? nella timeline se viene usato correttamente il suo voto puo essere molto boostato?… questo in qualche modo potremmo indicarlo nell'elenco?»; Q-181 (a) «a moment is a named context of MOD-43 — «prima di una sessione», 0–90 min, reads carbs quality and sazietà for fuel (fast, light = good) and weighs densità half; the Elenco shows a second mark on the same chip only for a moment he has used the thing in ≥ 3 times»; MOD-43 «each part declares what it is judged against — … context (the plan, the hour, the training)»; VIS-113 (a voto read against another: hatched where higher).
- **The formula** (cheap, Claude's; undo: `moment.ts` and `score.ts` `fuel`): carbs quality mirrored; sazietà = 1 − its fibre half, protein not counted against (his pasto: 22 g protein, 0,5 g fibre → 100, as block D of the page showed); densità × 0,5 on its weight.
- **Found on the replay (his 11 Dec export, `LIFEOS/review/2026-12-12/w25/replay*.json`):** read as Q-181 (a) says, 11 of the 30 scored pasti in the moment **drop** — «Porridge Proteico: Marmellata di arance», 10 times 32–75 min before a sessione, 78 → 65 (whole carbs and fibre read as «slow»). The 1 Dec page showed only the savoiardi. Burdon 2017: no clear benefit either way of low-GI before exercise, so a drop has no ground. → **Q-484**; built as (a) «a moment never lowers»: 18 rise, 12 keep theirs, 0 drop; 406 pasti out of the moment unchanged.
- **The Elenco** — no new piece: the Voto's own compare (VIS-113, the marche's), label «prima di una sessione». On the local copy of his data «Preworkout Savoiardi» (14 uses in the moment): 41, two bars hatched, open «meglio · prima di una sessione 66»; the keys fit at 360 and 320. Photos `LIFEOS/review/2026-12-12/w25/round/`. → **Q-485** (a look in a new place: the PR stays a draft).
- **Seen on the screen:** his 10 Dec in Oggi, the savoiardi 45 min before the sessione: 41 with main's code, 62 with this (valore counted; the replay, without prices, 42 → 66); «q. carbo» picked says «rispetto al momento» and the moment's words. Places: (a) a pasto's voto is made in `linesScore` for Oggi, the Elenco, the composer and Andamento; the moment reaches Oggi's pasto and the Elenco's saved pasto — the composer («come sarà») and the obsolete Andamento page judge alone (rule 12); (b) his answers: Q-181 (a); (c) off his screen: nothing.
**His 12 Dec, chat, on Q-484 and Q-485 written out with the two photos (verbatim, whole):** «Yc» **Read as (Claude):** Q-484 (a), Q-485 (a) — both as built; #530 ready, merged on green. Left of W-25: a cibo's moment, the composer's «come sarà», a line on «Come valutiamo».

## 24. W-143 (3), W-151: more micros — the study (12 Dec; his «yc go on»)
**Why now:** his «yc go on» with no question open = the order's next step (handoff «Order now»: W-143 (3) with W-151). **Decided or open:** open — which micros the model holds (MOD, FD-40) and a fill of his cibi (his data) → Q-486, Q-487; nothing built.
**Read:** §17 whole; BACKLOG W-151 whole, row 6; FD-40, FD-41; `core/engines/targets/micros.ts` (`MICROS`: twelve), `core/food/micros.ts`; `scripts/data/make-foods-fill.py` whole (R-312: the map cibo → USDA SR Legacy record, `fill:foods`); his 11 Dec export (`catalog_values` by field and source).
**Rests on:** W-143 «Piuttosto dovremmo mettere altri altri micronutrienti e altri limiti, se si può»; W-151 «È vero che le carote crude non hanno tanta vitamina C o altre vitamine? Perché non vengono mostrate?»; §17 «(3) more micros and more limits «se si può» — which ones his foods carry is counted at the study»; PRD-20 (fewer numbers); memory complete-every-field (sources named).
**Counted** (`LIFEOS/review/2026-12-12/micros/study.py`, `study-out.txt`; USDA SR Legacy 2018-04, downloaded):
- His 115 active cibi: 84 have a named USDA record in the fill tool's map; 14 more have a plain generic one (his latte proteico, uova, patate… — to check one by one at the build) → 98, which make 85 % of a day's kcal (median of his 28 days ≥ 1 200 kcal, 12 Nov–11 Dec).
- Twelve candidates, each on the records of those 98: zinco, fosforo, rame, manganese 98; B1, B2, B3 96; B6 95; B5 91; vitamina E 86; vitamina K 82; colina 78.
- His median day against EFSA's adult reference (the references from memory of EFSA's summary, to open at the build): **short** — vitamina E 53 % (28 of 28 days under), vitamina K 62 % (20), colina 40 % (26; its records are the thinnest); **near** — zinco 124 % (9 days under), B3 124 % (11), rame 124 % (10), B6 122 % (8); **always met** — B1 196 %, B2 158 %, B5 143 %, manganese 179 %, fosforo 392 %.
- More limits: no cibo's record carries alcohol; free sugars, saturi, trans, sale and caffeina are already limits. None to add from his data.
- **W-151, answered on the record:** Carote store vitamina C 2,05 mg; USDA 170393 «Carrots, raw» says 5,9 (and A 835, as stored). The 2,05 is an old unnamed estimate («valori tipici di composizione», the agent's, from v1). On the 84 mapped cibi 684 of 798 stored micro values are such estimates, and 195 of them differ by more than 30 % from their named record (selenio 42, vitamina C 28, folati 28, ferro 27, calcio 22…): the November fill wrote only the missing fields.
**Answered 12 Dec:** Q-486 (a), Q-487 (a) — his «Yc». **Built:**
- The four in `MICROS` (16 now), EFSA's values read in the 2017 summary itself (pdftotext of EFSA's PDF, tables 4–11): vitamina E AI 13 / 11 mg, UL 300 (EFSA 2024); K1 AI 70 µg; colina AI 400 mg; zinco PRI by phytate, read at 900 mg (14 mg, AR 11; UL 25) — why 900: BACKLOG «Decided by Claude».
- `foods-fill-2026-12-12-micros.json`: 336 new values on 95 cibi; 368 old estimates replaced on 71 (selenio never: US soil). Dry run on a copy of the local PGlite: 704 to write, 0 kept; written there, a second run writes nothing.
- His 28 days, median against the reference, before → after the file (counted on the export): folati 119 % → 82 % (10 → 19 days under: carrots 59 → 19 µg, tomato, oats), ferro 112 → 136 %, C 83 → 75 %, D 15 → 8 %, magnesio 138 → 132 %; new: E 52 %, K1 61 %, colina 69 %, zinco 101 % (13 days under). The share of a day's kcal carrying each new one: zinco 83 %, E 60 %, K1 59 %, colina 51 % — under FD-41's 80 % for three of them (FD-41 is not built: «stime» says it).
- Seen on the local copy, 10 Dec at 360 and 320: the sky's 18 columns scroll sideways as built (rule 05); «12 su 15 coperti».
→ **Q-486** (which micros), **Q-487** (the old estimates). A US record of enriched flour (bread, biscuits) adds B1, B2, B3, iron, folic acid: left out of a fill, as Q-54 (a) did.


## 25. The chart base's rest (12 Dec; his «yc go on»)
**Why now:** his «yc go on» with no question open = the order's next step (handoff «Order now»: the chart base). **Decided:** every choice is an ID — the delta's «A time chart's head» («every time chart is the kit `Trend`… `Chart` when the tracker page is redone (rule 12)»), §8 («One base for every chart»), task 4d.
**Counted 12 Dec (every case, by grep and on the screen):** the head `ChartHead` is on `Trend`, `Andamento`, `DayHours`, `MicroSky`; the old `Chart` is drawn in three places — the old tracker page (`[area]/andamento/[tracker]`, fed by `features/progress/tracker.ts`), the gallery's «Grafici», and a `PlanBox` door (`slotDoor` `trend`) that no feature supplies (the only caller: one gallery sample; `planBox`'s `doors` in `EntryRow`, `exercise-box`, `routine-box`, `meal.ts` hand none). SVG drawn in a feature: one, `WeatherCard` (the weather's own drawing, not a trend).
**Built:** the dead door removed (kit `PlanBox` 800 → 780 lines, `features/box/plan.ts` shape `trend`, their tests, the gallery sample; the gallery's `cosa-box` photos rewritten, the only two that changed). `Chart` itself stays for the old page (rule 12: no work on it before it is redone whole) and moves with it to session 11.
**W-173 (4), the peso chart's legend:** measured on his 9 Dec (`LIFEOS/review/2026-12-12/chart-base/lines.mjs`, `lines-before.txt`, `lines-after.txt`): beside a value the line tiles took what was left — «peso» · «vita» 42 px each at 360 and 32 at 320, no padding, the line's mark squeezed 16 → 4 px. Fixed in kit.css (`.k-chead-line`: never under its content, 8 px padding, the mark fixed): 60 · 55 px at both widths, the value tile 155 px (115 at 320), one row; the gallery's three-line head (Forza · Volume · Voto) unchanged, 90 px each (77 at 320). Seen: `chart-base/peso-after-360.png`, `peso-after-320.png`.
**Found, not changed:** the heads on the card are 24 px (hours, creatina, peso, costo) and 28 px (micros, sonno); the hours' icon tile is 28 px wide, the others 22 (each its column's width, his 2 Dec). Not seen: production.

## 26. W-152: the day's close celebrated — the round (12 Dec; his «yc go on»)
**Why now:** his «yc go on»: the order's next step (W-152, session 6's last). **Open:** a look he has not seen — drawn first, his word before any build (design.md 3).
**Read:** BACKLOG W-152 («Quando finiamo un'app sarebbe carino fare una piccola animazione di festa o coriandoli quando si chiude la giornata»), W-11, W-34; VIS-90 («One timing `--t-box` ≈ 0.5 s… nothing on its own clock but a rolling line… `prefers-reduced-motion`: off or a switch»), VIS-61 (the sun and the moon); `DayClose.tsx`; kit.css's keyframes (`k-sweep`, `k-draw`, `k-rise`); memory no-active-motion-on-touch, page-overlay-portal.
**Drawn** on his 9 Dec at 360 × 649, closed with «Ho segnato tutto» and reopened after (`LIFEOS/review/2026-12-12/festa/festa.mjs`, `look-A.png`, `look-B.png`, `look-C.png`): three families, each from a source — A his word «coriandoli»; B the kit's own sweep and drawn line on the tile, the voto's swell; C VIS-61's sun and moon.
**Critic:** (1) A's pieces cross the pasto's box and the band for a second — they take no tap and are gone at 1,4 s; (2) A breaks VIS-90's one timing: asked as a named exception; (3) B's tick is a mark beside words that already say «chiusa» (rule 03) — the cost of B, in its option; (4) C first drew the sun over the words — fixed: it sets at its own place, right of the words; (5) none is drawn at 320: the tile row is the same piece, 40 px narrower — measured at the build.
→ **Q-488**.
**His 12 Dec, chat, on the three looks (verbatim, whole):** «mettere tutto quanto?» — then, on Claude's A + B: «ti avevo detto tutte no?» — then: «Comunque c'era un po' di cose che non abbiamo fatto e che credo fossero prima nel backlog rispetto a queste. comunque yc finisci questo per ora» **Read as (Claude):** all three together (Q-488 (f), drawn: `festa/look-E.png`), built now; the order: BACKLOG W-175.
**Built 12 Dec** (#533; delta VIS-90): kit `FestaTile` (the words tile lit at rest — herb ground, tick, moon, three stars; with `go` the ground fills, the tick is drawn, the sun sets, the moon rises, 40 pieces in the macros' and pasti's colours fly from it through a portal in the body, gone at 1,6 s; `festaPieces` pure, seeded), kit.css (`k-festa-*`; the band's voto swells by `:has`), `DayClose` (`party`: only the tap that closes with «Ho segnato tutto», never a reload). Tests: kit `festa-tile.test.tsx`.
**Seen** on the local 9 Dec by real taps (`festa/built.mjs`, `built-360.png`, `built-rows.png`): 48 animations running (40 pieces + 8), frozen at the round's 200 · 650 · 1.250 ms beside the round's frames — the same row; 0 pieces left after 2,2 s; reloaded: lit, not moving; «Manca qualcosa»: the plain tile; reduced motion: 0 animations, 0 pieces, the lit rest state. Measured: at 360 the tile 238 × 48, «Riapri» 59 (was 80), the row spills 0; at 320 the row first spilled 31 px — fixed (the words give way: two lines, tile 202, «Riapri» 54, spill 0). The day reopened after. **Not seen:** production, his phone; the piece is not in the gallery yet (a task).
