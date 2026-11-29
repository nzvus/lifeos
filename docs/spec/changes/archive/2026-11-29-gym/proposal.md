# The gym, from his place in a session — proposal

**Zoom:** Z4 first (OBJ-77 Palestra, OBJ-05 sessione, their ACT and ATT rows); Z3 if Q-101 (a)
is taken (PAT-63: the gym is the sessione's box live, no page of its own); Z5 for the rules
the replay touches (`domains/training.md` TR-03, TR-16, TR-17, TR-30, TR-31, TR-40;
`domains/plan.md` PL-52).
**ORCA cells:** OBJ-77, OBJ-05, OBJ-06, OBJ-27, OBJ-28; ACT-11, ACT-13, ACT-14; ATT-17,
ATT-19, ATT-20, ATT-146; REL-58, REL-79; a new OBJ for the run only if Q-104 (a).
**Premises checked:** §3.

## Why (the user's words)
- 29 Nov, a new chat after #417, the whole message: «yc». No question was open (Q-100
  answered): read as «go on with the next step of the order» — step 4 of BACKLOG «Ready».
- 29 Nov, W-21: «la palestra, le sessioni, va fatto uno studio di priorità, per adesso fa
  schifo veramente quella che c'è tutt'ora. Devi pensare a io che sto in quella situazione
  e che devo usare l'app per quello scopo, cosa mi serve capire, usare, fare, vedere, e poi
  uniformato e poi a tutto il resto dell'app.» · «Io nell'ultimo mese ho saltato
  completamente le legs, le gambe, e continuano a propormelo di continuo, ma io non lo
  faccio. Così come le pause, magari ne faccio di più o altre di meno».
- 29 Nov (movimento §6, Q-95): «le corse sono fatte veramente male… Mi facevano loggare il
  tempo due volte e poteva entrare in conflitto. Poi magari il tempo della sessione era
  qualche secondo… ma di fatti la corsa durava molto di più e magari aveva anche più dati,
  magari l'altitudine massima raggiunta… tipo robe di Strava».
- 24 Nov (five-places §287): «poi comunque dovremo ricostruire tutta la gym mode partendo
  da queste cose [the cube]. e comunque vorrei che mi stupissi di piu. piu densità».
- 25 Nov, from the gym (§291): «Non mi sembra che i volumi e durate e reps consigliate a
  ogni sessione seguano il giusto andamento» · «le cose consigliate, anche i riscaldamenti…
  non sembrano aggiornarsi» · «sembra fatto un po a caso».
- 16 Nov (§40): «I riscaldamenti come e quando e quanto · Pause consigliate a seconda degli
  esercizi · E queste cose si aggiustano in sessione a seconda del contesto di quel momento
  · E poi la sessione · Va rifatta».
- 20 Nov (§88): «per ogni esercizio che sto facendo potresti mostrare valutazioni dinamiche
  dei progressi dell'esercizio singolo e poi anche voti cumulativi dinamici sull'intera
  sessione».

## 1. The reading list (29 Nov) — what was read
**Whole:** the handoff; BACKLOG head, «Ready», W-21, W-22, W-26; `domains/training.md`;
`features/training/Gym.tsx`; the gym page's loader (`app/(app)/[area]/sessione/[id]/page.tsx`
lines 14–260); `core/training/advice.ts` lines 30–130; movimento's proposal §6; five-places
proposal §40, §88, §284, §287, §289, §291, §331 (his words) and distill §281–§290;
`archive/2026-11-07-gym-mode-q13/proposal.md`; PAT-63, PAT-106, PAT-107, PAT-108; PL-50…52;
the ORCA rows of OBJ-05, 27, 28, 77 (objects, relationships, attributes, actions); the
review's lines on the gym; memories replay-engine-on-export, model-as-picture,
check-premise-on-export; `.claude/rules/design.md`, `spec.md`, `features.md`.
**In part:** `session-cube.ts` (its head, 60 lines), `session-score.ts` (`scoredExercise`),
`history.ts` (types, the read's head).
**Not read:** `present.ts`, `gym-parts.tsx`, `NextList.tsx`, `SetForm.tsx`, `FinishSheet.tsx`,
`GymClock.tsx`, the kit `Cube`, the ciclo's code, `/aggiungi/attivita`, `product.md`,
`model.md` (this session). **To read before round 2's build**, with a photo of the gym
screen as it is.

## 2. The study — his place in a session
The picture: `LIFEOS/review/2026-11-29/gym/picture.html` (blocks A–H; generator
`picture.py`, numbers from `replay.json`, `day.json`). In short:
- **A** His 25 Nov Push: 62 minutes, 28 % under a load. For seven minutes in ten the gym
  screen is a rest screen; today it is a form for the set with a small clock in it.
- **B** Seven moments (start, warm-up, under load, set done, rest, change, end): what each
  needs against what the screen does.
- **C** The advice replayed on 218 exercises of 29 sessioni: same load 68 %; the reps
  proposed exactly on 29 % of sets, fewer done on 55 %; rests within ± 30 % on 70 %.
- **D** Never used: auto mode (0 sets), superset (0), the exercise's own rest and setup
  (1 of 70); «come ti senti» 3 of 29. RIR on the last set is used (116 sets).
- **E** The idea: the gym is the sessione's box, live — the cube on top (done solid,
  proposed dashed, the last time behind), one row of tiles for the set of now, two states.
- **F** The run: his last two (22, 28 Oct) have a sessione of 1 minute; none logged since.
- **G** The ciclo holds Legs; 0 of his last 18 sessioni.

## 3. Premises checked (on his 27 Nov export and in the code)
- 49 live sessioni done: 42 Push/Pull/Legs, 7 cardio (5 Corsa, 2 Tapis roulant). 29 gym
  sessioni have timed sets (from 5 Oct).
- **«12 sessioni since his last Legs» (BACKLOG, the review, the handoff) is wrong on this
  export: 18** (9 Push, 9 Pull after 20 Oct). Legs days: 30 May, 9, 14, 20 Oct.
