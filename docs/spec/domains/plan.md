# lifeos — domain: Piano (blocchi, cycles, abitudini)

Status: **draft 2026-11-06** (phase 2b fold; the shape is approved in `model.md` §4, PROD-44).
Rules, formulas, defaults and edge cases of the Piano only. The shape of a blocco and a cycle is
MOD-30…35; the tabs are PAT-03; the verbs are PAT-10…24; words are product.md §3. IDs: `PL-nn`.
Sources in brackets: ledger IDs, his answers (`n09`, `c04`, `x04`: `audit-2026-11/needs.md`),
`v2/engines.md` E1/E3, `v2/dossiers/plan.md` (decided 3 Nov, §9 all (a) except 9.6),
`day-templates.md` (engines part). «Today» = the app (`src/`) (6 Nov). Fold: `audit-2026-11/fold-plan-data.md`.

**What is gone** (his answers 6 Nov, x04, n09, c04): day models, «giornata tipo», «settimana
tipo», week layouts, `extends`/rebase/«Scollega», merges of models, rules across areas
(`plan_rules`), layers, shares stored on blocks, targets on a model: back only as a `changes/`
proposal after a month of the simple Piano in use (PRD §4).

**Out, 13 Dec** (W-192, Q-524 (a), MOD-68): the block, the cycle and the day plan — PL-01…03,
PL-20…21, PL-30…33, PL-70…71 — leave with step 8 of the rethink's path; until then they describe the
code. PL-10…13, PL-40…44, PL-50…52, PL-60…62 stay, for planned and suggestions.

## 1. What a blocco holds
- **PL-01** A blocco's *what* is one real object (a meal or one of its variants, a routine, an
  intake, a trip, a tracker) or a type with default values (a walk of 30 min), with a
  quantity (servings). Never a percentage of the day. [PLAN-34, c04, MOD-30, MOD-35, plan.md §4] —
  Today: built (`core/plans/blocks.ts` `readBlocks`: a catalog «block», its parts or a type with
  defaults, MOD-36; tests `blocks.test.ts`).
