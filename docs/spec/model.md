# lifeos — model (every type of thing, declared once)

Status: **approved 2026-11-06** (PROD-44, ADR-0061). Replaces `docs/archive/spec-v2/concepts.md`,
`kinds.md`, the model parts of `dossiers/objects.md`, `day-templates.md`, `plan.md`, and
ADR-0054's model section. IDs: `MOD-nn`. Column «Today» = what the code has (audit 6 Nov).

## 1. The registry (the heart: PRD-03)
- **MOD-01** Every type of thing is declared once in a **registry** in code, with one shape:
  ```
  Type
    key, name (his word), aliases (his other words for it, at most eight), area (Corpo|Cibo|Oggi|Mente|Soldi), icon, colour
    form          voce (logged in time) | object (reused) | part (inside one) | signal (a level over time)
                  (code: one `Type` in `core/kinds/types.ts`, `form` its discriminant; `Kind`,
                  `CatalogType` and `Signal` are read from it until their callers move)
    class         intake | activity | state | measurement | exchange | note | context   (MOD-57)
    shape         instant | interval                       (voce only)
    fields[]      key, label, type, unit, range, required, default, help
                  type ∈ number|integer|duration|boolean|choice|scale|text|ref(type)|time
                  reading, question (MOD-57, MOD-58)
                  band?  its value read as low · high, with source and confidence (MOD-12);
                         declared only, stored by the path's step 8 migration (Q-539 (a))
    lines?        ref(catalog type) + quantity              (meal → foods, session → exercises)
    family rules  levels (food › product › format; recipe › recipe_way) | none
                  (catalog, MOD-21; a pasto inside a pasto is a line, MOD-23)
    capture       quick (one tap) | form | composer | timer
    verbs         which of patterns.md §2 apply (default: all that make sense for the family)
    list          row: title, meta, value, sort keys, search keys
    metrics[]     declared derivations (§5)
    comparable    what makes two voci comparable for progress (§6)
    relations[]   time windows that matter (§7)
    ranges[]      fasce with sources (§5)
    away          put away: he does not use it, so no place offers it; its voci, rows and code stay
    parts, from   (signal) its entry types, named subsets an engine reads, a state's start (MOD-65)
  ```
  A user's own tracker is a row with the same shape; a **signal** (caffeine rimasta, scorte, movimento,
  weather, luce del giorno) is a row too, typed, measured or derived from entries, drawn as a lane beside
  the rail (VIS-64). The list of every type, with its relationships, actions and attributes, is
  `orca/` (ADR-0064); the registry in code must match `orca/objects` (`check.py`).
  WHEN a type is declared THEN it is declared once, in that shape (`types.ts` throws on a key twice).
  WHEN he types one of a type's **aliases** («peso», the weigh-in) in the add THEN the type is among
  the results, by the one search (PAT-41; Q-271 (a), 3 Dec).
  WHEN a type is **away** THEN the add, the area chips, the Library's lists and the goals do not
  offer it; WHEN an entry of it was logged THEN it still shows on its day and opens. A tracker of
  his own is away while the type «tracker» is. Away since 29 Nov (Q-85 (a), counted on his 27
  Nov export): cucinato, attività, lettura, faccenda, expense · income, shopping, scorta; tracker,
  categoria di spesa — it comes back by deleting the word. — Today: built (`core/kinds`
  `away`, `core/entries` `offered`, `features/area-chips.ts`). [PROD-03, PROD-08,
  PROD-36, reframe §14; change 2026-11-29-clean-up]
