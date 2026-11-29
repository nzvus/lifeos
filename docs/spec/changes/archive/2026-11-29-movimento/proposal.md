# Movimento, the whole chain — proposal

**Zoom:** Z5 first (`domains/body.md`: how the day's steps and spend are read, BD-40, BD-43,
BD-32, new BD-45), on the engine Z2 already decided (MOD-65); then Z4 for the tiles and the
actions (round 2), Z3 only if the lane needs a new kit piece (his word, stop A).
**ORCA cells:** OBJ-09, OBJ-08, OBJ-48, OBJ-43, OBJ-82 (status, «Today»); ATT-159, ATT-160
(carried from count-of-day, written with their tiles in round 2); ACT-18, ACT-19; ATT-98,
ATT-80, ATT-26, ATT-81 (round 2).
**Premises checked:** §3.

## Why (the user's words)
- 29 Nov, a new chat, the whole message: «415 is in auto merge. yc». No question was open:
  read as «go on with the next step of the order» — step 3 of BACKLOG «Ready» (Q-82 (a)),
  Claude's picks taken where a pick is cheap; a look he has not seen is his (design.md 3).
- 29 Nov, W-20 (BACKLOG, whole): «i passi e le attività in generale, i consumi, siano
  incrementali, quindi ci deve essere un modo per aggiungerli incrementalmente e anche
  mostrarli come incrementi… utilizziamo le informazioni della frequenza durante la
  giornata… E i tragitti semplicemente magari aggiungono informazioni in più su come quei
  determinati passi sono stati compiuti… E poi anche poi le sessioni, la palestra, come si
  inseriscono, quindi è tutta una catena di cose che deve essere ben coerente».
- 29 Nov, Q-81: «e il loro utilizzo? nelle statistiche e negli aggregati di contesto?»
- 29 Nov, W-22: «Anche i percorsi, per esempio, vanno ripensati alla tile».
- 27 Nov, W-16: «l'aggiunta in place che hai fatto non mi piace per nulla, hai solo fatto
  un copia e incolla»; «quando clicchi aggiungi in oggi ti rimanda comunque ad un'altra
  pagina e non è veramente in place».
- 29 Nov, his «yc» on Q-88…Q-91 (a): the signal finished (MOD-65), no word of its own, the
  larger of reading and spans, judged by the hour only where a rule predicts.

## 1. The reading list (29 Nov) — what was read
**Whole:** both `CLAUDE.md`, `.claude/rules/spec.md`, `design.md`; the handoff; the `change`
skill; `RULES_LOG.md`; `archive/2026-11-29-count-of-day` (proposal, tables, delta, tasks);
`model.md`; `domains/body.md`; `orca/README.md`; five-places `activity-study.md`; the
memories `rule-01…12`, `model-as-picture`, `guide-him-read-the-meaning`,
`say-when-to-change-chat`, `never-ask-to-change-model`, `no-second-bar-in-a-box`,
`local-signed-in-screenshots`, `lint-before-push`, `check-premise-on-export`,
`no-active-motion-on-touch` (their bodies); code `core/kinds/signals.ts`,
`core/energy/day.ts`, `feet.ts`, `read.ts`, `core/engines/expenditure/day.ts`,
`everyday.ts`, `acsm.ts`, `core/engines/hydration/hydration.ts`, `core/movement/routes.ts`,
`features/day/burn.ts`, `priced.ts`, `day-curve.ts`, `core/engines/view/box.ts`,
`features/add/AddHere.tsx`, `features/day/QuickIntakes.tsx` (the dock).
**In part:** the review page (§5, §6, §9); BACKLOG («Needs your answer», the head of
«Ready», W-16); types-left proposal («Weaknesses seen on the photos», «Round 2b»);
`visual.md` (VIS-60…64, VIS-102…104, VIS-110, VIS-111); `patterns.md` (PAT-60, PAT-99,
PAT-100, PAT-105…108); the `orca/` rows of OBJ-05, 08, 09, 29, 43, 48, 80…82; the distill
(§284, §296: their two entries); `core/kinds/builtins.ts` (steps, trip),
`core/energy/week.ts` (the pricing loop), `packages/kit/src/DayHero.tsx` (its head).
**Not read yet (round 2 reads them before its plan):** `features/day/present.ts`,
`details.ts`, `voce-grown.ts`, `EntryRow.tsx`, `Timeline.tsx` past its head,
`features/box/plan.ts`, the three pages to delete, the «+» panel's server side
(`aggiungi/add-*.ts`); `features.md`, `kit.md`.

## 2. The plan
**The lines it rests on.**
- MOD-65: «One engine gives any signal's level at any hour… the lane (VIS-64), «al momento»
  (MOD-63), the day's instruments and a period's are its readers and hold no formula of
  their own»; «WHEN a signal's total on its frame is shown THEN it equals its parts read by
  its way of growing, at every hour».
- BD-40: «The day's total is the last reading… Readings are never summed… WHEN the spans on
  foot of the day hold more steps than the last reading THEN the day's total is theirs».
- BD-43: a tragitto's steps on foot «detail the readings around it: placed in its span, never
  added to them; two spans on foot that overlap count once… The energy prices its part on
  foot by distance and time (BD-15) and takes those steps out of the reading first».
- The handoff: «Before any rule: the spend and the balance by the hour counted with the real
  engine on his export, and one known day's total compared with what the app shows.»
- design.md 1 and 3: a look is shown as the real app on a branch; «yc» never covers a design
  he has not seen. Memory `model-as-picture`: a model step is a picture on his day first.
- Rule 01: one engine first, never one type first.

**Options weighed.**
1. *The screens first* (a reading from the dock, the lane), the engine under them as they
   need it. The lane and the tiles would each grow a formula — what MOD-65 forbids — and the
   look would be judged on numbers nobody had counted.
2. *Everything in one go, shown at the end.* One stop for a new kit piece (the lane), the
   add he already refused once (W-16) and the numbers: too much to judge at once.
3. **Taken: two rounds, one PR.** *Round 1 — the engine and its use, no look:* the four ways
   of growing and the state as pure functions; the day's steps read by BD-40; a tragitto
   counted by the burn; «speso finora» read from the engine; replayed on his export. Inside
   the approved spec, so built now. *Round 2 — the chain on the screen:* a reading and a
   tragitto added in place, the readings on the rail with their increments, the lane, the
   edit on the tiles, the old pages deleted; first as a picture on his day and the real app
   on this branch, then **stop A**, his word.

