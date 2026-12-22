# Tasks — 2026-12-19-read-door (step 5 of the path; Q-600 (a); MOD-56)

Each slice: **decided** (every choice it needs is an ID or an answered Q) or **open** (waits for a
letter of his, `proposal.md` «Questions»). Before a slice's code, its `Places:` line (the change
skill, Apply). Buildable now: 0 and 1 (no code). Needs his S22: 0 each time, 4's taps. No
migration in this change. **Every slice's proof (floors.md 5, the rethink's «The proof of equal»):**
no test edited, skipped or deleted; the whole suite run before and after (CI: the PR's `test`); the
replay on the sample (`scripts/replay/sample.py <full run> > sample.json`, then
`replay.mjs --only sample.json --weather <file>`, `--compare <full> <sample> --common`) byte-equal
to slice 1's run on main; `reads.db.test.ts` not up and Oggi's kept pieces still 21, «nothing
carried» on a repeat visit; `node scripts/reads.mjs` run, its counts in the slice's line.

0. [x] **decided (Q-600 (a)), standing, his S22.** *Built 19 Dec, 77712fd9: `phone:tables`, 9 tests (digest 5, held 4); the plan's premise «`V2_TABLES`' keys = the SQL names» counted, 20 of 20; the runs on his S22 stay open (not seen), so does `--local` (no dev server).* Before each slice's push: his phone's tables
   against the server's, every table the device holds (count and a hash each, timings left out); a
   day not equal stops the work and is fixed first; and once more on 25 Dec. **Not built:** no script
   compares the two (premise 11) — the boss's, before slice 2. Places: (a) no screen; (b) Q-587 (a),
   Q-600 (a); (c) nothing leaves his screen; (d) no row moves.
   **Plan (19 Dec, Fable):** no new route, no production command, no secret: both sides are read
   through his phone's own page, the PC compares. *Server:* the page's `fetch` of `/api/sync/load`
   (`load/route.ts:14`, his session; `readLoad`, `core/sync/load.ts:41`: the 20 `V2_TABLES`, no
   `userId`, the mark, one snapshot; 801.512 B a run, `floors.json:639`, ≈ 8 runs to 25 Dec).
   *Phone:* a hook on the worker's `self`, reached by Playwright (`page.reload()`,
   `waitForEvent("worker")`, `worker.evaluate`); `Ask`, `Answered`, `ToWorker` unchanged (Q-603 (a)).
   Rows cross as the same `JSON.stringify` text on both sides. Files: (1) `core/sync/load.ts` —
   `ownerRows(db, owner)`: lines 54–61 lifted out, `readLoad` calls it. (2) `core/sync/outbox.ts` —
   `readHeld(db, owner, device)`: `{mark, outbox, tables}` in one transaction (the state's mark `:40`,
   `outboxCount` `:78`, `ownerRows`). (3) `core/sync/digest.ts` (new, pure, Node-free) — `canon(row)`:
   keys sorted in depth; `digestTables`: a table → `{count, hash}` (sha-256 of its sorted rows);
   `diffTables(phone, server)`: per unequal table the keys only here, only there, changed with their
   field names and `day` (`keyOf`, `keyText`, `verbs/writer.ts:30,40`), never a value.
   (4) `device/worker.ts` after `device.open()` (`:127`) — `self.lifeosHeld`: two `device.kick()` (a
   sent batch's answer has the mark from before it, `batch.ts:293–299`), then `readHeld` as JSON; null
   before the first load. (5) `scripts/phone-tables.ts`, `npm run phone:tables` — adb as
   `chrome.mjs:39–44` (no `ANDROID_SERIAL`: the one `adb mdns services` name), the production tab
   found or opened, hook then load, ≤ 3 tries until the marks are equal and `outbox` 0, else exit 3
   «not comparable» with the device's state (unsent is no difference); equal: exit 0, «20 of 20
   equal, N rows, mark M»; not: exit 1, counts and `diffTables`. Writes
   `~/Projects/LIFEOS/review/<day>/read-door/phone-tables-<HHMM>.json`. `--local`: `localhost:3200`
   in headless Chromium, the dry run. Tests (Q-600 (a), DT-30, DT-66; none edited): `digest.test.ts` — any order → one hash; a
   row less, more, changed → table, key, field, day; random rows. New `api/sync/held.db.test.ts` on
   `device.db.test.ts`'s `phone()` (`:136`): 60 random water writes on both sides, synced → no
   difference; one unsent → `outbox` 1; a phone row changed by hand → named; another owner's rows
   never held. He runs `! cd ~/Projects/lifeos && npm run phone:tables -- --local`, then without
   `--local` (phone unlocked, «Wireless debugging» on). **Not seen:** workers over CDP on his S22;
   Neon's driver and PGlite printing each column alike (one field differing in every row is a format:
   fixed in `canon`). The opened tab takes the store from his other tab (`hold.ts`) until that reloads.
1. [x] **decided (floors.md 5; memory replay-sample-per-slice, reads-by-text).** *Done 19 Dec: the full replay on main (5.001 pages, 3.511 s, 0 failed) and `sample.json` (116 pages, all 5.103 pairs); the four pages' statements by text (38 · 19 · 6 · 5, equal to `reads-baseline.json`) and the water read's 12 run on his data, 3 days of 3 (29c2b6e6; `LIFEOS/review/2026-12-19/read-door/` README.txt, `slice1/`).* Places: (a)–(d) none (no code). The baseline on
   main, no code: the full replay on his newest export (`lifeos-2026-12-18.json`, loaded in a PGlite
   copy, the frozen clock and weather), once; `sample.py` → this step's `sample.json`; the statements
   of `/oggi`, both Elenco pages and Come valutiamo listed by text (a throwaway copy of
   `reads.db.test.ts`, never committed); the worker's statements for one water read counted on the
   same copy (PGlite, Node). Kept in `~/Projects/LIFEOS/review/2026-12-19/read-door/`. Docs: the floors
   table's «Before» column made exact (premise 7's 12 is written, not run). Tests: none (no code).
