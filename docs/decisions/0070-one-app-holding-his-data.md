# ADR-0070: One app holds his data on the device, in the browser and on the phone; one route syncs it

**Status:** accepted (the user, 13 Dec: «yc» on Q-533 (a); change `2026-12-13-rethink`, stop C)
**Date:** 2026-12-13
**Replaces, when accepted:** ADR-0019 (an installed web app, online first), ADR-0066 (a page sends
only the pieces the phone lacks), ADR-0069's «the web stays drawn by the server» (its option A for
the phone stays: Capacitor, PGlite on OPFS in a worker), DT-60, DT-62.

## Context
His W-187 asked for an app «molto più responsiva e veloce», on the phone and in the browser, over
the same code; W-190 for the whole project thought again. Phase 2 of the rethink weighed three
designs and he took design 2 (Q-521 (a), 13 Dec). Measured: a tap today costs about 350 ms of server
work and answers a whole page (ADR-0066); a write in PGlite on OPFS in a worker on his S22 costs
5,7 ms, a start 0,74–0,97 s, 0 rows lost in 12 hard kills, the store kept across an emptied cache, an
update and a restart (ADR-0069 trials 1 and 2). The web shell is 35 server pages and 117 actions
(3.242 lines); 35 pages would be written twice if the phone got its own client pages beside them.
The invariants stay: logged data is never lost (a dump outside Neon, a drilled restore), isolation
per user at `core`'s data boundary, totals computed on read, no budget (Vercel Hobby, Neon free).

## Options considered
### A. One client app holding his data (design 2)
- `packages/app` runs `core` on PGlite (OPFS, in a worker) in both shells — the browser and
  Capacitor. Every verb writes on the device and adds its command to an outbox in the same
  transaction; one server route replays the commands through the same `core` door on Neon (a
  device + command id makes a repeat harmless) and answers what changed since the device's mark.
- Pros: a tap is a local write and a redraw (the bound of a tap); works without network; each page
  written once; the actions and held pieces go (about 3.950 lines); Neon is read only for
  changes, not for every page (W-182's transfer).
- Cons: the desktop browser's OPFS not tried yet; a new device loads his data once (4,9 s on the
  phone); a browser's storage cleared before its outbox left loses those writes; two databases
  must stay equal — proven only by a random-input test.
### B. The server draws the pages, cleaned inside (design 1)
- Pros: least risk; nothing changes how data moves.
- Cons: a tap stays about 350 ms of server work; the phone app writes its 35 pages a second time.
### C. As A, and the commands are kept for ever as the truth (design 3)
- Pros: a full history; merges by replay.
- Cons: his tables become projections: the export, the dump and the restore drill redone; one
  person with one phone does not need the history (the outbox is the log until the server has it).

## Decision
**A.** It is the only one that reaches the bound of a tap (one local write and a redraw), and it is
ADR-0069's own consequences taken to the end: a screen is a pure piece, every action a `core` verb
both shells bind. The server stays the copy of record, dumped daily (ADR-0003).
Built by the path of the rethink's proposal «Phase 3's hands»: the doors in `core` first (steps
3–5), then the app and its sync (step 6), then one place at a time (steps 7–9), the server reduced
to auth, sync, health and tempi last (step 10).
**Before step 6 builds on it:** OPFS in a worker in his desktop Chrome meets ADR-0069's pass lines
(a start ≤ 1 s, a write ≤ 50 ms, 0 saved rows lost, 0 failed opens), and the sync's random-input
test gives equal databases under losses, repeats and reorders.
The desktop half **passed 13 Dec** (step 0; BACKLOG W-187 «Step 0»): a start 208–244 ms, a write
1 ms, 0 rows lost and 0 failed opens in 12 hard kills, in Chrome 159.
**Tripwire:** a write he made is not on the server a day later, once; or the desktop trial fails
→ the browser stays drawn by the server (B for the web, A for the phone), decided again.

## Consequences
- `core` takes its database and owner as arguments (it does), every write is a verb with its undo
  and its command (step 4), an insert may be given its id (the ids are random uuids already).
- New: `packages/app`, the worker, the outbox table, the sync route, the first load, a contract
  test run on both databases, a lint rule keeping `next` out of `core`, the kit and the app.
