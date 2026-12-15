# Delta — 2026-12-15-write-door

## MODIFIED

- **PRD-55** (product.md; Z2, no ORCA cell; Q-551 (a), his «come dici tu» 15 Dec): «Only Today, Come judge and Library are
  current» becomes «Only Today, Come judge, Library and the gym session (`/corpo/sessione`, change
  `2026-12-04-gym`) are current; the gym's save page stays old until redone (his «tieni conto che è
  vecchio»)». The rest of PRD-55 unchanged. WHEN work touches the gym session THEN it is a current
  page's work (its approved looks, the floors), not an obsolete page's patch.

- **PAT-24** (patterns.md; Z2, no ORCA cell): adds «Every write of `core` is a verb run by the one
  door, `run(db, owner, verb, input, { id })` in `core/verbs/door.ts`: its input parsed by the
  verb's schema (refused `invalid`), one transaction, the rows written only through the door's
  `Writer` (scoped by `ownedBy`), the answer carrying its value, its command (`{ verb, input, id }`,
  the outbox's row from step 6) and the rows it changed, before and after. «Annulla» is one undo for every
  verb (Q-544 (a), his «yc» 15 Dec): `revert` puts those rows back, last change first, refused when one changed
  since; no inverse per verb, merge included (still confirmed first, PAT-73).» WHEN a function of `core` writes
  a row THEN it does so as a verb through the door, the export loader apart (`account/load-file.ts`:
  it replaces the whole account, its undo the dump, ADR-0003); `condense.py`'s «writes in core
  outside the door» is 0 (22 on 15 Dec: the old Piano's `plans/`, deleted whole in the path's step
  8). The phone's timings (OBJ-87, DT-64) are a verb too (Q-552 (a)): their beacon's 4 statements
  against its bound of 2 are his choice (`floors.json` `route:/api/tempi`). **The door knows each type's actions** (the path's step 4, task 7): `core/verbs/table.ts`
  holds each type of the registry (and each keyless ORCA object) × each action — log, confirm,
  unconfirm, skip, change, startFrom, saveAs, toLibrary, merge, archive, restore, delete — with the
  door verbs that do it, read from the registry's declarations; WHEN a place draws a type's actions
  THEN it reads them there (steps 7–9); WHEN a verb is added THEN its row is (`table.test.ts`).
