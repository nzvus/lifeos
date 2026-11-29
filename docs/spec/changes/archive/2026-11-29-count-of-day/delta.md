# Delta — the count of the day

From stop A: his «yc» of 29 Nov took (a) on Q-88…Q-91. Each row cites its ORCA cell or its
zoom. **Merged into the spec 29 Nov**: MOD-65, MOD-54, MOD-63, BD-40, BD-43, OBJ-09, OBJ-48,
OBJ-80…82, REL-73…80, ACT-19, ATT-80, the word «details» (`orca/README.md`, `check.py`).
**Not merged, carried to step 3:** ATT-159 and ATT-160 — a row of a voce in
`orca/attributes` must be a slot of the box's plan (`box.test.ts`), which is code; they are
written with the tiles that draw them.

## ADDED

- **MOD-65** (model.md §6, Z2) **A signal's level comes from its parts** — the signal of
  MOD-01, finished (his W-20, Q-81; «yc» on Q-83 (a), Q-84 (a), 29 Nov; `tables.md` §1–§4).
  Every quantity that changes through time is a signal, declared once: its **parts** (which
  voci and field, each at an hour or over a span), how it **grows**, its **frame** (the day ·
  the week · never), its **budget** (MOD-64) and its **projection** (what the previsti still
  to come add). It grows in one of four ways — *by sum*: the parts up to that hour, added
  (what is eaten, water, cost, serie per muscle); *by reading*: the last reading up to that
  hour, the step between two being the increment, never summed (passi); *by decay*: each
  dose faded by the time since it (caffeina, creatina); *by rate*: time × a rate, plus its
  parts (kcal spese) — or it is a *state* held over spans (sonno, movimento). A part with a
  span spreads its amount over the span. A span may **detail** a part of a signal that
  grows by reading: it is placed in time and never added (BD-43). One engine gives any
  signal's level at any hour, measured in the past and projected after now; the lane
  (VIS-64), «al momento» (MOD-63), the day's instruments and a period's are its readers and
  hold no formula of their own. A signal is judged by the hour only where a rule declared
  with its source predicts it (water, FD-72); else it is drawn and not judged (PRD-23).
  WHEN a signal's total on its frame is shown THEN it equals its parts read by its way of
  growing, at every hour. WHEN a signal has under three placed parts in the day THEN what
  is read from their distribution says «non so». | Today: not built (water, caffeina,
  creatina each have their own formula; `core/kinds/signals.ts` is read by one test).
- **OBJ-80** | kcal mangiate | what he ate so far, hour by hour, with the macros, limits, micros and cost of the same righe | signal | — | — | ○ | MOD-65; `tables.md` §3; 349 of 360 pasti placed
- **OBJ-81** | acqua del giorno | what he drank so far against the need by this hour | signal | — | — | ◐ | MOD-65, FD-72 (its own formula today); 97 of 100 placed
- **OBJ-82** | bilancio | kcal mangiate less kcal spese, hour by hour | signal | — | — | ○ | MOD-65, W-14, ATT-131
- **REL-73** | OBJ-80 | derived from | OBJ-01 | 0..n | MOD-65
- **REL-74** | OBJ-80 | derived from | OBJ-02 | 0..n | MOD-65
- **REL-75** | OBJ-81 | derived from | OBJ-03 | 0..n | MOD-65, FD-72
- **REL-76** | OBJ-82 | derived from | OBJ-80 | 1 | MOD-65
- **REL-77** | OBJ-82 | derived from | OBJ-43 | 1 | MOD-65
- **REL-78** | OBJ-08 | details | OBJ-09 | 0..n | BD-43, his W-20 «come quei determinati passi sono stati compiuti»
- **REL-79** | OBJ-05 | details | OBJ-09 | 0..n | BD-41 (a run or a walk in a sessione); MOD-65
- **REL-80** | OBJ-48 | derived from | OBJ-08 | 0..n | MOD-65 (a tragitto is a span of movimento); with OBJ-05 the same, REL-51 stands for passi
- **ATT-159** | OBJ-09 | ora della lettura | — | time | rhythm | rail | 0 | — | ◐ | BD-40; 6 of 50
- **ATT-160** | OBJ-09 | incremento dalla lettura prima | — | amount | composition | parts | 1 | — | ○ | MOD-65, his W-20 «mostrarli come incrementi»; 0 (never two readings in a day)
- The relation word **details** (`orca/README.md`, Z4; REL-78, REL-79): From's span places a
  part of To's amount in time and never adds to it (reframe §12, BODY-31).

