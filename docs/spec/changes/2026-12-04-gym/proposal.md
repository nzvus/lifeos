# Change 2026-12-04-gym — La palestra (macro session 7)

**Status:** round 1 (the model, gym study §H step 1) proposed 4 Dec; its stop A passed on the
picture (his «yc» 4 Dec on Q-348…Q-351, with Q-140 (a), Q-141 (a) of 30 Nov). Nothing built.
Next: step 2 (the references), then the screen (step 3) after his directions and a usability study.
Branch `gym-model`.
**Zoom:** Z5 (training rules: what a serie holds, the clock) and Z4 (attributes of Serie and
Esercizio). No new object, relationship or action.
**ORCA cells:** attributes ATT-163 zavorra (OBJ-07), ATT-164 lato (OBJ-07), ATT-165 setup
(OBJ-27), ATT-166 tipo (OBJ-27).
**Premises checked:** «a serie can hold a side» — `schema/facts.ts` `training_sets.side`
(left · right), 0 of 1.236 serie set on his 4 Dec export; sides already paired on read —
`core/training/advice.ts` 164, `features/training/session-score.ts` 47, `rests.ts`
`unilateralRests`; «the setup exists» — catalog field `setupS` (3 of 70: 7, 7, 10 s), read in
`core/training/read.ts` 177, used only between sides and in the duration (`rests.ts` 74, 225,
`duration.ts` 105); «a tipo is a text value» — catalog `kind` strength 50, cardio 11,
bodyweight 9, `read.ts` 182 (`v(i.id, "kind")?.text`), so «a tempo» needs no migration;
«no added weight today» — `load_kg` null on all 126 leg-raise serie; «zavorra» grepped in
`src`, `product.md` §3, `orca/attributes.md`: 0, a new word. Counts: `LIFEOS/review/2026-12-04/model/count.py`.

## Reading list (searched 4 Dec, all read)
BACKLOG W-34, W-54, W-101, W-103, R-291, Q-140, Q-141, Q-142, Q-347, Q-348…Q-351; the gym study
`LIFEOS/review/2026-11-30/gym-study/index.html` (§A–§J); the W-103 study
`LIFEOS/review/2026-12-04/w103/`; `domains/training.md` §1–§2; `orca/objects.md` OBJ-05…07, OBJ-27;
schema `training_sets`; `core/training/read.ts`; `engines/training/rests.ts`, `warmups.ts`;
his export `v2/lifeos-2026-12-04-2207.json`.

## Why
His 30 Nov, at the gym (W-34, verbatim, the parts this round answers): «Per gli eserizi un lato
alla volta non c è nessuna opzione… O nemmeno per quelli in cui vanno contati i manubri singoli
ma si eseguono insieme / E quelli a corpo libero? / … Non c'è impostato il tempo di preparazione
di ogni esercizio e non è nemmeno modificabile quindi». His 4 Dec (W-101): «io alzerei di
priorità la palestra». His «yc» 4 Dec on the model page (`LIFEOS/review/2026-12-04/model/`).

## What (round 1, the model — the delta)
A serie of every kind, once: kilos · per dumbbell · body weight with its zavorra · seconds ·
two sides · warm-up · cardio; the setup before every serie. No migration (page block D).

## Not in this change's round 1
The references and the verdict (step 2); the screen (step 3); the alerts (step 4); W-54 (4)(5).
Open facts of his: «Cable lateral raise» one side at a time?; the Alzate laterali's «20/10 totale».

## Round 2 — the references (gym study §H step 2), 4 Dec
Done as a deep-research (his fleet inbox, 4 Dec: a web study uses the deep-research skill):
report `LIFEOS/review/2026-12-04/refs/reports/Gym training reference values.md`, drawn on his
export: `LIFEOS/review/2026-12-04/step2/index.html`. Questions Q-352…Q-356 (BACKLOG session 7).
**Conflict named:** round 1's TR-62 (setup after the pausa, his Q-140 (a)) against the studies
(the setup is inside the measured rest) → Q-355.

## Stop
Round 1: stop A passed (his «yc» on the picture, 4 Dec). Its build waits for the screen's round
(step 3), with whose stop B it is seen. Round 2 (step 2): stop A on its table.

## Round 3 — the usability study (gym study §H step 3), 5 Dec
Page `LIFEOS/review/2026-12-05/usability/index.html`: tasks counted on his 4 Dec export, taps
measured at 360 × 649, the standards (Hevy), three places for the esercizi's row as today's
pieces moved (`options-side.png`). Questions Q-363…Q-365 (BACKLOG session 7). Nothing built;
the screen's build waits for his answers, then stop A on real pieces at 360 × 705, stop B his
rehearsal. Branch `gym-screen`.

## Round 4 — his first session on round K, 5 Dec
His notes at the gym, 11:57–12:40: BACKLOG **W-129** (verbatim, whole, read one by one). It
answers round 1's open fact: the Cable lateral raise is done one side at a time, one serie a side,
alternating (12, 11, 10 at 10 kg) — Q-350 (a) is the build it waits for. Order: the defects first
(the setup, RIR, a tap that hides the clock, the bars, the sides, delete), checked on his next
export; then the serie's verbs; then the looks as rounds; the model items as questions.

## Round 5 — his 5 Dec evening on the chart: inside and outside, the space at its right, bars that say nothing (W-144)
**W-144** (his 5 Dec evening, chat, with two crops of the open Push — the dashed serie under «record»; verbatim, whole): «Quando vediamo la sezione della palestra, non ha senso che alcune cose si vedano solo dall'esterno e dentro no, come questi grafici macro. O facciamo in modo che da dentro si possano fare come gli OLAP, cambiare grado, livello di visualizzazione delle cose e cambiare taglio.

  Inoltre, non vedi che c'è spazio ogni volta a destra? Non ha senso che ci sia spazio a destra del grafico. Poi non si capisce molto da queste righe il progresso e le cose. Da ste barre non si capisce niente. Comunque per il resto your call.»
