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
5. [x] A voce (38). Split by the boss: **5a** the entries storage, **5b** training, things/log, money,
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
   **5b built 15 Dec (ap):** the other 15 writes of a voce are verbs (`ENTRY_KIND_VERBS` in `all.ts`),
   each old function a one-line `call` (callers in `shells/web`, `things/log.ts` unchanged): a
   session's 9 (`startSession`, `addExercise`, `setExerciseSets`, `setReadiness`, `finishSession`,
   `reopenSession`, `reorderExercises`, `substituteExercise`, `dropExercise`) in a new
   `training/session.ts`, re-exported by `write.ts` (621 → 298 lines, the catalog things left for
   task 6); `logActivity` (`training/activity.ts`), `logTrip` (`movement/routes.ts`),
   `createMovement` and `updateMovement` (`money`), `logPurchase` and `logCount` (`pantry`).
   `logThing` and `logEstimate` stay plain functions: no write of their own, each path through one
   verb (proposal «Decided by Claude»). Times stamped are in the input (`dropExercise`'s `at`).
   **Proof:** `verbs/entry-kinds.db.test.ts` — each verb on 60 seeded inputs over a person's rows
   (a session in progress with a set on one exercise, a session done with its minutes and one
   exercise dropped, a movement, a purchase), the other person's and stray ids among them, a random
   verb of the list kept every sixth run: do then `revert` = every `V2_TABLES` table as before;
   refused or thrown = nothing written; the command parsed again from its JSON = the same input;
   the other person untouched; runs that wrote, of 60: startSession 54, addExercise 47,
   setExerciseSets 16, setReadiness 29, finishSession 46, reopenSession 22, reorderExercises 13,
   substituteExercise 23, dropExercise 30, logActivity 54, logTrip 41, createMovement 40,
   updateMovement 32, logPurchase 54, logCount 54 (the test asks > 5); a bad input refused with
   nothing written, each verb; `finishSession` leaves the exercise with a set done, the other
   skipped. A mutant of `reopenSession` deleting its minutes past the Writer fails it. One line of
   the «every verb's name» test widened to `ENTRY_KIND_VERBS` (no assertion removed). Full `npm test`
   1.705 of 1.705, the kit's 510 of 510; cpd 387 → 376 (saved). `condense.py`: **118 → 94**
   (the 2 left in `movement/routes.ts` are `createRoute`, a catalog thing).
   **Cost** (statements per call, PGlite, `LIFEOS/review/2026-12-15/door5b/`): «Inizia» (`startSession`,
   3 exercises) 9 → 9; readiness 4 → 5; «Fine» (`finishSession`) 6 → 10 (the Writer's reads, the
   exercises in two changes); «Spesa» (`createMovement`) 4 → 4; «Comprato» (`logPurchase`) 5 → 5 —
   writes only, on a tap; no page render changes.
   **Replay** `LIFEOS/review/2026-12-15/replay-door5b-sample` vs `replay-base`: **118 of 120 equal** — the export
   but its `timings` (its tables equal), and `/cibo/elenco`'s open box (task 3's two). 0 server failures.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped: the actions above gain the statements counted, the palestra's and
   the spesa's actions stay unmeasured.