## 3. Premises checked (on his 27 Nov export and in the code)
- *«Is the engine built already?»* No: `SIGNALS` is read by one test; `dueByNow` (water),
  `caffeineLeft`, `dayCurve` (kcal eaten by the hour, the day's card) and `daySpend`'s
  «finora» each had their own formula. Round 1 builds the engine, moves «finora» onto it and
  proves caffeine's formula equal to the engine's decay in a test; water, caffeine and the
  day's card move onto it in their own steps (5 and 7), not here.
- *«A tragitto's metres are read by nothing»* — true (`walkingM`: no reader in
  `core/energy`). Now read (`daySteps`).
- *«The code takes the day's first passi row»* — true (`rows.steps.find`). Now the last
  placed reading, the closing one or the spans', the largest (`readingTotal`).
- *The effect on his days, replayed with the real readers* (his export loaded in a test
  database, `readEnergyRows` → `priceDay`, before and after; 68 days, 21 Sep – 27 Nov;
  `LIFEOS/review/2026-11-29/movimento/before.json`, `after.json`): **2 days change** — 4
  Nov 2 417 → 2 421 kcal, 5 Nov 2 600 → 2 613 (the test tragitti, now priced). Q-90's three
  days change their steps total (1 Oct 4 250 → 9 900; 18 Oct 9 000 → 9 075; 22 Oct 10 000 →
  10 395) and not their energy: the run's steps were already taken out of the reading.
  His 7 tragitti become 3 spans (4 are the same trip twice or a walk begun inside one).
