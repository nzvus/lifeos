# Tasks — 2026-12-14-registry (the path's step 3)

Starts when step 2 is archived (its task 5 is his). Each slice: the registry dump and the replay
equal, no test touched, the counts in the commit (`condense.py`, `criteria.py`).

0. [x] The plan (14 Dec): reading list, counts, the four rules (`proposal.md`); Q-539 asked.
   Places: (a) none — a plan, no code; (b) nothing decided is touched; (c) nothing leaves his screen.
1. [x] `Type` in `core/kinds/types.ts`; `kindRegistry()`, the catalog types and `SIGNALS` read
   from it. A script dumps every type's derived facts as JSON on main and on the branch: equal.
   **Built 14 Dec (ap):** `type.ts` — `Type`, a union by `form` (`entry` · `part` · `object` · `signal`),
   each branch built from the old schema's own keys (`kindObject`, `catalogObject`: no key written twice),
   an entry's `family` → `hue` and `entry` → `capture` (the words of MOD-01 and of the object branch);
   the 37 declarations moved as text into `entry-types.ts` (20), `object-types.ts` (12),
   `signal-types.ts` (5), each with its `form` and nothing else changed; `types.ts` parses them once
   (`TYPES`, `typeOf`; two types with one key throw at load). `builtins.ts`, `catalog.ts`, `signals.ts`
   are now views read from `TYPES` (each through its old schema, so its output is as before);
   `catalog-type.ts` holds `CatalogType`'s schema. Claude's picks (cheap, git undoes them): the
   declarations in three files by form, not one (one file would be ~720 lines, near check.py's 800);
   `criteria.py` reads `entry-types.ts` (its lists equal: 20 types, 44 field keys).
   **Proof:** `LIFEOS/review/2026-12-14/registry/dump.mts` (every kind parsed, `kindRegistry().all`,
   `classOf`, every catalog type with its slugs, `typeOfItem` × 22, `valuesSchema` as JSON Schema, the
   signals, the 15 constant lists): `dump-main.json` (main 8f1bb0ce, run twice, equal) vs
   `dump-task1.json`: **byte-equal but the module's export list**, which gains `TYPES`, `typeOf`,
   `typeSchema`, `kindObject`, `catalogObject`. No test edited; `types.test.ts` added (4, MOD-01);
   the 99 related test files 656 of 656; typecheck 0; lint, cpd 392 (as the baseline), map up to date.
   **Replay of 521382b9 vs step 2's (`replay-head`), 14 Dec:** 5.001 pages, 0 server failures, **5.000 equal**;
   his export equal but the crawl's own `timings` (1.597 vs 1.600 rows). Files: `LIFEOS/review/2026-12-14/replay-task1`,
   `cmp-task1-head.txt`.
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) no
   page or action added or sped (no floor row).
