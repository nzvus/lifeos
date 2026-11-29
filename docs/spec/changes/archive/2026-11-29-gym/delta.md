# Delta — the gym

Written after stop A (proposal §6: (a) × 5). Each row cites its ORCA cell or its zoom. TR-30
and TR-31 (the reps rule) got their text at task 5, picked by the replay (proposal §7).

## ADDED

(the run's object and its rows: at task 8, with their numbers on his export)

## MODIFIED

- **PAT-63** (patterns.md, Z3; OBJ-77, REL-58) **Timer** capture for interval types (set,
  rest, run, study): states, saved instants, resume after closing; without network the voci
  wait on the phone and leave by themselves when it returns, shown «da inviare». **A live
  activity takes the whole screen, in its type's own look** (his 29 Nov, §9, §12, §14:
  «tutto lo schermo» · «riprendere lo stile del tipo, aggiungere una UI più da controllo,
  da sessione live e basta» · «lo sfondo principale sia B, G, H»): no page header, no
  section title. **The ground** is what the type's Box shows — for a sessione the cube
  (PAT-106: done solid, proposed dashed, the last time behind; a tap on a bar lights that
  serie, ACT-13), the exercises' chips (a tap goes there) and the voto's row. **The
  control** is one thing over it, designed whole by priority (VIS-110): the clock, the
  lit set's numbers, the one primary and the other verbs, with the facts a hand needs
  beside them. Its controls are the kit's size (VIS-05: drawn small, touched at 44),
  never enlarged; every text in a tile (VIS-111). No dots row, no «Da fare» list, no auto
  mode. **Three parts** (his §16, his «yc» on Q-119 (a), §18): *over the ground*, what
  informs — the activity's advancement (for a sessione «serie n di N» and one segment per
  exercise in its muscle's colour, as wide as its sets, full when done, the one of now
  marked) and the way out; *the ground*, with the lit serie ringed; *under it, fixed at
  the foot*, the control — the lit serie's numbers as step tiles (− n +), then **one
  primary that is the clock**: its word is what a tap does, its number the rest left (the
  serie's seconds while it runs, «+m:ss» past the rest), and it fills as the rest passes;
  the rare verbs after it. What the ground already says (the last time, the record) is
  not repeated in the control (PRD-29). A fact never has a key's look. **What is asked
  beside the key is a tile** (a choice, never a key): for a sessione RIR on a lit past
  serie and after an esercizio's last one, «come ti senti» before the first. **Under the
  voto's row, one tile**: the criterion that lost most points and what to do about it,
  with «?» small at its end, the way to «Come valutiamo» (PAT-51; his §16, Q-121 (a)) —
  no «?» key of its own. [Q-101 (a) as answered at stop B, then §12, §14, §16, §18]
  **The look** (his §20, his «yc» on Q-125 (1), §23): the control stands on the page's
  own ground — no band, no state tint — with the strip's tiles; **the key's colour is the
  state**: dim and filling in the type's colour while he waits, green when a tap starts
  (before a serie, and from the instant the wait is over, counting up), the type's colour
  while he works (VIS-85: still the one filled primary). The strip has a second line: the
  part of now by name in its colour, and the time left. **The last time is behind and
  beside the present**: a faint bar with a dotted top behind each column of the cube
  (done and to do), and after each number's name on the lit serie's step tiles
  («···· 10»). **The wait's length is a step tile after the key** (Q-123 (a)).
  — Today: built (kit `LiveStrip` with `note`, `LiveFoot`, `ClockKey` with `tone`,
  `StepTiles` with `was`, the `Cube`'s `mark` and last-time bar, `InfoTile`'s `why`;
  `features/training/Gym.tsx`, `gym-control.ts`).
- **TR-03** (domains/training.md §1, Z5; OBJ-06) **Warm-ups are generated**, skippable. An
  exercise he did at least four times gets a ramp only when he did one in at least half of
  its last four times. An exercise with fewer past times: a ramp when no exercise done
  before it today had its primary muscle group as primary, and its first work load ≥ 2 ×
  the load step; once he did it four times his habit decides alone, wherever the exercise
  comes in the session (`rampHabit`). The ramp is his own when ≥ 5 past ramps of the same length exist (median %
  of the first work load and median reps per step), else 50 % × 8, 80 % × 3. Loads round
  down to the step; never 0, never the work load, never twice the same. The «serie di
  avvicinamento» follows the same test of his last four times. **He grows or shrinks the
  ramp one warm-up at a time** («+ Riscaldamento» · «− Riscaldamento», 0 to 3, never under
  the ones done; his 29 Nov, §10: «l'aggiunta del riscaldamento deve essere graduale»;
  Q-112 (a)): the ramp of n sets is his own of that length when ≥ 5 exist, else the
  default by length — 1: 80 % × 3 (the approach set) · 2: 50 % × 8, 80 % × 3 · 3: 50 % × 8,
  65 % × 5, 80 % × 3 (from 50 to 80 % evenly, the reps falling 8 → 3). No «Senza
  riscaldamento», no chip that marks a set a warm-up. [Q-103 (a); on his export a
  ramp was asked on 124 exercises and done on 42; with this rule on 47, done on 31; Q-112]
  — Today: built (`engines/training/warmups.ts` `rampsByLength`, `defaultRamp`).
- **TR-07** (domains/training.md §1, Z5; OBJ-77) The gym timer (a PAT-63 instance) has two
  states while it runs, **serie** and **pausa**, between prima and finita (⇄ Riprendi); one
  primary per state («Serie fatta» · the next set's tile). The next set starts when he taps
  it or its bar; its stored start is that instant. No «Inizia» with a setup countdown.
  Rebuilt from saved instants on every load. **A past serie** (a tap on its bar, ACT-13)
  is changed with its times kept, taken, or **done again** («Rifai», his §16, Q-120 (a)):
  it goes back «to do» in its place with its numbers; its stored times are replaced only
  when it is done again; no other serie's times or the running rest move. At rest − / +
  act on the next serie (Q-116 (a)). [Q-101 (a); Q-116, Q-120] — Today: built
  (`Gym.tsx`: «Rifai» is kept on the phone until the serie is done again, then saved in
  its own place; a reload before that leaves the serie as it was). **The pausa's length
  is his** (his §20, Q-123 (a)): shown after the key and stepped 15 s a tap (15 s to 10
  min); it is the esercizio's own rest (`restS`, kept for it from then on), and the pausa
  that runs follows when it is that esercizio's. No countdown before a serie. The strip's
  time left: each working serie to do at his own seconds a rep, the pausa after it, the
  change between esercizi (`secondsLeft`; warm-ups not counted).
- **TR-22** (domains/training.md §3, Z5; OBJ-05) A set's comparison with the last time is
  **drawn, never a sentence and never a %**: on the cube the last time is a faint bar
  behind each set (ACT-14, PAT-106), and on the lit serie's step tiles its number stands
  after the name («···· 10», PAT-63). With no comparable: nothing. [his §16–§18: the
  tiles «l'ultima volta · record» taken away as a repeat of the cube (PRD-29); §23, C;
  n06, MOD-50] — Today: built (`session-cube.ts` `last`, `gym-control.ts` `withLast`).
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
- **TR-40** (domains/training.md §5, Z5; OBJ-08) **A run is a tragitto «di corsa»** (the
  tragitto's own kind and mode, BD-43), never a sessione holding one serie: one voce, one
  durata — its span — its km, its percorso when it has one. With no km it costs the
  run's band over its minutes (TR-41) and gives no steps; the treadmill is one with no
  percorso and a «pendenza». A gym sessione may still hold a cardio esercizio with a
  timed serie. Fatica and heart rate: not now (0 on his export, PRD-02). [Q-104 (a),
  Q-128 (a); his 22 Oct run: 1 min · 1 min · 63 min in three places] — Today: not built
  (a run is still a sessione of one cardio esercizio: `core/training/activity.ts`,
  `/aggiungi/attivita`; built with step 5's add, BACKLOG W-33).
- **PL-52** (domains/plan.md §6, Z5; OBJ-28) A ciclo's step not done in its last 4 turns is
  offered for removal once, as one tile where the ciclo shows («Legs: 0 delle ultime 18 —
  la tolgo?»): a tap takes the step out of the ciclo, «Annulla» puts it back; refused, it
  is not offered again for that step until it is done once. A food blocco keeps the old
  measure (saltato or not done on ≥ 75 % of its days in 4 weeks). [Q-105 (a)] — Today: not built
  (the rule that finds the step: `engines/planning/idle.ts` `idleSteps`; the tile waits
  for the Piano's rethink, BACKLOG W-32).
- **VIS-111** (visual.md, Z3) adds, after «A tile fills its row or fits the tiles beside it
  (W-12).»: **Free text in a tile is two lines at most; a tile that needs more holds tiles —
  each further line is a tile inside it; three lines of text, never. Well spaced, legible.**
  An exception is named where it is made. [his 29 Nov, gym proposal §14: «a meno che non
  siano tile nelle tile… tre righe no… se è testo libero massimo due righe»; Q-114]
- **OBJ-77**, **ACT-13**, **ACT-14**, **ACT-17** — rewritten in `orca/` (a whole screen in
  three parts; the lit serie changed on its step tiles, a past one by its bar, «Rifai»; the
  comparison is the cube's, no tiles — task 6e).
- **ATT-20** | OBJ-05 | prontezza — one tile beside the key before the first serie, a
  choice; no section (Q-102 (a)); its row changed at task 6e.

## REMOVED

- **TR-14** (Z5; OBJ-06) Superset (0 uses on his export). [Q-102 (a)]
- **TR-15** (Z5; OBJ-77) Start delay: «Inizia» and its countdown (Q-101 (a), not (c)).
- **TR-16**, **TR-17** (Z5; OBJ-77) Auto mode and its «presunte» sets (0 sets on his export); MOD-12
  stays for the other types. [Q-102 (a)]
