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
  R3, R4, R6, R8] — Today: built for the energy (`core/energy/day.ts` `daySteps`); its add
  is still an old page (round 2).
- **BD-32** (domains/body.md §4, Z5; OBJ-43) The day's line, live: «Speso finora» is the
  spend's level at this minute from the signals' engine (MOD-65 «by rate»): a sessione, a
  span on foot and the steps between two readings where they happened, the rest of the
  day's total with the clock from the day's start; «a fine giornata» = the whole day +
  previste (BD-16); a past day: its total. WHEN the day ends THEN «finora» equals the day's
  total. [BODY-02; MOD-65] — Today: built (`features/day/burn.ts` `daySpend`,
  `core/energy/hours.ts`).
- **OBJ-48** | movimento | in moto · fermo · non so through the day, from sessioni, tragitti and the steps between two readings | signal | — | motion | ◐ | MOD-65, BD-45, reframe §12, his W-20
