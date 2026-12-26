# ADR-0066: A page sends the phone only the pieces it lacks, by their marks

**Status:** superseded by ADR-0070 (13 Dec; its code leaves at step 10 of the rethink's path) — accepted 13 Dec («yc» on Q-497 (b))
**Date:** 2026-12-13

## Context
On 12 Dec (W-185) the user asked for proof that the app's speed is at its floor, «su tutte le
aggiunte, su tutte le modifiche». Measured on his export, a production build over HTTP: one tap
on Oggi answered 733 KB and about 350 ms of server work, while 4–77 KB of it had changed; 507 KB
was the add's list of 225 things, the same at every tap. 106 of the 118 server actions end in
`revalidatePath`, so each makes the server compute and send again the whole page he is on.
The invariants in play: totals are computed on read, never stored; no user data is cached on the
device (DT-60); the add opens with no wait (Q-265 (a)).

## Options considered
### A. The add's list leaves a tap's answer
- Pros: small; 733 → about 226 KB a tap.
- Cons: one special case; the other 226 KB are still sent whole at every tap.
### B. Pieces with marks: the phone gets only what it lacks
- Pros: one mechanism for every list and every action; no action says what it touches (the
  server computes the page and compares marks), so nothing can stay old on the screen; it is
  W-183's method (`core/db/conditional.ts`) one level up.
- Cons: a memory on the phone and a cookie to keep true; the pieces drawn on the server (the
  day's card, the week, the app's frame) must become data before they can be left out.
### C. B, and the phone computes the change first
- Pros: no wait felt at all.
- Cons: the engines and their inputs on the phone (more script than Oggi's 1,4 MB), every number
  computed in two places that must agree.

## Decision
**B.** A list a page hands to the phone travels as `Held<T>` (`core/held.ts`): its mark (the md5
of its pieces' marks) and, only when the phone lacks them, the pieces. The phone keeps what came
in the page's memory (`packages/kit/src/held.ts`, `useHeld`) and says which lists it holds in the
cookie `held` (marks only). The server (`app/_server/held.ts`) leaves out what is held, and only
for a request of the app's own script: a page load is always answered whole, so a phone that
lacks a piece loads the page again and has it. `revalidatePath` stays in every action: the
server still decides what the page is; only the bytes of what the phone holds are not sent.
C is decided after B is timed on his phone (Q-306 (a)), only if a wait is still felt.
**Tripwire:** a reload seen in use because a mark was not held (two tabs, a list that left the
memory) more than rarely; or Vercel's servers forgetting the pieces so often that a changed list
goes whole (the server's memory of pieces is per process).

## Consequences
- A tap's answer no longer carries a held list; a list changed in one piece costs that piece.
- A new client piece that takes a big list takes it as `Held<T>` and reads it with `useHeld`.
- **Update, 26 Dec (W-250):** a piece over 1.000 characters that changed goes as its difference
  from its own older self the phone holds (`Change`), and a list's marks as a held list's with one
  stretch replaced. The server keeps the big pieces it sent, 8 million characters at most a
  process; one it forgot goes whole. A page load is as before. Undo: revert that commit alone.
- The server's 350 ms do not move: W-185's next cut (a piece not computed again when nothing it
  reads was written) is its own step, on the same marks.
- Undo: revert the slice's commit; nothing is stored, no migration.

## What I learned
<for the user to write>
