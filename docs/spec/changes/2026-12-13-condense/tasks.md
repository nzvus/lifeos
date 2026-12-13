# Tasks — 2026-12-13-condense

**Order:** `core` first (ADR-0069 keeps it under every option), then the web's actions, the
comments, the kit's CSS last (after ADR-0069's trials 1 and 2). Every slice: its ledger rows
before and after, the proof of equal (floors.md 5), tests citing the ID, docs touched.

0. [x] The baseline counted (13 Dec; BACKLOG W-187 «Counted 13 Dec», «The study», «The local
   app's ground»; scripts in `LIFEOS/review/2026-12-13/refactor/`).
1. [ ] The ledger (DT-65): `scripts/condense.py` and `scripts/condense.json`, run by `check.py`;
   its counts are the refactor scripts' own, moved into the repo; a test of the script on a made-up
   tree. No app code.
2. [ ] The pairs table of `core`, whole (W-122 «a study per pair»): every exported write (the 30
   `set…`, the `create`, `add`, `remove`, `save`, `log` families — listed by `pairs.py`) against
   `act`: what it writes, how it checks, its undo, its callers, whether it is one verb's input.
   **Stop A on the table.**
3. [ ] One write door (PAT-24), a voce first: `core/entries/write.ts`'s setters as verbs; the old
   functions call the door until their callers move, then go. Proof of equal on his export.
4. [ ] The same for a cibo (`core/food/edit.ts`), a sessione (`core/training/write.ts`), a plan.
5. [ ] The registry holds the branches (PAT-90's baseline to 0): the 115 compares, file by file,
   `features/day/present.ts` (31) first.
6. [ ] The web's actions as one binding over the verbs (117 → a table); the floors' rows move.
7. [ ] The comments (Q-516 (a)): the trial on five real tasks, with and without the cut; then
   the cut and its lint rule, only if the trial shows no loss.
8. [ ] The kit's CSS: a piece's look with the piece (rule 07; 833 place rules), pixel-compared on
   every gallery photo. After ADR-0069's trials 1 and 2.
9. [ ] Archive: the delta into the spec, the retro.