6. [x] A catalog thing (39), `act` and `undo` folded into the door; «Annulla» everywhere = `revert` (Q-544 (a)).
   **6a built 15 Dec (ap):** the food catalog's writes are verbs (`CATALOG_VERBS` in `all.ts`, 20),
   each old function a one-line `call` (callers in `shells/web`, `verbs/index.ts`'s `act`,
   `scripts/fill-foods*.ts` unchanged): `mergeItems`, `makeBrandOf` (its brand and «Unisci» now one
   transaction, through `mergeIn`, the Writer handed down the twins' fold); `createFood`,
   `createProduct`, `setEstimate`, `setPackPrice`, `setPackSize`, `createFormat`, `joinPack`,
   `setIntake` (`food/edit.ts`); `setParentK`, `addParent`, `addChild` (`food/kin.ts`); `createRecipe`,
   `replaceRecipe`, `createEstimateRecipe` and `setRecipeParts` — a meal's own lines written again
   (`food/recipes.ts`); `removeBrand`, `removePack`, `putBack` (`food/remove.ts`). `rewriteParts`,
   `insertParts`, `writeEstimate` take the Writer. Judges, not verbs (5b's rule): `setRecipeFood`,
   `setRecipeFoodBrand`, `setRecipeFoodPreps` (the table's `setRecipeFoodStati`), `setKin`'s found
   link, `detachParent`, `linkNear` each read the family and write through one `setRecipeParts`;
   `createProductFrom` reads a brand's values, then one `createProduct`. Times stamped are in the
   input (`at`: «Unisci», a pack joined, a brand or pack binned). **Proof:** `verbs/catalog.db.test.ts`
   (inputs in `catalog-inputs.ts`) — each verb on 60 seeded inputs over a person's food catalog (foods
   with brands and packs, a sizeless pack with a barcode, a price, a day's lines naming a brand and a
   pack, a purchase, meals as parent and child, a saved estimate, a ciclo's step naming the rice), the
   other person's ids and stray ones among them, a random catalog verb kept every sixth run: do then
   `revert` = every `V2_TABLES` table as before; refused or thrown = nothing written; the command
   parsed again from its JSON = the same input; the other person untouched; runs that wrote, of 60:
   mergeItems 37, makeBrandOf 50, createFood 46, createProduct 47, setEstimate 20, setPackPrice 31,
   setPackSize 32, createFormat 51, joinPack 32, setIntake 50, setParentK 24, addParent 18, addChild
   58, createRecipe 42, replaceRecipe 17, createEstimateRecipe 46, setRecipeParts 28, removeBrand 52,
   removePack 56, putBack 47 (the test asks > 5); a bad input refused with nothing written, each verb.
   A mutant of `mergeIn` archiving the merged one past the Writer fails it. One line of the «every
   verb's name» test widened to `CATALOG_VERBS` (no assertion removed). Full `npm test` 1.746 of
   1.746, the kit's 510 of 510; cpd 376 → 318 (saved). `condense.py`: **94 → 42**; core's lines
   33.588 → 33.908 (the verbs' schemas and wrappers, and the test inputs' 172 lines; saved).
   **Cost** (statements per call, PGlite, `LIFEOS/review/2026-12-15/door6a/`): a new cibo
   (`createFood`, 2 values) 5 → 5; a micro typed in place (`setEstimate`) 6 → 6; a meal's food
   quantity (`setRecipeFood`) 6 → 8 (the meal's live check, the Writer's read); «Unisci» with a twin
   brand folded (`mergeItems`) 41 → 47 (the Writer's reads) — writes only, on a tap; no page render
   changes.
   **Replay** `LIFEOS/review/2026-12-15/replay-door6a-sample` vs `replay-base`: **118 of 120 equal** — the export
   but its `timings` (its tables equal), and `/cibo/elenco`'s open box (task 3's two). 0 server failures.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped: the actions above gain the statements counted, the others stay
   unmeasured.
   **6b-1 built 15 Dec (ap):** the other catalog things are verbs (`THING_VERBS` in `all.ts`, 7),
   each old function a one-line `call` (callers in `shells/web` and the tests unchanged):
   `createGoal` (`goals/write.ts`; `today` in its input), `createUserKind` (`kinds/user.ts`),
   `createRoute` (`movement/routes.ts`; «taken» through the Writer's `orNothing`), and the gym's
   catalog in `training/write.ts` — `saveExerciseSettings` (a value out of its bounds stops in the
   old function, `false` as before; a command with it is refused `invalid`), `createExercise`,
   `saveRoutineFromSession`, `setRoutineExercises` (`writeRoutineParts` takes the Writer: the
   routine's parts dropped and written again). The creations take the id they are given. The
   reads before a write in one place, `catalog/live.ts` (`liveItem`, `liveTwin`), used by the
   food catalog's verbs too (`food/edit.ts`, `food/recipes.ts`): the new verbs had made three
   clones of them. **Folds:** `door.db.test.ts`'s own `seeded`, `uuid` and `tables` are
   `verbs/property.ts`'s (`word` moved there; the same text, the same draws); `training/sets.ts`'s
   `time` is `entries/inputs.ts`'s. **Proof:** `verbs/things.db.test.ts` — each verb on 60 seeded
   inputs over a person's rows (three exercises, one binned, one with its rest; a routine with its
   parts and their defaults; a session of that routine, one empty, one with none; a route, a
   tracker, a goal), the other person's and stray ids among them, a random verb of the list kept
   every sixth run: do then `revert` = every `V2_TABLES` table as before; refused or thrown =
   nothing written; the command parsed again from its JSON = the same input; the other person
   untouched; runs that wrote, of 60: createGoal 52, createUserKind 48, createRoute 43,
   saveExerciseSettings 14, createExercise 44, saveRoutineFromSession 8, setRoutineExercises 36
   (the test asks > 5); a bad input refused with nothing written, each verb; «Salva nella routine»
   writes the session's order, each kept exercise with its quantity and defaults. A mutant of
   `writeRoutineParts` deleting the parts past the Writer fails it (both routine verbs). One line
   of the «every verb's name» test widened to `THING_VERBS` (no assertion removed). Related tests
   73 files, 616 of 616; full `npm test` 1.762 of 1.762, the kit's 510 of 510; cpd 318 → 309 (saved). `condense.py`: **42 → 32**; core's lines
   33.908 → 33.952 (the test's 323).
   **Cost** (statements per call, PGlite, `LIFEOS/review/2026-12-15/door6b/`): the gym's rest
   (`saveExerciseSettings`) 4 → 5 (one transaction, not a read then one); a new esercizio
   (`createExercise`) 5 → 5; a scheda composed (`setRoutineExercises`, 3 over 2) 7 → 8 (the
   Writer's read before the drop); a new percorso (`createRoute`) 4 → 4 — writes only, on a tap;
   no page render changes.
   **Replay** `LIFEOS/review/2026-12-15/replay-door6b-sample` vs `replay-base`: **118 of 120 equal** — the export
   but its `timings` (its tables equal), and `/cibo/elenco`'s open box (task 3's two). 0 server failures.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped: the actions above gain the statements counted, the others stay
   unmeasured.
   **6b-2 built 15 Dec (ap):** `act` is one verb of the door (`actVerb`, its command `{ verb, type,
   id, payload, at }`), every write through the Writer, its sub-verbs on the same Writer
   (`within`: `mergeIn`, `trashEntryVerb`, `restoreEntryVerb`, `detachIn` → `setRecipeParts`); a
   refusal after a write throws, so nothing is half done. Its undo is the rows it wrote; `undo`
   = `revert` (Q-544 (a)); `isInverse`, the inverses and «Modifica»'s provenance read for undo
   gone; «Unisci» still none. «Any but this one» is `liveTwin`'s `except`. `logThing`'s undo is its
   changes (`recorded`). **The transport** (proposal «Decided by Claude»): `verbs/undo.ts` —
   `recorded(fn)` collects the door's runs (`AsyncLocalStorage`, through `door.ts`'s `onRun` hook:
   an import pulled `node:async_hooks` into the browser bundle and broke `next build`, seen and
   fixed), `sealUndo` (HMAC of the owner and the rows, keyed by the auth secret), `revertSealed`
   (refuses a token not his or not this server's, then `revert`). `shells/web`: `_server/undo.ts`;
   Oggi's actions answer `{ undo }` and «Annulla» calls one `revertChange` (status, «tieni le …»,
   servings, a line's quantity, brand, add, removal, time, a span's end, a number, choice, note,
   «Elimina», «Togli i previsti», a drink's time and bin, the steps); `objectUndo` and a bin's
   `binBack` take the token. Gone: `putLineBrand`, `restoreLine`, `bringBack`, `bringBackAll`
   (server actions 117 → 114). **Proof:** `verbs/act.db.test.ts` — each of 9 actions on 60 seeded
   inputs over a person's catalog and days (types, the other person's and stray ids among them,
   a random action kept every sixth run): do then `revert` = every `V2_TABLES` table as before;
   refused or thrown = nothing written; the command parsed again from its JSON = the same input;
   the other person untouched; runs that wrote, of 60: create 19, startFrom 17, edit 10, merge 11,
   archive 45, restore 50, delete 16, trash 30, saveAs 19; a refusal after a write writes nothing;
   the sealed token reverts for its owner only — another person, another key, a forged body, not a
   string: `invalid`; a later write: `changed`, the later write kept; another person's changes
   through `revert`: `changed`, nothing written. A mutant of `setState` writing past the Writer
   fails it (archive, restore, delete). **Tests changed** (the answer's shape is the change, Q-544
   (a); no assertion dropped): `verbs.db.test.ts` (a create undone is gone, not trashed; archive's
   undo is its row; a meal archived holds its figlio's lines in its undo) and `log.db.test.ts`
   (a log undone is gone; the steps' undo is its rows, `was` kept). Related tests 84 files, 651 of
   651. cpd 309 = 309 (two new clones folded). `condense.py`: writes outside the door 32 = 32
   (`verbs/` is the door), server actions **117 → 114**; `verbs/index.ts` 789 → 702 lines; core's
   lines 33.952 → 34.019 (the test's 306), app 16.828 → 16.788, features 26.372 → 26.364.
   **Replay** `LIFEOS/review/2026-12-15/replay-door6b2-sample` vs `replay-base`: **118 of 120
   equal** — the export but its `timings`, and `/cibo/elenco`'s open box (task 3's two). 0 server
   failures. **Seen** on the local copy at 360 (`LIFEOS/review/2026-12-15/door6b2/`): a drink's
   time 08:42 → 08:57 → «Annulla» → 08:42; a drink binned 9 → 8 → «Annulla» → 9; «Cena» fatto →
   previsto → «Annulla» → fatto; its porzioni × 2 → «Annulla» → × 1,5; «Elimina» → gone →
   «Annulla» → back; an Elenco food «Elimina» (archived, in use) → «Annulla» → in the list. Toasts
   as before.
   Places: (a) none on screen (the toasts' words and keys as before); (b) nothing decided is
   touched; (c) nothing leaves his screen; (d) no page added; `revertChange` a new action row
   (unmeasured), four rows gone with their actions.
   **Left (6b-3):** a log's «Annulla» (the add's pick, the dock's water and «Al volo», a meal
   logged from the Elenco: `Picked` and the ids they answer) still trashes by id through
   `removeEntry`; `putBack` (no caller left in `shells/web`, its own test) goes with it. `plans/`
   stays step 8's (its `ownsItem` a twin of `liveItem`, cpd's 13 lines, goes with it).
   **6b-3 built 15 Dec (ap):** a log's «Annulla» is `revertChange` of its token too: `Picked` is
   `{ id, undo }` (the id the screen opens, beside the token), answered by `logPick`, `makeEstimate`,
   `logNow`, `addWater` and `logIntake` (the rows `logThing`/`logEstimate` recorded, sealed); the
   add's pick and «+», a planned row's ring, the dock's water and «Al volo», the water box's
   +250 · +500 and the Elenco's «Registra» take it through one `undoOf` (`features/add/things-view.ts`).
   The redirects (⊕ → «Assunzione», a meal's «Registra») go to `?fatto=<id>&undo=<token>`
   (`loggedHref`); the arrival's «Annulla» was «back to previsto» on an entry just made, now its
   revert. `removeEntry` stays: «Elimina» on a row and a drink's bin are its callers. `putBack`
   retired: its verb, `CATALOG_VERBS`' entry (20 → 19) and its input in `catalog-inputs.ts`.
   **Proof:** `things/log-undo.db.test.ts` — each flow (water, «Al volo», the add's pick over 8
   things and three days, a meal saved, a «stima») on 60 seeded inputs, a run kept every sixth:
   log, then its token reverted = every `V2_TABLES` table as before, the entry gone (not trashed);
   another person's token, another key, a forged body: `invalid`, nothing moves; refused = nothing
   written; the other person untouched. Runs that wrote, of 60: water 60, intake 60, pick 47, meal
   60, estimate 41. **Tests changed:** `food/remove.db.test.ts` — its two «comes back» checks
   called `putBack`; they revert the bin's recorded changes now (`recorded` + `revert`), the other
   person refused as before; no assertion dropped. **Tests deleted:** `catalog.db.test.ts`'s
   `putBack` cases (its row of the «each verb on 60 seeded inputs» and «a bad input refused»
   tables, through the deleted input). Related tests 10 files, 169 of 169; `verbs/`, `things/` and the
   bin's test 12 files, 209 of 209; typecheck, lint (cpd 309 = 309, 0 Italian names), `next build`.
   `condense.py`: writes outside the door 32 = 32, server actions 114 = 114; app 16.788 → 16.816,
   features 26.364 → 26.375, core 34.019 → 33.986.
   **Replay** `LIFEOS/review/2026-12-15/replay-door6b3-sample` vs `replay-base`: **118 of 120
   equal** — the export but its `timings`, and `/cibo/elenco`'s open box (task 3's two). 0 server
   failures. **Seen** on the local copy at 360 (`LIFEOS/review/2026-12-15/door6b3/`): the dock's
   +250 on 10 Dec, 2,3 → 2,5 L → «Annulla» → 2,3 L after a reload; the add's pick «Preworkout
   Savoiardi» → «aggiunto» → «Annulla» → the day's boxes as before; ⊕ → «Assunzione» → «Creatina ·
   fatto» on arrival (its address ~3.000 characters) → «Annulla» → gone. Toasts as before.
   Places: (a) none on screen (the toasts' words as before); (b) nothing decided is touched; (c)
   nothing leaves his screen; (d) no page added; no action added or removed (114).
7. [x] The verbs' table: each type × each action from the registry (the backlog through the path, 3);
   «Nell'Elenco» on every food voce as one verb by its kind (Q-263 (a)), its button in step 7.
   **Built 15 Dec (ap):** `core/verbs/table.ts` (proposal «Task 7»), pure data a screen may read:
   `ON` says for each door verb what it acts on — an entry trait (every entry type; with lines; an
   interval; a number, a choice, `servings`, `estimated` field), the object types declaring an
   `act` verb, one type's own keys, or a keyless ORCA object (OBJ-65 the settings, OBJ-66 the day,
   OBJ-59 its targets, OBJ-07 a serie, OBJ-58 a goal) — and its actions; `act`'s rows come from the
   registry's `verbs`, `savedFrom` and the entries' bin. `TABLE`: **228 rows** — 32 registry types
   and 5 keyless objects × 12 actions (log, confirm, unconfirm, skip, change, startFrom, saveAs,
   toLibrary, merge, archive, restore, delete), 458 ways; `actionsOf(type)` in `ACTIONS`' order.
   Every entry type has confirm and unconfirm (W-121 (2)). «Nell'Elenco» is one verb, `toLibrary`,
   on the 3 types with food lines (meal, intake, batch), **pending 7b** (its body and button are the
   trial). `actVerb` joins `VERBS` (`ACT_VERBS`): 77 → 78. **Proof:** `verbs/table.test.ts` — every
   door verb but `act` in `ON`, every built `ON` verb a door verb (77 = 77; `toLibrary` pending and
   not a verb); every row's verbs in `VERBS`, `act`'s verb declared by its type; every door verb in a
   row (78 of 78); every entry type has log, confirm, unconfirm, skip, change, delete; the toLibrary
   rows are exactly the food-line types; orca/actions.md's 37 writes each a row but 3 named
   (ACT-05, ACT-28, ACT-39; 12 ORCA rows are reads). One line of the «every verb's name» test
   widened (`+ ACT_VERBS.length`; no assertion removed). `verbs/` 8 files, 187 of 187; typecheck.
   `condense.py`: writes outside the door 32 = 32, server actions 114 = 114; core's lines 33.986 →
   34.225 (`table.ts` and its test). **No runtime path changes** (nothing reads the table yet; `act`
   in `VERBS` is read by tests only): no replay.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped (no floor row).
7b. [x] **The path's trial** (his «yc» 15 Dec, proposal «His words, 15 Dec»): W-56's «Nell'Elenco» built
   on the door, its button in the voce's box; measured: files, lines and time it took. Small and quick =
   the path proven; else stop and rethink before step 5. Core's lines counted against 33,088 (task 1's start).
   **Built 15 Dec (ap):** one verb, `toLibrary` (`core/food/to-library.ts`, `LIBRARY_VERBS` in
   `all.ts`; the table's `pending` dropped), by what the voce's rows hold, never its type: a voce
   of a saved meal with other lines → the meal's lines written again as the voce's (a part that
   holds a line keeps its presets and brand; a meal it holds, MOD-23, kept while the voce holds
   its foods × k, the rest its own lines); lines with no saved meal → a new saved meal named by
   its label, else its foods' names as far as 40 characters go, the voce linked; a stima (one line,
   no food) → a saved stima of its totals (per 100 × its amount), linked; the same lines or totals
   → `same`, nothing written. Refused, nothing written: `kin` (a held meal's food lowered or gone),
   `taken` (a new meal's name is another meal's), `empty`, `gone`. Every write is an existing verb
   on its Writer (`within`, which now takes the outer command's id): `createRecipe`,
   `setRecipeParts`, `createEstimateRecipe`, `replaceRecipe`, `linkEntryItem`; the new meal's id is
   the command's (ADR-0070). Oggi: `saveToLibrary` (`{ …, undo }`, sealed), a word key «Nell’Elenco»
   in the open box's actions row (`entry-acts.ts` `libraryAct`: shown where `actionsOf(type)` has
   `toLibrary`), the toast by what it did with «Annulla» = `revertChange` (i18n `food.library`).
   **Proof:** `verbs/to-library.db.test.ts` — each of 11 cases (a meal from the Elenco changed,
   the same, lines by hand, a stima, a stima of a saved one, an intake, a held meal kept, a held
   meal lowered, a name taken, no line, the trash) on 60 seeded inputs, the other person's and
   stray ids one time in eight, «Nell'Elenco» on another voce kept every sixth run: do then
   `revert` = every `V2_TABLES` table as before; refused or `same` = nothing written; the command
   parsed again from its JSON = the same input, its id the one given; the other person untouched;
   runs that wrote, of 60: changed 51, by hand 51, stima 51, intake 51, held meal kept 55 (the
   test asks > 5), the refusing cases 0. One test per kind that the Elenco holds the result (the
   meal's lines and brand, a new meal's name and lines and the link, a stima's totals 450 · 18,
   a saved stima's 700, a held meal × 2 with the rest its own). A mutant linking past the Writer
   fails it (3 cases). **Tests changed:** `table.test.ts` — «built by 7b» now asks the rows built
   (no `pending`, a verb), `door.db.test.ts` — the «every verb's name» line `+ LIBRARY_VERBS.length`;
   no assertion dropped. Related tests 91 files, 703 of 703; typecheck; `next build`.
   **Cost** (statements per call, PGlite, `LIFEOS/review/2026-12-15/door7b/after.json`): the same
   9 (4,4 ms), a meal changed 13, a new meal 14, a new stima 13 — a tap; no page render changes.
   **Replay** `LIFEOS/review/2026-12-15/replay-door7b-sample` vs `replay-base`: **118 of 120 equal** — the export but its `timings`
   (its tables equal), and `/cibo/elenco`'s open box (task 3's two); the key is drawn only in a box
   opened on the phone, so no replayed page holds it. 0 server failures.
   **Seen** on the local copy, his 3 Dec, at 390 · 360 · 320 (`LIFEOS/review/2026-12-15/door7b/`,
   `index.html`): the key between «× 1» and «?»; «Clementine» → «salvato nell’Elenco · Annulla»;
   «Psillio (bucce)» (an intake) and the 13:13 «Stima» the same; each «Annulla», then the same tap
   again: the same toast (the revert put the voce back unlinked); the weigh-in has no key. His
   «Porridge Proteico: …» is **refused** `kin`: it holds «Porridge Proteico» × 1 (milk 300 g) and
   the voce has 270 g — Q-draft in the report. Not seen: his phone, Vercel.
   **The trial's measure:** 14 files, +741 −8 (`git diff --numstat` before the docs): 11 of the
   product — core 4 (the verb 283 lines, 235 of code; `door.ts` `within`'s id, `all.ts`, `table.ts`),
   the web 6 (61 lines: the action, its line in `day-actions.ts`, `DayView`'s type and toast,
   `EntryRow`'s prop, the gate in `entry-acts.ts`, the words), the floors row — and 3 tests (376
   lines). `condense.py`: core 34.225 → 34.521 (+296; 33.088 at task 1's start: +1.433), writes
   outside the door 32 = 32, server actions 114 → 115 (`saveToLibrary`). Wall time from 15:41:55Z
   to the commit: about 32 min (the verb and its property test green at ~10 min, the screen at ~15; the
   held-meal case, photos, replay and docs the rest). **Read:** the door's side is proven — every write an existing verb on one
   Writer, «Annulla», the sealed token and the property harness came free (no harness code, a
   mutant caught). The screen's side is not small: one action crossed 6 web files, each place
   wiring it by hand; before step 5, the boss's rethink (report, Q-draft B).
   Places: (a) a new key «Nell’Elenco» in a food voce's actions row and its toasts (a look he has
   not seen: shown first, Q-263 (a)); (b) nothing decided is touched (PAT-101's row, its order:
   words, then «?», then the bin); (c) nothing leaves his screen; (d) one action added,
   `saveToLibrary`, unmeasured (118 of 121; its statements above).
8. [x] The loader and the timing; writes outside the door → 0; the full replay; archive.
   **Built 15 Dec (ap):** **the count made exact** (`scripts/condense.py`). «Writes in core outside
   the door» matched `.insert(`, `.update(` and `.delete(` anywhere, so a Map's or a Set's `delete`
   and a hash's `update` counted as writes: 6 of the 32 (`food/brands.ts` 2, `food/catalog.ts` 1,
   `engines/planning/apply.ts` 1 and `cycle.ts` 1, `account/load-file.ts`'s `path.delete` 1), and 5 of
   the start's 162 (157 exact). Raw SQL that writes was missed (2 in the loader). Now a write is
   Drizzle's insert, an update or delete on the client or chained to its `set`, `where` or
   `returning`, or raw SQL that writes. Every Drizzle write in core is still matched, tests
   included; the 19 matches dropped are all Map, Set or hash calls (19 of 19 read). **The loader**
   (`account/load-file.ts`) stays a writer by hand, by plan line 2 (proposal «Decided by Claude»):
   no screen calls it (`scripts/load-export.ts` and two tests), its undo is the dump (ADR-0003). The
   start's 162 never counted it (it lived in `core/convert`, a door folder); its move on 13 Dec
   (3016078d) kept the exemption only for the compare count, and that move is the proposal's
   «+4 since» (162 → 166). Now named once, `LOADER`, for both counts. `engines/planning/*` held no
   write (their 2 were a Set's and a Map's `delete`). **Proof:** `scripts/guards.test.mjs` — a tree with
   six writes (an insert, a chained update over three lines, a `delete` on `w.db` and on `(await
   db)`, raw SQL in either case), a Map's and a Set's `delete`, a hash's `update`, a read, and the
   loader writing: counted 6. The old pattern counts 7, and so does the loader's exemption dropped
   (both mutants fail it). guards 24 of 24; `check.py` 0 ERROR. `condense.py`: writes outside the
   door **32 → 23** (saved; server actions 115 and 7b's sizes saved with it, said there).
   **The timing, by his Q-552 (a) (15 Dec):** first left out (through the door its beacon writes in
   4 statements against its floor's bound of 2: floors.md 7, his choice), then built.
   `recordTimings` is a verb (`measures/timings.ts`, `MEASURE_VERBS` in `all.ts`): the batch,
   at most `MAX`, through `w.add`; the old function a one-line `call` (an empty batch still opens
   nothing); `/api/tempi` unchanged. The verbs' table row is `log` on OBJ-87 «attesa», a new ORCA
   object (the name Claude's until he gives one). `timings` is in the export but not in the loader's
   `V2_TABLES`, so the export's list is named once, `OWNED_TABLES`: the Writer and `ownerTables` read
   it, and every property test now compares `timings` too. **Proof:** `verbs/timings.db.test.ts` —
   60 seeded batches (0–6 timings, bad ones among them: a kind, a time, an address, a batch past
   `MAX`) over batches earlier runs kept: do then `revert` = every owned table as before; refused
   = nothing written; the command parsed again from its JSON = the same input; the other person,
   with timings of his own, untouched; runs that wrote 38 of 60; a bad input refused with nothing
   written; the old function writes one row for its owner, none for an empty batch. A mutant
   inserting past the Writer fails it. One line of the «every verb's name» test widened
   (`+ MEASURE_VERBS.length`; no assertion removed). **Cost** (`LIFEOS/review/2026-12-15/door8/`,
   PGlite, a 20-row batch): the write 1 → 3 statements (BEGIN, the insert, COMMIT), median 1,34 →
   1,96 ms; the route 2 → 4 with the session's read. `floors.json`: `route:/api/tempi` «his choice»
   (Q-552); the bound stays 2, its P2 now saying the batch is one statement even with step 6's
   outbox row (a CTE writes both). `condense.py`: **23 → 22**; core's lines 34.524 → 34.545.
   Related tests 90 files, 689 of 689; typecheck; `next build`. **Replay**
   `LIFEOS/review/2026-12-15/replay-door8-sample` vs `replay-base`: **118 of 120 equal**, the
   export but its `timings` and `/cibo/elenco`'s open box (task 3's two); 0 server failures.
   **Left, with why:** the old Piano's `plans/` (22: `blocks.ts` 4, `cycles-repo.ts` 8, `day-changes.ts` 4, `day-type.ts`
   6): «Not in this change», and task 4's «the old Piano's three go with step 8». Gap `open`: the
   path's step 8 deletes `plans/` whole (MOD-30…36 «Out», 13 Dec). `saveDayToStep` (6 of them, only
   its test calls it) is not cut alone, for the same reason.
   **Replay** (the whole export, floors.md 5; the step's end, all of tasks 1–8 against the base)
   `LIFEOS/review/2026-12-15/replay-door8-full` vs `replay-base`, on the base's own database, the
   forecast frozen: **4.997 of 5.001 equal**, 0 server failures, 3.542 s. The 4: the export, whose
   tables are equal but `timings`; and 3 of `/cibo/elenco`'s open boxes, which the base saved while
   loading (`aria-busy`, `k-skel` in the base, none here), the same 4 as step 3's full run.
   Places: (a) none on screen; (b) nothing decided is touched (the timings' route answers as
   before); (c) nothing leaves his screen; (d) no page or action added; `route:/api/tempi` slower
   by 2 statements, his choice (Q-552 (a)).

**Owed to step 6** (Q-546 (a), his «yc ap» 15 Dec): a log that changes page carries its undo token in the address
(`loggedHref`, `_server/undo.ts`); the page drops it on arrival (`DayView.tsx`, `replaceState`), but the request's log
keeps it. In step 6 the token becomes the id of an outbox row, so no rows travel.
