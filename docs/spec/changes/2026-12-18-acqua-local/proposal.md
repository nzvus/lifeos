# Change 2026-12-18-acqua-local — steps 6 and 7 for acqua alone, end to end on his S22

**Status:** opened 18 Dec by his «ap» (the run's job: «open and plan»), up to **stop A**; **stop A
passed 18 Dec night** by his «ap yc to all questions» (Q-585…Q-588 (a), § «His words, 18 Dec
night»). No data is written; the one migration (slice 4) is its own PR, applied on his «migrate».
**Zoom:** Z2 (where his data lives and how it reaches the server: `domains/data.md` DT-60, ADR-0070),
with one Z3 line (PAT-24: what the outbox holds). No look changes (Q-578 (a): «acqua's tap keeps
today's look»).
**ORCA cells:** none. The outbox and the server's list of changes are a queue of rows already in his
tables, not a thing he logs, reuses or sees (as a per-day cache, DT-14). Read, not changed: OBJ-81
«acqua del giorno» (MOD-65, FD-72), whose box this slice draws.
**Premises checked:** § below, each with its file and line or its count.

## Why (his words, with their place)
- ROADMAP «Now», «Next», written on his «ap yc» of 18 Dec (Q-571 (a)): «steps 6 and 7 for one job
  only — acqua — end to end on his S22, before step 5 whole: the local store, the outbox, the sync,
  the tap on Oggi; the read door grows only by what that slice reads. The path stops there if the
  tap is not near its bound or the two databases do not stay equal.»
- W-187, his 13 Dec (BACKLOG line 969): «E ovviamente sarebbe molto più responsiva e veloce.»
- Q-578 (a), his «yc go on» of 18 Dec: «the moves first … then acqua's steps 6 and 7 as planned (no
  new look)»; «acqua's tap keeps today's look, so nothing in it is redone». The moves are done.
- The review of 17 Dec, §3 option B: «acqua, his 163 voci a month, the smallest token (964) — the
  local store, the outbox, the sync, the tap on Oggi, timed on his S22 … If the tap is not near the
  bound (5,7 ms a write, measured 13 Dec) or the two databases do not stay equal, the path stops
  there with little lost.»

## Reading list (read for this plan)
Whole: `product.md`, `model.md`, `domains/data.md`; `patterns.md` §1, §2, §6–§9 (PAT-24, PAT-21,
PAT-60, PAT-63, PAT-74, PAT-99); `domains/food.md` §8 (FD-70…73); ADR-0069, ADR-0070 with «Amended
18 Dec»; the review of 17 Dec (§1–§6); the rethink's proposal «Phase 2's hands» to «Why this order»;
`.claude/rules/floors.md`, `smallest-change.md`, `spec.md`; the change `2026-12-13-send-changed`
(proposal head and «Not in this change», tasks 2 and 7); BACKLOG Q-570…Q-578, W-187 «Trial 1 again,
on OPFS»; `scripts/floors.json` (bounds, the rows `addWater`, `waterAndBack`, `/oggi/[[...day]]`,
`/api/tempi`). Code: `packages/core/src/verbs/door.ts`, `writer.ts`, `undo.ts`;
`core/things/log.ts`; `core/entries/write.ts` (`createEntryVerb`, `createEntry`), `entries/lines.ts`;
`core/kinds/entry-types.ts` (water); `core/db/schema/facts.ts`, `columns.ts`, `account.ts`;
`core/account/timing.ts`, `core/day/read.ts` `readClock`; `shells/web/src/app/(app)/oggi/[[...day]]/actions.ts`
(`addWater`, `logHere`, `logged`), `oggi/day-page.tsx` (the water's data, lines 470–545, 715–735),
`features/day/WaterRow.tsx`, `features/day/score.ts` (`waterOf`, `waterGrown`),
`features/day/DayDock.tsx`, `core/account/dock-row.ts`; `app/_server/owner.ts`, `clock.ts`; the trial
app `~/Projects/LIFEOS/review/2026-12-13/refactor/phone-trial/` (`www/worker.js`, `phone.mjs`).
Not read whole: the trial app's bundled PGlite; `patterns.md` §3–§5 (lists, numbers: no line of
theirs moves); `domains/body.md`, `training.md`, `plan.md` (no formula moves).

## The lines it rests on (quoted)
- ADR-0070, Amended 18 Dec (Q-570 (a)): «every verb writes on the device and adds **the rows it
  changed, as the door recorded them (before and after)**, to the outbox in the same transaction; the
  route stores those rows on Neon after checking each is the owner's (a device + change id makes a
  repeat harmless) and answers what changed since the device's mark.» «Not decided here: the
  `command` each verb still answers (0 readers, finding 7) stays until step 6 says whether anything
  reads it.»