2. [x] **decided (Q-601 (a), Q-602 (a)).** *Built 19 Dec, 1fc72771: `core/read/` request · rows · door, 9 tests.* The door, alone: `packages/core/src/read/` — the
   request type, its parser (refused `invalid` as the write door's input), the rows of a request in
   one statement (`ownedBy`), the E2 engine (`engines/metrics/metric.ts`) for buckets and
   aggregates, the done and the previsti apart, additive parts by voce · riga · esercizio · pasto,
   coverage. No caller yet. Tests citing PAT-114, MOD-56, MOD-61, DT-10, DT-03: properties on random
   voci on PGlite — the parts sum to the whole exactly; done + previsti = the day with the plan; a day
   with no voce of the type is unknown, a logged day without the thing 0; one statement a request
   (counted on the client); another owner's rows never answered (DT-30, a cross-user read). Docs:
   PAT-114's «Today». Places: (a) no screen; (b) Q-601's letter; (c) nothing leaves his screen;
   (d) no page, route or action added.
3. [x] **decided (Q-602 (a)).** *Closed 20 Dec (step 7): every one of the 20 placed — moved, or held with its gap in proposal.md's floors table (13 hand-made, by name).* The F reads call the door (the strangler's first turn): each F read in
   Q-602's reach keeps its name, parameters and answer and asks the door inside; under (a) 20
   (`readSessionKeys` apart: the old Piano, step 8). The 35 unnamed reads (`reads.mjs`' last line)
   read one by one: each a read of a measure joins this slice, each a helper of a write is named.
   Tests: each old body kept as a test's reference for this step, and the door's answer compared
   with it on random inputs (no existing test edited); the existing tests of each read unchanged
   and green. Replay sample equal. Docs: MOD-56's «Today» (the count). Places: (a) every caller of
   each read, from `inventory.tsv`'s `callers` and `composedBy`, unchanged; (b) Q-602's letter;
   (c) nothing leaves his screen; (d) no row moves; `reads-baseline.json` not up.
   **Plan (19 Dec, Fable):** 20 of 20 bodies opened: **none answers a measure `ask` gives equal** —
   each answers rows, spans, or groups with more columns (a last day, a routine, a role). So under
   Q-604 (a) all 20 take the door's rows and keep their maths; `ask` is held to the old answer as a
   property where a measure exists (4, below). No signature, caller or existing test changes.
   *The rows grow first* (`read/rows.ts:86`; Q-571 (a): only by what these reads read; the request
   type of Q-601 (a) does not change): a new `entryRows(db, owner, spec)` holds the one statement;
   `rowsOf(db, owner, req)` becomes `entryRows` of the request's spec, its answer unchanged
   (`door.db.test.ts`, 9 of 9, untouched). `RowSpec`: `types` (a list, or `"all"`); `frame` (the
   four of `ReadFrame`, and `{from?, to?}` with either end open: since · up to · all time);
   `fields` (numbers, as now); `only {status?, items?, top?}` (stored status in, `item_id` in,
   `parent_id is null` — in the WHERE: narrow rows); `children` (types read by their parent, a
   row of the frame, any day and status, live: `rows.ts:152`'s session rule for many);
   `want {plain?, lines?, sets?, things?, parent?, names?, fulfilled?, clock?, whole?}`:
   `plain` = fields that are no number → `EntryRow.plain[field] = {text, bool}`; `lines` = the
   lines though no field asks them, a line gains `unit`, `formatId`; `sets` `"work"` (today's six
   columns) or `"all"` (+ `rir`, `durationS`, `distanceM`, `inclinePct`, `startedAt`, `endedAt`);
   `things` = catalog fields of the entry's item and of each line's item, `thing[field] = {num,
   text}`, `ownedBy`; `parent` = `parentItemId`; `names`, `fulfilled`, `clock` = the item name,
   the fulfils link and the settings join, asked only by `rowsOf` (off for the reads: fewer
   bytes); `whole` = every column of the entry and of its values, lines, line values, sets, links
   (from it) and money, for `readDays`. `EntryRow` gains `endAt`, `confidence`, `createdAt`,
   always. Numerics leave as `::text`, timestamps come back as `Date` (as drizzle gives them).
   `whole`'s select and its decoder in a new `read/whole.ts`, made from `getTableColumns`.
   *Door limits* (`door.ts:9–14`): **1 lifted in 3a** — in `atomsOf` (`door.ts:124`) a running
   field (the registry's `running`, as `goals/read.ts:122`) keeps, per type and day, only the
   reading `totalByDay` picks (`engines/signals/level.ts:94`), done atoms only; 2 (`leftOut`)
   stays for slice 5, 3 (the hour) for slice 6, 4 stays (the rows carry `plain`, `ask` still
   answers numbers). The head's «No place calls it yet» rewritten.
   *The proof, each sub-slice:* (1) `read/seed.ts` (new, a helper like `verbs/property.ts`; not
   a copy of `door.db.test.ts`' seed): two people's random voci of every kind the 20 read —
   meals and intakes (role text, servings, a saved meal's item, lines with `formatId`, units,
   a name with «Creatina», catalog numbers and words: `creatine`, `pattern`, `kind`,
   `muscleGroups`, `unit`), water, weigh-ins, steps (with and without an hour), sleep and nap
   spans, trips, purchases and counts (`food_stock`, a shop), sessions with exercises (some
   with no `position`) and sets (sides, warm-ups, undone, rir, time, metres, incline), links,
   money, `confidence` under 1, every status, some in the trash. It writes what the app can:
   a trashed session's exercises trashed with it (`entries/trash.ts:19`), a child on its
   parent's day. (2) `read/equal-3b…3e.db.test.ts` (new; PAT-114, MOD-56, DT-10, DT-30): each
   old body pasted whole as `old…` (as it is before the sub-slice), 60 random argument sets a read,
   `expect(now).toEqual(old)`; where the old SQL has no `ORDER BY` both sides sorted by their
   JSON text; the other person's rows never answered; statements counted on the client, never
   more than the old. A difference is reported, never tolerated (no rounding, no test changed).
   (3) `LIFEOS/review/2026-12-19/read-door/slice3/measure.db.test.ts` (a throwaway under `src/`,
   never committed; the PGlite copy of README.txt): per read, old against new on his days —
   statements, bytes (the JSON text of the rows the client gets), ms (median of 20) →
   `slice3/<3x>.json`. **A read whose bytes more than double, or whose ms rise, is left as it
   is and named «held» in the slice's line** (floors.md 7; Q-606 below) — the others move.
   (4) the replay sample; `reads.db.test.ts` — where a page now reads less, `reads-baseline.json`
   lowered to the number it prints, same commit (it only shrinks); `node scripts/reads.mjs
   docs/spec/changes/2026-12-19-read-door/inventory.tsv` (lines moved), `reads.test.mjs`,
   `check.py`, `npx tsc`, `next build` once (core is in client bundles).
   *3a built 19 Dec (run 16, Opus): `entryRows(db, owner, spec)` in `rows.ts`, `rowsOf` its door
   spec (door's 9 tests untouched, green); the knobs 3b reads only — `types`, open-ended `frame`,
   `fields`, `plain`, `only {status, top, started}`, `lines {fields, things}`, `sets`, `names`,
   `fulfilled`, `clock`; `endAt`, `confidence` always, a line's `unit`. Left to the sub-slice that
   reads them (Q-571 (a): the rows grow by what a moved read reads): sets `"all"`, `children`,
   `only.items`, `parent`, `whole` (`whole.ts`). Limit 1 lifted (`oneReadingADay`, `door.ts`).
   `seed.ts` (`seedEntries`); both tests in one file, `rows.db.test.ts` (60 specs × 2 people
   against plain selects, 1 statement each, DT-30; steps a day = `readNumberFields`, 20 frames),
   seen red with `started` and the lift taken out, then green, 11 of 11.*
   *3b built 19 Dec (run 17, Opus): measured first, on a copy of his export (`slice3/3b-narrow.json`,
   18 Dec · 14 Dec · 20 Nov): through 3a's rows every read brought 1.8–262× the bytes (all
   columns; the creatine reads every line of every meal), so the rows narrowed first — `columns`
   (only the keys asked leave, typed `Narrow<K, L>`), `lines {columns, named (ILIKE), holding
   "values" | "things", needed}`; `rows.db.test.ts` grew to each knob against plain selects (13
   of 13 green; each knob broken in turn: red, 4 of 4). Then, Q-606 (a): **held** for bytes
   `readRoleKcal` (3.5–3.7×) and `readCreatineDoses` (1.95–2.06×); held for time under Q-607 (a)
   `readUses` (+1.7–2.9 ms; 2 → 1 statements); **moved, 4:** `readNumberFields` (and `readNumbers`),
   `readSpans`, `readQualityEntries`, `readCreatineLines` (bytes 0.73–1.84×, +0.1–0.4 ms; statements
   1 → 1). `equal-3b.db.test.ts`: the four old bodies whole, 60 argument sets each, two people,
   equal; each new body broken in turn: red, 4 of 4. 30 of 30 answers equal on his data
   (`measure-3b.test.ts.txt`, the eight with the held ones). Not proven, said: `top` (the seed has no
   children until 3c), a name outside ASCII (`ILIKE` now in the database, as the old read). The
   replay sample (`slice3/3b-sample`, 117 s): 115 of 117 equal; the export apart only in `timings`
   (a sample logs fewer requests); `/oggi` 30 Nov's sleep chip: on 25 Nov two long sleeps, the
   old heap order gave the 4 h one, the door's start order the night (6 h) — Q-608, built as (a).
   7 bodies, not «eight»: `readNumbers` composes `readNumberFields`.*
   *3c built 19 Dec (an Opus worker, 9037ff99): measured first on a copy of his export
   (`slice3/3c.json` → `3c-keys.json` → `3c-final.json`; 18 Dec · 14 Dec · 20 Nov, median of 20).
   The rows grew by what these reads read (Q-571 (a)): `children` (a type read by its parent, any
   day and status), `only.items`, `sets` `"all"` or by key (3c's sets `"all"` brought 2.0–2.5× the
   bytes to `readExerciseLog`: each read now names its keys, as 3b's `columns`), `things` (an entry's
   thing's words), the columns `createdAt` and `parentItemId` (asked by `columns` only), `plain`
   carrying a yes / no; a `setsDone` knob tried, no byte less on his data (his 509 undone sets are on
   planned exercises), taken back. **Moved, 4:** `doneWithValues` and `readMeals` (inside
   `readEnergyRows`: 17 → 9 statements, bytes 0.49–0.52×, −4.5 to −14.8 ms), `readWeekWork` (2 → 1,
   1.11–1.13×, +0.1–0.25 ms), `weekCostsReader`'s planned sessions (1 → 1). **Held, 4:**
   `readTrainingHistory` (6 → 1 through the door, but the session's call +1.0–1.7 ms, Q-607 (a)), `readExerciseLog`
   (3 → 1, the Elenco's all-time call +1.7–2.1 ms, Q-607 (a)), `readRoutineSessions` (bytes 3.19×: all
   of a routine's sessions against 12, Q-606 (a)), `readSessions` — under the bytes and ms lines, but
   its order moves the answer: the old sets came in the heap's order (on his days out of position
   order), the door's by position, and its exercises by id; `sessionCost` counts the gaps between
   consecutive sets, so a session's cost moves (in the session's own order 19 Oct's week 325 → 128
   kcal on a day): Q-609 drafted (the worker's report). Held, it keeps its own reads but takes its
   sessions from `doneWithValues` (5 → 4). `equal-3c.db.test.ts`: the old bodies whole, 60 argument
   sets each, two people (`seedTraining`: sessions, exercises some with no `position`, sets with
   sides, warm-ups, undone, rir, time, metres, incline, clocks to the microsecond, trashed with their
   session), 4 of 4; each moved body broken in turn: red, 5 of 5. `rows.db.test.ts` grew a training
   spec (60 × 2 people, one statement, DT-30), each new knob broken in turn: red, 8 of 8.
   `reads-baseline.json`: /oggi 38 → 37, /cibo/elenco 19 → 18 (meals and intakes in one read); cpd
   275 → 269. **Order, compared sorted, its callers named:** the old SQL had no `ORDER BY`; the door
   gives day · start · id (Q-608 (a), read as the pattern): `readWeekWork`'s list (its first
   exercise per muscle is «Cosa aggiungere»'s, `missingVolume`), `readEnergyRows`' steps, trips,
   sleeps and sessions within a day (5 days of his have two done sessions: a day's cost summed in
   another order, 1 ulp on the seed), a meal's lines summed by position (106 of 415 meals of 56 days
   apart by ≤ 2 ulp, 3.4e-16). The replay sample (`slice3/3c-sample`, 118 s): 111 of 117 equal to
   `full-main`; against `3b-sample` 5 pages apart, each a bar part's width in the 14th digit (the
   same kcal shown), and on 4 Oct (Oggi, Cibo) a zero-wide «Allenamento previsto 0» part:
   `piecesOf` (`features/day/day-energy.ts`) draws it when `spend.end − plain` > 0, two sums of the
   same parts by two paths — the meals' last digit tips it over 0 (a guess, not computed). Decided by the boss, not asked (a defect the spec implies, the cause fixed): no session planned, no planned part (`day-energy.ts`, a test); seen again at the next replay, not yet. Not proven, said:
   the bodies' «live» against a live child of a trashed parent (as 3b); a session's exercise on
   another day than its session (0 of 704); Neon printing a set's clock in JSON as PGlite does.*
   *3d built 19 Dec (an Opus worker, ea8d9c31): measured first on a copy of his export
   (`slice3/3d.json`, `measure-3d.test.ts.txt`; 1, 7, 14 days ending 18 Dec · 14 Dec · 20 Nov, the
   clock known or read, median of 20). `whole` is a column asked by `columns: ["whole"]` (as 3c's
   `createdAt`), `types: "all"` reads every type; `read/whole.ts` builds the select and the decoder
   from `getTableColumns` (a number as its text, each value through its column's
   `mapFromDriverValue`, keys in the table's order). As JSON objects it brought 1.42–1.55× the
   bytes and +1.7–2.6 ms on 14 days (`3d-objects.json`, it would be held); as JSON lists of columns
   (no keys) **moved**: statements 10 → 4 known, 11 → 5 read, bytes 1.01–1.03×, ms −1.5 to −2.5 (1
   day), −7.1 to −8.9 (7), −10.5 to −15.9 (14); 18 of 18 answers equal sorted, none equal unsorted
   (the old lists in the heap's order). The lists come in a fixed order: a value and a line's value
   by field, a line and a set by position, a link by its other end and relation (Q-608 (a)).
   `seed.ts` grew `seedWhole` (links, a done fulfilling two planned, money with its category, a value
   naming a thing, note, source, block, a line's product and format, a set's speed, load text and
   load entry). `equal-3d.db.test.ts`: the old body whole, 60 argument sets × two people, `DayRows`
   equal sorted key by key (`Date`s and number texts), `composeDay` equal unsorted, statements never
   more, his rows only; its one order read is the links' — a done fulfilling two planned folds the
   last link met, so on those days the links are put in one order on both sides (seen apart in 1 of
   6 runs before that: Q-611; his export has 0 links, no code of the app writes one). `rows.db.test.ts`
   grew a whole spec (60 × 2 people, one statement, every column against plain selects, DT-30).
   Broken in turn — a number without `::text`, money dropped, sets by id, `"all"` leaving a type
   out: red, 4 of 4. The worker's water read (`readWaterWeek`, `3d-water-texts.json`): 12 → 6
   statements on each of 18 Dec, 14 Dec, 20 Nov (for slice 4). `reads-baseline.json` unchanged: the
   empty account reads no entry, so 2 statements before and after. The replay sample
   (`slice3/3d-sample`, 120 s): 111 of 117 equal to `full-main`, against `3c-sample` only 4 Oct
   (Oggi, Cibo) apart — the zero-wide «Allenamento previsto 0» part gone (5bb10941), so 4 Oct is
   still apart from `full-main` only by bar widths in the 14th digit (3c's meal sums), as 21 Oct;
   30 Nov is Q-608; the export apart only in `timings`. Not proven, said: Neon printing a
   timestamp in JSON as PGlite does (as 3c), a value's order by field under Neon's collation (no
   caller reads it), the worker opening on the built app.*
   *Q-609 built 19 Dec (an Opus worker, 6a0f9abe; his «yc», (a)): `readSessions` through the
   door (`children`, sets by key, `things` pattern · kind, `createdAt`), its exercises by
   `placed` (`training/history.ts`: the stored place, else the order added, ties by id — the rule
   `readTrainingHistory` now calls too), its sets by place. Measured on a copy of his export
   (`slice3/pglite-q609`, `measure-q609.test.ts.txt`, 28 days to 18 Dec · 14 Dec · 20 Nov,
   median of 20): statements 4 → 1, bytes 1.50× (the held body's 4 statements; 1.45× was against
   3c's 5), ms −1.0 to +0.1; equal to the old body with its reads put in place, 3 of 3. **What
   moves** (`slice3/q609-moves.json`): 54 of 61 done sessions come out of the heap in another
   order (7 equal, not «24»: an SQL count over the sets' heap order, as the old read got them);
   41 costs move, 38 down (to −218 kcal: the heap's zig-zag summed rests the session never had),
   3 up (≤ +13): 10 Oct 357 → 140, 6 Oct 341 → 139, 19 Oct 308 → 122 kcal at his week's body; at 80 kg
   and BMR 1800 the 3c figures hold: 19 Oct 325 → 128, 16 Nov 268 → 199. Of the 77 days of his 11
   automatic weeks, 41 costs and 73 food targets move (a week keeps its kcal, its days share it
   again, BD-31: −111…+99 kcal; 6 Oct 2613 → 2509, 21 Oct 1996 → 2071); a week made again (E4, «Ricalcola»)
   would move in 10 of 11, 12 Oct's expenditure 2758 → 2663, the others −36…+36. On his 704
   exercises every one has a stored place, none tied, no two sets at one place: `placed`'s
   «order added» and its id tie-break decide nothing on his data. `equal-q609.db.test.ts`: the
   old body whole, with `inPlace` its two reads ordered in SQL (not by `placed`), 60 argument
   sets × two people, the seed's sets and exercises rewritten so the heap is not the place
   (>20 answers apart from the heap), unsorted, statements never more, his rows only; a hand case
   (A added first, placed second; B's sets stored 2, 0, 1): rests 6 min, 2 in the heap's order,
   the cost up with them. Broken in turn — no exercise sort, sets reversed: red, 2 of 2 (both
   tests each). No existing test edited; `equal-3c`'s sorted compare still holds. The replay
   sample (`slice3/q609-sample`, 136 s): against `3d-sample` 35 pages and the export apart (the
   export only in `timings`); each page only by numbers that follow the cost — a day's kcal and
   its macro bands, voti ±1, heat colours, «− 106 → 95 kcal: vanno ai giorni con sessione», 30
   Nov's «Allenamento» part narrower (191 → 131), its icon dropped by its width — and 4 Oct by
   bar widths in the 14th digit (one session summed in another order, the same 146 kcal).
   `reads-baseline.json` unchanged (the empty account has no session). Not proven, said: Neon
   printing a set's clock in JSON as PGlite does (as 3c).*
   *3e built 19 Dec (an Opus worker, no code; measured only): all six **held**, none moved, so
   no knob grew (Q-571 (a)), no `equal-3e`, no `ask` check, no build, no replay. Measured on a
   copy of his export (`slice3/pglite-3e`, `measure-3e.test.ts.txt` → `slice3/3e.json`; 18 Dec ·
   14 Dec · 20 Nov, median of 20; each old body whole against a door version): five read groups
   the database counts, the door brings every row. `readItemUses` (meal · session · trip, every
   used id, 1 → 1): bytes 2.92–3.61×, +0.13–0.65 ms · `readEntryBand` (a meal's «time», a sleep's
   «end», 2 → 2 in its body, 3 → 3 counted on the client in `3e.json`, the third not named): 13.9–82.6×, +0.29–1.45 ms · `readIntakeDays` (28 days and all time, 1 → 1):
   1.39–1.45×, but +0.31–0.53 ms (held for time, Q-607 (a)) · `readPreSessionUses` (1 → 1):
   208.7× (218 B → 45 KB), and 25.3 → 3.5 ms (−21.7 to −22.0): the old join is slow, the door
   faster — two numbers pull apart, held for bytes under Q-606 (a) · `readPackUses` (1 → 1;
   a line's `formatId` and «only lines with a pack» tried as knobs, taken back): 31.9×, +5.3–5.7
   ms. `readPantry`: his export holds **0** purchases and 0 counts, so it answers `[]` after one
   statement either way (2 B), the door +0.38–0.43 ms: held by the rule. On a further copy with
   120 purchases and 5 counts written on 15 of his foods (`pglite-3e-buy`, `buy-3e.test.ts.txt`,
   `3e-pantry-bought.json`): 7 → 4 statements; with today's knobs 1.29–1.33× bytes, −0.18 to
   +0.14 ms; with a `lines.items` knob (the meals' lines of the tracked foods only,
   `3e-rows-knobs.diff`, taken back) 0.76×, −1.2 to −1.4 ms — Q-612, decided by the boss
   (b): held until his own purchases exist, then measured again (BACKLOG run 19). Answers: 33 of 33 equal sorted on his data, 6 of 6 on the bought copy; unsorted only
   the bands and the pantry (the groups come in the hash's order). `reads-baseline.json`,
   `inventory.tsv` unchanged. Not proven, said: the door's ms on the bought copy, made by a
   script, not by him; why the old `readPreSessionUses` join takes 25 ms (not opened: a plan
   of the query, for a later slice outside the door; its gap is `open`: the next cut is its SQL
   keeping 218 B).*
   *3f built 19 Dec (a Sonnet worker, checked by the boss): `HELPERS` in `reads.mjs`, the 36
   unnamed (`rowsOf` is now `entryRows`), each opened: W 20, O 8, N 6, D 1, M 1; the script
   fails on a name with no row or a row with no name (seen: a row taken out, exit 1). One verdict
   did not hold and moved: `textValues` is O (only `listBlocks`, `readCycles` call it). Mixed,
   kept W with the reader named in its line: `ownsItem` (also `readBlockWhat`), `liveTwin` (also
   two name-taken checks), `outboxCount` (also the device's count). `hasSettings`, `ownerTables`:
   no caller outside tests. Docs: MOD-56's «Today», `door.ts`' head; the floors' «Now»: no row
   counts a page's statements (`reads-baseline.json` does), nothing to move.*
   **3a — the rows and the lift, no read moved.** `rows.ts`, `whole.ts`, `door.ts`, `seed.ts`.
   Tests: `read/rows.db.test.ts` — each knob against a plain select of the same rows on the
   seed, one statement whatever the spec, another person's children never (DT-30);
   `read/running.db.test.ts` — `ask` sum of steps a day = the old `readNumberFields` (BD-40).
   **3b — eight reads over a frame of days** (statements before → after):
   `readNumberFields` (`goals/read.ts:81`, 1 → 1; `[kind]`, from…to, `only.status` done; `n`,
   `at` from the row, `totalByDay` kept; `readNumbers` `:68` untouched, it composes it) ·
   `readSpans` (`:170`, 1 → 1; `endAt`; rows without both ends dropped; the rows' order day ·
   start · id refines its `ORDER BY day`) · `readQualityEntries` (`quality/read.ts:14`, 1 → 1;
   `only.top`, `confidence`; with a field, only rows that hold it) · `readUses`
   (`things/uses.ts:56`, 2 → 1; `"all"`, the registry's `tapField`s as `fields`, `want.lines`,
   `only` done · top; no hour: dropped in its maths) · `readRoleKcal` (`food/portion-read.ts:20`,
   1 → 1; `["meal"]`, the 35 days before, `fields ["kcal"]`, `plain ["role"]`; a meal with no
   kcal line left out; kcal = `Number(lineTotals(…).kcal)`, `food/totals.ts:12`) ·
   `readCreatineLines` (`training/context.ts:63`, 1 → 1; `EATEN_KINDS`, 28 days, `want.lines`;
   `/creatin/i` on the name) · `readCreatineDoses` (`food/creatine-read.ts:15`, 1 → 1; the
   window, `want.lines`, `things ["creatine"]`; a line with no `creatine` number dropped; the
   rows shaped as `dosesByDay` takes them). `ask` held equal: the kcal of a meal (`sum`, parts
   `meal`) = `readRoleKcal`'s.
   **3c — five training reads, by parent.** `readSessions` (`energy/read.ts:230`, 5 → 1;
   `["session"]` done from…to, `children ["session_exercise"]`, `fields ["durationMin"]`, sets
   `"all"`, `things ["pattern", "kind"]`; no `doneWithValues` here) · `readWeekWork`
   (`training/history.ts:272`, 2 → 1; 28 days, sets `"work"`; done and not warm-up filtered in
   its maths) · `readTrainingHistory` (`:80`, 6 → 1; `["session"]` from day − 120 to the day
   before, `children`, `fields ["position"]`, sets `"all"`, `things ["muscleGroups"]`; the
   sessions holding a done exercise asked, less `except`, chosen in its maths; the routine is
   the session row's item) · `readExerciseLog` (`training/log.ts:41`, 3 → 1; all time, `only`
   done and `items [exerciseId]` when given, sets `"all"`, `want.parent`; sorted day then
   `createdAt`, newest first) · `readRoutineSessions` (`:179`, 1 → 1; `["session"]` all time,
   `only` done · `items [routineId]`; sorted, cut at `limit`). The local `rowsOf` maps of
   `history.ts:193` and `log.ts:99` keep their name: the import is `entryRows`.
   **3d — `readDays` alone** (`day/read.ts:163`; every page and the worker): `"all"`, from…to,
   `want.whole`; its rounds 1 and 2 (entries; values, lines, sets, links, money) and the line
   values become the one statement; `known ?? readClock`, `readUserKinds`, the catalog's
   `items` and `itemValues` (group O, outside Q-602) and `splitDay` stay: 10 → 4 with the clock
   known. Each row is rebuilt to the old type, key by key (`equal-3d`: `toEqual` on `DayRows`,
   `Date`s and number texts included; 1, 7 and 14 days). The water read in the worker falls
   from 12 statements (slice 1's `water-texts.json`): counted again, for slice 4.
   **3e — six reads the database counts or walks, measured first:** `readPantry`
   (`pantry/index.ts:98`, 9 → 6: the events with `fields` quantity · priceCents · packages and
   `plain ["shop"]` up to today; then one frame since…today of `EATEN_KINDS` with `want.lines`
   gives the lines, the servings and the logged days; `foodsOf` and the units stay, catalog) ·
   `readItemUses` (`catalog/uses.ts:32`, all time, `only.items`) · `readEntryBand`
   (`day/hours.ts:32`, 2 → 2: the voce, then its type's 90 days) · `readIntakeDays`
   (`food/catalog.ts:696`; the file is at 800 lines of 800: not one more) ·
   `readPreSessionUses` (`food/moment-read.ts:13`; meals and sessions in one frame, paired in
   its maths) · `readPackUses` (`food/usual-brand.ts:74`). `ask` held equal: a thing's count
   (`per: "thing"`) = `readItemUses`' `all`; the hours' count = `readEntryBand`'s type band.
   Counted on his 18 Dec export, rows the door would bring against groups read now:
   `readItemUses` meal 332 · 28, session 54 · 3, trip 23 · 4; `readPackUses` 1.777 lines · 69;
   `readEntryBand` (meal, 90 days) 486 · ≤ 48; `readPreSessionUses` 325 meals + 61 sessions ·
   ≤ 28; `readIntakeDays` (all time) 142 · 122. Expect most of them «held».
   **3f — the count.** The 37 unnamed (35 on 19 Dec + `ownerRows`, `rowsOf`), 12 opened, 25 by
   file and callers — each opened before it is written in a new table `HELPERS` of
   `reads.mjs` (name → verdict; the script fails on one with no row, as `GROUP`); a verdict
   that does not hold is reported. **Helper of a write, 21:** `addChange`, `addWithChange`,
   `changesSince`, `keepDeviceRow`, `openDeviceRow`, `outboxBatch`, `outboxCount`, `hasTwin`,
   `liveEntry`, `liveItem`, `liveTwin`, `lockedKind`, `ownLines`, `ownsItem`, `textValues`,
   `userKindId`, `takenKindKeys`, `readingOf` (`entries/write.ts:142`), `createProductFrom`,
   `linkNear`, `blockSeedOf`. **A thing's own rows (O's shape, outside Q-602), 7:**
   `itemValues`, `keptNames`, `purchasesOf`, `listBlocks`, `listObjects`, `listUserKinds`,
   `mergePreview`. **Not his measures (N's shape), 6:** `checkDatabase`,
   `ownerByEmailForLocalScript`, `ownerTables`, `ownerRows`, `exportAll`, `hasSettings`. **The
   door, 1:** `rowsOf`. **A read of a measure, 2, joining 3c:** `lineValues`
   (`entries/line-values.ts:11`) with its private callers in `energy/read.ts` — `readMeals`
   (`:166`, 6 → 1: `EATEN_KINDS` done, `fields` kcal · protein · carbs · fat) and
   `doneWithValues` (`:106`, 2 → 1: `fields` + `plain`) — and `weekCostsReader`'s own select of
   the planned sessions (`energy/costs.ts:67`, 1 → 1). `readKindTable` (an older page) keeps
   `lineValues`. Docs: MOD-56's «Today» and the floors' «Now» (how many of 20 moved, how many
   held, the statements), `door.ts`' head.
   **Not proven, said:** the rows' «live» also drops a live child of a trashed parent, which every
   old body but `readDays` keeps — 0 of 2.250 voci on his export, and `trash.ts:19` trashes the
   children; `/creatin/i` against `ILIKE` on a name with letters outside ASCII; PGlite and
   Neon printing a number alike (slice 0's note); a session's exercise on another day than
   its session (0 of 704), which `readTrainingHistory`'s frame would miss; the bytes and ms of
   every read until (3) runs. **Q-606** (drafted in the run's report): what a «held» read does.
4. [ ] **decided (Q-603 (a)).** The water read through the door: `readWaterWeek` asks the door for the
   week's water voci, sessions and sleep pieces (its widened frames as the request's frame), on the
   server's Oggi and in the worker; under (a) `Ask` and `Answered` unchanged. Tests citing FD-72,
   MOD-65, PAT-114: acqua's 60 random writes and «Annulla», each box equal to a fresh worker's whole
   read, unchanged and green; the box's data equal on the Oggi sample. His S22 (his phone near): 20
   taps, each undone — drawn ≤ 100 ms still (Q-587 (a)); the worker's statements for a read counted
   against 12. Places: (a) the water box on Oggi and in the worker (`water-local.ts`,
   `water-here.ts`, `asks.ts`); (b) Q-585…Q-588 (a), Q-598 (a); (c) nothing leaves his screen;
   (d) the row `page:/oggi/[[...day]]` re-measured if its statements fall.
   *4 built 19 Dec (an Opus worker, 5144e4ec): measured first on a copy of his export
   (`slice4/pglite`, `measure-4.test.ts.txt` → `slice4/4.json`; 18 Dec · 14 Dec · 20 Nov, median of
   20; the old body whole against the new): **moved** — the worker's read (its clock read, then the
   week) 6 → 5 statements, bytes 1.00–1.07×, −0.56 to −0.60 ms; Oggi's widened call (clock known)
   5 → 4, bytes 1.00×, −0.40 to −0.94 ms; answers equal unsorted, 6 of 6. The cut: the sleep pieces
   ride in the week's one statement. `rows.ts` grew `also` (some types' rows, of some states, in
   another frame, ORed in the same WHERE); `day/read.ts` grew `readDaysAnd` (readDays and the `also`
   rows whole; `readDays` is its days, so `reads.mjs` says `readDaysAnd` F, `readDays` C);
   `readWaterWeek` asks it for the week (its frames widened by the caller's) and the done sleep and
   nap pieces of the nights' frame, and no longer calls `readSpans`. `Ask`, `Answered`, `asks.ts`,
   `water-here.ts` unchanged (Q-603 (a)). **Kept whole, said:** the week stays every type, not «the
   water voci, sessions and sleep pieces» alone — Oggi draws its whole day from it (`day-page.tsx`
   `wide.days`) and `water-read.db.test.ts` holds the box's own frame equal to `loadDays` whole, so a
   narrow read would edit a test or move Oggi; a narrow read for the worker alone measured
   (`narrow-4.test.ts.txt` → `4-narrow.json`, the entries statement only): 198 → 10 KB, 7.8 → 2.1 ms
   on 18 Dec (20× fewer bytes, 14 Dec 28 → 1.8 KB, 20 Nov 166 → 8 KB) — Q-613, not built.
   `rows.db.test.ts`: a spec with `also` (60 × 2 people against plain selects, one statement, his
   rows only); broken in turn — its status, its frame's end, the OR dropped: red, 3 of 3.
   `equal-4.db.test.ts`: the old body whole, 60 argument sets (the box's frame, the clock known or
   read, wider or narrower frames) × two people, `toEqual` unsorted, statements never more, his
   rows only; broken in turn — a planned piece let in, the week not cut to its days, a piece with
   no end let in, the state test dropped: red, 4 of 4. Acqua's tests (`water.db.test.ts`: 60 random
   writes and «Annulla», each box equal to a fresh worker's whole read; `device.db.test.ts`;
   `water-read.db.test.ts`) unchanged and green. One test line moved, said: `reads.test.mjs` pinned
   «`readWaterWeek` composes `readSpans`», a fact about the code this slice changes; now
   `readDaysAnd`. `reads-baseline.json`: /oggi 37 → 36. cpd 269, as the baseline. `next build`
   green; the built app (`next start`, a copy of his export, headless Chromium at 360 px,
   `slice4/built/run.json` and its photos): the worker opened (engine 9.8 MB, 4.8 s), loaded,
   synced, no console error; the water box drew from the worker (0 / 2 L), +250 drew 0,3 / 2 L and
   the voce «19:40 250 ml» (the ask 54 ms: write 43.7, read and draw 8.8), «Annulla» drew 0 / 2 L
   again (27.6 ms). The replay sample (`slice4/4-sample`, 128 s): 116 of 117 equal to
   `q609-sample`, the export apart only in `timings`. **His S22, 19 Dec 19:50 (the boss):** the built app (:3310,
   `slice4/pglite-app`, the preview account) through `adb reverse`, a new tab of his Chrome, 20 ×
   (+250, «Annulla»), 20 of 20 back to 0 / 2 L, no error (`slice4/phone/taps.mjs` → `taps-2.json`):
   tap → drawn, from the input's own `timeStamp` to the frame where the label changed: add median
   88,8 ms (max 155,1; 13 of 20 ≤ 100), undo 94,7 (max 161,9; 10 of 20); the worker's own answer
   add 65,8, revert 70,6. **Not comparable** to Q-598's 72,4 ms (0 of 20 over), which was
   production over Wi-Fi with slice 9's script: here a local server through adb and another
   clock start — so neither met nor missed; the same script on main's build is the next look,
   and Q-613's narrow read (each tap reads the week again, 198 → 10 KB) the cut. **Not seen,
   said:** the worker's statements counted in Node on
   PGlite (5), not inside the browser's worker; the row `page:/oggi/[[...day]]` (ms and KB over
   HTTP) not timed again — its statements fell by one on the empty account only; MOD-56's «Today»
   not touched.*
   *Q-613 (a) built 20 Dec (an Opus worker, his «yc go on ap»): the worker reads only the box's
   types — `waterTypes` (`day/water.ts`: the three signals' entries and every state of his
   registry), passed as `only` to `readWaterWeek` and `readDaysAnd` (his kinds read first, then
   the days of those types; each row's new `shown`, `rows.ts`: no live voce of its day fulfils it
   nor holds it, so the days keep exactly the voci the day whole draws). Both worker reads use it:
   the week (a read) and the one day read again after a tap (`asks.ts` `oneDay`; the brief's «reads
   the week again on each tap» was off: since Q-598 (a) a tap reads its day only). Oggi's server
   read unchanged. **4-narrow recounted** on a copy of his 18 Dec export: bytes 6 of 6 the same,
   ms within 0,4. **Measured** (`slice4/measure-q613.test.ts.txt` → `q613.json`, median of 20,
   compose included), old → new: the week 18 Dec 5 → 5 statements, 208,2 → 13,8 KB, 12,3 → 4,9 ms;
   14 Dec 5 → 3, 34,8 → 5,7 KB, 3,9 → 3,1 ms; 20 Nov 5 → 5, 174,8 → 10,2 KB, 9,6 → 4,2 ms; the one
   day 18 Dec 4 → 4, 44,2 → 1,7 KB, 4,0 → 3,0 ms; 14 Dec 4 → 2, 30,9 → 1,8 KB, 3,1 → 2,3 ms; 20
   Nov 4 → 4, 36,2 → 1,7 KB, 3,6 → 2,8 ms (2 statements are the sessions' item names, which the box
   never draws: the next cut). On his export every day 28 May–18 Dec, two clocks, read then one day
   again: the box equal, 410 of 410; 0 of 418 water, session, sleep and nap voci in or fulfilled by
   another voce (`q613-premises.json`). `water-narrow.db.test.ts`: the old way pasted whole, 60
   argument sets × two people (seeded voci, a state of his own, voci nested, folded, chained in
   every type), the box `toEqual` after a read and after one day again, statements and rows never
   up, his rows only; broken in turn — sessions or states left out of the types, `shown`'s fulfils
   or parent half, the parent's fold, day or life, the fulfiller's day or life, the days' `shown`
   filter, the week or the day read whole: red, 12 of 12. Acqua's tests, `water-read`, `equal-4`,
   `rows`, `reads.db` unchanged and green; `next build` green; the built app (`slice4/q613-built`,
   headless at 360 px): the worker synced, no console error, +250 and «Annulla» drawn (photos;
   against slice 4's they differ by the clock only, Sunday 09:26 against Saturday 19:40 — not
   compared on one clock). **Not seen:** his S22; the bytes inside the browser's worker.*
5. [x] **decided (Q-602 (a)).** The composers ask the door: the C reads on current pages in Q-602's reach
   (under (a) 25 less the old Piano's `readDayPlans`, `readPlanInput`) build requests instead of
   calling F reads; a frame read twice on one page is read once (the floors' cut: Oggi's week).
   An F read left with no caller stays, its test with it, until step 10. Tests: the existing ones
   unchanged; the replay sample equal; `reads-baseline.json` lowered where the count fell (it only
   shrinks). Docs: the floors table's «Now». Places: (a) each composer's page (Oggi, Elenco, Come
   valutiamo, the gym session); (b) none changed; (c) nothing leaves his screen; (d) the rows of the
   pages whose statements fell.
   **Plan (20 Dec, Opus; Fable out):** *Counted again* (`inventory.tsv` on dac16dd9; every page's
   statements by text and caller on the reads test's empty Sunday, `LIFEOS/review/2026-12-20/read-door/slice5/
   page-texts-stack.json`: /oggi 36 · /cibo/elenco 18 · /corpo/elenco 6 · come-valutiamo 5, equal to the
   baseline). C on current pages **26**, not 25: `readDays` turned C in slice 4; less the old Piano's two,
   **24**. 10 name an F read themselves (`readDays`, `readWaterWeek`, `readEnergyRows`, `readCreatine`,
   `readUsualShares`, `readUsualBrand`, `readDayDock`, `readLibrary`, `readEntryGrown`,
   `readExerciseJudged`); Q-602's `readDay`, `readPricedDay`, `readExerciseScores` reach one through a C.
   The other 11 hold: 8 read O only; `readAddThings` (→ `readUses`, held) and `readSessionViews` (→
   `readTrainingHistory`, held) through a helper, `readEntryWithDays` through `loadDays`. «Oggi's week
   read twice» is off as said: the week whole is one statement (6); what is read twice is the weigh-in
   (`readNumberFields` date−27…to and `readCreatine`'s `readNumbers` date−28…date, statements 20 · 23) and
   `readEnergyRows`' four entries statements over one frame (12–15, `ensureWeekTargets`; on his visits
   `readPricedDay`'s too). **Stay, and why:** `readDay`, `readDays`, `readWaterWeek` (one request
   already); `readUsualShares`, `readUsualBrand`, `readDayDock`, `readLibrary`, `readExerciseJudged`,
   `readExerciseScores`, `readAddThings`, `readSessionViews` (their F reads held, Q-606 (a), Q-607 (a));
   the 8 O-only; `readEntryWithDays` (its entry's day before its days). **5a — `readEnergyRows`
   (`energy/read.ts:281`), one request:** meals and intakes with lines, weigh-ins, steps · trips · sleeps,
   sessions with their exercises and sets in one `entryRows` (types, `fields` and `columns` the union,
   frame from…to+1; each part filtered back to its types, its fields and `to`), the maths unchanged; 6 → 3
   statements. **5b — Oggi's weigh-in once:** `day-page.tsx` reads it from date−28 and gives the rest
   only ≥ date−27; `readCreatine` split into reads and a pure `creatineOf` (the gym keeps the reads),
   Oggi calls `readCreatineDoses` (held) and `creatineOf`; 2 → 1. Riding the week's `also` instead
   brings whole rows (≈ 5× the bytes, held by Q-606 (a)): not built. **5c — read once inside the
   composers:** `readTargetsFor` reads his goal rows once for `ensureWeekTargets` and `readDayTargets`
   (`goalRows`, as `readRangeTargets` takes them, PRD-31; −1); `readEntryGrown` asks one request for every
   grown type (N → 1 on a day of his; the pure half of `readNumberFields` exported). **5d — Come
   valutiamo:** `quality-section.tsx`'s four `readQualityEntries` (one frame) one request (−3; the F read
   left with no caller stays to step 10); `latestSubject`'s `loadDays` + `readSpans` as `readWaterWeek`
   does (`readDaysAnd` with `also`, −1 with a sleep model). Each composer builds its request beside a pure
   half in `core` (if the boundary lint refuses `core/read` in the shell, the request moves into core).
   **Expected, empty account:** /oggi 36 → 33 (5a) → 32 (5b); /cibo/elenco 18 → 15 → 14 (5c); /corpo/elenco
   6; come-valutiamo 5 → 2. His visits: `readPricedDay` 4 → 1 more on Oggi. **Proof, each:** measured
   first (`slice5/measure-5x.test.ts.txt`, his 18 Dec · 14 Dec · 20 Nov on a copy of `slice4/pglite`,
   median of 20: statements, bytes, ms; a part over 2× the bytes or slower is held, Q-606 (a), Q-607 (a));
   `equal-5x.db.test.ts`: the old body whole, 60 argument sets × two people (`seedEntries`,
   `seedTraining`), `toEqual` **unsorted** (every old read is in the door's day · start · id), statements
   never more, his rows only; each new piece broken in turn and seen red (5a: a part's type out, the to+1
   filter, a part's fields, the children). Callers that take one by order, named: `weightOn`, `[...series]
   .reverse().find` (`day-page.tsx:252`), `readCreatine`'s `.at(-1)`, `weekEnergy`'s `.find`
   (`energy/week.ts:76`). The replay sample against one run on dac16dd9 first (Q-613 ran none);
   `reads-baseline.json` lowered with the count; floors «Now» and `floors.json`'s three rows. **Places:**
   5a (a) Oggi's day cost and its week's targets, Elenco's targets, the meal and voce pages through
   `readTargetsFor`; 5b (a) Oggi's goal line, weigh-in, creatine; 5c (a) Elenco, Oggi's grown boxes;
   5d (a) Come valutiamo; all (b) none changed, (c) nothing leaves his screen, (d) the counts above. The gym
   session: nothing moves (its creatine lines read twice, one held: the next cut). **Gaps, open:**
   `readPricedDay` from the week whole (the whole lacks the exercises' `kind`); the O reads read twice
   (Q-614).
   *5a built 20 Dec (an Opus worker): measured first on a copy of `slice4/pglite` (his 18 Dec
   export; `LIFEOS/review/2026-12-20/read-door/slice5/measure-5a.test.ts.txt` → `5a.json`; the
   old body whole against the new, median of 20; the week's frame, 56 days before the Monday of 18
   Dec, 14 Dec, 20 Nov — two frames, 18 and 14 Dec share a Monday — and `readPricedDay`'s 15 days
   to each). **The plan's one request (6 → 3) is held for the week** (`5a-full-union.json`,
   `5a-full-union.diff`): bytes 1.17×, `readPricedDay`'s 15 days −0.4 to −1.0 ms, but the 56 days
   +2.1 to +3.1 ms (Q-607 (a)): every meal row carries the sessions' and weigh-ins' columns (a
   JSON column on 415 meals ≈ +2 ms, `5a-variants.json`) and the exercises' OR scans every row
   of the frame. Tried and taken back: a `parents` knob (no ms less); nulling the scalar columns
   of other parts (no ms less). **Built, 6 → 4:** the meals keep their own request (its spec
   unchanged, now `mealsOf` over its rows); the weigh-ins, steps, trips, sleeps and the sessions
   with their exercises (`children`) and sets in one `entryRows`, the night after `to` as `also`
   (sleep and nap of `to`+1, done), each part filtered back to its types and end day
   (`readEnergyRows`; `readSessions` keeps its own request through the same `sessionsOf`).
   `rows.ts` grew `for` (Q-571 (a): only what this read reads): a hanging column — values, plain,
   lines, sets, things — read only for some types, null in SQL for the others and `[]` / `{}`
   back in the row. Measured, old → new: statements 6 → 4 in each of the 5 frames, bytes 1.00–1.01×,
   ms −0.9 to +0.5 (week −0.3, +0.2; priced −0.9, +0.5, −0.9); 5 of 5 answers equal **unsorted**.
   `equal-5a.db.test.ts`: the old body whole (bdbfe30f), 60 argument sets × two people
   (`seedEntries`, `seedTraining`, closures), `toEqual` unsorted, statements fewer, his rows only,
   every part answered > 10 times (the night after `to` too); `for` against the same spec without
   it, 60 random type sets × two people, one statement. Broken in turn (`5a-breaks.txt`) — a part's
   type out, no night after `to`, the movement cut at `to`, a field out, the children out, `for`'s
   sets on sessions only, a null left as `{}`, the case dropped: red, 8 of 9; green, said: the
   exercises cut at `to` (the seed writes a child on its parent's day; his export 0 of 704 apart,
   as 3c). Two filters the plan named dropped as unobservable: each part's fields (every reader
   reads only its own fields) and the children's parent (`sessionsOf` takes a session's exercises
   by its id; his export: 704 of 704 exercises under a session). Callers by order: `weekEnergy`'s
   `[...weighIns].reverse().find` (`energy/week.ts:76`) and `readPricedDay`'s day read the same
   order (unsorted equal). `reads-baseline.json`: /oggi 36 → 34, /cibo/elenco 18 → 16 (not 33 and
   15: the meals apart). The replay sample: first on bdbfe30f (= dac16dd9 + docs; `slice5/base-
   sample`, 123 s), then the branch (`slice5/5a-sample`, 124 s): 116 of 117 equal, the export apart
   only in `timings` (970 → 974 rows); base against `slice4/4-sample` 116 of 117, the same.
   `inventory.tsv`: `readEnergyRows` no longer composes `readSessions`. **Not seen:** Neon's ms (one
   trip less on each Oggi visit, two on a week made); the page's ms and KB over HTTP; an exercise
   on another day than its session. **Q-615** (drafted in the worker's report): the 6 → 3 request
   for the 15-day call only, or as built.*
   *5b built 20 Dec (an Opus worker): measured first on a copy of `slice5/pglite-5a` (his 18 Dec
   export; `LIFEOS/review/2026-12-20/read-door/slice5b/measure-5b.test.ts.txt` → `5b.json`; Oggi's two
   weigh-in reads and its creatine, old against new, median of 20; 18 Dec · 14 Dec · 20 Nov, `to` as
   the page takes it: 18 · 18 · 22 Nov). **Built:** `day-page.tsx` reads weight and waist once from
   the day −28 (`CREATINE_WEIGHT_DAYS`, now in `food/creatine.ts` with `CREATINE_WEIGHT_KG`), hands
   the day card, the goal and the week the day −27 on (`numbersFrom`, `goals/read.ts`, pure), and
   sizes the stores with `readCreatineDoses` + `creatineOf` (pure: the last weigh-in of the 28 days
   to the day, a later or earlier one left out, else 75 kg — FD-63); `readCreatine` is the gym's,
   its two reads then `creatineOf`. Measured, old → new: statements 3 → 2 on each day, bytes
   0,73–0,77×, ms −0,75 to −0,99; 3 of 3 answers equal. The week's `also` instead (≈ 5× the bytes,
   the plan's count, not counted again): not built (Q-606 (a)). `equal-5b.db.test.ts`: the old
   bodies whole (98e5c265), 60 argument sets × two people (`seedEntries` + weigh-ins added on about
   a third of the days, two on some, one person with 36 days without, the creatine food at 1 g per 100 so the
   stores are not full), `toEqual` unsorted, statements fewer, his rows only (counted from the
   tables); the callers by order compared: `weightOn`'s 7 days and `[...series].reverse().find`,
   `creatineOf`'s `.at(-1)` on a tie; each case met > 5 times (the 28th day before alone, none in 28,
   a weigh-in after the day, a tie); the gym's `readCreatine` equal, statements the same; `creatineOf`
   on a list 28–60 days back and to 10 days after equal. Broken in turn (`5b-breaks.txt`): red 8 of
   10; green, said: `creatineOf` without its sort (the door gives day · start · id) and without its
   early `null` (`creatineOn` answers `null` on no doses). `reads-baseline.json`: /oggi 34 → 33. The
   replay sample on the branch (`slice5b/5b-sample`, 138 s) against `slice5/5a-sample` (= 98e5c265's
   code: 55428b0d…98e5c265 changed only `BACKLOG.md`): 116 of 117 equal, the export apart only in
   `timings` (974 → 982 rows); 3 sampled pages draw the stores. `inventory.tsv`: `readCreatine` no
   longer reached from Oggi. **Not seen:** Neon's ms (one trip less on every Oggi visit); the
   page's ms and KB over HTTP. The gym session still reads its weigh-ins and creatine lines apart
   (the next cut, as planned).*
   *5c built 20 Dec (an Opus worker): measured first on a copy of `slice5b/pglite-5b` (his 18 Dec
   export, the committed migrations applied as `createLocalDb` does: the copy had no `changes`
   table and a made week writes; `LIFEOS/review/2026-12-20/read-door/slice5c/measure-5c.test.ts.txt`
   → `5c.json`; the old bodies whole (65d73a2e) against the new, median of 20; 18 Dec · 14 Dec ·
   20 Nov). **Built:** `readTargetsFor` reads his goal rows once and hands them to
   `ensureWeekTargets` and `readDayTargets` (`goalRows`, a new last parameter, as
   `readRangeTargets` takes it); `readEntryGrown` asks `readNumbersByKind` (`goals/read.ts`: one
   `entryRows` for every grown type, `kind` among its columns, each type's rows filtered back and
   read by `numberFieldsOf`, `readNumberFields`' pure half, now exported; no type, no read). The
   request sits in core beside its pure half, not in the shell: the spec of a numbers read is
   written once (PRD-53). Measured, old → new: `readEntryGrown` 2 · 3 · 2 → 1 statement (water and
   trip; steps, water, trip; steps and water), 1,14–1,15× the bytes (the `kind` column), −0,25 …
   +0,25 ms; `readTargetsFor` with the week made on the visit 12 · 12 · 11 → 11 · 11 · 10, 0,99×,
   −0,35 … −0,68 ms; with the week found 6 · 6 · 5 the same, −0,04 … +0,41 ms (no rise over 1 ms,
   Q-607 (a)); 9 of 9 answers equal. So on his visits the Elenco reads one less only on the first of
   a week; an empty account makes no week, so every visit there reads one less.
   `equal-5c.db.test.ts` (`features/day/`: it needs `rowGrown`): the old bodies whole
   (`readTargetsFor`, `readEntryGrown`'s read, `readNumberFields` before its half moved), 60
   argument sets × two people (`seedEntries`, `seedTraining`, trips with a distance and come stai
   added, goals of every kind both read, weeks and days fixed by hand; one person with a body, so E4
   makes his weeks, one without), `toEqual` unsorted (the Maps as their entries in order), his rows
   only (counted from the tables); `readEntryGrown` one statement (none with no grown type), the
   day's last reading compared (`entryGrown`'s `new Map(history…)`, the caller by order); two or
   more grown types on 70 sets; `readNumbersByKind` against `readNumbers` one type at a time, a
   field two types share (`servings`) and a running one (steps); `readTargetsFor` one statement
   less on each week made (76), the same when found (18) or ahead (26), the stored week equal.
   Broken in turn (`5c-breaks.txt`): red 14 of 14 — either goal hand-off dropped, the handed rows
   ignored or empty (day, E4), the kind filter, the fields' union, the empty early answer, done
   only, the `kind` column, the types' order, the running total, the rows' order, the 90 days.
   `reads-baseline.json`: /cibo/elenco 16 → 15 (not 14: the plan's −1; /oggi 33 stays, an empty
   account has no grown box). The replay sample on the branch (`slice5c/5c-sample`, 116 s)
   against `slice5b/5b-sample`: 116 of 117 equal, the export apart only in `timings` (982 → 946
   rows); 4 sampled pages draw a reach's panel. `inventory.tsv`: `readNumbersByKind` a new F read
   (F 27 → 28), `readEntryGrown` composes it, not `readNumbers`. **Not seen:** Neon's ms (one trip
   less on a week's first Elenco visit, one or two on each Oggi visit with two or three grown
   boxes); the page's ms and KB over HTTP.*
   *5d built 20 Dec (an Opus worker): measured first on a copy of `slice5c/pglite-5c` (his 18 Dec
   export, the committed migrations applied first; `LIFEOS/review/2026-12-20/read-door/slice5d/
   measure-5d.test.ts.txt` → `5d.json`; the old bodies whole (977540db) against the new, median of
   20; 18 Dec · 14 Dec · 20 Nov). **Built:** «Con quali dati» asks `readQualityKinds`
   (`quality/read.ts`: one `entryRows` for the four kinds, the fields' union read only for the
   kinds that ask one — `for` — `kind` among the columns, each ask's rows filtered back and read by
   `qualityEntriesOf`, `readQualityEntries`' pure half; no ask, no read); `readQualityEntries` left
   with no caller, its test with it, to step 10. The subject's week and its sleep pieces in one
   request: `loadDaysAnd` (`day/index.ts`, `readDaysAnd` with `also`, as `readWaterWeek`;
   `loadDays` now its days) and `spansOf` (`goals/read.ts`, `readSpans`' pure half, also
   `readWaterWeek`'s, so the shape is written once, PRD-53). Measured, old → new: the four 4 → 1
   statement, 1,10× the bytes (the `kind` column), −1,48 … −1,81 ms; the sleep model's week and
   pieces 5 → 4, 1,00–1,01×, −0,38 … −0,70 ms; the days alone (the other models) the same, 1,00×,
   −0,08 … +0,10 ms; 9 of 9 answers equal. Nothing held (Q-606 (a), Q-607 (a)). The page's
   statements, empty account, per model (the reads test's harness, old by `git stash`): food 5 → 2,
   weighing 9 → 6, sleep 8 → 4, water 7 → 4. `equal-5d.db.test.ts` (`features/day/`: it needs
   `sleepOfDay`): the old bodies whole (`readQualityEntries`, `loadDays`, `readSpans`), 60 argument
   sets × two people (`seedEntries`, `seedTraining`, and what the seed does not write: a type of his
   own, children of a meal or a night — some of a voce in the trash — a weigh-in with only its
   waist, steps and weigh-ins holding each other's field, ties at one minute), `toEqual`
   unsorted, one statement for any asks (none for none), his rows only (counted from the tables);
   the callers by order compared: E9's `quality` (sorted by day and minute, a tie kept in the
   read's order; 24 ties met), `dayOf`'s `.find`, the subject's `[...days].reverse()` with
   `sleepOfDay` on each day (545 nights met); the page's four asks on 20 sets, a kind asked twice on
   16, the sleep pieces on 76, the days alone on 40; `readSpans` against its old body on 60 frames.
   Broken in turn (`5d-breaks.txt`): red 16 of 16 — the kind filter, the fields' union, `for`,
   `top`, done only, the `kind` column, the empty early answer, the asks' order, the frame's end,
   an estimate, a voce without its field, `also` not handed on, the registry, the days' order, a
   piece without its end, the pieces' order. `reads-baseline.json`: come-valutiamo 5 → 2 (as
   planned). The replay sample on the branch (`slice5d/5d-sample`, 122 s) against
   `slice5c/5c-sample`: 116 of 117 equal, the export apart only in `timings` (946 → 968 rows); the
   sample holds 6 Come valutiamo pages (each model with a subject). `inventory.tsv`:
   `readQualityKinds` a new F read (F 28 → 29), `readQualityEntries` with no caller. **Not seen:**
   Neon's ms (three trips less on every Come valutiamo visit, four with the sleep model); the
   page's ms and KB over HTTP. **Left:** the weigh-in model still reads its weigh-ins and goals
   apart (riding the week's `also` brings whole rows, ≈ 5× the bytes by 5b's count on Oggi, not
   counted here: not built, Q-606 (a)).*
   *5e built 20 Dec (an Opus worker, worktree `lifeos-5e`; Q-614 (a)): counted again first, by text
   and caller (`LIFEOS/review/2026-12-20/read-door/slice5e/page-texts-before.json`, the reads test's
   empty Sunday): /oggi 33 reads `settings` 5× (`readClock`, `readMicroTargets`, `readEnergyRows`
   through `ensureWeekTargets`' made week, `readPlace`, `readDock`), `kinds` 2× (`readDaysAnd`,
   `addContext`); /cibo/elenco 15 `settings` 3×, `readFoodChoices` 2× (the shelf's doubles and the
   list); /corpo/elenco 6 `readExercises` 2× (the same). On his data more (`pages-old.json`, each page
   whole on a copy of `slice5c/pglite-5c`, a repeat visit): `readFoodChoices` reads the clock again
   inside (1× on Oggi, 2× on the Elenco), and on a day priced the closure twice (`readClosure` and the
   priced day's 15 days). **Built:** `readClock`'s one row grew `birth_year`, `height_cm`: `body`
   (sex, birth year, height), `place` (`placeOf`, `readPlace`'s pure half) and `dock` (`dockOf`, in
   `dock-row.ts`); `readMicroTargets`, `readEnergyRows`, `ensureWeekTargets`, `readTargetsFor`,
   `readPricedDay`, `readJudgeRefs` take the body, `readFoodChoices` the clock row (each optional: no
   argument, the old read); Oggi reads his kinds once (`readUserKinds`, a promise made once: the query
   runs again on each await) for `readDaysAnd` (`given`, through `readWaterWeek`'s `kinds`) and the add
   (`addContext`); its closure is `closureIn` of the priced day's closures when there is one, else
   `readClosure`; the Elenco reads its foods (30 days) or exercises (with `today`) once, the doubles
   counted from them and handed to `readLibrary` (`given`). Measured, old (cf09ecf1) → new, the page
   whole (`5e.json`, `measure-5e.test.ts.txt`): Oggi on 18 Dec · 14 Dec · 20 Nov 92 · 63 · 78 → 85 ·
   56 · 71 statements (through the conditional layer 91 · 63 · 77 → 84 · 56 · 70), 0,999× the bytes,
   −7,1 · −6,8 · −3,5 ms; /cibo/elenco (cibi, pasti) 28 → 21, 0,82× and 0,76×, −27 and −26 ms;
   /corpo/elenco 18 → 16, 0,92×, −8 ms (median of 20, three rounds old and new in turn); the tree each
   page hands the client equal in all 6 pages × 10 runs. `equal-5e.db.test.ts` (`app/(app)/oggi/`: it
   imports the add and the Elenco): the old bodies whole (`readMicroTargets`, `readPlace`, `readDock`,
   `addContext`, the shelf's doubles), the plain path for the reads made optional, 60 argument sets ×
   two people (his settings changed before each: sex, birth year, height, a city good or bad, dock pins,
   off, step), `toEqual` unsorted, the statements exact (one less each settings, kinds, foods' clock;
   the list's own rows), his rows only (counted from the tables); the stored week equal when made; the
   callers by order compared whole: `kindRegistry(rows).all`, `exerciseTwins`' `.find`, `twinPairs`.
   Broken in turn (`5e-breaks.txt`): red 32 of 32, the page wiring against `reads.db.test.ts`.
   `reads-baseline.json`: /oggi 33 → 28, /cibo/elenco 15 → 12, /corpo/elenco 6 → 5 (Q-614's 28 and
   12). The replay sample on the branch (`slice5e/5e-sample`, `REPLAY_PORT=3301`, 136 s) against
   `slice5c/5c-sample`: 83 of 117 by `--compare`, the 34 apart only in the server actions' ids (a
   build in another folder); with them masked 116 of 116 (`cmp-masked.py`; 5b against 5c the same,
   its control), the export apart only in `timings`. `scripts/replay/replay.mjs`: the port from
   `REPLAY_PORT` (3300 unset), so two workers replay at once. **Not seen:** Neon's ms (7 statements less
   on each Oggi visit of his, 7 on /cibo/elenco's, 2 on /corpo/elenco's); the page over HTTP. **Gaps, open (Q-nn drafts in the
   worker's report):** Oggi's Piano input read twice (`writeDayPlan` and `planRows`: 6 statements each
   on his 18 Dec, 3 on an empty account); a gym day's `readTrainingHistory` 3× (6 statements each) and
   `readExercises` 2× (2 each), inside kept pieces; the pages that are not current (the meal and voce pages,
   the add's pages, Andamento) still read the settings again, the argument there for them.*
   *Merge of 5d and 5e, 20 Dec (b9c0372c; a worker): the merged sample's 114 of 117 was the replay's
   timing, not the merge. The two pages (`/oggi/2026-12-16`, `/cibo/2026-10-21`) differed only by the
   band's `dim` (8 → 0, 6 → 0), every other byte equal, the 5 `data-part` boxes the same. `dim` is a
   client effect: `PartsBand` starts with `lit` null (`packages/kit/src/PartsBand.tsx:38`, the server's
   HTML has no `dim`) and sets it in `useEffect` (`:39–57`); a page saved before that effect ran has
   none. Seen on the same build (c9e61134's code): 2 of 9 small runs (`merged/fix/run1`–`run9`, the
   first runs after a build) saved `/oggi/2026-12-16` with 0, the other 7 with 8; a probe reading what
   `pick()` saw, 26 loads, always 8. The same symptom was met in acqua-local 8a («a client effect drew
   differently in the before run», 2 Oggi pages there, equal on a fresh run). The whole sample on the
   merged tree again: `merged/again1` (built) and `again2`: 116 of 117 each against `slice5d/5d-sample`,
   the export apart only in `timings`. No code changed, so no test (nothing turns red on c9e61134);
   the reads and `reads-baseline.json` as merged. **Gap, open:** the replay saves a page at
   `networkidle`, which does not wait for client effects (Q-nn draft in the worker's report).*
   *5f built 20 Dec (an Opus worker, worktree `lifeos-5f`; Q-616 (a)): counted again first
   (`LIFEOS/review/2026-12-20/read-door/slice5e/pages-old.json`): on his 18 Dec `readPlanInput` 6
   statements under `writeDayPlan` and 6 under `planRows` (`readBlocks` 3, the 28 days, the blocchi
   on the day, their objects); 14 Dec and 20 Nov none (a past day writes and plans nothing); an
   empty account 3 + 3. **The premise, checked:** `writeDayPlan` writes today's entries, and of the
   input that is `written` (the blocchi on the day, a trashed entry included): the input read
   before the writes is not the one read after them. So `writeDayPlanAnd` (`write-day.ts`) hands
   back the input with every blocco it wrote joined to `written`, and those another tab wrote first
   (the unique index); the blocchi, their objects and the days before are not written.
   `writeDayPlan` is its count. `planRows` takes it (`input`, today only) through `planInputWith`
   (`day-blocks.ts`): only the ciclo steps' objects the input lacks are read (one statement, none
   when every step holds a blocco's object); `readPlanItems` the items read, once in the code. A
   day to come reads its own, as before. `planRows`' `voci` is `entries` now (its one caller; the
   names check counts a held key a file). Measured, old (56650b83) → new, the page whole on a copy
   of `slice5e/pglite-5e` (`slice5f/measure-5f.test.ts.txt` → `pages-old.json`, `pages-new.json`,
   `5f.txt`; median of 20): /oggi 18 Dec 85 → 79 statements (the input 12 → 6), 0,978× the bytes,
   −19 ms; 14 Dec 56, 20 Nov 71 and 19 Dec as a day to come 53 the same; 19 Dec as today on a first
   visit (a fresh copy, once) 65 → 59, 0,970×; the tree handed to the client equal in all 5. On his
   data the hand-off equal to the read after it, 18 and 19 Dec (his 3 blocchi plan nothing on
   either: nothing written, 0 rows). Empty account (`reads.db.test.ts`): /oggi 28 → 25.
   `equal-5f.db.test.ts` (`app/(app)/oggi/`: it needs `planRows`): the old path is the code
   itself (`writeDayPlan`, then `planRows` reading its own); random Piani of two people (blocchi
   of every when and recurrence, rotations with an archived object, types with and without their
   defaults, «nel ciclo»; `seedEntries`), 60 argument sets with random ciclo steps (a blocco's
   object, a routine of no blocco, the other person's, no row), a previsto trashed before, a voce
   of his own: the handed input equal to the one read after the writes (blocks and history in
   their order, items and `written` as sets: looked up by id only), the rows equal unsorted, the
   statements exact (0, or 1 for a missing step object), his rows only (counted from the tables);
   met: 21 sets wrote, 39 none, 15 two tabs at once (6 met the other's row), 28 a step object
   read, 14 held, 10 trashed. Broken in turn (`5f-breaks.txt`): red 7 of 7 — the written not
   handed on, another tab's row not joined, the step objects not read or all read again, the
   input ignored or taken without the steps, the page not handing it (`reads.db.test.ts`). Seen
   too: with `written` left stale the rows stay equal on all 60 sets (a written voce covers its
   blocco by `blockId`), so the hand-on keeps the input equal, not only the answer.
   `reads-baseline.json`: /oggi 28 → 25. The replay sample on the branch (`slice5f/5f-sample`,
   `REPLAY_PORT=3310`, 128 s) against `merged/again2` (= 56650b83's code): 83 of 117 by
   `--compare`, with the action ids masked 116 of 116 (`5f-vs-again2.txt`), the export apart only
   in `timings` (972 → 951). `inventory.tsv` regenerated: `readPlanInput` now names 2 statements
   (the items' read moved to `readPlanItems`, not exported, so not a row). **Not seen:** a day
   his Piano writes on his data (his blocchi write nothing on 18–19 Dec; only the random sets
   write); Neon's ms (6 trips less on each Oggi visit of today); the page over HTTP.*
6. [x] **decided (the rethink's «backlog through the path» 4; W-180, W-181, W-154, W-133).** The
   *Q-617 measured 20 Dec (an Opus worker, worktree lifeos-q617): measure only, no code changed
   (`LIFEOS/review/2026-12-20/read-door/q617/`, README.txt; `measure-q617.test.ts.txt` → `q617.json`,
   `q617-cond-ms*.json`, on a copy of `slice5b/pglite-5b`, the migrations applied, a repeat visit).
   **Counted again** on 56650b83: on his 18 Dec and 20 Nov `readTrainingHistory` 3 × 6, not the same
   arguments — the session's before it (A, `session-score.ts:245`: its 8 · 9 exercises, itself left
   out, to its day), with it (B, `judgedWith` :327: the same exercises, to the day +1) and the add's
   (C, `readExerciseJudged` :544: 68 exercises, to today +1); `readExercises` 2 × 2, `sessionViewsOf`
   without `today` and the add's `readTraining` with it (`life.recent` the one difference). 14 Dec (no
   session): C alone, 6 + 2. Empty account: 1 statement (the add's exercises), nothing to share. A, B and
   one exercises read sit in the kept `sessionViews` ({done, weights, rack}); C and the other in
   `addTraining` ({today, weights, rack}) inside `addThings`. **Measured**, the reads alone with the
   page's arguments, old → s1 (A and B from one read inside `sessionViews`) → s2 (one exercises read and
   one history read for the page; the bound): 18 Dec 22 → 16 → 8 statements, 871 → 632 → 344 KB (0,73×,
   0,40×), 90,3 → 73,2 → 42,3 ms; 20 Nov 22 → 16 → 8, 710 → 549 → 344 KB (0,77×, 0,48×), 79,9 → 65,6
   → 40,5 ms; 14 Dec 8 · 8 · 8, 323 · 323 · 344 KB, 39,2 · 39,0 · 38,9 ms (three rounds of 20 in turn;
   run 2: each change within 2,5 ms of these). The page, plain: 85 → 79 → 71, 71 → 65 → 57, 56 statements. Through
   the conditional layer (as production), a repeat visit, old → s1 → s2′ (s2 made valid: the page reads
   both and hands them to `sessionViews`, `addThings`, `addTraining` as an input): 84 → 79 → 71, 70 → 65
   → 57, 56 → 56 → 56 statements; ms (5 rounds of 20 in turn, medians; other workers loaded this PC at
   times) 18 Dec 204,2 → 193,7 → 186,4, 20 Nov 174,3 → 169,2 → 167,1, 14 Dec 166,6 → 167,6 (s1 runs
   the old code there: noise) → **179,2 (+12,6, 5 of 5 rounds)**. **Equal:** 7 of 7 history answers and
   5 of 5 exercises answers, ordered (`keyOf`) and deep, in both sketches; the page tree in all 18 runs
   (3 days × 3 modes × 2 layers); s1: every kept piece's key and value equal (its arguments unchanged);
   s2′: the values equal, the keys not — they hold the shared read's md5 (2,8–3,2 ms to hash on each
   visit) — and s2 as a plain mock is no design under the layer (the add's piece would not record its
   history reads: stale after a set is written). **Verdict:** s1 passes Q-606 (a), Q-607 (a) and is the
   slice; s2′ is held by Q-607 (a) (+12,6 ms on a day with no session); gated to days with a session it
   gains 2–7 ms more than s1 on a repeat visit, a key change across the add (Q-nn draft in the worker's
   report). **Floor** (statements of these reads, a gym day): bound 2, argued from P1 the add lists his
   live exercises with their values (one read), P2 the views and the add judge from his done sessions'
   sets in the frames (one read); now 22, s1 16, s2 8; gap open (the history's 6 statements as one door
   request, held in 3c by Q-607 (a)) and his choice (the page-wide share, the draft). **The slice's
   plan (s1, not built):** `training/history.ts` — `readHistoryRows(db, owner, ids, from, to)`, today's
   six statements with `day` in the first (the frame filtered back), and `historyOf(rows, ids, except,
   day)`, pure (the first rows filtered to `except` and day −120…day, then today's tail, the sessions in
   that order); `readTrainingHistory` the two (C, the Library and the gym page as they are; its own
   bytes and ms measured, else it keeps today's first select, `day` asked only by the shared caller as
   5a's `for`). `session-score.ts` — `sessionViewsOf` reads a session's rows once (to its day +1 when
   done, else to its day: a planned one has no B), A `historyOf(rows, ids, s.id, s.day)`, `judgedWith`
   handed the rows, B `historyOf(rows, ids, null, s.day + 1)`; `sessionViews`' arguments unchanged.
   Proof: this measure; `equal-q617.db.test.ts` — the old body whole (56650b83) against `historyOf` of
   the rows for A and B, 60 argument sets × two people (`seedTraining`, plus two sessions on one day,
   one at the day −120, a child on another day than its session, a skipped exercise, createdAt ties),
   `byExercise` and `past` ordered, `sessions` as a set (its readers, `learnTiming` only, take medians;
   ordered too on his data, 7 of 7), statements 12 → 6 per done session, none with no exercise, his rows
   only; `readSessionViews` whole against its old body (`verify` on). Broken in turn, seen red: each
   bound, `except`, the children, sets, positions, groups and routines filtered back, the done-only day
   +1. `reads.db.test.ts` unchanged (the empty account has no session; /oggi 28). The replay sample
   (masked action ids) against the last run; `inventory.tsv`; floors «Now» of /oggi on a gym day.
   Places: (a) Oggi's done sessions (score, cube, serie's trend), the exercise and routine pages through
   `readSessionViews`; (b) none changed; (c) nothing leaves his screen; (d) /oggi's gym-day row.
   **Not seen:** Neon's ms (5 trips less on each gym-day visit with s1); the page over HTTP.*
   *5g built 20 Dec (an Opus worker; Q-617 (a), s1; 7c142b01, 436ea510): **counted again first** —
   the brief's «85 → 79» was before 5f, which is in: on his 18 Dec the page reads 79, the history 3 × 6
   (`session-score.ts` A :245, B :327, C :544 on e2566c20, as Q-617 said). **Built as planned:**
   `readHistoryRows(db, owner, ids, from, before)` (today's six statements, `day` in the first) and pure
   `historyOf(rows, ids, except, day)`; `readTrainingHistory` the two; `sessionViewsOf` reads a
   session's rows once (to its day +1 when done, else to its day), A and B by `historyOf`, `judgedWith`
   pure. **Decided (each undone by `git revert`, or as said):** the end is `before`, excluded (the door's
   frame `to` is included); `except` is no argument of the read — `historyOf` leaves it out, so the gym
   page's first select meets the judged session's own uses only where a child sits before its
   session's day (equal by test); `day` read for C too: 1,02× the bytes, +0,62 ms median of 9 (max
   +1,01, within Q-607 (a)) — undo: the knob as 5a's `for`; only the uses and the children are filtered
   back, the positions, sets, muscles and routines found by id (a filter there no test can see: their
   breaks are on the read instead); a `?? except` guard taken out (a break left it green: a use with no
   session is dropped anyway); the test in `app/(app)/oggi/` (features may not import drizzle; the old
   body needs it); `reads.mjs` groups `readHistoryRows` F, `readTrainingHistory` C (110 → 111 reads).
   **Proof:** `equal-q617.db.test.ts`: the old bodies whole (e2566c20), 60 argument sets × two people
   (`seedTraining` and the edges: two sessions on a day, one at the day −120 and one before it, children
   before and after their session's day, a skipped exercise with sets, three children added at one
   instant, one in progress), `byExercise` and `past` in order, `sessions` as a set: met 67 twelve → six,
   94 A and 67 B with sessions, 48 where B holds more, 21 with no exercise (0 statements); his rows only;
   `readTrainingHistory` equal on 120 sets (99 with sessions); `readSessionViews` (verify on) equal on 59
   days, 84 views (71 scored, 60 with the time chart, 13 routines of the day). Broken in turn in a side
   worktree (`slice5g/breaks.txt`): red 13 of 13, green 1 as expected (a planned one read to its day +1:
   a cost). No test edited; `reads.db.test.ts` unchanged and green (25). **On his data**
   (`LIFEOS/review/2026-12-20/read-door/slice5g/`, `summary.txt`, `turns.txt`): the page whole on his
   18 Dec export 79 · 56 · 71 → 73 · 56 · 65 statements on 18 Dec · 14 Dec · 20 Nov (through the
   conditional layer 78 · 56 · 70 → 73 · 56 · 65), 0,905 · 1,003 · 0,928× the bytes; on his 20 Dec
   export (today 20 Dec; sessions on 18, 19, 20 Dec) 71 · 71 · 79 → 65 · 65 · 73, 0,90× the bytes,
   −9 … −28 ms plain and −5 … −12 through the layer (old and new in turn, two rounds); the tree handed
   to the client equal in all 6; the session's two reads 12 → 6, 0,51–0,52× the bytes, −14 … −21 ms,
   every answer equal in order. The replay sample on 436ea510 (`slice5g/sample`, built in the worktree)
   against `run22/again`: 116 of 116 with the action ids masked, the export apart only in `timings`.
   **Floor** (these reads on a gym day): bound 2 (Q-617's P1, P2); now 16 (the history 6, the add's 6,
   the exercises 4); gap open — the page-wide share (s2′, held by Q-607 (a)) and the six as one door
   request. **Not seen:** Neon's ms (5 trips less on each gym-day visit through the layer, 6 plain); the page over HTTP; the gym
   page measured (its `readTrainingHistory` equal by test only).*
   *5h built 22 Dec (an Opus worker; the floors' row `readPreSessionUses`; PAT-114, FD-51, Q-606 (a)):
   **why the join was slow** (`EXPLAIN (ANALYZE, BUFFERS)`, a copy of his 20 Dec export): the copies
   these measures run on were never `ANALYZE`d (`pg_stats` holds 0 columns of `entries`), so the
   planner took 1 row for the meals (335) and read every session again for each: 335 index scans,
   21.066 pairs thrown away, 62.634 buffers. After `ANALYZE` the same statement is a merge join, 375
   buffers, 1 ms: the 25 ms of 3e were the copy's, not his app's as far as known (Neon's statistics
   not seen). **Built:** one pass over his meals and sessions, each meal looking at its day's
   sessions of the next 90 minutes by a window: no join, so no plan to guess wrong. **On his data**
   (`LIFEOS/review/2026-12-22/read-door/pre.json`, median of 20, in turn; all time, so no day):
   1 → 1 statement, 218 → 218 B, 12.55 → 1.7 ms with no statistics, 1.08 → 1.2 with them (+0.12, inside
   Q-607 (a)); equal in order. **Proof:** `equal-pre-session.db.test.ts`: the old join whole, 60
   histories × two people, the edges at 0 and 90 minutes and a microsecond past; broken in turn: red
   11 of 11 (`breaks-pre.txt`). **Decided:** the order written (by thing, as the old grouping gave
   it). Undo: `git revert`. **To know:** every ms of slices 3b–5g was taken on copies with no
   statistics; the holds by Q-607 (a) were not measured again. **Not seen:** Neon's plan and ms.*
   *5i built 22 Dec (an Opus worker; the floors' row `readHistoryRows`; PAT-114, Q-606 (a), Q-607 (a)):
   **one statement of its own, not a door request.** Measured beside each other on his 20 Dec export
   (`proto.json`; 20 Dec · 18 Dec · 20 Nov): the door asks 1 statement but 1.39–1.40× the old bytes
   on a session's read and 2.1× this one's (every set, done or not, each with its keys), and
   it reads a session by its own day, so a use on another day would be missed. **Built:** a row an
   exercise of the sessions asked, its sets, place, muscles and routine beside it, the sets as lists
   without keys; it starts with `select` (a `with` at the head would pass by the conditional layer,
   `conditional.ts` `READ`); `historyOf` and the callers unchanged. **On his data** (`history.json`,
   median of 20, old and new in turn), statements 6 → 1, bytes 0.64–0.66×: a session's rows 20 Dec
   276 → 182 KB, 20.0 → 14.6 ms · 18 Dec 265 → 174 KB, 18.5 → 13.5 · 20 Nov 182 → 121 KB, 13.6 → 9.6;
   the add's 301 → 191 KB, 21.3 → 15.1 (with statistics −33 to −37 %). A repeat visit through the
   conditional layer: 6 → 1 statements, 228 → 38 B. **Oggi whole** (`page-*.json`, two rounds in turn):
   18 Dec 65 → 55 statements, −10 and −17 ms · 14 Dec (rest) 56 → 51, −3 and −10 · 20 Nov 65 → 55, −8
   and −9; through the layer the same statements, −6 to +2 ms; the tree handed to the client equal
   12 of 12. **Order:** the old statement wrote none, and once the tables have statistics its
   `sessions` come in another order; now by day, then as added (Q-608 (a)); its one reader,
   `learnTiming`, takes medians. **Proof:** `equal-history-rows.db.test.ts`: the old six whole, 60 argument
   sets × two people, every list and every history equal; broken in turn: red 14 of 15, the one
   green expected (the uses' own filter by owner taken out: the exercises' keeps it; both out: red,
   `breaks-history.txt`). `equal-q617.db.test.ts`: its two counts 6 → 1, by the boss's word, nothing
   else. The replay sample of 5h and 5i together (`sample-base` = 26f65730, `sample-new`): 116 of 116
   pages equal with the action ids masked, the export apart only in `timings`.
   Undo: `git revert`. **Not seen:** Neon's ms (3 rounds of trips → 1); the gym page measured.*
6. [x] **decided (the rethink's «backlog through the path» 4; W-180, W-181, W-154, W-133).** The
   backlog's reads as requests, drawn nowhere (their screens are step 8's): the micros' mean over a
   period with coverage (W-181, FD-41; micros read from the cibo on each view, memory
   micros-computed-on-read); the five goal measures — weight, steps, study, read, save — each equal on
   his export to what `progressOf` reads today, `read` and `save` answering «non so» (no type logs
   them; W-154, Decided 5); the additive parts of a pasto by riga, a day by pasto, a sessione's sets
   and volume by esercizio (W-180, W-54 (5), Decided 3); the hours a voce's type is usually done
   (W-133, today `readEntryBand`). Tests citing PAT-114 and each item's FD or W line. Places: (a) no
   screen; (b) each item's Left line; (c) nothing leaves his screen; (d) no row moves.
   *6 built 20 Dec (an Opus worker): the four reads as requests in `core/read/`, drawn nowhere.
   **Counted first:** `progressOf` (`obiettivi/page.tsx:39`) reads `weight` (`readNumbers`, since or
   28 days), `steps` (`readNumbers`, 7 days), `study` (`readMinutes`, Monday on) and nothing for
   `read` and `save`; his 18 Dec export has 11 goal rows, 8 words: those five and the three
   parameters. A type `reading` exists (put away, 0 voci in his export) but logs pages, not a book
   finished; `money_movements` 2 rows, none a saving: «non so» holds. **Built:** the door grew by
   what this slice reads (Q-571 (a)): `SPAN_FIELD` (an interval's minutes, `readMinutes`' rule),
   `choice` (entries whose choice field holds a word, in the statement's WHERE) and `hourBy` (the
   hour by the end, a night's wake) — `door.ts`' limit 3 lifted, 4 narrowed. `read/measures.ts`:
   `goalRequest` / `readGoalMeasure` (weight the day's mean, steps the day's one reading as a mean,
   so a steps voce with no count stays unknown, DT-03; study the minutes of «study»; `read`, `save`
   `unknown`; the parameters null), `mealByLineRequest`, `dayByMealRequest`,
   `sessionByExerciseRequest` (named apart from `nutrients.ts`' `dayByMeal`, the drawing), and
   `readUsualHours` (one `ask` per hour cut by thing, `bandOf` of its own thing's ≥ 5 or its
   type's). `read/micros.ts` `readMicroMeans`: the eaten voci as the day shows them
   (`readDaysAnd`, `only` the eaten types) and their estimates (`readFoodEstimates`, brand over
   food), each day's micros Oggi's (`foodOf`, lifted from `nutrients.ts` into `food/day.ts`, one
   mapping), FD-41's coverage per micro and day, the mean of the judged days with judged · logged ·
   of, the previsti apart. **Proof:** `equal-6.db.test.ts` and `micros.db.test.ts` (PAT-114, W-154,
   W-133, W-180, W-54, W-181, FD-41, DT-30): 60 argument sets × two people (`seedEntries`,
   `seedTraining`, `seedWhole`, activities of a category with seconds; estimates and salt added),
   no existing test edited; weight against `readNumbers` (a day of two weigh-ins is its mean, met
   > 5 times: Q-nn draft), steps equal, study equal to 9 decimals (exact against the old float,
   DT-10); the hours equal `readEntryBand`, 2 → 1 statements; every part equal to `lineTotals` or
   the sets as the day reads them and summing to the whole; the micros' days equal Oggi's, the
   coverage counted apart, FD-41's edge by hand (0,8 judged, 0,75 «non so»). Broken in turn
   (`step6/breaks.txt`): red 17 of 17. **On his data** (a copy of `slice5b/pglite-5b`,
   `LIFEOS/review/2026-12-20/read-door/step6/measure-6.test.ts.txt` → `6.json`): weight, steps and
   study equal on each of 57 days (23 Oct – 18 Dec), `weightProgress` and `weekDays` too (0 of 55
   days with two weigh-ins); the hours, 63 type · thing pairs × 3 ends × 18 Dec · 14 Dec · 20 Nov:
   equal 439 of 567, the 128 apart all on 14 Dec and 20 Nov and each with done voci after that day
   (the old read has no end, the door ends at today: on the real today equal, 189 of 189 on 18 Dec),
   statements 1.134 → 567; the parts of 529 pasti (6.816 riga values), 70 days (2.116 parts), 40
   sessioni (297 esercizi) equal; the micros' days equal Oggi's on 7 · 30 · 70 days, 5 statements,
   271 KB · 897 KB · 1,8 MB, 29 · 72 · 134 ms on this PC (the whole rows 184 KB of the 7 days' 271:
   the next cut, a narrower spec, open). `inventory.tsv`: 107 → 110 `read…` (F 29 → 31, C 29 → 30).
   The replay sample on the branch (`step6/6-sample`, `REPLAY_PORT=3306`, 125 s) against
   `merged/again2`: 116 of 116 with the server actions' ids masked, the export apart only in `timings`. **Not seen:** Neon's ms and bytes; any screen (none draws them); a goal's bound on the
   read (target against the answer, step 8); a sessione split by gruppo (W-54 (5), not in this item).*
7. [ ] **decided.** The step's end: the whole export replayed once against slice 1's full run;
   `reads.mjs`' counts (target: the 20 F reads of current pages → 0 written by hand); the floors table's «Now» and «Gap»; the
   spec merged (`delta.md` → `patterns.md` PAT-114, `model.md` MOD-56, `domains/data.md` DT-12), the
   folder archived, `check.py`, the handoff; `retro`. Places: (a)–(c) none; (d) the floors rows of
   slices 4–5.
   *20 Dec, run 24: `reads.mjs` counted (F on current pages 21, 13 hand-made: the target «→ 0» not met,
   each row's gap in proposal.md's floors table — 10 his choice, 3 open); the floors' «Now» and «Gap»
   written; the delta merged (PAT-114 into patterns.md §2, MOD-56, DT-12, FD-41, each «Today» counted
   again); items 3 and the second 6 ticked. **The whole replay** (`LIFEOS/review/2026-12-20/read-door/step7/`,
   5.000 pages, 0 failed, 0 unsettled) against slice 1's `full-main`: 4.276 equal with the action ids
   masked (`compare-masked.txt`), the export apart only in `timings`; the 724 apart (`classify.py`):
   341 in the markup only (the week strip's voti and bars), 383 by numbers only — a day's kcal and
   grams, its target, voti ±1, «106 → 95 kcal: vanno ai giorni con sessione» — the moves Q-609 (a)
   wrote down. On the sample, 116 of 116 pages equal Q-609's own sample (`slice3/q609-sample`), and
   its 35 moved are the same 35: after Q-609 nothing on the sample moved. Not proven page by page:
   the 608 apart outside the sample (by their kind only). Left: item 4 (his S22), then the archive
   and `retro`.*
   *W-238, 22 Dec (Q-623 (a): `ANALYZE` on the copy first): the three reads held for their time, timed
   again, the hand-made body against the door's (`LIFEOS/review/2026-12-22/w238/`: `run.sh`,
   `table.txt`, `settle.txt`), on a copy of his 20 Dec export, 20 migrations, the two bodies in turn,
   medians of 40, two runs. **Moved:** `readIntakeDays` (28 and 90 days, all time): 1 → 1 statements,
   1.40–1.45× the bytes, +0.17–0.73 ms (the app's own read once
   moved, a third run: +0.28–0.84), over 1 ms in no case. By Q-607 (a) it could have moved in 3e
   already (+0.31–0.53 there): 3e held it by «any rise». Its answer now comes day by day (the
   old order was the hash's); no caller reads an order. `equal-intake-days.db.test.ts`: the old body
   whole, 60 days since × two people; broken in turn, red 4 of 4; the replay sample before and after
   116 of 116 equal with the action ids masked, the export apart only in `timings`. **Held:**
   `readUses` (20 · 18 · 14 Dec · 20 Nov, 28 days): 2 → 1, 1.18–1.30×, +1.0–1.7 ms.
   **Held, on the line:** `readExerciseLog` all time: 3 → 1, 1.25×; +0.72–1.07 ms in the two runs, so
   settled by a rule set before measuring more (it moves if the 95% bound of the rise is within 1
   ms): +0.95, 95% 0.85–1.06, it stays; one exercise is faster (−0.2 to −0.4). A lead, from the plans
   and not timed alone: the door looks for a trashed parent by reading every trashed entry (~0.34 ms
   a request), which a request for `only.top` rows does not need. Not seen: Neon's ms.*

The plan itself (19 Dec, «ap», this run): the reading list, the premises counted in the code and on
his 18 Dec export, the inventory (`scripts/reads.mjs`, `inventory.tsv`), the floors table, Q-601…Q-603
drafted. No code moved. Tests: `scripts/reads.test.mjs` (the inventory's rows against the files).