- **MOD-02** Pages, forms, lists, search, verbs, charts and engines read the registry; no
  code compares a type key outside its own specialisation folder, by four rules: a trait is a
  declared property (`core/kinds/traits.ts`); a type's entries for an engine are a signal's or a
  score's declared parts (MOD-65, `partOf`); one type's own code is a map typed by the registry's
  keys in its specialisation folder (PAT-04's form); the intake flag's own field leaves with FD-64.
  WHEN a compare with a type key is written outside `core/kinds` THEN `check.py` fails, unless its
  file's row in `scripts/type-keys-left.tsv` holds it — a named list, each row with its reason and
  the step that removes it, that only shrinks (Q-543 (a)). [n12, n13; change 2026-12-14-registry] —
  Today: 115 compares (14 Dec) → 24 (15 Dec), all in the list: 13 on pages redone in steps 8–9,
  8 the intake flag's, 3 one type's own code. Before: `core/kinds` (zod `Kind`, `kindRegistry`, 20 entry types) drives
  `EntrySheet` for 13; the 10 catalog types of §3 are declared in `core/kinds/catalog.ts`
  (`CatalogType`: area, hue, storage, family rule, fields, lines, capture, verbs, list,
  «Salva come» source; the intake is `intake_item`, a food with the `intake` flag) and
  `core/verbs` reads them; ingredient and brand declare their label values per 100 as fields
  (`LABEL_FIELDS`, edited in place), and the ingredient and meal screens read the registry (change
  2026-11-07-food-meal); the other screens move onto it in phase 4. The lint rule of PAT-90 fails a
  new type-key comparison; the 148 of 6 Nov are in `lint-baseline.json`.
- **MOD-57** Every type and tracker has a **class** — intake · activity · state · measurement ·
  exchange · note · context — and every field a **reading** the engine knows (number → amount;
  duration → time; scale → rating; boolean → done; choice → category; text → presence; lines →
  composition; a score → score), each with its aggregates over a frame; a measure may read as **yes /
  no** whatever its field (a fixed-dose intake, a habit, a goal «n volte»). WHEN a built-in type has
  no class THEN a test fails; a tracker takes its class from its family. [his 20 Nov, proposal
  §93–§94, bars-study §19.1] — Today: built (`core/engines/view`, slice 1 of #371).
- **MOD-58** Every field declares the **question** it answers (reach · prediction · trend · yes/no ·
  rhythm · stock · comparison · composition · source · spread · verdict · name), defaulting from its
  reading (amount → reach, time → rhythm, done → yes/no, score → verdict, composition →
  composition, rating · category · presence → name); the engine (MOD-56) picks the instrument from the question
  (VIS-102). WHEN the registry and `orca/attributes` disagree on a field's question THEN a
  test fails. [his «yc» q10, 20 Nov, proposal §122] — Today: built (`QUESTIONS`, `questionOf`, `INSTRUMENT_OF`
  in `core/engines/view/readings.ts`; `questions.test.ts` reads the table).

- **MOD-62** **An activity is built like the meal** (his §284, «ap yc» Q-42 (a),
  `activity-study.md` §2): every activity type (session, route, steps, a run, a walk, chores)
  has **lines** (exercises with their sets; tratti with distance and time; none for steps), a
  registry rule for **what the lines add up to** (work: volume, sets per muscle, e1RM, time under
  effort, distance, energy — as ingredients add up to nutrients), a **score** by criteria, a saved
  one with varianti (routine, route; «Parti da»), and its place in time as a **movement window**
  it details (reframe §12, BODY-31). The box, the instruments and the cuts are the same for every
  activity (MOD-02, PAT-30). WHEN an activity type lacks its lines' rule THEN a test fails.
- **MOD-66** *(Z2; MOD-01 `list`, ACT-48)* **A type's collection is declared once** (W-59, Q-268 (a), Q-287 (a)).
  WHEN a type is listed, searched or added THEN one engine does it (kit `collection.ts`): match (PAT-41), the chips
  on, the declared key and its way (PAT-42), the cap (PAT-40); the type's registry entry's `list` gives its sort
  keys and `core/things` each thing's facts (uses, days near now, preferito, its numbers). No screen sorts,
  filters or matches his things itself. — Today: built for the Library's lists, the add and a line's marca (tests
  kit `collection.test.ts`, web `collection-parity.test.ts`). Not yet: `list.search` is declared and not read (the
  words come from the caller), the chips and the nested children are not declared, the old composers match by
  `Find`, no lint rule holds it.
- **MOD-67** *(Z2)* **Preferiti.** A thing is one of his preferiti by use (MOD-20, Q-313 (a), over the mark set by a
  hold of Q-135 (a) and Q-289 (a)). In «Adesso» the things he put in the dock come first, in his order (PAT-99,
  PAT-42), then the rest by the days near now; a preferito is not put in the dock. His own choice by hand: W-80.
  — Today: built (`core/catalog/disused.ts`; test kit `collection.test.ts`).

## 2. Entry (an entry)
- **MOD-10** An entry: `type, start, end?, day (logical, boundary 04:00), status, values, lines[],
  parent?, links[], source, confidence, note`. Status: planned · done · skipped.
  [concepts §3, PROD-07, PROD-09] — Today: `entries`, `entry_values`, `entry_lines`, `entry_links`.
- **MOD-11** An entry's values are what happened; only he edits them. A line keeps a snapshot of the
  catalog values it used; a later catalog change never rewrites it, it offers ↺. What it reads from its food on
  each view (FD-07) is kept too: a food corrected, or a marca made, archived or eaten more, never changes a day
  already eaten; only a value that was missing is filled in (Q-691 (a)). One planned is of its food as it is.
  A row a device wrote is written again by its device until the day is closed; what the user says
  on it or beside it is theirs (BD-40, BD-44). [ADR-0007, n02] — Today: snapshot yes; ↺ (update to
  current values) not built in v2.
- **MOD-12** **Source and confidence** on every value: typed 1 · weighed 1 · counted by a
  device 1 (measured, as a weigh-in: under 1 is an estimate; `DEVICE_CONFIDENCE`) · from a label
  0.9 · estimate 0.6 · assumed (auto mode, defaults) 0.3. Assumed values are marked, never enter a
  trend or a judgement until confirmed. One tap «as the last one» repeats what the thing is and the
  number it logs (a weighing: the kg; a span: its clock times), never another measure or answer of
  that moment (a waist, a yes or no, a score): they stay empty. [PRD-22, c09; Q-178 (a), Q-508 (a)]
  **A food's number says its source** (the user's 26 Dec): etichetta, tabella or stima (`food/source.ts`: `label`, `table`,
  `estimate`; a table keeps its own name, «CIQUAL»), changed inside the number's own open tile (PAT-13), in the Elenco and on a
  rough food of the day alike. WHEN it is changed THEN only the source is: never the number, nor its confidence. WHEN a kind
  typed by hand is given one THEN it stays grams (`typed:label`, Q-689 (a)). WHEN a number is typed again THEN it says none. A
  number that is not the thing's own (a sum, one its marche hold, one it has not) says what it knows, and offers no change.
- **MOD-13** Planned by hand or by a blocco, what only he can measure or say holds no value; the first one typed makes it
  done then (W-283; `entries/said.ts`), but on a day to come, or a nota before its hour, it stays planned. «Fatto» on a planned entry sets its time to now unless he changes it. [n02, capture §2]
- **MOD-15** **The time decides the state**: after now (beyond the slack) an entry is planned, at
  now or before it is done, whatever was tapped; no control asks it (PAT-60's «Adesso · Previsto ·
  Prima» and the composer's «Mangiato · Previsto» go); an entry with no time is planned until done.
  One already planned, given another hour, even one gone by, stays planned till its tick (the user's 27 Dec, W-283).
  A session asked for at any later minute of today is planned, with no slack (W-283).
  The slack is a setting, 20 minutes by default; a past planned never done follows a setting:
  «da confermare» (default: it stays planned until he ticks or deletes it) · «confermato» (done at its time); it
  never turns skipped by itself (W-139, Q-406 (a)): «skipped» is a stored state (MOD-10) nothing sets today. In a folded part of the day a planned's icon is
  drawn on the hatch. [his 15 Nov «essere sicuri che quando si pianifica qualcosa in un orario futuro…
  sia sempre pianificato», his 20 Nov; reframe §11, proposal §38–§39, §108–§111] — Today: built
  (`core/entries/timing.ts`, `core/account/timing.ts`, `readDays`); the forms' state controls still
  shown until Deliver ④.
- **MOD-14** Any entry can become a catalog object («Salva come …»): a meal → saved meal, a
  session → routine, a trip → route, an estimate → ingredient (estimate). [n01, FOOD-16, FOOD-32]

## 3. Catalog objects
Every object, with its form, class, registry key and status, is a row of `orca/objects` (OBJ-22…37;
ADR-0064): ingredient › brand › format (levels, ADR-0055/0060), saved meal › ricetta (levels, MOD-21; it can hold others as lines, MOD-23),
exercise and routine, route, tracker, categoria di spesa, block (`block`, MOD-36), cycle (`cycle`). An
intake is a saved meal logged with its dose (FD-64; the `intake_item` flag goes).
- **MOD-20** Every catalog object has the same life: crea · parte da (based_on) · «variante di» is gone (his
  27 Nov §333, R-333; an older export loads an old variant meal as one holding its base, MOD-23) · modifica in place · unisci · archivia ·
  ripristina · elimina. Archived = out of pickers, kept in history.
  A cooked dish is a food based on its ricetta (`based_on_id`) with `cookedGrams`: its values are stored, source `cooked`, and worked
  out again only when the weight is typed again, for the days to come (FD-96, Q-693 (a)). **Elimina** (Q-466 (a), his W-163 «irraggiungibili e non
  posso nemmeno eliminarli»): the first bin deletes a thing never used and archives a used one (a live repeat is a use); the second, from the
  archive, hides it from every list with its row kept (`deleted_at`): its days keep its name and numbers (ADR-0007), the
  export keeps it. A food's brands and packs go and come back with it; a meal, a cycle or a repeat that holds it refuses, named (an archived blocco holds nothing); a
  thing merged into another is not listed (`core/catalog/archived.ts`, `removeArchived`). [n03, PLAN-33, P1] — Today: 6 «parti da»
  mechanisms; the archive reached for foods, saved meals and exercises, not for cycles.
  Meals: a meal held by another is a line × a multiplier (ADR-0065, MOD-23).
  **Disusato and preferito** are never stored (W-63, W-78, Q-300 (a), Q-313 (a)): computed on each read from his log, for
  every type of the Library (an exercise's use is a done session with a work set of it, a routine's a done session, a
  route's a trip), so a thing logged again comes back by itself. WHEN a thing was never used and was made 30 days ago
  or more, or was used at most twice and not in the last 60 days, THEN it is disusato — unless a live saved meal, or a
  routine that is not itself disusata, holds it (W-65). WHEN it is among the five of its type logged on the most days
  of the last 28, two at least (level: the one used more ever), THEN it is a preferito. Never both. The five numbers are
  his, in Impostazioni (`settings.prefs.use`, Q-315 (a)); unset or out of range, each is its default. Shown by PAT-110.
  — Today: built (`core/catalog/disused.ts`, `core/training/disused.ts`; tests `disused.test.ts`); his own choice per
  thing, by hand, is not (W-80).
- **MOD-21** `parentId` means one thing per type, declared in its family rules (levels; no type
  has variants since R-333), never inferred from the parent's catalog. Two families of levels:
  ingredient › brand › format, and saved meal › **ricetta** (OBJ-88; Q-565 (b), W-159), one way of
  making the dish. The dish's own row holds its first way; each further one is a row under it, its
  own catalog key `recipe_way`, its name once in its dish. WHEN a ricetta is read THEN its lines are
  its own, whole: nothing is inherited from the dish; a line of it may be another meal, its dish
  too (MOD-23). How far two ricette differ is never imposed. WHEN a dish has one way THEN its box,
  row and log are a saved meal's. The first way is named as the dish until it is given a name of its
  own (the dish's value `way`). A voce's `item_id` names the way it came from; the dish's uses and
  life are the sum of its ways'. WHEN a voce's ricetta is changed THEN its foods become the other's, logged afresh; hour,
  porzioni, note and status stay; no other voce or day moves (Q-695 (a), ADR-0068). A ricetta archived is offered no more; WHEN the dish is archived THEN
  none of its ricette is offered; WHEN it is then deleted (from the archive only: a dish with ricette is in
  use) THEN they go with it, and a meal that held one keeps its foods (MOD-23). [needs n03] — Today: built (`core/food/ways.ts`, `way-verbs.ts`,
  `recipe-choices.ts`; `traits.ts` `madeOf`, `levelOf`; `ways.db.test.ts`), a new one made from the
  box, or from a voce whose foods changed («Nell'Elenco», which asks nothing; `to-library.ts`): the same
  foods in other amounts update its ricetta, other foods make a new one beside it.
  WHEN a saved meal is joined to another (R1, the user's 25 Dec; PAT-103) THEN two with the same foods and
  amounts, on the same marca and confezione and with the same stati, become one, else its own row
  goes one level down, with its lines and its name: its voci, the meals holding it and a blocco keep
  naming it, no total moves, and its uses count for the dish; the ricette it had go beside it, an
  archived one still archived. IF two of them in use would have one name, THEN it is refused, nothing
  written; an archived one of that name takes a number (1 Jan). One «Annulla» puts all back. Never by a rule or a job: the user picks. — Today: built
  (`way-verbs.ts` `joinMeal`, `way-of.db.test.ts`).
  Each ricetta of the one joined made as one of the other's becomes that one; two rough ones are alike on
  the same numbers and weight; a name that is twice is said (W-286, PA-06, RP-01, PA-07).
- **MOD-22** Prices are observations (format, shop, day, cents); price per kg is derived.
  Formats inside meals and the mean across brands wait for a real case. [x06, c08]

- **MOD-23** **A meal inside a meal** (his §157, «yc» §158; ADR-0065; Q-630 (a)): a meal can be a
  line of another, × a multiplier, and a meal may hold several. Every reader of a meal's foods
  expands such a line (× k, depth ≤ 3, never a loop), so a change to the held meal reaches every
  meal that holds it. It is a line of «Ingredienti» like any other: put in from the lines' one
  search, its × k typed, taken out with its foods; meals with the same foods and no such line are
  not kin (the kinship found from the foods and the near one offered, Q-193 (a), are gone with the
  rows that drew them: his 7 and 22 Dec, W-159). WHEN the held meal is deleted or archived THEN its
  line leaves each holder and its foods × k become the holder's own, in its place and order, the
  totals unchanged (his W-28, Q-117 (a), 30 Nov; `core/food/kin.ts` `detachIn`). WHEN a held meal was
  archived before this rule THEN it is let go at the first change of one of its lines in the holder,
  in the same write; «Ripristina» brings the meal back, not the line (Q-447 (a), 11 Dec;
  `core/catalog/family.ts` `letGo`, `core/food/recipes.ts` `ownLines`; tests `preset.db.test.ts`,
  `verbs.db.test.ts`). An entry already logged never changes (ADR-0007). [his 21 Nov, §157] — Today:
  built (`kinship.db.test.ts`, `held.test.ts`).

## 4. Piano: blocks and cycles (replaces «Model»)
**Out, 13 Dec** (his W-192, Q-524 (a); change `2026-12-13-rethink`, its step 8): MOD-30…MOD-36 are the
old Piano — no block, day plan or cycle object stays. They describe the code as it is until
step 8 removes it; the model from then on is MOD-68.
- **MOD-68** A coming day is made like Today and is free: only planned entries are stored (MOD-15); the
  app suggests — the next routine of his Push/Pull, Legs when long overdue (PL-52), his usual
  (MOD-51), a day he saved (MOD-14) — and judges the planned day before it happens; nothing is
  placed by itself and a planned day changes only when he changes it. An impegno is an entry of the
  «attività» type, back from away (DT-52). [W-192, W-193, Q-524 (a), 13 Dec] — Today: not built
  (step 8 of the rethink's path).
- **MOD-30** A **block** (stored as a `block`; the word «blocco» is off the screens) = what (a
  catalog object, a rotation of objects, or a type with defaults) + when (a time, «N min after
  <ritmo>», after wake / before bed) + how often (every day, weekdays, every N days, N times a
  week, dates, «nel ciclo») + area. An abitudine is a block of a tracker. [n09, PLAN-34, PLAN-36;
  his «yc» 15 Nov, proposal §29–§34]
- **MOD-31** A **day plan** is a cycle's step: its lines are its blocks «nel ciclo», each any
  entry type or object (a meal, a routine, creatine, a weigh-in, a tracker) with its time; a step with
  none is rest. A **cycle** says which day plan falls on which day, advancing one step per
  occurrence or per date; on skip: shift or lose; one used every day is a cycle of one step. WHEN he
  taps «Salva come giornata tipo» on a day THEN its entries become the lines of a new one. No new type,
  no new table. [his 14–15 Nov, proposal §29] — Today: not built (the
  write, which had no button, went on 2 Jan); a saved day is MOD-68's.
- **MOD-32** What is planned for a day = the blocks and the day plan that fall on it, from every
  area, shown in time after now (the Piano is the rail's right side, PRD-16). No week types,
  extends, merges or cross-layer rules now. [x04, reframe §14, PLAN-35 deferred]
- **MOD-33** Applying the Piano writes planned entries linked to their blocco; moving a blocco
  moves the entries relative to it (the pre-workout meal follows the session). [concepts §5] — Today:
  the link is `entries.block_id` (FK, restrict: PL-70's «Elimina only when no voce links to it»),
  one entry per blocco per day; `entry_links.from_block` is not used (Q-17 (a)).
- **MOD-34** «Intelligente» = the proposal engine (§6) proposes blocchi from his history and
  checks them against his goal and his presets; he accepts with one tap. [n09, PLAN-36]
- **MOD-35** Blocks hold real objects; kcal and protein shares are derived from the goal and
  only judge and advise. [c04, PLAN-34]
- **MOD-36** Storage (ADR-0062): a blocco is a catalog «block» — its object (or a rotation's
  objects, in order, each with its quantity) as `catalog_parts`, or a type (`kind`: an entry kind
  or his tracker, with `defaults` as JSON — an abitudine, a walk of 30 min, PL-01, PL-03), its
  when (`when` ∈ time · after · before · wake · bed, `atMin`, `anchor` a blocco, `offsetMin`),
  how often (`recurrence`, the engine's `Recurrence` as JSON, «nel ciclo» included), `area` and
  `durationMin` as `catalog_values`; a cycle is a catalog «cycle» (`advance` ∈ occurrence ·
  date, `onSkip` ∈ shift · lose, `start` an ISO day) whose steps stay in `cycle_steps` /
  `cycle_step_items` (a step's items are blocchi «nel ciclo»). WHEN the Piano of a day is read
  THEN `core/plans` turns these rows into the engine's input; no screen reads them directly.
  [his «decidi tu» on Q-14, 7 Nov; change 2026-11-07-piano] — Today: built (`core/plans/
  blocks.ts`, `cycles-repo.ts`, `drizzle/0006`…`0010`). The old `templates`, `template_blocks`,
  `week_layouts`, `cycles_state` are read only by the export, old files' loading and merge;
  dropping them is asked (Q-23). `plan_rules` parked on `archive/s247-v2-plan` (not carried).

## 5. Numbers: metric, band, goal, score, decision
- **MOD-40** **Metrica**: declared once (source, filter, aggregate, window, transform, unit,
  formula version, sources); computed on read; every shown number is one. Its «Perché?» is
  generated from the declaration (patterns.md §5). [n05, concepts §6, PRD-20]
- **MOD-41** **Band**: four levels, da evitare · pessimo · ok · ottimo, each edge with its source
  (FD-30), the same for every measured thing; **coverage**: the share of the window that has data; below the declared threshold the
  judgement is «non so». [n11, PLAN-26, PRD-23]
- **MOD-42** **Goal** (goal): metric + window + at least | at most | range | reach-by-date,
  dated history; progress, pace, ETA derived. The day's food targets are goals (dynamic from
  weight, deficit, protein g/kg, fat g/kg). [concepts §7, PLAN-31] — Today: the day's food
  targets read three goals (`metric.source` foodDeficit · proteinPerKg · fatPerKg,
  `core/goals/food.ts`), «Rec»'s values copied by `drizzle/0008` from its first day; «Rec»
  archived; Goals shows them as goal rows «entra negli obiettivi di ogni giorno».
- **MOD-43** **Score**: declared parts, each a metric against its band, with weight and source;
  versioned; a part without coverage is left out and said. One scale: ≥ 70 · ≥ 40 · < 40.
  [PROD-13, content §3] — Today: one engine (`core/engines/judgements`), parts per domain.
  *Since the five-places change —* adds (his «yc» on Q-49 (a), 25 Nov, proposal §297–§298; `voti-study.md`): each part
  declares what it is judged against — fixed (evidence, the same for everyone) · personal (his
  weight, need, goal) · history (his mean, trend, last times) · context (the plan, the hour, the
  training) · self (his word) · score (another score); two or more = a combination, the worse
  counts. «Perché?» and the open score name it (`REFERENCE_WORDS`). Every score, open, lets one
  criterion be picked, showing what it measures, its reference and the value against it, as the
  meal does. Built: the field and the words (`core/engines/judgements/model.ts` `Reference`,
  `features/progress/models.ts`); the pick in every `Box`: R-298 (2).
  *Since the five-places change —* adds (R-298 (3), proposal §307): a history reference may carry his usual range of
  the criterion's score — the middle half of his own recent scores, from four up — drawn as a
  bracket over the bar; none without the data (PRD-22). Built for the sleep's regularity
  (`usualBand`, `features/day/score.ts`).
  *Since the one-model change —* adds: a part judged in its whole's frame names its share and
  what moved it (MOD-64) in «Perché?» and in the open score. Today: the criterion's text in
  «Come valutiamo»; the moves by name on the tile: not built.
  *Since the day card's change (archive/2026-12-02-day-card) —* adds a named context, **the «momento»** (his
  W-25, 29 Nov; Q-181 (a)): a score mixes what a thing is, known in the Library, and what it is for, known only on a
  day. In a moment some criteria are read their own way and some weigh their own way; they say «rispetto al
  momento». **A moment never lowers** (Q-484 (a)): the thing takes the higher of its score alone and in the moment.
  In the Library it shows its score alone and, for a moment he used it in 3 times or more that reads it better, that
  score beside it, VIS-113's compare (Q-485 (a)). Today: built for a meal before a session (FD-51;
  `core/food/moment.ts`, its test); a food's moment and the composer's «come sarà»: not built.
  *Since the gym's change (archive/2026-12-04-gym) —* adds (his W-162; Q-446 (a), 11 Dec): **his usual never judges alone
  where a standard exists**: a part read on «history» also takes a fixed band WHEN the evidence has one, the worse of the
  two counts; one left on «history» alone says why. **A label says what a number stands on** (22 Dec): WHEN a criterion's
  numbers are set by no source THEN it is declared `own` and its words end «I numeri sono dell'app*». Built
  (`judgements/registry.ts`; `judgements.test.ts`, core and `i18n`).
- **MOD-44** **Decision**: what formulas must not rewrite (a closed day, a day said
  roughly (BD-46), a frozen target, a skipped entry), stored as rows. [concepts §9]

- **MOD-61** **A whole's score from its parts** (§140–§141): a part and its whole are
  scored by the same model, and the whole's criterion inputs are its parts' amounts added up (a
  meal ← its lines: density, limits, quality from totals, per kcal the kcal-weighted mix — exact
  today in `core/food/score.ts`); the same for a session ← its exercises (progression, volume,
  effort, rests over their sets: an exercise gets its own score), a day ← its entries, a period ← its
  days (Progress). The engine gives each part's share of each criterion's input, so a view draws
  the link (VIS-107); only the last step (a cap, a ramp) is the whole's own. WHEN a whole is judged
  THEN each part's share of each criterion is known, or the criterion says it is not split.
  **22 Dec (W-180, Q-635 (a)):** `score()` gives each criterion the points it gave and lost, adding up to
  the voto and to 100 less it; a criterion's model (`registry.ts`) declares its cut, one of two — a *mean*
  of its parts' grades (each part gives and loses its own points), a *share* of a total (what is lost is
  the criterion's own) — or says why it is drawn whole: a minimum, a product, steps, a ratio, another
  voto. Varietà, valore and porzione are never split by riga. — Today: built (`judgements/cuts.ts`,
  19 of 28 criteria cut, 9 whole); drawn on a pasto's bar by riga; the written points and the other
  voti's cuts drawn nowhere until W-180's look.
  [his 21 Nov: «i singoli ingredienti hanno voti, quindi si dovrebbe partire da quelli»; «esercizi
  singoli… le sessioni quindi sono loro aggregati… vale anche… sull'andamento»]

- **MOD-64** **A part's range from its whole's range** — the mirror of MOD-61 (his §369–§372;
  «yc» on Q-69 (a), Q-70 (a), 28 Nov; `changes/archive/2026-11-28-one-model/tables.md` §3).
  Every amount has a **budget**: its range on the frame where evidence sets it (the day for
  kcal, macros, limits, micros, water, steps, caffeine; the week for sets per muscle and the
  limits' mean; the last comparable time for a set). A part of it (a meal in the day, a
  drink, a session in the week) is judged on its **share** of that budget: what he usually
  does (MOD-51's standard), moved by what the other parts took or will take — done and
  planned, before and after it — and by context, each move a named reference of the criterion
  (MOD-43), never a change to the amount (PRD-21). The judgement is live: computed on read, it
  may move when another entry of the frame is logged. A thing alone (frame own, the Library)
  keeps its constant score and reads no budget. WHEN a part is judged in its whole's frame THEN
  its range is the whole's range × its share, and «Come valutiamo» says the share and what
  moved it. — Today: built for the meal (FD-55, `core/food/portion.ts`); water works so
  (FD-72); the other budgets are BACKLOG «Ready» 1b.

## 6. Horizontal engines (PROD-41: «motori che agiscono pervasivamente dappertutto»)
- **MOD-50** **Progresso**: for any type with `comparable`, compare an entry with past entries in
  the same context (same exercise and position in the session, similar load; the same meal at
  the same time of day; the same route). Says «stesso carico, +2 ripetizioni», «record», one
  trend per object over weeks. No per-session percentages. [n06, c02, TRAIN-33]
- **MOD-51** **Proposta** (prefill): every new entry starts from what he usually does at this
  time for this type (values, quantity, time, next object of a cycle); every blocco proposal
  comes from the same engine. [n01, n06, n09]
  *Since the five-places change —* changes (his «yc» on Q-50 (a), 25 Nov, proposal §310; `standards-study.md`): a
  entry's numbers (quantity, load, reps, rest, time, duration) start from the object's
  **standard** — his own value when he set one; else the median of his last 8 uses in the same
  context (a food by the meal's role, an exercise by routine and position), from 3 up; else the
  median of his last 8 in any context, from 3 up; else his last one; else the type's default,
  shown as «stima» (PRD-22). Never the last single value when 3 or more exist. One engine
  (`core/engines/standard`); every prefill reads it. A food's standard reads all its lines, whatever their marca: the
  marca is where a line starts (PAT-111), not another thing with its own habit (Q-302 (a)).
- **MOD-52** **Consiglio** (advice): a sentence when a metric is outside its band or a goal
  is off pace, with the fix as one tap (add, move, swap). Never more than one per box.
  [n06, PROD-41]
- **MOD-53** **Context**: for any entry, the relations of §7 in the declared windows, shown as
  one line beside it («5 h 30 di sonno · caffè 40 min fa»); never inside the number.
  [n08, PRD-21, PROD-42]
- **MOD-54** **Energy**: expenditure learnt from intake and weight (calibrated, automatic,
  reversible); steps and sessions are inputs with their confidence, not separate models.
  Steps: readings of the phone's count, each typed at its hour, the last one the day's total
  (BD-40), or the band's day (BD-44), whose calories are not taken: E is learnt from food and
  weight. [n10, c06, c07, BODY-30; Q-84 (a), 29 Nov]
- **MOD-56** **Motore di visualizzazione**: every number drawn in the app is a *measure* (registry) ×
  a *frame* (own · day · session · period, chosen by the place; «session» = the span of any
  activity) × a *level* (0 · 1 · 2); the engine reads the data, its references (target, band,
  goal, past self, mean, record) and the request (frame, grouping, level, drill · roll up · slice ·
  pivot · compare), picks the instrument by the field's question (MOD-58, VIS-102) and gives
  a view that only kit pieces draw. The data is read by one door (PAT-114): a measure over a frame,
  its previsti apart and its parts. WHEN a page draws a number outside it THEN the lint fails (once
  the guard is built). One hierarchy: class › type › object › part. [his 20 Nov, proposal §88–§94;
  change 2026-12-19-read-door]
  — Today: built for views from a request (`core/engines/view`, slices 1–3a of #371); the lint
  guard not built. The read door (`core/read/door.ts`, PAT-114) built alone (change
  2026-12-19-read-door, slice 2); its rows (`entryRows`) taken by the old reads in slice 3, 19 Dec:
  10 bodies moved, 12 held by bytes or ms (tasks.md item 3, by name); `readDays` 10 → 4 statements,
  `readSessions` 4 → 1; the 36 helpers not named read… each in `reads.mjs`' `HELPERS`. The
  backlog's reads as requests, drawn nowhere (slice 6, 20 Dec; step 8 draws them): a goal's measure
  (`read/measures.ts` `goalRequest`), the parts of a pasto, a day and a sessione, the hours a thing
  is usually done, the micros' mean with FD-41's coverage (`read/micros.ts`). On 22 Dec
  (`reads.mjs`): 112 `read…` (F 32, C 31, N 14, O 35); of the F reads current pages reach,
  22, 13 still hand-made, by name in the change's floors table.
- **MOD-55** Correlations: only the 6 default pairs, shown after ≥ 3 months of data. [n08, x08]

- **MOD-63** **Context drawn twice** (his §284, Q-44 (a); extends MOD-53, reframe
  §14): the signals' engine (MOD-65) gives, for any time, every signal's level at it — caffeine
  in the body, protein in the hours before and after, creatine stores, last night's sleep, each
  muscle's recovery since its last load, movement, what was eaten and spent — measured in the
  past, projected from the planned in the future. Drawn on the day as **lanes** beside the rail
  (one look for every signal), and in an entry's open box as one row of tiles **«al momento»**,
  each signal's value at the entry's time, judged by its band where it has one.

- **MOD-65** **A signal's level comes from its parts** — the signal of MOD-01, finished (his
  W-20, Q-81; «yc» on Q-83 (a), Q-84 (a) and on Q-88…Q-91 (a), 29 Nov;
  `changes/archive/2026-11-29-count-of-day/tables.md`). Every quantity that changes through
  time is a signal, declared once: its **parts** (which entries and field, each at an hour or over
  a span), how it **grows**, its **frame** (the day · the week · never), its **budget** (MOD-64)
  and its **projection** (what the planned still to come add). It grows in one of four ways —
  *by sum*: the parts up to that hour, added (what is eaten, water, cost, set per muscle);
  *by reading*: the last reading up to that hour, the step between two being the increment,
  never summed (steps); *by decay*: each dose faded by the time since it (caffeine, creatine);
  *by rate*: time × a rate, plus its parts (kcal spese) — or it is a *state* held over spans
  (sleep, movimento). A part with a span spreads its amount over the span. A span may
  **detail** a part of a signal that grows by reading: it is placed in time and never added
  (BD-43). One engine gives any signal's level at any hour, measured in the past and projected
  after now; the lane (VIS-64), «al momento» (MOD-63), the day's instruments and a period's are
  its readers and hold no formula of their own. A signal is judged by the hour only where a
  rule declared with its source predicts it (water, FD-72); else it is drawn and not judged
  (PRD-23; on his 27 Nov export his usual day misses a real one by 12–15 points of the day's
  kcal at every hour, no better than a straight line). It has no word of its own on a screen:
  a lane is named by its quantity (Q-89 (a)). WHEN a signal's total on its frame is shown THEN
  it equals its parts read by its way of growing, at every hour. A signal that grows by rate keeps each
  part's piece (the kcal spese: base, day, steps, training, digest): WHEN its level is read by piece THEN the
  pieces add up to the level at every minute, and each to its piece of the bar at the frame's end. WHEN a signal has under three
  placed parts in the day THEN what is read from their distribution says «non so». — Today:
  partial — the engine is built (`core/engines/signals`: by sum, by reading, by decay, by
  rate, the state); its first readers are the day's steps, the spend by the hour and
  movimento (`core/energy/day.ts` `daySteps`, `hours.ts` `dayHours`); digest is placed after
  each meal by its macros (`expenditure/digest.ts`, Q-190) and a steps reading within 15 min of
  the next is replaced by it (Q-186); asleep, the base runs at 0,95 × BMR and the steps before a reading start at the last waking
  (the sleep spans read with the day, W-31 slice 2); water, caffeine,
  creatine and the day's kcal curve still have their own formula (steps 5, 7; caffeine's is
  tested equal to the engine's decay).

## 7. Time relations
- **MOD-60** Relations are declared on types and computed, never typed: before/after with a gap
  (pre-workout 0–3 h, post 0–2 h, pre-sleep 0–3 h, caffeine 6 h before bed), during, since last.
  They show as labels, feed metric filters and the context line. Meal roles come from the time;
  pre/post are labels, not roles. [n04, c03, FOOD-34, PROD-14] — Today: before/after built
  (`core/engines/time/relations.ts`), during and since last written and tested, on no screen; FOOD-19 and ADR-0044's extra moments are superseded.
  *Since the edit engine's change (archive/2026-12-05-edit-engine) —* adds (Q-503 (a), Q-504 (a), his W-133): a type's **advised
  hours**, a relation on an anchor (the day's wake, its bed, a session's start or end) with a gap, its source and its
  strength; a weak one is an estimate (PRD-22). The anchors come from the day itself, else his usual (the middle of his last
  30 nights), never a default hour. Bed at his usual, ± 30 min (est.) · wake bed + 7–9 h (AASM/SRS 2015, NSF 2015) · weigh-in
  wake → + 60 min · a meal session − 3 h → start (est.), session end → + 2 h, up to bed − 2 h (est.) · coffee up to bed −
  9 h, 13 h above 150 mg (Gardiner 2023) · water up to bed − 2 h · a session ending 2 h or more before bed (est.) · a protein
  snack, a meal with 30 g protein or more giving at least half its kcal, in the last hour before bed (ISSN 2017). Creatine
  and the rest: none (Candow 2022). Drawn on the clock (VIS-86). Built: `core/kinds/advised.ts`,
  `core/engines/time/advised.ts`, `features/day/advised.ts`.

## 8. Specialisations (the only places a type gets its own code)
| Specialisation | Why | Folder |
|---|---|---|
| Food composition | per-100 vectors × quantity, ~40 nutrients, snapshots | `core/food` |
| Training sets + gym timer | session › exercise › set, rests, effort; the timer is a generic `timer` capture | `core/training` |
| Sleep from pieces | a night built from periods (also interrupted sessions, fasts) | `core/engines/sleep` |
| Money | signed cents, lines | `core/money` |
| Body weight | Kalman over scale + intake | `core/engines/energy` |
A specialisation computes; it never draws its own page, form, list or verb.