- **Read as (Claude):** (1) the gym («dentro») and the sessione's box on the day («fuori») do not
  show the same things: the wide charts (the box's «Volume · Voto» over 7 · 30 · 90, its cuts) are
  only outside; either they are inside too, or the chart inside is a true OLAP — its level and its
  cut changed in place (PAT-106 already names five cuts: Le serie · Per esercizio · Per muscolo ·
  Nel tempo · Confronta; the box draws two and the trend, round K's card its own views: to count,
  cut by cut, place by place). (2) Empty space at the chart's right, every time. (3) **Refused
  5 Dec:** «Le serie» as thin bars — the progress is not read from them (his W-129 already asked
  about the bars). The second remark on this piece: the next step is a study, one sheet of 6–8
  families for «a sessione's serie and their progress», each named after its source, drawn on his
  Push in the box and in the gym — never one more guess (design.md 3).
- **Checked and fixed 5 Dec (2):** measured on his Push at 360 px, the 29 columns were 3 px each
  and left 37–47 px empty at the right (8 at the left); at 320 they happened to fit. Cause, in
  `kit.css`: `.k-cubepart .col` had its width as a shrinking flex basis, which counts as nothing
  in its part's own width — so every column fell to its 3 px floor and **the reps were never said
  by the width** (PAT-106 «length = load × reps»). Now the width is a width, the parts fill the
  row and centre their columns: 8 px each side at 360 and 320, columns 3–5 px by their reps
  (`LIFEOS/review/2026-12-05/scheda/space.mjs`, `before-space-360.png` | `built-push-360.png`).
  The kit's photos pass unchanged. The same piece in the esercizio's box and in the gym.
- **Not built:** (1) and (3) — the study above; nothing more on the bars before his word on it.


## Round 6 — one side at a time by his taps (W-129 (16)), 5 Dec night, before his 6 Dec session
**His words** (W-129, whole in BACKLOG): «Gli es asimmetrici sono completamente rotti e impossibili da gestire e
settare e modificare / Io fsccio una serie per lato alternando / Non 3 serie e poi 3 serie… ho dovuto abbandonare il
monitoraggio per i cable lateral raise»; 5 Dec night: «passiamo alla palestra, perlomeno a giustustare le cose con
priorità… domani devo andare». **Decided step** (TR-13, Q-350 (a), answered 4 Dec): read TR-13, TR-62, `Gym.tsx`
`tick`, `start`, `run`, `taken`, `use-gym.ts` `useSide`, `advice.ts` (`sideS`, `betweenS`).
**Found:** on an esercizio «Un lato alla volta» the side shown («lato 1 · cambia lato · lato 2») was a guess —
the clock against the seconds a side took before (`useSide`): a side shorter or longer than that, and the screen said
the wrong side; nothing he tapped moved it.
**Built — TR-13's gesture** (the serie still one row, as it was stored before; the two rows sx · dx and their reads
are task 3's rest): «Serie fatta» ends the first side, the change counts down (`betweenS`, else the setup), «via»,
the second side's clock runs, a second tap ends the serie — stored from the first side's start to the second tap
(`firstFrom`), the pausa after it as before. `gym-control.ts` `sideStage` (test cites TR-13); the guess is gone
(`useSide` no longer reads the seconds).
**Seen** (local, his Pull of 30 Nov, Lat pulldown set to «Un lato alla volta», 360 × 649;
`LIFEOS/review/2026-12-05/sides/clock.mjs`): Via 0:05…0:00 → «Serie fatta · lato 1» 0:00…0:04 → tap → «Via · cambia
lato» 0:05…0:00 → «Serie fatta · lato 2» → tap → the pausa (1:25). Put back to «Insieme».
**Named, not fixed:** a reload between the two sides shows «lato 1» again (the stage is on the phone's memory only);
the reps of the second side are not asked apart; a warm-up serie takes the two taps too. The other defects of W-129
(the setup not always changed (1), the RIR of the last serie (3), a bar tapped hiding the clock (4), pauses with no
bar (8), almost nothing deleted (17)) are not touched in this step.

## Round 7 — the defects of his first session (W-129 (1), (3), (4), (8), (17)), 6 Dec
**Decided step** (the screen does not do what was decided: TR-62, Q-365 (a), PAT-63 round K). Read: BACKLOG W-129
whole, the delta's TR-62 rounds 1–3 and PAT-63 round 3, `Gym.tsx`, `gym-control.ts`, `gym-tiles.ts` `askedSteps`,
`gym-k.ts` `serieBars`, `GymK.tsx`, the page's `restBeforeS`; his 5 Dec sessione on the export (32 serie).
**Found, each reproduced on the local gym first** (`LIFEOS/review/2026-12-06/gym/probe.mjs`):
- (1) «Non posso modificare sempre il tempo di settaggio»: the setup's tile was drawn only while a serie ran
  (`phase.kind === "set"`) — never before «Parti», in the countdown or in a pausa.
- (3) «il rir… dopo l'ultima scompare»: for the half second a serie is being saved the tile was the serie before
  it (`find(just) ?? lastEnded`), so a quick tap wrote there; after the sessione's last serie there is no pausa and
  it was not asked; after an esercizio's last serie it sat among the next esercizio's tiles with no name. On his
  5 Dec export 9 of 25 working serie have a RIR.
- (4) «quando seleziono delle barre… dicono vai»: a serie to do tapped on the chart called `start()` — the setup
  began («Via») and the running pausa was gone.
- (8) «mancano le barre di alcune pause»: the wait before an esercizio's first serie (the change of esercizio) had
  no block — 8 of his 31 waits on 5 Dec (9 esercizi).
- (17) «Quasi nulla puo essere eliminato»: the sessione's trash was offered only with no serie done; an esercizio
  cannot be taken off at all (Q-417).
**Built:** the setup's tile beside the pausa's in every state; the RIR on the serie just done, saved or on its way
(`landing`, `rirBy`), asked after the last serie too, named by its serie (`askedSteps` `whose`); a bar never starts
a serie, a lit one tapped again goes back; `serieBars` `change` · `first` and the page's `endedBefore`; «Elimina la
sessione» on a held chip's row with serie done too. Tests cite W-129 (3), (8), (17).
**Seen** (360 × 649, the local Pull): the tiles' list in each state before and after; «RIR · serie 1 di 3» 0,3 s
after the tap with every save held 2 s, two «+» → 1, the same after a reload; `A-rest.png`, `B-next.png`,
`C-held.png`. **Not seen:** his phone; the RIR after a sessione's very last serie (the local one has esercizi left).
**Named, not fixed:** a fourth row of tiles in one state (the bars lose 54 px); a done bar lit while a serie runs
still turns the key into «Fatto · hh:mm»; the toast still covers the tiles (W-130).

## Round 8 — an esercizio taken off, the held chip's row as tiles (Q-417 (a), W-129 (17)), 6 Dec
**His words** (6 Dec, chat, on Q-417): «yc, ricordati che i chip devono essere ben tileificati».
**Places:** the live gym's esercizi row, held (`LiveChips` `held`); the serie's «Togli» under the key. Removes: the
`ActionRow` in the held row («Chiudi» as a word key, a bare trash). Keeps: PAT-63 round 3's verbs and their order of
meaning (Q-364 (a)), the chips' own look (the held chip is the same tile, ringed).
**Built:** `core/training/write.ts` `dropExercise` (a session's esercizio leaves with its serie — they stay stored on
it — and comes back whole; never a sessione; DB test cites Q-417); `dropGymExercise`; `use-poi.ts` `drop` (toast
«Tolto · nome», «Annulla») and `take` (a serie's «Togli» now has «Annulla»: saved again in its place with its numbers,
RIR and times — `DoneSet.startedAt`); kit `LiveChips` `held` = the chip, then a tile a verb (`LiveVerb`: icon over
word, 44 px, filling the row; what deletes in the danger colour, last; the row from its start, faded only when it
scrolls); `gym-keys.ts` `chipVerbs` — Chiudi · Cambia · Salta · Dopo · Togli · Elimina, nothing that deletes while a
serie runs; the gallery's «dal-vivo» has the held row (two photos rewritten, the other 38 were noise and put back).
**Seen** (local Pull, `LIFEOS/review/2026-12-06/gym/held.mjs`, 360 and 320): Chest supp row (3 serie) «Togli» → gone
from the row, toast «Tolto · Chest supp row» → «Annulla» → back with its 3 marks; its second serie «Togli» → to do,
«Annulla» → done again with 11 reps; `held-before-after.png`.
**Critic (the five weakest, on the photos):** (1) with six verbs (an esercizio not begun) the row scrolls and
«Togli», «Elimina» are out of view — fixed in part: the chip and «Chiudi» first, what deletes last on purpose; (2)
«Elimina» does not say «la sessione» on its tile — it asks «Eliminare la sessione?» first; a longer word would not
fit a 44 px tile: Q-418 (b) if he wants it elsewhere; (3) a word's descender was cut («Togli») — fixed: line-height;
(4) at 320 «Elimina» is under the fade by 4 px — the row scrolls; (5) a taken-off esercizio is not in the Cestino —
named in BACKLOG, its way back is the toast. **Not seen:** his phone.

### Round 8, second drawing — his words on the photo, 6 Dec
«il chip chiudi è inutile perché sostanzialmente basta ricliccare… penso che ne bastino due, non tre» (whole in BACKLOG
W-129). **Built:** the held chip is a key that shuts its row (`LiveChips` `held.onShut`); «Chiudi» and «Salta» out of
`chipVerbs` — Cambia · Dopo · Togli · Elimina; «Rimetti» only on an esercizio already saltato; the held chip's name
shortens before the row scrolls. **Changes:** Q-364 (a)'s «Salta» (his later words). **Seen** (`held2.mjs`): at 360 both
rows 328 of 328 px, no scroll; the chip tapped shuts the row; «Togli» and «Annulla» as before; at 320 an esercizio not
begun scrolls by 29 px (the chip kept at 72 px, else its name is three letters). `held-round2.png`.

## Round 9 — TR-13's two rows sx · dx and their reads, 6 Dec
**His word:** a bare «yc» in a new chat, no question open = the order's next step (handoff: «Next on the gym: TR-13's
two rows sx · dx»). **Decided step** (TR-13, Q-350 (a): «two rows sx then dx, read as one serie, each its own clock,
no migration»); read: TR-13, tasks 1 and 3, W-129 whole, `core/training/write.ts`, `read.ts`, `history.ts`, `log.ts`,
`core/day/timeline.ts` 158, `energy/read.ts` 250, `Gym.tsx` `tick`, `taken`, `tickNow`, `use-poi.ts` `take`.
**Counted:** his export of 5 Dec has 1.818 serie, 0 with a side (the delta's «0 of 1.236» was an older export): no
stored serie changes its reading.
**Built — the write:** the second tap saves the serie as two rows in one transaction (`saveSet` `sides`): sx at its
position from the serie's start to the first tap, dx at the next from the change's end to the second tap, the same
numbers on both; times out of order save one row as before. A change in place and «Togli» reach both rows
(`changeSet`, `removeSet`); a serie saved again as one row leaves no dx behind; «Annulla» of a «Togli» saves the pair
again with its two clocks (`DoneSet.sides`). **The reads:** one pure fold, `core/engines/training/sides.ts`
`pairSides` — sx then dx at consecutive positions, the same kind → one serie at sx's position, from sx's start to
dx's end, no side —, at every read of what he did: the day and the gym (`timeline.ts`), his last time (`readHistory`),
the trend's and the voto's history (`readTrainingHistory`), the week's count (`readWeekWork`), the log and the
records (`readExerciseLog`). A new serie's position goes past a pair's dx (`nextPosition`).
**Claude's picks** (BACKLOG «Decided by Claude»): a pair's reps (or seconds) are the lower of the two sides — what
both reached; the RIR is dx's, said after the pair; the day's energy reads the two rows as they are (each side's reps
and time are work done); the export keeps the two rows.
**Seen** (local Pull, Reverse peck deck set to «Un lato alla volta», 360 × 649,
`LIFEOS/review/2026-12-06/sides/pair.mjs`): Via → «Serie fatta · lato 1» → tap → «Via · cambia lato» → «Serie fatta ·
lato 2» → tap → the pausa; stored: position 0 `left` 12 × 25 kg, position 1 `right` 12 × 25 kg, two clocks; after a
reload one bar done, the chip 1 of 3, «Serie 2» next (`pair-reload.png`). Test rows deleted, «Lati» put back.
**Not built (a look, drawn first):** the cube's bar of two halves; dx's reps asked when they differ from sx (the
core keeps each side's own numbers on the serie, `sides`). **Named, not fixed:** a side shorter than the setup's
seconds is stored a second long (the end is his tap less the setup, TR-62); a reload between the two sides still
shows «lato 1» and then saves one row.

## Round 10 — «Rifai» out (W-129 (5)), 6 Dec
**His words** (5 Dec, gym notes): «E come funziona se voglio solo modificare i suoi valori senza rifarla? / O se
voglio rifarla che succede? Non ha senso / Ha senso solo eliminarla oppure modificarla. Oppure aggiungerne un altra
dopo». **Decided step** (his words; changes Q-120 (a), TR-07 in the delta). **Coverage, counted first:** «Rifai» did
one thing — a done serie back «to do» in its place, its numbers and times saved again when done; each part has its
door: the numbers change in place on the lit serie (− / +, ACT-13), the serie goes with «Togli» («Annulla» puts it
back), one more is the key itself (seen: with 3 of 3 done the key says «Serie 4»). **Places:** the foot's verbs
under the key on a lit done serie. Removes: the «Rifai» key, the serie dashed «to do» in its place (`liveCube`
`redo`), the word. Keeps: «Togli», «Annulla» while a serie runs, the bar's tap that lights a serie (W-129 (4)).
**Built:** `gym-keys.ts` `gymVerbs` (a lit serie: only «Togli»), `Gym.tsx` (no `redo`; `tick` is the new serie's
only), `gym-control.ts` `liveCube`; `write.ts`' typed-serie check moved to `set-input.ts` (the 800-line limit).
**Seen** (local Pull, Preacher curl, 360 × 649, `LIFEOS/review/2026-12-06/sides/lit.mjs`): a done bar tapped → «Fatto ·
10:11» and «Togli», nothing else; before the tap the key says «Serie 4». The two-sides serie run again after it: two
rows stored, as in round 9.

## Round 11 — the pair's bar of two halves, drawn (TR-13), 6 Dec
**His word:** a bare «yc» in a new chat, no question open = the order's next step (handoff: «Next on the gym — a
stop, drawn first (a look): the pair's bar of two halves and dx's reps when they differ»). **Open step** (a look):
read product, model, patterns, `domains/training.md`, this change's delta and proposal whole, W-129, W-54, `gym-k.ts`,
`session-cube.ts`, kit `LiveRun.tsx` `LiveSerie`, `Cube.tsx`. **Lines it rests on:** the delta's TR-13 «read as one
serie by volume, voto, records and the cube (one bar of two halves); the reps of dx are asked only if they differ
from sx»; PAT-63 round K «the lit esercizio's serie as bars — done solid in its judged colour, to do outline +
hatch (VIS-22)»; PRD-29 «a fact is carried by one channel and shown once»; his W-129 «Io fsccio una serie per lato
alternando… ho fatto 12 11 e 10 da 10 un lato alla volta».
**Places:** the live gym's card, the lit esercizio's serie (`LiveSerie`). Removes: nothing. Keeps: the bar's height
(the load), its load on top, the last time beside, the pausa's block, the ring on the lit serie, the legend.
**Drawn on the real gym** (local Push of 5 Dec, Cable lateral raise, 360 × 649 and 320; two pairs written in the
local DB — 12 · 12 and 11 · 9 at 10 kg — the third tapped to its first side;
`LIFEOS/review/2026-12-06/halves/shots.mjs`, `sheet.png`, `index.html`), three options, one DOM:
- **A «Due metà»** (built in the kit, Claude's pick): the bar is two halves 2 px apart, sx · dx, each solid in its
  own judged colour or hatched while to do — between his two taps sx is solid and dx hatched; the reps once at the
  foot when the sides are equal, a number in each half when they differ. Halves 30 px at 360, 26 at 320.
- **B «Una barra, una riga»**: the same with no gap, a hairline between the halves (CSS injected by the script).
- **C «Due barre»**: two bars 7 px apart, each always with its own number (injected).
**Built for A** (stays a draft until his word): kit `LiveBar` `halves` (`LiveHalf`), `CubeSet` `sides`;
`session-cube.ts` hands each side's reps; `gym-k.ts` `halvesOf`; `gym-control.ts` `Shown` `sidesDone` (the half done
between the taps, the pair drawn at the second tap before the page reads it back). Tests cite TR-13.
**Critic (the five weakest, on the photos at 360 and 320):** (1) with equal sides the one number stands over the
2 px seam — two digits fall one each side («12»); a single digit would be cut by it: **not seen** (no such serie in
the round) — pick: leave it, else a number in each half always (C's way); (2) the ring lights the whole serie, never
the side of now — the key says «lato 1 · cambia lato · lato 2», and the hatch says what is left: left as it is
(PRD-29); (3) nothing writes «sx · dx»: the left half is sx by its place alone — left so, the key names the side;
(4) the chip's mark is one dot for the pair, in the lower side's colour (11 · 9 → red): «Decided by Claude» of
round 9, unchanged; (5) the day's and the Elenco's cube («Le serie», columns 3–5 px wide) draws the pair as one
column, no halves — they would be 1–2 px each: named, not drawn. **Q-419** (BACKLOG).
**Not in this round, drawn next:** how dx's reps are said when they differ (a lit done pair's reps tile shows the
lower of the two and its − / + reach both rows).
**His word, 6 Dec:** «yc» on Q-419 → (a) «Due metà». The gallery's «dal-vivo» has a pair whose sides differ and one
between its two taps (two photos rewritten, the other sections equal; the whole suite 18 of 18).

## Round 12 — dx's reps when they differ from sx, drawn (TR-13), 6 Dec
**His word:** «yc» on Q-419 (a); the next round drawn at once (design.md 3). **Lines it rests on:** the delta's TR-13
«the reps of dx are asked only if they differ from sx»; PAT-63 round K «The foot: one-line tiles… rip and kg on the
muscle's colour»; W-115 «no word in the tile»; PRD-29; his W-129 «ho fatto 12 11 e 10 da 10 un lato alla volta».
**Places:** the live gym's foot, the reps tile, between his two taps. Removes: nothing. Keeps: the tiles, the key,
the two taps.
**Options:** (a) **the reps tile follows the side** — sx's until the first tap, dx's after it, starting from the
same number: equal sides ask nothing, fewer on dx is «−» in the change or during lato 2, and the bar's halves say
«10 · 8» at once (built, drawn; Claude's pick: no tile, no row, no tap added); (b) two reps tiles sx · dx always —
a third tile in the row or one more row, the bars 54 px lower (not drawn); (c) asked after the pair as RIR is — two
asked tiles for one place (not drawn). **Q-420** (BACKLOG).
**Built for (a)** (a draft until his word): `Gym.tsx` `firstCount` (what sx reached, kept at the first tap);
`Sides` `left` · `right`; `tickSet` and `saveSet` write each side's own count on its row (reps, or seconds a tempo;
whole, 1–999); the page hands both back, so «Annulla» of a «Togli» saves the pair as it was; `Shown` `sx`,
`halvesOf` (between the taps the serie's number is dx's). Tests cite TR-13 (`training.test.ts` on the database,
`gym-k.test.ts`, `gym-control.test.ts`).
**Found and fixed on the way:** a pair whose dx lasted less than the setup's seconds was saved as one row (the end,
his tap less the setup, fell before dx's start: `taken` now counts from dx's start — round 9's «named, not fixed»);
the serie's count tile came up for the 5 s of the change and took 54 px from the bars (`counts`: not at `side` 0).
**Seen** (local Push, Cable lateral raise, 360 × 649, `LIFEOS/review/2026-12-06/dx/dx.mjs`, `sheet.png`): lato 1 at
10 → tap → «Via · cambia lato», the tile − − → 8, the bar «10 | 8» (sx solid, dx hatched) → lato 2 → tap; after a
reload the bar «10 · 8», green and red; stored sx 10, dx 8. **Not seen:** 320, his phone, an esercizio a tempo a
side at a time.
**Critic (the weakest, on the photos):** (1) nothing on the tile says it is dx's now — the key says «cambia lato ·
lato 2» and the bar's dx half takes the number: left so (W-115); (2) a wrong sx noticed after the first tap waits
for the pair to be done — and a done pair's − / + still change both rows to one number: **the next round** (one
side of a done pair changed in place); (3) «Annulla» is not offered in the change, only while a side runs: named;
(4) the chip's dot and the voto read the lower side (round 9); (5) the two fixes above.
**His word, 6 Dec:** «yc» on Q-420 → (a), the reps tile follows the side.
**Found after his word, fixed in the same PR:** a pair's RIR or load changed in place wrote the pair's read reps (the
lower side) on both rows — 10 · 8 became 8 · 8 at the first «+» of the RIR. `changeSet` now leaves a count that is
still what the pair reads (`hasTwin` gives it); a DB test cites it. A reps change on a lit pair still sets both sides.

## Round 13 — one side of a done pair changed in place, drawn (TR-13, PAT-13), 6 Dec
**His word:** «yc» on Q-420 (a); the next round drawn at once. **Lines it rests on:** PAT-13 «taps a value… it
becomes editable in place; leaving saves»; TR-07 in the delta «a past serie is changed in place with its times
kept, or taken»; his W-129 «Ha senso solo eliminarla oppure modificarla»; PAT-63 round K «The foot: one-line
tiles… rip and kg on the muscle's colour… what is asked (RIR…) takes the «in posizione» tile's place».
**Places:** the live gym's foot when a done pair is lit (a tap on its bar). Removes: the one reps tile on a lit
pair. Keeps: the load's tile, the RIR's, «Fatto · hh:mm», «Togli», the bar's tap (lit, tapped again: back).
**Options:** (a) **two reps tiles, sx then dx**, in the bar's order, each − / + its own side, saved at each tap;
the load and the RIR on the row below — a lit serie has no pausa or setup tile, so that row was half empty: no row
added (built, drawn; Claude's pick); (b) one tile, the bar tapped again goes sx → dx → off (not drawn: a hidden
gesture, and a second tap is «back» today, W-129 (4)); (c) as today: − / + set both sides to one number (a
11 · 9 could never become 11 · 10). **Q-421** (BACKLOG).
**Built for (a)** (a draft until his word): `core/training/side.ts` `changeSide` (one row's reps, or seconds; the
other side and the times untouched; a DB test with another owner refused); `changeGymSide`; `GymActions` `side`;
`gym-tiles.ts` `usePairSteps` (the stepped number shown before the page reads it back); `GymK.tsx` the dx tile's
icon and «cos'è» as the reps'.
**Seen** (local Push, Cable lateral raise, 360 × 649, `LIFEOS/review/2026-12-06/pair-edit/edit.mjs`, `sheet.png`):
serie 2 lit → tiles 11 · 9, then 10 kg and RIR «—» below, each tile 161 × 48, two rows as with no serie lit; «+» on
dx → the bar «11 | 10», dx from red to yellow, sx unchanged; the same after a reload; put back to 9.
**Not seen:** 320, his phone, an esercizio a tempo.
**Critic (the weakest, on the photos):** (1) the two tiles are alike — which is sx is said by their order alone,
as the bar's halves (Q-419's weakness 3): left so, else a mark of the side on each (a look to draw); (2) a pair
with equal sides now takes two taps to change both: the price of (a); (3) a change of a side has no «Annulla»
toast — nor has the one tile today (`put`): W-130's review; (4) a serie of a one-side esercizio stored as one row
(before 6 Dec, or with times out of order) keeps one tile; (5) the tiles do not stand under their halves (the lit
bar may be anywhere in the row): the order is the link.
**His word, 6 Dec:** «yc» on Q-421 → (a), two reps tiles sx · dx on a lit pair.

