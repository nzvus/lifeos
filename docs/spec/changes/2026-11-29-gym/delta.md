# Delta — the gym

Written after stop A (proposal §6: (a) × 5). Each row cites its ORCA cell or its zoom. TR-30
and TR-31 (the reps rule) got their text at task 5, picked by the replay (proposal §7).

## ADDED

(the run's object and its rows: at task 8, with their numbers on his export)

## MODIFIED

- **PAT-63** (patterns.md, Z3; OBJ-77, REL-58) **Timer** capture for interval types (set,
  rest, run, study): states, saved instants, resume after closing; without network the voci
  wait on the phone and leave by themselves when it returns, shown «da inviare». **A live
  activity takes the whole screen** (his 29 Nov, stop B: «tutto lo schermo con robe di
  scorrimento, priorità per quello… non solo in una tile»): its parts down the page, each as
  large as its priority asks, the page scrolling — never one Box, never a form. In order:
  the clock (the kit `Timer`, the largest thing); the set of now or the next one, its load
  and reps as tiles held to change (PAT-13); at rest the serie just done against the last
  time and the record (ACT-14); the session's cube, zoomed on the esercizio of now
  (PAT-106: done solid, proposed dashed, the last time behind) — a tap on a bar changes that
  serie (ACT-13), a tap on another esercizio goes there; the voto so far; what came before;
  the other verbs in one sideways row. **The one primary is fixed at the foot**, under the
  thumb, always in view («Serie fatta» · the next set). The pieces are the box's approved
  ones given the page's room (PRD-30): the place sizes them, it draws nothing. No dots row,
  no «Da fare» list, no auto mode. [Q-101 (a) as answered again at stop B]
- **TR-03** (domains/training.md §1, Z5; OBJ-06) **Warm-ups are generated**, skippable. An
  exercise he did at least four times gets a ramp only when he did one in at least half of
  its last four times. An exercise with fewer past times: a ramp when no exercise done
  before it today had its primary muscle group as primary, and its first work load ≥ 2 ×
  the load step; once he did it four times his habit decides alone, wherever the exercise
  comes in the session (`rampHabit`). The ramp is his own when ≥ 5 past ramps of the same length exist (median %
  of the first work load and median reps per step), else 50 % × 8, 80 % × 3. Loads round
  down to the step; never 0, never the work load, never twice the same. The «serie di
  avvicinamento» follows the same test of his last four times. [Q-103 (a); on his export a
  ramp was asked on 124 exercises and done on 42; with this rule on 47, done on 31]
  — Today: built (`engines/training/warmups.ts`).
- **TR-07** (domains/training.md §1, Z5; OBJ-77) The gym timer (a PAT-63 instance) has two
  states while it runs, **serie** and **pausa**, between prima and finita (⇄ Riprendi); one
  primary per state («Serie fatta» · the next set's tile). The next set starts when he taps
  it or its bar; its stored start is that instant. No «Inizia» with a setup countdown.
  Rebuilt from saved instants on every load. [Q-101 (a)]
- **TR-30** (domains/training.md §4, Z5; OBJ-06) **Proposal** for an exercise (MOD-51):
  double progression on its movement pattern's guide (`GUIDES`). **The load goes up one
  step** when every working set of his last session was at one load and reached the top of
  the range; then back to the bottom: the **last** set aims at the bottom (TR-31's drop puts
  the first higher, never over the top); the same after a step down (TR-32), so no set is
  proposed under the range. **Else the load stays** and TR-31 gives the sets. A tempo and
  cardio +10 %. No pattern: last sets; nothing: 3 × 10. [TRAIN-25, TRAIN-29, E6; ACSM 2009;
  Q-103 (a): by replay the rule before (first set at the top, none under the range, twice)
  asked more load on 18 exercises and he took it on 5; this one on 8, taken on 5]
  — Today: built (`progression.ts` `nextTarget`).
- **TR-31** (domains/training.md §4, Z5; OBJ-06) **When the load stays, the sets are his
  last time's, set by set**: each with its own load (a set he did lighter stays lighter) and
  its reps — the better of his last two times where that set had the same load, so one bad
  day never lowers the plan — and **one more rep on the weakest set** (the first of the
  lowest) while it is under the top of the range; none after a set too hard (TR-32). When
  the load moves, set i loses his learnt drop × i (median over the last 6 sessions of reps
  lost per set at one load, ≥ 0; bodyweight is one load). Number of sets = the more of the
  last two sessions. [TRAIN-05, tr §5.5; Q-103 (a): on his 29 timed sessioni «as done or
  one more» went from 55 % to 64 % of the sets at the proposed load, «two or more over what
  he did» from 29 % to 15 %] — Today: built (`plan.ts` `asLastTime`, `advice.ts`).
- **TR-40** (domains/training.md §5, Z5) the run is its own thing with one durata, not a
  sessione holding one serie; text at task 8. [Q-104 (a)]
- **PL-52** (domains/plan.md §6, Z5; OBJ-28) A ciclo's step not done in its last 4 turns is
  offered for removal once, as one tile where the ciclo shows («Legs: 0 delle ultime 18 —
  la tolgo?»): a tap takes the step out of the ciclo, «Annulla» puts it back; refused, it
  is not offered again for that step until it is done once. A food blocco keeps the old
  measure (saltato or not done on ≥ 75 % of its days in 4 weeks). [Q-105 (a)]
- **OBJ-77**, **ACT-13**, **ACT-14** — rewritten in `orca/` (a whole screen; a serie changed
  on its tiles or its bar; the comparison as tiles at rest).
- **ATT-20** | OBJ-05 | prontezza — one tile in the box's head, no section (Q-102 (a)); its
  row changes at task 6.

## REMOVED

- **TR-14** (Z5; OBJ-06) Superset (0 uses on his export). [Q-102 (a)]
- **TR-15** (Z5; OBJ-77) Start delay: «Inizia» and its countdown (Q-101 (a), not (c)).
- **TR-16**, **TR-17** (Z5; OBJ-77) Auto mode and its «presunte» sets (0 sets on his export); MOD-12
  stays for the other types. [Q-102 (a)]
