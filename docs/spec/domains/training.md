# lifeos — domain: training (gym, attività)

Status: **phase 2b, 2026-11-06**, under `product.md`, `model.md`, `patterns.md` (PROD-44,
ADR-0061). Only what is specific to training: rules, formulas, thresholds; everything
horizontal is cited. Specialisation: `core/training`, `core/engines/training` (MOD §8).
Ledger fold: `audit-2026-11/fold-training.md`. Sources: **E6** `v2/engines.md` · **tr**
`v2/dossiers/training.md` · **se** `session.md` · **act** `activity.md` · **n/c/x**
`audit-2026-11/needs.md` (his decisions, PROD-40). Paths under `src/`; «Today» = 6 Nov.

## 1. Session structure
- **TR-01** A **session** (entry, interval) holds its exercises in the order actually done
  (position rewritten on reorder), each holding **set**. A set: reps, load, RIR
  (optional), warm-up, side (sx/dx for a one-side exercise), start, end, confirmed. The
  exercise's **type** sets what a set asks: **carico** (reps × kg, «totale» or «per manubrio», TR-02) ·
  **corpo libero** (reps; a kg typed is its **zavorra**, added weight, Q-348 (a)) · **a tempo** (seconds, the clock
  fills them; Q-349 (a)) · **cardio** (one bout: duration, distanza, velocità, pendenza). «Un lato alla volta»
  makes a set two sides (TR-13); a warm-up is a set marked so (TR-03).
  [TRAIN-27, kinds «Training and movement», se §4, MOD-01] — Today: built, but the gym opens any
  exercise with a tap on its chip (W-129 (32)) and writes no position, and no screen calls
  `reorderExercises`: the order done is read from the sets' clock (TR-20); «a tempo» is no choice of an exercise's
  type yet, and a zavorra is a load as any other (Q-444 (a), not now: none on his export).
- **TR-02** Loads are typed as lifted: «totale», «per manubrio» (× 2 shown), «per lato»; the
  stored load is always the total, with the text as typed and a «circa» flag. Load step:
  2,5 kg from 20 kg, else 1 kg. Dumbbells step by the rack's next pair: his own rack where he typed it
  (Settings «Manubri», kg each, `settings.prefs.rack`; Q-361 (a): the next dumbbell he has, up and down, beyond the list
  its last gap), else 1 kg a dumbbell under 10 kg, 2 kg from 10 kg (the total moves by twice that). An exercise's own «Salto di carico»
  wins; else dumbbells as above; else the step his own working loads show (the smallest gap
  between three or more distinct loads, 0,5–10 kg; his 25 Nov «yes, as many other types of
  exercises», `learnStep`); else by its equipment: dumbbells as above, machine 5 kg, cables 2,5 kg, anything else the
  default (`target.md` §7.4, his «ap yc» of 17 Nov). Its «Lati»: insieme · un lato alla volta
  (TR-13) · insieme with the load typed per side. [TRAIN-19, TRAIN-27, TRAIN-31, E6]
  — Today: built (`schema/facts.ts` `loadEntry`, `equipment.ts` `stepFor`, `rackStep`, `sidesOf`); «carico
  per lato» not yet read by the gym's set form.