- ADR-0070 Consequences: «New: `packages/app`, the worker, the outbox table, the sync route, the first
  load, a contract test run on both databases»; Decision: «the sync's random-input test gives equal
  databases under losses, repeats and reorders»; Tripwire: «a write he made is not on the server a
  day later, once».
- ADR-0069: «A's store is OPFS in a worker, never IndexedDB; the start has 31 ms of room, so the app's
  shell must not add to it»; trial 1 on OPFS: «a write 5,65 ms (50 inserts …)», «his database is
  1.161 files, the default pool of 1.000 handles runs out (`initialPoolSize: 2500`)»; «`persist()`
  cannot be asked from a worker, `persisted()` says false». Open: «sign-in from the web view» (trial 3).
- The rethink's row 6: «reached at one route only, his old pages unchanged»; row 7: «the tap timed on
  his phone (floors: a write 5,7 ms + the redraw)».
- PAT-24: «the answer carrying its value, its command (`{ verb, input, id }`, the outbox's row from
  step 6) and the rows it changed, before and after» — out of date since Q-570 (a): `delta.md`.
- DT-32: «Code that needs a column merges after its migration is applied»; ADR-0003/0004: applied to
  production only by the human-triggered `migrate` job, after a dump.
- FD-73: «Water … shows as an intake (same row and door, +250 / +500)»; PAT-99: the water is two
  chips, 250 and 500 ml; PAT-21: «the last change is reverted exactly».
- Memory door-in-client-bundle (15 Dec): «verbs/door.ts is in client bundles; a node: import there
  broke next build».

## Premises checked
1. **The door records rows before and after:** yes — `Writer.note` pushes `{ table, before, after }`
   (`packages/core/src/verbs/writer.ts:101`); `add` notes `[]` → rows (`:122`), `change` both sides in
   one statement (`:157`), `drop` rows → `[]` (`:173`), `put` (`:221`); `run` answers them
   (`door.ts:71`).
2. **What one water tap writes:** `addWater` → `logHere` → `logThing` → `logKind` → `write` →
   `createEntry` (`oggi/[[...day]]/actions.ts:334`; `core/things/log.ts`; `core/entries/write.ts:92`).
   The verb `createEntry` adds **one `entries` row and one `entry_values` row** (`ml`) and no line
   (`writeLines` returns at 0 lines, `entries/lines.ts:29`), in one transaction (not `once`):
   BEGIN, 2 INSERT, COMMIT. Before it, from the code, not measured: the session (`app/_server/owner.ts`),
   `readClock` (1, `core/day/read.ts:90`), `lastOf` (2, `log.ts`), `readTiming` (1,
   `core/account/timing.ts:14`, which `readClock` already read). The entry's id comes from the
   database (`write.ts:71`, no given id): fine under Q-570 (a), the row travels with its id.
3. **What the water box reads:** `waterOf` and `waterGrown` (`shells/web/src/features/day/score.ts:432`,
   `:540`): the day's done water voci (minute, ml), the day's sessions (duration, intensity, end), the
   night and bed from the sleep pieces (`ctx.nights`, 8 days before to the day after), `sex`, the
   score weights, the clock, now; open, the same for each day of the week (the glasses). The day's
   voto and the week strip read water too (`day-page.tsx:407` `keptScores`). The dock reads no water
   amount: `water={!!water}`, a chip calls `addWater` (`DayDock.tsx:80`, `:89`).
4. **The water tap cannot run in a browser as it is (found):** `core/things/log.ts:46` imports
   `recorded` from `verbs/undo.ts`, which imports `node:async_hooks` and `node:crypto` (`undo.ts:11–12`).
5. **A device's «Annulla» would not reach an outbox (found):** `revertIn` writes with `t.delete`,
   `t.update`, `t.insert` (`writer.ts:294–304`), not through a Writer: it records no change.
6. **His use, counted** (export `lifeos-2026-12-18.json`): 238 water voci, 167 from 18 Nov to 17 Dec
   (the review said 163 on its own window); 27 since the timings began (13 Dec).
