# Delta — 2026-12-04-gym

## ADDED
- **TR-62** (domains/training.md §1; Z4, ATT-165) **The setup before a set** [Q-140 (a), his
  29 and 30 Nov]: WHEN a pausa ends at his tap THEN the exercise's setup counts down (its own
  seconds; 5 s where he set none, Q-351 (a)), one buzz says «go», and the set's clock starts;
  the set's stored start is that instant, so its seconds are the reps alone. WHEN he steps
  the setup (− / + on the screen) THEN it is kept for that exercise. Between two sides the same
  setup (TR-13).

- **TR-63** (domains/training.md §2; Z5) **The verdict of a pausa and a set** [Q-352 (a), Q-354
  (a); Singer 2024, Schoenfeld 2015, Enes 2025; ACSM 2026 gives no number for a rest (W-162, 22 Dec)]: a measured working rest is **corta**
  WHEN under 60 s, **nella fascia** WHEN 60 s – 3 min, **lunga** WHEN over 3 min (shown as time,
  never as an error); one band for every exercise. A set is **lenta** WHEN over 10 s a rep, **più
  veloce del solito** WHEN its seconds a rep are under 70 % of his median on that exercise
  (≥ 5 set; «usual» = his last 20, Q-442 (a)); per side on a one-side exercise; slower than
  usual gets no mark. **The fixed band holds his usual** (his W-162, Q-445 (a); Schoenfeld 2015): a
  set is **troppo veloce** WHEN under 0,5 s a rep, whatever his usual; his «usual» is read only
  from set inside 0,5–10 s a rep. Built 11 Dec (`PACE.fastSPerRep`, `paceVerdict`); the mark's
  look not drawn; «troppo veloce» is a new word, into product.md §3 with that look.
