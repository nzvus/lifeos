# Delta — one model

From stop A: his «yc» of 28 Nov took (a) on Q-69, Q-70 and Q-71 (proposal «His word»). Each row
cites its ORCA cell or its zoom. **Merged into the spec 28 Nov** (his second «yc»): MOD-64,
MOD-43, FD-12, FD-24, FD-31, FD-35, FD-51, FD-55, ORCA REL-63…72, ATT-03/04/07, ATT-145, the word «moves».

## ADDED

- **MOD-64** (model.md §5, Z2) **A part's range from its whole's range** — the mirror of MOD-61.
  Every amount has a **budget**: its range on the frame where evidence sets it (the day for
  kcal, macros, limits, micros, water, steps, caffeine; the week for sets per muscle and the
  limits' mean; the last comparable time for a serie). A part of it (a pasto in the day, a
  drink, a sessione in the week) is judged on its **share** of that budget: what he usually
  does (MOD-51's standard: the median of his last 8 in the same context, from 3 up), moved by
  what the other parts took or will take — fatto and previsto, before and after it (his
  «indipendentemente dalla temporalità») — and by context, each move a named reference of the
  criterion (MOD-43), never a change to the amount (PRD-21). So this judgement is live: it is
  computed on read and may move when another voce of the frame is logged. A thing alone (frame
  own, the Elenco) keeps its constant voto and never reads a budget. WHEN a part is judged in
  its whole's frame THEN its range is the whole's range × its share, and «Come valutiamo» says
  the share and each thing that moved it. | his §369, §371, §372 (27 Nov); «yc» on Q-69 (a),
  Q-70 (a), 28 Nov; `tables.md` §3 — Today: built for the pasto (FD-55); water already works so
  (FD-72 «by now»); the other budgets of `tables.md` §3 are BACKLOG «Ready» group 1b.
- **FD-55** (domains/food.md §6, Z5) **«Porzione»: a pasto's ranges in its day.** A ruolo's
  pasti of a day are one part (as FD-54 counts them). T = the day's kcal target (FD-20; the
  week's, BD-31 stands: his «yc» on Q-71 (a)).
  - **Usual share** u = the median, over his last 8 days with that ruolo (≥ 1 200 kcal eaten,
    before this day), of the ruolo's share of the day's kcal; from 3 days up; else 1 ÷ the
    ruoli of this day.
  - **What is left** = T − the kcal of the day's other pasti (fatto and previsto, before and
    after). On a day still going, shared with the ruoli that have a usual share and are neither
    eaten nor planned yet: left × u ÷ (u + their shares).
  - **Centre** c = what is left, kept within 0,5–1,5 × u × T (a day's excess moves a pasto's
    range, never erases it); near bed (the 2 h before it, FD-61's bedtime) at most 0,2 × T.
  - **Ranges**: kcal ottimo within ±15 % of c, ok to ±40 %, pessimo beyond (the old «adatto al
    piano» edges: 1 at ±15 %, 0 at ±65 %). Each macro: the day's zones (FD-31) × c ÷ T; for
    proteine and fibre («at least» numbers) only the lower zones — more is never a fault of one
    pasto. Context raises a floor, each a named line: proteine never under 0,25 g/kg in a
    pasto that is not a spuntino (FD-35), 0,3 g/kg within 2 h after a sessione; carboidrati at
    least 0,5 g/kg when a sessione starts 1–3 h after it (FD-12; fatto or previsto).
  - **The criterion** = the mean of the zone scores (FD-30) of kcal and the four macros on
    these ranges; none without a target; a pasto with no time has no context.
  Limiti and micro on a pasto keep the pasto's own share of the day's kcal (as «limiti» and
  «densità» already do): quality is per energy eaten, the porzione is against the budget. |
  his §369 «range decenti per quella porzione», §371 «un misto tra uno e due… il pasto dopo
  che aggiusta le macro non deve essere valutato di nuovo male»; the numbers 0,5–1,5, ±15 %,
  ±40 % are the app's (FD-30 «*») — Today: built (`core/food/portion.ts`).
- **orca/relationships** a fifth relation word, **moves** (README schema, `check.py`): From's
  amount or time changes To's range or voto. Rows REL-63…: OBJ-05 moves OBJ-01 (FD-55: protein
  after, carbs before) · OBJ-12 moves OBJ-01 (near bed) · OBJ-01 moves OBJ-01 (the day's other
  pasti, FD-55) · OBJ-05 moves OBJ-03 (FD-70, FD-72) · OBJ-49 moves OBJ-03 (FD-70) · OBJ-12
  moves OBJ-05 (TR-33) · OBJ-02 moves OBJ-12 (FD-62) · OBJ-01 moves OBJ-10 (BD-02) · OBJ-05
  moves OBJ-10 (BD-02) · OBJ-12 moves OBJ-10 (BD-02). | `tables.md` §2 (Z4)
- **orca/attributes** ATT-145 | OBJ-01 | micro (n su m) | — | amount | reach | cells | 1 |
  fascia | ◐ | as ATT-57 at the pasto's share of the day's kcal; his §372 «vale anche per i
  micronutrienti».

## MODIFIED

- **FD-51** (domains/food.md §6, Z5; ATT-05) the parts «fit» (10) and «timing» (4) become one part
  **porzione** (14), reference history + context, computed by FD-55; the other seven keep
  their weights (86). Model `food` version 3. | «yc» on Q-69 (a)
- **FD-35** (domains/food.md §4, Z5; ATT-03, ATT-04) A pasto has ranges for kcal and every macro, by FD-55; the
  per-meal evidence (protein from 0,25 g/kg; leucine ≈ 2,5 g, not judged) is its floor. |
  his §372 «anche i macros dovrebbero avere il loro range anche per i pasti»
- **FD-12** (domains/food.md §2, Z5; REL-63) The pre- and post-workout hints are judged through
  «porzione» (FD-55); pre-sleep protein stays a hint.
- **FD-31** (domains/food.md §4, Z5; ATT-53) carbs' «hard day» floor (5 W, never past 45 % E) applies on a
  day with a sessione fatta or prevista. | «yc» on Q-71 (a): a sessione moves protein and
  carbs, not kcal — Today: built (`hardDay` was never set).
- **MOD-43** (model.md §5, Z2; ATT-130) a part judged in its whole's frame names its share and what moved
  it (MOD-64) in «Perché?» and in the open voto.
- **orca/attributes** ATT-03, ATT-04 References «target» → «fascia» (FD-55); ATT-07 «mean» →
  «fascia» (the pasto's share of the day's limit, as its criterion; the week's mean stays the
  day's, FD-33).

## REMOVED

- «Adatto al piano» and «momento» as criteria and as words (FD-51's rows `fit`, `timing`;
  `blockFit` stays only as the old composer's ranking of pasti, until that page goes: Q-59); FD-24's «slot target = share × day targets» as a judgement (no voce has a
  blocco; a blocco's share may come back as a context of FD-55).