## Round 14 — a finished sessione changed on the day, drawn (W-129 (23), PAT-13), 6 Dec
**His word:** «yc continue» — the order's next step (BACKLOG «Order now» 1). **Lines it rests on:** his 6 Dec inbox
«non è normale… che io non possa modificare… dei valori di una sessione della palestra… quando l'ho finita. Senza…
rifarla o cambiare i minutaggi»; W-129 «Checked 6 Dec»: a finished sessione changes only through `reopenGym` (inside
the old `GymDone`, W-122), its box on the day changes nothing; PAT-13 «taps a value… it becomes editable in place;
leaving saves»; ACT-13 (a past serie changed with its times kept); rule 05 (in place, no extra page); Round 10 and
Round 13 (a lit done serie: its numbers in place; a pair: sx · dx).
**Places:** the day's sessione box, open, its cube zoomed onto one esercizio, «Le serie». Removes nothing. Keeps: the
cube, its cuts, its legend, the trend; a bar tapped on the unzoomed cube still zooms.
**Options:** (a) **the gym's tiles under the cube**: a done bar tapped is lit (its ring) and the lit serie's tiles —
reps (a pair: sx · dx), load, RIR — come under the bars, the same builders as the gym (`stepTiles`, `usePairSteps`,
`rirStep`), each tap saved, times kept; a tap again: back (built, drawn; Claude's pick); (b) the box's door goes to
the sessione's own page (`GymDone`) and the same tiles are in its foot — one more page (rule 05), and `GymDone` is a
piece a newer one replaced (W-122) (not drawn); (c) as today: «Riprendi» reopens the sessione into the gym, its
times touched (not drawn: what he asked to avoid). **Q-422** (BACKLOG).
**Built for (a)** (a draft until his word): `features/training/done-set.ts` `doneSetOf` (one reader of a saved serie,
the gym page's copy removed) with a test; `session-score.ts` `SessionView.serie` (each esercizio's serie by the
cube's part key, its load's step); kit `Cube` `under` (drawn under «Le serie» only when zoomed onto one part), kit
`PlanBox` cube instrument `steps` (`LiveSteps`); `features/day/serie-fix.ts` `useSerieFix`; `EntryRow` `serie`,
`DayView`, `day-actions.ts` (`changeGymSet`, `changeGymSide`); only a sessione fatto.
**Seen** (local, his 30 Nov Pull, Lat pulldown, `LIFEOS/review/2026-12-06/done-edit/edit.mjs`): serie 4 lit → tiles
11 · 55 kg (125 × 48 each, one row) and RIR «—» (256 × 48) under the run's keys; «+» on reps → the bar «12», after
the day read it back; «−» → 11 again. A warm-up lit: reps and kg, no RIR. 320: the same, the tiles fill their row.
**Not seen:** a pair (none on a finished local sessione), an esercizio a tempo, his phone.
**Critic (the weakest, on the photos at 360 and 320):** (1) the tiles are under the run line and its keys, not right
under the bars: the run is part of «Le serie»'s view — left so, else the run moves under the tiles (a change to the
cube's order everywhere, drawn first); (2) no «Togli» on the day: the gym's has its «Annulla» (the serie put back
with its times), the day has none yet — named, built with W-130's toasts; (3) no «Salvato · Annulla» toast
(PAT-13) — as the gym's tiles today, W-130; (4) the bar is two taps deep (an esercizio's key, then «Le serie» when
the cube opens on another cut, `firstCut`); (5) at 320 the run's total «1,7 t ▲» is cut — there before this round
(`1-zoom-320.png`, no tile drawn), named for the cube's own review.