- **TR-03** **Warm-ups are generated**, skippable. An
  exercise he did at least four times gets a ramp only when he did one in at least half of
  its last four times. An exercise with fewer past times: a ramp when no exercise done
  before it today had its primary muscle group as primary, and its first work load ≥ 2 ×
  the load step; once he did it four times his habit decides alone, wherever the exercise
  comes in the session (`rampHabit`). **The loads follow the work load** (Q-634 (a), 22 Dec):
  fixed shares of the first work load by the ramp's length — 1: 5/6 (the approach set) · 2: 1/2,
  5/6 · 3: 1/2, 2/3, 5/6 (50, 67, 83 %; from a half to five sixths evenly) — to the nearest load
  he has (the step, or his rack's pair), a tie down; never 0, never the work load, never twice the
  same. No study sets the shares: they are his ramp before it drifted. Never learnt: most past
  warm-ups are the app's own proposal, so a learnt load taught itself and stayed still. How many
  and the reps are his own when ≥ 5 past ramps of the same length exist, pooled from every
  exercise (Q-347 (a), now for these alone; median reps per step), else two, × 8 and × 3. The «serie di
  avvicinamento» follows the same test of his last four times. **He grows or shrinks the
  ramp one warm-up at a time** («+ Riscaldamento» · «− Riscaldamento», 0 to 3, never under
  the ones done; his 29 Nov, §10: «l'aggiunta del riscaldamento deve essere graduale»;
  Q-112 (a)): the ramp of n sets has his own reps of that length when ≥ 5 exist, else
  1: × 3 · 2: × 8, × 3 · 3: × 8, × 5, × 3. No «Senza
  riscaldamento», no chip that marks a set a warm-up. [Q-103 (a); on his export a
  ramp was asked on 124 exercises and done on 42; with this rule on 47, done on 31; Q-112, W-210]
  — Today: built (`engines/training/warmups.ts` `rampsByLength`, `defaultRamp`, `learnRamp`, `rampSets`).
- **TR-04** Warm-up sets never count in volume, progress, records, score or working rests.
  [TRAIN-29, TRAIN-04] — Today: built.
- **TR-05** An exercise with no set at «Finisci» is skipped. Order changes stay in the session;
  they reach the routine only through the end sheet's «Aggiorna con oggi» (then «Aggiornata»; PAT-22), not offered
  with no set done. [TRAIN-08, se §9.4] — Today: built. **The end sheet is all tiles on one grid** (W-207, the user's
  27 Dec: «troppo testo fuori tile, cose non allineate»): the counts, «Saltati», «Muscoli · serie 10–20 in 7 giorni»
  with «+N». A script of its own, asked for once the gym is drawn; not fetched, the bare question ends the session.
  **A scheda is made and changed in its own box in the Library** (W-42, the user, 26 Dec: «Un'unica via di
  visualizzazione, mostri quella già completa, semplicemente vuota»): «+» with a name typed makes it
  and opens that box, empty; no window, no first exercise asked. Its days stand first under the title
  (kit `Time`, W-219), past, planned and to come, with no cut; a day tapped opens with its keys, and its
  session is drawn below. A session done is reached from its day, «Vai al giorno». Then its exercises,
  always in view: «Aggiungi un esercizio» at the head (PAT-109), then a line an exercise, its place typed
  to move it, the door to its box, swiped off. Each change is sent alone and made on what the
  scheda holds then, one at a time, so two at once lose none; the sessions done never change.
  With no exercise it is only in the Library: the gym, the day and the add do not offer it (as a
  pasto with no food, W-244), and it shows no session and no score. — Today: built
  (`changeRoutineExercise`, `RoutinePlanBox`, `RoutineExercises.tsx`).
- **TR-06** Times: rest = next start − previous end, derived, never typed; only the planned
  rest is stored. Active minutes = first start → last end. An unknown time is a gap, never
  invented (PRD-22); editing one time moves the following ones as a chain. [TRAIN-14,
  TRAIN-17, TRAIN-26, TRAIN-34] — Today: partial (derived rests built; chain edit not built).
- **TR-07** The gym timer (a PAT-63 instance) has two
  states while it runs, **set** and **pausa**, between prima and finita (⇄ Riprendi); one
  primary per state («Serie fatta» · the next set's tile). The next set starts at his tap on the
  key, then the setup runs (TR-62); a tap on a bar only lights its set (W-129 (4)).
  Rebuilt from saved instants on every load; the next set's numbers as typed and the ramp's length stay on the phone, by
  session, until that set is saved, here or on another device, or the session ends (`use-typed.ts`). A set whose save has not landed
  waits there too, drawn done, with its own times, sides and exercise: it is sent again before the next one, on opening
  and when the network is back, the oldest first, and never stops the next set; «Finisci» sends them first (ADR-0070,
  `use-sent.ts`). A set is known by its id, never by its place: what is changed on one that waits, its RIR too, is drawn
  over the page's row and sent after it; one stored and taken off since is not stored again (`wasStored`, the list of
  changes), and a new one goes after the last there, another device's of the same moment too (`addNew`); landed on an
  exercise its session's «Finisci» skipped, it makes it done (`countsNow`). A number refused takes no other with it. One
  write of a set at a time on the phone, its other tabs' too, so the last tap wins (`inTurn`, Web Locks).
  Each write on a stored set also says its place in its phone's own order, so a late request of a closed tab never goes over a newer number (`training/order.ts`);
  between two phones the last to arrive wins. A save comes wholly before «Finisci» and «Cambia», or wholly after. A set put back says its place too, so its late «Togli»
  is refused; one changed from Oggi says its id and its place. A session deleted leaves its waiting sets on the phone:
  given back by the Cestino, they are sent when its page opens. While one waits its exercise is neither changed nor
  taken out; if another device did it, «Finisci» asks whether to take the set off. The set that runs stops when its
  exercise is taken out: it is never another's. **A past set** (a tap on its bar, ACT-13)
  is changed in place with its times kept, or taken («Togli», with «Annulla»); one more is the next set. «Rifai» is
  gone (his W-129 (5), over Q-120 (a): «Ha senso solo eliminarla oppure modificarla»). At rest − / +
  act on the next set (Q-116 (a)). [Q-101 (a); Q-116] — Today: built (`Gym.tsx`, `gym-keys.ts` `gymVerbs`). **The pausa's length
  is his** (his §20, Q-123 (a)): shown after the key and stepped 15 s a tap (15 s to 10
  min); it is the exercise's own rest (`restS`, kept for it from then on), and the pausa
  that runs follows when it is that exercise's. The strip's
  time left: each working set to do at his own seconds a rep, the pausa after it, the
  change between exercises (`secondsLeft`; warm-ups not counted).
- **TR-62** **The setup before a set** [Q-140 (a), Q-351 (a); his W-105, 5 Dec, over Q-355 (a): «quando finisce la pausa
  premo parti e c'è qualche secondo iniziale per settarmi… che in realtà mi conta anche alla fine della serie»]: WHEN the
  pausa is over THEN the key says «Parti»; WHEN he taps it THEN the exercise's setup counts down (its own seconds, 5 where
  he set none), one buzz «via», and the set's clock starts there: its stored seconds are the reps alone. WHEN he taps
  «Serie fatta» THEN the stored end is the tap minus the same seconds, never before its start. Its − / + is beside the
  pausa's in every state, kept for that exercise. Between two sides the same (TR-13). — Today: built (`gym-control.ts`
  `setupEnd`, `setEnd`, `setupTile`).

