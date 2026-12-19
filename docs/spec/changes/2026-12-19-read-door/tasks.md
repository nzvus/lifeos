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
1. [ ] **decided (floors.md 5; memory replay-sample-per-slice, reads-by-text).** *Half done 19 Dec: the full replay on main (5.001 pages, 3.511 s, 0 failed) and `sample.json` (116 pages, all 5.103 pairs) in `LIFEOS/review/2026-12-19/read-door/` (README.txt); left: the statements by text and the worker's water read counted.* The baseline on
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
3. [ ] **decided (Q-602 (a)).** The F reads call the door (the strangler's first turn): each F read in
   Q-602's reach keeps its name, parameters and answer and asks the door inside; under (a) 20
   (`readSessionKeys` apart: the old Piano, step 8). The 35 unnamed reads (`reads.mjs`' last line)
   read one by one: each a read of a measure joins this slice, each a helper of a write is named.
   Tests: each old body kept as a test's reference for this step, and the door's answer compared
   with it on random inputs (no existing test edited); the existing tests of each read unchanged
   and green. Replay sample equal. Docs: MOD-56's «Today» (the count). Places: (a) every caller of
   each read, from `inventory.tsv`'s `callers` and `composedBy`, unchanged; (b) Q-602's letter;
   (c) nothing leaves his screen; (d) no row moves; `reads-baseline.json` not up.
4. [ ] **decided (Q-603 (a)).** The water read through the door: `readWaterWeek` asks the door for the
   week's water voci, sessions and sleep pieces (its widened frames as the request's frame), on the
   server's Oggi and in the worker; under (a) `Ask` and `Answered` unchanged. Tests citing FD-72,
   MOD-65, PAT-114: acqua's 60 random writes and «Annulla», each box equal to a fresh worker's whole
   read, unchanged and green; the box's data equal on the Oggi sample. His S22 (his phone near): 20
   taps, each undone — drawn ≤ 100 ms still (Q-587 (a)); the worker's statements for a read counted
   against 12. Places: (a) the water box on Oggi and in the worker (`water-local.ts`,
   `water-here.ts`, `asks.ts`); (b) Q-585…Q-588 (a), Q-598 (a); (c) nothing leaves his screen;
   (d) the row `page:/oggi/[[...day]]` re-measured if its statements fall.
5. [ ] **decided (Q-602 (a)).** The composers ask the door: the C reads on current pages in Q-602's reach
   (under (a) 25 less the old Piano's `readDayPlans`, `readPlanInput`) build requests instead of
   calling F reads; a frame read twice on one page is read once (the floors' cut: Oggi's week).
   An F read left with no caller stays, its test with it, until step 10. Tests: the existing ones
   unchanged; the replay sample equal; `reads-baseline.json` lowered where the count fell (it only
   shrinks). Docs: the floors table's «Now». Places: (a) each composer's page (Oggi, Elenco, Come
   valutiamo, the gym session); (b) none changed; (c) nothing leaves his screen; (d) the rows of the
   pages whose statements fell.
6. [ ] **decided (the rethink's «backlog through the path» 4; W-180, W-181, W-154, W-133).** The
   backlog's reads as requests, drawn nowhere (their screens are step 8's): the micros' mean over a
   period with coverage (W-181, FD-41; micros read from the cibo on each view, memory
   micros-computed-on-read); the five goal measures — weight, steps, study, read, save — each equal on
   his export to what `progressOf` reads today, `read` and `save` answering «non so» (no type logs
   them; W-154, Decided 5); the additive parts of a pasto by riga, a day by pasto, a sessione's sets
   and volume by esercizio (W-180, W-54 (5), Decided 3); the hours a voce's type is usually done
   (W-133, today `readEntryBand`). Tests citing PAT-114 and each item's FD or W line. Places: (a) no
   screen; (b) each item's Left line; (c) nothing leaves his screen; (d) no row moves.
7. [ ] **decided.** The step's end: the whole export replayed once against slice 1's full run;
   `reads.mjs`' counts (target: the 20 F reads of current pages → 0 written by hand); the floors table's «Now» and «Gap»; the
   spec merged (`delta.md` → `patterns.md` PAT-114, `model.md` MOD-56, `domains/data.md` DT-12), the
   folder archived, `check.py`, the handoff; `retro`. Places: (a)–(c) none; (d) the floors rows of
   slices 4–5.

The plan itself (19 Dec, «ap», this run): the reading list, the premises counted in the code and on
his 18 Dec export, the inventory (`scripts/reads.mjs`, `inventory.tsv`), the floors table, Q-601…Q-603
drafted. No code moved. Tests: `scripts/reads.test.mjs` (the inventory's rows against the files).
