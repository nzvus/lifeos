# ADR-0069: A local app beside the web one — one core and one kit, two shells

**Status:** accepted (his «Yc», 13 Dec, on Q-517 (a)); nothing is built on it before trials 1 and 2 pass on his phone
**Date:** 2026-12-13
**Amended by ADR-0070 (13 Dec):** the web is no longer drawn by the server — the same app holds his
data in the browser too; option A stays for the phone.
**Replaces, once the trials pass:** ADR-0019 (an installed web app, online first) and DT-60's «no user data cached on the device»; ADR-0031's tripwire (sleep from Health Connect) would open.

## Context
His 13 Dec (W-187, whole in BACKLOG): the web app stays, and beside it a real app «in locale» — the
data and the computing on his phone, its sensors, «molto più responsiva e veloce» — as two versions
over the same code, «riutilizzare al massimo». It is planned with the refactor (W-178, Q-514 (a)),
since every line is read once. The invariants stay: logged data is never lost, per-user isolation in
`core`, totals computed on read, no budget (Vercel Hobby, Neon free, no server that is always on).

What the code is today (counted 13 Dec, `LIFEOS/review/2026-12-13/refactor/ties.py`): `core`
(34.618 lines), the kit (21.076 + 15.071 of CSS) and `i18n` import `next` in 0 files; `features` in
8 of 160; the web's own part is `src/app` — 35 pages, all drawn on the server, 117 server actions
(3.269 lines, 103 `revalidatePath`). Drizzle is only in `core`: 77 files, with 90 hand-written SQL
pieces in Postgres's dialect. Every table's id is a random uuid or a composite key, none a sequence
(20 and 11 of 31): the phone can make ids, no migration for that.

The study (`deep-research`, four researchers; report
`LIFEOS/review/2026-12-13/refactor/reports/Local app shell and sync.md`) gives leads, not facts:
its sources were opened by the researchers. Our own ground: PGlite 0.5.8 in a headless Chromium at
360 × 705 on IndexedDB runs the 18 real migrations; slowed 4× it opens in 914–993 ms at each start
and writes a row in 100 ms; 12 hard kills mid-write lost 0 saved rows and broke 0 opens
(`pglite-browser/trial.mjs`). **Not seen: anything on his phone.**

## Options considered
### A. Capacitor around the kit as it is, Postgres on the phone (PGlite), a hand-written outbox
- The shell is a web view: the kit's HTML and CSS are kept whole. Free; installed by cable (`adb`).
  A free plugin reads Health Connect (steps, sleep), another the camera's barcodes.
- The phone runs the same `core` on PGlite: one schema, the 18 migrations, the 90 SQL pieces, once.
- Each write runs `core` on the phone and, in the same transaction, adds a command to an outbox;
  one route on Vercel replays the commands through the same `core` functions (a unique
  device + command id makes a retry harmless); the phone asks «what changed since» for the rest.
  The server stays the copy of record; the phone also writes its own dump file outside the web view.
- The phone's shell is a second, small Next app built as static files: client pages over the same
  `features` and kit, local bindings in place of the 117 server actions.
- Cons: nobody has published PGlite inside an Android web view; in our trial the storage was not
  granted as kept, and a start costs about 1 s under a slowed CPU. The 35 page loaders are written a
  second time; the 103 `revalidatePath` need one «these tables changed, read again» signal.
### B. The same shell, SQLite on the phone
- Pros: the phone's database is a mature native file, not web storage.
- Cons: a second dialect — a second schema, a second migration history, each of the 90 SQL pieces
  twice, in `core`, where the invariants live. The fallback if A's trials fail.
### C. React Native / Expo
- Pros: native drawing, mature native database and health libraries.
- Cons: the kit is redrawn (36.147 lines), or cut into islands that share no state. Against «one kit».
### D. Stay a web app (ADR-0019), add offline logging only
- Pros: least work. Cons: no sensors, storage the browser may clear; not what he asked.
### Not options: Electric, PowerSync, Zero
Each needs Postgres's logical replication and a service that never sleeps: Neon's free compute
would stay awake all month, and Vercel Hobby cannot host the service.

## Decision
**A**, held to two trials on his phone before any build rests on it — (1) PGlite with his
whole export inside a Capacitor web view: memory, start, a write, an Oggi-sized read; (2) the
storage kept across kills, a restart, an update, «clear cache». Pass lines fixed first (a start
≤ 1 s, a write ≤ 50 ms, 0 saved rows lost, 0 failed opens). If either fails: **B**, taken before the
refactor touches `core/db`. Four trials follow (the static build with one page and one action; the
outbox proven exactly-once by a random-input test on two databases; sign-in from the web view; a
week of sleep from Health Connect).

Tripwire: PGlite corrupts or loses a store on his phone once → B.

**Trial 1 on his phone, 13 Dec: 2 of 4 lines met** (BACKLOG W-187 «Trial 1 on his phone»): 0 rows
lost and 0 failed opens in 12 hard kills; a start 1,10–1,43 s and a write 191 ms, both from the
store in IndexedDB (an empty store starts as slowly; a write in memory is 0,5 ms; relaxed
durability lost its rows). By the line above that is B; Q-519 asks him first, with one bounded
try on OPFS as the pick. Trial 2 not run.

**Trial 1 again, on OPFS, 13 Dec (Q-519 (a)): 4 of 4 lines met** (BACKLOG W-187 «Trial 1 again, on
OPFS»): PGlite in a worker on the web view's private file store — a start 0,81–0,97 s, a write
5,7 ms, 0 rows lost and 0 failed opens in 12 hard kills. Trial 2: the store kept across an emptied
cache, an update and a restart of the phone (**trial 2 passed**, 13 Dec; the first start after a restart
1,21 s, then 0,74–0,77 s). A's store is OPFS in a worker, never
IndexedDB; the start has 31 ms of room, so the app's shell must not add to it.

**Trial 1 in his phone's own Chrome, 18 Dec (acqua slice 1, Q-585 (a)): 4 of 4 lines met** (change
`2026-12-18-acqua-local`, proposal «Slice 1 on his S22»): the same page and store in Chrome 159, not
the web view — a start 581–805 ms (27 starts) once the browser keeps the engine's 16 MB itself,
884–2.698 ms (21 starts, 15 over the line) when each open pulls them over the network; a write
2,5 ms; 0 rows lost and 0 failed opens in 12 hard kills. In a browser the start's room is the
engine's files being on the device.

## Consequences
- The refactor's target shape is fixed by this: `core` takes its database and identity as arguments
  (it does), every action is a `core` function with a typed input that both shells bind, a screen
  is a pure piece (data in, intents out), an insert may be given its id. The refactor can start in
  `core` now; the kit is kept under A, B and D, so condensing it is not at risk unless C is taken.
- New, to build after the trials: the outbox and its route, the dump file on the phone, the second
  shell, a contract test run on both databases, a rule in lint that keeps `next` out of `core`, the
  kit and `features`.
- DT-60 and ADR-0019 are rewritten when this is accepted; ADR-0066's work stays for the web shell.
- Open after the trials: a phone on an older schema meeting a newer server; the web view's own
  updates; whether Vercel-to-Neon traffic counts in Neon's transfer limit.

## What I learned
<!-- developer: write 1–3 sentences in your own words -->