- *The spend and the balance by the hour* (the same replay, `dayHours`; 54 of 68 days have
  three placed pasti or more):

  | by | 10 | 13 | 16 | 19 | 22 | the day's end |
  |---|---|---|---|---|---|---|
  | eaten, median kcal | 394 | 1 059 | 1 424 | 1 760 | 2 419 | 2 570 |
  | spent, median kcal | 642 | 960 | 1 286 | 1 666 | 2 002 | 2 604 |
  | balance, median | −246 | 25 | 54 | 49 | 407 | −39 |
  | balance, the middle half of his days | −571 … 166 | −372 … 599 | −268 … 355 | −344 … 625 | 74 … 909 | −433 … 447 |

  **What it shows.** The balance at an hour follows the clock, not him: every evening reads
  as a surplus of ≈ 400 kcal that the night then spends (43 of 54 days are «over» at 22:00,
  26 at the day's end). So eaten − spent *so far* is not a verdict and is not judged
  (Q-91 (a) holds); the number that says something is the day's end: eaten and previsto
  against the whole day's spend, which the kcal bar already draws (ATT-131).
- *Movement by the hour:* 43 of 68 days have one placed part (a sessione's span, mostly);
  **4 have three**. The spend at an hour is therefore, on his data, the day's total with the
  clock plus a sessione where it was: the lane will be nearly flat until he types hours
  (count-of-day's weakness 1 stands).
- *At the day's end the engine's spend equals the day's total* on all 68 days (0 kcal apart):
  totals = parts.
- *One known day against the app:* the week of 23 Nov stores E = 2 513 kcal on priors of
  2 499 (k = 1,006): his 23 Nov is 2 653 × k ≈ 2 670 kcal. The local app with his export says
  «consumo stimato 2.660 kcal ± 130» on that day (`movimento/aria.mjs`): 10 kcal apart — the
  app prices every day at his weight now, the replay at that day's pesata.
- *New words:* none on a screen. In the code and the spec: «span on foot» (BD-43 has it).

## 4. Round 1 — built (29 Nov)
- `core/engines/signals` (`level.ts`): `sumAt`, `readingAt` · `readingTotal` · `increments`,
  `decayAt`, `rateAt`, `onceEach` (overlapping spans once, the longer), `motionSpans` (in
  moto · fermo · non so), `track` (a level as a line for any lane). Pure.
- `core/energy`: `read.ts` gives each reading its hour, the tragitti and each pasto's and
  sessione's hour, passi and tragitti in one read (the page's read ceiling holds: 54);
  `day.ts` `daySteps` (BD-40, BD-43) and the pricing that uses it; `hours.ts` `dayHours` — a
  priced day by the hour (steps, spend, movimento), the first reader of the engine;
  `feet.ts` reads a day with several readings once.
- `features/day/burn.ts`: «finora» on the kcal bar is the engine's spend at this minute.

## 5. Round 2 — the plan for the screen (29 Nov), for stop A
**Read for it, whole:** `features/day/present.ts`, `details.ts`, `voce-grown.ts`,
`voce-grown-read.ts`, `features/add/view.ts`, `aggiungi/add-acts.ts`,
`aggiungi/tragitto/page.tsx`, `.claude/rules/features.md`, `kit.md`; **in part:**
`aggiungi/add-data.ts` (the doors), `kit` `InPlace` and `DayHero` (their heads), the readers
of a day's passi (Legami, Andamento, Obiettivi, the tracker). **Not read:** `EntryRow.tsx`,
`features/box/plan.ts`, `Timeline.tsx` past its head — read before the build.

**What his data says first** (`LIFEOS/review/2026-11-29/movimento/picture.html`, block C):
6 of his 50 readings have an hour; 4 of 68 days hold three placed parts of movement; his 7
tragitti are two test days. So the chain hangs on one thing: a reading must cost one tap.

**The plan, by what PRD-02 allows («a domain without data gets no new structure»):**
1. *A reading from the dock* (ACT-19, PAT-99): a «Passi» chip in «Al volo» beside the
   water, the day's count on it; tapped, a number field in place (PAT-13); leaving saves a
   reading at this hour, «Annulla». Each reading is a box on the rail at its hour (ATT-159
   is the rail), its tile «+ n da prima» (ATT-160). The old form stops replacing the day's
   count.
2. *The lane waits* (VIS-64): on 64 of 68 days it would be an empty band. It comes with
   step 7, one grammar for every quantity on one axis (W-17, W-21), when days hold hours.
3. *Tragitti stay small*: logged with one tap from the «+» panel in place, a new percorso
   made in the Elenco in place; `/aggiungi/tragitto` and `/percorso/nuovo` deleted.
4. *«Attività fatta»* (a run is a sessione of one esercizio) moves to step 4 with the gym;
   `/aggiungi/attivita` stays until then.
5. Carried from types-left with the build: `present.ts`'s sentence and pills as rows (the
   burn ATT-98 a tile), the three «reach» lines, the five weaknesses.

**Questions for stop A** (Claude's pick first; shown on the picture, block F):
- **Q-92** Where a reading is typed: (a) the «Passi» chip in the dock; (b) only from the
  «+» panel; (c) both.
- **Q-93** The lane beside the rail: (a) not drawn now, with step 7; (b) now, beside the
  rail; (c) now, inside the day's card.
- **Q-94** Tragitti: (a) kept small, in place, two old pages deleted, no dock chip; (b) put
  away with the unused types (MOD-01 `away`); (c) percorsi as chips in the dock now.
- **Q-95** «Attività fatta»: (a) to step 4 with the gym, its page stays until then; (b) its
  add rebuilt in place now.

**Conflicts named.** The order of 29 Nov says step 3 holds «the lane» and deletes three
pages; (a) on Q-93 and Q-95 moves the lane to step 7 and one page to step 4. W-16 («va
rivista non appena finiamo il lavoro su tutti i tipi»): the «+» panel's redesign is step
5's; here only a percorso's row acts in place.

**The five weakest points** (critic pass): the picture's block H.

## 6. His word on stop A (29 Nov, verbatim, whole)
«Per la prima domanda, il dock va completamente ripensato e deve essere modificabile e
personalizzabile. Sinceramente non mi è mai piaciuto il fatto che l'acqua prendesse così
tanto spazio e priorità. — Per quanto riguarda le assunzioni di caffè e creatina, una volta
che le prendo andrebbero eliminate dal dock perché le prendo una volta sola. Lo stesso vale
per l'acqua: a parte che c'è già nella timeline, posso cliccare sul tasto nella timeline
senza andare sul dock. Ci sta che ci sia anche sul dock, magari dopo un po' si toglie se
raggiungo il range, è come una specie di consiglio. — Per i passi, vorrei che potesse essere
sia modificabile per intero, ma anche con incrementi. Magari un semplice incremento
personalizzabile di qualche centinaio di passi. Per quanto riguarda il '93-'94, come dici
tu, le corse sono fatte veramente male. Non so adesso come sono messe, però mi ricordo che
venivano gestite male. Mi facevano loggare il tempo due volte e poteva entrare in conflitto.
Poi magari il tempo della sessione era qualche secondo, ovvero quello che io ci mettevo per
scrivere che avevo fatto loggare che avevo fatto quella roba, ma di fatti la corsa durava
molto di più e magari aveva anche più dati, magari l'altitudine massima raggiunta con la
parte, tipo robe di Strava, quelle robe lì.»

**Read as (Claude).**
1. **Q-93 (a), Q-94 (a): taken** («'93-'94, come dici tu»): the lane waits for step 7;
   tragitti stay small, in place, two old pages deleted.
2. **Q-92: neither (a), (b) nor (c) as written — the dock itself changes** (PAT-99, Z3; a
   pattern, so his word, and he gave it): the dock is **what is still worth a tap today**,
   «una specie di consiglio», not a fixed strip. A thing leaves it when it is done for the
   day: an assunzione once taken, the water once its range is reached; nothing has a fixed
   first place or a fixed width (the water no longer leads). He edits it: what is in it,
   in what order, and each thing's step.
3. **Passi: the whole number and increments** — «sia modificabile per intero, ma anche con
   incrementi… un incremento personalizzabile di qualche centinaio di passi».
4. **Q-95: read as (a)** — he names why the run is badly built, he does not ask for it
   now: his words are step 4's first input (the gym), carried in BACKLOG «Ready».

**Checked on his 27 Nov export before any rule (memory check-premise-on-export).**
- *«le prendo una volta sola»*: creatina yes (44 days, two in a day once). **The coffee
  capsule no: two in a day on 9 of its 36 days.** So «leaves once taken» needs a rule for
  the second one (Q-96).
- *«il tempo della sessione era qualche secondo»*: true — his run of 22 Oct is a sessione
  of 1 minute holding a serie of 63 minutes and 9 km; the other three have 50–60 minutes
  on both. The time is stored twice (the sessione's span, the serie's duration).
- *Water*: 29 days, 3 drinks a day (median); its box with +250 / +500 is on the rail.

**Conflict named.** His «incrementi» against Q-84 (a) and ACT-19 («never a sum of taps»;
the quanta were removed on 29 Nov, count-of-day C3). **Proposed, coherent with both:** a
tap on «+ n» stores a new **reading** = the last reading + n, at this hour. Storage and
every reader stay BD-40 (readings, never summed); typing the phone's whole number later
is one more reading and corrects the taps. ACT-19 is rewritten to say so. One hole it
opens, to close in the build: a period's readers take the day's *largest* reading
(`largestByDay`); a correction downwards needs them to take the *last by hour* instead.

**Round 2, replanned (replaces §5's point 1; points 2–5 stand):** the dock as PAT-99
rewritten — chips that leave when done, the water one among them, «Passi» with the whole
number in place and a «+ n» step, «Modifica» for what is in it, its order and each step.
Built on the real app on this branch and shown as photos before | after (design.md 1):
**stop A2**, with two questions asked on the photos — **Q-96** an assunzione taken more
than once a day (the coffee): (a) its chip leaves when taken as many times as he usually
takes it in a day (MOD-51's standard), and stays in the «+» panel; (b) it leaves after
the first, always; (c) it stays, dimmed, with its count. **Q-97** the passi step: (a) 500,
changed in «Modifica»; (b) 1 000; (c) two steps (+ 250, + 1 000).

## 7. Round 2, the dock — built for stop A2 (29 Nov)
**His word:** a new chat, the whole message: «yc». No question was open (stop A answered,
PR #416 merged): read as before — go on with the next step, round 2's dock, Claude's picks
taken where cheap. Q-96 and Q-97 are built on pick (a) and **shown, not closed**: «yc» never
covers a look he has not seen (design.md 3).

**Read whole for it:** both `CLAUDE.md`, the handoff, `design.md`, `features.md`, `kit.md`,
`spec.md`; this proposal, the delta, the tasks; PAT-13, PAT-60, PAT-99, PAT-100 in
`patterns.md`; rule 05's memory; `QuickIntakes.tsx`, `WaterRow.tsx`, `EntryRow.tsx`,
`features/box/plan.ts`, `core/account/dock.ts` and its test, `core/energy/day.ts`,
`read.ts`, `core/engines/signals/level.ts`, kit `InPlace`, `MisuraNumber`, `FactRow`,
`hold.ts`, `aggiungi/[kind]/actions.ts`. **In part:** `day-page.tsx` (lines 340–790),
`oggi/[[...day]]/actions.ts` (the quick actions), `score.ts` (`waterOf`), `box.ts` (the
rows of passi), `kit.css` (the dock, the chip), `e2e/layout.ts`, `kit.spec.ts`. **Not read:**
`Timeline.tsx`, `aggiungi/add-data.ts`, `shelves.tsx`, `visual.md` VIS-60…111 — the
tragitto in place (task 6b) reads them first.

**Built.**
- *The model* (`core/account/dock-row.ts`, pure; `dock.ts` keeps it in his prefs — `dock`,
  `dockOff`, `dockStep`; no migration, the old list of ids still reads): the row, what
  leaves it today (`dockLeft`), the usual times a day (`usualADay`), each step.
- *The kit piece* `Dock` (PAT-99; gallery «Il dock», photos at 390 and 320): chips, the
  count held to type it whole (`useHold` + `MisuraNumber`, PAT-13), the edit chip.
- *The day* (`features/day/DayDock.tsx`): his assunzioni, «Passi 4.200 +500», «Acqua +250
  ml», «Modifica». The water's three pieces (its litres, +250, +500) are one chip.
- *Passi* (`logSteps`, ACT-19): a tap = the count shown + his step, as the reading of this
  minute; held, the whole number. Each reading a box on the rail at its minute (ATT-159),
  open: «Da prima + n» (ATT-160); the day's burn said once, on the last reading.
- *A period's readers* take the last reading by hour (`totalByDay`), not the largest.
- *The old form* no longer replaces the day's count: only the reading of its own minute,
  or the closing one.

**Checked on the screen** (the local app, his 27 Nov export; photos and scripts in
`LIFEOS/review/2026-11-29/movimento/dock/`): today before | after at 390 and 320 — the strip
49 px (was 53), the water 128 px of it (was 150 in three pieces, always first); his 23 Nov:
coffee and creatina taken, both chips gone, «Passi 11.000 +500» and the water left (2 of
3 l). Two taps then 800 typed: the chip, the day and a reload all read 800. Two taps in one
minute are one reading; a tap a minute later is its own, «Da prima +500». What the taps
logged was removed after.

**A bug found by the check, fixed:** two taps in the same minute were two readings with the
same time — no order between them, the day could read the older. Now a reading is the
count at its minute (`readingOf`); «Annulla» puts back what it held.

**Questions for stop A2** (Claude's pick first; each is built on (a) to be seen):
- **Q-96** An assunzione taken more than once a day: (a) its chip leaves when taken as often
  as he usually takes it in a day — **on his data the coffee capsule's usual is once** (two
  on 9 of 36 days: the median is 1), so it leaves after the first and a second one is logged
  from «+»; (b) it leaves after the first, always (the same today, but never learns a
  «twice a day»); (c) it stays, dimmed, with its count.
- **Q-97** The passi step: (a) 500, changed in «Modifica» (100…5 000); (b) 1 000; (c) two
  chips (+ 250, + 1 000).
- **Q-98** *(new)* «Modifica» is still PAT-99's sheet with its old tall rows (W-22: «righe
  grosse, brutte, non tileificate»; rule 05: no pop-up): (a) **the edit in place** — the
  strip itself turns into its edit: each chip with «‹» and «×», what is outside as «+» chips
  on a second row, the two steps as stepper tiles; the sheet goes; (b) the sheet stays,
  its rows redrawn as tiles; (c) as it is until step 5 redoes «+».

**The five weakest points** (critic pass, checked on the photos at 320):
1. «Modifica» opens a sheet of tall Box rows, the two steps above them read as loose text,
   not tiles — rule 04, rule 05, W-22 (Q-98).
2. «Modifica» is the strip's last chip: an action at a row's end (VIS-110); with five chips
   it is off the screen at 320 until he scrolls the strip (651 px of chips in 320).
3. Holding «Passi» to type the whole number has no sign on the chip: he must know the hold
   (the same grammar as every tile, PAT-13, but nothing here says it).
4. The water chip no longer says how much he drank («0 / 2 l» is gone from the dock: its
   box on the rail says it, rule 03) — on a long day that box may be far from the screen.
5. A day with no reading shows «Passi +500» with no count; and a chip that left today
   cannot be tapped again from the dock (a second coffee goes through «+», Q-96).

## 8. His word on stop A2 (29 Nov, verbatim, whole)
«yc» — said with the page of stop A2 open in his browser (the photos before | after, the five
weak points, the three questions with Claude's pick first) and Q-99 asked in the same reply.
Read as design.md 3: a screen shown as photos with a recommendation is approved by «yc».
- **Q-96 (a)** a chip leaves when the thing is taken as often as he usually takes it in a
  day (built). Undo: `dockLeft`, «leaves after the first».
- **Q-97 (a)** the passi step is 500, changed in «Modifica» (built). Undo: `dockStep`.
- **Q-98 (a)** «Modifica» in place: the strip turns into its own edit — each chip with «‹»
  and «×», what is outside as «+» chips on a second row, the two steps as stepper tiles;
  the sheet goes. **To build** (task 6c): the kit gallery first, photos before | after, the
  critic pass; shown at stop B. Undo: keep the sheet (`DayDock`'s `Sheet`).
- **Q-99 (a)** (BACKLOG, W-23): the script for the 9 sizeless packs is built in step 5 with
  the packs' redesign, dry run first; the write on his account is his to run.

**Found by CI after the push (kit-shots red), fixed:** the gallery's held «Passi» field took
the focus on load and scrolled the page, so the six sheet photos had been retaken shifted.
`MisuraNumber` gets `still` (drawn open, never focused); the sheet photos are main's again,
the dock's retaken, the toast's re-tinted by the longer page.

## 9. Task 6c — «Modifica» in place: the plan (29 Nov, `ap`)
**His word:** a new chat, the whole message: «ap». Read as the `/autopilot` skill: the open
change's tasks in order (6c, 6b, 7, 8), Claude's picks where cheap, the looks shown at stop B.

**Read whole for it:** both `CLAUDE.md`, the handoff, `design.md`, `kit.md`, `features.md`;
this proposal, the delta, the tasks; kit `Dock.tsx` and its test, `Stepper`, `InPlace`,
`FactRow`, `MisuraNumber`, `hold.ts`, `ChipRow`; `DayDock.tsx`, `dock-row.ts`, `dock.ts`,
`oggi/dock-data.ts`, the gallery's `dock-sample.tsx`; the memories rule 04, rule 05,
`kit-css-change-checklist`, `no-active-motion-on-touch`. **In part:** `patterns.md` (PAT-13,
PAT-60, PAT-99, PAT-100, PAT-108), `visual.md` (VIS-85, VIS-110, VIS-111), `PlanBox.tsx`
(`ActionRow`, `StepTile`), `kit.css` (the dock, the chip, `.k-step`, `.k-hrow`, the fact
tile), `oggi/[[...day]]/actions.ts` (`saveDockPins`, `logSteps`), `e2e/layout.ts` (where
the dock is named). **Not read:** `Timeline.tsx`, `add-data.ts`, `shelves.tsx` (task 6b's).

**The lines it rests on.**
- §8, Q-98 (a): «the strip turns into its own edit — each chip with «‹» and «×», what is
  outside as «+» chips on a second row, the two steps as stepper tiles; the sheet goes».
- VIS-110: «No action ever sits at the end of a list (it would move with the list's length
  and fall out of reach)… an action on a list sits at its head, in the list's own row of
  controls» — and §7's weak point 2: «Modifica» is the strip's last chip, off the screen
  at 320.
- Rule 05: «no pop-up… sideways rows never wrap». Rule 04: every fact a tile.
- VIS-85: «act round 36 in a 44 row… icon 44 with aria label». `.k-step`: «drawn small
  everywhere, narrow buttons, touched at 44» (his 20 Nov).
- PAT-99: «each tap saves; all of it lives in his settings».
- kit.md: «The kit knows no type: it takes labels, values and callbacks».

**Options weighed.**
1. *The edit as a second strip above, the chips left as they are.* Two rows saying the same
   things (rule 03), and not what he approved («the strip itself turns»).
2. *The edit chip first in the row.* VIS-110's letter, but the rarest action would take the
   first place («the more often used… sit first»).
3. **Taken:** the kit `Dock` gets an edit state. The strip's row stays where it is and its
   chips become groups — «‹» (not on the first), drawing, name, «×»; **the edit's chip is
   held at the strip's right edge, outside the sideways row** (always in reach, never
   moving with the row's length: weak point 2), and reads «Fatto» while the edit is on. Above
   the strip, only while editing: the things outside as chips led by «+», and above them
   the two steps as tiles (name small above, − n +). Nothing covers the page; the strip
   grows upwards. The rules of the edit are pure in `dock-row.ts` (`dockBack`, `stepBy`).
   The sheet, its rows and their words are deleted.

**Keeps:** PAT-99 (one strip, a chip leaves when done), PAT-13 (the passi held to type),
VIS-85, VIS-110, rule 04, rule 05, Q-96, Q-97. **Changes:** PAT-99's «Today» (the edit in
place). **Shown at stop B**, kit gallery first, photos before | after.

## 10. Task 6b — a tragitto in place: the plan (29 Nov, `ap`)
**Read whole for it:** `features/add/AddHere.tsx`, `view.ts`, `rank.ts`, `search.ts`;
`aggiungi/add-data.ts`, `add-acts.ts`, `add-view.ts`, `rank-actions.ts`, `page.tsx`,
`tragitto/page.tsx` and `actions.ts`; `[area]/percorso/nuovo` (page, actions);
`[area]/elenco/shelves.tsx`, `ShelfList.tsx`, `MakeInPlace.tsx`, kit `ListHead`;
`core/movement/routes.ts`; the `orca/` rows of OBJ-08, OBJ-29, ACT-18, ATT-78…91.
**In part:** `features/box/plan.ts` (its head, `HANDS`), the types-left tasks and proposal
(their lines on percorso and tragitto). **Not read:** `Timeline.tsx` (not touched: the
panel is opened by `AddHead`, not by the rail's code).

**The lines it rests on.**
- ACT-18: «log | on the rail at its hour, from a percorso in the search row».
- BD-43: «A tragitto is a shortcut and a span: one tap logs a repeated trip (MOD-14, PAT-60)».
- PAT-60: «one tap logs with Annulla»; W-16: «ti rimanda comunque ad un'altra pagina e non è
  veramente in place».
- Q-94 (a): «kept small, in place, two old pages deleted, no dock chip»; §5: «W-16… the «+»
  panel's redesign is step 5's; here only a percorso's row acts in place».
- PRD-02: «a domain without data gets no new structure» (7 tragitti, two test days).

**Options weighed.** (1) *A «Tragitto» door that opens his percorsi inside the panel* — one
more level for five rows. (2) *Percorsi among the rows ranked for the hour* — a ranking rule
for a thing he logged on two days (PRD-02). (3) **Taken:** each percorso is a row of the one
search («percorso» beside its name) and a row under «Tutti i tipi», in its family, where the
«Tragitto» door was; a tap logs the tragitto — ending now, or starting at the empty time the
panel was opened on (ACT-18 «at its hour») — the day redraws under the open panel, the
toast says it with «Annulla». With no percorso: one door to the Elenco's percorsi, where one
is made. `/aggiungi/tragitto` is deleted with its links (task 8's first half; `yc` covers a
delete git undoes: `git revert` of this commit).

**The second half** — a new percorso made in the Elenco in place — needs a percorso's box
whose values are changed in place (PAT-13): that box is task 7's «percorso on the door», so
the two are built together, next.

## 11. What `ap` built on 29 Nov — checked, and its weak points
**Checked on the screen** (the local app, the preview copy; scripts and photos in
`LIFEOS/review/2026-11-29/movimento/edit/`, the page `index.html` opened for him): the
edit at 390, 360 and 320 — every control's hit area 44 × 44 or more, no row of the page
overflowing, no text outside a tile, «Fatto» exactly where «Modifica» was; two «+» on the
passi's step, «‹» and «×» on a chip, «Fatto», a reload: kept (700, the order, the thing
outside), then all put back. A percorso tapped in the search: the tragitto on the rail, the
panel still open, the same address, «Annulla» takes it away. `ui-check` on Oggi: no target
under 44 px in the dock (its baseline is stale on pages this change does not touch).

**The five weakest points** (critic pass, at 320):
1. In the edit only «+» and «×» say which row is outside and which inside: no row is named.
2. At 320 the strip shows one chip and a half beside «Fatto»; «‹» moves one place a tap.
3. «Fatto» is also a voce's state (product.md §3); here it means the edit is done.
4. A step moves by 100 a tap and cannot be typed (500 → 2 000: fifteen taps).
5. A percorso's row under «Tutti i tipi» is cut in the two-column grid and draws the
   sessione's dumbbell: the panel's look is step 5's (W-16), only its tap changed here.
**Kept from §7, with the reason:** the hold on «Passi» has no sign (it would be every held
tile's, PAT-13: a pattern, step 7); the water chip says no count (his «così tanto spazio»).

**Parked: Q-100** (BACKLOG): a percorso's box rests on three rows that ask a bar with no
goal — a model row, his. It blocks task 6b-2 and task 8.

## 12. His word on the run's page (29 Nov, verbatim, whole)
«Continui a fare queste modifiche ma sono insensate. Le cose di aggiunta vanno cambiate completamente, l'aggiunta in place delle cose va cambiata. Quando si apre la barra di ricerca non va bene così per niente, andrebbero rifatte. Ogni tile di comparsa dovrebbe indicare in qualche modo col suo design la macrocategoria a cui appartiene, il tipo, insomma queste cose. Dovrebbe riutilizzare i tipi, essere uniformato, non ha senso che sia così. Nemmeno quella roba tutti i tipi, è orribile, l'ho sempre odiata, fa malissimo. E poi il dock sotto, no, non ci siamo. Per ogni cosa devi essere in grado di poter modificare la quantità che apporta quel bottone. Quindi ogni bottone deve essere modificabile e deve essere facilmente utilizzabile, ovviamente. Immagino ci debba essere una ricerca anche lì e un'aggiunta anche lì. Di conseguenza va modificato in modo diverso, va pensato coerentemente con tutto il resto, non ci siamo proprio. Per ora ti direi ok, ma questo va rivisto perché tutto il resto va rivisto, tutta la giunta, insomma, in generale.»

«Poi non sono mai stato sicuro sinceramente delle assunzioni, come funzionano, come sono registrate. Acqua, caffè, creatina sono tutte assunzioni, spero non siano pasti registrati. E poi anche fosse, sono ingredienti che non hanno voto, ma sono anche assunzioni. Anche lì va ripensato. / Tipo, per esempio, nell'elenco non puoi vedere le assunzioni, o sbaglio? Anche lì è incoerente. Quindi come funziona a livello gerarchico? Va ripensato come funzionano questi tipi di oggetti e dati. Io credo vada ripensato da capo, a priori, nel loro contesto, come si generalizza, insomma.»

**Read as (Claude).** «Per ora ti direi ok»: tasks 6c and 6b's first half stay as built; they
are not the answer. Adding as a whole (the «+» panel, its search, «Tutti i tipi», the dock)
is redone as one thing in step 5, after the model of what an assunzione is: BACKLOG **W-26**,
**W-27**, with what was checked in the code. **For this change:** no more work on the add
or the dock here — §7's and §11's weak points on them are carried to step 5 with W-26.
Q-100 is not answered by this message and stays open; a percorso made in place is part of
the add he wants redone, so Claude's pick moves to **(c)** for the making (the old page
stays until step 5) — the three «reach» rows are still his to settle.

## 13. His «yc» on Q-100, task 7 and the percorso's box (29 Nov)
**His word:** a new chat, the whole message: «yc». One question was open, Q-100: taken as
Claude's pick stood after §12 — **(a) for the rows, (c) for the making** (BACKLOG «Done»).

**Read whole for it:** both `CLAUDE.md`, the handoff, `design.md`, `features.md`, `kit.md`,
`spec.md`; the memories the handoff lists (their bodies); this proposal, the delta, the
tasks; `archive/2026-11-29-types-left/proposal.md` §2–§7, rounds 2 and 2b, its tasks;
BACKLOG «Needs your answer», the head of «Ready», W-21…W-27; code `features/day/present.ts`,
`details.ts`, `voce-grown.ts`, `voce-grown-read.ts`, `readings.ts`, `EntryRow.tsx`,
`session-grown.ts`, `words.ts`, `from-tag.ts`, `features/box/plan.ts` and its test,
`box-baseline.json`, `core/engines/view/box.ts`, `[area]/elenco/shelves.tsx`,
`features/library/exercise-box.tsx`, `ShelfList.tsx`, `[type]/[id]/actions.ts`,
`verb-server.ts`, kit `FactRow.tsx`. **In part:** `day-page.tsx` (l. 250–470), `burn.ts`
(to `dayPieces`), `Library.tsx` (the verbs' wiring), `use-object-verbs.ts`,
`core/movement/routes.ts` (to `createRoute`), `orca/attributes.md` (the rows of OBJ-05, 08,
09, 29, 79), `questions.test.ts`, kit `Andamento.tsx` (the ground's label), `PlanBox.tsx`
(its actions). **Not read:** `visual.md` and `patterns.md` beyond what `design.md` cites
(VIS-22, VIS-23, VIS-111, PAT-13, PAT-108 read there and in types-left), `boxes.tsx` past
its edit wiring, `Timeline.tsx`.

**The lines it rests on.**
- Q-100 (a): «these are amounts with no target of yours — their rows change from reach · bar
  to name · word, as R8 did for «prezzo €/kg»… a tile each, changed where it is; the
  baseline's three lines go; the percorso's box = modo (a drop-down), km, durata, a piedi as
  tiles, its uses as the value».
- §12: «a percorso made in place is part of the add he wants redone, so Claude's pick moves
  to (c) for the making (the old page stays until step 5)»; «no more work on the add».
- types-left round 2b: «`present`'s sentence and pills go; every fact of a voce comes from
  its rows, as a tile or in its panel. That is task 8, not a patch per type.»
- VIS-111 / rule 04: «no free text; every fact a kit tile»; rule 03: «no fact twice».
- The handoff: ATT-98 «is level 0 reach → bar, so a plain tile would grow
  `box-baseline.json` (it may only shrink): its place is the grown panel's `facts`».
- Memory `closed-box-hides-pills`: a shut Box shows only link pills — so every pill of
  `present` was an open box's line, beside the tile that says the same.

**Options weighed.**
1. *Delete `present`'s sentence and pills at the source.* `present` is also read by the «+»
   panel (`add-data.ts`) and by Andamento's tracker — the add is step 5's, Andamento step
   9's (rule 12): their rows would change unseen.
2. *A patch per type* (the tragitto's «misto», the passi's pill, the uscita's «Tags») —
   what round 2b refused (rule 01).
3. **Taken: one rule at the door** (`features/day/voce-face.ts`, pure, no type named): a
   pasto keeps what its own box reads; every other voce shows no sentence and no pill but a
   previsto's origin (ATT-143, a link); its facts are tiles of its box or sit in its panel.
   `day-page.tsx` loses the block (800 → 791 lines).

**Built.**
- *The six rows* (ATT-26, 80, 81, 89, 90, 91): reach · bar → name · word in
  `orca/attributes.md`, `BOX_PLAN` and the registry's fields; the baseline 11 → 8 (R9's
  eight are left). No pixel: the three were plain tiles already.
- *The percorso's box* (`features/library/route-box.tsx`, `RouteShelf.tsx`; `HANDS.route`):
  shut — drawing · name · «n volte»; open — Modo (held: a drop-down), Distanza, Durata, A
  piedi (held: typed), each saved with «Salvato · Annulla» (`objectEdit`, PAT-13); the title
  held renames it; one actions row: «Mappa» when it has a link, Unisci, Elimina. The old row
  with its sentence is gone. «+» still opens `/percorso/nuovo` (Q-100 (c) for the making).
- *The day* (`voce-face.ts`, `details.ts`, `voce-grown.ts`): no sentence, no pill on a voce
  that is not a pasto. Where each fact went: a tragitto's modo — its tile; a nota — its
  band; «stimato» — the stima tile; «saltato» — the box's shape (VIS-22) and «Ripristina»;
  «a digiuno» — its tile; «× n» — the porzioni's stepper and tile; a contesto («prima
  dell’allenamento») — a new tile under ATT-144; the passi's «≈ n kcal» — a fact of its 28
  days' panel («kcal di dispendio», ATT-98); a come stai's three scales — its head says the umore
  from its row («4/5») with or without a panel, the others are tiles.
- *No raw field* (weak point 4): every field a box can show has its Italian word
  (`day/words.ts`, 13 added: «Etichette», «Sforzo», «A letto»…), kept by a test.

**Decided by Claude (cheap; undo by writing the other under the line).**
21. **Q-100 read as (a) rows + (c) making**, not (a) whole: the BACKLOG's text marked (a),
    §12 moved the making to (c) after his W-26. Undo: BACKLOG «Done», Q-100.
22. **ATT-79 (a tragitto's km) stays reach**: Q-100 named six rows, not this one. It is the
    same idea as ATT-89 (MOD-58) and has no goal either — named, not changed; it draws no
    bar today (no goal → no panel), so nothing on the screen depends on it. Undo: none needed.
23. **«Mappa» is a link in the actions row**, the kit's piece that exists (`PlanAction`
    `href`); Q-100 said «a link tile» — `FactRow` has none. The link itself is not changed
    in place: the kit has no text field in a tile yet (Q-80, carried to step 5). Undo: a
    link tile, with that kit piece.
24. **«Parti da…» is not offered on a percorso**: the old page starts empty whatever it is
    given. It comes back with the making in place (step 5). Undo: `RouteShelf` `VERBS`.
25. **One word, «Modo»**, for a percorso's and a tragitto's way of moving (the ORCA rows say
    «modo»; the Elenco's form said «Mezzo»). Undo: `i18n/objects.ts`.
26. **With no panel the passi's burn is not in their box** (under four readings in 28 days,
    or no goal): the day's energy says it («Passi + ≈ n kcal»). Undo: a row for it his word
    allows as a plain tile.
27. **A diario's nota is its tile**, no longer the line under its name (its box 20 px taller).
    Undo: `voce-face.ts`.
28. **A sessione with no set shows no «n serie · kg» pills** (it never had any to show: the
    pills counted done sets, and with one its cube says them). Undo: `voce-face.ts`.

**Checked on the screen** (the local copy of his export; scripts and photos in
`LIFEOS/review/2026-11-29/movimento/rows/`: `run.sh`, `route.mjs`, before | after at 320):
26 boxes of 26 Nov, 25 Oct, 5 Nov, 7 Oct, 4 Oct opened — sonno, creatina, the corsa and
come stai with a panel read the same before and after; passi with a panel 21 px shorter
(the pill's line gone, «≈ 290 · kcal di dispendio» a fact of the panel, third in its sideways row); a tragitto 32 px shorter
(«misto · 40 min» gone, «Modo misto» stays); a pesata 34 px shorter («a digiuno» once); a
come stai under four readings «4/5» on its head. The Elenco's five percorsi: no sideways
scroll at 320, 360, 390, no text cut, no loose text; Distanza held, typed, «Salvato ·
Annulla», read again after a reload, then put back.

**The five weakest points** (critic pass, at 320):
1. **A tragitto no longer says how long it took** («40 min» was in the sentence). Its row
   asks the rail (ATT-102) and the rail says only its start: the span on the rail is step
   7's (Q-93 (a)). His 7 tragitti are two test days.
2. Under four readings, or on a day whose reading does not speak for the day, the passi's
   burn is not in their box (decision 26).
3. A percorso shut says only «4 volte»: its km and durata are level 0 in their rows and are
   seen only open. «0 volte» on a percorso never taken reads odd.
4. A held tile has no sign (as every `FactRow` tile, PAT-13; §7's weak point 3): nothing
   says Modo is a drop-down or that Distanza can be typed.
5. «Come stai»'s «media 3,3» still sits on the line's end at 320 (types-left weak 3): the
   kit's `ground` panel, the pesata's too — with step 7's one grammar, not patched here.
**Kept:** «+» opens the old page; a percorso's map link cannot be changed in its box yet.

## 14. His «yc» at stop B — the change closed (29 Nov)
**His word:** a new chat, the whole message: «yc». Nothing was open under «Needs your
answer»; the handoff's next step read «His word on stop B. «yc» approves the boxes as
shown». Read as that: the boxes of §13 stand as photographed, with their five weak points.

**Read whole for it:** both `CLAUDE.md`, the handoff, `spec.md`, the `change` and `retro`
skills, the delta, the tasks, BACKLOG's head, «Ready» and W-21…W-27, this proposal §9–§13
and every «Decided by Claude». **In part:** the home rows of the delta's IDs (`body.md`
BD-32, 40, 43, 44; `model.md` MOD-65; `patterns.md` PAT-99, PAT-108; the ORCA rows),
`ROADMAP.md` («Now», the head of «Done»), `RULES_LOG.md` «Open». **Not read:** this
proposal §1–§8 (nothing of the archive rests on them), `product.md`, `visual.md`.

**Done.** The delta merged into `body.md` (BD-32, BD-40, BD-43; BD-45 new), `model.md`
(MOD-65's «Today»), `patterns.md` (PAT-99 whole, PAT-108's «Today»), `orca/` (OBJ-29,
OBJ-48, ACT-19; the ATT rows were written with their code); the folder archived.

**Decided by Claude (cheap; undo by writing the other under the line).**
29. **«yc» with no question open is the approval of stop B**, as the handoff said. Undo: a
    remark on the page — it changes the rule for every type (`voce-face.ts`, PAT-108).
30. **PAT-99's «Today» says «accepted per ora»** and names W-26: the dock is built to the
    text he approved on Q-96…Q-98, and he has since asked it redone with adding (step 5).
    Undo: none needed.
31. **BD-45's test is the one that was written for OBJ-48** (`level.test.ts`, «movimento as
    a state»): its three cases are the rule's three states; the ID is added to its name.
    Undo: none needed.
32. **ATT-79 (a tragitto's km, still «reach») is a question at step 7's stop A**, with the
    tragitto's span on the rail — not step 4, where no tragitto is touched. Undo: BACKLOG
    «Ready», step 7.

## Decided by Claude (cheap; undo by writing the other under the line)
13. **The edit's chip («Modifica» · «Fatto») is held at the strip's right edge, outside the
    sideways row** (VIS-110; §7's weak point 2: at 320 it was off the screen). The chips
    scroll under it. Undo: `Dock.tsx`, the chip back as the row's last child.
14. **The edit opens upwards and the strip stays where it is**: the steps' tiles on top,
    the «+» chips under them, the strip last — «Fatto» is where «Modifica» was (measured:
    moved by 0 px). Undo: the order of `Above` and `k-dockbar` in `Dock.tsx`.
15. **The taps of the edit are saved when they pause 600 ms, or on «Fatto»** (five taps on a
    stepper were five saves, each redrawing the day). PAT-99's «each tap saves» holds for
    him: nothing is lost on leaving. Undo: `SAVE_MS` 0.
16. **The water's step is a stepper between its two glasses** (250 · 500 ml; «−» or «+» off
    at the end), the passi's by hundreds (100 … 5 000) — no typing of a step. Undo:
    a held number on the tile (`MisuraNumber`).
17. **A step's tile is shown only for a thing that is in the dock.** Undo: always both.
18. **A tragitto logged with one tap ends now; from an empty time of the rail it starts
    there** (ACT-18 «at its hour») and lasts the percorso's minutes (15 when it has none, 30
    for a run, as the old page did). Undo: `tripEnd`.
19. **Percorsi are not ranked for the hour** (PRD-02: 7 tragitti on two test days): they are
    rows of the search and of «Tutti i tipi». Undo: a reason of their own in `rank.ts`.
20. **`/aggiungi/tragitto` deleted now** (nothing links to it; `yc` covers a delete git
    undoes). Undo: `git revert b4819b44`.

8. **Two taps in one minute are one reading** (the count at that minute), not two. Undo:
   store seconds on a reading and keep each tap.
9. **On a day gone the dock's passi replace the day's closing count** (no minute to place
   them at). Undo: «ask the hour».
10. **The dock's default order**: the assunzioni, the passi, the water last («non mi è mai
    piaciuto… così tanto spazio e priorità»). Undo: any order, in «Modifica».
11. **The dock is on Oggi, Cibo (no passi there) and Corpo (the passi only)**; it was on
    Oggi and Cibo. Undo: `day-page.tsx`, the `dock` line.
12. **The water chip leaves at the day's need** (`dailyNeed`, one number: «il range» has no
    upper edge in the code). Undo: another line in `dockLeft`.

1. **A tragitto's part on foot is in the «Passi» piece of the day's energy**, priced by
   distance (ACSM, BD-15), with no × 0,75: it is walking, and BD-24's five pieces stay five.
   Undo: «put it under Allenamento».
2. **A tragitto that also rides** (misto, bus, treno, auto) has no time for its part on
   foot: 80 m a minute is given (4,8 km/h; Bohannon & Andrews 2011, inside ACSM's 50–100).
   A walk or a run uses its own minutes. Undo: ask the minutes on foot on the percorso.
3. **«Fermo» between two readings** = under 5 000 ÷ 16 ≈ 310 steps an hour made outside the
   spans (the sedentary line of Tudor-Locke & Bassett 2004 over 16 waking hours); else in
   moto; where nothing was read, «non so» (new BD-45). Undo: another line, or none.
4. **A span on foot after the last reading is not added to it** (BD-43 «never added»): the
   level is the larger of the two. It can undercount a walk taken after the day's reading
   until the next reading comes. Undo: «add what comes after the last reading».
5. **«Speso finora» changes**: before, all the day's steps and training counted from the
   morning; now what has an hour is spent where it was and the rest runs with the clock
   (MOD-65 «by rate»). On a day with one closing number, noon reads a third of the day's
   total (the day starts at 04:00). Undo: revert `daySpend`.
7. A day's passi is one number in every reader (Andamento, Obiettivi, Legami, a passi
   box's 28 days): the largest reading, never a sum; the registry says the field is a
   running total. No number of his changes. Undo: revert the commit.
6. Water, caffeine, creatine and the day's kcal curve keep their formulas until their own
   steps (5, 7); the engine's decay is tested equal to caffeine's. Undo: none needed.

## Not in this change
The gym (step 4); the pasto's add and «what is next» (step 5); the day's card and one
grammar for every measure (step 7); Andamento's and Obiettivi's pages (step 9: their readers
of a day's passi are sent through the engine here, their look is not touched; rule 12); a
judgement by the hour; Health Connect (BD-44).

## Stop
**Stop A2** (round 2, the dock) — answered 29 Nov (§8): (a) × 3.
**Stop A** (round 2) — his word on the picture of the chain on one of his days and on the
real app on this branch: the reading from the dock, the readings on the rail, the lane, a
tragitto in place. Questions written then, Claude's pick first.
**Stop B** — the photos of every changed screen (`verify`), whole, before | after.
