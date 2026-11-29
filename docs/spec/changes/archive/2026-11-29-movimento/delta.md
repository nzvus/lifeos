# Delta — movimento

Round 1 (the engine and its use). Round 2 adds its rows (ATT-159, ATT-160, the actions)
before stop A. Each row cites its ORCA cell or its zoom.

## ADDED

- **BD-45** (domains/body.md §5, Z5; OBJ-48) **Movimento by the hour** is a state read by
  the signals' engine (MOD-65): **in moto** inside a span (a sessione, a tragitto);
  between two placed readings **fermo** when the steps made outside the spans are under
  5 000 ÷ 16 an hour (the sedentary line of 5 000 a day over 16 waking hours; Tudor-Locke &
  Bassett 2004), else in moto; where nothing was read, **non so** — never a guess (PRD-22).
  WHEN the day has under three placed readings or spans THEN nothing is read from their
  distribution (MOD-65). — Today: built (`core/engines/signals` `motionSpans`,
  `core/energy/hours.ts`); drawn nowhere yet.

- **ATT-159** | OBJ-09 | ora della lettura | — | time | rhythm | rail | 0 | — | ◐ | BD-40,
  MOD-65, ACT-19 — written in `orca/attributes.md` with its tile: a reading from the dock is a
  box on the rail at its minute (`features/day/readings.ts`).
- **ATT-160** | OBJ-09 | incremento dalla lettura prima | — | amount | name | word | 1 | — | ○
  | his W-20 «mostrarli come incrementi» — written in `orca/attributes.md`; a tile «Da prima
  + n» in the open box of every placed reading after the day's first (`BOX_PLAN`,
  `features/box/plan.ts` `HANDS.steps`).

## MODIFIED

- **MOD-65** (model.md §6, Z2) — the text stands; its «Today» line: partial — the engine
  is built (`core/engines/signals`: by sum, by reading, by decay, by rate, the state); its
  first readers are the day's steps, the spend by the hour and movimento
  (`core/energy/day.ts` `daySteps`, `hours.ts` `dayHours`); water, caffeina, creatina and
  the day's kcal curve still have their own formula (steps 5, 7; caffeine's is tested equal
  to the engine's decay); `core/kinds/signals.ts` is read by one test.
- **BD-40** (domains/body.md §5, Z5; OBJ-09) — the text stands; its «Today» line: partial
  — every reading of the day is read, the last placed one, the closing one or the spans on
  foot, the largest (`core/energy/day.ts` `daySteps`); the forms still ask one count a day
  with no hour (round 2).
- **BD-43** (domains/body.md §5, Z5; OBJ-08, ATT-80, REL-78) A tragitto is a shortcut and a
  **span**: one tap logs a repeated trip (MOD-14, PAT-60), from – to, by what means, with
  its part on foot. Its steps on foot (metres ÷ 0,415 × height; a run 165 a minute, BD-41)
  **detail** the readings around it: placed in its span, never added to them; two spans on
  foot that overlap count once, the longer. On a day with no reading they count alone. The
  energy prices its part on foot by distance and time (BD-15) inside the day's «Passi»
  piece (BD-24) and takes those steps out of the reading first (BD-41), as for a run in a
  sessione; a walk or a run takes the trip's own minutes, a trip that also rides takes its
  part on foot at 80 m a minute (the usual walking pace, Bohannon & Andrews 2011).
  [BODY-27, BODY-01, BODY-31, x05; his W-20, Q-84 (a), 29 Nov; count-of-day `tables.md` §4
  R3, R4, R6, R8] — Today: built for the energy (`core/energy/day.ts` `daySteps`) and for its
  add: a percorso's row in the «+» panel logs it in place (ACT-18,
  `aggiungi/rank-actions.ts` `tripNow`, `core/movement` `tripEnd`); a new percorso is still
  made on an old page.
- **BD-32** (domains/body.md §4, Z5; OBJ-43) The day's line, live: «Speso finora» is the
  spend's level at this minute from the signals' engine (MOD-65 «by rate»): a sessione, a
  span on foot and the steps between two readings where they happened, the rest of the
  day's total with the clock from the day's start; «a fine giornata» = the whole day +
  previste (BD-16); a past day: its total. WHEN the day ends THEN «finora» equals the day's
  total. [BODY-02; MOD-65] — Today: built (`features/day/burn.ts` `daySpend`,
  `core/energy/hours.ts`).
