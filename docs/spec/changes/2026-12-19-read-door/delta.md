# Delta — 2026-12-19-read-door

Written at stop A for his word; merged into the spec at the archive, each line as its slice builds.
Under Q-601 (b) PAT-114's answer is the rows only (no parts, no previsti: each caller's); under
(c) the answer is numbers computed by the database. Under Q-602 the «WHEN» of PAT-114 names the
reads it covers in this step. The rest holds under every option.

## ADDED

- **PAT-114** (patterns.md §2, Z3; beside PAT-24) **One read door.** WHEN code of `core` or of a
  place reads his voci as a measure THEN it asks the door in `packages/core/src/read/` with a request
  naming the types (registry keys), the fields, the frame (from…to, a day, a week, a session), how it
  is cut (per day · week · month · the whole frame · per thing · per hour), the aggregate (the E2
  engine's: sum, mean, min, max, first, last, count, regularity, time spread, share) and the parts
  (voce · riga · esercizio · pasto); THEN the answer carries the value with the done and the previsti
  apart (VIS-22), each part's share where the measure adds up (a score criterion's share waits for
  W-180's study), and the coverage (MOD-41: below its need «non so», PAT-55). The rows are read in one
  statement per request, scoped by `ownedBy` (DT-30), through the conditional layer (W-183) and the
  kept pieces (DT-63) as every read today. WHEN the parts of an additive measure are summed THEN they
  equal the whole exactly (DT-10, MOD-61). [MOD-56, MOD-61, Q-601, Q-602; the rethink's row 5] —
  Today: the door built alone (slice 2; `core/read/door.ts` `ask`, `request.ts`, `rows.ts`): a
  request parsed (refused `invalid`), its rows in one statement, the E2 engine for the cuts and the
  aggregates, the done and the previsti apart, the parts of a sum and of a count (in the code's
  words, Q-537 (a): entry · line · exercise · meal), the frame's coverage; equal on random voci to
  the days as `loadDays` reads them (`door.db.test.ts`). No place asks `ask` yet (slices 4–5); its
  rows (`read/rows.ts` `entryRows`, one statement) are taken by 9 reads (slices 3b–3d; `tasks.md`
  item 3), `readDays` whole (`read/whole.ts`). Slice 6 (20 Dec) added an interval's minutes
  (`SPAN_FIELD`), entries kept by a choice field's word (`choice`) and the hour by the end
  (`hourBy`), for the backlog's reads (`read/measures.ts`, `read/micros.ts`, drawn nowhere). Not
  read yet, each in `door.ts`' head: a meal left out of the plan, yes / no fields and a choice
  field as a measure in `ask`, relation tags (a running total's one reading a day: slice 3a).

## MODIFIED

- **MOD-56** (model.md §6, Z2) **Motore di visualizzazione**: every number drawn in the app is a
  *measure* (registry) × a *frame* (own · day · session · period, chosen by the place; «session» = the
  span of any activity) × a *level* (0 · 1 · 2); the engine reads the data, its references (target,
  band, goal, past self, mean, record) and the request (frame, grouping, level, drill · roll up ·
  slice · pivot · compare), picks the instrument by the field's question (MOD-58, VIS-102) and gives
  a view that only kit pieces draw. The data is read by one door (PAT-114): a measure over a frame,
  its previsti apart and its parts. WHEN a page draws a number outside it THEN the lint fails (once
  the guard is built). One hierarchy: class › type › object › part. [his 20 Nov, proposal §88–§94;
  change 2026-12-19-read-door] — Today: built for views from a request (`core/engines/view`, slices
  1–3a of #371); the reading is each page's own — 103 `read…` functions (`scripts/reads.mjs`, 19 Dec:
  F 27 a field over a frame, O 35 a thing's own rows, C 28 composing others, N 13 not reads); the door
  built (slice 2, PAT-114); its rows taken, 19 Dec, by 7 of the 20 F reads of Q-602 (a)
  (`readNumberFields` with `readNumbers`, `readSpans`, `readQualityEntries`, `readCreatineLines`,
  `readWeekWork`, `readDays` whole: `read/whole.ts`, 10 → 4 statements; `readSessions`, 4 → 1,
  its sets in the session's order, Q-609 (a)) and by `doneWithValues`, `readMeals`,
  `weekCostsReader`'s select, 22 Dec by `readIntakeDays` too (W-238); 6 held, each kept hand-made (`readRoleKcal`, `readCreatineDoses`,
  `readUses`, `readTrainingHistory`, `readExerciseLog`, `readRoutineSessions`; Q-606 (a), Q-607 (a));
  the lint guard not built.
- **DT-12** (domains/data.md §2, Z2) Buckets: per day, ISO week (clipped to the window), month, whole
  window. Filters: status (done; with planned = the day with the plan), catalog object, relation
  tag, time of day (wrapping past midnight). A metric's source may be a per-day metric (the week's
  mean daily protein). Trend = EMA by half-life with σ; rate per week. The read door (PAT-114) computes
  with them. [E2] — Today: built (`engines/metrics/`), the read door's maths (`core/read/door.ts`,
  slice 2); read by no page until a place asks the door (slices 3–5); a choice field's word filters
  the door's rows (`choice`, slice 6), not yet the engine's own `Filter`.

## REMOVED

None.
- **FD-41** (domains/food.md §5, Z2) Coverage (MOD-41, PRD-23): a micro is judged on a day only when the
  foods carrying a value for it make ≥ 80 % of the day's kcal; below, «non so». WHEN a micro's mean is
  taken over a period THEN it is known only when its judged days are ≥ 80 % of the period's logged
  days; below, «non so», with judged · logged · of shown. The summary counts judged micros only.
  [n11, FOOD-30; Q-620 (a), his «yc» 20 Dec] — Today: the read built (`core/read/micros.ts`
  `readMicroMeans`, `judgedEnough`; `micros.db.test.ts`), drawn nowhere (step 8).