- **PL-02** A *rotation* is a blocco whose what is an ordered list of objects; the day takes the
  item after the last one **done** (by that blocco's history), or the item named for that weekday
  when he set one. An archived item is skipped and said once; a ricetta eaten is its pasto's turn (W-286). [plan.md §5.3, §7, §9.3] — Today:
  partial (`blocksOn` + `lastDone`, an archived item skipped; the item named for a weekday not
  built).
- **PL-03** An **abitudine** is a blocco whose object is a tracker (water, steps, stretching, his
  own types). Any type may be planned as a blocco; only the tracker kind is called «abitudine». A
  due abitudine is *covered* by an entry of its type (and category, when it has one) on that day,
  any status. A pasto planned is done by any of its ricette, one made on a ricetta only by that
  (W-286, 31 Dec; `coveredBy`). [PROD-45, product §3, `core/plans/habits.ts`] — Today: built (a blocco of a type,
  any type; covered by an entry of its type and category, `day-blocks.ts`).

## 2. When
- **PL-10** A blocco's time is one of: a clock time · «N min dopo/prima di <blocco>» · after
  waking + N · before bed − N · none. Minutes are counted from the local midnight of the logical
  day up to boundary + 1440 (`DayMin`), so «60 min after 23:30» is plain arithmetic past
  midnight. [E3, `engines/planning/time.ts`] — Today: built (engine).
- **PL-11** A relative blocco resolves against its anchor's **done** time first, then its
  **planned** time; a **skipped** anchor is not a time. Anchors that point at each other in a
  loop give no time. Wake and bed come from the night before (sleep), else his usual. [E3,
  PLAN-09, day-templates §8.2] — Today: built (`apply.ts`).
- **PL-12** **Default time** of a blocco with no time, or whose anchor cannot be placed: the
  earliest time on the most recent same weekday he did *that blocco*; else *that type* on that
  weekday; else the type's default; else none — the entry sits untimed at the end of the day.
  Never a fixed hour (the 17:30 bug). [PLAN-09, TRAIN-34, E3] — Today: built (`defaultTime`).
- **PL-13** Moving a blocco (or the entry it planned) moves the planned entries anchored to it the
  same amount: the coffee 30 min before the session follows the session. A done entry never
  moves. [MOD-33, PLAN-12, plan.md §8.3] — Today: partial (relative times resolve live; no
  move command for anchored entries).

## 3. How often
- **PL-20** Frequency is one of: every day · weekdays (ISO, Monday 1) · every N days from a start
  (N ≥ 1) · N times a week · on dates · a cycle step. «N times a week» places nothing on fixed
  days: it is due until the ISO week holds N covered days (today not counted). [E1, DATA-04, RFC
  5545 via plan.md §3, `engines/time/recurrence.ts`] — Today: built
  (`core/engines/time/recurrence.ts`; the registry field «Ogni quanto», PAT-61); a sixth kind «nel
  ciclo» (`{ type: "inCycle" }`, Q-18 (a)): `plannedOn` is false, only a step plans it.
- **PL-21** Adherence over a window: a fixed frequency counts the planned days done out of the
  planned days; «N times a week» counts covered days in one ISO week out of N. A skipped with a
  reason (sick, travel) can be set not to break a streak (DT-13). [E1, DATA-05] — Today: built
  (`progress`), not shown for blocchi.

## 4. Cycles
- **PL-30** A cycle is ordered steps; each step holds zero or more blocchi (no blocco = rest).  What
  goes with one of them («Push» + caffè 30 min prima) is a blocco «nel ciclo» anchored to it,
  planned on its days only (Q-24 (a)): how a pair across areas is planned now that rules across
  areas are deferred. [MOD-31, x04, plan.md §2
  (18 of 32 sessions had a coffee within 2 h before), schema `cycle_step_items`] — Today: built: a
  step's item is a blocco «nel ciclo» (`cycle_step_items.item_id`); saving the steps turns a
  routine picked into his live blocco «nel ciclo» holding it alone, else a new one (its name,
  Body, no time; « (ciclo)» on a taken name, *decided by Claude*); `drizzle/0010` did the same
  for his live cycles (12 Nov). The step's keys for E3 are its blocchi's objects (PL-31); on its
  day `dayBlocks` plans each of its blocchi with its own when, «dal ciclo»; a blocco «nel ciclo»
  anchored to one of them comes with it, chains too (Q-24 (a)). *Decided by Claude* (replaces the
  if-then rule of plan.md §8.3 inside MOD-31).
- **PL-31** **Advance by occurrence** (the gym): a day with nothing that counts takes a rest due,
  else the step stays due and shows *late*; an entry of the due step advances it; an entry of a later
  step of the round marks it done ahead (passed when reached); an entry that fits no step is extra.
  **Advance by date** (a dinner rotation): day k from the start holds step k mod n. An entry counts
  for a step when it carries any of the step's objects. [E3, PLAN-13, `engines/planning/cycle.ts`]
  — Today: built; v1's 14 program cases run as parity (`cycle-cases.test.ts`).
- **PL-32** A skipped day **loses** the step due (the cycle moves on) or **shifts** it to the next
  day, per cycle. A one-day override puts another step, or rest, on a coming day; overrides take
  their days first and the cycle fills the rest. Skips and overrides are decisions (MOD-44).
  [PLAN-13, KEEP-15, v1 ADR-0024/0029/0035] — Today: built (`cycle_skip`, `cycle_override`).
- **PL-33** A coming step shows with the next one («oggi Push, poi Riposo»). Past days show
  what happened, never a computed step. [`core/plans/plan.ts`, PLAN-04] — Today: built.

## 5. From blocchi to entries
- **PL-40** **The Piano of a day** = the active blocchi whose frequency falls on it, plus each
  active cycle's step; coming days computed on read, never stored. On the first read of a day as
  *today*, its blocchi are written as planned entries linked `from_block` (MOD-33), never twice; a
  day never opened stays without planned (no data: «non so», DT-03). [MOD-32/33, day-templates
  §9.1, plan.md §7] — Today: built (`core/plans/day-blocks.ts` `dayBlocks`: `blocksOn` + each
  cycle's step, placed by E3 `apply`, left out when covered; planned rows «dal piano» / «dal
  ciclo» on Today and Today · Piano, `features/day/block-items.ts`); on the first read of today each
  blocco due is written as a planned with `entries.block_id` (Q-17 (a), `write-day.ts`); what
  cannot be an entry by itself (a trip, a type needing a value, a cycle's step holding a routine)
  stays a computed row, but for a kind «Ripeti» repeats (PL-44); a blocco that holds nothing plans nothing. *Decided by Claude*: reconciles
  MOD-33 («applying writes») with §9.1 («stored when touched»).
  *24 Dec:* a routine's session is written with its exercises, as one started from it
  (the gym opened empty). Today: built (`write-day.ts` `writePlannedSession`).
- **PL-41** Past days never change when a blocco or cycle changes: what was written stays; the
  change applies from today on. [plan.md §7, day-templates §7] — Today: built (nothing stored).
- **PL-42** A planned entry on a past day is never turned into done or skipped by the app
  (PRD-22). It counts as not done in adherence, is out of the eaten totals, and the day offers
  «Fatto · Salta · Togli» on it; «Togli i previsti» removes all with one Annulla (≥ 2).
  [KEEP-05, KEEP-07, PLAN-07, needs n09 (34 meals left planned)] — Today: partial («Togli i
  previsti» built: `entries/write.ts`; past-day hint not built).
- **PL-43** Day-only changes, each undoable (PAT-21) and stored as a decision: **Salta la
  day** (every blocco of the day skipped, cycles by their skip rule) · **Sposta** one blocco
  for this day · **Copia ieri** (yesterday's entries as today's planned, same time, current catalog
  values; a type the day already has is left). Done and skipped entries never change; only planned
  ahead of now are replaced, and never ones he typed by hand. [E3 `swap`, PLAN-04, PLAN-07,
  KEEP-07, plan.md §7] — Today: partial («Salta», a step by hand, «Sposta questa volta» one line
  of a cycle's step (`setCycleTime`, `features/plan/ThisTime.tsx`) built; «Copia ieri» left with
  the Piano card (proposal §31); «Cambia la giornata» and «Salva come modello» gone with the day models).
- **PL-44** **«Ripeti» on an entry of the day**, back in another form (his 24 Dec: «ogni
  mattina mi mangio … nella timeline c'ho già pianificato una cosa così, a quell'orario o quella
  fascia oraria e quindi posso semplicemente cliccare ok invece di aggiungerlo ogni volta col più»;
  over his W-164 of 11 Dec for this key only; the word row «Ripeti nel Piano» and its page stay gone). WHEN an entry of
  foods, an intake, a session of a routine or a kind alone (acqua, peso, misure, umore, nota, sonno, pisolino: 27 Dec) is open THEN its actions row has an icon key that opens,
  in place (PAT-100), the weekdays (all of them on), an hour (its own) or a part of the day
  (Mattina · Pomeriggio · Sera), so two taps repeat it. From the day after, that day's first opening
  writes it planned (PL-40); its ring says done with the usual amounts. **What only he can measure or say comes back
  empty** (a peso, a misura, an umore, a nota's words), never with the last one's: done, it says «—» and its box
  opens for it; an amount chosen (acqua's ml, a night's hours) comes back (`plans/repeat-kind.ts`). In a part of the
  day, an entry whose hour is in it stands for the repeat; one moved from the repeat's hour stays that one. A repeat
  stopped never bins a row with something typed. In a part, a night wakes at the hour given, a pisolino starts there. Deleted while planned: that
  day only, by whichever way it is taken out, one planned by hand over it too, its foods changed or not
  (`stands-for.ts`, 27 Dec). A coming day's row that only a repeat fills goes by the same swipe or «Elimina»,
  that day alone; a ciclo's turn does not. Its hour moved: that day only, still planned until ticked. The same key on any of its
  rows changes it (the amounts only when asked) or stops it: what was done stays, the row still
  planned goes; so does the one still planned on a weekday taken off, unless its hour was moved for
  that day only: that one is made by hand, and stays. An entry that fulfils the row
  of a blocco by weekdays, or daily, that holds this one thing opens on that blocco and changes or
  stops it, so nothing is planned twice; so does one, of any day, at that blocco's hour or in its
  part of the day: the same thing at the same hour or part is one repeat, at another a second one,
  and one moved to where another stands becomes it, on the days of both, which the toast says; so do
  those of two pasti made one (31 Dec, W-286; `plans/join-repeats.ts`; where the kept one has two there, the one with
  most of its days, and no day twice, 1 Jan); the
  row still planned and every entry of the one moved are its own from then on (25 Dec). Since 27 Dec (W-283) an esercizio by itself, a percorso walked and one run repeat too: a run planned has no set, its tick writes it and, taken off, takes it back. Any other blocco (a type's, a rotation, a ciclo's) is left
  as it is and the entry makes its own. One left untapped on a day gone stays planned, whatever the setting of MOD-15, and
  counts in no total, score or count (PL-41, PL-42); a day never opened holds nothing of it. For a
  part of the day no hour is made up (PRD-22): its tick gives it one. Storage: the blocco (MOD-36),
  its kind with the foods as its parts. **Drawn on two lines, no word** (the user, 24 Dec, over the
  first five rows: «le chips dei giorni potrebbero scorrere tranquillamente su un'unica riga e
  iniziare la riga con una piccola icona […] sotto a l'icona della scelta dell'orario […] sono tutte
  scritte […] i testi non mi piacciono»; of three drawings, this one: «ripeti»): the days slide on
  one line after the plan's icon, which holds the whole week as seven dots; under it, after the
  clock's icon, the hour (a tap on the lit one opens the one clock below, VIS-86), the three parts by
  their sun, and one tick. An hour
  before the day's boundary is that day's night, on a coming day's page too (25 Dec). What is chosen
  wears the previsto's hatch (VIS-22). The tick saves what is
  new or changed; lit, it repeats as shown and a tap stops it; «con le quantità di qui» is a key of
  the days' line only where they differ. It shuts once saved, «Annulla» in the toast. What is chosen
  and not saved is there again when the key or the box is opened again, till the day is left. A save
  whose answer never came says it is not known, and is asked again by its id (ADR-0070): the same
  choice is stored once, and «Annulla» goes back before the first. What is chosen while a save is on
  its way stays, the block open with it; an «Annulla» with the block open reads it again (25 Dec). While how it repeats is read the
  block waits at its own height; a read that failed says so, never that something was not saved. A
  blocco made of foods is named by as many whole ones as fit; where a blocco of that name is there
  already it takes a number, seen only in the list of blocchi and on its page: the day's row and
  the toast say the thing's own name (25 Dec). A finger begun on it never moves the row or the
  page (VIS-86). — Today: built (`core/plans/repeat.ts`, `repeat-lines.ts`, kit `Repeat`,
  `features/day/repeat.tsx`, `repeat-row.ts`; tests `repeat.db.test.ts`, `repeat-row.test.ts`, kit
  `finger.test.tsx`).

## 6. Proposals from history (the «intelligente» part)
- **PL-50** The proposal engine (MOD-34, MOD-51) proposes a blocco when the same object (or
  pair: an object at a gap from another) appears on ≥ 50 % of the relevant days over the last
  28 days and ≥ 8 times, with its usual time (PL-12) and frequency (the weekdays it falls on).
  Shown once, in his words: «lo fai già 18 volte su 32: lo metto nel piano?»; refused = never
  asked again for that object. [n09, PLAN-36, plan.md §5.5, §9.4] — Today: not built.
- **PL-51** A proposal is checked before it is shown: against his **presets** (an existing
  blocco on the same type and slot is not proposed again; an archived object is never proposed)
  and against his **goal** (the day's planned kcal and protein with the blocco vs the day's
  targets from Goals; a proposal that pushes a metric out of its band says so with the
  fix, MOD-52). [PLAN-36, MOD-41/42] — Today: not built.
- **PL-52** A cycle's step not done in its last 4 turns is
  offered for removal once, as one tile where the cycle shows («Legs: 0 delle ultime 18 —
  la tolgo?»): a tap takes the step out of the cycle, «Annulla» puts it back; refused, it
  is not offered again for that step until it is done once. A food blocco keeps the old
  measure (skipped or not done on ≥ 75 % of its days in 4 weeks). [Q-105 (a)] — Today: not built
  (the rule that finds the step: `engines/planning/idle.ts` `idleSteps`; the tile waits
  for the Piano's rethink, BACKLOG W-32).

## 7. Numbers the Piano shows (it judges, it sets nothing)
- **PL-60** A food blocco shows its real kcal and protein and the share of the day it makes; the
  share is derived from the day's targets (Goals) and only judges and advises (lunch 45 %
  delle kcal; post-workout protein vs 0.25–0.4 g/kg, FD). [c04, MOD-35, PLAN-34, plan.md §5.4] —
  Today: partial (shares are no longer stored or read, `features/day/slots.ts` gone; the food
  Composer's `slots` prop is unfed until a food blocco's real kcal judges its share).
- **PL-61** The day's targets come from Goals' week (MOD-42), split over the days by BD-31: a
  planned session raises its day and lowers the others (Q-525 (a), 13 Dec; built 13 Dec, step 1); the Piano shows the day's planned gap to them. «Rec»'s deficit 200 kcal, protein 2.2 g/kg,
  fat 0.8 g/kg are copied unchanged into Goals, then «Rec» is archived. [PROD-45, plan.md
  §9.5/9.6, BODY-02] — Today: built (three goals, `metric.source` foodDeficit · proteinPerKg ·
  fatPerKg, `core/goals/food.ts`, `core/day/targets.ts` `dynamicTargets`; «Rec»'s values copied by
  `drizzle/0008` from its first day, PL-41; the day models archived; one goal per number *decided
  by Claude*).
- **PL-62** Aggregation: per day, planned / done / skipped per area; per week, adherence per
  area, the cycle's progress, kcal planned vs target; filtering Today · Piano by area changes the
  counts (only that area's blocchi). [plan.md §5.6, §8.6, PLAN-33] — Today: not built.

## 8. Objects, words, migration
- **PL-70** Blocchi and cycles are catalog objects with the common life (MOD-20): listed in the
  area's Piano and Library, «Parti da», Archivia (out of the Piano from today, past entries keep their
  link), Elimina only when no entry links to it (an empty, unused «Nuovo ciclo» can be deleted;
  «Push» used in N sessions offers Archivia). A repeat stops while all it repeats is archived, for
  every kind of thing, a tracker too, and a marca or a confezione it is of alone: a pasto with its ricette, a food alone; one food of several, or a pasto's,
  leaves it going on. The toast says it, nothing is written on it, given back it goes on (W-286,
  31 Dec; `plans/things-held.ts`). No «Duplica». [PLAN-33, PLAN-14, plan.md §8.7] —
  Today: built (blocchi and cycles are catalog objects, `block` and `cycle` in the registry: page,
  verbs, Library, archive are the generic ones).
- **PL-71** Words in the UI: block, cycle, day plan (its lines), routine, abitudine, Piano.
  «Blocco» leaves the screens (his «yc» 15 Nov, proposal §29–§31); «modello», «settimana tipo»,
  «routine», «regola» never appear (the glossary test). [CONTRA-04,
  product §3, plan.md §8.8] — Today: not built («routine» ~149 code occurrences).
- **PL-72** Phase 4 data change: week layouts and day models → their blocchi (with the weekdays
  they had) or nothing; «Rec» targets → Goals (PL-61); PLPRR and the routines kept; the empty
  «Nuovo ciclo» and the inactive v1 programs archived; `extends`, shares and `plan_rules` not
  carried; one idempotent repair run by his job (DT-33). [model.md §4 «Today», plan.md §4, §9.6,
  day-templates §9.2] — Today: built (`drizzle/0006`…`0010`, run by his «migrate v2» and checked
  on his data: cycles kept with their ids, habits → blocchi, «Rec» → Goals, day models
  archived, step routines → blocchi «nel ciclo»). The old tables (`templates`, `template_blocks`,
  `week_layouts`, `cycles_state`) are read only by the export, old files' loading and merge;
  dropping them is asked (Q-23).

## Acceptance (his data; the IDs a test must cite)
1. PL-01/40: «AVENA, Marmellata · ogni giorno 07:30» is planned every day with its real kcal and
   protein; no share is asked; the day box shows «colazione 18 % del giorno».
2. PL-02: dinner «MERLUZZO al sugo» ⇄ «… con ceci e carote»: one done, the next day the other.
3. PL-30/11: PLPRR step «Push» holds the routine at 08:00 and caffè «30 min prima»: caffè at
   07:30; on Rest, no caffè; the session done at 08:40 moves a still-previsto caffè to 08:10.
4. PL-12/31: a session blocco with no time takes last same-weekday's time, never 17:30; the step
   due each day from 8 Oct equals v1's program view.
5. PL-50: «caffè entro 2 h prima dell'allenamento: 18 volte su 32» is offered once.
6. PL-70/61: «Nuovo ciclo» can be deleted, «Push» offers Archivia; after phase 4 his day targets equal «Rec»'s.