- **MOD-43** (model.md; Z2) — adds (his W-162, Q-446 (a), 11 Dec): **his usual never judges alone
  where a standard exists.** A part read on «history» also takes a fixed band WHEN the evidence
  has one (the two are a combination, the worse counts); a part left on «history» alone says why.
  — Built 11 Dec: the test of the registry names the four such parts (`judgements.test.ts`):
  the night's regolarità (a fixed scale around his mean), progressione (against himself by
  nature), the weigh-in's costanza (a fixed count), the session's costanza (held by its standard
  since 22 Dec: Q-631 (a), TR-50). Outside the scores: a meal's portion and the warm-up ramp, W-162 (2), (3).
  — 22 Dec (W-162, study `archive/2026-12-22-studies/voto.md` B; no voto moves): **a label says what a
  number stands on.** WHEN a criterion's numbers are set by no source THEN it is declared `own` in
  the registry and its words end «I numeri sono dell'app*», wherever it is explained (nine: densità,
  q. carbo, q. grassi, sazietà, varietà, tenuta, the pesata's affidabile and costanza, the water's
  distribuzione; the kcal's edges said it already, a movement's reps say it in their «cos'è», the
  6 h of a short night in the code alone, drawn nowhere). Durata is «fixed» (7–9 h, every adult),
  valore «history» (the best fifth of his own foods). Valore, porzione and regolarità say why they
  stay on his usual. Tests cite W-162 (`judgements.test.ts`, core and `i18n`).
  — Built 11 Dec, the rules and the pausa's colour: `rests.ts` `REST_BAND`, `restVerdict`, `paceVerdict`
  (tests cite TR-63); `gym-k.ts` `restJudged` — nella fascia green, corta yellow and red under 30 s,
  lunga its time with no colour, each judged on the minutes as written — 59 s reads «1′», green
  (Claude's, undo: `restJudged`); after a warm-up the same on TR-12's
  band; the change of exercise still against the planned one. **Not built:** the pace's mark on the
  screen (its «usual» and its look: Q-442). Weak points: the pausa after a pair
  is judged as any other, though each side also rested while the other worked (his 9 Dec Cable
  lateral raise: 34 s, yellow); a set a side at a time has no measured rest
  in the score (`scoredExercise` skips sx → dx and dx → sx), as before.
- **TR-64** (domains/training.md §3; Z4, an attribute of OBJ-27, computed) **Fermo** [Q-358 (a),
  W-104; no study defines a stall]: WHEN an exercise's best e1RM (TR-21, ≤ 10 reps) and its reps
  at its top load have not risen in its last 4 sessions THEN its box shows «fermo da n», with the
  cause when known (a step over 10 % of the load, TR-30; a lighter last set, Q-344 (a)).

- **ORCA rows** (merge into `orca/attributes.md` when each is built: that table must equal the
  code, `view/box.test.ts`, `view/questions.test.ts`; moved here 4 Dec, CI red since round 1):

| ID | Object | Attribute | Field | Reading | Question | Instrument | Level | References | Data | Source |
|---|---|---|---|---|---|---|---|---|---|---|
| ATT-163 | OBJ-07 | zavorra (kg aggiunti, corpo libero) | training_sets.load_kg | amount | name | word | 1 | record | ✗ | TR-01, TR-21; Q-348 (a); 0 of 126 body-weight set on his 4 Dec export |
| ATT-164 | OBJ-07 | lato (sx · dx) | training_sets.side | category | composition | parts | 1 | — | ✗ | TR-13; Q-141 (a), Q-350 (a); 0 of 1.236 set |
| ATT-165 | OBJ-27 | setup (secondi) | exercise.setupS | amount | rhythm | rail | 1 | — | ◐ | TR-62; Q-140 (a), Q-351 (a); 3 of 70 set |
| ATT-166 | OBJ-27 | tipo (carico · corpo libero · a tempo · cardio) | exercise.kind | category | name | word | 1 | — | ◐ | TR-01; Q-349 (a); strength 50, bodyweight 9, cardio 11 |

## MODIFIED
- **TR-02, dumbbells** [Q-361 (a), his «yc» 4 Dec; his rack 4 Dec: «da 2 a 10, poi ci sono i 12 e
  mezzo, i 14, i 15, i 17 e mezzo, poi i 20 e poi a scalare… 22 e mezzo, 25, 27 e mezzo»]: WHEN his
  rack is set (Settings «Manubri», kg each, `settings.prefs.rack`) THEN a dumbbell exercise
  steps to the next dumbbell he has, up and down (the gap of the rack's interval, × 2 on the total;
  beyond the list its last gap); unset, the usual rack as today. An exercise's own «Salto di
  carico» still wins. — Built 4 Dec (`equipment.ts` `rackStep`, `parseRack`; `core/account/rack.ts`;
  read with the day's clock, no read added); his rack and Q-359's attrezzi written by migration 0015.
- **TR-30, the step** [Q-357 (a), W-104; ACSM 2009 +2–10 % a step; Reynolds 2006]: WHEN the next
  step is over 10 % of the load THEN the load stays until every working set reaches the range's
  top + 3, and then only the first set steps up (the others follow at their own top); the box
  names it («il carico sale del 50 %: prima più ripetizioni»).
- **TR-62, round 2** [Q-355 (a); no study gives a setup, rest is timed last rep → first rep]: the
  setup is the **last seconds of the pausa**, not added after it: WHEN the pausa reaches its length
  − setup THEN a buzz «in posizione»; WHEN it reaches its length THEN a buzz «via» and the set's
  clock starts (or at his tap, if earlier). The pausa he steps is the whole gap.
- **TR-62, round 3** [his W-105, 5 Dec, his own words over Q-355 (a): «quando finisce la pausa
  premo parti e c'è qualche secondo iniziale per settarmi… che in realtà mi conta anche alla fine
  della serie per poter cliccare fine serie»]: WHEN the pausa is over THEN the key says «Parti»;
  WHEN he taps it THEN the exercise's setup counts down (5 s where he set none, − / + kept for
  that exercise), one buzz «via», and the set's clock starts. WHEN he taps «Serie fatta» THEN the
  set's stored end is the tap minus the same setup seconds (the time to reach the phone), never
  before its start. Round 2's «setup inside the pausa's last seconds» goes. Undo: this line.
  — Built 5 Dec: `gym-control.ts` `setupEnd`, `serieEnd`, `setupTile` (tests cite TR-62); `Gym.tsx` the
  `setup` phase («Via» and its countdown, the tile in place of the pausa's), the pausa counted from the
  stored end; `tickSet` `endedAt`; `setupGym`. Seen on the local app: «Via 0:04» → 6 s → «Serie fatta».
- **VIS-41, the open box** [Q-366 (a), his «yc» 5 Dec on the photos `LIFEOS/review/2026-12-05/glow/`
  B, W-106]: an open box of **every** type has one soft halo of its hue under it (`0 6px 18px -12px`,
  35 %), kept by the silhouettes' own rims (food's rims append it); the live gym has none (it is no
  box, W-105). — Built 5 Dec: `kit.css` `.k-box` `--halo`, `.k-box.is-open`, the four food rims.
- **PAT-63, the live screen, round 3** [W-105, his «ok» on Q-363 (a), Q-364 (a), Q-365 (a), 5 Dec;
  the usability study `LIFEOS/review/2026-12-05/usability/`]: **one level** — the session's box draws
  no frame, halo, ground, drawing or head on the live page, nor the section its panel (the strip
  says the name and the time); **the exercises' row on top** of the cube, the add (＋) at its head,
  each chip with its done share as a line in its muscle's colour — the strip's segments go (said
  once, rule 03); **a chip held** (½ s) shows its verbs in the row's place — Cambia · Salta ·
  Dopo · Chiudi — and the foot keeps the ramp and the trash; **RIR** asked in every working set's
  pausa; **a past set lit** says its hour on the key («Fatto · 07:12»); the week's «da
  aggiungere» only once the session is over. — Built 5 Dec: kit `CubeKeys` (`Cube` `live`), the
  `.k-page:has(> .k-livefoot)` rules; `gym-row.tsx` `liveRow`, `gym-keys.ts` `chipVerbs`,
  `gym-control.ts` `hourOf`; tests cite PAT-63, Q-363, Q-364. **Not yet:** «Sposta» (a reorder
  needs a write), a pausa chart in the empty foot of the cube (W-105 «più grafici… sulle pause»),
  the e1RM tile before the first working set, warm-ups counted on the strip.
- **PAT-63, the live screen, round K** [W-107…W-113, his «mi piace» on Q-373 (a), Q-370 (a) by
  «yc», 5 Dec; photos `LIFEOS/review/2026-12-05/study/FK1-360.png`, `FK2-360.png`, `FK4-360.png`]:
  replaces round 3's layout. **No box**: the whole screen (fixed, the nav hidden), four parts 6 px
  apart. **The head**, 44 high: the row's own score tile (the shut-row score, his §234; 60 px, 48 at
  ≤ 360), the strip («Pull · n di N», a segment per exercise, the muscle of now and the time left),
  «Finisci» as a tile; a tap on the score takes it out of the head and opens it below, small (skyline
  46 px), the card then keeping only the set. **The exercises' row**: the add at its head, each chip
  its name over a mark per set — a warm-up small, a done set filled in its judged colour, one to
  do a ring — on its muscle's colour, the lit one ringed, a skipped one faint and hatched; the row
  fades at its edge; a chip held (½ s) shows its verbs in the row's place (Cambia · Salta · Dopo, the
  ramp, the trash, Chiudi). **The card**, on the lit muscle's colour, two views a tap apart (two dots,
  VIS-70): (1) the lit exercise's set as bars — done solid in its judged colour, to do outline +
  hatch (VIS-22), the last time a grey bar beside (W-54 (4)) — with **the pausa before each as a
  block**, judged too, the legend in three tiles, then the exercise's time chart (VIS-115, Strength ·
  Volume, 30 · 90 days); (2) the session in tiles (W-113): its routine's sessions as stacked cells
  (today live, ringed; a session of no routine: today alone, no «l'ultima»), the muscles' week (four rows: name · bar with its range and today's planned
  hatched · «n+m»; never red while the week runs, FD-34), the exercises' tonnage against the last
  time. **The foot**: one-line tiles, − and + round at the ends, icon · number · word in the middle;
  rip and kg on the muscle's colour, pausa and «in posizione» on the tile's; what is asked (RIR, how
  he feels) takes the «in posizione» tile's place; the key 52 high under them, «Togli» or
  «Annulla» beside it only while they apply. **The judging rules** (Claude's, 5 Dec; undo: `gym-k.ts`
  `JUDGE`): a set against its plan (met · one short · more; done at another load, first read as its whole reps at the planned load by TR-21's formula, as the score reads it — Q-427 (a), W-129 (19)), a pausa against the planned one (±20 %
  · ±40 % · more), a tonnage against the last time (as much · 90 % · less). **His best and the forecast
  (Q-432 (a), W-161: no number added to a bar):** a star at the top of a set that reached his most reps at that
  load (TR-23; its outline on the set the keys are on when their number would); the reps keys of the next working
  set start on the forecast (the set just done less his usual drop, same load), and their number is a tile in
  the colour the bar would get against the plan when under it. — Built 5 Dec: kit
  `LiveRun.tsx` (`LiveHead`, `LiveChips`, `LiveViews`, `LiveSerie`, `LiveKeys`, `LiveSteps`,
  `BlockHead`, `StackCells`, `BandRows`, `PairTiles`), `hold-away.ts`, `StepEnds` `lead`/`word`,
  `Voto` `onShut`; `GymK.tsx`, `gym-k.ts`, `GymDone.tsx` (the session over keeps its box: no round
  drew it); `gym-row.tsx` gone (the chips replace it); tests cite PAT-63; gallery `#dal-vivo`. Seen on
  the local app at 360 and 320 (`LIFEOS/review/2026-12-05/build/`). **Not yet:** the Score line of the
  time chart (needs each session's score read on the page: reads), a short word per muscle (names cut
  at 88 px), records as a mark on a bar, a «Pausa» line in the chart, what came before the session
  (ATT-144) while live.
- **PAT-63 round K, the foot and the way out** [W-115, his 5 Dec on the build's photos]: each foot tile
  is − · its number big (display font) over its icon, centred and faint · +; no word in the tile. A tap
  on the number opens its «cos'è» (PAT-112, the kit `AboutTile`) under the tiles, the tile ringed; a tap
  again folds it; a hold types the number (the fact tiles' way, FactRow). RIR the same, its number as
  big, without the dashed «editable» line. «Finisci» is the save icon alone, its tile in the key's
  green (tint and rim), as wide as it is high. — Built 5 Dec: kit `StepEnds` `tap`/`on` (the `word`
  gone), `LiveSteps` `about`, `LiveStrip` `out.icon`, icon `save` (device-floppy, `icons.json`);
  texts `serie:reps`, `serie:load`, `serie:rir`, `field:session_exercise.restS`,
  `field:exercise.setupS` in `i18n/about.ts` (the baseline 2 shorter); photos `build/sheet5.png`,
  `e2crop.png`, `e5crop.png`; a hold typed 10 and saved, checked on the local app.
- **PAT-63 round K, W-116** [his 5 Dec on the W-115 photos]: **the head** is the routine's name alone in a
  tile at the far left («Pull»), the score to its right, then the strip (segments, the muscle of now, the
  time left), then the save; «n di N» gone (the segments say how far). **The chips' dots** centred in
  their tile. **The foot's numbers** see-through (72 %) over their icon (34 %). **What is asked is a step
  tile like the others** — RIR (icon battery, 0 … 4, «4+» kept as the most), «come ti senti» (icon
  mood-smile, 1 … 5): «—» until said, + gives the least, − from the least back to «—», a hold types;
  a tile alone in its row takes the row. **The «+»** opens the app's one in-place search window (PAT-41,
  `.k-findwin`, as «Aggiungi un ingrediente»): only exercises, his most used first, each row its name
  and its first two muscles; while it is open the card keeps only the set (the score open's rule).
  **Every «cos'è» tile ends with its «?»** (InfoTile `why`, W-41's look) to the criterion of «Come
  valutiamo» that reads it: an about text names it (`judged`), else its family's (a group → Varietà, a
  nutrient → Obiettivi del giorno); a prep → the Meal's page. — Built 5 Dec: kit `LiveHead` `name`,
  `LiveStrip` `count` optional, `LiveSteps` without `ask`, `AboutTile` and `StatoTiles` `how`; icon
  `reserve` (battery-2); `gym-tiles.ts` `rirStep`, `readyStep`; texts `session:readiness`; the test «every
  text has its «?»» (`about.test.ts`); gallery `scelta`, `dal-vivo`; photos `build/sheet6.png`,
  `sheet7.png`, `g5crop.png`.
- **PAT-63 round K, W-117** [his 5 Dec]: the head's name tile is **the save tile's mirror** (its rim,
  tint and colour) at the other end, as wide as its name; **the lit exercise's icon** large and faint
  behind its set (12 %); **the «+»** is the app's one add, `AddTile` (PAT-109) — the search in place,
  each result the exercise's own closed box (`ShutBox`: icon, name, its last session's score), his most
  used first — never `Find`'s plain rows; the time chart's **Score line** drawn (each session's score,
  read as the Library reads it, `readExerciseJudged`). — Built 5 Dec: kit `LiveSerie` `icon`;
  `GymK.tsx` `GymAdd`; the session page reads `readExerciseJudged`; photos `build/sheet8.png`. Its window leaves room for the boxes' rims (his «ai bordi»: they were cut at both sides; `h2edge.png`, 360 and 320).