## 2. Rests and auto mode
- **TR-10** **Planned rest** of a working set: a rest set on the exercise wins; else his
  median of the measured gaps between its working sets (≥ 5, gaps < 20 min, not between the
  two sides), clamped to a floor of 60 s and a cap of 180 s (compound) or 120 s (others);
  else the role's default: heavy compound (≤ 6 reps or ≥ 85 % e1RM) 120 s, other compound
  90 s, isolation and core 60 s. Shown with its source («tua media 78 s»). [TRAIN-03,
  TRAIN-14, TRAIN-05, tr §5.4, E6; ACSM 2009, Schoenfeld 2016, Singer 2024] — Today: built
  (`rests.ts` `learntRest`), by the reps; the 85 % e1RM half is written, no caller gives it.
- **TR-11** **Adaptive:** +30 s (up to the cap) when reps fall across sets at the top load by
  ≥ 2 **and** ≥ his usual fall + 2 (the median of his sessions) in 2 of the last 3 sessions — a
  session worse than usual, never his normal 10 · 9 · 8 (Q-48 (a1), 25 Nov: it fired every
  session and his learnt rest climbed 79 → 124 s); −15 s (not below 60 s) when they never fell in the last 3 and
  the last set's RIR was ≥ 2. Proposed, shown with the change. [TRAIN-03, TRAIN-11, tr §5.4]
  — Today: built (`adaptRest`).
- **TR-12** After a warm-up set, the first work set's too: his median rest after warm-ups (≥ 5), else 60 s, within
  60–120 s [Q-353 (a): the studies used 60–120 s]. Between exercises: his median transition (≥ 5), else 90 s.
  [se §5.1, TRAIN-05] — Today: built (`rests.ts` `WARMUP_REST`).