- Goes, step 10: the 117 actions, 103 `revalidatePath`, `core/held.ts`, kit `held.ts`,
  `core/db/conditional.ts`, `store.ts`, `_server/held.ts`, `reads-store.ts`. `core/db/kept.ts` (DT-63)
  moves to the device with `core`: the computing is the phone's now; step 7 times it on his S22.
- With the pieces above about 3.950 lines go (action files 3.075 + 876), and the phone and the browser
  have one way to write: the door.
- DT-60 becomes «his data lives on each device he uses and on the server; the server's is the copy
  of record»; DT-62 goes; DT-64 (the timings) stays.
- Undo: before step 6, write another letter on Q-533; after, revert the steps one by one (git); no
  data moves until step 8's migration.

## Amended 18 Dec: the outbox carries rows, not commands (Q-570 (a), his «yc»)
The review of 17 Dec (finding 3) counted that a command run again does not give the same rows: of 59
inserts through the Writer 11 take the id the command carries, the others get it from the database, and
`created_at`/`updated_at` come from each database's clock. So option A's «one server route replays the
commands through the same `core` door» is replaced: every verb writes on the device and adds **the rows
it changed, as the door recorded them (before and after)**, to the outbox in the same transaction; the
route stores those rows on Neon after checking each is the owner's (a device + change id makes a repeat
harmless) and answers what changed since the device's mark. The two databases are then equal by
construction — the same ids, the same dates — and the random-input test (losses, repeats, reorders)
still holds it.
- Loses: the server no longer checks a write's rules a second time; it checks the owner. One person,
  his own data.
- Spared: 48 inserts and the two date columns changed so that a command could carry them (option b).
- Not decided here: the `command` each verb still answers (0 readers, finding 7) stays until step 6
  says whether anything reads it.
- Undo: before step 6 builds on it, «Q-570 b» and `git revert` of this section.

## Amended 24 Dec: what two devices wrote on one thing is joined on the device (Q-647 (a))
The rows travelled whole and the later arrival at the server won: a line added to one pasto on two
devices, or a pasto taken away on one and changed on the other, was refused by the schema and
stopped the sync (3 findings of 22 Dec). The user's answer: «the changed pasto stays: nothing you
wrote is lost, you delete it again if you want. When both devices add an ingredient, both stay.»
- **The server stores a batch only from a device that has seen every change before it.** Else it
  stores nothing and answers `behind` with the changes; the device takes its own unsent writes back,
  applies the others', puts its own on top (`core/sync/rebase.ts`) and sends again at once. Each join
  is made in one place, with both sides known; the server stays a store of rows.
- **The joins:** one row changed on both: what this device changed of it, field by field for an
  entry, a line, the settings and a ciclo's day, whole for any other row; taken away on one and
  changed on the other: it stays, with the change; a line added on both: both, this device's last; a
  pasto saved in the Elenco under one name on both: the one already there.
- **A thing repeated on both (26 Dec, PL-44):** the same thing at the same hour or part is one repeat,
  the one there, on the days of both; of one name but another hour or other foods, both stay, this
  device's with a number. Before, it was set aside with the note on its entry.
- **A saved pasto no entry names any more (27 Dec):** the one there when they hold the same, else beside it with a
  number. **One day of a repeat written on both (27 Dec, PL-40):** the entry there; one only filled by the repeat and
  untouched gives way to what this device did. Before, both were set aside.
- **What no rule joins** (a cibo of one name made on both): set aside
  alone since 25 Dec (below); until then it stopped the device, its outbox whole (Q-594 (a)).
- An «Annulla» kept from before a join answers «not undone» when the join changed its rows.
- No migration. A device from before (no `joins` in its body) is served as it was.
- Undo: `git revert` of the commit; the device's outbox and mark keep their form.