- **PAT-41, to change (W-117, his «va uniformato tutto»)**: every search a person sees is `AddTile`'s
  (PAT-109: its results the caller's own closed boxes); `Find` stays only as the matcher (`find.ts`), its
  rows go. Today 10 places still draw `Find`'s rows: MakeInPlace, MealIngredients, BlockComposer,
  CycleComposer, FoodSearch, kit Composer, Capture, KinRows, MergeSheet, the gallery — the next
  change's sweep (handoff).
- **PAT-112, the «cos'è» everywhere (Q-375 (a), his «yc» 5 Dec night)**: a tile that shows a declared
  thing opens its «cos'è» on a tap, a hold edits — one rule for the app. Written first: the exercise's
  21 movimenti, 17 muscoli, 5 attrezzi, 3 lati (`i18n/about.ts`, each family's «cosa tocca» from the code
  that reads it; sources NSCA 2016, Gray's 2020); the Library's exercise tiles ask them, as a food's
  group (muscles now carry their key beside the word). Baseline 150 → 104. Then the chart's parts
  (family `chart`, 9 texts): the legend's three tiles (`LiveKeys` `about`), the trend's line keys (`Trend`
  line `about`: the tap that shows a line alone says what it is), the second view's three heads
  (`BlockHead` `about`); photos `counts/dsheet.png`. Next: the baseline area by area. Photo `LIFEOS/review/2026-12-05/about/A2-360.png`.
- **PAT-63 round K, the foot's counts (Q-376 (a), his «yc» 5 Dec)**: while no set runs, the lit
  exercise's **set** (stack icon, «− 3 +»: + repeats the last one to do, − takes the last one to do,
  never under those done) and, before its first set, its **riscaldamento** (flame, only the ramp
  lengths it has) are step tiles in the foot, in the place of «in posizione» (which shows while a set
  runs); the held chip's «+ / − Riscaldamento» go. Both held on the screen only, like the ramp before
  (a reload gives the proposed ones back); the score's «volume» still counts against the proposed set →
  Q-379. **Q-379 (a), his 5 Dec night:** the set count is saved on the session's exercise, field
  `sets` (1–10) of the `session_exercise` kind — an `entry_values` row, **no migration**; `scoredExercise`
  sizes the proposed set by it (`sizeSets`, over a tired day's one fewer, never under those done), so
  the screen and the score's «volume» read the same count. Seen: kept after a reload (`counts/keep.mjs`);
  the score's change proven by tests only (a running session judges its current exercise on the set
  reached). Photos `LIFEOS/review/2026-12-05/counts/` (C1 begun, C2 not begun at 320, C3 after + and +).
- **VIS-10, changed (W-114 taken in W-117, his «scorre il testo perennemente in loop»)**: a line too
  long for its tile capped in width never ends in «…»: it rolls — rests 1,5 s, slides to its end at
  30 px/s, rests, slides back, for ever (kit `RollText`, mounted once by the shell; it finds every line
  cut by a `text-overflow: ellipsis` rule, so a new piece rolls with no change). Its ends fade 6 px where
  it has no ground of its own. Under reduced motion nothing moves and the «…» stays. Seen 5 Dec on the
  gym's chips and muscle line and Today's dock name (`LIFEOS/review/2026-12-05/roll/sheet.png`).
- **VIS-90, changed (same)**: «nothing on its own clock» save one: a rolling line (VIS-10).
- **TR-12** (Z5) after a warm-up set, before the first work set: his median (≥ 5), else **60 s**,
  within **60–120 s** [Q-353 (a); the studies used 60–120 s]; between exercises as today.
  — Built 11 Dec: `rests.ts` `WARMUP_REST`, `duration.ts` `DEFAULT_TIMING`, `done-set.ts` `pausesOf`
  (tests cite TR-12). His own median is 57 s: he is proposed 60.
- **TR-21, round 2** [Q-356 (a); Reynolds 2006, Mayhew 2008]: e1RM from set of **1–10 reps**; a
  set of 11 or more counts as reps at its load (a record of reps); WHEN an exercise has no set
  ≤ 10 that day THEN its progress is read in reps at the load.
  A day whose best set (by Epley) has over 10 reps has no «forza stimata», even when another
  set had 10 or fewer: it is read whole in reps at its load (Q-443 (a), 11 Dec — else 73 of his
  352 days would read lower on a better day).
  — Built 11 Dec: `sets.ts` `dayE1rm`, read by `log.ts` `bestE1rm` and `advice.ts`'s trend (a gap);
  one set brought to another load keeps `e1rm` 1–12 (tests cite TR-21). On his 10 Dec export
  255 of 352 days keep it, 97 are gaps.
- **TR-50** (Z5) **pause** 10 = share of measured working rests **nella fascia** (TR-63), no longer
  within ± 30 % of the planned [Q-352 (a)].
  — Built 11 Dec: `score.ts` `restScore` (graded as every part, MOD-43: full in the band, 0 at 30 s
  and at 5 min — the edges Claude's; test cites TR-50); the part's reference is «fixed», its words
  «Pause tra 1 e 3 minuti». On his 10 Dec export (`LIFEOS/review/2026-12-11/gym-reads/voti.py`, each
  exercise's score in each session, main against this): the part changed on 93 of 279, full on 233
  from 204, its mean 0,90 → 0,96; 74 of 379 scores moved (57 up, 17 down; median +2, −12 to +13).
- **TR-01** (Z4, ATT-163, ATT-164, ATT-166) A **session** (entry, interval) holds its exercises in
  the order actually done (position rewritten on reorder), each holding **set**. A set:
  reps, load, RIR (optional), warm-up, side, start, end, confirmed. The exercise's **type** sets
  what a set asks: **carico** (ripetizioni × kg, typed «totale» or «per manubrio», TR-02) ·
  **corpo libero** (ripetizioni; the kg typed is the **zavorra**, added weight, Q-348 (a)) ·
  **a tempo** (secondi; the clock fills them; a type of its own, Q-349 (a)) · **cardio** (one
  bout: duration, distanza, velocità, pendenza). Its «Lati» un lato alla volta makes each set
  two sides (TR-13). A warm-up is a set marked so, proposed by TR-03.
- **TR-07** (Z5) as today, but «No «Inizia» with a setup countdown» and «No countdown before a
  serie» go: between the pausa and the set runs the setup (TR-62). «Rifai» goes too (his
  W-129 (5), 5 Dec: «se voglio rifarla che succede? Non ha senso. Ha senso solo eliminarla oppure
  modificarla. Oppure aggiungerne un'altra dopo» — it changes Q-120 (a)): a past set is changed
  in place with its times kept, or taken («Togli», with «Annulla»); one more is the next set.
- **TR-13** (Z4, ATT-164) **One side at a time** [Q-141 (a), Q-350 (a)]: WHEN an exercise is
  «un lato alla volta» THEN a set is two rows, sx then dx, one load, at consecutive positions,
  read as one set by volume, score, records and the cube (one bar of two halves); the reps of dx
  are asked only if they differ from sx; «Serie fatta» ends sx, the setup runs (TR-62), dx's clock
  starts, a second tap ends the set. After the pair, the planned rest minus the other side's
  set time, at least 30 s. **The bar** [Q-419 (a), his «yc» 6 Dec]: in the gym's card two halves
  2 px apart, sx · dx, each solid in its own judged colour or hatched while to do (between the two
  taps sx solid, dx hatched); the reps once at the foot when the sides are equal, a number in each
  half when they differ; the day's cube (columns 3–5 px) keeps one column a pair. — Built 6 Dec:
  kit `LiveBar` `halves`, `gym-k.ts` `halvesOf` (tests cite TR-13). **dx's reps** [Q-420 (a), his
  «yc» 6 Dec]: the reps tile follows the side — sx's until the first tap, dx's after it, starting
  from the same number; each side's count is written on its own row. — Built 6 Dec: `Gym.tsx`
  `firstCount`, `saveSet` `left` · `right`. **A done pair lit** [Q-421 (a), his «yc» 6 Dec]: its
  reps are two tiles, sx then dx, each side changed by itself and saved at each tap, the times
  kept; the load and the RIR one for the pair. — Built 6 Dec: `core/training/side.ts`
  `changeSide`, `gym-tiles.ts` `usePairSteps`.
- **TR-21** (Z5) **e1RM** = load × (1 + reps / 30) (Epley), 1–12 reps; RIR **not** added.
  Corpo libero [Q-348 (a)]: WHEN the exercise lifts the whole body (attrezzo sbarra or
  parallele) THEN the load is his nearest weigh-in + the zavorra; ELSE (a part moved: the leg
  raises) reps at that zavorra, no e1RM. A tempo: seconds.

## REMOVED
- None.
- **PAT-63, the held chip's row, 10 Dec** [his 9 Dec, W-129 (32), over Q-418 (a) and Q-364 (a)]: «Dopo» goes —
  another exercise's chip tapped does it. The row is the chip · Cambia · Togli · Elimina. ACT-15 loses «Dopo».
  — Built 10 Dec: `gym-keys.ts` `chipVerbs` (test cites W-129 (32)).
- **TR-32, 10 Dec** [Q-423 (a), his «yc»]: the RIR is asked after every working set, and a new set starts on
  the RIR of the working set before it on the same exercise, saved with it; none on the first. — Built 10 Dec:
  `use-rir.ts` `carriedRir` (test cites Q-423, TR-32).
- **PAT-63, the last time's mark, 10 Dec** [W-129 (6), (26)]: beside a set of its own kind (warm-up · working),
  on the bar's own scale (kilos; reps or seconds with no load). — Built 10 Dec: `session-cube.ts` `last` with its
  load, `gym-k.ts` `columns` (tests cite W-129 (26)).
- **PAT-63, the last time on the bars, 10 Dec** [Q-426 (a), his «yc»; W-129 (29); VIS-60]: replaces round K's
  «the last time a grey bar beside». The last time is a **section at the foot** of each bar (its reps) and of each
  pausa (its minutes), today's number above it; a thin line across a bar only where the last time's load was
  another. A pausa's number stands upright, never wider than its block. — Built 10 Dec: kit `LiveSerie`
  (`LiveBar.was`, `gap.last`, `gap.was`), kit.css; `gym-k.ts` `serieBars` (tests cite PAT-63, Q-426).
- **PAT-63, the advice of now, 10 Dec** [Q-433 (b), his «yc, fix the weaknesses»; W-129 (30); MOD-52, TR-26]: changes
  PAT-63's «Under the voto's row, one tile». WHEN no set runs and there is something to say THEN one explained tile
  stands above the key, in the «cos'è» tile's place (an open «cos'è» takes it; the open score hides it): before the
  session's first set «prima» with what was logged before it, the low ones first; then the criterion that lost
  most points and what to do, its «?» to «Come valutiamo»; nothing lost: «da aggiungere» when a muscle is short.
  The open score's fan is 46 px in the gym, so the card under it keeps its set. — Built 10 Dec: `gym-control.ts`
  `liveAdvice`, kit `LiveSteps` `advice` (tests cite Q-433, W-129 (30)).
- **PAT-63, a count's side, 10 Dec** [Q-434 (a), his «yc fix the weakenesses»; W-129 (27); TR-13, W-115]: adds to round
  K's foot. WHEN a count's tile (reps, or seconds a tempo) is of one side — the set of now on an exercise a side at
  a time, a done pair lit — THEN the tile is lit on that side's half, the first side left, the second right, as the
  bar's two halves; its − and + keep one ground on both halves; no word in the tile, its «cos'è» says it. — Built
  10 Dec: `gym-k.ts` `stepSide`, kit `LiveStep` `side`, kit.css (tests cite Q-434, TR-13).
- **TR-34, 10 Dec** [his 7 Dec «O esercizi da aggiungere...», W-129 (30), over «never during sets» and round 3's
  «only once the session is over»]: «da aggiungere» is also said live, as the advice of now, between set and only
  when the score has lost nothing; never while a set runs.
- **PAT-30, PAT-106, a session's one look, 10 Dec** [Q-435 (a), his «yc fic the weaknesses»; W-129 (24), his 7 Dec
  «Andrebbe tutto conformato sia nella sessione live, sia nella timeline, sia nell elenco. Sia per esercizi che per
  sessioni»; Q-422 (a)]: changes PAT-106 — an activity's cube is no longer drawn for a session or an exercise. WHEN a
  session is drawn — live, on the day (done, in corso, just begun), in a routine's box of the Library — or an exercise
  in its own box, THEN it is the gym's pieces (PAT-63): the exercises' chips, the card, read from the one reader of a
  session. On the day only a done session's set are changed where they show (W-129 (23)); in corso it is read, the
  gym changes it. An exercise's box draws the session picked in its row, cut to it, with no change of exercise
  before its first set. A routine's box draws its sessions as a row — first «La prossima», what it will ask next time
  with every set to do, then the done ones, the last picked at first (a routine never done opens on «La prossima») —
  and the picked one's score. Inside the card every seam is 6 px, the time chart's tiles too. — Built 10 Dec:
  `features/training/ground.ts`, `routine-next.ts`, `library/routine-box.tsx`, `picked-view.ts`, `routine-view.ts`,
  `core/training/log.ts` `readRoutineSessions`, kit.css (tests cite Q-435, W-129 (24)); ATT-112 at level 1.
- **PAT-63, where the session is deleted, 22 Dec** [Q-581 (a), his W-217; PAT-24; over W-129 (17)'s place]: the
  held chip's row loses «Elimina»: the chip · Cambia · Togli, nothing there takes more than the row. WHEN the
  session's name in the head is held THEN its verbs take the head's place, as a held chip's do: the name · «Elimina la
  sessione», asked first, 30 days in the bin; a tap on the name puts the head back; none while a set runs. A
  session over keeps it at the foot. — Built 22 Dec: `gym-keys.ts` `headVerbs`, kit `LiveHead` `held` (tests cite
  PAT-24, Q-581). Found on the page: the question and every toast's «Annulla» lay under the live screen (z 50 over 5
  and 4), so they were not seen; the live screen is now under both (`live-run.test.tsx`).
