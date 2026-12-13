# Change 2026-12-13-condense — the same app in half the code, one door per job (macro session 8)

**Status:** **paused 13 Dec at task 2 by his W-190**: the whole project is thought again first, in change `2026-12-13-rethink`, which takes in this plan. Was: proposed 13 Dec — stop A: his word on this plan (CLAUDE.md rule 3: no large
multi-file change without an approved plan). Task 1 (the ledger, a script and no app code) is
built before it.
**Zoom:** Z3 (`patterns.md` PAT-24: every write is a verb) and Z5 (`domains/data.md` DT-65: the
ledger); no look, no word, no screen changes — a refactor is proven equal, never seen.
**ORCA cells:** none — no object, relation, action or attribute changes; where each is written does.
**Premises checked:** «half is not in the dead code» — counted 13 Dec, BACKLOG W-187 «Counted 13
Dec» (`LIFEOS/review/2026-12-13/refactor/measure.py`, `more.py`, `css.py`, `names.py`;
`scripts/inventory.mjs`); «`core` writes through many hands» — `pairs.py` there, and opened:
`src/core/verbs/index.ts` (`act`, line 85: the one door PAT-24 names, for catalog things only),
`src/core/entries/write.ts` (795 lines, 18 exported writes of its own), `src/core/food/edit.ts`
(606), `src/core/training/write.ts` (763); «a compare with a kind's name is already a lint breach
with a baseline» — `patterns.md` PAT-90, `eslint/type-keys.json`; «every shell keeps `core`» —
ADR-0069 and `ties.py` (`next` in 0 files of `core`); «the outbox carries commands» — ADR-0069
option A.
**Why:** W-122 (his 5 Dec: «Fai in modo che il progetto abbia la metà del codice, ma funzioni
tutto allo stesso modo e senza difetti»), W-178 (12 Dec: «il codice va generalizzato e
semplificato e reso più intelligente e smart, fatto un refactoring in generale di tutto il
progetto»), W-184 (12 Dec: «Dimostrare che tutto sia generalizzato e astratto e ben messo nei
folder… anche nelle estensioni»), W-187 (13 Dec: «condensare, condensare, condensare… Unificare
tutto, uniformare tutto»); Q-514 (a), Q-516 (a), Q-517 (a), his «yc» of 13 Dec.
**Reading list (read before each slice):** BACKLOG W-122, W-178, W-184, W-187 (its four «13
Dec» blocks); `.claude/rules/floors.md`; ADR-0069, ADR-0002, ADR-0057; PAT-24, PAT-90, PRD-53,
PAT-108; `scripts/inventory.mjs`, `scripts/replaced.json`, `scripts/floors.py`; the reports in
`LIFEOS/review/2026-12-13/refactor/reports/`; memories rule-01, rule-07, pixel-compare-before-after,
scripted-edits-assert, delete-needs-coverage-count.

## What
**The target is his: half.** 116.416 lines of code and CSS on 13 Dec (tests apart, never edited:
floors.md 5) → 58.208. No bound exists for lines, so no floor is claimed (floors.md 6): the
target is held by a ledger of counts that only shrink, each with its next cut.

**Deleting cannot reach it** (not current 13,8 %, copies ≤ 8 %, comments 12,2 %, repeated CSS
6.034 lines: 38 % if all four went whole). It comes from **one door per job**, in this order —
`core` first, kept by every option of ADR-0069:

1. **One write door.** PAT-24 gave every catalog verb one function, `act`. Beside it `core` still
   writes by hand: 195 insert, update and delete statements in 17 folders, 30 `set…` functions
   (10 on a voce, 9 on a cibo, 5 on a plan), three write files that repeat themselves
   (`training/write.ts` 108 look-alike lines, `food/edit.ts` 79, `entries/write.ts` 73). Every
   write becomes a verb: a name, a typed input checked against the registry, its exact undo. The
   same verb is what the web's action and the phone's shell both bind, and what the phone's
   outbox carries (ADR-0069): the 117 server actions become one binding and a table.
2. **The registry holds the branches.** 115 compares with a kind's or a type's name in 33 files
   (PAT-90's baseline) become fields of the registry, read by one engine.
3. **Comments say only what the code cannot** — Q-516 (a): a trial on five real tasks first.
4. **The kit's CSS:** a piece's look lives with the piece; 833 of 2.484 rules style a piece by
   its place (rule 07). Kept under ADR-0069 A; after its two trials on his phone.

**Each cut is proven equal** (floors.md 5): no test edited, skipped or deleted; every test run
through the old path and the new and compared; a random-input test; before and after on his
export by one script, kept in `LIFEOS/review/`; a guard in CI then holds the number.

## Task 2 — the pairs table of `core` (13 Dec)
**Rests on:** `LIFEOS/review/2026-12-13/refactor/writes.mjs` (TypeScript's parser over `src/core`, tests,
generated files and `test-*` helpers apart; a write = an `insert`, `update` or `delete` on one of the
schema's 31 tables, directly or through another `core` function), its output `pairs-table.md` (one row
per write: tables, checks, undo, shape, calls, callers) and `pairs.json`; the 117 server actions counted
in `src/app` (`"use server"` files).

- **103 exported functions write**: 71 with a statement of their own, 32 only through another.
  All but 2 take the owner (the two export loaders, `convert/load.ts`, take a user id).
- **Undo in `core`: 1 of 103** (`act`'s own) plus 4 by an inverse name (`trashEntry`↔`restoreEntry`,
  `addEntryLine`↔`removeEntryLine`); the other 98 give none. The «Annulla» the screens show is built
  again by hand in the actions: at least 26 of the 117 say so in their doc (Oggi's `actions.ts`, 629
  lines, answers «the value it had» field by field).
- **65 of 103 already have a verb's shape** (`db, owner, id?, one input`); 6 are inside `act`.
- **5 are called by nothing but tests**: `linkEntryItem`, `moveEntry`, `setUserKindArchived`,
  `saveDayToStep`, `reorderExercises`.
- **By what they write, five doors** (a proposal for stop A):

| Door | Writes | Today |
|---|---|---|
| a voce (entries, their lines and values) | 39 | 10 `setEntry…`, the gym's 9, 4 logs, money, the plan's day |
| a catalog thing (items, values, parts, prices, cycles) | 39 | `act` has 6 of them; food 25, plans, the gym's exercises |
| a setting | 9 | one `save…` per setting, 3 through `savePref` |
| a day's decision | 7 | the cycle's skip, override, time; the week's targets; the day closed |
| a serie | 4 | `saveSet`, `changeSet`, `removeSet`, `changeSide` |

**His W-189 (extensibility, the Piano and Andamento):** the five are storages under one door, `act`, keyed by the registry (Q-520 (a)), and the reads get the same table before Andamento (task 2b). Each door is `act`'s shape: a name, a typed input checked against the registry, the owner, **its exact
undo returned**. The export loaders stay outside (no owner, a tool).

## Not in this change
The local shell, the outbox and the phone's database (their own change, after ADR-0069's trials);
the Piano and Andamento (sessions 10, 11: built on the condensed base, Q-514 (a)); any look.

## Stop
**A:** his word on this plan, and on the pairs table of task 2 when it is whole. **B:** none — no
screen changes; each slice's PR says its numbers before and after and its proof of equal.