## MODIFIED

- **MOD-54** (model.md §6, Z2) **Energia**: expenditure learnt from intake and weight
  (calibrated, automatic, reversible); steps and sessions are inputs with their confidence,
  not separate models. Steps: readings of the phone's count, each typed at its hour, the
  last one the day's total (BD-40); a native shell reading Health Connect is a future change
  with its ADR, after phase 4 (BODY-32). [n10, c06, c07, BODY-30; Q-84 (a), 29 Nov]
- **MOD-63** (model.md §6, Z2) **Contesto drawn twice** (his §284, Q-44 (a); extends MOD-53,
  reframe §14): the signals' engine (MOD-65) gives, for any time, every signal's level at it
  — caffeine in the body, protein in the hours before and after, creatine stores, last
  night's sleep, each muscle's recovery since its last load, movement, what was eaten and
  spent — measured in the past, projected from the previsti in the future. Drawn on the day
  as **lanes** beside the rail (one look for every signal), and in a voce's open box as one
  row of tiles **«al momento»**, each signal's value at the voce's time, judged by its
  fascia where it has one.
- **BD-40** (domains/body.md §5, Z5; OBJ-09, ATT-25, ATT-159) Steps are **readings** of the
  phone's count, each at its hour, confidence 1; several a day. The day's total is the last
  reading; the step between two readings is the increment (MOD-65 «by reading»). Readings
  are never summed. A reading with no hour is the day's closing total and is not placed in
  time; its hour is never guessed. WHEN the spans on foot of the day (BD-43) hold more
  steps than the last reading THEN the day's total is theirs (Q-90 (a)). No reading and no
  span → no steps piece (hours on feet and the learnt E carry the day); never a guess from
  a level, never an assumed baseline (PRD-22). [BODY-32, n10, c06, BODY-01; Q-84 (a), 29
  Nov; `tables.md` §4 R1, R2, R5] — Today: partial: one typed count a day, read as the
  day's first row (`core/energy/day.ts`); no hour asked; no source on the value.
- **BD-43** (domains/body.md §5, Z5; OBJ-08, ATT-80, REL-78) A tragitto is a shortcut and a
  **span**: one tap logs a repeated trip (MOD-14, PAT-60), from – to, by what means, with
  its part on foot. Its steps on foot (metres ÷ 0,415 × height; a run 165 a minute, BD-41)
  **detail** the readings around it: placed in its span, never added to them; two spans on
  foot that overlap count once. On a day with no reading they count alone. The energy
  prices its part on foot by distance and time (BD-15) and takes those steps out of the
  reading first (BD-41), as for a run in a sessione. [BODY-27, BODY-01, BODY-31, x05; his
  W-20, Q-84 (a), 29 Nov; `tables.md` §4 R3, R4, R6, R8] — Today: partial
  (`core/movement/routes.ts`; its metres on foot are stored and read by nothing).
- **OBJ-09** | passi | a reading of the phone's step count at an hour; the last of the day is its total | voce | activity | steps | ✓ | BD-40…44, MOD-65; 50
- **OBJ-48** | movimento | in moto · fermo · non so through the day, from sessioni, tragitti and the steps between two readings | signal | — | motion | ○ | MOD-65, reframe §12, his W-20
- **ACT-19** | OBJ-09 | log | a reading at its hour, in place (the dock or the passi tile); never a sum of taps | BD-40, Q-84 (a) 29 Nov
- **ATT-80** | OBJ-08 | a piedi (m) | trip.walkingM | amount | reach | bar | 1 | — | ✓ | 7/7; BD-43: details the readings; ORCA Define round 1, every object (proposal §354, 27 Nov)

## REMOVED

- The «quanto» of movement (reframe §12; ACT-19's «a tap adds a quantum»; the comment in
  `core/kinds/signals.ts`), Z2: quanta are summed, readings are not (C3). Gone with Q-84 (a).
- The review's «expected by each hour, from his usual days» (never in the spec), Z2:
  dropped on his data (`tables.md` §5).
