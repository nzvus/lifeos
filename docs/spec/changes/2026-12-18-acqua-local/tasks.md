# Tasks — 2026-12-18-acqua-local (Q-571 (a); ADR-0070)

Each slice: **decided** (every choice it needs is an ID or an answered Q) or **open** (waits for a
letter of his, `proposal.md` «Questions»). Before a slice's code, its `Places:` line (the change
skill, Apply). Buildable now, in order: 2, then 3. Needs his S22: 1, 9. A migration: 4 only (its own
PR, never auto-merged, applied on his «migrate»; code reading it merges after, DT-32).

0. [x] The plan (18 Dec, «ap»): reading list, premises counted in the code and on his 18 Dec export,
   the floors table, Q-585…Q-588 drafted. Places: (a) none on screen; (b) his answers Q-570…Q-578
   quoted, none changed; (c) nothing leaves his screen; (d) no page or action added. Tests: none (no
   code). Docs: this folder.
1. [x] **decided (Q-585 (a), 18 Dec), his S22, no repo code.** The store where it will run, against ADR-0069's
   four lines (a start ≤ 1 s, a write ≤ 50 ms, 0 saved rows lost, 0 failed opens in 12 hard kills):
   under (a) the trial page `LIFEOS/review/2026-12-13/refactor/pglite-browser/` in his phone's Chrome
   over the cable's port forward (localhost is a secure context); also timed there: a water tap's own
   write (two rows and an outbox row in a transaction), the bound's first measure. Fails → the path
   stops (Q-571 (a)).
   **Run 18 Dec, over «Wireless debugging»: 4 of 4 met** (`proposal.md` «Slice 1 on his S22»): a
   start 581–805 ms with the engine's files kept on the phone (884–2.698 when pulled from the PC), a
   write 2,51 ms, 0 rows lost and 0 failed opens in 12 hard kills, the tap's write 3,8–4,6 ms as one
   statement. The path goes on.
2. [x] **decided (ADR-0070 amended, Q-570 (a), PAT-24).** `core`: the door's rows without Node, and
   «Annulla»'s own rows. `things/log.ts` collects the rows its verbs wrote without
   `verbs/undo.ts`'s `AsyncLocalStorage` (premise 4); `revert` answers the rows it wrote (premise 5).
   Tests citing PAT-24, PAT-21: a property on random verbs — run, then revert, each list of rows
   applied to a second database gives tables equal to the first; the module graph of `log.ts` and
   `door.ts` imports no `node:` module (memory door-in-client-bundle); the verbs' tests run from
   `packages/core` and the web build. Docs: PAT-24's «Today» in `delta.md`.
   Places: (a) no screen draws these rows; the code that reads them, each kept as it is: the
   server's `logThing`/`logEstimate` callers (`oggi/[[...day]]/actions.ts` :457, :518, :570, still
   sealed by `_server/undo.ts` `recorded`, which the door's `onRun` hook still feeds), `revert`'s
   callers (`verbs/index.ts` `undo`, `verbs/undo.ts` `revertSealed`, 8 test files: their answer
   unchanged); (b) Q-570 (a), Q-544 (a), Q-572 (a), none changed; (c) nothing leaves his screen;
   (d) no page or action added, no statement added (revert writes the same rows, one statement
   each).
