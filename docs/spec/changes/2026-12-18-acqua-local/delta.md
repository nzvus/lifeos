# Delta — 2026-12-18-acqua-local

Written at stop A for his word; merged into the spec at the archive, each line as its slice builds.
Under Q-586 (b) DT-66's «what changed since its mark» reads «the weeks the water box reads, again
whole»; the rest holds under every option.

## ADDED

- **DT-66** (domains/data.md, Z2; ADR-0070 amended 18 Dec, Q-570 (a)) **A device's writes reach the
  server as the rows they changed.** WHEN a verb runs on a device THEN the rows it changed, before
  and after, are added to the device's outbox in the same transaction, under the device's id and a
  change id; WHEN the device is online THEN it sends its outbox in order and keeps each change until
  the server says it is stored; WHEN the sync route gets a batch THEN it checks the session's owner
  owns every row and every table, stores the rows (an «after» set by its key, a «before» with no
  «after» removed) in one transaction, and a change id it already stored changes nothing; the later
  arrival wins; WHEN others changed something since the device's mark THEN nothing is stored and the
  device joins its unsent writes to theirs before it sends again: a changed pasto stays, two lines
  added both stay, one field changed on both is this device's (Q-647 (a); `core/sync/rebase.ts`);
  WHEN a change is refused, or changes a drink undone elsewhere, THEN it alone is set aside and kept
  on the device, with the later ones on its rows, and all the others are sent (Q-683 (a));
  WHEN a device asks with its mark THEN it gets what changed on the server since, and a
  new mark. WHEN a device and the server have seen the same changes THEN their tables are equal, row
  for row (the random-input test: losses, repeats, reorders; ADR-0069 trial 4). [ADR-0070; Q-570
  (a), Q-571 (a)] WHERE a verb's rows are drawn on no device (the timings, Q-592 (a)) THEN they
  stay off the list (`unlisted`). Today: the server's half built (slice 5, 18 Dec); the table in
  production (0018, applied 18 Dec); the route built (slice 6, 18 Dec: `app/api/sync/route.ts`, one
  call to `sync/batch.ts` `sync` — «since» first, `reset` stores nothing, then the batch; a refusal
  400 `invalid`, 403 `not_owner`, 409 `conflict` for a key or unique index the batch breaks, logged;
  `app/api/sync/route.db.test.ts`, `sync/answer.db.test.ts`); the device's built (slice 7,
  18 Dec): `packages/app/src/device/device.ts` — its id and mark in its own row, the outbox its rows
  of `changes` (`recordAs`), the first load from `GET /api/sync/load` (`core/sync/load.ts`
  `readLoad`: the export's tables and the mark in one snapshot) put in place by `replaceTables`, the
  send loop (the answer taken before the batch leaves the outbox; a change refused by its id is
  set aside alone in `device.aside`, said once, and the others are sent, Q-683 (a); a refusal that
  names none stops it with the outbox kept, Q-594 (a); `app/api/sync/aside.db.test.ts`; offline or 500 again later; `reset` loads again), its database reached
  through `core/sync/outbox.ts` (ADR-0057); `app/api/sync/device.db.test.ts`,
  `app/api/sync/load/route.db.test.ts` (the load is the owner's only, DT-30); the worker packed
  apart from the pages by esbuild (`scripts/device-worker.mjs`, Q-595 (a)), seen syncing in
  Chromium on the built app.
  The list of changes is one table, the same on the server and on a device (its outbox):
  `changes` (`core/db/schema/changes.ts`, `drizzle/0018_changes.sql`, slice 4, 18 Dec) — one row
  a write: `user_id`, `device`, `change_id` (the key, so a repeat is refused or skipped), `seq`
  (an identity: the server's order, a device's mark), `rows` (the write's `{ table, before,
  after }`, at least one), `created_at`; indexed by (user_id, seq); not in his export nor loaded
  (it holds nothing of his not in his tables); a device deletes a row once the server has stored
  it (`db/changes.db.test.ts`). Not applied until his «migrate».
  Written by the door and «Annulla» in the write's transaction (`verbs/door.ts`, `verbs/writer.ts`
  `revert`, through `sync/list.ts` `addChange`: one statement, the owner's lock first so his
  changes are numbered in commit order; a `once` verb, no transaction (Q-577 (a)), writes its
  row and its line in one statement, `addWithChange`, the same lock, Q-591 (a)); a batch stored by `sync/batch.ts` `storeBatch` (schema, owner, known
  change id skipped, one upsert a table with every column as sent); «what changed since a mark»
  `changesSince` answers the others' changes in order, the asker's own as ids, with no row one of
  them wrote later, and `reset` when the mark is gone; a device takes it by `takeChanges` (skips
  the rows its outbox holds). A load of an export empties the owner's list (`account/load-file.ts`,
  Q-590 (a)). Tests: `sync/sync.db.test.ts`.

## MODIFIED

- **PAT-24** (patterns.md §2, Z3; ADR-0070 amended 18 Dec) Every write of `core` is a verb run by the
  one door, `run(db, owner, verb, input, { id })` in `core/verbs/door.ts`: its input parsed by the
  verb's schema (refused `invalid`; an object's fields from its registry declaration), one
  transaction, the rows written only through the door's `Writer` (scoped by `ownedBy`, ADR-0057), the
  answer carrying its value and the rows it changed, before and after — **on a device, those rows are
  the outbox's row (DT-66)**; its `command` (`{ verb, input, id }`) is kept with no reader until step
  6 whole says if one needs it. `act(db, owner, verb, type, id, payload)` — create, startFrom,
  variant, edit, merge, archive, restore, trash, delete, saveAs — is one verb of the door. «Annulla»
  is one undo for every verb (Q-544 (a)): `revert` puts those rows back, last change first, refused
  when one changed since or when a later write put a row under one it would delete (Q-572 (a)),
  **and answers the rows it wrote, so a device's «Annulla» reaches the server as any write**; no
  inverse per verb, merge included (still confirmed first, PAT-73); a screen of the server gets them
  sealed (`verbs/undo.ts`, one «Annulla» action), a device keeps them in memory. No per-feature
  archive/delete/merge actions. WHEN a function of `core` writes a row THEN it does so as a verb
  through the door, the export loader apart (`account/load-file.ts`: it replaces the whole account,
  its undo the dump, ADR-0003). The phone's timings (OBJ-87, DT-64) are a verb too (Q-552 (a)): their
  beacon's 4 statements against its bound of 2 are his choice (`floors.json` `route:/api/tempi`).
  **The door knows each type's actions:** `core/verbs/table.ts` holds each type of the registry (and
  each keyless ORCA object) × each action — log, confirm, unconfirm, skip, change, startFrom, saveAs,
  toLibrary, merge, archive, restore, delete — with the door verbs that do it, read from the
  registry's declarations; WHEN a place draws a type's actions THEN it reads them there (steps 7–9);
  WHEN a verb is added THEN its row is (`table.test.ts`). [n03, audit README §2; ADR-0070; change
  `2026-12-15-write-door`; Q-570 (a)] Today: the door as before; `revert` writes through a `Writer`
  and hands its own rows to the list it is given (`verbs/writer.ts` `revert(db, owner, changes,
  into)`), `things/log.ts` collects its verbs' rows by `call`'s `into` (`verbs/door.ts`), not
  `undo.ts`'s async storage — so `door.ts`, `writer.ts` and `log.ts` import no Node module
  (`verbs/door-graph.test.ts`), and the rows of random verbs, reverts and reverts of reverts
  rebuild the same tables on a second database (`verbs/rows.db.test.ts`; slice 2, 18 Dec). The
  door and `revert` add those rows to the list of changes in the same transaction (DT-66, slice 5);
  on a device that list is the outbox (`sync/list.ts` `recordAs`, named by the device's id at its
  open: `packages/app/src/device/device.ts`; slice 7, 18 Dec; `app/api/sync/device.db.test.ts`).
- **DT-60** (domains/data.md §7, Z2; ADR-0070) His data lives on each device he uses — PGlite on OPFS
  in a worker, the browser and the phone — and on the server, the copy of record dumped daily
  (DT-34); every verb writes locally and its rows reach the server by one sync route (DT-66). One
  owner; the invites table stays, several users not now (x12). Logic in a framework-free `core/`,
  feature slices without cross-slice imports, engines free of Drizzle, all lint-enforced. [PLAT-06,
  ADR-0001, ADR-0002, ADR-0069, ADR-0070, Q-533 (a), Q-570 (a)] Today: not built — the app is online
  first with no user data on the device; this change builds the water box's writes on his S22 only
  (Q-585), the rest is step 6 whole. What the water box reads is one read of `core`, no Node
  module, which the server's Oggi reads too, widened by its own frames (`core/day/water-read.ts`
  `readWaterWeek`; his sex read with the clock's row, `readClock`; `day/water-read.db.test.ts`;
  slice 3, 18 Dec); the box's compute in `packages/app/src/day/water.ts` (8a), its words data
  (`WaterSay`, the score's in `day/score-box.ts` `ScoreWords`). **Oggi's water box from the device**
  (slice 8, 18 Dec, Q-588 (a)): with the switch on, the box and the dock's two glasses ask the
  worker (`packages/app/src/device/asks.ts`: +250, +500, a drink's ml, time, removal, «Annulla»
  of each by the same `core` verbs, each to the outbox in its transaction, then sent; the box
  drawn there by `waterView` from its own rows with the words the server's page hands over), the
  page holding only the answer (`features/day/water-here.ts`, `water-local.ts`) and refreshed
  from the server once the outbox is empty after a write; off, the server's actions as before
  (`app/api/sync/water.db.test.ts`). The device's
  store (slice 7, 18 Dec): `packages/app/src/device/worker.ts` — PGlite on OPFS in a worker
  (`initialPoolSize: 2500`), the repo's migrations (`migrate.ts`, `migrations.json`), the first
  load, the sync; started only in a browser turned on by `?locale=si` (`start.ts`, Q-585 (a)); the
  worker built apart by esbuild (`scripts/device-worker.mjs`, Q-595 (a)) into
  `shells/web/public/device/`, its chunks and the engine's files each named by their bytes and
  served `immutable`: 0 B at a second open, the store open in 294 ms (desktop Chromium on the built
  app, 18 Dec); tests `device/migrate.test.ts`, `app/api/sync/device.db.test.ts`. At
  `?locale=oggi` (W-237) Oggi whole is drawn and written there (`(device)/locale`): the worker
  begins before the page's scripts, the band's facts go in by the device (W-233), and a sync
  stopped leaves the day to the server while there is network, the outbox kept (Q-594 (a));
  tests `device/start.test.ts`, `app/api/sync/band.db.test.ts`, `e2e/offline*.spec.ts`.

## REMOVED

None.