7. **Today's tap on his phone:** 6 phone taps on `/oggi` matched to a water voce made inside the tap's
   wait — median **1.062 ms** (702–2.369), 36,9 KB; the computer's 14: 1.075 ms, 52,4 KB
   (`~/Projects/LIFEOS/review/2026-12-18/acqua-local/water-taps.py`, `water-taps.txt`). A lead: a tap row
   names no action, and the phone's clock and the server's may differ.
8. **The 5,7 ms bound is a different write:** the trial's write is one single-row insert into a test
   table, no transaction (`phone-trial/www/worker.js`, step `write`). A water tap is two rows in a
   transaction plus an outbox row: its bound is argued again below, and measured in slice 1.
9. **Wrong in the brief:** the trial app is not in `refactor/phone-trial/` in the repo but in
   `~/Projects/LIFEOS/review/2026-12-13/refactor/phone-trial/`; and «PAT-24 still owes "a row added
   under it"» is already written (`patterns.md:85`, e1586584).
10. **Stale-job check:** `.claude/rules/design.md` «Current»: Oggi is current; no open W-nn in BACKLOG
    says the water box or the dock is to be redone whole (grep `acqua`, `water`, `WaterRow`).
11. **New words:** «outbox» and «sync» are ADR-0070's code words; no screen word is added.

## What (the plan, as slices; `tasks.md` holds them with their tests)
The app on his S22 holds his data in PGlite on OPFS in a worker; the water box's writes run the same
`core` verbs there, each adding the rows it changed to the outbox in the same transaction; the outbox
goes to one route, which checks each row is his and stores it on Neon; the device asks what changed
since its mark. Oggi stays the server's page; only the water box (and its dock chips) is drawn from
the phone's store, in today's look.