- **TR-13** **One side at a time** [Q-141 (a), Q-350 (a)]: a set is two rows, sx then dx, at consecutive positions, one
  load, each side its own clock, read as one set by volume, score, records and the cube (its reps the lower of the two;
  its RIR one for the pair). WHEN he taps «Serie fatta» THEN sx ends, the setup runs (TR-62), dx's clock starts; a second
  tap ends the set. The reps tile follows the side — sx's until the first tap, dx's after it from the same number (Q-420
  (a)) — lit on that side's half, no word (Q-434 (a)). A done pair lit has two reps tiles, sx and dx, each changed by
  itself (Q-421 (a)). After the pair, the planned rest minus the other side's set time, at least 30 s. The bar is two
  halves, sx · dx, each in its judged colour; one number when equal, one in each half when they differ (Q-419 (a)); the
  day's narrow cube keeps one column. [TRAIN-05, TRAIN-31, TRAIN-32, tr §5.4] — Today: built (`unilateralRests`,
  `sides.ts` `pairSides`, `core/training/side.ts` `changeSide`, `gym-k.ts` `halvesOf`). A reload between the two
  taps goes on with dx, sx kept on the phone (`gym-parts.ts`; the twin of gym-5).
- **TR-63** **The verdict of a pausa and of a set's pace** [Q-352 (a), Q-354 (a); Singer 2024, Schoenfeld 2015, Enes 2025; ACSM
  2026 gives no number for a rest]. A measured working rest is **corta** under 60 s, **nella fascia** 60 s – 3 min,
  **lunga** over (its time, never an error): one band for every exercise. A set is **lenta** over 10 s a rep, **troppo
  veloce** under 0,5 s whatever his usual (Q-445 (a)), **più veloce del solito** under 70 % of his median on that exercise
  (his last 20 inside 0,5–10 s, from 5; per side; Q-442 (a)); slower than usual has no mark. — Today: built
  (`rests.ts` `REST_BAND`, `restVerdict`, `paceVerdict`), the pausa in its colour (`gym-k.ts` `restJudged`); the
  pace's mark is drawn nowhere: its look is not decided.
- **TR-18** A break > 3 × the planned rest and > 10 min is flagged, not counted as a rest.
  [TRAIN-26] — Today: not built.

## 3. Progress (the training parameters of MOD-50)
- **TR-20** **Comparable** (the registry's `comparable` for set): same exercise (another
  machine or variant is another exercise), same **place** — how many of the session's exercises
  with the same main muscle (the first of its `muscleGroups`; a cardio has none) come before
  it, by the first working set's clock, else by the stored position; in the gym those begun and
  those planned before it, and on the exercise he has open only those begun (W-221) [Q-638 (a), 22 Dec, over «first of the session or not», which misses
  a swapped pair late in it] — confirmed working sets only, set k against set k, and
  «similar load» = equal, or one load step (TR-02) apart. The comparable session is the most
  recent one that matches, inside the trend's six weeks (TR-24); WHEN none does THEN the last
  session. The proposal (TR-30, TR-31), so the progressione (TR-50), and «l'ultima volta»
  (TR-22) start from it; no «−x %» for the order (TR-60). [n06, MOD-50, TRAIN-33, W-221;
  `changes/archive/2026-12-22-studies/order.md`] — Today: built (`core/training/place.ts`
  `placesOf`, `comparable`; `advice.ts` `now`, `last`), without «similar load»; an exercise
  opened before one planned earlier takes its real place once its first set is saved.
- **TR-21** **e1RM** = load × (1 + reps / 30) (Epley); RIR **not** added (on ~12 %
  of sets: mixing breaks comparability). A day's «forza stimata» comes from its best set when that has **1–10 reps**
  (Q-356 (a), Q-443 (a); Reynolds 2006, Mayhew 2008); WHEN the best set is longer THEN the day has none, a gap in the
  trend, and its progress is read in reps at the load. One set brought to another load keeps 1–12. Corpo libero: reps;
  a tempo: seconds. Decided, not built: for a whole-body exercise (sbarra, parallele) the load is his nearest weigh-in
  + the zavorra (Q-348 (a); Q-444 (a), not now). [n06, TRAIN-25] — Today: built (`sets.ts` `e1rm`, `dayE1rm`).
- **TR-22** A set's comparison with the last time is
  **drawn, never a sentence and never a %**: on the bars the last time is a
  section at the foot of each set and each pausa, with its number (Q-426 (a), PAT-63), a warm-up beside a warm-up, a
  working set beside that working set (W-129 (26)). With no comparable: nothing. [his §16–§18: the
  tiles «l'ultima volta · record» taken away as a repeat of the cube (PRD-29); §23, C;
  n06, MOD-50] — Today: built (`session-cube.ts` `last`, `gym-k.ts` `serieBars`).