## Amended 25 Dec: a change refused is set aside alone, the others are sent (Q-683 (a))
A refusal stopped all the device sends, on the premise that the user can mend the clash (Q-594 (a)).
A drink undone on one device and changed on the other cannot be mended by anyone (devices-8, the
audit of 24 Dec). The user's answer: «the phone sets that one change aside, keeps it, and sends the
rest». It goes over Q-594 (a) on this point.
- **What goes aside:** a change the server refuses by its id, or that the join finds no rule for; and
  a change of a drink whose add was undone elsewhere (the drink stays undone: a pasto comes back
  whole, Q-647 (a), a drink does not). With it go the later unsent changes on the same rows, or on a
  thing it made: they cannot be sent without it.
- **Where:** `device.aside`, a table of the device only: the change's rows, its owner, why, when. A
  `reset`, a first load and another's sign-in leave it. The device's rows go back to the server's in
  the same transaction, so the device is still the server's rows and its outbox.
- **The others** are sent in the same sync. The writes a join puts again are as many changes as share
  nothing (`core/sync/apart.ts`), no longer one: a refusal of one never takes the rest.
- **Said once**, by the kit's toast; the state holds how many are aside. No screen shows them yet.
- **Still stopped, the outbox whole:** a refusal that names no change, another person signed in, an
  answer the device cannot take.
- No migration. Undo: `git revert` of the commits; what is aside stays in the device's table.

- **A send that lands late** (25 Dec), after its writes were joined under new ids, is answered
  `behind` and not stored: the server looks for another place's change after the mark the batch was
  made on, not after the last one it read (`core/sync/batch.ts` `sync`).

## Amended 25 Dec: what the device's Oggi lacked beside the server's (W-237)
- **The weather** is the network's: the device's day is drawn first, then the tile, in a room kept
  for it. It asks `/api/meteo`, the server's own function; each day's last answer is kept on the
  device under its day and city, so with no network a day has its own weather or none.
- **What waits to be sent** is a sign on Oggi's head, the «Dati» icon beside the gear, with no
  sentence: only what is left after a send had its chance (`app/device/waits.ts`).
- **Every act of Oggi is taken by the device**, a finished session's sets too, but one: a session is
  started by the server (`/api/palestra`), because it is trained on the gym's page, which is the
  server's. A route and not the action: the kept page may be of an older build, and an action's
  name changes with each build. With no network the add does not offer it.
- No migration. Undo: `git revert` of the commits.

## Amended 25 Dec: what Oggi reads is kept beside the store, for the next start (W-237)
The user, 24 Dec: «ci mette 30 anni ad avviarsi l'app, andare su oggi è troppo lenta». A start
opened the database, then asked it the day's selects, and only then drew.
- **Kept:** the rows the selects of today's and tomorrow's Oggi answered, in one file of the
  device (`packages/app/src/device/answers.ts`), written a moment after the last write. A start
  computes the day from them at the page's own minute, draws it, and opens the database behind.
- **Not the day already drawn:** it says the minute («adesso», the score, the energy up to now), so
  one kept for an hour would show a wrong number first. Rows are wrong only after a write.
- **Never older than the device's rows:** the file is emptied, on the disk, before a write that may
  change one of its answers is sent. A kill at any moment leaves it true or empty; empty, the start
  is the old one. The worker holds the file for as long as it holds the store.
- **Thrown away** when the migrations, the device's own tables, the engine or the file's form
  change. A build that changes only our code keeps it: a select it changed is not found and waits
  for the database.
- **A write tapped before the database is open** waits for it, and what is asked after waits behind.
- **The worker starts above the stylesheets:** a script waits for every stylesheet before it, so
  `sw.js` keeps the page with a copy of the first script at its top; the one in its place then does
  nothing.
- After each open every kept answer is asked again once, for a build from before this file; one that
  differs draws the day again.
- **Measured** on made-up data, the page's thread 4 times slower (the worker and the server not), no
  network time: painted at 787 → 484 ms. An awake server's page is still faster, 258 ms: it is
  painted before the app's scripts run, the device's only after them. That is the next cut.
- No migration, nothing on the server. Undo: `git revert` of the commit; the file stays, unread.

## Amended 25 Dec: Oggi is on screen before the app's scripts (W-237)
The measure above left one cut: the server's page is painted from its HTML, the device's only once
the scripts have run. Two designs were weighed. The worker makes the HTML at the start: its first
answer is heard at about 320 ms, so it cannot be under the server's. The HTML is made before: tried
by hand, the day's text painted at about 204 ms against 252 to 272 of an awake server.
- **Drawn ahead:** a moment after the rows are kept, the worker draws Oggi for the next 26 hours
  with the page's own pieces (`oggi/day-html.tsx`) and keeps the HTML beside the store
  (`packages/app/src/device/painted.ts`). The service worker puts the one of this minute in the page.
