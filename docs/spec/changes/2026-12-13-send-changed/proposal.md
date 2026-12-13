# Change 2026-12-13-send-changed — a page sends the phone only what it lacks (macro session 5)

**Status:** being built (Q-497 (b), his «yc» 13 Dec; ADR-0066). Slice 1 built 13 Dec.
**Zoom:** Z5 (a data rule, `domains/data.md` DT-62); no look, no word, no pattern changes.
**ORCA cells:** none — no object, relation, action or attribute changes; what travels changes.
**Premises checked:** «a tap sends the whole page» — the answers of five actions split by piece
on his export of 12 Dec (BACKLOG W-185, second measure; `LIFEOS/review/2026-12-13/speed/diff.py`);
«the list comes with the page» — `readDayDock` in `app/(app)/oggi/dock-data.ts` (Q-265 (a)),
opened; «only the add reads the list» — grep of `AddThings`: `DayDock.tsx`, `DayView.tsx`, no
other place; «a page cannot see Next's own headers» — a build that read `next-action` sent the
whole list (measured 13 Dec, 749 KB), `server/async-storage/request-store.js` hides them.
**Why:** W-185 (his 12 Dec: «sei in grado di dimostrarmi che la velocità a cui sei raggiunto è
veramente quella minima? Secondo me no. E poi su tutto quanto, su tutti i caricamenti possibili,
su tutte le aggiunte, su tutte le modifiche, su tutto?»); Q-497 (b), his «yc» of 13 Dec.
**Reading list (read before each slice):** BACKLOG W-185 (two tables and the measures of 13
Dec), W-183 (the method), Q-497 under «Done»; ADR-0066; `core/db/conditional.ts`, `core/held.ts`,
`packages/kit/src/held.ts`, `app/_server/held.ts`; `app/(app)/oggi/day-page.tsx`,
`features/day/DayView.tsx`; Q-265 (a), PAT-60, DT-60, PRD-31, PRD-55; memories
client-component-props, pixel-compare-before-after, read-on-open-stamp.

## What
A list a page hands to the phone travels as its mark and, only when the phone lacks them, its
pieces (ADR-0066). The phone keeps what came in the page's memory and says which lists it holds
in a cookie of marks; the server leaves out what is held, only in answer to a request of the
app's own script. Every action still ends in `revalidatePath`: the server decides what the page
is, the bytes of what the phone holds are not sent.

## Decided by Claude while building (each with its undo: revert slice 1's commit)
- **The whole-page refresh stays; the held bytes are left out of it.** Q-497 (b) said an action
  would answer the changed pieces itself; leaving them out of the page's own answer gives the
  same bytes with no action changed, and a page seen before still shows the change (the risk
  Q-497 named is gone).
- **The phone says what it holds in a cookie, `held`: 12-character marks, 16 lists at most.** A
  tap's request carries nothing else of the page. Marks only, no data (DT-60).
- **A page load is told from a script's request by the browser's `Sec-Fetch-Dest`.** Next hides
  its own headers from a page. With no such header the answer is whole.
- **A phone that lacks a piece loads the page again.** A page load is always whole, so it cannot
  loop. Seen in the browser test: a second tab that took the cookie did not need it (the server
  sent the pieces that differed), and the first tab said again what it holds at its next draw.

## Decided by Claude while building task 5 (13 Dec; undo: revert slice 5a's commit)
- **What a piece read is recorded by the read layer, not declared by hand** (`conditional.ts`
  `seen`): no list of tables per piece to keep true; a piece falls exactly when an answer it
  read changed. Weighed against a page kept whole by the write position: that helps a page
  opened again, never a tap (a tap writes).
- **A piece's other inputs are its arguments, keyed by value** (`keyOf`): a function among
  them means «not kept». The clock is never read inside a kept piece (each one's imports were
  searched for `new Date()`, `Date.now()`, a random number, `process.env`, `fetch`, React's
  `cache`: `LIFEOS/review/2026-12-13/speed/closure.py`).
- **At most 32 values kept per database, in the server's memory**, the least used leave first.

## Decided by Claude while building task 5b (13 Dec; undo: revert slice 5b's commit)
- **A big input's key is taken once per object** (kept.ts P3, `keyed`): the same list of cibi
  went through md5 once for each piece it was given to. It holds while no one changes an input
  after a piece took it; under `verify` every input is keyed again and a change throws.
- **The local time of an instant is kept in `localParts` itself**, 20.000 instants a zone at
  most: a pure function, so every page gains, not only a kept piece.
- **The guard's count of Oggi's kept pieces went 2 → 6** (`reads.db.test.ts`): the one line of
  a test this slice changed; the count is what the slice raises.

## Not in this change
The phone computing a change itself (Q-497 (c): after this is timed on his phone, Q-306 (a));
Andamento and the other old pages (PRD-55).

## Stop
No stop A: no object or pattern changes. Stop B is a measure, not a photo: each slice's table of
bytes and ms before and after on his export, and the screen compared with the one before.