3. [x] **decided (Q-571 (a): the read door grows only by what the slice reads).** `core`: one read of
   what the water box reads for a day and its week — water voci, sessions, sleep pieces, bed,
   settings (sex, clock, weights) — used by the server's Oggi too, so both sides draw from one read.
   Tests citing FD-72, MOD-65: the box's data from the read equal to today's on his export (the
   replay on the Oggi sample, `scripts/replay/sample.py --only`); reads per page not up
   (`reads.db.test.ts`). Floors: `/oggi/[[...day]]` rows moved if its statements change.
   Places: (a) the box's data is drawn on Oggi only, every piece from the page's `days`, `nights`
   and `sctx` (`oggi/day-page.tsx`): `WaterRow` through `DayView`'s `water` (drinks, last drink),
   the glasses (`waterGrown`), the dock's `dockLeft` (drunk, need) and its chips, the add's voti
   (`kindScores`), the week strip and the day's voto (`keptScores`), `weekRhythm` — all now from
   the one read; the other pages that score water keep their own period reads: «Come valutiamo»
   (`come-valutiamo/page.tsx:216`, current), Andamento and its tracker (old, rule 12) — the
   device draws Oggi's box alone (Q-588 (a)); (b) Q-571 (a), Q-578 (a) (no new look), Q-588 (a),
   none changed; (c) nothing leaves his screen; (d) no page or action added; Oggi's statements on
   an empty account 39 → 38 (the sex read with the clock's row, `readClock`), its floors row's
   «since» moved.
4. [x] **decided (Q-586 (a), 18 Dec), a migration.** the table of changes (device, change id, owner, the
   rows as JSON, the server's order), the same table the device's outbox is; its SQL read in three
   lines in the PR; dry run on his export (memory dry-run-migration-on-export).
   Places: (a) no screen; no code reads or writes `changes` yet (slices 5, 7; DT-32); the table
   lists, each checked: `OWNED_TABLES` (export, the Writer's tables, `property.ts`) and `V2_TABLES`
   (the loader) leave it out — it holds no row of his not in his tables, the Writer must not
   record its own list, and the loader stays out (proposal «Not in this change»); the daily
   `pg_dump` takes it by itself; `restore-drill.sh`'s count list does not need it;
   `schema.test.ts`'s table count 27 → 28; (b) Q-586 (a), Q-570 (a), none changed; (c) nothing
   leaves his screen; (d) one table `changes` (`db/schema/changes.ts`, `drizzle/0018_changes.sql`):
   key (user_id, device, change_id), `seq` an identity, index (user_id, seq), the owner's rows go
   with him (`on delete cascade`). Tests: `db/changes.db.test.ts` (DT-66, DT-30). Dry run on his
   18 Dec export: 27 tables' counts equal before and after, `changes` new and empty
   (`LIFEOS/review/2026-12-18/acqua-local/slice4/`). **Applied 18 Dec on his «migrate»** (run
   50339787464: the backup, then production's ledger row 19 = the file's hash).
5. [x] **decided (Q-586 (a); DT-66, DT-30).** `core/sync`: store a batch (each row and
   table checked as the owner's, an «after» set by its key, a «before» alone removed, a known change
   id skipped, one transaction) and answer what changed since a mark; on the server the door writes
   its rows to the list of changes in the same transaction. Tests citing DT-66: two PGlite databases
   equal after random verbs under losses, repeats and reorders (ADR-0069 trial 4); a second
   person's rows refused (DT-30); `updated_at` kept as the device wrote it (`columns.ts`
   `$onUpdate`).
   Places: (a) no screen; the code that writes the list: the door (`verbs/door.ts` `run`) and
   «Annulla» (`verbs/writer.ts` `revert`), through `sync/list.ts` `addChange` (one statement, the
   owner's lock first, so his changes are numbered in commit order), under the database's name
   (`recordAs`; the server's: `server`); `sync/batch.ts` `storeBatch`, `changesSince`,
   `takeChanges` (the device's side, used by slice 7); `account/load-file.ts` `replaceFile` empties
   the owner's list (Q-590 (a)); `revive` moved from `verbs/undo.ts` to `writer.ts` (Node-free);
   (b) Q-586 (a), Q-570 (a), Q-590 (a), «Decided here» 2, none changed; «what changed since» answers
   the asker's own changes as ids only and leaves out a row one of them wrote later, and a device
   skips the rows its outbox still holds — the later arrival wins on both sides (found: replaying
   its own older changes broke a RESTRICT key on the phone, `entry_lines_item_fk`); a mark gone from
   the list answers `reset`; (c) nothing leaves his screen; (d) no page or action added; every write
   that changes a row +1 statement (the list's row): the 26 calls 182 → 206 (24 +1, 2 reads the
   same), saveSet 15 → 18, medians 3,4 → 3,75 ms (`LIFEOS/review/2026-12-18/door/s5-sum.txt`);
   `/api/tempi` 4 → 5; pages unchanged (`reads.db.test.ts` green, no ceiling moved). The sync of
   one tap, server side in `core`: stored 5 statements, 1,78 ms, 733 B sent; a repeat 3; «since»
   with nothing new 1 statement, 50 B back (`LIFEOS/review/2026-12-18/acqua-local/slice5/`).
   Tests: `sync/sync.db.test.ts` (10: the property 150 steps — 34 batches, 3 lost, 8 repeated, 14
   reordered, 61 changes skipped as known —; the later arrival on one row both ways; DT-30;
   `updated_at`; a repeat; since; Q-590 (a); the door's row in its transaction, none on a failed
   write); each guard taken out alone turns one of them red (the known-id skip, the later own row,
   the outbox's rows); `verbs/door-graph.test.ts` + `sync/list.ts`, `sync/batch.ts`. Shortcut, gone with 5b: a
   `once` verb (no transaction, Q-577 (a)) added its list row in a second statement after its write.
5a. [x] **decided (Q-592 (a), Q-593 (a), 18 Dec).** The timings stay off the list: a verb says
   `unlisted` (`verbs/door.ts`), `recordTimings` does; `/api/tempi` 5 → 4 statements, the 26 calls
   206 → 205 (`LIFEOS/review/2026-12-18/door/door8/q592.json`). `sync` is a door for
   `condense.py` (26 → 22). Test citing DT-66: `sync.db.test.ts` «the timings… stay off the list»,
   seen red without the flag. Places: (a) no screen draws timings on the phone; (c) nothing leaves
   his screen; (d) no page or action added, one statement fewer a beacon. Left out: `storeBatch`
   does not refuse a `timings` row sent by a device (none sends one; slice 7's first load leaves
   the table out).
5b. [x] **decided (Q-591 (a), 18 Dec), before slice 9.** A verb that writes `once` (`setClosure`,
   `ensureWeekTargets`) writes its row and its list line in one statement (a CTE; `floors.json`
   `beacon-write` P2), so no crash can leave a write off the list: 2 → 1 statements. Proven equal
   (floors.md 5): the list's row the same JSON as the two-statement path's on random inputs.
   Places: (a) no screen; the two verbs counted again: `once` is said by `day/closure.ts` and
   `energy/ensure.ts` only. The door gives a `once` verb's Writer the list's name (`listAs`); its
   `add`, `drop` and `put` send the write as a CTE answering each row as JSON (`writer.ts`
   `rowJson`: a timestamp as `toISOString`, a numeric and a date as text), and `sync/list.ts`
   `addWithChange` inserts the line from it in the same statement, through `addChange`'s own
   insert (`lineInsert`: the owner's lock first, so the commit order holds as before); `change`
   refuses in that mode (no `once` verb uses it). `revive` puts a row's keys in the table's order
   (jsonb has its own; `revert` compares rows by their JSON: without it 4 undo tests fail).
   (b) Q-591 (a), Q-577 (a), Q-574 (a), none changed; (c) nothing leaves his screen; (d) no page
   or action added; `setClosure` 2 → 1 (closing and reopening), ensure with the week missing
   12 → 11, the rest the same (`LIFEOS/review/2026-12-18/door/door4/pre-5b.json`, `5b.json`);
   `closeDay`'s row measured (open: its answer). Tests citing DT-66 and Q-591:
   `verbs/once.db.test.ts` — 160 random steps on two databases, the new path against the two
   statements: the same answer, the same rows key by key, the same tables and the same list
   (78 lines: 55 closings, 15 reopenings, 8 new weeks, 72 weeks kept, a phone's lines among
   them); a failing list insert leaves no write (4 cases) and a failing write no line; one
   statement a write — the second and third seen red with the door's old path put back. No test
   edited.
6. [x] **decided after 5 (DT-66).** The route `/api/sync`: the session's owner (as `/api/tempi`),
   the batch checked by its schema, `core/sync` called once. Floors: a new bound `sync-batch` (the
   proposal's row) and the row `route:/api/sync` measured in the same commit (`unmeasured_max` only
   shrinks).
   Places: (a) no screen; the route `app/api/sync/route.ts` (401 with no session, as `/api/tempi`)
   calls `sync/batch.ts` `sync` once: the body checked by `syncInput` (the device, its mark, its
   outbox), «since» read first — a gone mark answers `reset` and stores nothing (Q-590 (a)) — then
   `storeBatch` (none sent: no transaction); the answer (`syncAnswer`: what changed since, the new
   mark, the ids stored, `sent` stored and known) is what slice 7 reads, taking it while the batch is
   still in its outbox and dropping the batch after (the others' changes it gets are older); a
   refusal is a code — `invalid` 400, `not_owner` 403, `conflict` 409 — and a log line; `storeBatch`
   now answers a broken key or unique index (Postgres's classes 22, 23) as `conflict` with the change
   id, nothing stored, where it threw; any other failure throws (500, sent again later). No body
   limit of our own: none of the routes has one, Vercel's 4,5 MB holds (slice 7 sends in pieces if
   ever near). (b) DT-66, DT-30, Q-586 (a), Q-590 (a), Q-592 (a), none changed; what the device does
   with a 409 is a question (the report's Q draft); (c) nothing leaves his screen; (d) one route
   added, no page or action: one water tap's batch 7 statements with the session's read, 742 B sent,
   127 B back, 2,84 ms on PGlite; a repeat 5; a pull with nothing new 2, 89 B back (`floors.json`
   `route:/api/sync`, bound `sync-batch`; `LIFEOS/review/2026-12-18/acqua-local/slice6/`). Tests:
   `app/api/sync/route.db.test.ts` (6: no session, invalid, stored and since with a repeat stored
   once, a second person's rows, a unique index answered 409 and logged, `reset` storing nothing),
   `sync/answer.db.test.ts` (2: the device's order — taken before the outbox is emptied its later
   write wins on both, emptied first it does not —; a key answered `conflict`); taken out alone, the
   conflict guard turns 2 red, the store before the reset check 1. Shortcut: a load of an export
   landing between «since» and the store lets the batch in after it (the load takes no owner's lock).
7. [x] **decided (Q-585 (a), Q-586 (a), Q-595 (a)).** `packages/app`: the worker (PGlite on OPFS, `initialPoolSize: 2500`,
   the repo's migrations, the first load; the engine's two files, 16 MB, served so the phone keeps
   them and an open pulls 0 bytes — slice 1's start is met only so, `proposal.md` «Decided by Claude» 6), the device's id, the outbox written in the door's
   transaction, the send loop (at once after a write, again online and on show), the switch Q-585
   names. Tests citing DT-66, DT-60: the worker's logic on PGlite in memory; the web build.
   **Built whole 18 Dec night (Q-595 (a), run 12):** the worker packed apart from the pages by
   esbuild 0.28.2 (`scripts/device-worker.mjs`, run before `next dev` and `next build` by the root's
   and `shells/web`'s scripts — Vercel runs the latter; esbuild declared in `shells/web/package.json`,
   the lock one line, nothing downloaded) into `shells/web/public/device/` (gitignored, rebuilt each
   time): `w/` the worker and its chunks named by their bytes, `e-<hash>/` the engine's three files
   named by theirs and handed to PGlite by the worker (`pgliteWasmModule`, `initdbWasmModule`,
   `fsBundle`), so a deploy of our code alone leaves the engine on the phone; all `immutable`
   (`next.config.ts` `headers()`); the worker's address reaches `start.ts` through next.config's
   `env` (`.device-worker.json`; none, as in a bare `next build`: no worker). `DeviceStart` mounted
   again. Seen in Chromium on `next start` (local PGlite, the preview account;
   `LIFEOS/review/2026-12-18/acqua-local/slice7/a/`): the first open with `?locale=si` — the engine
   pulled (9,84 MB over the wire), the store open in 1,60 s, the first load, a sync, `synced`; the
   second — the engine's three files and the worker's three 0 B over the wire, the store open in
   294 ms, a sync, `synced`, no load; the switch off on 6 signed-in pages: no worker, no file of
   `/device/`, no call to `/api/sync*`. The script each page loads against main: +589 B (+257 B
   sent) on every signed-in page (32 of 32 built, 6 of 6 in Chromium), the 5 others equal
   (`cmp.txt`). The record of the slice before Q-595 (a):
   Places: (a) nothing drawn: the signed-in layout mounts `DeviceStart` (draws nothing); with the
   switch off (every browser until `?locale=si` is opened on it; `?locale=no` turns it off) no
   worker starts; on, the worker opens the store, loads, syncs, and its state is `deviceState()`,
   read by no screen yet (slice 8); (b) Q-585 (a), Q-586 (a), Q-590 (a) (a `reset` drops what was
   not sent), Q-592 (a) (no timings on the device), Q-594 (a) (a refusal — 400, 403, 409 — stops
   sending, the outbox kept whole, the reason in the state, no resend until the next open; the
   «da inviare» mark is slice 8's), none changed; (c) nothing leaves his screen; (d) one route
   `GET /api/sync/load` (the first load: the owner's 20 export tables and the mark in one
   read-only snapshot, gzip), no page or action; with the switch off no worker, no engine file,
   no call to `/api/sync*` (6 signed-in pages in Chromium), but the script each page loads grows
   against main: +1.399 B (+677 B sent, gzip) on every signed-in page, +1.562 B on Oggi, and
   +26.009 B (+5.718 B sent) on the three Elenco pages and the object pages — the worker in
   Turbopack's graph shares chunks with the pages (review, `slice7/r/bytes-*.json`); the commit's
   «+654 B (404 B gzip)» was not what the build loads.
   **Built 18 Dec, but the store does not open in a browser with the build as committed** (found
   in Chromium: Turbopack's scope hoisting renames PGlite's helper import onto another name, `m.
   instantiateWasm is not a function`); with hoisting off (`experimental.turbopackScopeHoisting:
   false`, not committed: every page +2,2 % script, his choice, the slice's question) it was
   seen working on the built app: the first open 1,39 s with the engine pulled, the first load and
   a sync, synced; **the second open: the engine's three files 0 B over the wire, the store open in
   286 ms**, no load (`LIFEOS/review/2026-12-18/acqua-local/slice7/browser*.json`, `browser.mjs`).
   `packages/app` (ADR-0070): `device/device.ts` (the device's id and mark in its own row
   `device.state`; the first load through `account/load-file.ts` `replaceTables`; the send loop:
   the answer taken before the batch leaves the outbox, one send at a time, a write during it sent
   at once, offline or 500 again in 5 s doubling to 5 min, 401 waits for a kick), `migrate.ts` (the
   repo's migrations from `migrations.json`, written by `scripts/device-migrations.ts` from
   `npm run db:generate`), `worker.ts` (OPFS, `initialPoolSize: 2500`, the engine's bytes per open),
   `start.ts` (the switch, «show», `persist()`); `core/sync/load.ts` `readLoad`. Found and fixed:
   the export loader stamped `updated_at` now on every item with a `basedOnId` (Drizzle's
   `$onUpdate` in its second pass): 18 of his items, so a load was not equal to its source.
   The first load on his 18 Dec export: 48.919 rows, 25 statements, 341 ms on PGlite, 7,1 M
   characters of JSON → 801.512 B gzip; the phone's take 1,97 s (PGlite in Node), tables equal
   (`slice7/s7.json`). Tests: `app/api/sync/device.db.test.ts` (11, the route's handlers between a
   phone and a server: the first load equal, timings left out, its mark; no session; a write
   reaches the server and the outbox empties, the mark kept across a reopen; a write during a send;
   the server's write reaches the phone; the phone's later write wins on both; offline then
   online, three kicks one send; a lost answer stored once; 409 stops with the outbox kept, a kick
   sends nothing; `reset` loads again; a random run of 120 steps — 18 lost, 7 late, 18 answers
   lost, 11 offline, 13 reverts — ends equal), `device/migrate.test.ts` (2). Each guard taken out
   alone turns one red (`slice7/guards.py` → `guards.txt`: 8 of 8; the loader's fix too).
   **Reviewed whole 18 Dec** (`LIFEOS/review/2026-12-18/acqua-local/slice7/r/`): the failure
   reproduced on the committed build (`committed.json`: the hoisting gives initdb's helper import
   the name of a local `m`); the loader's fix proven on his export (main's loader against this
   one, two fresh PGlite, 28 tables row by row: only `catalog_items.updated_at` differs, on
   exactly the 18 items with a `basedOnId`, and this one keeps all 651 as the file has them —
   `loader-compare.json`); the first load measured again (48.919 rows, 25 statements, 801.513 B
   gzip, 7,11 MB of JSON, ≈ 7,5 MB read from Neon, `load-measure.json`); 9 guards out alone,
   each red (`guards.txt`). Added: `app/api/sync/load/route.db.test.ts` (2: 401; b's load holds
   b's rows and mark only, DT-30), a test of a lost load again with a kick during it (it ran
   two loads: fixed), the device's database access moved into `core/sync/outbox.ts` with a lint
   rule (ADR-0057). Three ways to open the store measured (the store opens · the second open,
   the engine 0 B · the script every signed-in page loads against main): hoisting off for the
   app, yes · 280 ms · +5.054 to +87.619 B (+0,6 to +6,1 %); the worker and PGlite built apart
   by esbuild, yes · 262 ms · +573 B (+238 B sent), but esbuild is no dependency of ours (it
   comes with tsx); PGlite's own files served apart, the rest by Turbopack, yes · 270 ms · as
   committed. None adds 0 B to the pages with no new dependency: built none, the choice is his
   (Q-595, drafted in the review's report).
   Not built: the screen's use (slice 8); a different person signing in on the same phone (his
   rows are by owner, the old ones stay); the snapshot under a concurrent write is argued, not
   tested (PGlite has one connection). On his S22: not measured, slice 9.
8. [x] **decided (Q-588 (a): the box at once, the day's voto and the strip after the sync).** Oggi's water box and the dock's water chips from the device when the switch
   is on: +250, +500, a drink's ml, time and removal, «Annulla» (proposal «Decided here» 1); the
   server's page refreshed after the sync. Tests citing FD-73, PAT-99, PAT-21; the box pixel-equal
   to today's at 360 (memory pixel-compare-before-after; no new look, Q-578 (a)); `verify`.
   **Built 18 Dec night (run 12).** Places: (a) drawn on Oggi only: `WaterRow` (the box, its
   drinks' steppers, clock and bin) and `DayDock`'s two glasses, through one hook
   (`features/day/water-here.ts` `useWaterHere`): switch off, the server's `Water` and actions as
   before; on, once the worker answered for the day, the box's data (entry, glasses, minute,
   drinks) and its writes from the device (`water-local.ts`); `band` (a drink's hours) stays the
   server's read; the dock's row (which chips are left), the day's voto and the week's strip come
   from the server's page, refreshed (`router.refresh`) when the device says `synced` with an
   empty outbox after a write (Q-588 (a)); (b) Q-588 (a), Q-585 (a), Q-578 (a), «Decided here»
   1, 3, 4, none changed; Q-594 (a)'s «da inviare» mark not drawn (a look never approved: the
   report's Q draft); (c) nothing leaves his screen; (d) no page, route or action added: the
   worker answers the page's asks (`packages/app/src/device/asks.ts`, `worker.ts` `ToWorker`,
   `start.ts` `ask`, `heard`), each write by the server's own verbs (`logThing` water,
   `setEntryNum`, `setEntryTime`, `trashEntry` — both now take `call`'s `into` —, `revert`) and
   answering the box drawn again there, so one answer draws a tap. **The box computed in the
   worker:** a first build computed it on the page (`import()` of `score.ts`) and Turbopack
   re-chunked the pages around it: +23.745 B on the Elenco and object pages, switch off; so the
   words went as data (run 11's note): `WaterSay.trained` a template, `WaterSay.score` the water
   model's `ScoreWords` (`packages/app/src/day/score-box.ts` `scoreBox`, moved from `score.ts`'s
   `boxScore`, which now builds the words and calls it for the weigh-in and the night too);
   `waterView` (the box as Oggi draws it) moved to `packages/app/src/day/water.ts`, `day-page.tsx`
   uses it and hands the words over (`Water.say`, `Water.day`); the worker takes the kit's
   `format.ts` alone (an esbuild alias). The device's «Annulla» token begins `device:`
   (`device/token.ts`), its rows in the worker's memory. A word sent before the store is open
   waits for it (`worker.ts` `early`). Seen in Chromium on `next start`
   (`LIFEOS/review/2026-12-18/acqua-local/slice8/`, `on.mjs`, `on.json`): his 18 Dec export, the
   page's clock 13 Dec 21:00, `/oggi/2026-12-12?locale=si`: the first open 8,4–8,9 s (the engine
   pulled and his whole load), then the box drawn by the device; 20 taps (5 on the dock's glass,
   15 on the box's +250): tap → box redrawn median 34–55 ms (max 44–77), the write in the worker
   median 5,6–17,9 ms (max 10,7–22,4), its read and draw 27–35 ms, over three runs (a first run,
   before the write was timed apart: 66 ms, max 87) — Q-587 (a)'s line (≤ 100 ms drawn, ≤ 50 ms the write) met on this PC, his S22
   is slice 9; «Annulla» put the box back (6,8 → 6,5 L); a second browser, switch off, saw
   6,5 L from the server (the 21 taps and the revert synced) and its own +250 went by the old
   server action (520 ms), and reached the device when it was shown again (6,8 L); the switch-on
   page called 0 server actions, 24 sync posts, 1 load, 22 page refreshes. Photos 360 × 705:
   switch off, HEAD against this build, 9 photos, 0 px on the first after build and a 32 px band
   on the second; switch on against off, the shut box and the dock 0 px, the same band — where the
   fixed dock sits over the crop: the box's DOM shut and open byte-equal on and off (`dom.json`),
   the band differs between two runs of one build too (`pixels.txt`; 8a saw it on HEAD twice).
   The script each page loads, switch off, against HEAD (`js-*.json`, 37 pages built; `bytes-*.json`,
   6 in Chromium): +437 B (+184 sent) on every signed-in page (`start.ts`), +1.864 B (+811) on
   Oggi, the 5 others equal; no worker, no `/device/` file, no `/api/sync*` call; Oggi's page
   carries the words once more (`Water.say`: 1.056 B of JSON, 560 gzip). The worker 1.267.267 →
   1.397.437 B (the verbs and the box's compute). `ui-check` at 390 and 320 on the two days
   (`ui-ui-*.txt`): no change to compare (the DOM equal). Tests: `app/api/sync/water.db.test.ts`
   (4: off before the load; +250 and +500 drawn from the answer, other amounts and a day to come
   refused, on the server after the sync with the same box there — FD-73, PAT-99; ml, time and
   removal reach the server; «Annulla» of each write exact and once, a token not the device's
   refused, both databases equal after — PAT-21); each of three guards taken out alone turns one
   red (a day to come, the two amounts, off before the load). **Not built:** the «da inviare»
   mark (Q draft); a drink's hours (`band`) for a drink only on the device answer none; the
   device's undo tokens die with the worker (a reload: «Annulla» answers false). **Not seen:** his
   S22 (slice 9); `next dev` (the worker is built by the same script).
   - 8a [x] **decided (Q-589 (a)).** The water box's compute moved from `features/day/score.ts` to
     `packages/app/src/day/water.ts`: `waterOf`, `waterGrown` (each now taking `WaterSay`, the words
     and the score's tiles from the shell, PAT-81), the day's sleep they read (`sleepOfDay`,
     `piecesOf`, `isSleep`), `num`, `done`, `sessionPart`, and `WaterContext` (`ScoreContext` =
     it + the weigh-ins). `score.ts` keeps `waterOf`, `waterGrown`, `waterBox`, `sleepOfDay` under
     their names, bound to its `WATER_SAY`: no importer and no test changed. Seen
     (`LIFEOS/review/2026-12-18/acqua-local/slice8a/`): the replay on the Oggi sample, 171 of 174
     equal, the other 3 explained (export.json's timings table; two Oggi pages whose kcal bar and
     rings a client effect drew differently in the «before» run, equal to a fresh HEAD build's);
     photos at 360 × 705 of the box shut and open and the dock on 3 days, 2 of 9 photos differ by
     the box's last 32 px, which differ between two runs of HEAD too (`pixels.txt`); each page's
     JS unchanged (38 pages built, 6 in Chromium: `/oggi` 1.340.050 B raw, 392.989 sent).
9. [ ] **decided (Q-587 (a): ≤ 100 ms drawn, ≤ 50 ms the write, 7 days equal), his S22.** The trial: 20 taps timed, the box and the write against Q-587's
   line; the random-input test green; after 7 days of his use the phone's tables and the server's
   counted equal. The floors rows of `proposal.md` written with their numbers; go to step 5 and the
   rest of step 6, or stop the path (Q-571 (a)).
   **Run 18 Dec night (his «ok»):** the write met (15,0 ms median, max 28,2); drawn 100,2 ms median, 10 of 20 over 100 (proposal «Slice 9 on his S22»); every tap undone, 2,3 L before and after on both sides. Stopped: Q-598.
   **Again after Q-598 (a), the same night:** drawn 72,4 ms median, max 97,8, 0 of 20 over 100; the write 16,8, max 38,7 — **met**. Left: the 7 days (25 Dec), then step 5. Seen: an old tab's worker holds the store after a deploy (the page falls back to the server, nothing lost).
   **19 Dec, the old tab's worker:** the newest page's worker holds the store (Web Lock stolen, the files waited for, 10 s; the older says `off`, its page the server's way) — proposal «The old tab's worker». Tests: `device/hold.test.ts`, `start.test.ts`, `device.test.ts` (DT-60).