2. [x] The 35 selects counted against the signals' and scores' declared parts (the plan's one
   premise not checked), then moved; a part with no declaration is added to its signal (MOD-65).
   **Counted 14 Dec (ap):** 0 of 35 on a declared part; 10 fit ORCA signals with no key, 4 change
   if read as kcal mangiate's parts, 12 need new signal rows, 9 go by rules 1 and 3
   (`registry/selects-task2.tsv`, proposal «Rests on»). Q-541 asked; the 9 move
   with their files in task 3.
   **Moved 14 Dec (Q-541 (a), his «yc»), 70 → 44:** six signals declared with their entries
   (`signal-types.ts`; `type.ts` gains `parts`, named subsets, and `from`, the minute a state's span
   starts from): `kcal_eaten` (meal, intake; part `meals`), `water_day`, `weight_trend` (OBJ-80, 81,
   44 get their key), `steps_day`, `sessions_done`, `night_sleep` (from 18:00) — new ORCA rows
   OBJ-83…85. `signals.ts` `partOf(signal, part?)` is the one test on an entry; the 26 selects read it,
   each keeping its own extra condition (done, a time, «before»), so each picks what it picked.
   `signals.test.ts`: each signal picks exactly the keys its selects named, the night rule equals the
   old one on 20 cases. Claude's picks (git undoes them): the key `sessions_done`, not `training`
   (`score.ts` compares a sleep need's reason `"training"`: the count would read it as a type key);
   the part named `meals` (code words are English, Q-523 (b)); the 3 session lines of `day-page.tsx`
   are a session's screen state (rule 3), moved in task 3. Dump vs task 3a: equal but the 6 signals and
   the module's exports (`registry/dump-q541.json`). No test edited; 100 related files 658 of 658 + 3 new;
   lint baseline 93 → 71.
   **Replay** `replay-q541` vs `replay-task3c`: 5.001 pages, 0 server failures, **5.000 equal** (the weather
   too, this run); his export equal but the crawl's own `timings` (1.594 vs 1.598). File: `cmp-q541-task3c.txt`.
3. [x] `features/day/present.ts` (31), then `score.ts` (11), `day-page.tsx` (8), `intake-moves.ts`
   (6), then the rest by count; each file off PAT-90's baseline in its commit.
   **present.ts built 14 Dec (ap), 31 → 0:** a kind declares `head` (MOD-01: the value its box
   shows — a field with its unit, `per` dividing cents into €, or `span`), on water, steps, weigh_in,
   purchase (fields) and sleep, nap, activity, reading (`span`); the traits read declarations
   (food lines `composite.lines`, parts `composite.children`, a `servings` field, a `fasted`
   field); one type's own words (a meal's role, a session's sets and gym link, a trip's mode,
   movement, chore, checkin, activity, intake, batch) are one map by type key, `features/day/boxes.ts`
   `OWN` (PAT-04's form; `boxes.test.ts`: its keys are the registry's). Claude's picks (git undoes
   them): `head` on `Kind` (so his own trackers may declare it), the map in `features/day` (the
   day is its one reader; `features/food` → `day` would be a cross-slice import). Counts:
   `condense.py` compares 115 → 84; `criteria.py` median 7,5 → 6,5. Dump vs task 1: equal but the
   8 `head` keys (`registry/dump-task3a.json`). No test edited; 99 related files 656 of 656.
   **Traits, 14 Dec (ap), 84 → 75:** `core/kinds/traits.ts` (`hasLines`, `hasParts`, `hasField`,
   `isState`; `traits.test.ts`: on the built-ins each picks exactly the keys it replaced) read by
   `score.ts` (3), `day-score.ts`, `details.ts` (2), `nutrients.ts`, `session-score.ts` and
   `present.ts`. A meal's own judgement reads its `role` field, a weighing's its `weightKg`.
   `details.ts`, `nutrients.ts`, `session-score.ts` leave the baseline. The selects left in these
   files wait for Q-541.
   **The levels' walk, 14 Dec (ap), 75 → 70:** `isLevelsRoot(catalog)` (traits.ts: a stored catalog
   some type declares `levels` with no parent — the food alone, a test holds it) replaces the
   walks' `catalog !== "food"` in `pantry/index.ts` (3) and `food/edit.ts` (2).
   **Replays, 14 Dec:** a717fd86 vs `replay-task1`: 5.001 pages, 0 server failures, 4.997 equal — two
   Oggi days' live weather and `/cibo`'s band (`dim` on its meals: the meal «in view» set after
   layout); c67284d6 (`replay-task3c`) vs `replay-task1`: 4.987 equal, `/cibo` equal again on the
   same code (so a timing, not the change), the 13 others Oggi days whose only different lines
   are the weather card's (sky word, rays, cloud drift, the hour's mark: counted line by line, 13
   of 13); the export but its `timings`. Files: `LIFEOS/review/2026-12-14/cmp-task3a-task1.txt`,
   `cmp-task3c-task1.txt`. The weather is not frozen by the replay: a next slice compares
   without it (the script's next fix).
   **Signals' parts and «Come valutiamo», 15 Dec (ap), 44 → 33:** `day-page.tsx` (4: its sessions
   and water read `partOf`, each keeping its own condition — planned, running —, so 14 Dec's «rule 3»
   for the 3 session lines is reversed: they pick a signal's entries, task 2's form), `moment.ts` (2),
   `portion-day.ts` (1); `taken.ts` reads a new part `intakes` of `kcal_eaten` (Q-541 (a): a part with
   no declaration is added to its signal; `signals.test.ts` +1 case); «Come valutiamo»'s three model
   branches are one map by model, `SUBJECT` (PAT-04's form). `day-page.tsx` leaves PAT-90's baseline.
   Left on pages to be redone whole (memory rule-12): `GoalForm.tsx`, `goals/write.ts`, the Andamento
   selects. Left for a question (new signal rows): `pantry` (a stock). Next: `context.ts`'s sleep,
   `score.ts`'s checkin, `core/food`'s catalog levels (`choices.ts`, `catalog.ts`, `intake-moves.ts`).
   Dump vs `dump-q541.json`: equal (`parts` is not in the views). No test edited; lint, cpd 392.
   **The weather frozen** (`replay.mjs --weather`, `clock.mjs`): baseline `replay-base` (HEAD 9c6edd7a,
   210 forecasts recorded in `LIFEOS/review/2026-12-15/weather.json`): 5.001 pages, 0 server failures.
   **The chosen sample** (his «yc» 15 Dec: an hour a slice was too much): `scripts/replay/sample.py` —
   119 of the 5.000 pages hold all 5.095 (kind of page, feature) pairs, in the full run's order (a
   page may read what an earlier one left: `/oggi/elenco` opens the area last visited); on the past
   compares it would have caught 4 of 4 with a difference. `replay.mjs --only`, `--compare … --common`.
   **Replay** `replay-task3d-sample` vs `replay-base` (common pages): **118 of 120 equal**, in 108 s; the
   export but its `timings`; `/cibo/elenco` with a box open, whose baseline was saved still loading
   (`k-skel`), this run's loaded. 0 server failures. The full run once at the step's end, before the merge.
   **The sleep, the checkin, the levels, the session, 15 Dec (ap), 33 → 26:** `context.ts`'s night reads
   `partOf("night_sleep", undefined, { anyStart: true })` — the signal's entries, its own 18 h window, not
   the signal's 18:00 `from`; `score.ts`'s morning feel reads `hasField(kind, "energy")` (rule 1: the
   type that says how he felt; on the built-ins checkin alone, a test holds it); `traits.ts` `levelOf`
   (a stored catalog's depth in its levels: food 0, product 1, format 2, `null` for money categories, a
   tree in one catalog) read by `choices.ts` (2) and `catalog.ts`; `isSessionKind` gone: `day-rows.ts` and
   the gym page read `hasParts`, `advised.ts` `partOf("sessions_done")` with its span. `score.ts` and the
   gym page leave PAT-90's baseline. **The 26 left, each with its reason:** 13 on pages to be redone whole
   (rule 12: `GoalForm.tsx` 3, `goals/write.ts` 2, Andamento 2, `aggiungi/pasto` 4, `voce/[id]` 2, W-42);
   8 the intake flag's own (rule 4, leave with FD-64: `intake-moves.ts` 6 — FD-64's one move, he ran it
   30 Nov —, `choices.ts:234`, `Composer.tsx`); 2 `pantry` (a stock: Q-542); 3 one type's own code
   (`csv.ts` a meal's rows per food, `estimate.ts` a meal's label numbers, `dock-row.ts` the water's
   step, a `keyof DockStep`), for task 5's lint to settle (a typed map or a listed exception).
   His export holds 0 trackers of his own, so the two traits pick what the keys picked on his data.
   **Replay** `replay-task3e-sample` vs `replay-base`: **118 of 120 equal**, the same two as task 3d (the
   export's `timings`; the open box saved loading in the base, byte-equal to 3d's). No test edited;
   98 related files 652 of 652 (+3 cases); typecheck 0; lint, cpd 392; `condense.json` saved.
   **The pantry, 15 Dec (Q-542 (a), his «yc»), 26 → 24:** the signal `food_stock`, «scorta del cibo»
   (OBJ-86; «scorta» alone is OBJ-21, the count, so the signal takes «… del cibo» as «acqua del giorno»
   does — Claude's pick), entries purchase and stock_count, parts `in` and `sets`; `signals.ts`
   `entriesOf` (the keys, for a query's `inArray`; `partOf` reads it); `pantry/index.ts` reads both, its
   query too. His export holds 0 purchases and 0 counts, so the replay cannot see it: the proof is
   `pantry.db.test.ts`, 9 of 9 (purchases and counts). Sample replay `replay-q542-sample`: 118 of 120,
   the same two as 3e. Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves
   his screen; (d) no page or action added or sped (no floor row).
4. [x] The slots `variants` and `band`, declared only; a band's low and high stored by step 8's one migration (Q-539 (a)).
   **Built 15 Dec (ap):** a field's `band` (`kind.ts` `fieldSchema`: a number, integer or duration only) and
   an object type's `variants` (`catalog-type.ts`: `{ overrides }`, the values a variant may override, at
   least one). Claude's picks (git undoes them): `variants` on objects alone (the things he reuses; W-159's
   pasto, Q-383's porzioni), its keys not checked against `fields` (a food's nutrients are values, not
   fields); the variants' model stays the study before step 8. `types.test.ts` +1: each slot parses, a
   wrong one is refused, no type declares either. Dump vs `dump-task3d.json`: equal but the module's export
   list (`levelOf`, slice 3e). No reader: no replay (nothing a page runs changed). No test edited.
5. [x] The old shapes out once no caller reads them; the lint without baseline for type keys;
   MOD-01, MOD-02 merged from the delta; archive; retro.
   **Q-543 (a), his «yc» 15 Dec:** the old shapes stay as views of `TYPES` (24 files read `kindRegistry`,
   12 test files test the views) and leave with the steps that redo those pages; the 24 compares left are
   a **named list**, `scripts/type-keys-left.tsv` (file, count, why, leaves with), held by `check.py`
   through `condense.py` (`by_file`): a file over its row fails, a row over its file fails until it
   shrinks — tried: one compare added to `csv.ts` failed the check. MOD-01, MOD-02 merged into
   `model.md` (MOD-02's WHEN as the list, not «no baseline»).
   **Full replay** `replay-step3-full` vs `replay-base` (15 Dec, 59 min): 5.001 pages, 0 server failures, **4.997 equal**; the export but its `timings`; 3 open `/cibo/elenco` boxes the base saved still loading, each byte-equal to `replay-q541`'s loaded copy (`cmp-step3-full-base.txt`).
   Archived 15 Dec; retro in ROADMAP «Done» (its interview owed).
   Places: (a) none on screen; (b) nothing decided is touched; (c) nothing leaves his screen; (d) none.