- The live ciclo «PPLCR»: Push · Legs · Riposo · Pull · Riposo.
- Set 37 s (median of 630), rest 82 s (423), change of exercise 90 s (169), warm-up rest 59 s.
- Warm-ups: a ramp proposed on 124 exercises, done on 42, none on 82.
- Auto mode: no set with `done` false **in a live sessione**; no `superset` value; `setupS`
  on 1 exercise, `restS` on none; `readiness` on 3 sessioni. *Corrected at task 4 (counted
  again before the delete):* 509 of the 1.676 sets are `done` false — all in sessioni
  «previsto» that are in the cestino (the imported plan's sets, none with an end time), so
  not auto mode's. The column has that second use and stays.
- The runs: span = serie on 1, 4, 18 Oct; span 1 min against 63 and 49 min on 22, 28 Oct.
- In the code: the cube exists (`session-cube.ts`, kit `Cube`) and draws proposed sets
  dashed; the gym page already builds a session `box` shown at its foot («La sessione
  finora»). `Gym.tsx` uses `window.confirm` (against `features.md`).
- Words: «attività» is in TR-40 for the run already; no new word proposed.

## 4. The five weak points of this study (critic pass)
1. Block E is a sketch, not the app: the cube live at 320 px with a clock under it is not
   proven to fit. Round 2 starts with the real screen's photos.
2. «He looks at the phone only at rest» is inferred from the timings, not observed.
3. «Order differs from the scheda in 23 of 29» compares with today's scheda, which he may
   have saved since; it shows he reorders, not how often.
4. The replay uses today's code on past sessioni: it says what today's rules would ask, not
   what he saw on those days (the rules changed on 17 and 25 Nov).
5. The reps rule's fix (Q-103) has no design yet, only a target.

## 5. The inbox of 29 Nov (triaged the same day)
He pasted again his notes of 20 and 25 Nov («non so se queste cose le avevo gia riportate,
sono un po vecchie infatti, controlla»). Checked: both are recorded word for word
(five-places proposal §88 and §291) and quoted in «Why» above. What they still ask of this
change:
- 20 Nov 08:53 «valutazioni dinamiche dei progressi dell'esercizio singolo e poi anche voti
  cumulativi dinamici sull'intera sessione» — block E shows the set against the last time;
  **the session's voto growing live is not drawn yet**: it goes in Q-101 (a)'s real screen
  (the box's own chip, TR-50, no second bar: W-17).
- 25 Nov 07:44, 07:53 (proposals, warm-ups «non sembrano aggiornarsi», «a caso») — measured
  in block C; Q-103.
- 25 Nov 07:29 (the resumed session's old tile) — fixed 25 Nov (§293); gone for good with
  Q-101 (a), where the gym is that tile.
- 20 Nov 10:22 and 25 Nov 08:17–08:18 (dynamic against constant values; voti by history and
  context) — decided (Q-49 (a), MOD-43); on the screens with step 7 and W-25, not here.

## 6. His word on stop A (29 Nov, verbatim, whole)
«yc» — after Claude's report on how his training goes (from `replay.json`: Legs 3 of 39
sessioni, none since 20 Oct; warm-ups done on the first compounds, never on the abs machine
or the lateral raises) and the line «Writing `yc` takes my pick, (a), on each. Q-104 also
covers a script on your 7 old runs, which will still be asked separately».
Read as **(a) × 5**: Q-101 the sessione's box live; Q-102 auto mode and the superset
deleted, «come ti senti» one tile, rest and setup in the esercizio's box; Q-103 the ramp
and the reps rule fixed by replay, before and after shown; Q-104 the run its own thing,
his 7 old ones untouched (the script is asked apart); Q-105 one tile on the ciclo, PL-52
rewritten. Undo of any: the other letter written under its line in BACKLOG «Done».

**Decided by Claude inside (a)** (each with its undo; `yc`):
1. *The order of the slices*: what leaves (Q-102) first, so the new screen is built on less;
   then the rules by replay (Q-103), then the screen (Q-101), Legs (Q-105), the run (Q-104)
   last. Why: the screen shows the proposals, so they are right before it is photographed;
   the run's add sits on the «+» panel W-26 says to redo whole. Undo: reorder `tasks.md`.
2. *The two states keep TR-07's words* «serie» and «pausa»: no new word (rule 1). Undo:
   a word of his in the delta.
3. *TR-03 for an exercise with under four past times* keeps today's generated rule (the
   replay cannot say what he does on an exercise he never did). Undo: the delta's TR-03.
4. *TR-15 (the start delay) goes with «Inizia»* (block E: «the set's start is the end of
   the rest you took»); an esercizio's setup stays a fact in its box (Q-102 (a)) and is
   read only by TR-13 (between the two sides). Undo: Q-101 (c).

**Conflicts named.** (1) Q-104 (a) adds the run «in place from the "+" panel»; W-26 (the
same day, earlier) says every add is to be redone whole at step 5. The run's type and its
read are built here; its add is the smallest row the panel has today, marked «per ora»,
and is asked again before it is built (task 8). (2) Q-105 puts a tile «on the ciclo»; the
Piano is an obsolete page (rule 12): the tile goes where the ciclo shows on a current page
(the gym's start, the scheda's box), found at task 7. (3) OBJ-16 «attività» (a span of
work or study, put away) and TR-40's «attività» (a cardio bout) share a word: named at
task 8, his to settle there.

## 7. Built
- **Task 4 (Q-102), 29 Nov.** Out: the «Tempi» choice and auto mode's chain (`Gym.tsx`),
  «presunta» (the row's word, the summary's alert, «Conferma e finisci», the glossary line),
  `confirmSets`, the superset (`superset.ts`, `setSuperset`, `pairGym`, the two «⋯» actions,
  the row's «in superserie con»). `afterSet` without the pair lives in `gym-parts.tsx` with
  its test (TR-12). `saveSet` always writes `done` true. `Gym.tsx` 787 → 710 lines. No
  migration; nothing of his data is touched (0 `superset` values; the 509 not-done sets are
  in the cestino and are read by nothing). Kept for task 6: «Inizia» and its countdown
  (TR-15), «Come ti senti» as a section, `ExerciseSettings`, `window.confirm`. Undo:
  `git revert` of the commit «feat(gym): auto mode and the superset deleted».
- **Task 5 (Q-103), 29 Nov — by replay on his 27 Nov export** (29 timed sessioni from
  5 Oct; tools and both outputs in `LIFEOS/review/2026-11-29/gym/task5/`). Read whole
  first: `progression.ts`, `advice.ts`, `plan.ts`, `warmups.ts`, their tests, `target.md`
  §7.2 and §7.5 (his note (1) of 16 Nov and the fix of 17 Nov).

  | on his sessioni | before | after |
  |---|---|---|
  | sets where the load is the one proposed (of 653) | 410 · 63 % | 428 · 66 % |
  | of those: the reps exactly as proposed | 120 · 29 % | 167 · 39 % |
  | of those: «as done or one more» | 224 · 55 % | 274 · 64 % |
  | of those: asked two or more over what he did | 120 · 29 % | 66 · 15 % |
  | of those: asked fewer than he did | 66 · 16 % | 88 · 21 % |
  | exercises asked for more load · taken by him | 18 · 5 | 8 · 5 |
  | exercises asked a ramp · done by him (of 225) | 124 · 42 | 47 · 31 |
  | a ramp done where none was asked | 3 | 14 |
  | ramp asked or not, as he did | 140 · 62 % | 195 · 87 % |

  **The rules** (delta TR-03, TR-30, TR-31): the load stays → his last time set by set,
  one more rep on the weakest set; the load goes up only when every set was at the top of
  the range; a ramp, after four times of an exercise, only where he did one in at least
  half of the last four.
  **Decided by Claude inside Q-103 (a)** (`yc`; each undone by `git revert` of the commit
  «feat(gym): the reps rule and the ramp by replay»): (1) *one more rep on the weakest
  set, not on every set* — «on every set» scores 65 % «as done or one more» but still asks
  two or more over on 26 %. It changes row 1 of his 16 Nov note as fixed on 17 Nov
  (10 · 9 · 8 was → 11 · 10 · 9, now → 10 · 9 · 9); «never a plan under what he did» and
  «the better of two days» are kept. (2) *The load-up rule of 17 Nov (Claude's then: first
  set at the top twice) is replaced* by «every set at the top, once»: the weakest set + 1
  is the road to it. (3) *The habit gives the ramp wherever the exercise comes*, not only
  when it opens a muscle group.
  **What the replay cannot give:** the load. On one set in three he lifts another load
  than the last time's (up on 128 sets, down on 79), and no rule tried says when: after a
  first set of 10 he went up 18 times of 86, after 12, 11 of 27. A signal for step 7.
  **Effect on his data — his to see at stop B:** nothing stored changes, but a sessione's
  voto is read against the proposal («progressione», TR-50), so **33 of his 44 voti move:
  +9,3 on average (from −7 to +25)**; 27 Nov 55 → 78, 25 Nov 68 → 83, 20 Oct 82 → 75.
  The list: `task5/votes-before.json`, `votes-after.json`.
  **Not checked:** one known session's proposal against the live app (the replay's output
  with the old code is byte for byte the study's `replay.json`; the app was not opened).

## 8. Task 6 (Q-101) — the reading list and the plan
His word: a bare «yc» in a new chat, 29 Nov late, no question open: read as «go on up to
stop B» (the handoff's line; memory yc-with-no-question-open).

**Read whole (this session):** the handoff; this proposal, `delta.md`, `tasks.md`; the
picture's block E; `.claude/rules/design.md`, `features.md`, `kit.md`, `spec.md`; the
`change` and `verify` skills; PAT-13, PAT-63, PAT-100, PAT-102, PAT-105, PAT-106, PAT-107,
PAT-108; VIS-110, VIS-111; `domains/training.md` §1–§4; `product.md` §3; the ORCA rows of
OBJ-05, 06, 27, 28, 77, ACT-11…17, ATT-17…24; `Gym.tsx`, `gym-parts.tsx`, `SetForm.tsx`,
`GymClock.tsx`, `NextList.tsx`, `ExerciseSettings.tsx`, `FinishSheet.tsx`, `use-poi.ts`,
`present.ts`, `session-cube.ts`, `day/session-grown.ts`, `box/plan.ts`; the kit `Cube`,
`FactRow`, `Timer`, `InfoTile`, `MisuraNumber`; the gym page's loader whole; the old gym's
photo (`task6/old-live-390.png`); W-21, W-22, W-26; memories fewer-photos,
no-second-bar-in-a-box, kit-css-change-checklist, local-signed-in-screenshots,
no-active-motion-on-touch, rules 04, 05, 07, 10, photograph-every-piece.
**In part:** `PlanBox.tsx` (its types, `ActionRow`, the body from line 330),
`day/EntryRow.tsx` (from line 150: how the day draws the sessione's box),
`session-score.ts` (its head), `palestra/actions.ts` (the set's actions), `write.ts`
(`saveSet`). **Not read:** W-17's whole text (its memory instead), `model.md`, `visual.md`
beyond VIS-110/111, the kit CSS of the cube beyond its class names.

**The lines it rests on.** PAT-63 (delta): «The gym is the sessione's own Box, open and
running (PAT-102, PAT-105, PAT-108), never a page with its own form: its cube on top…
under it one row of tiles for the set of now… No dots row, no "Da fare" list». TR-07
(delta): «two states while it runs, serie and pausa… one primary per state ("Serie fatta"
· the next set's tile)… No "Inizia" with a setup countdown». ACT-13: «the set of now on
its tiles, held (PAT-13); a past serie by a tap on its bar of the cube». ACT-14: «at rest:
the serie just done against l'ultima volta and the record, each a tile». PAT-108: «A type
or a place gives only data: no caller places a drawing in a Box». Design.md 4: «the change
reuses that piece's own component, never a lookalike». His §287: «ricostruire tutta la gym
mode partendo da queste cose».

**Options weighed.** (1) The page's own markup restyled as tiles: a lookalike of the box
(design.md 4), a second anatomy (rule 07). (2) The gym opened in place on Oggi's rail: one
place fewer, but the day page is 791 lines of 800 and the clock would live in the day's
list; PAT-100 names Palestra as its own shortcut. (3) **Taken: the Palestra place holds
one thing, the sessione's `PlanBox` through `planBox`, open** — the same box Oggi shows,
with the same `Cube`, zoomed on the esercizio of now; the set of now as `FactRow` tiles;
the verbs in the box's one `ActionRow`. Nothing is drawn by the feature.

**What is built** (each row's ID):
- *Kit, three small doors, no new look:* `Cube` takes `onPick` (a tap on an esercizio is
  told to the caller) and `onSet` (a bar of the zoomed cut is a button: ACT-13), and
  «Le serie» draws the sets still to do as the dashed columns the zoomed cut already has
  (PAT-106 «planned hatched»); `ActionRow` takes one `primary` (VIS-85: one filled primary
  a screen); `PlanBand` takes a second row of facts (`facts`), so what is next sits apart
  from what is now.
- *The box* (`features/training/Gym.tsx`, split into `gym-live.ts` pure, `use-gym.ts` the
  clock and the taps): head = the scheda, the minutes so far, the voto growing live (his
  20 Nov «voti cumulativi dinamici»; the box's own chip, W-17); the cube; then
  - **serie**: tiles clock · carico · ripetizioni (held: PAT-13), primary «Serie fatta»;
  - **pausa**: tiles clock «di» the planned rest · appena fatta · l'ultima volta (set k
    against set k, TR-20) · record a that load (TR-23) · RIR on the last set (held: a
    choice, TR-32); the second row: the next set's carico and ripetizioni (held) and the
    esercizio after; the primary is the next set («Serie 3»);
  - **prima**: «come ti senti» one tile (ATT-20, held: a choice), the next set, its primary;
  - a past serie tapped on its bar: its tiles held to change, saved with its times kept
    (a new `changeSet` in `core/training/write.ts`: `saveSet` would stamp it «now» and
    move the rests, TR-06), «Togli».
- *Verbs in the row* (ACT-15): «Salta», «Fai dopo», «Cambia», «Aggiungi», «Finisci», the
  trash through the kit `Confirm` (no `window.confirm`), «Riprendi» on a finished one.
- *What leaves* (his «yc» on block E and Q-102 (a)): the dots, «Da fare», the steppers,
  «Inizia» and its countdown (TR-15), the pills and «Cosa vogliono dire»,
  `ExerciseSettings` (rest and setup are the esercizio's facts in the Elenco),
  «Come ti senti» as a section. `SetForm.tsx`, `NextList.tsx`, `GymClock.tsx`,
  `ExerciseSettings.tsx` deleted; undo: `git revert` of task 6's commits.

**Decided by Claude inside Q-101 (a)** (`yc`; each undone by the revert above unless
said): (1) the next set starts on a tap, never by itself at the rest's end — the delta's
TR-07 over block E's caption («starts the clock by itself when the rest ends»), which
would log a start he did not make (PRD-22); (2) a dumbbell esercizio's carico tile is
always «per manubrio» (today's default); the chip that switched it leaves the gym;
(3) «Riscaldamento» stays as one chip of the row: he did a ramp where none was asked 14
times (§7); (4) the change-of-exercise search is the kit `Find` under the box, «per ora»:
W-26 redoes every add at step 5; (5) the context («6 h di sonno», the creatina) is the
voce's own «contesto» tile (ATT-144), no pills; (6) `FinishSheet` is left as it is (a
sheet with sentences: an old piece, named on the photos; its turn is the day's close,
step 6).

**Built, 29 Nov** (branch `gym`, PR #419). `Gym.tsx` 710 → 590 lines, with
`gym-live.ts` (what the tiles say, pure), `gym-tiles.ts` (the tiles held to change),
`use-gym.ts` (clock, screen awake, beep), `gym-parts.ts` (resume, where to go after a
set); `changeSet` + `changeGymSet`; the loader hands the cube, the last time set by set
and the most reps at each load. Kit: `Cube` `onPick` · `onSet` · the sets to do dashed
in «Le serie» · a planned set alone says its load and its reps; `ActionRow` `primary`;
`PlanBand` `facts`; `Fact` `big`. Tests cite PAT-63, TR-07, TR-22, TR-23, ACT-13, ACT-14,
ATT-20, ATT-144, PAT-106, VIS-85.
**Two things beyond the plan, his to see at stop B:** (7) the clock's tile is `big` (the
head's number size) — a plain tile's value could not be read from afar, and at rest the
clock is what he looks at (block A); it is the one new look of this task. (8) Nothing
done yet, the cube's run tiles say no «−100 %» against the plan or the last time (it
read as a fall before the first set); the Elenco's boxes and Oggi's are not changed by it
(they always hold a set).
**Checked on the screen** (local preview account, his 27 Nov export, a Push started
today, 320 px): before the first set · a warm-up and a work set running · the rest after
each (the comparison tiles) · a done bar tapped, its reps 11 → 12 → 11 with the rest
clock still running from the same instant · the search · the end and «Riprendi». No page
wider than the screen; the tile rows scroll sideways by design. Kit gallery: 16 photos
pass unchanged.
**Not checked:** on a real phone (hold to change with a thumb, the beep, the screen
kept awake); a one-side-at-a-time exercise and a timed one on the screen (tests only);
«Cambia» taken to its end; offline. `ui-check --crawl` does not reach the gym page (no
link leads to it), so its targets were measured by the photo script: the row's tiles are
36 px high, as in every box. `ui-check --compare`'s stale baseline (the handoff's note)
is not refreshed: saving it would accept whatever the untouched pages lost; parked.

## 9. His word on stop B (29 Nov, verbatim, whole)
«Allora, il punto è che ha più senso che prenda tutto lo schermo. È tutto lo schermo con
robe di scorrimento, priorità per quello, non è che devi fare solo in una tile, non ha
assolutamente senso. Quindi devi ripensarla da capo espandendo la cosa, eccetera.»

**Read as (Claude):** (1) Q-106 is answered **no** to the box: the gym squeezed into one
Box («solo in una tile») makes no sense. (2) Palestra **is the whole screen**: its parts
laid out down the page, each as large as its priority asks, the page scrolling
(«robe di scorrimento, priorità per quello»). (3) Rethought from the start, «espandendo»:
the same content given room, not the same box made taller. (4) Q-107 and Q-108 fall with
it: the clock and the button get the size a screen gives, not a tile's.
**Conflict named:** his «yc» on Q-101 (a) at stop A took «the gym is the sessione's box,
live — no page of its own» (block E, a sketch). Seen real, he refuses it. The newer word
wins: PAT-63, TR-07 and OBJ-77 in the delta are rewritten (a screen, made of the box's
approved pieces, never a Box). What stays from task 6: the two states, the tiles' content
(ACT-14), a past serie changed where it is (ACT-13), `changeSet`, what left the screen.

**Rebuilt the same day** (his words above; delta PAT-63 rewritten, OBJ-77, ACT-15, ACT-16).
*Read again for it:* PAT-63's kit `Timer`, `k-pagefoot` (VIS-85: «primary… at the
bottom»), VIS-110, how `FactRow`, `Cube`, `CriteriaTiles` and `ActionRow` draw outside a
Box (the tiles had no look of their own there). *Options:* (1) the same box, frame off and
taller — still one tile, his point missed; (2) a new kit piece per section — a new look
six times; (3) **taken: the page composes the approved pieces themselves** (`Timer`,
`FactRow`, `Cube`, `CriteriaTiles`, `ActionRow`), each a section of the page, and one kit
rule set `.k-live` only sizes them for the page.
*The screen, top to bottom, by priority:* the clock (84 px; at rest it counts down the
planned rest, with where it comes from) · the esercizio and its set, two large tiles held
to change · at rest «Appena fatta»: the serie, against the last time, the record, RIR ·
«La sessione»: the cube, taller, then what comes after · «Il voto finora» · «Prima»
(«come ti senti» until the first set, the context) · the other verbs, 44 px, the trash
last. **Fixed at the foot:** the one primary, 56 px, the width of the screen («Serie
fatta» with «Annulla» beside it · the next set · «Fatto» with «Togli» on a serie being
changed · «Riprendi»).
*Taken back from the first build* (unused now; the kit is never built ahead): the box's
second row of facts, the primary inside `ActionRow`, the `big` tile, the session's
`now`/`next` lines in `features/box/plan.ts`. Kept: `Cube` `onPick`/`onSet` and its
dashed sets to do, `changeSet`, the pure tile logic and its tests.
*Decided by Claude* (`yc`-style, each undone by `git revert` of this commit): the clock
counts **down** at rest (the kit `Timer`'s own way; the tile counted up); a done bar
tapped scrolls the set's section into view; the exercise's name is said once (the
section's title, not under the clock).
*Checked on the screen* at 320: before the first set, a set running, the rest (also at
390), a done bar tapped; no page wider than the screen; the foot's button 56 px, the
verbs 44 px. Kit gallery 16 photos unchanged. *Not checked:* as §8 (a real phone, one
side, a timed exercise, «Cambia» to its end, offline), and the finished session's screen
after the rebuild. `Gym.tsx` is 680 lines: its split is owed before the change is archived.

## 10. His word on the second showing (29 Nov, verbatim, whole)
«non mi piace affatto- considera che qui che hai piu spazio hai modo di usare piu tasti e
cose simili, anche per le modifiche e o aggiunte di rep, serie eccetera. e poi sei passato
da un opposto all'altro. Vorrei che in una schermata venisse mostrato tutto il necessario.
Viene sprecato spazio in alto per la freccia per tornare indietro e per i titoli delle
tile o i sottotitoli. È una merda, non sembra una cosa di controllo, sembra più
semplicemente che hai ingrandito ed è orribile. In più, devi fare più uno studio, hai
fatto tutto male. Non mi piace per nulla. Pensaci prima, fai uno studio di usabilità di
cosa va fatto, anche quando aggiungi o togli il riscaldamento, l'aggiunta del
riscaldamento deve essere graduale, robe simili. Poi non si capisce niente, non si capisce
dove devi toccare.»

**Read as (Claude):** Q-109 is **(c)**, and more: both builds are refused, and so is
building before thinking. Eight things, each a requirement of the study (§11):
1. *A control panel, not a reading page*: «non sembra una cosa di controllo… hai
   ingrandito». The screen is for doing — keys — not the box's tiles made bigger.
2. *One screen holds all that is needed*: «in una schermata… tutto il necessario». No
   scroll to do a set, change it, rest, go on. Scroll only for what is rarely needed.
3. *More keys, because there is room*: «più tasti… per le modifiche e o aggiunte di rep,
   serie». Reps and load on keys in view (− / +), a set added or taken by a key: not a
   hold on a number.
4. *No wasted space on top*: the back arrow, the title, the sections' titles and
   subtitles («i titoli delle tile o i sottotitoli») go or shrink into the controls.
5. *From one opposite to the other*: a box too dense, then a page too empty. The answer
   is between: dense where he acts, nothing where he does not.
6. *Where to tap must be seen*: «non si capisce dove devi toccare». A thing he can tap
   looks like a key; a thing he only reads does not.
7. *The warm-up is gradual*: «l'aggiunta del riscaldamento deve essere graduale». One
   warm-up serie added or taken at a time, the ramp re-made as it grows — never all or
   nothing («Senza riscaldamento»).
8. *A usability study first*: «Pensaci prima, fai uno studio di usabilità di cosa va
   fatto». What he does in a session, how often, with how many taps; then the screen.
**What this says of the method:** block E (stop A) was a sketch of a look, not a study of
use; his «yc» on it was read as a go for the screen, and two builds followed in one day.
RULES_LOG, 29 Nov. **The code of both builds stays on the branch, unmerged, until the
study's answer**; nothing more is built on it.

## 11. The usability study (29 Nov) — before any third build
Page: `LIFEOS/review/2026-11-29/gym/study/index.html` (generator `page.py`, counts
`use.py` on `task5/after3.json`: 39 sessioni, 308 exercises with sets, 925 work sets,
each against what today's rules propose). Blocks A–F.
**Read for it:** his §9 and §10; block A–D of the first study; `task5/after3.json`;
Hevy's and Strong's own pages on logging a set (sets filled from the last time, a tick
starts the rest, a set tagged warm-up, a warm-up calculator) — their pages, not their
screens. **Not read:** his 13 Nov comments on the gym's target page («rethink all this
page completely», memory rule 10) — to read before the build.

| what he does | how often (counted) |
|---|---|
| finish a set · start a set | 24 a session each (median; max 27) |
| change the reps of a set | 599 of 925 sets · 65 % (off by 1: 36 %, by 2: 19 %, by 3 or more: 10 %) |
| change the load of a set | 368 of 925 · 40 % (both reps and load: 29 %; nothing: 24 %) |
| go to another exercise | 8 a session (5–9); his order differs from the scheda in 23 of 29 (§4) |
| RIR on a last set | 116 sets |
| warm-up sets | on 47 of 308 exercises (3 sets 32 times); the first exercise in 25 sessioni of 39; proposed and done differ on 76 exercises |
| a set added or dropped | 10 of 308 exercises · 3 % |

**What it says.** Three sets in four need a number changed: that is the second most
common act after «Fatta», so it needs keys in view (− / +), never a hold and a typed
number. Both builds cost about 160 actions a session against about 90 with keys (a
count on the model, not measured on a phone), and neither showed what could be tapped.
**The rule proposed** (block C): one screen with no scroll for all he does while training
(budget 528 of 640 px at 360 × 640: bar 40 · exercises 44 · clock 96 · the sets' row 56 ·
keys 132 · one line 40 · the green key 64); what is only read (cube, voto, «prima»)
under it; a key looks like a key; no row spent on a title; the keys act on the lit set
(the next, the running one, or a done one he tapped); the warm-up grows one set at a
time («+R», the ramp remade for 1 · 2 · 3 sets).
**Weak points** (block E): the counts are against today's proposals, not what he saw;
«reps after the set, load before» is a guess; 360 × 640 is a guess of his phone; the
other apps were read, not used; the wireframes are no look — the keys are a new kit
piece, to be shown in `/kit` before the screen.

## 12. His word on the usability study (29 Nov night, a new chat; verbatim, whole)
First, the whole message: «yc». Read as (a) on Q-110…Q-113. **Minutes later, while Claude
was still reading and before anything was built:**
«Sì, comunque nello studio non mi piace quello che vedo. A parte che che cazzo è questo
schifo? Devi semplicemente riprendere lo stile del tipo, aggiungere una UI più da
controllo, da sessione live e basta. Non è che devi fare questi tasti enormi inutili, poi
tra l'altro che usabilità è? Che è sto schifo? È orribile. Puoi fare uno studio degli
standard, degli utilizzi, non lo so, qualcosa, cioè è veramente pessimo.»

**Read as (Claude):** the newer word wins over the «yc» on what it names.
1. *Block D is refused* — the four grey frames, as a shape and as a sight. **Q-110 (a) is
   not taken**; no key piece is built from them.
2. *«Riprendere lo stile del tipo»*: the screen is the **sessione's own look** — the cube,
   its tiles, its tinted grounds, the kit's small controls — not a new panel. (His W-21:
   «le cose che preferisco di più sono la scheda della sessione attuale e la scheda dei
   pasti».)
3. *«Una UI più da controllo, da sessione live e basta»*: to that look, add what a live
   session needs to be worked by hand — and nothing else. Not a redesign.
4. *«Tasti enormi inutili… che usabilità è?»*: the 132 px block of − / + keys and the
   64 px green key are refused. Big is not usable. (His 20 Nov §137 already said
   «preferisco "drawn small", dappertutto… più stretto orizzontalmente»: the study broke
   it and did not name it.)
5. *«Uno studio degli standard, degli utilizzi»*: how sessions are logged live where it is
   done well (the standard screens, not their marketing pages), and how he uses his own —
   §13.
**A second message, minutes after the first (verbatim, whole):**
«È per questo che ho detto mille volte che il testo lo voglio nelle tile. Nelle tile
massimo due cose. Cioè, vedo tipo tre righe, poi vedo cose senza tile, vedo, insomma,
pessimo, pessimo per uno stile. Poi da dove esce questo stile, questo kit, questo design?
Privo di colori, privo di informazioni, cioè, tremendo.»
**Read as (Claude):**
6. *Every text in a tile* (VIS-111, rule 04) holds on this screen as on every other: the
   frames had loose lines («l'ultima volta 11 · 10 · 8 × 60», «serie 1: +1 sull'ultima»,
   «fatte meno? − prima di "Fatta"») — «cose senza tile».
7. *«Nelle tile massimo due cose»*: a tile says at most two things (a name and its
   value). The frames' clock block had three lines. **Named against memory rule 04, which
   says «at most three lines in a thin tile»**: his word of today is stricter; VIS-111's
   own text gives no number. Taken as he says it — two — for this screen; whether it
   changes every tile of the app is asked (Q-114), never assumed.
8. *«Da dove esce questo stile… privo di colori, privo di informazioni»*: the grey frames
   were a style of nobody's. The screen has the app's colours (the area's tint, the muscle
   group's colour, the voto's bands) and its density (the cube, the trend, the record) —
   a control surface that is also informative, not an empty remote.
**What still stands of the «yc», unless he says otherwise** (they are not about the
look): Q-111 (a) two taps a set, the set's seconds kept · Q-112 (a) the warm-up one set at
a time · Q-113 (a) the budget 360 × 640. Named back to him in the report.
**What this says of the method:** the study drew its own grey frames with their own CSS —
against design.md 1 («no separate drawings… a proposal is the real app») — and its
«budget in px» made the keys as large as the room allowed, not as large as the job asks.
Three refusals now, each for the same cause read differently: the look he approved was
not the starting point. RULES_LOG, 29 Nov.

## 13. The study of standards and of his use (29 Nov night) — his §12, point 5
Page: `LIFEOS/review/2026-11-29/gym/standards/index.html` — **no drawing**: the photo of
the sessione's box live as it was built (`task6/s5-pausa-320.png`, the look he names),
with what would change lettered A–H.
**Read for it:** his §9, §10, §12 whole; §11's counts; Hevy's own pages on logging
(`hevyapp.com/features/track-workouts`, `/how-to-track-workouts`, `/features/workout-settings`);
Strong's store listing and release notes; four builders' write-ups on logging a set;
Google's and Apple's target sizes; VIS-05, VIS-85, VIS-109, VIS-111, PRD-12; the kit
`Stepper`, the dock's step tile (`Dock.tsx`, `.k-docktile`), `StepTile`, `Timer`,
`ChipRow`; the kit photos `dock-320`, `timer-320`; build 1's photo. **Not done:** no app
was installed and used; no screenshot of theirs was opened (their pages say what is on
the screen, not how it looks); his 13 Nov comments on the gym page are not in the repo
(only memory rule 10's quote: «i want you to rethink all this page completely»).

**The standard** (the same in Hevy and Strong, the two most used):
| what | how it is done there |
|---|---|
| the sets | one exercise = one card with **a table, a row per set**: previous · load · reps · a check. Done, now and to do are all in view |
| the numbers | **filled from the last time**; changed **on the row itself**, typed (a plate calculator beside the keyboard). No separate block of keys |
| done | the **check on the row**; it starts the rest clock by itself |
| the rest | a small clock, ± 15 s, skip; a sound at the end |
| a set's kind | a tap on **the set's number**: normal · warm-up · drop · failure |
| add · take a set | «+ set» under the table; a swipe on the row deletes |
| the top | one bar: the clock, sets and volume so far, «Finish» |
| targets | 44 pt (Apple), 48 dp (Google) **touched**; the drawn control may be smaller |
Builders' write-ups agree on four aims: prefill, two taps a set, one hand, never lose a
session on a reload.

**What it says against §11's frames.** The standard puts the control **on the set**, at
the size of a table cell; §11 took the numbers off the sets into a block of keys and made
it as tall as the room left. That is where «tasti enormi inutili» came from. The targets'
rule asks 44 touched, which the kit already does drawn small (32 drawn, 44 touched;
his 20 Nov §137).
**What our type already has that the standard lacks.** The cube's «Le serie» *is* that
table, drawn: a bar per set, the load on top, the reps inside, done solid, to do dashed,
the last time behind, the record's line — and it is coloured by muscle group. It only
lacks the hand: − / + and the check.
**Where his use differs from the standard** (§11's counts): he changes the reps on 65 %
of sets, by one or two on 55 %; with a − / + beside the number, the reps are at most two
taps away on 90 % of sets (35 % unchanged + 36 % + 19 %), and no keyboard opens. The
standard types every change. So: − / + at the kit's size, a tap on the number to type.

**The proposal: the sessione's look, live** (letters on the page; every piece exists):
- **A** the page's own top («‹ Oggi», «Palestra», the hour) goes: the box's head band
  (glyph · scheda · minutes · voto) is the screen's top, leaving is a small key in it.
- **B** the cube as it is, the screen's width. A tap on a bar lights that set (built:
  `onSet`); a tap on an exercise's chip goes there (built: `onPick`).
- **C** under it, the lit set's two tiles: «ripetizioni − 10 +» · «carico − 60 kg +» —
  the dock's step tile (the name above, − n +; 32 drawn, 44 touched), in the sessione's
  tint. No hold. This replaces the held numbers of build 1.
- **D** the clock is one tile, two things: its state («pausa») and «0:52 di 1:34», its
  ground in the state's colour (the kit `Timer`'s rest and set tints).
- **E** at rest the tiles built already: appena fatta · l'ultima volta · record; RIR only
  after an exercise's last set. Two things each.
- **F** the one green key at the kit's size, first in the verbs' row (as «Serie 2» on the
  photo); in the same row «+ riscaldamento», «+ serie», «togli», acting on the lit set
  (Q-112 (a): one warm-up at a time).
- **G** the exercises' chips as they are, in their muscle group's colour.
- **H** the voto's row as it is.
Read off the photo (2 ×): the box is about 540 px tall at 320 wide, so with A gone it is
one screen of 640 — to be measured on the build, not trusted from here.

**The five weak points (critic pass).**
1. It is build 1's look again, and he refused build 1 («solo in una tile»). What differs
   is named (A: the whole screen, no page around it; C: keys in view, no hold) — but he
   may see the same thing. That is why it is shown on its photo before any code.
2. The standards were read on the apps' own pages, not used; «where the rest clock sits»
   and «how RPE is typed» their pages do not say.
3. A − / + drawn at 32 px, touched at 44, with a tired hand: the standard accepts it, his
   dock uses it, but it is not tried in a gym.
4. With three warm-ups and four sets the cube has seven bars in about 280 px: 40 px a
   bar, under the 44 px target. Then the row scrolls sideways, or a bar is not the only
   way to a set (the − / + tiles' own «‹ ›»). Open.
5. «Two things a tile» against «0:52 di 1:34» and «11 × 60 kg»: each is read here as one
   value. His to say (Q-114).

## 14. His word on Q-110 and Q-114 (29 Nov night; verbatim, whole)
«Per quanto riguarda la domanda Q110, non trovo assolutamente il senso di mettere il
blocco A. Ovviamente il blocco B, cioè il resto, va bene, però bisogna creare una cosa di
controllo, fare in modo che lo sfondo principale sia B, G, H, eccetera. Anche C
evidentemente, però l'unica cosa che terrei veramente è B, magari leggermente modificata.
Anche H ovviamente sì, però D, C, F vanno rifatti perché riguardano tutto il controllo.
Magari hanno anche delle informazioni di altre cose, però va fatto uno studio un po' più
di priorità, eccetera. Per quanto riguarda la 114, in generale, due cose: a meno che non
siano tile nelle tile, se c'è bisogno di fare più di due righe, vuol dire che bisogna
mettere un'altra tile dentro la tile. Perché tre righe no. Non so se va fatta una regola
a proposito, può essere. Non dico che non ci debbano essere necessariamente eccezioni,
però solitamente fa schifo altrimenti. Quindi a meno che ci siano più righe che sono in
realtà fatte di tile, allora se è testo libero massimo due righe. Poi generalmente, in
generale, spaziare per bene, non lo so, che sia ben leggibile, tutte queste cose.»
And, on the report's last line: «quando mi dici di cambiare chat, mi devi ovviamente anche
dire prima se devo risponderti in questa chat alle domande che mi hai posto oppure posso
rispondere nella prossima, perché non capisco alle volte.» (memory
say-when-to-change-chat, corrected.)

**Read as (Claude):**
1. **Q-110 is neither (a) nor (b) whole.** *The ground of the screen is the reading
   part*: **B** the cube («l'unica cosa che terrei veramente», «magari leggermente
   modificata»), **H** the voto's row («ovviamente sì»), **G** the exercises' chips
   («lo sfondo principale sia B, G, H»).
2. **A**: «non trovo assolutamente il senso di mettere il blocco A» — read as: the page's
   header («‹ Oggi», «Palestra», the hour) has no place on this screen; it goes, as A
   proposed. *The other reading* — that he sees no sense in A's proposal itself — is not
   taken, since §10 already said «viene sprecato spazio in alto per la freccia… e per i
   titoli»; named back to him in the report, one line.
3. **C, D, F are redone, as one thing: the control.** «Bisogna creare una cosa di
   controllo… D, C, F vanno rifatti perché riguardano tutto il controllo»: the set's
   numbers, the clock and the keys are not three rows of the box's tiles with − / +
   added; they are one control layer over the ground, designed whole. The dock's step
   tile dropped into a row is not the answer.
4. *The control also informs*: «magari hanno anche delle informazioni di altre cose» — a
   control may carry facts (the last time, the record, what is next), by priority.
5. **A priority study first**: «va fatto uno studio un po' più di priorità» (VIS-110) —
   what the control holds, in what order, how large, how far apart, for each state
   (prima · serie · pausa · the last set · a past set lit). Before any piece.
6. **E** (the comparison at rest) he does not name: it falls under 4, placed by the study.
7. **Q-114: a rule, with named exceptions** (his «può essere» read as yes, Claude's pick;
   undo: the delta's VIS-111 line). *Free text in a tile is two lines at most. A tile
   that needs more holds tiles: each further line is a tile inside it. Three lines of
   text, never. Well spaced, legible.* Stricter than memory rule 04's «three lines in a
   thin tile», which it replaces. An exception is named where it is made, never silent.
**What stands for the build:** the whole screen; the sessione's look; B, G, H as built in
e55be759; Q-111 (a), Q-112 (a), Q-113 (a). **What is open:** the control (§15, to write:
the priority study), shown as real pieces before the screen.

## 15. The control's priority study (30 Nov) — his §14, points 3–5
His word: a bare «yc» in a new chat, no question open: read as «go on to stop A of the
control» (memory yc-with-no-question-open). Page:
`LIFEOS/review/2026-11-29/gym/control/index.html` — **photos of the real app only**: a
throwaway worktree of e55be759 (build 1's box, outside the repo, deleted after), his
export, a Push started locally, one screen of 320 × 640 per state. Nothing on the branch.
**Read whole for it:** the handoff; this proposal §8–§14; `delta.md`, `tasks.md`;
`.claude/rules/design.md`, `kit.md`, `features.md`; the `verify` skill; VIS-109, VIS-110,
VIS-111; e55be759's `Gym.tsx`, `gym-live.ts`, `gym-tiles.ts`; the kit `Timer`, `FactRow`,
`ActionRow`, the dock's step tile (`Dock.tsx` `Above`, `.k-docktile`, `.k-step`),
`.k-gstate`, `.k-pagefoot`, `.k-box.bands`; build 1's photo; memories
usability-study-before-a-screen, rule 10, photograph-every-piece, fewer-photos,
no-active-motion-on-touch, local-signed-in-screenshots. **Not read:** `Cube.tsx` (its
lit bar is named, not designed), `warmups.ts` (Q-112 (a) is 6e's), `model.md`.

**The lines it rests on.** His §14: «bisogna creare una cosa di controllo… lo sfondo
principale sia B, G, H… D, C, F vanno rifatti perché riguardano tutto il controllo.
Magari hanno anche delle informazioni di altre cose, però va fatto uno studio un po' più
di priorità». His §12: «riprendere lo stile del tipo, aggiungere una UI più da controllo,
da sessione live e basta… tasti enormi inutili». VIS-110: «the more often used and the
more important sit first and larger». PAT-63 (delta): «its controls are the kit's size…
never enlarged; every text in a tile». Design.md 1: «a proposal is the real app».

**The priority** (§11's counts → the place in the control):
| what his hand or eye does | how often | in the control |
|---|---|---|
| start · end a set | 24 + 24 a session | **V** the one primary, lowest (the thumb), its word by state |
| change the reps | 65 % of sets | **S** «ripetizioni − n +», first, always in view |
| change the load | 40 % of sets | **S** «carico − n +», one load step a tap |
| the clock | every set and rest | **R** first tile, the only large number |
| compare | every set | **R** before a set what to beat (last time, record), after it how it went |
| another exercise | 8 a session | not in the control: the ground's chips (G) |
| RIR | 116 of 925 sets | **R** one tile after an exercise's last set |
| warm-up ±, a set ±, salta, cambia, aggiungi, finisci, elimina | ≤ 3 % · once | **V** after the primary, sideways |
From those shares a set costs 2 + 1,04 (reps) + 0,40 (load) taps: about 83 a session of
24 sets at the least (the builds: about 160; §11). Not measured on a phone.

**Options weighed.** (1) §13's C, D, F as three rows of the box — refused (§14: «vanno
rifatti»). (2) The kit `Timer` as it is (44 px clock, a bar, a help line) with keys under
it — a block as tall as §11's frames, «tasti enormi». (3) The control on top, the ground
under: the clock near the eye, the primary the farthest thing from the thumb, the cube
pushed to 205 px (photographed, Q-115 (b)). (4) **Taken: one band fixed at the foot, in
the state's tint** (`.k-gstate` set · rest), three rows of existing pieces — **R** a
`FactRow` (clock · facts), **S** the lit set's two step tiles (the dock's, reused: one
kit piece for both, design.md 4), **V** the box's `ActionRow` with its one primary. The
ground (B, G, H) scrolls under it. It is one thing because it has one frame, one tint
that says the state, and every key in it acts on one lit set.

**The five states, as photographed** (measured at 320 × 640: the band 185 px, 29 %; − / +
drawn 32 and touched 44; keys 36 high; the page 640–646 px, so no scroll to do a set):
prima (the first set's numbers, «come ti senti») · serie (the set's clock, last time,
record; «Serie fatta» · «Annulla») · pausa (rest «di» its length, appena fatta, against
the last time, record; − / + on the next set; primary «Serie n») · after the last set
(RIR; the cube already on the next exercise) · a past set lit (R says which; − / + save
at each tap with its times kept — tried: 10 → 11; «Fatto» · «Togli»).

**The five weak points (critic pass, on the photos).**
1. The lit set is not marked on the cube in any state: − / + have no visible target but
   the words. To build: a ring on its bar (`Cube`).
2. Row R is cut at 320: after the clock one tile fits; RIR is off the screen. To build:
   the clock's tile narrower, RIR second when it shows.
3. «Serie 2» is 66 px wide: the most used key is the smallest of its row (against
   VIS-110). To build: the primary takes half the row.
4. The throwaway's own: the clock's label touches its tile's top in «serie»; row S is
   10 px more inset than R and V; the band's place needs one positioning rule the kit
   does not have (the only thing not from an existing piece).
5. Old pieces on the photos, named there: «Riscaldamento» / «Senza riscaldamento» (Q-112
   (a) not built), the wide «?» tile, the trash beside «Fatto», no bar for a warm-up.
And of the study: «reps before "Serie fatta"» is still a guess (Q-116); nothing was tried
with a thumb.

## 16. His word on the control (30 Nov; verbatim, whole)
«Sì, però sembrano così staccate, non sembra un flow. La priorità dovrebbe averla i tasti
per avvio e pausa. Metti delle cose informative come se fossero dei tasti e non si capisce
qual è, insomma, è un po' un casino. E poi devi permettere anche di poter modificare a
ritroso delle vecchie ripetizioni, vecchie serie, che magari si è cliccato per sbaglio
eccetera, senza però doverle riiniziare da capo, senza scombussolare tutto, oppure anche
semplicemente di rifarle e quindi di non lo so. Come la penseresti questa cosa? Perché non
mi piace il coso di controllo che vedo. Il resto invece sì, perché vabbè, magari
modificherei la cosa, il punto interrogativo, non mi piace così. Cioè, non so come lo
farei, magari lo estenderei direttamente, magari con il il voto più basso e quindi tipo
consigli, non lo so come funziona, non lo so. Poi non vedi che il contorno è tipo alcune
cose fatto male, anche il padding, insomma, vedo un po' di cose che non mi piacciono. Poi,
scusami, puoi usare parte delle cose sopra e parte sotto, cioè tipo magari la cosa, il
blocco arancione è centrale, però poi magari sopra e sotto metti cose diverse, magari
sotto le cose che hanno più priorità, tasti, cose varie, su magari solo principalmente
informative o magari tasti di uscita, cose così e più informativi tipo di progresso o anzi
di avanzamento tipo, non lo so. In realtà l'avanzamento e il progresso lo metti già al
centro, però non si vede molto, se proprio devo dirti, non si vede l'avanzamento come sta
andando per tutta la sessione, quindi forse serve, non lo so. Insomma, deve essere un po'
più intelligente. Per quanto riguarda le tue due domande, ti ho risposto sostanzialmente
per la 115. Invece per la 116 direi di sì, quello che consigli, a meno che non cambi con
le idee che avrai adesso. Insomma, stupiscimi, vedi come si fa di solito, studiatelo per
bene. Nell'inbox ho messo altre cose che vanno messe nel backlog al loro posto giusto,
quindi va fatto un refine e immagino bisogna fare anche un tune rules.»

**Read as (Claude):** the band of §15 is **refused** («non mi piace il coso di controllo
che vedo»); the ground is kept («il resto invece sì»). Ten things:
1. *Not a flow*: «sembrano così staccate» — three strips of tiles side by side say no
   order of doing. The control must read as the one thing he does next.
2. *The start and stop key first*: «la priorità dovrebbe averla i tasti per avvio e
   pausa» — the primary is the largest and clearest thing of the control (§15's own weak
   point 3: 66 px).
3. *A fact must not look like a key*: «cose informative come se fossero dei tasti» — R's
   tiles, S's tiles and V's keys had the same ground and height. What is read and what is
   tapped are drawn apart (§10 point 6, again).
4. *Old sets changed backwards, calmly*: a serie tapped by mistake or logged wrong is
   corrected, taken, or **done again** («rifarle») without restarting the exercise or
   moving the others' times («senza scombussolare tutto»). ACT-13 does the change;
   «redo» is new, and the way to it must be plain.
5. **Q-115 answered: neither (a) nor (b) — both.** The orange block (the cube) is the
   centre; **under** it what has priority, the keys; **over** it what informs: the way
   out, and the session's advancement.
6. *The whole session's advancement is missing*: «non si vede l'avanzamento come sta
   andando per tutta la sessione» — where he is in the session (exercises and sets done
   of all), not only in this exercise.
7. *The «?» tile*: not as it is; perhaps opened in place — the lowest criterion of the
   voto and its advice («il voto più basso e quindi tipo consigli»).
8. *Outline and padding*: «il contorno… fatto male, anche il padding» — measured, by
   script (rule 09), in the piece.
9. **Q-116: (a)**, the next set, «a meno che non cambi con le idee che avrai adesso».
10. *«Più intelligente… stupiscimi, vedi come si fa di solito, studiatelo per bene»*: a
    study of how live controls are really drawn (screens, not marketing pages), then a
    proposal that shows thought, on real pieces. No build before his word.
Apart: the inbox to triage, `/tune-rules` to run (his word).

## 17. The control, second study (30 Nov) — his §16
Page: `LIFEOS/review/2026-11-29/gym/control2/index.html` — photos of the real app (a
second throwaway worktree of e55be759, deleted; its diff `throwaway2-on-e55be759.patch`),
his Push, 320 × 640, five states. Nothing on the branch.
**Read for it:** his §16 whole; §11's table, §13, §14, §15; Hevy's pages on tracking and
on the rest timer (read today: top = stopwatch · sets done · volume · «Finish»; the rest
clock by the exercise, −15 / +15; a set done by a tick); Apple's guidelines for workouts
(«making it easy for people to pause, resume, and stop»); `Cube.tsx` (the bars' markup,
`onSet`), `PlanBox.tsx` (`ActionRow`, where the «?» comes from), `.k-btn.primary`.
**Not read / not done:** Hevy's two help pages (refused, 403); no screen of theirs
opened; «information over, the thing in the middle, the keys under» (players, recorders,
run trackers) is from memory, not opened today; how they change or redo a done set, and
progress against the whole session, no page says.

**The lines it rests on.** His §16: «non sembra un flow… la priorità dovrebbe averla i
tasti per avvio e pausa… cose informative come se fossero dei tasti… il blocco arancione
è centrale… sotto le cose che hanno più priorità, tasti… su… informative o magari tasti
di uscita… non si vede l'avanzamento… per tutta la sessione». His §14: «magari hanno
anche delle informazioni di altre cose». Rule 03 (PRD-29): a channel never repeats
another. VIS-110. PAT-63 (delta).

**Options weighed.** (1) §15's band with a wider primary: still three strips, facts as
tiles beside keys — refused for that. (2) The kit `Timer` over the keys: the clock a
block apart from the key it belongs to. (3) **Taken: three parts, his split.**
- **A, over the cube: the session** — «serie n di N», one segment per exercise in its
  muscle's colour (as wide as its sets, full when done, the one of now ringed), and the
  way out «Finisci». Read only.
- **B, the centre: the cube**, with **the lit set ringed** — the one − / + and the key
  act on. The comparison (the last time behind the bars, the record's line) is the
  cube's: the tiles «appena fatta · l'ultima volta · record» of §15 go (rule 03).
- **C + D, under: the control** — the lit set's two step tiles, then **one key that is
  the clock**: its word says what a tap does («Serie 2», «Serie fatta», «Fatto»), its
  number is the rest left (or the set's seconds, or «+0:52» over), and it fills as the
  rest passes. At least 58 % of its row, 44 high; the rare verbs after it. Nothing grey
  is tapped but − / +; nothing green is only read.
- **E, a past set**: a tap on its bar moves the ring; − / + save at each tap, its times
  and the running rest untouched (ACT-13, `changeSet`); «Fatto» · «Rifai» · «Togli».
**Measured at 320 × 640:** the control 121–125 px (19 %; §15: 185); − / + drawn 32,
touched 44; the page 685–689 px (the voto's last rows under the control). Taps: as §15,
about 83 a session. The key's digits on its unfilled part: contrast 3,18 (computed).

**The five weak points (critic pass, on the photos).**
1. The chip of the exercise of now is out of view from the fourth exercise (the chips'
   row does not follow). To build.
2. «Rifai» is drawn, not working: its rule is his (Q-120).
3. The «?»: the box shows TR-34's line («deltoidi laterali: 5 serie in 7 giorni…»), not
   yet «the lowest criterion and its advice» (Q-121).
4. Three new kit pieces (the strip, the foot, the clock key): shown with throwaway CSS
   on the kit's tokens — to be real pieces in `/kit`, measured, before the screen.
5. Old pieces on the photos: the «Riscaldamento» chips (Q-112 (a) not built), the rare
   verbs cut at the edge, no bar for a warm-up; «il contorno… il padding» he names are
   not found yet — asked which.
And of the study: no «prima» photo (before the first set of a session); nothing tried
with a thumb; Q-116 (a) kept, no idea here changes it.

## 18. His word on the second study (30 Nov; whole)
«yc». Offered to him as: Q-119, Q-120, Q-121 and the three rule changes; Q-117 and Q-118
need their own word. So: **Q-119 (a)** the control of §17 is built as kit pieces (the
session strip, the control foot, the clock key), then the screen; **Q-120 (a)** «Rifai»
puts a past set back «to do» in its place, its numbers kept, its old time replaced only
when it is done again, no other set moved; **Q-121 (a)** the «?» becomes one tile — the
lowest criterion and what to do about it — «?» a small icon in it. Undo of each: the
delta's lines of 30 Nov (PAT-63, TR-07) and task 6e's rows. By design.md 3 the «yc»
approves what the photos showed with a pick; the weak points of §17 are fixed in the
build, and stop B shows the real screen.

## 19. Task 6e built (30 Nov) — the real screen, for stop B
His word: a bare «yc» in a new chat; Q-117 and Q-118 are not his «yc»'s (the model, his
data), so read as «go on with the order's next step»: task 6e, approved by §18.
**Read whole for it:** the handoff; §11–§18; `delta.md`, `tasks.md`; `design.md`, `kit.md`,
`features.md`; the `change` and `verify` skills; the six memories of the handoff's list;
`throwaway2-on-e55be759.patch`; e55be759's `Gym.tsx`; `Dock.tsx`, `Cube.tsx`, `InfoTile`,
`PlanBox`'s «?»; the kit.css of `.k-step`, `.k-docktile`, `.k-btn`, `.k-gstate`,
`.k-pagefoot`, the cube's columns; `warmups.ts`, `write.ts` (`saveSet`, `changeSet`),
`session-cube.ts`, `session-score.ts`, `judgements.ts`; the photos p3, p4, p5 of §17.
**Not read:** `model.md`, VIS-109's full text, the FinishSheet.

**Built** (page `LIFEOS/review/2026-11-29/gym/build3/index.html`, photos A–G of the real
app at 320 × 640, the rest at 360 and 390; script `build3/shot.mjs`):
- **Kit, in `/kit` («Un'attività dal vivo»):** `LiveStrip` (count, a segment per part, the
  way out), `LiveFoot` (the state's tint, step tiles, the keys' row), `ClockKey` (the
  primary that is the clock); `StepTiles` taken out of the Dock so both use one piece
  (design.md 4); the `Cube`'s `mark` (the ring) and its legend that follows the pick;
  `InfoTile`'s `why` (the small «?»).
- **The screen:** from e55be759's box; the page's header gone; the strip over the box;
  the foot under it. The lit serie is the next one, or a past one he tapped. «Rifai»,
  «Togli», «Annulla». «+ / − Riscaldamento», one at a time (TR-03); the warm-ups to do are
  dashed bars on the cube. The «?» is in the tile of the criterion that lost most
  (Q-121 (a)). RIR and «come ti senti» are tiles beside the key.
- **Deleted:** build 2's screen, `.k-live`, the «Riscaldamento» and «Senza riscaldamento»
  chips, the tiles «appena fatta · l'ultima volta · record» from the screen (the cube says
  them, PRD-29). `Gym.tsx` split: `gym-types.ts`, `gym-control.ts`, `gym-keys.ts`, `useSide`.
**Measured at 320, 360, 390 × 640:** the page 640 (no scroll); the foot 121 px (19 %); the
key 44 high and 58–74 % of its row; a step tile 141–176 × 49, − / + touched 44; no text
cut in the strip or the foot. Taps as §17: 2 + 1,04 + 0,40 a set, 82,6 for 24 sets.

**Decided by Claude while building (cheap; each with its undo):**
1. *The default ramp by length* — 1: 80 % × 3 · 2: 50 × 8, 80 × 3 (as before) · 3: 50 × 8,
   65 × 5, 80 × 3; his own of that length from 5 past ramps. Why: TR-03 already said «of
   the same length»; the ends are the default's own. Undo: `defaultRamp` in `warmups.ts`.
2. *At most 3 warm-ups* (§11: 3 sets on 32 of his 47 ramps). Undo: `MAX_RAMP`.
3. *«Rifai» is kept on the phone, not in the database*: the serie is saved again in its
   place when done; before that nothing changes (TR-07: «its stored times are replaced
   only when it is done again»). After it the rest starts from that instant. Undo: the
   `redo` state in `Gym.tsx`.
4. *The session's trash is not beside the keys once a set is saved* (it was cut at the
   row's edge beside «Aggiungi»; VIS-110). It stays while nothing is done and once the
   session is over. Undo: `empty` in `gym-keys.ts`.
5. *The key's part still to fill is the herb at 66 %, not 50 %*: its digits read at 4,52 : 1
   (§17's own weak point: 3,18). Undo: one line of `.k-clockkey`.
6. *The advice's words* (one line a criterion: «una ripetizione in più sulla serie più
   debole» · «fai tutte le serie previste» · «segna il RIR sull'ultima serie di ogni
   esercizio» · «tieni le pause vicine a quelle previste»), from TR-31, TR-50, TR-32. No
   voto yet: the week's «da aggiungere» line (TR-34), no «?». Undo: `training.gym.advice`.
7. *One load step is the one at the work load* (a dumbbell's 1 or 2 kg, a machine's 5): the
   step does not change as he taps. Undo: `stepKg` in the session's page.
8. *An old defect of the cube, fixed here*: a set over 12 reps had no height (`e1rm` is
   null there) and was drawn empty with its numbers one over the other; the height now has
   no cap, the record still has. Undo: `heightOf` in `session-cube.ts`.
9. *What came before the session* («creatina», the night…) stays as tiles under the cube
   until the first set and once it is over, as build 1 had it. Undo: the `now` slot.
Left in the code and not used by the screen any more: `doneFacts`, `versusLast`,
`setFacts`, `fixFacts` (their tests cite ACT-14, TR-22, PAT-13) — to delete at the archive
if stop B passes.

**The five weak points (critic pass, on the photos):** on the page, first. In short: the
rare keys cut at the edge when a tile is asked beside the key (Q-122); bars 22 px wide
with three warm-ups; the «held choice» tile's own «—» (old piece); «Rifai» lost on a
reload; nothing tried with a thumb.
**Found beside it:** `scripts/ui-check.mjs --compare` at 320 fails on pages this change
does not touch (/corpo, /cibo, Andamento: «0 primary actions (was 1)»…): its baseline is
old. Not fixed here; BACKLOG W-30.

## 20. His word on stop B, third showing (30 Nov night; verbatim, whole)
«Sì, manca l'attesa iniziale tra riposo e set per impostare il tempo di recupero, che deve
essere anche modificabile. Spero che quando scada il timer vada in automatico in positivo
e quindi continui. In questo caso non si capisce bene, quindi devi fare più un cambio di
colori e renderli un po' diversi. Nient'altro? Non mi fa impazzire la fascia di sotto,
sinceramente, soprattutto come si abbina al resto. I colori non ci stanno proprio per
niente. Inoltre, in trasparenza, potresti anche mettere dietro i dati passati. Nella zona
centrale potresti magari indicare quanto avevo fatto prima o cose del genere. E questo in
generale vale per tutto. Cos'altro? La fascia di sopra potrebbe essere fatta un po'
meglio, magari non lo so. Spero che quei colori indichino i vari gruppi muscolari.
Cos'altro ritieni che non vada bene? Vorrei che mi stupissi perché, sinceramente, sono
stanco. Devi stupirmi.» And, after it: «per il resto yc».

**Read as (Claude):** stop B is **passed in its shape** («Sì», «per il resto yc»: three
parts, the ring, − / +, the key that is the clock, «Rifai», the ramp one at a time stay),
and **not in its look**: the foot and the strip go back to a study. Nine things:
1. *The rest's length is his to set*: «il tempo di recupero… deve essere anche
   modificabile» — the planned rest is seen and changed where it runs (− / + on it).
   «L'attesa iniziale tra riposo e set» has two readings: (i) the planned rest itself is
   never shown before it starts; (ii) the seconds to get in place between the rest's end
   and the set (the old «Inizia» countdown, removed by Q-101 (a), TR-15). **Asked: Q-123.**
2. *Past the rest the clock goes on, counting up*: it does («+0:12»). Kept.
3. *That state is not clear*: «non si capisce bene… un cambio di colori» — a rest that is
   over must look different from one that runs (today only a «+» and a full key).
4. *The foot is not liked, above all against the rest of the screen*: «la fascia di
   sotto… come si abbina al resto. I colori non ci stanno proprio per niente» — the
   tinted band (set brown, rest blue-grey on the paper) is foreign to the sessione's
   orange box. The control's colours come from the box's own, not from the old timer's.
5. *The past behind, in transparency*: «in trasparenza… dietro i dati passati» — what he
   did the last time drawn faint behind what he does now.
6. *The centre says what he did before*: «nella zona centrale… quanto avevo fatto prima» —
   on the cube, by the lit set (today: a 2 px tick). §17 took the tiles «l'ultima volta ·
   record» away as a repeat of the cube (rule 03): the cube must then say it plainly.
7. *«E questo in generale vale per tutto»*: the past behind the present is a rule for
   every instrument of the app, not the gym's alone — a pattern (Z3), **his to settle:
   Q-124**, never assumed from one sentence.
8. *The strip could be better*; its colours are the muscle groups (yes: each segment has
   its esercizio's muscle family's colour — said back to him; nothing on the strip says so).
9. *«Cos'altro ritieni che non vada bene?… Devi stupirmi»*: Claude's own list, below, and
   a study that shows ideas on the real pieces — not a patch of this build.
**«Per il resto yc»** takes **Q-122 (a)** (the rare keys' row left as it is; undo: the
`.k-clockkey` width) and the nine picks of §19. It does not take Q-117 and Q-118 (the
model, his data).
**What Claude finds wrong, asked by him** (on the photos, beyond §19's list):
a. The key's fill reads as «progress of the set», but it is the rest passing; when it is
   full nothing happens — the moment «go» is not an event on the screen.
b. Reps and load weigh the same though reps change on 65 % of sets and load on 40 %; and
   neither tile says what the last time was, so every change is made blind.
c. The ring is the only sign of the lit set: on a past set nothing says «you are changing
   an old one» but the key's word.
d. The strip counts sets, not time: it does not say how long is left, though he trains
   against the clock (the head's «84 min» is far from it).
e. The voto's row and the advice tile take 150 px of the centre while he trains, for
   something read once at the end.
f. «come ti senti» and RIR use the «held choice» tile: a control drawn as a fact, in the
   one screen where §16 asked that the two never look alike.
g. The warm-up's − / + are words in the rare row, while the ramp is drawn on the cube:
   the place to grow it is the cube.
**Next (design.md 3: a look refused goes to a study, never to a build the same day):**
stop A of the look — his counts are known; what is studied is colour and the past: the
foot in the box's own colours (options photographed on the real pieces), the rest over as
its own state, the last time behind the bars and by the lit set, the strip with time,
Q-123, Q-124. Nothing is built on the screen before his word.

## 21. His word after §20 (30 Nov night, a new chat; whole)
«yc». Open then: Q-123, Q-124, Q-117, Q-118. It takes **Q-123 (a)** — the planned rest
shown and changed by the key (− 15 s / + 15 s), kept for that esercizio, no countdown
before a set (undo: TR-07's line of the build, the rest's tile). It does not take Q-124
(a pattern), Q-117 (the model), Q-118 (his data): they stay asked. Then, by the order:
task 6f, the study of the look.

## 22. The study of the look (30 Nov night) — his §20, task 6f
Page: `LIFEOS/review/2026-11-29/gym/look/index.html` (opened for him) — photos of the real
app, 320 × 640, the local Push, with a throwaway patch on faff1b2c
(`look/look-on-faff1b2c.patch`; the tree restored, nothing on the branch); script
`look/shot.mjs <id> <width> <name> <query> [steps…]`.
**Read whole for it:** the handoff; §16–§20; `delta.md`, `tasks.md`; `design.md`, `kit.md`,
`features.md`; the `change` and `verify` skills; the memories of the handoff's list;
`Gym.tsx`, `gym-control.ts`, `gym-keys.ts`, `gym-types.ts`, `Live.tsx`, `Cube.tsx`, the
`StepTiles` of `Dock.tsx`; kit.css's «PAT-63» block, the cube's columns, `.k-docktile`,
`.fam-train`; build 3's photo of the rest.
**Not read:** `product.md`, `model.md`, `patterns.md`, `visual.md` themselves (their lines
through `design.md` and the delta only); no other app's screen opened.

**The lines it rests on.** His §20: «la fascia di sotto… come si abbina al resto. I colori
non ci stanno proprio per niente» · «non si capisce bene… un cambio di colori» · «in
trasparenza… dietro i dati passati… nella zona centrale… quanto avevo fatto prima» · «la
fascia di sopra potrebbe essere fatta un po' meglio… spero che quei colori indichino i
vari gruppi muscolari» · «il tempo di recupero… modificabile». Rule 03 (PRD-29): no fact
twice. Rule 10 (PRD-30): ideas inside the approved look. VIS-85: one filled primary.
PAT-106: the last time faint. PAT-63, TR-07 (delta).

**Five ideas, the same in every option (letters on the page):**
- **A** the strip's second line: the muscle of the esercizio of now, written in its colour
  (the ringed segment's and the bars'), and the time left («≈ 13 min»).
- **B** the last time behind each column of the cube: a faint bar with a dotted top — the
  stroke the tile «l'ultima volta» already has — in place of the 2 px tick; behind the
  sets to do as well.
- **C** the last time by each number of the lit serie: «···· 10» after «ripetizioni»,
  «···· 30» after «carico» (his own list's point b: «every change is made blind»).
- **D** Q-123 (a): «pausa − 1:19 +», a step tile after the key, 15 s a tap, kept for that
  esercizio; it moves the rest that runs too. None while a serie runs.
- **E** the key's colour is the state: **dim = wait** (it fills with the sessione's
  orange) · **green = go** (before a serie, and from the instant the rest is over,
  «+m:ss») · **the sessione's orange = a serie runs**. Green is on the screen only when a
  tap starts a serie, so the rest's end is an event (his point 3; Claude's point a).
**The foot's ground, three options (Q-125):** (1) **no band** — the page's own ground,
the strip's tiles, the key the only colour (Claude's pick: over and under the box drawn
alike, the box the one coloured thing, full width) · (2) the control as the box's twin
(its contour, ground and glow; 22 px of width lost, the key under 50 % of its row) · (3)
the band kept, tinted by the sessione, the key green, white when the rest is over.
**Asks to change:** VIS-85 in words only (the primary stays one and filled; its colour
follows the state on this screen). PAT-63's «fixed at the foot in the state's tint» goes
with (1) and (2).
**Measured at 320, 360, 390 × 640 (option 1):** the page 640; the foot 121; the key
156 · 177 · 193 × 44; the rest's tile 124 × 44; a step tile 141 · 161 · 176 × 49; no text
cut. The key's text, computed: rest 10,9 : 1 and 5,1 : 1 (empty and filled part), serie
7,9 : 1, go 8,6 : 1.

**The five weak points (critic pass, on the photos):**
1. The last time behind a done bar is hidden when today's set is as high or higher; it
   shows behind the sets to do, and behind a done one only when he did less.
2. The rest's tile pushes the rare keys out of view at 320 («Aggiungi» at 308 of 320; 15
   px of it at 360, 29 at 390); before the first serie «come ti senti» comes first and
   the rest's tile is the one out of view.
3. In (1) the screen's one primary is dim while the rest runs.
4. «≈ 13 min» is sets left × (their planned rest + 45 s): the 45 s is a placeholder, the
   build takes his median serie length from the saved instants.
5. The rest tile's − / + are drawn 28 high (touched at 42): 44 in the build. Nothing
   tried with a thumb.
Fixed before showing: the rest's tile 5 px higher than the key (a 1 px scroll), its
«1:13» cut, the last time missing behind the sets to do, a glow cut by the row.
**Not in the study** (Claude's §20 list): e (the voto's row while he trains), f («come ti
senti» and RIR as a fact), g (the warm-up's − / + in the rare row). The preview session
got 8 test sets while photographing (the local account only).

## 23. His word on the study of the look (30 Nov night; whole)
«yc». Offered to him as: «typing `yc` takes option 1 with A–E as shown; Q-124 still needs
your own word». So: **Q-125 (1)** — no band, the page's own ground, the strip's tiles, the
key the only colour — and the five ideas A–E as photographed (design.md 3: a screen shown
as photos with a pick). Undo: the delta's PAT-63 and TR-07 lines of this date and the
build's commit. Q-124, Q-117, Q-118 stay asked. The five weak points of §22 are fixed in
the build where they can be (4 and 5), the others named at stop B.

## 24. The look built (30 Nov night) — §22 as taken in §23, for stop B
Page: `LIFEOS/review/2026-11-29/gym/build4/index.html` (opened for him); photos of the
real app on the branch, 320 × 640 (and the rest over at 360, 390); script
`build4/shot.mjs`.
**Read for it, beside §22's list:** `core/training/write.ts` (`saveExerciseSettings`),
`gym-timing.test.ts`, `engines/training/duration.ts` (`learnTiming`, `sessionSeconds`),
the session's page, `palestra/actions.ts`, `live-sample.tsx`, `live.test.tsx`.
**Premises checked in the code:** an esercizio already has its own rest (`restS`, a
catalog value, 0–600 s, read by `adviseExercise`) and a write for it with no caller — so
«kept for that esercizio» needs no new model; his seconds a rep are already learnt
(`learnTiming`), so the time left needs no placeholder.
**Built:**
- Kit (`/kit`, «Un'attività dal vivo», photos `live-320/390` rewritten): `LiveStrip`
  `note`; `ClockKey` `tone` (wait · work · none = go); `LiveFoot` `fam` in place of the
  state's tint; `StepTiles` `was`; the `Cube`'s last time as a bar when zoomed (the
  overview's tick unchanged); the wait's tile among the keys.
- Screen: `gym-control.ts` `keyTone`, `withLast`, `restTile`, `secondsLeft`; `Gym.tsx`.
- The rest: `restGym` (a server action) → `saveExerciseSettings`, which now leaves a
  field not given untouched (the setup delay stays).
**Checked on the screen (the local account):** «+» on the pausa's tile took 1:01 to 1:15,
the time left from 10 to 11 min; after a reload the tile still said 1:15; «−» down to
0:15 has no «−» left; the rest over turned the key green at «+0:17».
**Decided by Claude while building (cheap; each with its undo):**
1. *15 s a tap lands on the quarter of a minute* (1:19 → 1:15 or 1:30, then by 15).
   Undo: `restTile` in `gym-control.ts`.
2. *15 s to 10 min* (the catalog field's own 600 s cap). Undo: `REST_MAX_S`.
3. *The pausa that runs follows the tile only when it is that esercizio's own* — never
   the pause after a warm-up or at a change of esercizio (they are his averages).
   Undo: `putRest` in `Gym.tsx`.
4. *The time left does not count warm-ups to do.* Undo: `secondsLeft`.
5. *The key's minimum width 54 % of its row* (was 58 %), so the pausa's tile fits beside
   it at 320. Undo: `.k-clockkey` `min-width`.
**Measured at 320, 360, 390 × 640:** the page 640; the foot 121; the key 156 · 177 · 193 ×
44; the pausa's tile 124 × 44, its − / + drawn 28 and touched 44; no text cut.
**The weak points left (critic pass, on the photos):** on the page, first. In short: the
last time is hidden behind a done bar as high; the pausa's tile pushes the rare keys out
at 320, and is itself cut when RIR or «come ti senti» is asked; the key is dim for the
whole pausa; in the `/kit` gallery (narrower than the screen) the pausa's tile is cut;
nothing tried with a thumb.

## 25. His word on stop B of the look (29 Nov night by the clock, a new chat; whole)
«yc». Open then: stop B of the look (§24, the page `build4`, shown with its weak points),
Q-124, Q-117, Q-118. **Read as (Claude):** stop B of the look is **passed as built**
(design.md 3: «once a screen is shown as photos with a recommendation, "yc" approves it»;
the same reading as §18, §21, §23) — the weak points of §24 stay named, none is patched
(the pausa's tile against the rare keys at 320 comes back with W-26's add; the thumb is
his first real session). It does not take Q-124 (a pattern), Q-117 (the model), Q-118
(his data): they stay asked. Undo: say «the look no» and it goes back to a study.
Then, by the order: the clean-up of what the screen no longer calls, task 7 (Legs).
**Cleaned (cheap; undo: revert the commit):** `setFacts`, `fixFacts`, `numberFact`,
`whole` (`gym-tiles.ts`), `versusLast`, `doneFacts` (`gym-live.ts`) and their three words
deleted with their tests — no caller since §19 (the lit serie is changed on step tiles,
the comparison is the cube's). ACT-14 is now cited by the cube's own test
(`session-cube.test.ts`, the last time as each set's ghost); TR-22 in the delta: the
comparison is drawn, not a sentence.

## 26. Task 7 — Legs: the study (29 Nov night) — for stop A
Dates: the machine's clock says 29 Nov; §19–§24 say «30 Nov» for the same evening.
Page: `LIFEOS/review/2026-11-29/gym/legs/index.html` (opened for him); photos of the real
app at 320, the local account (its ciclo is PPLCR, Legs late, as his); a throwaway patch
(`legs/legs-on-daaf80cf.patch`; the tree restored); the replay `legs/replay.ts`.
**Read for it:** the handoff; §2, §3, §6 (Q-105 (a), conflict 2); the delta's PL-52;
`domains/plan.md` §4 (PL-30…33), §6; `design.md` whole; `engines/planning/cycle.ts`
whole; `core/plans/plan.ts` (`cycleWords`, `planTag`); `day-page.tsx` (the head, the
ciclo's line, `routines`); `DayPlanBar.tsx`; `block-items.ts` (head); kit `InfoTile`,
`PlanBox` (`ActionRow`, bands), `FactRow`; the decisions' table (`schema/plans.ts`).
**Not read:** `cycles-repo.ts` (the write: at the build), `product.md`, `model.md`,
`patterns.md` themselves, the Elenco's scheda box.

**The lines it rests on.** His 29 Nov (W-21): «Io nell'ultimo mese ho saltato
completamente le legs, le gambe, e continuano a propormelo di continuo, ma io non lo
faccio». PL-52 (delta, Q-105 (a)): «offered for removal once, as one tile where the
ciclo shows… a tap takes the step out of the ciclo, "Annulla" puts it back; refused, it
is not offered again for that step until it is done once». PL-31: «a step due stays due
and shows late». §6, conflict 2: the Piano is obsolete (rule 12) — the tile goes where
the ciclo shows on a current page. Rule 04 (VIS-111): every fact a tile. Rule 05: in
place, no pop-up. Rule 10: pieces he approved.

**Premises counted on his 29 Nov export** (the real `cyclePlan`, 21 Oct – 28 Nov, 39
mornings; his skips and one-day changes kept): the ciclo said «Legs» on **32**; on his
**19** training days (10 Push, 9 Pull since the last Legs, 20 Oct — 18 on the 27 Nov
export) it named the sessione he did **1** time; on his 20 days off it said «Riposo» 4
times. Why: by PL-31 a step never done holds the ciclo on itself. **Without Legs** (Push
· Riposo · Pull · Riposo from 21 Oct): 11 of 19, and 15 of 20.

**Built (no screen):** `engines/planning/idle.ts` `idleSteps` — the steps of a ciclo by
occurrence with 4 turns of the others and none of their own; test cites PL-52. On his
export: Legs, 19; offered from 5 Nov.
**Decided by Claude (cheap; each with its undo):**
1. *A turn of a step = one round of the others*: the sessioni of the ciclo's other steps
   since its last time, divided by how many other steps do something (his: 19 / 2 = 9
   turns). So a step is found also when he does only one of the others. Undo:
   `idleSteps`' last line.
2. *The number said is the sessioni, not the turns* («0 delle ultime 19», PL-52's own
   example). Undo: the tile's words at the build.
3. *A rest is never offered; a ciclo by date neither* (no step waits there). Undo:
   `idleSteps`' first lines.
4. *Shown on today only* — a day to come or past says nothing. Undo: at the build.

**Where the ciclo shows on a current page (Oggi):** the head's line «Ciclo PPLCR: oggi
Legs (in ritardo), poi Riposo», the key «Giornata ▾» beside it, the word under today in
the week strip. The tile goes under the line (the kit `DateNav`'s `under`).
**Two options, both the kit's own pieces (photographed):**
- **(B, Claude's pick)** `InfoTile` «Legs: 0 delle ultime 19 sessioni» and an
  `ActionRow` of two keys, «Toglila dal ciclo» · «Tienila». Measured at 320: the tile
  288 × 48, the keys 160 and 116 × 32 in a 36 row, the head + 68 px.
- **(A)** the choice tile (`FactRow`, `choose`): «Legs · 0 delle ultime 19 — nel ciclo»,
  held → «resta nel ciclo · toglila dal ciclo». + 24 px; but outside a box it has no
  ground (loose text, rule 04), 20 px high, nothing says it is held.
**The five weak points (critic pass, on the photos):** (1) B pushes the week strip 68 px
down while it is there; (2) «Legs» twice in 60 px (the line, the tile); (3) two keys of
one weight, none filled (VIS-85: the page's primary stays «Chiudi la giornata»); (4)
without Legs the ciclo is right 11 of 19, not 19 — his days off follow no count: the
Piano's rethink (step 8), not this tile; (5) the line and «Giornata ▾» above are old
pieces (free text, a pop-up) — not touched here.
**Asks to change:** nothing in the spec beyond PL-52's «Today» line at the build.
**Questions:** Q-126 (the tile), Q-127 (where «Tienila» is kept — the model).

## 27. His word on the study of Legs (29 Nov night; verbatim, whole)
«Lascia perdere, vediamo questa cosa dopo. Ragioniamoci dopo perché dobbiamo prima pensare
alle pianificazioni e ai ritmi, quindi è inutile pensarci adesso. Se l'hai già
implementato, fai quello che ritieni your call. Più che altro, hai letto quello che ho
scritto nell'Inbox?»
**Read as (Claude):** task 7 leaves this change: the tile for a step he never does is
thought with the Piano's rethink (step 8), where plans and ritmi are redone — a tile on
a ciclo that may itself change is wasted. Q-126 and Q-127 are not answered: moved, with
his words, to BACKLOG W-32 (step 8). PL-52 stays in the delta as taken (Q-105 (a)),
«Today: not built».
**Decided by Claude («your call»):** the rule `idleSteps` (`engines/planning/idle.ts`,
its test, no caller, no screen) **stays** — it is what §26's numbers were counted with,
and step 8's study starts from it. Undo: `git revert f7ecba0a` for the code alone (the
study's text stays). The inbox: not read before he asked — one open line, on the day's
main graph; moved to BACKLOG W-31 (step 6).

## 28. Task 8 — the run: the model's study (29 Nov night) — for stop A
His «yc» (29 Nov night, whole: «yc»), offered as «type `yc` to go on with task 8».
Page: `LIFEOS/review/2026-11-29/gym/run/index.html` (opened for him): a picture on his
runs of 22 and 28 Oct, blocks A–D (memory «model as picture»); it draws the idea, not
the look. Nothing built.
**Read for it:** §2 F, §3, §6 (Q-104 (a), conflicts 1 and 3); the delta's TR-40;
`domains/training.md` §5 (TR-40…43); Q-104 as asked (BACKLOG «Done»); W-26; ORCA
OBJ-16; `core/training/activity.ts`, `aggiungi/attivita/actions.ts`; `kinds/builtins.ts`
(`session`, `trip`, `activity`); `energy/day.ts` (`daySteps`), `energy/read.ts` (the
sessioni's and the trips' rows), `expenditure/acsm.ts`; his 7 cardio sessioni and 7
tragitti on the 29 Nov export.
**Not read:** `dossiers/activity.md`, `movement.md`; the tragitto's box and add (step 3's
build); `convert/`; the plans' readers of `durationMin`.

**The lines it rests on.** Q-104 (a): «its own thing in this change, one durata, added
in place; `/aggiungi/attivita` deleted; his 7 old ones untouched until he runs a script».
The delta's TR-40: «the run is its own thing with one durata, not a sessione holding one
serie». CLAUDE.md: «totals = parts, computed on read, never stored». Rule 01: one model,
never one type first. PRD-02: a domain without data gets no new structure. W-26: adding
is redone whole. His §27: plans and ritmi come first.

**Premises counted on his 29 Nov export.** 7 cardio sessioni (2 Tapis roulant, May; 5
Corsa, 1–28 Oct); none since 28 Oct. One fact in three places: the sessione's span, its
`durationMin`, the serie's `durationS`. They agree on the 5 imported alike; on **22 Oct:
1 min · 1 min · 63 min (9 km)**; on **28 Oct: 1,3 min · 1 min · 49 min (no km)**. The
day's energy reads the serie (`read.ts` `cardioMin`), so his kcal were right; the box
said «1 min». `rpe` on 0 of 7; bike and cyclette 0. 7 tragitti (4–5 Nov): 4 «misto», 3
«a piedi».
**Found in the code:** the tragitto's kind (`trip`) is an interval with `mode` — whose
choices already hold `run` and `bike` — `distanceKm`, a percorso; `daySteps` already
costs a tragitto wholly on foot («walk», «run») by ACSM from its metres and its span,
and counts its steps once with the phone's reading. A tragitto with no metres counts
nothing; a trip carries no slope.

**Options weighed.** (a) **the run is a tragitto «di corsa»** — no new type, word or
page; one durata (the span); two rules to add: no km → the run's band over its minutes
(TR-41), a «pendenza» for the treadmill; the add is the tragitto's own, as it is. (b) a
type of its own beside the tragitto: two things nearly the same (against rule 01). (c)
it stays a sessione, the three durations made one: smallest, but not Q-104 (a)'s «its own
thing». (d) put off like Legs: he has not run for a month. **Claude's pick: (a)** — it
is Q-104 (a) with the least new, and conflict 3 (the word «attività») goes away.
**Weak points:** (1) the tragitto's box and add were not opened for this study — «the
add as it is» is assumed from step 3's «per ora ok»; (2) no burn was computed for the
two runs as tragitti (the formula is the same, not proven on his numbers); (3) fatica
and TR-42, TR-43 (pace trend, load) have no place on a tragitto yet — 0 data; (4) the
7 old ones stay sessioni until his script: for a while both shapes exist; (5) a run is
then «movimento», not «allenamento», in every count by area — not checked what reads
that.
**Question:** Q-128 (the model; «yc» does not take it).

**His «yc» after §28 (29 Nov night; whole: «yc»).** Open then: Q-128, Q-124, Q-117,
Q-118 — «yc» takes none (the model, a pattern, his data). Nothing decided by it. The
work that needs no pick was done instead: weak points 1, 2 and 5 of this study checked.
- *(2) the kcal:* a cardio serie and a tragitto on foot call the same `acsmMet(metres,
  minutes)` (`energy/day.ts` 121 and 213): 22 Oct, 9.000 m in 63 min = 142,9 m/min, over
  the run's 134 → the run equation, 9,2 MET either way. Only the slope differs: a
  sessione passes it, a tragitto has none (D2).
- *(5) the area:* `trip` and `session` have the same family, class and domain in the
  registry («train», «activity», «training»): a count by area does not move. A count of
  «sessioni» (Andamento's «Allenamento») would lose the runs — an obsolete page (rule 12).
- *(1) the add — **wrong as written above**:* a tragitto is logged only **along a saved
  percorso** (`logTrip(route, …)`: the mode, the km and the minutes are the percorso's);
  one tap, no number typed. So a run «di corsa» today needs a percorso of its own («Giro
  9 km», corsa) and comes out with that percorso's km and minutes; a run of another
  length has no way in. Not found: a place where a logged tragitto's km are changed.
  So (a) is not «the add as it is»: typing a durata and km on a tragitto is new adding
  — W-26's ground (step 5: «l'aggiunta va rifatta tutta»; «no more work on the add»).
**Claude's pick, changed by this:** **(a) as the model, built with step 5's add** — TR-40
says now what a run is; nothing is built in this change; `/aggiungi/attivita` stays
until the new add replaces it; his 7 stay sessioni. Then the gym change can close.

## 29. His word on Q-128 (29 Nov night; whole)
«yc» — his third in a row, this one to a reply that held one question only, Q-128, with
Claude's pick written out («(a)… decided now and built with step 5's new add… answer
with a letter»). **Read as (Claude): Q-128 (a) as recommended.** The question was marked
«the model: "yc" does not take it» so that it would not be swept with others unseen;
here it was the one thing asked and he answered it with «take your pick». What it does:
one rule's text (TR-40), no code, no data, no migration. **Undo:** say another letter —
TR-40's line in `domains/training.md` and BACKLOG W-33 change, nothing else exists.
Q-124, Q-117, Q-118 were not asked in that reply and stay open.
**So:** TR-40 written (delta, then `training.md`); the build — a tragitto with typed
minutes and km, the band with no km, «pendenza», `/aggiungi/attivita` deleted, the
script for his 7 old runs (his data: asked then) — is BACKLOG W-33, with step 5's add.
**The change closes:** tasks 1–6 built and passed, 7 put off (W-32), 8 decided and put
with step 5 (W-33). The delta is merged into the spec; the folder goes to `archive/`.

## Questions for stop A of the control
Q-115 and Q-116 are answered (§16); Q-119, Q-120, Q-121: (a) each (§18). As asked:
- **Q-119** The control of §17: (a) **yes, built as kit pieces, then the screen**
  (Claude's pick) · (b) yes, with changes · (c) no.
- **Q-120** «Rifai» on a past set: (a) **it goes back to «to do» in its place, its
  numbers kept; its old time replaced only when done again; the other sets do not move**
  (Claude's pick) · (b) no redo: changed or taken only.
- **Q-121** The «?» tile: (a) **one tile, the lowest criterion and what to do about it,
  «?» a small icon in it** (Claude's pick) · (b) left for the voto's own step.

## Questions for stop B
Q-106…Q-114 are answered (§9, §10, §12, §14). Answered in §20: stop B (the shape yes,
the look no) and Q-122 (a). **Open, for the study of the look:**
- **Q-123** «L'attesa iniziale tra riposo e set»: (a) **the planned rest shown and changed
  on the key's row (− 15 s / + 15 s), kept for that esercizio; no countdown before a set**
  (Claude's pick: TR-15 was removed by his Q-101 (a)) · (b) also the seconds to get in
  place, counted before the set's clock starts (TR-15 back, changeable) · (c) both, as he
  says.
- **Q-124** «In trasparenza… i dati passati… vale per tutto»: (a) **a pattern for every
  instrument (bars, cube, trend): the last time faint behind the present, one rule in
  `visual.md`, shown first on the gym and one food instrument** (Claude's pick) · (b) the
  gym only, for now.
- **Q-125** (§22) The foot's ground: (1) **no band, the page's ground, the key the only
  colour** (Claude's pick) · (2) the control as the box's twin · (3) the band kept, tinted
  by the sessione. With it: the letters A–E he would change or drop.
Q-123: (a), his «yc» (§21).
As asked before §20:
- **Stop B:** is this the gym's screen? The letters A–G of what he would change.
- **Q-122** The rare keys are cut at the edge when a tile is asked beside the key
  (photo A): (a) **left as it is: the row scrolls, the key stays the largest** (Claude's
  pick) · (b) the key 50 % of the row when a tile is asked · (c) the asked tile moves up,
  beside the step tiles.

## Question for stop A of task 8 (§28)
- **Q-128** *(the model: «yc» does not take it)* What is a run? (a) **a tragitto «di
  corsa»: the kind that exists, one durata, the band when there is no km, a «pendenza»
  for the treadmill — decided now, built with step 5's add** (Claude's pick, changed
  after the check of the add: a tragitto is logged only along a saved percorso) · (b) a type of its own beside the tragitto · (c)
  it stays a sessione, its three durations made one · (d) not now, with plans and ritmi.

## Questions for stop A of task 7 (§26)
- **Q-126** PL-52's tile: (B) **an info tile and two keys («Toglila dal ciclo» ·
  «Tienila») in Oggi's head under the ciclo's line, today only** (Claude's pick) · (A)
  the small choice tile there · (C) no tile on Oggi: on the scheda's box in the Elenco.
- **Q-127** *(the model: «yc» does not take it)* Where «Tienila» is kept: (a) **a
  decision of its own (`cycle_step_kept`: the ciclo, the step), beside `cycle_skip` and
  `cycle_override` — one migration, a new word in the decisions' check, no row touched**
  (Claude's pick) · (b) a field on the ciclo: no migration, a second home for a ciclo's
  decisions.

## Questions for stop A (answered: §6)
Q-101 the gym's shape · Q-102 what leaves · Q-103 the proposals · Q-104 the run · Q-105 Legs.

## Not in this change
The lane and the day's signals (step 7); the Piano's rethink (step 8); the esercizio's and
the scheda's boxes in the Elenco beyond what the gym needs; any write to his data (the runs'
script is asked apart).

## Stop
- **Stop A:** passed 29 Nov (§6).
- **Stop B:** the real gym screen as photos at 390/360/320, each state, with the replay's
  numbers before and after. *Shown twice on 29 Nov, refused twice (§9, §10).*
- **Stop A of the screen (the usability study, §11):** refused as drawn (§12).
- **Stop A again (the standards, §13):** passed in part 29 Nov (§14): the ground is B, G,
  H; the control is redone.
- **Stop A of the control (§15, the priority study):** shown 30 Nov on real pieces
  (five states at 320); refused as drawn (§16): Q-115 = over and under the cube, Q-116
  (a). **Again 30 Nov, §17: passed (§18, his «yc»);** then its piece in `/kit`, then
  the screen; stop B.
- **Stop B, third showing (§19, 30 Nov):** the real screen built from §17, seven photos
  at 320 and the rest at 360 and 390. **Passed in its shape, not in its look (§20).**
- **Stop A of the look (§22, shown 30 Nov night):** three options of the foot on the real
  screen, five ideas A–E. **Passed (§23, his «yc»: Q-125 (1), A–E as shown).**
- **Stop B of the look (§24, built 30 Nov night):** the real screen, six states at 320.
  **Passed (§25, his «yc»); Q-124 still asked.**
- **Stop A of task 8 (§28, shown 29 Nov night):** the run as a picture on his 22 and 28
  Oct. **Q-128 (a), §29.**
- **Stop A of task 7 (§26, shown 29 Nov night):** the replay's numbers, the tile's two
  options on Oggi's head. **Put off by him (§27): to step 8, BACKLOG W-32.**