- **TR-23** **Records** per exercise, from confirmed working sets, all time, from its 3rd
  session: «forza stimata» (best e1RM, TR-21), «carico massimo», and «record a 40 kg»
  (most reps at that load); corpo libero: most reps; a tempo: longest. Presunte and «circa»
  loads never set a record. [n06 («record a 40 kg»), MOD-50] — Today: partial (`log.ts` `recordsOf`, shown with
  their day in the exercise's «Andamento»; «circa» loads not left out, a tempo not read).
- **TR-24** **One trend per exercise**: best e1RM per exercise-session in its usual position
  class (others drawn beside, not fitted); 6 weeks, restarted after a gap > 21 days; < 3
  points → «servono 3 sessioni per un andamento» (PAT-55). Least squares; TE = residuals' SD ÷
  mean (≥ 5 points, else 7 %); «stabile» when |change| < 2 × TE / √n, else «in crescita» /
  «in calo» with %/mese. [TRAIN-04, TRAIN-11, tr §5.2, n06; Hopkins 2000] — Today: partial
  (`trend.ts` fits all positions; no screen gives it the order, dropped by TR-60).
- **TR-64** **Fermo** [Q-358 (a), W-104; no study defines a stall]: WHEN an exercise's best e1RM (TR-21) and its reps at its top
  load have not risen in its last 4 sessions THEN its box shows «fermo da n», with the cause when known (a step over
  10 %, TR-30; a lighter last set, Q-344 (a)). — Today: not built.
- **TR-25** Tonnage is work done, never progress, and never drawn as «Volume» (Q-172 (a)). Volume = working sets per muscle per ISO
  week (indirect sets × 0,5) against the band 10–20. [TRAIN-04, TRAIN-06, TRAIN-16;
  Schoenfeld 2017, Pelland 2024] — Today: built (`session.ts` `weekVolume`: the gym's card, the end of the session and «da aggiungere», one count;
  a planned set counts as it will once done).
- **TR-26** **Context** (MOD-53, MOD-60 windows): night ended ≤ 18 h before; kcal 24 h and
  carbs 3 h before (a meal with no time counts at noon of its day, as FD-60; his §241 (a)); coffees 3 h before; creatine days ≥ 3 g in 28 (or stores); readiness 1–5 if
  typed; «oggi 3°, di solito 1°»; rest vs planned. One line «Prima: …» beside, no number
  changed — kept by his «yc» on Q-346 (a), 4 Dec: each effect is at most one rep (sleep
  restriction −2,9 % strength, Craven 2022; caffeine +0,2 SD, Grgic 2018), inside his own
  spread of one rep from one time to the next (sd 1,2 on 624 set); the study's number
  beside its tile is drawn in the gym's round (W-103), not before. [TRAIN-31, TRAIN-15, c02, tr §4; Grgic 2018, ISSN 2017, Craven 2022] — Today:
  partial (`context.ts` built; `orderNote` adds «−3 % atteso», to remove).

## 4. Advice (the training parameters of MOD-51 and MOD-52)
- **TR-30** **Proposal** for an exercise (MOD-51):
  double progression on its movement pattern's guide (`GUIDES`). **The load goes up one
  step** when every working set of his last session was at one load and reached the top of
  the range — lighter sets at the end after two or more heavier ones (a back-off) do not count:
  the heavier go up, each lighter set stays as he did it (Q-344 (a), 4 Dec; his chest press
  held at 60 kg since 23 Sep by its 55 × 9 last set); then back to the bottom: the **last** set aims at the bottom (TR-31's drop puts
  the first higher, never over the top); the same after a step down (TR-32), so no set is
  proposed under the range. A guide that moves by reps (leg raise) moves by load once he adds some.
  **Else the load stays** and TR-31 gives the sets. A tempo and
  cardio +10 %. No pattern: last sets; nothing: 3 × 10. [TRAIN-25, TRAIN-29, E6; ACSM 2009;
  Q-103 (a): by replay the rule before (first set at the top, none under the range, twice)
  asked more load on 18 exercises and he took it on 5; this one on 8, taken on 5]
  — Today: built (`progression.ts` `nextTarget`).
  **The step too big** [Q-357 (a), W-104; ACSM 2009: +2–10 % a step]: WHEN the next step is over 10 % of the load THEN
  the load stays until every working set reaches the range's top + 3, then only the first set steps up; the box names it
  («il carico sale del 50 %: prima più ripetizioni»). — Today: not built (`nextTarget` steps up at the top).
- **TR-31** **When the load stays, the sets are his
  last time's, set by set**: each with its own load (a set he did lighter stays lighter) and
  its reps — the better of his last two times where that set had the same load, so one bad
  day never lowers the plan — and **one more rep on the weakest set** (the first of the
  lowest) while it is under the top of the range; none after a set too hard (TR-32). When
  the load moves, set i loses his learnt drop × i (median over the last 6 sessions of reps
  lost per set at one load, ≥ 0; bodyweight is one load). Number of sets = the more of the
  last two sessions. [TRAIN-05, tr §5.5; Q-103 (a): on his 29 timed sessions «as done or
  one more» went from 55 % to 64 % of the sets at the proposed load, «two or more over what
  he did» from 29 % to 15 %] — Today: built (`plan.ts` `asLastTime`, `advice.ts`).
- **TR-32** **RIR** is one optional tap on the **last** set (0–4+), never a driver of progress.
  When given, it only gates the proposal: RIR 0 on a working set at the top load **that fell
  under the range** (except the last set of an isolation exercise) → same load; twice in a row
  → one step down. A failure inside the range is the plan working (R-291 (b), 25 Nov: his last
  set at RIR 0 with 11 · 10 · 7 at 60 kg stepped the chest press down to 57,5 for good). Effort band
  for a goal of size: compound 1–3, isolation and core 0–2. The sessione's effort mark reads the same way: RIR 0
  on the last set with its reps inside the range is in the band (Q-553 (a), his 16 Dec «se metto 0 non
  dovrebbe essere meglio?»; 0 is not better, only not marked down). [TRAIN-03, TRAIN-21, n06; Robinson
  2024, Refalo 2023] — Today: built.
  It is asked after **every** working set, and a new set starts on the RIR of the working set before it on the same
  exercise, saved with it; none on the first (Q-365 (a), Q-423 (a)). — Today: built (`use-rir.ts` `carriedRir`).
- **TR-33** A **readiness 1–2** typed at the start (or a night < 6 h): same load, one set fewer,
  said with its reason (MOD-52). [TRAIN-05, TRAIN-03, se §5.3] — Today: partial (readiness
  wired, removes the set without saying why; the night not used).
- **TR-34** **Cosa aggiungere**: a muscle under 10 weekly sets → one of *his* exercises for it,
  in the summary, in the routine and, live, as the advice of now (PAT-63), only when the score has lost nothing and
  never while a set runs (W-129 (30)); over 20 → nothing added. The sheet that ends a session shows those muscles as
  the card's own rows and count (`weekGroups`, PAT-40); the exercise is said by «da aggiungere», for the least trained.
  [TRAIN-08, se §5.4] — Today: built (`missingVolume`, `gym-control.ts` `liveAdvice`, `FinishSheet`).
- **TR-35** Order proposals, never automatic: a tap on another exercise's chip does that one first (W-129
  (32); «Dopo» is gone); «Cambia» (another of his exercises, not begun); superset offered when the
  estimate exceeds the time left. [TRAIN-08, se §5.2] — Today: partial (no time-short offer).
