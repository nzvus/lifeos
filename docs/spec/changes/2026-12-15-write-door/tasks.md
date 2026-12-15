# Tasks — 2026-12-15-write-door (the path's step 4)

Each slice: its property tests (do then undo = before, the other user untouched), the replay
sample equal, no test edited, the counts in the commit (`condense.py`: writes outside the door).

0. [x] The plan (15 Dec): reading list, premises, the order (`proposal.md`); Q-544 and Q-263 asked.
   Places: (a) none — a plan, no code; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no floor row.
1. [x] The door and the Writer (`core/verbs/door.ts`, `writer.ts`); the settings' 9 writes through
   them; the property harness (`V2_TABLES` before and after) and its seeded random inputs.
   **Built 15 Dec (ap):** `door.ts` — `defineVerb`, `run` (input parsed, one transaction, answers
   value · command `{ verb, input, id }` · changes), `call` for the old functions; `writer.ts` —
   `add`, `change`, `drop`, `put`, each scoped by `ownedBy` and reading its rows first; `revert` puts
   the rows back, last change first, refused `changed` when a row moved since; `all.ts` — `VERBS` by
   name (step 6's replay looks a command up there). The 9 settings writers are verbs in their own
   files (`account/*.ts`), each old function a one-line `call`; `putPref` shared by `savePref`,
   `saveRack`, `saveTiming`, `saveUseRule`. **Proof:** `verbs/door.db.test.ts` — every settings verb
   on 40 seeded inputs (half with no settings row, half with one): do then `revert` = every table of
   `V2_TABLES` as before, more than 10 runs each really wrote, the command is JSON, the other person's
   rows untouched; a bad input refused with nothing written; `add`/`change`/`drop` undone exactly, a
   drop scoped to its owner, a revert refused after a later write. Related tests 53 files, 354 of 354
   (no test edited); typecheck, lint, cpd 392 (the baseline), map, prettier. `condense.py`: writes
   outside the door **166 → 159** (6 settings writes, and task 2's one).
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped (no floor row).
2. [x] The one dead write deleted: `setUserKindArchived` (no caller, no test; `act` archives a
   tracker). The other three with no caller stay for work still planned (proposal «Decided by Claude»).
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no floor row.
3. [x] The serie (4): `saveSet`, `changeSet`, `removeSet` in a new `training/sets.ts` (re-exported
   by `write.ts`, so no importer or test changes), `changeSide` in `side.ts`; the Writer's `put` takes
   a unique index as its conflict (`training_sets (entry_id, position)`). Times in the input are
   `z.coerce.date()`: a command sent as JSON runs the same. **Proof:** `door.db.test.ts` — each serie
   verb on 60 seeded inputs (single and paired sets, a stranger's exercise id one time in ten, positions
   out of range, counts 0 · 1000 · 2,5) over a session whose sets the runs leave: do then `revert` =
   before, more than 5 runs each really wrote, the other person untouched. Related tests 63 files,
   442 of 442 (no test edited). `condense.py`: **159 → 154**.
   **Replay** (tasks 1–3) `LIFEOS/review/2026-12-15/replay-door1-sample` vs `replay-base`, on the base's own
   database: **118 of 120 equal** — the export but its `timings`, and `/cibo/elenco`'s open box the base saved loading
   (the same two as step 3's slices). 0 server failures.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped (no floor row).
4. [x] A day's decision (4: `setClosure`, `ensureWeekTargets`, `recomputeWeekTargets`,
   `readTargetsFor`; the old Piano's three go with step 8).
   **Built 15 Dec (ap):** `setClosure` a verb in `day/closure.ts` (`put` on the decision's key, a
   reopen `drop`s it); `ensureWeekTargets` and `recomputeWeekTargets` verbs in `energy/ensure.ts`,
   whose input is Monday and the week E4 made (`makeWeek`, a read before the door), so a command
   replays the same row; `readTargetsFor` writes only through `ensureWeekTargets`. A page that finds
   its week reads one row and opens no transaction, as before; the door only when a week is
   missing. «Ricalcola» drops only an automatic week (`source` = `auto`): the command alone never
   drops a v1 check-in. The Writer's `add` takes `orNothing` (the old insert's guard when two pages
   make one week). `isoDay` (a day in a schema) exported from `kinds/recurrence.ts`, not a third copy.
   `DAY_VERBS` in `all.ts`. **Proof:** `door.db.test.ts` — each verb on 60 seeded inputs over
   decisions earlier runs kept (days closed, automatic weeks, a v1 check-in from the start), a bad
   day one time in twenty: do then `revert` = every `V2_TABLES` table as before, more than 5 runs
   each really wrote, a v1 check-in never dropped nor replaced (a mutant without the `auto` filter
   fails it), the other person, with rows on the same days and Mondays, untouched. One line of the
   «every verb's name» test widened to `DAY_VERBS` (VERBS grew; no assertion removed). Related tests
   109 files, 717 of 717. **Cost** (statements per call, PGlite, `LIFEOS/review/2026-12-15/door4/`):
   a page render with its week 1 → 1 (0,33 ms median both), `readTargetsFor` 6 → 6; a week made
   11 → 13, «Ricalcola» 13 → 15, «Chiudi la giornata» 1 → 4 (BEGIN, the Writer's read, the write,
   COMMIT) — writes only, once a week or a tap. `condense.py`: **154 → 150**.
   **Replay** `LIFEOS/review/2026-12-15/replay-door4-sample` vs `replay-base`: **118 of 120 equal** —
   the export but its `timings` (its tables equal), and `/cibo/elenco`'s open box (task 3's two). 0
   server failures.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped: the page rows unchanged (their render path is the same statements);
   `closeDay` and `recomputeTargets` stay unmeasured (+3 and +2 statements above).
5. [ ] A voce (38). Split by the boss: **5a** the entries storage, **5b** training, things/log, money,
   pantry, movement, activity.
   **5a built 15 Dec (ap):** the 20 writes of `core/entries` are verbs (`ENTRY_VERBS` in `all.ts`), each
   old function a one-line `call` (callers in `shells/web`, `things/log.ts`, `plans/write-day.ts`,
   `scripts/fill-foods.ts` unchanged). `write.ts` (795 lines) split by job, re-exported from it:
   `status.ts` (`setEntryStatus`, `swapPlannedStart`), `times.ts` (`moveEntry`, `setEntryTime`,
   `setEntryEnd`), `trash.ts` (`trashEntry`, `trashPlanned`, `restoreEntry`), `lines.ts` (`addEntryLine`,
   `removeEntryLine`, `setEntryLineBrand`, `setEntryLineQuantity`, `writeLines`), `values.ts`
   (`setEntryNum`, `setEntryChoice`, `setEntryServings`), `estimate.ts` (`setEstimateNum`, the table's
   `setStimaNum`, renamed in e0c23d61); `write.ts` keeps `createEntry`, `updateEntry`, `linkEntryItem`,
   `setEntryNote`. The helpers that wrote (`writeLines`, `trashChildren`, `replaceValue`/`replaceNum`)
   write through the Writer they are handed; the row locks (`FOR UPDATE`) stay, read through it. The
   inputs as schemas in `entries/inputs.ts` (times `z.coerce.date()`: a command sent as JSON runs the
   same). `createEntry` takes the id it is given (ADR-0070). **Proof:** `verbs/entries.db.test.ts` —
   each verb on 60 seeded inputs over a person's day written as rows (meals with lines, a stima, a
   drink, a check-in, a sleep, a session with its exercises, one in the trash, one done with its
   planned time kept), ids of the other person's and of nothing among them, a random voce verb kept
   every sixth run: do then `revert` = every `V2_TABLES` table as before; refused or thrown = nothing
   written; the command parsed again from its JSON = the same input; the other person untouched; runs
   that wrote, of 60: createEntry 57, updateEntry 39, setEntryStatus 41, swapPlannedStart 15,
   linkEntryItem 41, setEntryNote 30, moveEntry 21, setEntryTime 23, setEntryEnd 15, trashEntry 43,
   trashPlanned 18, restoreEntry 10, addEntryLine 26, removeEntryLine 48, setEntryLineBrand 26,
   setEntryLineQuantity 31, setEntryNum 14, setEntryChoice 23, setEntryServings 27, setEstimateNum 7
   (the test asks > 5); a bad input refused with nothing written, each verb. A mutant of
   `updateEntry` without its snapshot drop fails it. Shared helpers in `verbs/property.ts`. One line
   of the «every verb's name» test widened to `ENTRY_VERBS` (no assertion removed). Full `npm test`
   1.673 of 1.673 and the kit's 510 of 510, once the cpd baseline was saved (392 → 387; `guards.test.mjs`
   fails a drop not written down). `condense.py`: **150 → 118**.
   **Cost** (statements per call, PGlite, `LIFEOS/review/2026-12-15/door5a/`):
   «Aggiungi pasto» (`createEntry`, 2 lines) 7 → 7; «Fatto» (`setEntryStatus` with its tick) 6 → 7; the
   water's box (`setEntryNum`) 6 → 7; one more food (`addEntryLine`) 6 → 6; the composer's «Salva»
   (`updateEntry` with lines) 9 → 14 (the Writer's reads before each write, and the snapshot dropped by
   name); «Elimina» (`trashEntry`) 4 → 5; `moveEntry` and `linkEntryItem` gain a transaction (+3) —
   writes only, on a tap; no page render changes.
   **Replay** `LIFEOS/review/2026-12-15/replay-door5a-sample` vs `replay-base`: **118 of 120 equal** — the export
   but its `timings` (its tables equal), and `/cibo/elenco`'s open box (task 3's two). 0 server failures.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped: the actions above gain the statements counted; `addWater`'s row
   (369 ms) not measured again (its write +0 or +1 statement), the others stay unmeasured.
6. [ ] A catalog thing (39), `act` and `undo` folded into the door; «Annulla» everywhere = `revert` (Q-544 (a)).
7. [ ] The verbs' table: each type × each action from the registry (the backlog through the path, 3);
   «Nell'Elenco» on every food voce as one verb by its kind (Q-263 (a)), its button in step 7.
8. [ ] The loader and the timing; writes outside the door → 0; the full replay; archive.