- **OBJ-48** | movimento | in moto · fermo · non so through the day, from sessioni, tragitti and the steps between two readings | signal | — | motion | ◐ | MOD-65, BD-45, reframe §12, his W-20
- **PAT-99** (patterns.md §6, Z3) **The dock («Al volo») is what is still worth a tap today**
  (his 29 Nov: «il dock va completamente ripensato e deve essere modificabile e
  personalizzabile… una specie di consiglio»): one strip stuck above the bar on Oggi, a chip
  for each thing — an assunzione at its dose, the day's passi, the water — sideways, none with
  a fixed place or width (a long name is cut by its width; the water leads nothing). A chip is
  its drawing, its name, the count now when it has one, what a tap adds; one tap logs, the
  toast says it with «Annulla». **A chip leaves when its thing is done for the day**: an
  assunzione taken as many times as he usually takes it in a day (MOD-51's standard: the
  median of the days he took it, from 3 days up, else once), the water once the day's need is
  drunk; the passi stay — a count is never done. The row: what he put in, in his order; then,
  unless he took them out, the assunzioni taken most in 28 days (up to four in the row), the
  passi, the water. WHEN he taps «Modifica» THEN he changes what is in it, its order and each
  step (passi a tocco, 100…5 000 by hundreds, 500 at first; the water 250 or 500 ml); each
  tap saves; all of it lives in his settings. The one shortcut kept (his «yc», §113).
  **The edit is the strip itself, never a sheet** (his «yc» on Q-98 (a), 29 Nov; rule 05): its
  chip is held at the strip's right edge, outside the sideways row (VIS-110), and reads
  «Fatto» while on; every chip is then «‹» (one place earlier) · its name · «×» (out), and
  above the strip sit what is outside, each led by «+», and each step of a thing in the dock
  as a tile (− n +). Kit: `Dock` ✓. — Today: built (`packages/kit/src/Dock.tsx`,
  `features/day/DayDock.tsx`, `core/account/dock-row.ts`).
- **ACT-19** (orca/actions, OBJ-09) | OBJ-09 | log | a reading at its minute, from the dock: a tap is the count shown
  plus his step, held the count is typed whole; a reading is the count at its minute (a second
  tap in that minute changes it); stored and read as readings, never a sum of taps — a count
  typed again lower corrects them | BD-40, Q-84 (a), his 29 Nov «per intero, ma anche con
  incrementi» |
- **BD-40** (domains/body.md §5, Z5; OBJ-09) — the text stands, with one line added: **a period reads a day by its last reading
  by the hour** (or the closing one, with no hour, when it holds more), never the largest of
  the day — so a count typed again lower corrects the taps before it. «Today»: built — every
  reading of the day is read (`core/energy/day.ts` `daySteps`); a period's readers take the
  last by hour (`core/engines/signals` `totalByDay`: Andamento, Obiettivi, Legami, the
  tracker); a count at an hour is a reading of its own, one with no hour replaces the day's
  closing one (`core/entries` `readingOf`).
- **ATT-26**, **ATT-80**, **ATT-81**, **ATT-89**, **ATT-90**, **ATT-91** (orca/attributes;
  OBJ-09, OBJ-08, OBJ-29; Q-100 (a), his «yc» 29 Nov) — in piedi (ore), a tragitto's a piedi
  (m), minuti a piedi, a percorso's km, durata (min), a piedi (m): **reach · bar → name ·
  word**, reference «—». An amount with no goal of his is a number on its tile, changed
  where it is (as ATT-118, types-left R8). Written in `orca/attributes.md`, `BOX_PLAN` and
  the registry's fields (`question: "name"`); `box-baseline.json` 11 → 8.
- **PAT-108** (patterns.md §3, Z3) — the text stands; its «Today» line: built for 12 types
  (the percorso: `features/library/route-box.tsx`, `HANDS.route`); 8 baseline lines; a voce
  that is not a pasto shows no sentence and no pill — a previsto's origin alone (ATT-143) —
  by one rule at the door (`features/day/voce-face.ts`): its contesto is a tile (ATT-144),
  the passi's burn a fact of their panel (ATT-98), every field a box shows has its word
  (`day/words.ts`); the photos wait for his word (stop B).
- **OBJ-29** | percorso — its box in the Elenco: shut, its name and its uses (ATT-113); open,
  modo · km · durata · a piedi as tiles changed in place (PAT-13), one actions row with its
  map. Made on the old page until step 5 (his W-26).
