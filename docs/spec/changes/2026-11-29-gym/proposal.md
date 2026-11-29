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

## Questions for stop A (answered: §6)
Q-101 the gym's shape · Q-102 what leaves · Q-103 the proposals · Q-104 the run · Q-105 Legs.

## Not in this change
The lane and the day's signals (step 7); the Piano's rethink (step 8); the esercizio's and
the scheda's boxes in the Elenco beyond what the gym needs; any write to his data (the runs'
script is asked apart).

## Stop
- **Stop A:** passed 29 Nov (§6).
- **Stop B:** the real gym screen as photos at 390/360/320, each state, with the replay's
  numbers before and after.
