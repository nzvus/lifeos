---
name: change
description: Change the lifeos spec through one folder, run as rounds of the method (ADR-0064) - triage (zoom, ORCA cells), propose (proposal, delta, tasks), apply (build the slices with tests citing IDs), archive (merge the delta into the spec). Use when a request of the user changes a pattern, type, word or rule, when he says "change" or "proposta", or when the backlog has an item to turn into work.
---

# Change (PRD-41, PAT-92, ADR-0064)

A change is one or more **rounds** of the method (`docs/decisions/0064-*`): Discover → Define
(**stop A**: his word on the ORCA rows and the conflicts) → Develop → Deliver (**stop B**: his word
on the photos). Every round covers every object in its scope — never one thing first.

One change per backlog item; one change a lane, three lanes at most: each lane's ground is written before it
starts, and two changes never share a spec page (W-243, 22 Dec; it answers Q-309 (a)); the spec (`docs/spec/` outside `changes/`) is edited only while one
is open (the `pre-edit` hook blocks it otherwise).

## 0. Triage (every request of his, before anything else)
1. His words go in at once: the open change's `proposal.md`, else `changes/BACKLOG.md` (PRD-43),
   placed and formalized as the `triage` skill says (the item whose outcome they serve, written again).
2. Name the **zoom** — the highest level it changes: Z1 purpose `product.md` · Z2 system
   `product.md` map + `model.md` layers · Z3 patterns `patterns.md` + `visual.md` · Z4 objects
   `docs/spec/orca/` · Z5 details `domains/`. A detail that contradicts a level above goes up.
3. Name the **ORCA cells**: which rows of `orca/objects`, `relationships`, `actions`,
   `attributes` it adds or changes (IDs, or «new OBJ …»).
4. Pick the steps: Z5 detail → Define + Deliver; a new attribute or action (Z4) → Define,
   Develop, Deliver; a new kind of thing → a full round at Z4; a new pattern or grammar → a round
   at Z3 or Z2, then down. A new object, pattern or zoom-level rule is his (CLAUDE.md rule 1).

## 1. Propose (Discover → Define → stop A)
1. Read `docs/spec/product.md`, `model.md`, `patterns.md`, the `orca/` tables and the `domains/`
   file touched. Discover: his words (backlog, proposals, `docs/archive/`), the app as it is
   (`map.md`, the photos), his data (his export) — a raw list, nothing decided.
2. Create `docs/spec/changes/YYYY-MM-DD-name/`:
   - `proposal.md`: **Zoom:**, **ORCA cells:** and **Premises checked:** (`check.py` fails
     without them),
     **Why** (his words, quoted, with date), **What**, **Not in this change**, **Stop** (stops A
     and B of each round).
   - `delta.md`: `## ADDED` / `## MODIFIED` / `## REMOVED`, each requirement with its ID
     (new IDs: next free number in its file) written WHEN / THEN; a MODIFIED one is rewritten
     whole, not as a diff; each row cites the ORCA cell (`OBJ-03`) or the zoom (`Z3`) it changes.
   - the ORCA rows themselves, in `orca/` (schema: `orca/README.md`), each with its Source —
     except `attributes.md` and `actions.md`: the code reads them and the view tests require them
     equal to it, so their rows stay in `delta.md` until the slice that builds them moves them
     (RULES_LOG 4 Dec: ATT-163…166 written unbuilt kept #481's `test` red three pushes).
   - `tasks.md`: numbered slices, each «tests citing IDs, docs touched».
3. Move the item under «Done» in `changes/BACKLOG.md` (date, where it went) if it came from there. Decide per pattern, never per
   screen (PRD-50): a new pattern, type or word is his call (PRD-51), ask before building.
4. **Premises checked** (27 and 28 Nov: Q-63, Q-76, «porzione»), written in the proposal before
   the stop: each «Build» line grepped in the code (is it built already?), each claim on his
   data counted on his newest export (memory check-premise-on-export) — a count read as a habit
   or a reason («he does X each day») also says where each value came from: typed by him, a
   preset, a default or a copy (11 Dec: Q-456's habits were his saved pasto's `defaults.stati`) —,
   each new word grepped in
   `product.md` §3 and `orca/attributes.md` for a near one, each claim on how something works
   today («as it is», «already», «like X does») opened at its function and cited by file (29
   Nov: «as it is» on the tragitto, `logTrip` unopened, the pick changed). Before a replay on his export, one
   total of a known day is compared with what the app shows (29 Nov: a riga's kcal is stored
   per 100, the replay summed it as the amount).
5. Name every conflict between his older and newer words. `python3 scripts/check.py`; **stop A**:
   his OK on the rows, the conflicts and a new proposal. A model or system step (Z1–Z2) is
   shown as a picture on one of his real days, blocks lettered for his answer, the tables
   second (memory model-as-picture; his 29 Nov: «una roba un po' più grafica»). **A screen he
   works with his hands** (the gym, adding, the dock) gets a study first (his 29 and 30 Nov,
   four refusals): his counts on the export, the standards (how the same job is done where it
   is done well), then the type's approved pieces photographed with what is added named —
   never a wireframe, never a build.

## 1b. Develop
What the objects in scope share: one card, one instrument, one action. Options with a
recommendation, at their zoom; go up a zoom when a unification changes a pattern or the system.

## 2. Apply (Deliver → stop B)
- One branch, one PR for the change (`--base main`); slices in `tasks.md` order, `[x]` when done.
- **A round is its own slice** (the gym's retro, 10 Dec: 20 rounds logged under one open task,
  two decided tasks never built and not seen): each round adds one numbered line to `tasks.md`,
  ticked in its build's commit; never a «Built …» note under an open slice. A change is «whole»
  only when no slice is open, or each open one is named in BACKLOG's table. `check.py` warns on
  an open slice holding three rounds' notes.
- **Before a slice's code, its `Places:` line in `tasks.md`** (2 Dec: Q-242 built in 3 of 5
  places; W-47 built from one round's photo, his later answers left out, old charts removed):
  (a) the grep of every place the pattern's data is drawn, each built or not; (b) every answer
  of his on the element after the approved round (grep its whole BACKLOG and proposal block);
  (c) every piece the slice takes off his screen and where it goes — one no photo showed him
  is a question first; (d) the floor rows it adds or moves, for a slice that adds or speeds a page
  or an action (`.claude/rules/floors.md` 4). `check.py` warns on a `[x]` slice without it (changes from 3 Dec).
- Every built requirement has a test whose name or comment cites its ID (`PAT-21`); `check.py`
  fails a «built» requirement without one (PRD-42).
- His new words while the change is open go into its `proposal.md` at once (PRD-43).
- Slices by layer, each reaching every place that shows the object (never one screen first).
- UI slices: the `verify` skill before pushing; **stop B**: his word on the photos, shown as
  `verify` step 6 says (never one crop alone).

## 3. Archive
1. Merge each delta item into its home file (the spec text replaces the old one; «Today:» lines
   updated; ✗ → ✓ in `patterns.md` for built kit pieces).
2. `git mv docs/spec/changes/<id> docs/spec/changes/archive/<id>`.
3. `python3 scripts/check.py` (fails an incomplete change), update the handoff, `retro` skill.
