# Change 2026-12-14-registry — the registry, one shape (the path's step 3)

**Status:** opened 14 Dec by «yc ap»; **plan only**: no code until step 2 is archived (its task 5
waits for his commands; one change built at a time, Q-309 (a)). Q-539 answered (a), his «yc» 14 Dec: a band's columns go in step 8's one migration.
**Zoom:** Z2 (the system's layers: the registry every place reads); no screen, no look.
**ORCA cells:** none change. The registry keeps matching `orca/objects` (`check.py`, «registry key
… has no OBJ row»): the same keys, one shape.

## Reading list (searched 14 Dec: `grep -rn "step 3\|registry"` in `docs/spec`, `docs/decisions`, BACKLOG, the rethink and condense archives; read whole unless said)
- `product.md`, `model.md`, `patterns.md` whole; ADR-0061 whole; the rethink's proposal «Phase 3's
  hands» and «the backlog through the path» (archive `2026-12-13-rethink`, lines 352–500); condense
  `tasks.md` whole (task 5 = this step).
- Code: `packages/core/src/kinds/kind.ts` (the `Kind` schema, whole), `catalog.ts` lines 1–100 (the
  `CatalogType` schema), `signals.ts` whole; `scripts/condense.py` (how the 115 are counted),
  `scripts/criteria.py`'s output; `db/schema/definitions.ts` (a value's columns).
- BACKLOG items whose **Left** names step 3: W-55, W-56 (a stima's values as bands), W-162 (a value
  judged on a standard: a band with its source), W-119 (4)(5) and W-159 (a slot for variants), and
  the item whose Left reads «the registry knows every field, an empty one «—»» (a cibo's every micro).
- Not read here: `orca/objects.md` (no row changes; `check.py` holds the link), `builtins.ts` and
  `catalog.ts` past line 100 (the entries, read by the slice that moves them).

## The lines it rests on
- MOD-01: «Every type of thing is declared once in a **registry** in code, with one shape … form:
  voce | object | part | signal (code: a `Kind`, a `CatalogType`, a `Kind` with `child`, a `Signal`
  in `core/kinds/signals.ts`)». Today there are three shapes for MOD-01's one.
- MOD-02: «no code compares a type key outside its own specialisation folder (today ~114
  comparisons)». PAT-90: the lint fails such a compare in `app/`, `features/`, and in `core/`
  outside `core/{food,training,money,engines,kinds}`.
- PAT-04: «a type's own sections come from one map by type key (`extras.tsx`, `new-forms.tsx`)»: the
  form already approved for code that really is one type's.
- The path, step 3: «`Kind`, `CatalogType` and signals one entry each — words, fields, «cos'è», box
  slots, storage; the 115 compares by name read it (condense task 5) | refactor (strangler: the new
  shape first, the old ones read it, then go) | replay equal; every type's derived facts printed old
  and new, equal; files naming a type's key: median 9,5 → 1–2 (`criteria.py`) | nothing moves».
- The backlog through the path, 1: «**Step 3**'s registry leaves one slot for it (a type declares
  whether its things have variants and what a variant may override)»; 2: «**Step 3**: a field's
  value type holds low · high · source · confidence (MOD-12 already stores source and confidence),
  so a stima is a pasto whose values are bands».
- Condense task 5: «The registry holds the branches (PAT-90's baseline to 0): the 115 compares,
  file by file, `features/day/present.ts` (31) first».
- ADR-0061's tripwire: «if … a new type still needs its own page or verb, the registry shape is
  wrong and this ADR is reopened».

## Counted
**Premises checked:** (14 Dec, HEAD 051966be; `LIFEOS/review/2026-12-14/registry/compares.py`, `compares.tsv`)
- **115 compares** outside tests, `core/kinds`, `core/db` and the loader (`condense.py`'s rule; 128
  with tests), in **33 files**: `features/day/present.ts` 31, `score.ts` 11, `oggi/day-page.tsx` 8,
  `food/intake-moves.ts` 6, then 5 or fewer. By key: session 21, meal 18, intake 11, water 10, steps
  10, sleep 8, food 7, weigh_in 7, the other 11 keys 1–3 each.
- **By form** (the script reads the line): select 35 (`.filter/.some/.find` picking one type's
  entries), trait 27 (two or more types tested together, or the type with another condition),
  branch 23, switch 21 (`case "meal":`), guard 9 (`if (x !== "meal") return`).
- **What they ask**, read by hand on present.ts, score.ts, day-page.tsx and the 50 trait and branch
  lines (sampled: 77 of 115): (1) **one type's own code** — present.ts's two switches over 19 keys
  pick each type's headline and pills; (2) **a type's entries for an engine** — the water drunk, the
  sessions done, the meals before an hour, the evening's sleep: each is a signal's or a score's
  **parts** (MOD-65), not a type; (3) **a trait shared** — `sleep || nap` (a state over a span),
  `meal || intake` (eaten: `isEaten` exists in `features/day`), `purchase` in the pantry; (4)
  **the levels' walk** — `catalog !== "food"` climbing a brand or a pack to its food (`food/edit.ts`,
  `pantry/index.ts`: 5), which is the family rule «levels» of `CatalogType`; (5) **not a type at
  all** — 2 of 115 are the field named `intake` (the intake flag FD-64 retires).
