# Change 2026-12-17-front-uniform — the front end made uniform (W-207), the study

**Status:** opened 17 Dec by his «yc ap» (W-207, BACKLOG «Ready, in order»). **A study, no build:**
rounds 0 and 1 of the `change` skill, up to stop A. Nothing under `packages/`, `shells/` or
`scripts/` changes here; no look is approved here.
**Zoom:** Z3 (patterns: how every box, page and action row is drawn — PAT-30, PAT-101, PAT-102,
PAT-108, PAT-24's «a place draws a type's actions from the table»); it reaches Z2 only if he picks
option C (the order of the path's steps).
**ORCA cells:** none added or changed by the study. Each option says which rows of
`orca/actions.md` its build would place (the «on its card» column, PAT-101); they are written in
`delta.md` when he picks.
**Premises checked:** the § «Premises checked» below, each with its file or script.

## Why
His words, 15 Dec evening — verbatim and whole in
`docs/spec/changes/archive/2026-12-15-write-door/proposal.md`, § «His words, 15 Dec evening»
(one truth: not copied here). The lines this study answers: «abbiamo fatto uno studio di
osservabilità e raggiungibilità delle funzionalità … da ambi i lati»; «anche frontend va fatta …
uniformità, conformità … astrarre tutto, accomunare tutto il codice»; «non avere 50 tipi diversi»;
«spero che questo non comporti rifare tutto da capo»; «non abbia modificato la velocità e la
complessità spaziale … Parametri funzionali e non funzionali … in parallelo»; «sono poco uniformi
ma sono carini»; «non mi piacciono per niente quei tasti … devi usare banalmente un'icona».
**Read as (Claude), BACKLOG W-207:** a study first, then a change — every box, page and action row
drawn from the registry and the verbs' table, the front end's twin of step 4; reach and
visibility counted per action, on both sides; each later slice with its floor rows never worse.

## Reading list (searched 17 Dec; read whole unless said)
`grep -n "W-207\|W-178\|W-74\b\|W-121\|W-150\|W-200\|W-148\|W-130\|W-156\|W-119\|W-42\b\|Refused"`
in BACKLOG; `grep -n "W-122"` in BACKLOG_ARCHIVE; `grep -rn "actionsOf\|verbs/table"` in the code.
- **His words:** the § above; BACKLOG W-207, W-178 (with «Counted 13 Dec»), W-121, W-74, W-156,
  W-148, W-150, W-200, W-180, W-130 (each whole); W-119 and W-42 by their heads and «Counted»
  lines; BACKLOG_ARCHIVE W-122 (whole: the inventory's five techniques, the table per piece,
  Q-475). The macro sessions' table (session 12).
- **The path:** the rethink's proposal «Phase 3's hands» and «the backlog through the path»
  (lines 352–513); the registry's proposal («Counted», «The plan»); the write door's proposal
  («Task 7: the verbs' table», «His words», «Decided by Claude»).
- **The spec:** `product.md` whole; `patterns.md` §1–§3 whole (PAT-01…PAT-113), §4–§9 by every
  ID's first lines; `model.md` §1–§3 whole, §4–§8 by every ID's first lines; `visual.md` by its
  sections' heads and VIS-06, VIS-40, VIS-85, VIS-110, VIS-111 (no look is changed here, so no
  VIS line is rested on); `.claude/rules/design.md`, `floors.md`, `spec.md`, `features.md`,
  `smallest-change.md`; the `change` skill; `RULES_LOG.md`'s entries on a reused piece (2 Dec,
  4 Dec twice, 5 Dec twice, 30 Nov, 19 Nov).
- **Memory:** rule-01, rule-07, reused-piece-same-look, newest-piece-not-spec-words,
  cibo-box-two-branches, delete-needs-coverage-count, local-signed-in-screenshots.
- **Code:** `core/verbs/table.ts` and `door.ts`, `core/kinds/types.ts` and `catalog-type.ts`,
  `features/objects/present.ts` and `use-object-verbs.tsx` (its head and `rowVerbs`),
  `features/day/entry-acts.ts`, `EntryRow.tsx` (the actions row), `features/box/plan.ts`
  (`HANDS`), `[area]/[type]/[id]/verb-server.ts`, `[area]/elenco/shelves.tsx`, kit `PlanBox.tsx`
  (`PlanAction`); `scripts/inventory.mjs`, `floors.py`, `floors.json`, `replaced.json`,
  `round-lib.mjs`. Every other file by script (the § «The map»).
- **Not read whole, said:** `visual.md` and `orca/*.md` (cited by ID only); the kit's 135 pieces
  and the 69 feature components one by one (counted by script, 12 opened).

## The lines it rests on
- **PRD-10** «One object, one page, the same actions». **PRD-03** «A new kind of thing is a
  registry entry … never a new page or a page's drawing». **PRD-18** «screens are composed from
  patterns, never drawn». **PRD-53** the rule of three.
- **MOD-01** `verbs: which of patterns.md §2 apply`; **MOD-02** «Pages, forms, lists, search,
  verbs, charts and engines read the registry».
- **PAT-24** «WHEN a place draws a type's actions THEN it reads them there (steps 7–9)» — the
  verbs' table. **PAT-30** «A type has one renderer and one editor; a second fails the guard».
  **PAT-101** «a type gives its rows in `actions.md`, never a hand-made button»; «A danger verb is
  an icon at the row's end». **PAT-102** «its zones are these, in this order, from `PlanBox`,
  never placed by the type». **PAT-108** «A type or a place gives only data: no caller places a
  drawing in a Box»; «Today: built for 12 types».
- **The path** (rethink, «the backlog through the path» 3): «**Step 4** builds this table as the
  registry's verbs …, so the places in steps 7–9 draw them from it; the looks stay step 12's».
  Step 7 «Oggi in the app … the loader rewritten as a place over the doors; `features/day`'s
  presenters and the kit refactored (moved)»; step 9 «the 22 old pages' jobs into the current
  places, each door counted»; step 12 «The kit and the use … the usability review».
  «a fix in a page's loader or action waits for its place's step …, or it is written twice».
- **PRD-55 / design.md «Current»:** only Oggi, Come valutiamo, Elenco and the gym session are
  current (its save page old); «an obsolete page is not worked on before it is redone whole».
- **W-156** (his 9 Dec): «azioni già molto standardizzate dovrebbero avere type di icona, non di
  testo. E questa dovrebbe essere una regola». **W-121 (2)**: «non tutti i tipi hanno … un tick
  per dire completato o meno». **W-122**: «la metà del codice»; the inventory's count: «half can
  come only from merging current pieces that do one job twice».
- **floors.md 4–5:** «A slice that adds or speeds a page or action moves its rows in the same
  commit»; the cut proven equal on his export.
- **design.md 3:** «yc» and «ap» never cover a design he has not seen; an option touching a shared
  kit piece is drawn in ≥ 3 of its places.

## Refused before — never offered again here
`grep -n "Refused"` in BACKLOG finds 3 marks in the live file (3 of 3 read): «Nell'Elenco» as a
**word key** (15 Dec, W-207: an icon then); the **pencil** as a mark on a name on the day (5 Dec,
Q-395; W-156 keeps it refused there, not as an action key's face); the weather grown as a grid
of separate tiles (12 Dec). From the code's own notes, his 5 Dec W-137 and W-138
(`features/day/entry-acts.ts` head): no «Fatto · Salta» row and no «tile fantasma» for a
previsto — the rail's key. No option below brings one back.