## Round 15 — the gym's own pieces in the day's box (W-129 (23), PAT-63, rule 07, rule 10), 6 Dec
**His word, 6 Dec, on Round 14 (verbatim):** «Senti, your call, però non puoi conformare meglio alla sessione della
gym attuale? Cioè copia da lì, non puoi riutilizzare gli stessi elementi grafici eccetera, identici, così non
abbiamo nemmeno conflitti. Anche perché poi tutte le cose di salvataggio, i chip, le cose, visualizzazione, cioè
serve. Quindi tanto vale copiare quelle robe e metterle qui, no?» **Read as:** one look for a sessione, live or
done: the day's box draws the gym's pieces, reused, not copied (PRD-53: a shape used twice is a kit piece).
**Places:** the day's sessione box, open, fatto. Removes: the cube there (its zoom, cuts, legend, the scheda's
Volume · Voto chart — the card's second view holds the sessions over time). Keeps: the head, the voto's row.
**Built:** kit `LiveCard` (the card's two views as data: serie bars, legend, time chart; the sessione's blocks),
`LiveViews` `start`; `GymK.tsx` `gymCard` (the data; `GymCard` draws `LiveCard`); kit `PlanBox` instrument
`ground` (`LiveChips`, `LiveCard`, `LiveSteps`); `features/day/serie-fix.ts` `useSessionGround`; `done-set.ts`
`doneSetsOf` (the pausa before an esercizio's first serie, as the gym reads it) and `pausesOf`, both used by the
sessione page too; `SessionView.serie` with each esercizio's drawing, sides, trend and pausa; `box/plan.ts`: a
`ground` is the session's `cube` shape. Round 14's `Cube` `under` taken out. Gallery «dal vivo»: the card as two
`LiveCard`s (photos rewritten, the only real change of 40; the rest anti-aliasing and clocks, put back).
**Seen:** the gym's card HTML, main against the branch, same data (two esercizi, one a pair): identical. The day
(local copy of his 6 Dec export, his 30 Nov Pull, `done-edit/ground.mjs`): the chips with their marks, the bars
with their pauses, the legend, Forza · Volume over 90 days, the tiles 130 × 48; serie 4: 11 → 12 → 11.
**Not seen:** a pair on the day, his phone, the second view's swipe inside the day (the day's own sideways swipe).
**Critic (the weakest, at 360 and 320):** (1) the time chart has no voto line on the day — the esercizio's judged
sessions are a read the day does not make; fixed after his word by reading them for a fatto sessione's box only,
or left (Claude's pick: read them, one sessione a day); (2) at 320 the legend's third key is cut («l'ultima vol»):
the card is 26 px narrower in a box than on the gym's screen — fix: the legend's words roll (`RollText`, W-114) as
every cut line; (3) no «Togli» (its «Annulla» first, W-130) and no «Salvato · Annulla» toast, as Round 14;
(4) the scheda's Volume · Voto chart under the cube is gone from the box — its sessions are in the card's second
view; (5) the local database broke when the dev server was stopped (PGlite «could not locate a valid checkpoint»)
and was rebuilt from his 6 Dec export: the earlier local test rows are gone (they were to be deleted).
**His word, 6 Dec:** «yc» on Q-422 → (a). Built with it, as the critic named: the voto line in the day's chart
(`judgedWith`: the sessione's esercizi over time with it, judged); the legend's keys a third each, the word «…» and
rolling (`LiveKeys` `.w`, kit.css `.k-livekeys3`; the gym's legend too). His remark with it: «i chip non sono
spaziati bene dal grafico» — the box drew the ground as `k-stack` (2 px); now the gym's `.k-liveground` (6 px,
measured at 390 · 360 · 320); the ground keeps the box's inner padding as every instrument (rule 07).

## Round 16a — the defects left of his 7 and 9 Dec notes (W-129 (26), (32), Q-423 (a)), 10 Dec
**His word:** «yc» with no question open — the order's next step (BACKLOG «Order now» 1; handoff «In order» (b)).
**Step: decided** (each choice an ID). **Lines it rests on:** Q-423 «(a)… the tile starts on the RIR you gave the
serie before — a tap only when it changed» (his «yc», 10 Dec); his 9 Dec «"dopo" non ha senso, dato che basta che
clicchi un altro es e faccia prima quello» (W-129 (32), over Q-418 (a)); his 5 Dec «Le barre dell ultima volta
sembrano sbagliate» and 7 Dec «Il confronto con la sessione passata non c è o è sbagliata o comunque non si vede»
(W-129 (6), (26)); TR-32; PAT-63 round K «the last time a grey bar beside».
**Places:** the live gym: the RIR's tile, the held chip's row, the serie's bars; the day's box of a fatto sessione
(the same bars). Removes: «Dopo» (the tile, its word, `Gym.tsx` `later`). Keeps: everything else on the three.
**Built:** (1) Q-423 (a): `use-rir.ts` `carriedRir` — a new working serie is saved with the RIR of the working
serie before it on the same esercizio (what he stepped meanwhile counts), none on an esercizio's first serie or a
warm-up; drawn on the tile at once (`flownSet`). (2) (32): «Dopo» out of `chipVerbs` — the row is the chip ·
Cambia · Togli · Elimina. (3) (26), two causes found in the code: the last time's sets reached the bars with no
load (`session-cube.ts` `last`), so the grey mark stood by its **reps on a scale of kilos** (12 reps against 45 kg:
a quarter of the bar); and it was matched by column number (`gym-k.ts` `columns`), so one more warm-up today than
the last time moved every mark a column. Now with its load, a warm-up against a warm-up, a working serie against
that working serie. Tests cite Q-423, W-129 (26), (32).
**Seen** (local, his 10 Dec export, a Push started, 360 × 649, `LIFEOS/review/2026-12-10/gym/probe.mjs`,
`bars.mjs`): serie 1 «—», stepped to 1; serie 2's tile opens on 1, stepped to 0; serie 3's opens on 0; the same
after a reload (saved). Held row: «Peck back | Cambia | Togli | Elimina». Bars: every mark on its bar's own scale
(Machine chest press: warm-ups 30 · 40 · 50 kg and 65 kg × 3, each mark at its bar's height — the same loads as
the last time). **Not seen:** the marks before the fix on the screen (read in the code only), his phone.
**Named, for Round 16:** with the mark by kilos, the last time says nothing when the load is the same — its reps
and its pausa are still nowhere on the bar: that is his (29) («una sezione dentro quella attuale… sia per le
singole rep che per le singole pause»), drawn first. (27) a sign that the reps tile follows the side: a look, the
same round. A carried RIR is a number he did not tap: if he never corrects it, every serie reads as the first.

## Round 16 — the last time inside the bar and the pausa, drawn (W-129 (29), his 6 Dec on the numbers), 10 Dec
**Step: open** (a look no ID settles). **Reading list** (searched: BACKLOG W-129, W-54, W-144; this proposal
Round 5, 11–15; delta PAT-63 round K, TR-13; `visual.md` VIS-22, VIS-50, VIS-60; design.md 3, 4, 6; memory rule 02,
rule 03, rule 09; kit `LiveRun.tsx` `LiveSerie`, kit.css `.k-liveserie`; `gym-k.ts` `serieBars`, `session-cube.ts`).
**Lines it rests on:** his 7 Dec «"L'ultima volta" non dovrebbe essere una barra completamente separata. Ma invece
una sezione dentro quella attuale e dovrebbe esserci sia per le singole rep che per le singole pause… Semplicemente
una sezione diversa»; his 6 Dec «il carattere dei numeri… troppo grande… soprattutto sulle barre»; PAT-63 round K
«the last time a grey bar beside (W-54 (4))» — the line this round asks to change; VIS-60 «times written
vertically» (the rail: the source of the pausa's upright number); TR-13 (a pair's bar of two halves, kept).
**Measured first** (local gym, 360, `LIFEOS/review/2026-12-10/gym/now.mjs`): with six bars a pausa's block is
15–16 px wide and its number 20–23 px («1,8′» at 12 px) — it runs onto the bars; a bar is 26–29 px wide, 24–71 high.
**Places:** kit `LiveSerie`, drawn in three: the day's box of a fatto sessione (his 10 Dec Pull), the live gym, the
gallery «dal vivo». Removes: the separate grey bar. Keeps: the bar's height by load, the load over it, today's reps at
its foot, the judged colours, the hatch, the halves, the pausa's block and its height.
**Common to every option:** the pausa's number upright, 11 px (never wider than its block).
**Options** (each drawn on the real screens, the options' CSS beside the photos, `round16/options.css`):
(a) **fascia** — a dark section at the foot of each bar with the last time's reps, today's above; the same in each
pausa (last time's minutes in the section, today's above); a thin line across the bar only where the last time's
load was another (Claude's pick: the only one that says the last time's reps and pausa as numbers, his «sia per le
singole rep che per le singole pause»); (b) **tacca** — a line at the last time's height on bars and pauses (the
moving tick of VIS-50), its reps small before today's; no number for the last pausa; (c) **dietro** — the last
time's shape behind today's (the old `Cube`'s ghost); no number at all. **Q-426** (BACKLOG).
**Built for the drawing** (a draft, nothing shown by default): the last time's reps and pausa reach the bars
(`session-cube.ts` `last` `restS`, `gym-k.ts` `serieBars` `was`, kit `LiveBar` `was`, `gap.last`, `gap.was`, the
class `moved`), hidden by kit.css until his word.
**Seen** (`LIFEOS/review/2026-12-10/round16/index.html`; 360 and 320): his Lat pulldown with (a): 10 over 9, 11 over
9, 9 over 6; pauses 1,8′ over 1,5′, 1,9′ over 2,1′. Numbers touching: none in any option; outside the card: none
(today: «1,6′» at 360 in the live gym).
**Critic (the weakest of (a), each with its resolution):** (1) 26 numbers against 17 on the card — kept: each one
asked for, none touching; (2) a warm-up's last time shown too — kept, one look for every serie; (3) a pausa under
about 40 s has a block lower than its section — left, his are 1–2 minutes; (4) the last time's number is not judged
— left: the bar's colour judges today against the plan; (5) the legend's third key still draws the old grey bar —
fixed in the build. **Not seen:** his phone; a serie a tempo; a real short pausa.
**His word, 10 Dec:** «yc» on Q-426 → (a). **Built:** the look moved from `options.css` into kit.css
(`.k-liveserie` `.was`, `.gap > b` upright, `.moved::after`; the band on `--paper`, no hex), `i.last` out of
`LiveSerie`, the legend's third key a bar with its section (`.k-livekeys3 .m.last`). **Against the round's
photos** (same data, `round16/approved/` · `round16/build/`): the day (two esercizi), the live gym, the gallery
at 360, and the day, the gym, the gallery at 320 — no pixel off, but the line's shade at 320 (252 px, one strip).
**Measured** (`round16/whole.mjs`, the day's card at 360): the same seven findings with and without the change
(tiles touching in the box, gaps 4/6 px and a column 7 px off in the card, an empty band) — none is this round's;
named for (24), the round on the three places. Gallery photos: only «dal vivo» changed (390, 320).

## Round 17 — the gym's engine, a study (W-129 (19), (30), (33), (15)), 10 Dec
**His word:** «yc» with no question open — the order's next step (handoff «READ FIRST»: the engine, a study).
**Step: open** (what a colour is read against is a model choice no ID settles). **Reading list, read:** BACKLOG
W-129 whole; Q-346 (a), Q-344 (a) (archive, 4 Dec); TR-26, TR-30, TR-31, TR-32 (`domains/training.md` §4);
`core/training/advice.ts` `adviseExercise`, `history.ts`, `plan.ts` `sizeSets`; `sessione/[id]/page.tsx`;
`features/training/gym-live.ts` `nextSet`, `gym-k.ts` `JUDGE` · `serieJudged` · `serieBars`, `gym-control.ts`
`withShown` · `lowestAdvice`, `session-score.ts` `scoredExercise`, `session-cube.ts`; `Gym.tsx` at 325287a1
(2 Dec) against today's; the 4 Dec replay's script; his 10 Dec export.
**Lines it rests on:** his 9 Dec «le rep si riadattano al mio andamento dinamico a quanto pare... ma le valutazioni
si normalizzano a nuovi ed eventualmente peggiori range, quindi non allo storico e previsione orginaria, o
sbaglio?» (33); his 7 Dec «Non vengono piu dati consigli e autoconpletamenti dato il contesto live della sessione,
tipo durata delle pause o volume e numero delle rep ecc / O esercizi da aggiungere...» (30); his 5 Dec «Il "fatto"
va rivisto, perché ok che magari faccio meno reps ma magari con volume maggiore, e me le mostra comunque gialle...
o rosse» (19) and «quello previsto (eventualmente pessimista dal contesto) e quello consigliato...hm o forse no»
(15); TR-31 «his last time's, set by set… the better of his last two times… one more rep on the weakest set»;
TR-26 «One line «Prima: …» beside, no number changed» (Q-346 (a)).
**Opened in the code.** (1) The plan of an esercizio is made once, when the page is read, from the days
**before** the sessione's day (`readTrainingHistory`: «Only days before `day`»); a serie done today changes none of
it. (2) The next serie's tile starts on `proposed[n]` (`nextSet`), never on what he just did. (3) A done serie's
colour is `serieJudged(reps, plan.reps)`: its reps against that plan's reps — the load is not read; a pausa's is
its seconds against the esercizio's planned pausa. (4) Only the chart's dashed column for the serie to do follows
the keys while he steps them (`withShown`), and goes back to the plan once saved.
**Replayed** (today's rules on his 10 Dec export, 52 sessioni; counted on those from 25 Nov, 240 working serie;
`LIFEOS/review/2026-12-10/engine/` `replay.local.test.ts`, `count.py`; the picture `index.html`, his 9 Dec Push,
blocks A–I):
- **(33), inside a sessione: he is not right** — nothing moves. **Between sessioni: he is right** — the plan is
  his last time plus a rep, so the colour's reference follows him: at the planned load the plan was under his
  best reps there on 105 of 192 serie (median 2 reps), and 41 serie were green while under his best.
- **(19): he is right.** Of 26 serie heavier than planned, 16 were yellow or red, and all 16 were stronger than
  the plan (load × (1 + reps ÷ 30), TR-21). Of 19 lighter than planned, 11 were green. By tonnage (kg × reps)
  only 7 of the 16 would be green.
- **(15), (30), the reps:** on the second and third serie at one load (115) he did 0,74 reps under the plan on
  average; the serie just done less his usual drop (`learntDrop`) misses by 0,66 reps against the plan's 1,03,
  exact on 49 against 35, within one on 105 against 87.
- **(30), the pausa:** on 133 pauses between serie at one load, the reps lost were 1,18 under 90 s, 1,19 at
  90–120 s, 1,07 over 120 s (r = −0,03): in his data a longer pausa saved no reps.
- **(30), what the screen no longer says** (`Gym.tsx` of 2 Dec against today's, by its props): the advice tile
  (`lowestAdvice`: the voto's weakest criterion and what to do), «Cosa aggiungere» (TR-34, `toAdd`) and the
  «Prima» facts before the first serie (`session.before`) were on the live screen and are now only on the
  finished box (`GymDone`) and the finish sheet. Computed and not drawn live: where the pausa's seconds come
  from (`restWords`), his most reps at each load (`records`).
**Options weighed.** The colour: against the plan's reps (today), against the plan with the load counted, or
against tonnage — the second is the only one that answers his own case in all 16 serie and stays one rule
(TR-21's formula, already the chart's height). The reference: the plan is the next step from where he is
(double progression, TR-30, ACSM 2009), progress is judged on the trend (TR-24), a record is one day — so the
plan stays what a colour is read against, and his history is drawn beside it, never mixed into it (the same
split as Q-346 (a): context beside, no number moved). The forecast: a second number beside the plan answers
«previsto» against «consigliato» (15) without moving what the colour is read against.
**Questions:** Q-427 (the load in the colour), Q-428 (his best beside the plan), Q-429 (the next serie's number,
live) — BACKLOG «Needs your answer». **Decided by Claude:** the pausa is not moved live (the count above; undo:
his word). **Named, not asked yet:** the advice back on the live screen is a look — a round drawn after his
answers; since Q-423 (a) a RIR he did not tap is stored (22 of 23 given on 9 Dec were 0): TR-32's gate reads a
RIR 0 on a serie under the range as «too hard» — counted on the next export before anything changes.
**Critic pass (the page):** (1) his 9 Dec has no heavier serie — the «+ load» mark shows only the two lighter
ones (B, H); the 16 are in the counts; (2) «best ever» is one day, an outlier can stand as the line (H: 15 at
70 kg) — said in Q-428; (3) a serie a side at a time is drawn as its lower side (E); (4) the counts replay
today's rules on days that had older ones — said on the page; (5) English words on the page, Italian on the
screen — a study's page, not a design.
### Round 17a — his answers, 10 Dec
His «yc» on the three, shown with their picks: **Q-427 (a), Q-428 (a), Q-429 (a)**.
- **Q-427 (a), built:** `serieJudged` takes the two loads as written and reads the serie as its reps at the
  planned load before the rule of today. **Found while building:** the voto already did this (`expected.ts`
  `repsAtLoad`, in `score.ts` `sessionParts`, rounded to whole reps) — the colour was the one place reading reps
  alone; it now calls the same function, so a colour and the voto never disagree (one truth, PRD-36). Recounted
  with whole reps (`count.py`, its `eq_reps` rounded): green · yellow · red 134 · 47 · 59, the same as the
  question's; 16 heavier turn green, 14 lighter turn red. The «cos'è» text of a done serie says it (`about.ts`
  `chart:done`, 240 characters kept). No load on a side (body weight, seconds): reps against reps, as before.
- **Q-428 (a), Q-429 (a): looks, drawn first** on the local gym (design.md 3) — his best at the load as a line
  on each bar (`records`), the next serie's tile on the forecast with the plan still dashed (`learntDrop`).
  Not built before he has seen the round.
### Round 17b — his best and the forecast on the bars, drawn (Q-428 (a), Q-429 (a)), 10 Dec
**Step: open** (a look). **Reading list:** this proposal Round 16, Round 17; BACKLOG W-129, W-54; design.md 3, 4, 6;
kit `LiveRun.tsx` `LiveSerie`, kit.css `.k-liveserie`; `gym-k.ts` `serieBars`; `gym-control.ts` `withShown`;
`gym-live.ts` `nextSet`; `page.tsx` `records`; `advice.ts` `learntDrop`; memory options-as-css-over-real-markup.
**Lines it rests on:** Q-428 (a) «your best reps at that load are drawn on each bar as a line, a serie that reaches
it marked — two things, never mixed»; Q-429 (a) «the tile starts on the forecast… while the plan stays drawn…
both in view»; Round 16 «the bar's height by load, the load over it, today's reps at its foot» (kept: so the best,
a number of reps, cannot be a height — it is a number by a line); W-54 (1) (the lit bar follows the keys: kept).
**Places:** kit `LiveSerie` in the live gym. Keeps: everything of Round 16. Adds: his best on each working bar, the
plan's reps on the lit bar when the keys differ. **Built for the drawing** (a draft, shown by no rule: kit.css
hides `u.best`, `u.aim`): `advice.ts` returns `drop`, `GymExercise.dropReps`; `gym-live.ts` `forecastReps` (pure,
tested, **not wired to the tile**); `serieBars` `more` (`records`, `aim`) → kit `LiveBar` `best`, `reached`, `aim`.
**Options** (`LIFEOS/review/2026-12-10/round17/options.css`, `index.html`): the best — (a) tetto, (b) fascia, (c)
segno; the plan under the keys — (a) a small dashed tile over the number, (b) small before it. **Q-430, Q-431.**
**Seen** (local test Push, Shoulder press 10 · 8 · to do at 35 kg, Machine chest press six bars; 360 and 320): no
number touching another or wider than its bar in any option (`shoot.mjs`).
**Critic (each with its resolution):** (1) (a)'s best not reached was unreadable on a red bar — fixed: dark on a
done bar; still faint, kept so the reached one stands out; (2) (b) three numbers at a foot — why it is not the
pick; (3) (c) says nothing before he reaches it; (4) no key for the best in the legend — in the build the «fatto»
key's «cos'è» says it; (5) (b) of Q-431 reads «98». **Not seen:** the day's box and the gallery (the best is not
carried there: drawn in the build, before a merge — design.md 3's three places); his phone; a serie a side at a
time; a load with a decimal the bar rounds (11,25 → «11,3» misses its record's key: fixed in the build).
**Refused 10 Dec (W-161, whole in BACKLOG):** «devi renderizzare le scelte combinate… è troppo complesso, deve essere
semplice, intuitivo da vedere… potresti usare un'altra misura, tipo quei numeri colorarli». Q-430, Q-431 closed.
### Round 17c — the study after the refusal, and one combined sheet (W-161, Q-432), 10 Dec
**What he does at a bar** (W-129 (15), (19), (29), (30), (33), W-54): before a serie, one look for «what do I do now»
(load, reps); after it, one look for «how did it go». **Counted on the screen** (`round17/c/shoot.mjs`, Shoulder
press, three bars): today 14 numbers on the card (per bar: load, reps, the last time's reps; per pausa two); 17b's
picks made 18 (five on the lit bar). The three references (plan, last time, best) were each given a number — the
cause of «troppo complesso». **Options weighed:** a number each (17b, refused) · a reps ruler in the bar (a second
scale in a bar whose height is the load: more to learn) · **marks only** — the two questions each reference really
asks are yes/no («did I reach my best?», «is what I am about to do under the plan?»), so each is a mark on what
is already there. Picked: marks only, zero numbers added (rule 02, rule 03; VIS-22 kept).
**The look, common:** ★ at the top of a serie that reached his most reps at that load (green without it = the plan
met, not his best: his (33)); the lit serie's number and outline in the colour the bar would get when under the
plan, nothing when on it (the forecast in the tile, the plan said by the colour: Q-429 (a) «both in view» with no
second number). **Its three variants, the last time's section** (his «non sono così contento… ci può stare… tipo quei
numeri colorarli»): (a) as approved (Q-426 (a)), (b) the number coloured, (c) the difference in its place.
**Rule from his words** (to `.claude/rules/design.md` 3 on his answer, with `/tune-rules`): options on one piece are
drawn as whole looks together, never one question a part.
**Built for the drawing** (hidden: classes no rule draws): kit `LiveBar` `reached`, `keyed`, `wasDiff` (`u.was`
`up · same · down`, `data-d`); 17b's `best` and `aim` numbers removed from the markup. `forecastReps` still not wired.
**Seen:** 360 and 320, both esercizi, the keys at 9 · 8 · 7 · 10: 14 and 28 numbers as today, none touching or wider
than its bar. **Critic:** on the page, each with its resolution; (b) breaks VIS-20 (colour alone), named there.
**Not seen:** the day's box, the gallery, his phone, a serie a side at a time.
**His word, 10 Dec:** «yc and fix the weakest points» → Q-432 (a).
### Round 17c, built (Q-432 (a)), 10 Dec
**Step: decided.** **Places:** kit `LiveSerie` in the live gym, the day's box of a fatto sessione, the gallery «dal
vivo». Removes: nothing. **Built:** `sessionCube` gives each part its `records` (his most reps at each load before
the sessione, by the load as a bar writes it — so a decimal load finds its record; in the 120 days of
`readTrainingHistory`), read by `serieBars`: `reached` on a done serie, `reach` on the serie the keys are on; kit
`.star` through `Glyph` (`ui: star`), filled or outline. `Gym.tsx`: the keys' reps start on `forecastReps`, the
column follows them, `aim` (the plan) judges them → `keyed`. Texts: `about.ts` `chart:done`, `chart:plan`.
**The weak points, fixed:** (1) the yellow near a yellow esercizio's own — the keys' number is a filled tile in its
colour (`--r-mark`, on `--paper`); (4) the star said nothing before he got there — its outline on the serie the
keys are on when their number would reach his best; (5) the places not drawn — the day's box (his 9 Dec Push: 8
stars on 9 esercizi), the gallery with a pair (the star over the two halves, `z-index`), body weight (Hanging
folded legs raises: the record by reps alone). (2), (3) were the other options'.
**Against the round's photo** (`round17/c/look-a.png` · `round17/build/`): the same but the two fixes, named on the
page. **Measured** (`build/build.mjs`, 360 and 320, 19 states each: the keys at 8 · 9 · 10 · 7, five esercizi live,
the nine of the day's box, the gallery): no number or star touching another or outside its bar. Gallery photos:
only «dal vivo» changed (390, 320).
**Critic:** (1) equalling the best counts — 9 Dec Shoulder press has three stars (10 · 9 · 9 against 9): as Q-428
(a) said («reaches it»); a stricter «beats it» is one line (`>=` in `serieBars`); (2) «his best» is 120 days, not
ever; (3) the two fixes' look — shown on the build's page, his «yc» the same day; (4) his phone; a real sessione with the
forecast. **Still open of W-129 (30):** the advice back on the live screen.

## Round 18 — the advice back on the live screen, drawn and built (W-129 (30), Q-433), 10 Dec
**His word:** «yc go on» with no question open — the order's next step (handoff «READ FIRST»).
**Step: open** (where an advice stands is a look no ID settles). **Reading list, read:** BACKLOG W-129 whole,
W-54, W-34, W-161; this proposal Round 16, 17; `product.md`, `model.md`, `patterns.md`, `visual.md`,
`domains/training.md`, design.md, the delta, whole; `Gym.tsx` at 325287a1 (2 Dec) against today's, `GymDone.tsx`,
`FinishSheet.tsx`, `gym-control.ts` `lowestAdvice`, `present.ts` `contextFacts` · `restSourceText`, kit `LiveRun.tsx`
`LiveHead` · `LiveSteps`, `InfoTile.tsx`, `About.tsx`; memory options-as-css-over-real-markup,
combined-looks-not-split-questions.
**Lines it rests on:** his 7 Dec «Non vengono piu dati consigli e autoconpletamenti dato il contesto live della
sessione, tipo durata delle pause o volume e numero delle rep ecc / O esercizi da aggiungere...»; PAT-63 «Under the
voto's row, one tile: the criterion that lost most points and what to do about it, with «?» small at its end»
(Q-121 (a)); MOD-52 «Never more than one per box»; TR-26 «One line «Prima: …» beside, no number changed»; TR-34
«only in the summary and the scheda, never during sets» and round 3's «the week's «da aggiungere» only once the
session is over» — the two lines his 7 Dec words change; PAT-63 round K «a tap on the number opens its «cos'è»
(PAT-112, the kit `AboutTile`) under the tiles».
**What he does** (his (15), (30)): in a pausa he looks for what to do next and how it is going. The numbers fill
themselves already (the reps' forecast, Q-429 (a); the pausa's own length, TR-10); what left the live screen on 5 Dec
is the one sentence. So the round asks only **where the one advice stands**; its content is the 2 Dec rule
(`lowestAdvice`), with «prima» before the first serie.
**Measured first** (local gym, his 10 Dec export, the test Push, 360 × 649, `LIFEOS/review/2026-12-10/round18/now.mjs`,
`open.mjs`): head 44, chips 44, card 321 (bars 165), foot 206 — no free row; the open voto 310 px (fan 150 + rows),
the card under it 12 px.
**Options** (one tile, the «cos'è» tile's look — kit `InfoTile` `explain`; hidden markup in three places, `options.css`
`html[data-r18]`): (a) under the open voto; (b) above the key, in the «cos'è» tile's place, gone while a serie runs
(Claude's pick: the only one in view without a tap, in a place and a look he approved); (c) at the top of the card's
second view. **Q-433.**
**His word, 10 Dec** (on the round's page, verbatim, whole): «yc, fix the weaknesses» → **Q-433 (b)**.
**Step: decided.** **Places:** kit `LiveSteps` in the live gym, the gallery «dal vivo». Removes: nothing (the drafts of
(a) and (c) taken out). Keeps: every tile, the key, the «cos'è» tile (it takes the advice's place while open).
**Built:** `gym-control.ts` `liveAdvice` (before the first serie «prima»: what was logged before, the low ones first;
then the voto's lowest criterion and what to do, or «da aggiungere»; none while a serie or its setup runs); kit
`LiveSteps` `advice` (`.k-liveadvice`, the explained tile, its «?» to «Come valutiamo»); `Gym.tsx`. Tests cite Q-433,
W-129 (30), MOD-52, TR-34.
**The weak points, fixed:** (1) the bars lose 55 px while it shows (165 → 110) — no tile when there is nothing to
say (nothing lost, nothing to add: the old «niente perso finora» is not drawn live), so the bars give room only to
an advice; (2) the open voto left the card 12 px — the fan is 46 px in the gym (round K's «opens it below, small
(skyline 46 px)», lost when the voto got its fan), the advice leaves while the voto is open, and the card keeps
109 px, the bars whole (97); (5) the states not seen — a sessione just started (a second local test sessione, Pull):
«prima · sonno 6 h 30 · kcal nelle 24 h 2.170 · carbo nelle 3 h 22,2 g · creatina ≈ 100 %», cut at its end at 360
and 320 (a tap shows it whole, 65 px); there the foot has four rows and the time chart was cut by the card — with a
fourth row and the advice the chart leaves (bars 162, whole). (3) was (c)'s. (4) TR-34 changed by his later words
(delta).
**Against the round's photo** (`round18/approved/` · `round18/build/`, PIL, pixels over 4): b at 360, b at 320, b with
a «cos'è» open — 0 pixels off. **Measured** (`build/build.mjs`, `prima2.mjs`, 360 and 320): the advice's line never
cut on the test Push; no page scroll; a serie running: no advice, bars 219. `ui-check` 390 and 320: one more target
under 44 px wide, the tile's «?» (40 × 49) — the explained tile's own, the same in every «cos'è» (W-150's study).
Gallery photos: only «dal vivo» changed (390, 320).
**Critic:** (1) «prima» is words in a tile, not the facts' own tiles (`GymDone` draws them as `FactRow`): one advice,
one look — named for (24), the one look; (2) the voto's «recuperi» still reads ± 30 % of the planned pausa
(`score.ts`), not TR-63's band (delta TR-50, not built): the advice's words are true to the code; (3) the fan at
46 px is small — its rows under it say every criterion; undo: one rule in kit.css (`.k-livevotoopen .k-voto-fan`);
(4) **not seen:** «da aggiungere» on the screen (tests only), his phone, the line rolling (the photos run with
reduced motion). **Still open of W-129:** (27)'s sign, (24).
**Seen again after `GymFoot` moved to `GymK.tsx`** (10 Dec, `build/build.mjs`, `prima2.mjs`, 360 and 320, PIL): the
three approved photos 0 pixels off; «about» at 320, the voto at 360, a serie running and «prima» (cut and whole) equal
to the photos before the move; the voto's photo at 320 was older than the fan's rule — retaken, the fan 46 px, the
bars whole. The round's page now shows the build.

## Round 19 — a sign that the reps tile follows the side, drawn (W-129 (27), TR-13), 10 Dec
**His word:** «yc go on» with no question open — the order's next step (handoff «READ FIRST»: «(27) a sign that the
reps tile follows the side»). **Step: open** (a look no ID settles). **Reading list, read:** BACKLOG W-129 whole
(with W-54, W-34); this proposal Round 12, 13; `product.md`, `model.md`, `patterns.md`, `visual.md`,
`domains/training.md`, design.md, whole; `gym-control.ts` `sideStage`, `gym-tiles.ts` `usePairSteps`, `GymK.tsx`
`footSteps`, kit `LiveRun.tsx` `LiveSteps`, kit.css «the foot» and «one side at a time»; memory
options-as-css-over-real-markup, combined-looks-not-split-questions.
**Lines it rests on:** his 7 Dec «gli es asimmetrici non sembra che si possano fare rep in numero diverso»; W-129
«Checked 10 Dec» «the reps tile follows the side, with no sign that it does» and «Read on his 10 Dec export» «sx · dx
13 · 13, 10 · 10 and 10 · 9… what stays of it is that nothing on the tile says it follows the side»; Round 12's critic
(1) «nothing on the tile says it is dx's now… left so (W-115)»; PAT-63 round K «the foot: one-line tiles»; W-115 «no
word in the tile»; VIS-20 «never colour alone: also a mark, word or shape»; VIS-101 «a new fact takes a free
separable channel»; PRD-30; design.md 3 (choices on one piece are one question of whole looks, W-161).
**What he does:** between his two taps he lowers dx's reps on the tile — if he knows the tile is dx's now. Today the
same tile, the same drawing, the same number before and after the first tap; a done pair lit is two equal tiles told
apart only by their order.
**Places:** kit `LiveSteps`, a count's tile (reps, or seconds a tempo) — the serie of now on an esercizio a side at a
time (sx to his first tap, dx from the change on), and a done pair lit (two tiles, sx · dx); the same piece on the
day's box (`LiveCard`, Q-422 (a)). Removes: nothing. Keeps: the tile's size, drawing and number, the two taps, the
bar's halves.
**Built as data, no look** (the draft): `gym-k.ts` `stepSide`; `footSteps` hands it; kit `LiveStep` `side` → the
tile's class `sx` · `dx`, with no rule in kit.css. Tests cite TR-13, W-129 (27).
**Options** (each a whole look, one CSS file over the real tile, `LIFEOS/review/2026-12-10/round19/options.css`
`html[data-r19]`; photos `shoot.mjs`, 360 and 320, three states: sx before the serie, dx in the change, a done pair
lit): (a) **the tile's half lit**, sx left · dx right, the bar's two halves' own grammar (position) — Claude's pick:
the biggest sign, it jumps sides at his tap, no word; (b) an edge on the side, 5 px; (c) a small pair beside the
number, the side's half full — the bar in small; (d) the letters «sx» · «dx» in the tile's corner — changes W-115 for
this tile. **Q-434** (BACKLOG).
**Measured** (`shoot.mjs`): the tiles 161 × 48 at 360 and 141 × 48 at 320 in every option — no size moved; the reps
tile carries `sx` before the serie, `dx` in the change; the lit pair `sx` then `dx`.
**Critic (each with what is done):** (1) (a)'s lit half lies under «−» or «+» and may read as a pressed key — the
round key keeps its own ground; (c) is the same idea without it: his eye, in Q-434; (2) (b) is easy to miss, and a
missing sign is why he did not find the feature — not the pick; (3) (c) at 320 touches the faint drawing — built, the
drawing moves 8 px on these tiles; (4) (d) puts a word in a tile against W-115 — named as an option, never built
silently; (5) the sign shows in every pausa of such an esercizio, before any tap — kept: it says what the first tap
saves; (6) sx is whichever side he does first: the key says «lato 1 · lato 2», the store says left · right — not
changed here, named; (7) **not seen:** an esercizio a tempo a side at a time, the day's box with a lit pair, his
phone. **Still open of W-129:** (24).
**His word, 10 Dec** (on the round's page, verbatim, whole): «yc fix the weakenesses» → **Q-434 (a)**, and each weak
point fixed, not only named.
**Step: decided.** **Places:** kit `LiveSteps`, a count's tile with a side — the live gym's foot (the serie of now, a
done pair lit), the gallery «dal vivo». Removes: nothing. Keeps: the tile's size, drawing, number, its − and +.
**Built:** kit.css «the foot» — `.k-livestep.sx` · `.dx` lit on its half (the round's rule, unchanged); `i18n/about.ts`
`serie:side`, the «cos'è» of a side's count (`footSteps`); the gallery's «dal vivo» with a lit pair (photos 390, 320).
**The weak points, fixed:** (1) the lit half under «−» or «+» read as a pressed key — the two keys of such a tile have
one opaque ground, the same on both halves (measured: equal computed colour, every state, 360 and 320); (5), (6) the
sign with no word — a tap on the number says it: «Le ripetizioni di un lato solo. La metà accesa dice quale: a
sinistra il primo lato, a destra il secondo», the key's own words («lato 1 · lato 2»), never «sx · dx» on the
screen; (2), (3), (4) were (b)'s, (c)'s, (d)'s.
**Against the round's photo** (`round19/approved/` · `round19/build/`, PIL, pixels over 4, the lit pair, 360 and 320):
the two tiles' faces 0 pixels off; the foot differs only by the keys' ground (fix 1) and the key's clock.
**Measured** (`build/build.mjs`): the tile 161 × 48 at 360, 141 × 48 at 320, `sx` before the serie and in lato 1, `dx`
from the change on, a lit pair `sx` · `dx`. Playwright whole: 18 passed; gallery photos: only «dal vivo» changed
(taller by the pair's foot; 22 other rewritten photos were noise, restored).
**Critic:** (1) the lit half is a ground under a faint drawing — at 12 % the dim half is near the page's own tiles:
kept, the seam says the tile is one; undo: the three rules in kit.css; (2) **not seen:** an esercizio a tempo a side
at a time (a test only: `stepSide("dur", …)`), a lit pair on the day's box (no finished local sessione has one; the
same kit piece), his phone. **Still open of W-129:** (24).

## Round 20 — one look for a sessione and an esercizio: the day and the Elenco, drawn (W-129 (24)), 10 Dec
**His word:** «yc go on» with no question open — the order's next step (handoff «READ FIRST»: (24) the one look).
**Step: open** (the cube replaced in two places is a look he has not seen). **Reading list, read:** BACKLOG W-129 whole
(with W-54, W-34, W-161), Q-422; this proposal Round 15–19; `product.md`, `model.md`, `patterns.md`, `visual.md`,
`domains/training.md`, design.md, whole; `features/day/serie-fix.ts`, `EntryRow.tsx`, `oggi/day-page.tsx`;
`session-score.ts` `readSessionViews` · `drawnAsCube` · `drawnAsScheda` · `serieOf`; `GymK.tsx` `gymCard`, `gym-k.ts`
`liveChips` · `restPlan`; `library/exercise-box.tsx`, `elenco/shelves.tsx` `Routines`, `exercise-view.ts`;
`box/plan.ts` `HANDS` · `odd`, `engines/view/box.ts`, `orca/attributes.md` ATT-45, ATT-111, ATT-112, ATT-146; kit
`PlanBox` `LiveGround`, `LiveCard`; `round16/whole.mjs`; memory options-as-css, combined-looks, read-on-open-stamp.
**Lines it rests on:** his 7 Dec «Uniformare le visualizzazioni delle voci delle sessioni e esercizi nell elenco» and
«Andrebbe tutto conformato sia nella sessione live, sia nella timeline, sia nell elenco. Sia per esercizi che per
sessioni»; his 6 Dec «riutilizzare gli stessi elementi grafici… identici» → Q-422 (a) «one look for a sessione, live or
done»; PAT-30 «One piece per type… a second fails the guard»; PRD-53; design.md 3 («Dropping, replacing or redrawing…
is a question to him, with options built from the real pieces»).
**Found** (each place opened, its kit classes listed: `LIFEOS/review/2026-12-10/round20/now.mjs`, `day.mjs`): one
sessione, five looks — the live gym and the day's fatto box: the gym's pieces; the day's box in corso or just begun:
the old `Cube` (the gate `i.status === "done"` in `day-page.tsx`); the Elenco's esercizio: the old `Cube` cut to it;
the Elenco's scheda: its esercizi's names (`words`), no sessione, no voto.
**Places:** the day's sessione box in corso and just begun; the Elenco's esercizio box; the Elenco's scheda box. The
live gym and the day's fatto box: not touched. Removes: the `Cube` from those three (its «Per esercizio» cut, the
tonnage line, the record's line, the names' legend; in an esercizio's box the word «di solito» for the dashed serie),
`ExerciseView` `cube` · `start` · `trend`. Keeps: an esercizio's sessioni row, voto, values, actions, halves; a
scheda's row shut.
**Built as a draft (branch `gym-round20`, the PR a draft until his word):** `day-page.tsx` hands `serie` and `pauses`
for every drawn sessione; `features/training/ground.ts` `readGround` · `useReadGround` · `groundChips` (the gym's own
`gymCard`, `liveChips`, `restPlan`, read only; the day's `serie-fix.ts` uses `groundChips`); kit `LiveGround.chips`
optional (one part: no chips); `exercise-view.ts` returns `ground`; `core/training/log.ts` `readRoutineSessions`,
`routine-view.ts`, `library/routine-box.tsx` `RoutinePlanBox`, `library/picked-view.ts` `usePickedView` (the read on
open, one hook for both boxes); `box/plan.ts`: a scheda hands its ground under `exercises` (ATT-45) and its sessioni
under `uses`; ATT-112 to level 1. Tests cite W-129 (24).
**Options:** (a) as drawn (Claude's pick: the only one where the three places are one piece, his words whole); (b) a
scheda's box opens on its next plan; (c) the day only. **Q-435** (BACKLOG).
**Measured** (`measure.mjs`, 360 and 320, eight boxes: three esercizi, two schede, the day fatto · in corso · just
begun): no `k-cube` in any; no bar, key or chart outside its card; ground 294 wide at 360 in the Elenco, 266 on the
day. `whole.mjs` on the day's card, his 9 Dec Push: of Round 16's seven, two are the card's own — the time chart's
tiles 4 px apart against the card's 6, its three line keys 7 px off the legend's three; the others are the page's
(«known»). Measured on the live gym: the same, there before this round.
**Critic (each with what is done):** (1) a scheda's box shows a done sessione, not its next plan — option (b); (2) an
esercizio's first bar in the Elenco is the change of esercizio of that sessione — kept, the day's same fact; (3) a
sessione in corso is now changed serie by serie on the day too — kept, the gym's own save; (4) the card's 4 · 6 px and
the 7 px column — fixed with the build (6 px in the card: a 2 px move on an approved piece, shown first); (5)
«Allenati» on Corpo is an old row with loose text — W-122's table, not here. **Not seen:** an esercizio a side at a
time in the Elenco, his phone.
**His word, 10 Dec** (on the round's page, verbatim, whole): «yc fic the weaknesses» → **Q-435 (a)**, each weak point
fixed, not only named.
### Round 20, built (Q-435 (a)), 10 Dec
**Step: decided.** **Places:** as above, and the gym's start rows («Allenati» on Corpo, «Da una scheda» on
`/palestra`). Removes: nothing more. **The weak points, fixed:** (1) a scheda's box showed only done sessioni — its
row starts with «La prossima»: the voce the scheda would start today, never written (`routine-next.ts`
`nextSession`), read by the same `readSessionViews` (`drawnAsScheda`), every serie hatched; a scheda never done opens
on it; (2) an esercizio's first bar was the sessione's change of esercizio — none in its own box (`readGround`: one
part, no `change`); (3) a sessione in corso was changed on the day while the gym holds it — read only there
(`EntryRow` hands the serie's actions to a fatto one alone; `useSessionGround` without them is `readGround`); (4) the
card's seams — 6 px in the time chart too (kit.css `.k-liveviews .k-trend`, `> .k-chead`): its first line key starts
where its chart does (50 px, was 48); the bars give 2 px; (5) the start rows' loose line «n esercizi · n volte in 90
giorni · inizia adesso» — the scheda's uses as the row's value («22 volte»), the Elenco's own shut row.
**Measured** (`round20/build/build.mjs`, 360 and 320, eight boxes): no `k-cube`; nothing outside its card; an
esercizio's box 6 bars and 5 pauses (was 6); the chart's key 0 px off its chart; a done bar tapped: 3 tiles on a
fatto sessione, 0 on one in corso; a scheda's row «La prossima | Gio 10 | Lun 7». **Seen:** an esercizio a side at a
time in the Elenco (Cable lateral raise, 9 Dec: its bars' two halves, 10 · 9 on the third). `ui-check` 390 and 320 on
the Elenco's two lists and `/palestra`: 4 targets under 44 px, as before.
**Against the approved photos:** the live gym and the day's fatto box differ from rounds 16–19 by fix (4) alone (2 px).
**Gallery:** no photo changed — «dal vivo»'s card has no time chart (39 rewritten by the run, all noise, restored).
**Critic:** (1) the gallery does not hold the card with its time chart, so CI cannot see fix (4) — named, a sample
for it is the next kit change's; (2) «Allenati» on Corpo **not seen** (a local test sessione runs, the section hides):
the same row seen on `/palestra`; (3) «La prossima» is today's proposal: it moves when a sessione is done; (4) the
old `Cube` stays as the day's fallback (a sessione whose serie cannot be read) and in the gallery; (5) his phone.

### His 11 Dec — «yc», and a standard beside his usual (W-162)
His words whole in BACKLOG W-162 («Vorrei un qualche indice standard… vanno valutate anche in base allo
storico, ma anche rispetto agli standard»). Here: Q-443 (a) and Q-442 (a) built (delta TR-21 round 2,
TR-63), Q-444 (a) not now; the pace's fixed band is Q-445; the rule for every voto is Q-446 (MOD-43).

## Round 21 — the pausa's end when the app is hidden: a push (W-132, Q-555 (a)), 16 Dec

His words (W-132, 5 Dec): «quando metto in background l'app, le cose sonore del timer non si sentono»;
16 Dec: «se sto in una altra app, il suono del timer non viene riprodotto» (the third time: built
ahead of the order). Q-555 (a), his «yc» of 16 Dec: «a real notification from the server … push keys
(a new secret on Vercel) and a timed send». Q-554 (a) took the silent sound away the same day.

**The plan (cheap choices, decided here):**
- **No table, no migration.** The phone holds its push subscription; each rest sends it with the wait
  (`POST /api/pausa {sub, inMs, endAt}`, the session's owner only). The server answers at once and,
  after (`next/server` `after`), waits `inMs` and sends one push (`web-push`, TTL 60 s, high urgency).
  `inMs` is the phone's own count, so the two clocks never need to agree. At most 290 s (the
  function's 300 s); a longer pausa has no push and is told on return, as today.
- **The service worker decides to ring** (`public/sw.js`): the page keeps the running rest's end and
  whether it is on screen in a small cache entry; a push whose end is not the current one (the next
  set started, − / + moved it) or that comes while the page is on screen is shown silent and closed
  at once (a push must show a notification); otherwise «Pausa finita» with sound and buzz; a tap
  opens the gym.
- **The keys:** a VAPID pair made on his PC into `~/.config/lifeos/vapid.json`; the public half is
  public by design and lives in the code (`push-key.ts`); the private half is one Vercel variable,
  `VAPID_PRIVATE_KEY`, added by him (the CLI is not on this PC). Without it the route does nothing.
- **Asked once:** the phone's «Consenti notifiche» comes at his first tap in a live sessione.
- Only to the known push services' hosts (FCM, Mozilla, Apple, Windows): the route never posts to
  any other address.
**Tried:** by him at the gym — in another app and with the screen off; the pausa moved with − / +;
the next set started early (no ring).