- **TR-36** **Incoherence checks** before saving: load or e1RM ≥ 60 % above the trend →
  «per manubrio o totale?»; reps > 1,5 × (reps to failure at the trend) + 3; tonnage per set
  > 3 × the median of ≥ 2 same-muscle exercises; the same day, routine and sets twice.
  [TRAIN-11, TRAIN-16, TRAIN-19, E6] — Today: not built (`sets.ts` `setFlags` written, not wired).
- **TR-37** **Duration** = Σ reps × s/rep + Σ rests + warm-up rests + (exercises − 1) ×
  transition, each his median (≥ 5) else 3,5 / 90 / 45 / 90 s; «~55 min, finisci alle 8:05»,
  live; ±10 % on 7 of his last 10. [TRAIN-05, TRAIN-30, tr §5.3] — Today: built.

## 5. Cardio and activities
- **TR-40** **A run is a trip «di corsa»** (the
  trip's own kind and mode, BD-43), never a session holding one set: one entry, one
  duration — its span — its km, its route when it has one. With no km it costs the
  run's band over its minutes (TR-41) and gives no steps; the treadmill is one with no
  route and a «pendenza». A gym session may still hold a cardio exercise with a
  timed set. Fatica and heart rate: not now (0 on his export, PRD-02). [Q-104 (a),
  Q-128 (a); his 22 Oct run: 1 min · 1 min · 63 min in three places] — Today: not built
  (a run is still a session of one cardio exercise: `core/training/activity.ts`, logged
  from a route in the add; the old `/aggiungi/attivita`, with no door left, deleted 12 Dec,
  W-122: a past run with no route — his 2 «Tapis roulant» — has no way in yet; BACKLOG W-33).
- **TR-41** Energy (an input to MOD-54): run and walk by the ACSM equations from speed and
  incline (act §3, ±10 %); other modes by the Compendium band per mode (`CARDIO_MET`; unnamed
  4–7 MET), level by RPE ≤ 4 / 5–6 / ≥ 7; net = (MET − 1) × kg × h; lifting set by set
  (`expenditure/training.ts`). [TRAIN-01, act §5; ACSM 11th ed., Ainsworth 2011, Herrmann
  2024] — Today: partial (built; RPE does not pick the level).
- **TR-42** Comparable for an attività (MOD-50): same mode, same trip, RPE within ±1; one
  pace trend over 6 weeks, restarted after 21 days. [TRAIN-01, act §5] — Today: not built.
- **TR-43** Load = RPE × minutes; a week > 1,5 × the 4-week mean → caution «carico doppio
  rispetto al solito» (MOD-52), never a block. [TRAIN-01, act §5; Foster 2001, Nielsen 2014]
  — Today: not built.

## 6. Session score (MOD-43 instance)
- **TR-50** Parts (`session` v2; weights fixed, x10), each graded 0–1, an exercise's grade then the mean:
  **progressione** 30 = the working sets' reps against the proposal, a set at another load brought to it
  (TR-21) · **volume** 25 = working sets done ÷ proposed, full at 90–120 %, 0 half a plan beyond · **sforzo**
  15 = the last set's RIR in the band (TR-32), left out and named without RIR · **recuperi** 10 = the measured
  rests in TR-63's band · **tenuta** 10 = the reps kept at one load, a drop to 20 % full, 0 at 50 % (the app's
  numbers) · **costanza** 10 = the worse of two [Q-631 (a), 22 Dec, over Q-176 (a); MOD-43 «his usual never
  judges alone where a standard exists»]: **the standard**, the share of the last 4 rolling weeks in which
  its main muscle (the first of its `muscleGroups`) was trained, by any exercise but a cardio (ACSM 2026, WHO
  2020: every major muscle, every week); **his rhythm**, the share of those weeks with the exercise against his
  share of the 12 before. WHEN one is not known — a cardio or an exercise with no muscle, a log begun inside
  the 4 weeks; no session in the 12 before — THEN the other alone, and with neither the part is left out and
  named. [TRAIN-06, TRAIN-31, TRAIN-36, E7 «Training session»; Q-157 (a), Q-170 (a); Schoenfeld 2017, Helms
  2016, Grgic 2017] — Today: built (`score.ts` `sessionParts`, `constancy`; `history.ts` `readMuscleDays`);
  progression compares with the proposal, which starts from the comparable (TR-20); the live gym's voto has no costanza.

## 7. Not done (decided; code still holding them is removed in phase 4)
- **TR-60** Dropped by n06/c02: e1RM with RIR; expected reps from the trend; order as a
  regressor and the order % («−3 % atteso», «dopo 6 serie di petto: −4 %»); a per-person
  model after 8–12 weeks; context folded into a number; per-session % («forza stimata · +2 %
  dall'ultima volta», `present.ts` `strengthPill`); session density.
- **TR-61** Not now: readiness measured from recovery signals, recovery score, deload from
  falling e1RM with poor recovery (x08; `deloadSuggestion` stays unwired); adjustable score
  weights (x10); «in piedi» and mobility types (PRD-02: no data); watch, GPS or GPX import
  (a change with its ADR); AI advice (PRD-27).