**Decided here (yc: implied by the decisions above; each with its undo):**
1. **Every write of the water box and of the dock's water chips goes local**, not only +250/+500
   (`setDrinkMl`, the drink's time, its removal, «Annulla»): a drink made on the phone could
   otherwise be edited on the server before it gets there. Undo: slice 8 binds only the two adds.
2. **The server checks the owner only; the later arrival wins** (Q-570 (a)'s words: «after checking
   each is the owner's»). A drink changed on both machines before a sync keeps the later one. Undo: a
   «before equals the server's row» check in slice 5.
3. **A device's «Annulla» reverts the rows it holds in memory, unsealed** (the device is his; review
   finding 4). The server keeps sealing its own. Undo: seal them too.
4. **A drink not yet on the server is drawn like any other** (no new look, Q-578 (a)); PAT-63's «da
   inviare» is the word if he asks to see it.
5. **The two slices that need no pick come first** (slices 2, 3): both are needed by every option.

## Floors (floors.md; the target: the tap at its bound, 1.062 ms → under 100 ms, tenfold and more)
| Case | Bound, for any design | Before | Now | Gap |
|---|---|---|---|---|
| A water tap on Oggi, his S22, until the box is drawn | argued from P1 a drink is safe once stored on the device, with its outbox row, in one statement (a CTE, as `beacon-write` P2); P2 only pieces that read water are computed again (`tap-changed` P2); P3 nothing crosses the network before the box answers. So: one local statement (a single insert 5,65 ms on OPFS in a worker, his S22, 13 Dec; in his own Chrome, 18 Dec: the tap's three rows as one statement 3,8–4,6 ms median, 80 taps, the slowest 13,6) + the box's compute and paint (not measured) | 1.062 ms median, 36,9 KB (premise 7) | his S22, his Chrome, production, his account, 18 Dec night (slice 9, 20 taps each undone; `LIFEOS/review/2026-12-18/acqua-local/slice9/run/log.json`): drawn 100,2 ms median, max 116,6, 10 of 20 over 100; the write 15,0 ms median, max 28,2 (≤ 50: met); the worker's read and the box's compute 66,9 median, max 91; the ask's round trip 93,5 ; **after Q-598 (a)** (941b2c67, same phone, same 20 taps, `slice9/run3/log.json`): drawn 72,4 ms median, max 97,8, **0 of 20 over 100**; the write 16,8 median, max 38,7; read and compute 38,7 (was 66,9) | met for the tap (Q-587 (a)); the bound's own floor (one statement + paint) not reached: the read of the day is still a whole day's compose |
| The tap's statements | P1 as above; P2 a tap at now is done whatever the slack (`statusAt` with the start at now's minute) and water has one field, so neither `lastOf` nor `readTiming` is needed. So: 1 | 9 + the page's redraw (premise 2) | the same | open: on the device 8 + 1 outbox row (slice 7); the next cuts named: `lastOf` for a one-field kind, `readTiming` read twice |
| «Annulla» of a tap | as the tap: one statement (the two rows out, the outbox row in) | not measured | — | open |
| The sync of one tap | P1 the server must know who sends: one read of the session; P2 the rows and their log stored in one statement; P3 the device lacks only what changed elsewhere since its mark. So: 2 statements, ≈ 1 KB sent (water's token 964 characters, review §1), 0 B back when nothing changed | no sync | `core`'s side (slice 5, PGlite): stored 5 statements (BEGIN, the list's row, 2 upserts, COMMIT), 1,78 ms, 733 B sent; «since» 1 statement, 50 B back when nothing changed; the route (slice 6, `route:/api/sync`): 7 statements with the session's read, 742 B sent, 127 B back, 2,84 ms; a pull with nothing new 2, 89 B back | open: the list's row, the rows and «since» in one statement (a CTE); the answer's empty fields, 204 when nothing changed |
| A device's first load (Q-586 (a) only) | P1 the device lacks all his rows, once: his rows compressed (his export 9,6 MB as JSON, 18 Dec) | 4,9 s from a dump inside the trial app (13 Dec; not over the network) | — | open |
| The two sides equal | no bound: a property (floors.md 6) — the random-input test (losses, repeats, reorders) and a count of his own days | — | — | his pass line: Q-587 |

## Not in this change
Step 5 whole (the 79 `read…`); any other type, page or action on the device; the server's Oggi
switched off; the Capacitor shell, sign-in in the web view, Health Connect (step 11); a conflict
between two devices beyond «the later wins»; what the `command` answer becomes (ADR-0070 leaves it to
step 6: no reader appears in this slice, so it stays as it is); the cuts the floors table names; the
22 writes outside the door (`plans/`) and the export loader in the server's list of changes (the
device holds no Piano table it draws).

## Questions (answered 18 Dec night, each (a): BACKLOG «Done» holds the marks)
- **Q-585 · On your S22, where does acqua run from the phone's own store?** *(rule 1: deployment.
  **Rests on:** ADR-0069's trials ran in the Capacitor web view (WebView 158), not in Chrome; trial 3
  (sign-in in the web view) never ran; step 0 passed in desktop Chrome; 150 of your phone's taps on
  `/oggi` since 13 Dec were in the web app (`timings`, export 18 Dec))*
  - **(a) recommended:** in the lifeos web app you use now (Chrome), turned on for the phone only by
    a link you open once on it (kept on the phone, off by the same link); the computer stays as today.
    First, a 10-minute check on your phone: the 13 Dec trial page in Chrome, the same four lines.
  - (b) in the trial app (Capacitor): sign-in in the web view first (trial 3), installed by cable.
  - (c) in every browser you sign in on, phone and computer at once.
  - Answer «Q-585 a/b/c». Undo: another letter before slice 7; after it, the link turns it off.
- **Q-586 · What the phone holds, and how it hears of what you log on the computer.** *(rule 1: a
  migration. **Rests on:** premise 3 (the box reads water, sessions, sleep, settings); `entry_values`
  has no date column and an «Annulla» deletes rows (`schema/facts.ts:121`, `writer.ts:294`), so «what
  changed since» cannot be read from the tables themselves; the trial's first load 4,9 s)*
  - **(a) recommended:** all your data, loaded once; the server keeps a list of the changes each
    write made (one new table, written by the door in the same transaction; the phone's outbox is the
    same table) and answers the phone what is new on it. One migration, its own PR, applied only on
    your «migrate». This is step 6's own shape: nothing is redone when the rest moves.
  - (b) only the weeks the water box reads, read again whole from the server at each sync: no
    migration now; redone at step 6 whole.
  - Answer «Q-586 a» or «b». Undo: before «migrate», nothing applied; after, the table is dropped by
    another migration (it holds no data of yours that is not in your tables).
- **Q-587 · When does the trial pass?** Fixed before it runs, as ADR-0069's lines were. *(rule 1: the
  path's stop. **Rests on:** ADR-0069's pass lines; the 5,65 ms write; today's 1.062 ms (premise 7);
  ADR-0070's tripwire)*
  - **(a) recommended:** the box drawn ≤ 100 ms after the tap (median of 20 taps; 0,1 s is where a
    response still reads as instant), its write ≤ 50 ms; and equal: the random-input test green, then
    after 7 days of your use the phone's rows and the server's the same for every table it holds (count
    and a hash each), every tap on the server within a day.
  - (b) stricter: the box drawn within one frame (≤ 16 ms).
  - (c) looser: ≤ 300 ms, three times faster than today.
  - Answer «Q-587 a/b/c». Undo: another letter before slice 9 runs.
- **Q-588 · After a water tap, what changes at once?** *(rule 1: what the slice draws. **Rests on:**
  premise 3: the box reads the week's water, sessions and sleep; the day's voto reads the whole day)*
  - **(a) recommended:** the water box at once (its litres, fill, voto, the week's glasses); the
    day's voto and the week's strip a moment later, from the server after the sync (about a second,
    as every tap today).
  - (b) the box and every piece that reads water at once: the day's whole read and scores move to
    the phone too — the larger part of step 7 for Oggi.
  - Answer «Q-588 a» or «b». Undo: (b) is a later slice on top of (a).

## His words, 18 Dec night (run 8; chat, verbatim, whole)
«ap yc to all questions. Senti, comunque mi spieghi un attimo che cos'è sta cosa che stiamo facendo
adesso? Cos'è questa Aqua slice? Cos'è? E qual è il piano per il futuro? Cosa dovremmo fare? Cos'è
in programma?»
**Read as (Claude):** (1) every open question takes its recommended letter — here Q-585 (a), Q-586
(a), Q-587 (a), Q-588 (a); the others (Q-559, Q-565…Q-569, Q-580, Q-581, Q-584) in BACKLOG; (2) the
run goes on without him; (3) he does not know what this change is or where the path goes: the plan
was written in IDs and never told to him in plain words. Answered in the run's report (what acqua's
trial is, why water, what passes it, what comes after), and from now each report of this change
opens with one plain line on where the trial stands (CLAUDE.md «Keep him informed»; memory
guide-him-read-the-meaning).
**What «yc» does not cover here (CLAUDE.md rule 1):** applying the migration of slice 4 (his
«migrate», after he has read its three lines of SQL); slices 1 and 9, which are his phone.
**Decided by Claude, run 8 (each with its undo):** in § «Run 8» of BACKLOG «Decided by Claude».

## His words, 18 Dec evening (run 9; chat, dictated, verbatim, whole)
«Ok, procediamo. Your call upi gone. Senti, ho attivato il debug wireless perché abbiamo agito così
l'ultima volta, quindi il dispositivo, il desktop è già connesso al telefono, quindi possiamo Credo tu
possa andare. Non so se le VPN, quella da telefono e quella da desktop, impediscano il collegamento,
ma la rete Wi-Fi è la stessa, quindi credo di no. E inoltre sono entrambi dallo stesso profilo
NordVPN.»
**Read as (Claude):** (1) «telefono collegato», over «Wireless debugging» as on 13 Dec, not the cable:
slice 1 runs now; (2) «your call» and he is away: `ap`, the run goes on without him; (3) the VPNs: no
change asked — the phone answered `adb` at once (`192.168.0.36`, the same Wi-Fi), nothing was touched.

### Slice 1 on his S22, 18 Dec: 4 of 4 lines met, the start only with the engine's files kept on the phone
His S22 (SM-S901B, Android 16), his own Chrome 159.0.8154.107, over «Wireless debugging»; the 13 Dec
trial page (PGlite in a worker on `opfs-ahp://`, his local database's dump: 2.085 voci, 26.982 line
values); logs and the driver in `~/Projects/LIFEOS/review/2026-12-18/acqua-local/phone-chrome/`
(`s22-*.log`, `s22-summary.txt`).

| Line (ADR-0069; Q-587 (a) for the tap) | Seen | Met |
|---|---|---|
| A start ≤ 1 s, the engine's files kept by the phone's browser | 581–805 ms, median 628 (27 starts, each after Chrome was stopped by force; 0 over 1 s) | yes |
| The same, the files pulled from this PC at every open | 884–2.698 ms, median 1.019 (21 starts, 15 over 1 s): 16 MB over the debugging link each time, 650–880 ms of the open (6 opens timed file by file) | no |
| A write ≤ 50 ms | 2,51 ms each (50 inserts) | yes |
| 0 saved rows lost in 12 hard kills while writing | 0 (17.310 saved rows; the store was 46–206 rows ahead of the last id the page heard) | yes |
| 0 failed opens | 0 of 12 (607–805 ms) | yes |
| A water tap's own write ≤ 50 ms: a voce, its ml, an outbox row holding both | as one statement: medians 3,8–4,6 ms, the slowest 13,6 (80 taps, 0 over 50); in a transaction of three statements: medians 6,6–16,6 ms, 1 of 80 over 50 (105 ms) | yes as one statement |

Also seen: the first load once 5,4 s to open + 2,2 s to fetch the 18,1 MB dump from the PC; an
Oggi-sized read (4 statements, 331 rows) 16–22 ms with the files kept, 29–39 without; storage 4–10 MB
shown by the browser; `persisted()` false (as ADR-0069 says of a worker). The trial's store was taken
off the phone after (`clean`: 1 folder removed, 0 MB left), the port forwards removed.

**What it means, plain:** the phone's own Chrome holds his data and writes a drink in a few
milliseconds, and loses nothing when Chrome is killed mid-write. The path goes on (Q-571 (a)).
**Decided by Claude (yc; each with its undo):**
6. **The start is judged with the engine's files kept on the phone**, as the 13 Dec trial app held
   them in its APK: an installed app never pulls them at an open. So slice 7 must serve the engine's
   two files (`pglite.wasm` 10,1 MB, `pglite.data` 6,3 MB) so that the phone keeps them — a hashed
   static file with `immutable`, as Next serves `/_next/static` — and check at an open that they came
   from the phone (0 bytes over the wire); an open that had to pull them is over the line. Undo:
   judge the start by the second row (not met) and stop the path.
7. **The tap's write is built as one statement where the door allows** (the bound's own shape, floors
   row 1); the three-statement transaction is under the line at its median, with one slow tap in 80.
   Undo: none needed — both are measured again in slice 9 on the real box.

## His words, 18 Dec evening, later (run 10; chat, verbatim, whole)
«yc ap and migrate»
**Read as (Claude):** (1) «yc»: the three questions shown whole with their pick in run 9's report —
Q-591 (a), Q-592 (a), Q-593 (a); (2) «ap»: the run goes on without him, slices 6 and on; (3)
«migrate»: his word for 0018, and, he being away, the run started by Claude (until today he pressed
it himself; the backup comes first in the same workflow).
**Decided by Claude (yc; each with its undo):**
8. **`migrate.yml` started by Claude on his «migrate»** (run 50339787464, on #602's branch after
   main was merged into it). Seen: the backup's artifact (874.294 B), production's ledger row 19 =
   the hash of `0018_changes.sql`. Not seen: the table itself. Undo: a migration that drops it.
9. **Q-592 (a) as a verb's own word, `unlisted`**, not a list of table names in the door: the verb
   knows what it writes, and «Annulla» never reverts a timing. Undo: the flag's line.
10. **Q-591 (a)'s cut is task 5b**, built before slice 9; its two verbs are `setClosure` and
   `ensureWeekTargets` (the question said «the timings»: wrong, counted again in the code).

**His words, 18 Dec evening, on run 10's questions (chat, verbatim, whole):** «yc, per la migrazione, fai tutto tu»
**Read as (Claude):** Q-594 (a); for a migration Claude does the run and its checks once he has
written «migrate» for it (his word per migration stays: he reads the SQL first).
11. **Slice 7 is not on #602.** Its worker was cut by the usage limit after its one commit
   (2f886b0f) and left no report; by its own message the store does not open in a browser with the
   build as committed, and it touches the export loader and the app's layout. Kept on the branch
   `acqua-device-18-dec`, to be read whole before anything of it merges. Undo: none needed.

## His words, 18 Dec night, later (run 11; chat, verbatim, whole)
«yc go on ap»
**Read as (Claude):** no question was open with a pick he had not taken (memory yc-with-no-question-open):
the order's next steps, without him — the handoff's READ FIRST 2 to 4.

### Slice 7 read whole, 18 Dec night: sound but for two defects, and the store does not open in a browser
Reviewed by a worker, checked again by the boss (44 tests of the sync, the device and the door green
here; `check.py` 0 errors). Seen: the loader's fix changes only `catalog_items.updated_at` on the 18
items with a `basedOnId` (his 18 Dec export loaded both ways, 28 tables row by row, 48.919 rows);
`GET /api/sync/load` answers 401 with no session and only its owner's rows (a test added, red with
each owner filter out); one first load 801.513 B gzip, about 7,5 MB read from Neon (an estimate:
0,15 % of the month's 5 GB, so about 67 loads make a tenth); 9 guards taken out one at a time, each
turns a test red. Fixed: `Device.load()` did not wait for its own wait and stop (17a31fd7); the
device ran Drizzle outside `core` (now `core/sync/outbox.ts`, eslint holds it; ccead5ac).
**The store does not open in a browser from the build** (`m.instantiateWasm is not a function`:
Turbopack's scope hoisting). Three ways out measured in Chromium on the built app: **Q-595**
(BACKLOG; answered (a) 18 Dec night, built in run 12, 6e4f546e). The first worker's «+654 B a page» was wrong: +1,4 KB on every signed-in page and +26 KB
on the Elenco pages, switch on or off.
**Decided by Claude (yc; each with its undo):**
12. **None of the three ways built**: each costs every page bytes or declares a tool; his, Q-595.
    Undo: none needed.
13. **`DeviceStart` taken out of the signed-in layout until Q-595 is built**, so the run's work can
    reach main with no page heavier for a store that cannot open (33 of 37 pages byte-equal to
    main; 4 are +28 B, the gym's fix). Task 7 stays open. Undo: its two lines back in `layout.tsx`.
14. **5b built** (619ac4f6): a `once` verb's row and its list line in one statement (`addWithChange`,
    the owner's lock kept in it): `setClosure` 2 → 1, `ensureWeekTargets` with the week missing
    12 → 11; equal to the two-statement path on 160 random steps, no half-write in 4 forced
    failures. `revive` now orders a row's keys as the table's columns (jsonb reorders them; 4 undo
    tests need it). Undo: `git revert 619ac4f6`.
15. **8a, the first part of slice 8** (96359d8a; Q-589 (a)): `waterOf` and `waterGrown` live in
    `packages/app/src/day/water.ts`; the words and the score's tiles are passed in (`WaterSay`),
    not moved, since `packages/app` may not import the shell's `i18n`. Replay 171 of 174 pages
    equal (the 3: the run's own timings; two pages where the «before» run was the odd one, 0 lines
    on water); 7 of 9 photos 0 pixels, 2 differ in a 32 px band that HEAD shot twice differs in
    too (not explained); 0 bytes on 38 pages. Undo: `git revert 96359d8a`. The rest of slice 8
    waits for Q-595; if the box is computed in the worker, `WaterSay`'s two functions must go as
    data.
**Found, not fixed (slice 7's review):** the retry wait is not reset after a good load; a second tab
probably cannot open the store (OPFS handles are exclusive; not seen); Chromium's storage estimate
read 1.043 MB after the first open and 72 MB after the second (not explained: slice 9 on his S22);
the load is one gzip body, 0,8 MB against Vercel's 4,5; another person signing in on the same phone
is not built; a test's title still says «Q-594 open».

## His words, 18 Dec night, run 12 (chat, verbatim, whole)
«Q-595 a, Q-596 a, ap yc»
**Read as (Claude):** (1) Q-595 (a): the store's code packed apart by esbuild, declared in
`package.json`, `DeviceStart` mounted again, then slice 8; (2) Q-596 (a): only 16 Dec's «Alzate
laterali» become 8 a manubrio, tried on a copy, one command for him; (3) «ap yc»: the run goes on
without him, the handoff's READ FIRST 2 to 4.
**Decided by Claude, run 12 (each with its undo):** in BACKLOG «Decided by Claude», § «run 12».

## His words, 18 Dec night, run 13 (chat, verbatim, whole)
«Q-597 a, ap yc»
**Read as (Claude):** (1) Q-597 (a): no mark for a refused drink now; the phone keeps the reason in
its state (`deviceState()`), the mark is drawn in a round he sees when a kind that can really clash
(a cibo's name) moves to the phone; (2) «ap yc»: the run goes on without him, READ FIRST 1, 3, 4.
**Decided by Claude, run 13 (each with its undo):** in BACKLOG «Decided by Claude», § «run 13».

### Slice 9 on his S22, 18 Dec night: the write met, the drawn line missed by a hair
His «ok» on the trial (each «+250» followed at once by «Annulla»). On production, his account, his
Chrome over «Wireless debugging», `?locale=si`: the first open 4,6 s to «synced»; 20 taps: drawn
(pointerdown → the box's label changed) 100,2 ms median, 90,6–116,6, **10 of 20 over Q-587's 100**;
the write in the worker 15,0 ms median, max 28,2, **met**; of the 93,5 ms the ask takes, the read and
the box's compute are 66,9. Every tap undone: the box 2,3 L before and after, and the server's own page
(no flag) read 2,3 L. The 7 days' count not started: Q-571 (a) stops the path on a missed line, so Q-598.

## His words, 18 Dec night, after slice 9 (chat, verbatim, whole)
«yc go on»
**Read as (Claude):** Q-598 (a): the worker's own work made smaller, one more trial of 20 taps on his
S22, then the 7 days. **Decided by Claude (each with its undo):** (1) the week kept per asked day in
`Asks`; a write reads only its day again (a water write changes only its own day: the box shows that
day's drinks, `setTime` moves a drink within it); a «read» (the page shown) reads the whole week
(undo: the revert); (2) the kept week dropped when the device loads or a sync brings rows written
elsewhere (`Device`'s `took`, the answer's `changes` hold only others' rows); not on its own sends,
so the taps after each sync stay warm (undo: the same); (3) the clock row read once with the week,
kept with it (a clock change comes by a sync, which drops it). Measured before, on his data in a
local copy (Node, PGlite): the week's read 2,6 ms, one day 1,3, the box's compute 0,1; the worker
+470 B. Tests: 60 random writes and «Annulla», each box equal to a fresh worker's whole read; a drink
from the server on another day drawn after the sync — each seen failing with its part taken out.

### Slice 9 again after Q-598 (a), 18 Dec night: the line met
After #608's deploy, his S22, production, his account, 20 taps each undone: drawn 72,4 ms median,
59,7–97,8, **0 of 20 over 100**; the write 16,8 median, max 38,7 (≤ 50); the worker's read and compute
38,7 (66,9 before). 2,3 L before and after on the phone and on the server's page. **Seen on the way:**
the first try after the deploy got no word from the store in 85 s — a page loaded before the deploy
still ran the old worker, which held OPFS's files (slice 7's «second tab»); the taps then went the
server's way (1,0–2,3 s each) and nothing was lost; once that tab's worker was gone the store
opened in 5,1 s. The 7 days of his use start now (count + hash of the tables, 25 Dec).

### The old tab's worker, 19 Dec: the newest page's worker holds the store
**Built** (`packages/app/src/device/hold.ts`, `worker.ts`, `start.ts`; DT-60): a worker takes the
origin's Web Lock `lifeos.store` by stealing it, then opens PGlite only once the store's state
file's handle can be taken and given back (PGlite opens it first, closes it last), 10 s at most,
else `failed`. A worker whose lock was stolen answers every ask `off`, lets its asks end, its send
3 s at most, closes PGlite and says `off`; on `failed` or `off` the page ends its worker, answers
every waiting ask `off` (before: it waited for ever) and takes the server's way until loaded
again; Oggi's box is the server's at once (`water-local.ts`). **Seen in headless Chromium**
(`LIFEOS/review/2026-12-19/old-tab/run.json`, the built worker over a static server, no account):
two tabs — the first says `off` and the second's store opens (885 ms); three tabs — each older one
says `off`, the newest opens. **The case it cannot fix:** a tab still running a worker built
before this (no lock, never lets go): the new worker gives up after 10 s with `failed: store held
after 10000 ms: NoModificationAllowedError` (seen), its page takes the server's way, the old tab
keeps its store until it is closed; so once, at the deploy of this change. **Decided by Claude
(yc; each with its undo `git revert` of the commit):** (1) the lock and a probe of the files, not a
BroadcastChannel handshake: the stolen lock is the «let go» word, the free file the «gone» one, and
the probe also covers a holder with no lock; (2) the newest page wins, an older tab stays on the
server's way until reloaded (a tab shown again taking it back would reopen the store, ≈ 1–5 s, at
each switch); (3) 10 s to wait for the files, 3 s for a send under way (a send cut short is sent
again by the next worker, stored once). **Not seen:** the signed-in app with two tabs, his S22.

## Stop
**Stop A:** passed (above). Before: his letters on Q-585…Q-588. Slices 2 and 3 build without them. **Stop B** is a measure,
not a photo (no look changes): the tap timed on his S22 against Q-587's line, the box pixel-equal to
today's, the 7 days' count. The path stops there if either fails (Q-571 (a)).