- `criteria.py` today: a type's key is named in a median of **7,5 files** (20 types; session 43, meal
  40, steps 35, water 30, sleep 26); a field's key in 5,0.
- A value's columns: `num`, `text`, `bool`, `ref_item_id`, `unit`, `source`, `confidence`
  (`db/schema/definitions.ts`): **no low or high** — a band cannot be stored without a migration.

## The plan (the most coherent with every line above)
**One shape, a strangler.** `core/kinds/types.ts` declares every type once as MOD-01's `Type`, its
`form` the discriminant (`entry` · `object` · `part` · `signal`); the fields common to all (key, his
word, area, hue, class, fields, aliases, away) once, each form's own (shape and anchor; storage and
family rule; parts and growth) on its branch. `kindRegistry()`, the catalog types and `SIGNALS`
stay as they are for their callers but are **read from it** (the old shapes become views), then go
file by file as callers move. His own trackers keep their stored JSON (`kinds.definition`): the same
schema parses it as an `entry` Type, so no row changes and no migration.

**The 115, by what they ask, not by file:**
1. a trait (27 and most of the guards) → a declared property read by name (`classOf`, `shape`,
   `eaten`, the family rule's `rootOf`), so a new type with the trait needs no new line;
2. a type's entries for an engine (35 selects) → the signal's or the score's declared parts
   (MOD-65), read through one helper of the registry;
3. one type's own code (21 switches, most branches) → its data (the headline field, its unit, its
   pills' fields) into the type; what is truly one type's code into a map typed by the registry's
   keys inside its specialisation folder, PAT-04's form — a missing type then fails `typecheck`;
4. the two `field === "intake"` are listed as the flag's own and leave with FD-64.
Order: `present.ts` first (31: condense task 5), then `score.ts`, `day-page.tsx`, `intake-moves.ts`,
then the rest by count. Each file leaves `lint-baseline.json`'s PAT-90 line in the same commit.

**Two slots, declared only** (the path's backlog items 1–2): a type may declare `variants` (what a
variant may override; W-159, Q-383 parked) and a field may declare `band` (its value read as low ·
high); nothing stores them here — a band's low and high are columns of step 8's one migration (Q-539 (a)).

**Proof, every slice** (floors.md 6: no bound exists for a shape — a rule and a count, never called
a proof of optimal): the registry dumped as JSON before and after (every type's derived facts),
byte-equal; the replay of his export equal (`scripts/replay`); no test edited, skipped or deleted;
`condense.py`'s compares 115 → 0 (held: only falls) and `criteria.py`'s median 7,5 → 1–2.
**Rests on, checked 14 Dec (task 2, ap): it does not hold.** The 35 selects read by hand, line by
line (`LIFEOS/review/2026-12-14/registry/selects-task2.tsv`, 35 of 35): **0 map onto a declared
part** — the registry declares 5 signals (caffeine, creatine, motion, weather, daylight), none of
these entries, and the engine's parts are brought by its callers (`engines/signals/level.ts`: «the
callers bring the parts»). By what they pick: **10** water (6) and weighings (4), the parts of two
signals ORCA already has with no key (OBJ-81 acqua del giorno, OBJ-44 trend del peso; 1 of the 6
reads any status, the others done); **4** meals alone — OBJ-80 kcal mangiate reads meal + intake,
so as its parts they would change what is read; **12** need a signal ORCA lacks: steps' readings
(2), sessions done (7), tonight's sleep, start ≥ 18:00 (3, one rule written three times:
`portion-day.ts:70`, `day-page.tsx:300`, `score.ts:475`); **9** are no part: a goal's measure (2),
a session's own screen state (4), the checkin's moment (1) → rule 3; the catalog's food · product
(2) → rule 1. So rule 2 needs signals declared with their parts — new ORCA rows: **Q-541**.

**Questions:** Q-539, answered (a) on 14 Dec (BACKLOG «Done»); Q-541 (rule 2's signals), built (task 2).

**Answered 14 Dec:** Q-541 (a)