- **Never a wrong word:** a day changes little with the minute. Each drawing holds for a stretch in
  which the tree is the same; what differs in it (the time now, a score) keeps its place, unseen,
  till the live day says it. In the minutes around a change, and past the 26 hours, the start is
  the one before this.
- **Never older than the rows:** emptied on the disk before a write is sent, as the kept rows.
- **The page checks before it is seen:** its own clock, its levels left open, the diary not shut,
  Chrome's own window. Any doubt: the page waits as before.
- **The hand-over:** the live day takes its place in one step of React, so nothing moves.
- **A tap meanwhile** is noted and done on the live day, on the piece of the same name, the
  same in order among those, else dropped. Since 2 Jan its note, as a write's not answered yet, is in
  IndexedDB beside `localStorage` (`app/device/notes.ts`): on the disk in 2 ms, done once, the whole
  browser killed too (W-237 (8)).
- **Measured** (25 Dec, made-up data, the page's CPU at a quarter, no network time, seven turns
  each, alone): the day's text is on screen at 216 ms (196 to 236), a server awake 256 (240 to
  284); the live day takes over at 341. Without a drawing (just after a write) about 530.
- **It costs** a file of 0,75 MB (packed about a quarter) kept with each build, and the worker's time
  after a write: about 50 drawings, one at a time, a tap goes between two.
- No migration, nothing on the server. Undo: `git revert` of the commit; the file stays, unread.

## Amended 25 Dec: turned off, what waits is still sent (W-237, the trial)
`?locale=no` ended the device's worker with its outbox in the store: a change made with no network
was neither sent nor said, unless the level was turned on again.
- **A mark of its own** (`lifeos.locale.leaving`), set by the off link: while it stands, each load of
  a signed-in page starts the worker for the send alone (`app/device/leave.ts`), the level off for
  every page. It goes only when the server has answered and nothing waits; at no network, nobody
  signed in or another, a refusal, the store held, the page closed, it stays, and so do the rows.
  The store is never removed. A device with no store starts nothing.
- **The server restored meanwhile:** its rows win and nothing old is sent (Q-590 (a)); what the
  device had still to send is set aside with the load, kept and said, as a refusal is (Q-683 (a)).
- **The count kept beside the store** (`lifeos.locale.waits`): when the store does not open, or the
  server takes nothing, a page says how many wait here, so they are not written twice; when the
  store is gone (Chrome's data cleared), that they are lost, never «all sent».
- **A worker that never begins:** asked for as Chrome changes the service worker (the off link does,
  so may a deploy), its script does not come and no error is told. It says «begun» first of all;
  with no word in 8 seconds another is started to send, or Oggi goes to the server's page.
- **Said once** by the kit's toast: all sent, how many wait, how many were not accepted. What went
  after the server's page was drawn is on it at once: that page is asked again.
- **On again:** the same store; its day waits for the server's word on who is signed in, since with
  the level off no sign-in was told to the device.
- **The link's word acts once** and leaves the address, so a tab opened again on it turns nothing.
- **Chrome alone:** the app installed from Chrome shares its storage and its service worker. In its
  window the level is off, the switch, the mark and the kept files untouched; the kept page goes to
  the server's.
- No migration. Undo: `git revert` of the commits; the mark stays, unread.
- **The change of worker is seen to its end** (2 Jan 2027): `/sw.js` asks for the place of `?oggi` as it
  installs, and the page looks until it has it (`device/tend.ts` `register`). Left waiting, it
  took the place at the next page load, and that load was never answered. A file the page asks for
  as Chrome stops the old worker starts it again, and asking again does nothing (seen in Chrome with
  no debugger: free only after 31 s): after half a second the same file is registered at another
  address, `/sw.js?1` or `/sw.js?oggi&1`, a new worker whose own asking counts.

## What I learned
<!-- developer: write 1–3 sentences in your own words -->
