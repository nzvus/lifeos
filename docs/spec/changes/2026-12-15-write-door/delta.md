# Delta — 2026-12-15-write-door

## MODIFIED

- **PAT-24** (patterns.md; Z2, no ORCA cell): adds «Every write of `core` is a verb run by the one
  door, `run(db, owner, verb, input, { id })` in `core/verbs/door.ts`: its input parsed by the
  verb's schema (refused `invalid`), one transaction, the rows written only through the door's
  `Writer` (scoped by `ownedBy`), the answer carrying its value, its command (`{ verb, input, id }`,
  the outbox's row from step 6) and the rows it changed, before and after. «Annulla» is one undo for every
  verb (Q-544 (a), his «yc» 15 Dec): `revert` puts those rows back, last change first, refused when one changed
  since; no inverse per verb, merge included (still confirmed first, PAT-73).» WHEN a function of `core` writes
  a row THEN it does so as a verb through the door; `condense.py`'s «writes in core outside the
  door» is 0.
