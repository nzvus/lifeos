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

## Premises checked
Counted 17 Dec on HEAD `320fedb8`'s code (no code changed since by this branch). Scripts, tables
and photos: `~/Projects/LIFEOS/review/2026-12-17/front-uniform/` (`graph.ts` → `graph.json`: the
reference graph of the web shell, `core` and the kit by the TypeScript checker, 3.665 top-level
units; `dump-registry.ts`; `map.py`; `pieces.py`; `crawl.mjs`, `crawl2.mjs`, `rail.mjs`,
`gym.mjs`; `screen.py`; `reach.py`; `node scripts/inventory.mjs`; `python3 scripts/floors.py`).
- «Only one reader of the table»: `grep -rn "actionsOf\|verbs/table"` outside tests = 2 files,
  `packages/core/src/verbs/table.ts` itself and `shells/web/src/features/day/entry-acts.ts`
  (`libraryAct`, one key). **1 reader, 1 key.**
- «The Elenco's row comes from the registry, not the table»: `oggi/elenco/library-data.ts` 542
  (`pageVerbs(t, …)`, `features/objects/present.ts`) → `use-object-verbs.tsx` `rowVerbs` and
  `actions`. «The day's row is a hand list»: `features/day/EntryRow.tsx` 395–425 and 715–727.
- «A scheda's box has no verbs»: `features/library/routine-box.tsx` takes no `actions` prop
  (grep), and the screen shows none (3 of 3 schede opened).
- «`act`'s verbs cannot be mapped to a type by the code»: `objectVerb(type, id, verb)` takes the
  three as strings (`[area]/[type]/[id]/actions.ts`); so each type × action is settled on the
  screen, never by the graph.
- The local data is the preview account's (his export loaded, to 12 Dec): entries live of 12 of
  the 19 entry types; none of activity, reading, measurements, nap, purchase, stock_count, chore
  (a copy of `.pglite` queried, `q2.mjs`). What those 7 show is **not seen**.
- Nothing here rests on a count of his use (no habit is claimed): the export is not read.

## The map (17 Dec) — counted on the code and on the screen, the two compared
### 1. Pages and routes — 35 of 35 page files, 6 of 6 route files
`pages.tsv`. By PRD-55 / design.md «Current»: **6 current** (Oggi `/oggi/[[...day]]` and its
area filter `/[area]/[[...day]]`; the Elenco `/oggi/elenco`, `/[area]/elenco`; Come valutiamo; the
gym session `/[area]/sessione/[id]`, its finished view the old one), **24 obsolete** (the object
page and its composer ×2 mounts, the three Andamento, Piano ×2, Obiettivi ×2, the five
`/aggiungi`, doppioni, percorso/nuovo, palestra, profilo, cestino, voce, the old ciclo), **3
sign-in**, **2 the `/kit` gallery** (CI). The four places he uses are 4 screens; 20 more screens
are obsolete. Front-end lines (inventory): `app` + `features` + kit + `i18n` = 66.377, of which
on current screens 51.987 (78 %), door or old 14.268 (21 %; 6.254 of them «old», mostly the
gallery CI needs).
**Found:** `scripts/inventory.mjs`'s allowlist still calls the gym session a «door» page (it is
current since Q-551 (a), 15 Dec) — for the boss, a script is not this study's to change.

### 2. Actions on the back, doors on the front — 115 of 115 server actions, 80 of 80 verbs
`actions.tsv`, `verbs.tsv` (a page «holds» an action when its default export reaches it in the
graph; a wide bag like `VERB_SERVER` counts whole, so this is an upper bound per page).
| | n | on a current page | only on an obsolete page | on no page |
|---|---|---|---|---|
| server actions | 115 | 87 (15 of them also on an obsolete one) | 27 | 1 (`recomputeTargets`) |
| door verbs (`defineVerb`) | 80 | 58 | 16 | 6 |
- **Verbs with no door (6):** `moveEntry` (il tempo's «Sposta», step 8), `reorderExercises` («Fai
  dopo», TR-35), `savePref`, `joinPack`, `recomputeWeekTargets` (its action on no page) — and
  `recordTimings`, the phone's beacon (no finger). The first two are kept on purpose (write
  door's «Decided by Claude»).
- **Verbs only behind an obsolete page (16):** five of the settings' (`saveSettings`, `saveTiming`,
  `saveRack`, `saveUseRule`, `savePlace`; Profilo), `createGoal`, `createRoute`, `createMovement`,
  `updateMovement`, `updateEntry` (the old voce form), `mergeItems`, `makeBrandOf`, `addNotTwins`
  (doppioni), `setIntake`, `logPurchase`, `logCount` (the pantry, away).
- **Doors with no verb (13 of 115 actions):** 5 reads (`exerciseView`, `routineView`,
  `entryBand`, `barcodeLookup`, `objectMergePreview`), 3 «Annulla» (`revertChange`, `objectUndo`,
  `binBack`: the door's `revert`), and **5 writes outside the door** — the old Piano's
  (`saveBlockWhat`, `saveCycleSteps`, `chooseStep`, `moveStep`, `skipStep`: `core/plans`, out in
  step 8; PAT-24's «22 writes outside the door»).
- A read that writes: `foodView` and the Elenco's read reach `ensureWeekTargets` (a week's
  targets made on a read). Named, not judged here.

### 3. Each type × each action — 229 of 229 rows of the verbs' table
`reach.tsv` (38 «types»: the 20 entry and part types, the 12 object types, 6 keyless ORCA
objects; the registry's 12 signals have no action). Each row against the screen:
| Where its door is | rows | of which |
|---|---|---|
| **seen on a current screen** | 70 | 6 with a word for a face |
| in the code of a current screen, **not seen** (no such entry in the local data; the add not counted per type; a running session not opened) | 58 | |
| **only on an obsolete page** | 38 | restore 16, «Parti da» 7, archive 5 |
| **no door** | 14 | «salta» 12 (by his W-137: not doing it is deleting it), the day's water un-confirm, the beacon |
| a type put away, not offered | 49 | |

**What is not uniform, on the screen** (each read on the open box, `crawl.json`, `crawl2.json`,
`screen-boxes.tsv`: 66 box readings on 6 days of Oggi — two days read by both passes —, 38 in the
Elenco of 26 different boxes, the gym's finished page):
| # | Found | Where | Count |
|---|---|---|---|
| F1 | **Un-confirm is in two places**: a tile of the band on top for a pasto, an icon of the actions row for every other type; the day's water has none | Oggi, the open box | 1 type · 10 types · 1 type, of 12 seen |
| F2 | **Confirm is in one place** (the rail's tick, W-137) | Oggi, a previsto | 6 of 6 previsti; seen for pasto and assunzione only |
| F3 | **The note's key** is on 6 types (pesata, sonno, tragitto, passi, come stai, diario) and on none of pasto, assunzione, cucinato, sessione, uscita | Oggi, the actions row | 6 of 11 (water apart) |
| F4 | **«?» to Come valutiamo** on 5 types (pasto, pesata, sonno, sessione, acqua) — W-150 wants it gone where the «cos'è» tile says it | Oggi and Elenco rows | 5 of 12; Elenco 4 of 6 types |
| F5 | **A scheda declares unisci · archivia · elimina · parti da and shows none** | Elenco › Schede | 0 of 4 declared, 3 of 3 boxes |
| F6 | **«Parti da» has no key on a current screen** for 7 of the 8 types that declare it (a pasto has «+ figlio») | only the old object page | 7 |
| F7 | **A deleted voce comes back only from the old `/profilo/cestino`** (after the toast's 5 s) | — | every entry type |
| F8 | **Verb keys drawn as a word**: «Nell'Elenco» (every food voce; refused 15 Dec), «Mappa» (a percorso), and outside the boxes «Togli i previsti (n)», «Chiudi la giornata» (Q-475 (a), his 12 Dec pick: these two stay as he chose) | Oggi, Elenco | 2 in rows, 2 at the day's end |
| F9 | **The old key look** on a current page: «Riprendi» on the gym's finished view (`k-btn primary`); 108 `k-btn` uses in 57 files, 28 on current code (inventory) | the gym | 1 of 24 keys there |

**What is already uniform, on the screen** — said because the study expected otherwise: all 8 box
callers on current pages draw through the one kit `PlanBox` (`pieces.tsv`); on 104 open boxes
readings, the zones come in 16 orders by what each type has, but **the actions row is last, or last
before the two halves, in 103 of 104** (the one left is a scheda with no data: F5); «Elimina» is
the bin icon at the row's end in 98 of 98 rows that have it; no box links to an old page (0 of
66 on Oggi: its links are «?» and a pasto's name to the Elenco, PAT-104; the Elenco's are «?» and
a percorso's map). PAT-102's anatomy holds on
the screen: what is not one is **who decides the keys**, below.

**The code and the screen, compared (design.md 6):** the code's lists name 5 keys for a voce's
row (`servings`, `toLibrary`, `delete`, `note`, `tick`); the screen shows 6 — «?» is added by the
box from the voto's model, not by the row's list. The code declares 4 row verbs for a scheda;
the screen shows 0 (F5). `?vista=dispensa` falls back to the ingredienti (its type is away): the
crawl's 6 «dispensa» boxes are the same 6, not counted twice above.

### 4. Who decides the keys — 8 hands for one job
| Hand | File | Reads |
|---|---|---|
| a voce's row | `features/day/EntryRow.tsx` (its PlanBox branch) | a hand list; `actionsOf` for one key |
| a pasto's row and its band's tick | `EntryRow.tsx` (its `MealBox` branch) | a hand list |
| the water's row | `features/day/WaterRow.tsx` | its own |
| the Elenco's rows (ingrediente, marca, assunzione, pasto, esercizio) | `use-object-verbs.tsx` `rowVerbs` ← `present.ts` `pageVerbs` | the registry's `verbs` (not the table) + hand keys («Registra») |
| a percorso's row | `library/RouteShelf.tsx`, `route-box.tsx` | the same hook + «Mappa» |
| a scheda's row | `library/routine-box.tsx` | nothing |
| the gym | `training/Gym.tsx`, `GymDone.tsx` (`ActionRow`) | its own |
| the old object page | kit `ObjectActions` ← `pageVerbs` | the registry's `verbs` |
**1 of 8 reads the verbs' table, for 1 key.** PAT-24's «WHEN a place draws a type's actions THEN
it reads them there» is true for that one key today.

### 5. Pieces — 135 of 135 kit components, 69 of 69 feature components, 9 of 9 in `app`
`pieces.tsv` (a component = an exported capitalised unit of a `.tsx`; users through the graph).
| Zone | n | used by current screens | only by obsolete pages | only inside the kit | gallery only or none |
|---|---|---|---|---|---|
| kit | 135 | 53 | 7 | 58 | 17 |
| `features` | 69 | 53 | 16 | — | — |
| `app` | 9 | 5 | 4 | — | — |
**One of a kind — a job done twice** (a first list from the graph and the 12 files opened; the
pairs' own study is W-122's «a study per pair», not made here):
- a box's actions: 8 hands (§ 4);
- a type's box: 7 caller files for one `PlanBox` (`EntryRow` ×2 branches, `WaterRow`, `boxes.tsx`,
  `exercise-box`, `routine-box`, `route-box`, `GymDone`), each mapping its type's data to slots by
  hand beside `planBox`'s `HANDS` (16 type keys); memory cibo-box-two-branches is this, felt;
- a form for a new thing: 10 form components (`FoodForm`, `ExerciseForm`, `RouteForm`,
  `IntakeForm`, `MovementForm`, `GoalForm`, `TrackerForm`, `SettingsForm`, `NewObjectForm`,
  `MakeInPlace`) for PAT-61's «generated from the type» — 5 of them only behind obsolete pages
  (`GoalForm`, `IntakeForm`, `MovementForm`, `RouteForm`, `SettingsForm`);
- a composer: 4 (`food/Composer`, `RoutineComposer`, `BlockComposer`, `CycleComposer`), each
  opened from the object page's `componi` route (obsolete), `food/Composer` in `replaced.json`;
- the search: `Find` (3 users: `FoodSearch` and two composers, none on Oggi, the Elenco or the
  gym) against `AddTile` (3 users on them) —
  `replaced.json` holds it;
- merge: `MergeSheet` and `MergeInPlace`, both in `use-object-verbs.tsx`;
- kit pieces with no user on a screen: `Capture`, `EntryHeader`, `Timer` (named in design.md's
  list of pieces), among the 17.
**Not counted:** the CSS (833 place rules, W-178; the path's step 12), the 58 kit-internal pieces
pair by pair, the page-level keys of Oggi outside its boxes (70 shut, 101 with the parts open:
read into `crawl.json`, not sorted).

## The floors that must not get worse
`python3 scripts/floors.py`, 17 Dec: **38 of 156 measured, 0 at the bound** (37 open, 1 his
choice — Q-552, the beacon), 118 unmeasured. No floor is claimed for any row.
The rows a front-end change touches are those of the current screens: **93 of 156** — 6 pages (4
measured, 2 not: `/oggi/elenco`, the gym session) and 87 actions (10 measured, 77 not).
| Row (bound) | Now | State |
|---|---|---|
| `page:/oggi/[[...day]]` (page-unchanged) | 363 ms · 1.024 KB | open |
| `page:/[area]/[[...day]]` | 299 ms · 819 KB | open |
| `page:/[area]/elenco` | 158 ms · 522 KB | open |
| `page:…/come-valutiamo` | 20 ms · 114 KB | open |
| box-open: `foodView` · `exerciseView` · `routineView` | 45 ms · 5 KB · 72 ms · 6 KB · 27 ms · 4 KB | open |
| tap-changed: `addWater`, `changeStatus`, `logSteps`, `setLineQuantity`, `setTime` | 331–369 ms · 713–716 KB (before DT-62 slice 1) | open |
| tap-changed: `objectRename` · `changeGymSet` | 23,1 KB · 19,7 KB | open |
**The rule for every slice of this change (floors.md 4–5, his «in parallelo»):** no row above may
rise; a slice that moves a box's row or its caller re-measures the page's bytes and the box-open
rows in the same commit; equal is proven by the replay's sample (`scripts/replay/sample.py`) and
the pixel compare of the boxes touched, no test edited. For «uniform» itself no bound exists
(floors.md 6): it is **a rule a script checks and a count** — the hands of § 4 (8 → 1), the
readers of `actionsOf` (1 key → every key), the rows of § 3 «only on an obsolete page» (38 → 0 by
step 9), the table's rows with a word face (6 → 1, the day's close he chose, Q-475 (a)) — said as such, never
called a proof.

## Options (his pick: rule 1 — a pattern over the whole app, costly to reverse)
Common to all three: nothing he sees changes without a round he has seen (design.md 3); every
slice carries the floor rows above; the counts of § 3–§ 5 become a ledger a script holds (they
only fall). None brings back a refused look.

**(a) Whole, in the path's order — recommended.** *Now*, one slice before step 5: **the row from
the table** — one function gives a box its keys from `actionsOf(type)`, the thing's state and the
place, each action's face (icon, order, danger) declared once beside the table's actions; the 7
current hands call it, the hand lists go. The gaps F1, F3, F5, F6, F7 then show as rows of one
table, closed where his answers say (Q-560, Q-561), each change of what he sees drawn first. *In
step 7* Oggi's boxes become one caller of `planBox` (the two `EntryRow` branches and `WaterRow`
as declarations in `HANDS`), with the loader's rewrite the path already holds. *In step 9* the
Elenco's four box files the same, and the 38 rows behind obsolete pages get their keys as each
old page's jobs move. *In step 12* the looks: the icons' sheet (W-156), the «?» (W-150), the CSS.
- **Rests on:** § 4 (1 of 8 hands reads the table); the path's «the places in steps 7–9 draw them
  from it; the looks stay step 12's» and «a fix in a page's loader … waits for its place's step, or
  it is written twice»; the row slice touches presenters only (`EntryRow.tsx` 395–425, 715–727,
  `use-object-verbs.tsx` 210–300, `routine-box.tsx`, `entry-acts.ts`: about 150 lines changed, one
  new file), which the path says move as they are.
- **Keeps:** the path's order (ROADMAP), PRD-55, PAT-24, PAT-30, PAT-101, PAT-102, PAT-105,
  PAT-108, VIS-40, Q-475 (a), W-137. **Asks to change:** PAT-101's source («a type gives its rows
  in `actions.md`» → «from the verbs' table, which `actions.md` must equal»), PAT-13/PAT-101 gain
  W-156's rule (a standard action is its icon) — both written in the delta when built.
- **Cost:** the row slice about a session; nothing rewritten twice. **Weak point:** the boxes'
  7 callers stay for weeks (until steps 7 and 9).

**(b) Whole on the current screens now — a step 4b before step 5.** All of (a)'s «now», plus at
once what (a) leaves to steps 7 and 9: every box of Oggi, the Elenco and the gym's finished view
drawn by one caller from a type's declaration (`HANDS` grown: slots, fields, actions), the two
holes of PAT-108 closed (`halves.panel`, `MealBox`'s `ingredients`), F9's key; proven by pixel
compare of every box and the replay.
- **Rests on:** § 5 (7 caller files, 4.110 lines with `plan.ts` and the hook: `EntryRow` 777,
  `boxes.tsx` 781, `Library.tsx` 490, …); PAT-108 «Today: built for 12 types … two holes».
- **Keeps:** every ID of (a). **Asks to change:** the path's order (a step between 4 and 5:
  ROADMAP «Now», the rethink's table) — his word.
- **Cost:** several sessions before step 5 starts; the callers it reshapes read from loaders
  that steps 7 and 9 rewrite (`day-page.tsx` 603, `library-data.ts`), so their props change
  again there. **Gain:** «uniformare veramente» is seen on the code now, not in weeks.

**(c) Everything now, the obsolete pages too.** (b), plus the 24 obsolete pages redone as places
drawn from the registry before the app moves to the device.
- **Rests on:** § 1 (24 obsolete pages, 14.268 lines door or old), § 2 (16 verbs only behind them).
- **Asks to change:** the path's steps 8–9 (they rewrite these pages over the doors: built here,
  they are built twice), PRD-55's «redone whole» with its usability studies first (memory
  usability-study-before-a-screen), Q-524 (a) (the old Piano goes, it is not redone).
- **Cost:** the largest; looks he has not seen for five places. **Not recommended.**

**Claude's pick: (a)** — the only one that contradicts no decision: it does the one thing step 4
left with a single reader now, and binds the rest to the steps that already rewrite those files.
His «spero che questo non comporti rifare tutto da capo» and «in parallelo» are (a); his «adesso
è arrivato il momento di uniformare veramente» is the reason (b) is drawn whole beside it.

## Questions (for BACKLOG «Needs your answer»; each whole, one thing)
- **Q-559** *(how far and when; rule 1: a pattern, the path's order. **Rests on:** § 4 — 8 hands
  decide a box's keys, 1 reads the verbs' table for 1 key; § 5 — 7 caller files, 4.110 lines; the
  path's steps 7, 9, 12)* The front end made uniform: (a) **recommended:** in the path's order —
  now only the keys of every box from the verbs' table (one slice, before step 5); Oggi's boxes
  as one declaration in step 7, the Elenco's in step 9, the looks in step 12; a script holds the
  counts so they only fall · (b) the current screens whole now, as a step of its own before step
  5 (several sessions; some props change again in steps 7 and 9) · (c) everything now, the
  obsolete pages too (they would be built twice). Answer «Q-559 a/b/c».
- **Q-560** *(the gaps on your screens; rule 1: what each type can do. **Rests on:** § 3 F3, F5,
  F6, F7, read on the open boxes — 66 readings on Oggi, 26 boxes in the Elenco)* Today a pasto, an assunzione, a
  sessione and an uscita have no note key (6 other types have it); a scheda shows none of its
  four actions; «Parti da» is on no current screen for 7 types; a deleted voce comes back only
  from the old bin page. (a) **recommended:** close them all by the table — every type shows
  every action its row says, in the same place; each one that changes what you see is drawn
  first as a round · (b) only the ones you name (write which) · (c) none now: with each place's
  step. Answer «Q-560 a/b/c».
- **Q-561** *(un-confirm, one place; a look on one piece, so a round follows your answer.
  **Rests on:** § 3 F1 — the band's tick tile on a pasto (`k-mtile k-tick`), the row's tick icon
  on 10 other types (`EntryRow.tsx` 720–727), both pieces you have seen; your W-121 «conferma e
  tolta conferma», twice)* A done thing goes back to previsto from two different places. (a)
  **recommended:** one place for every type — the actions row's tick, the pasto's band tile goes
  (drawn first on a pasto, an assunzione and a pesata) · (b) the other way: every type gets the
  pasto's band tile · (c) leave both. Answer «Q-561 a/b/c».
- **Q-562** *(the doors only an old page has; rule 1: the order. **Rests on:** § 3 — 38 rows of
  the table have their only door on an obsolete page: restore 16, «Parti da» 7, archive 5, the
  settings, a goal, the doppioni)* (a) **recommended:** they wait for the path — each old page's
  jobs move into the current places in steps 8–9, each door counted before its page goes · (b)
  bring forward now the ones you use (write which: e.g. the bin of deleted voci, «Parti da»).
  Answer «Q-562 a/b».
No question on the icons: W-156 is your rule already («dovrebbe essere una regola»); «Nell'Elenco»
becomes an icon in the round that draws the row (the icons' sheet first, design.md 3).

## Decided by Claude (17 Dec, «ap»; each undone by `git revert` of this folder's commits)
- The gym session and an area's day (`/[area]/[[...day]]`) are counted as current pages, the
  gym's finished view as old (PRD-55, Q-551 (a)); `inventory.mjs`'s older allowlist is not
  followed. Undo: change `CURRENT` in the review folder's `map.py`.
- «On a page» = reached in the reference graph from the page's default export: an upper bound,
  said in § 2. Undo: a narrower rule in `map.py`.
- Each type × action is settled on the screen (`reach.py` holds the screen facts typed from the
  crawl, each with its source), not by the graph — `act` takes its type as a string.
- Q-475 (a)'s two word keys at the day's end are not listed as defects (his pick of 12 Dec).
- «Salta» with no key (12 rows) is not a gap: his W-137 and Q-406 (a). The verb stays in the
  table (the state `skipped` is in his data: 16 esercizi saltati).
- No delta row and no build slice before his pick; Q-559…Q-562 used, Q-563 and Q-564 free.

## Critic pass — the study's five weakest points
1. **The screen count covers 12 of 19 entry types and no archived thing, no running session, no
   add.** 58 rows are «not seen». *Named, with the cut:* the first slice of any option seeds one
   voce of each missing type in a throwaway copy of the local data and reruns `crawl2.mjs`.
2. **«On a page» is an upper bound** (a bag of actions counts whole), so «58 verbs on a current
   page» may be fewer. *Fixed where it mattered:* § 3 rests on the screen, not on the graph.
3. **`reach.py` types the screen facts by hand** from four crawl outputs; a slip there is not
   caught by a test. *Named:* each line says its source file; the ledger option (a) asks for
   would read the crawl itself.
4. **«One of a kind» in § 5 is a first list, not the study per pair** W-122 asked for; the 58
   kit-internal pieces were not compared. *Named:* it is the first task of step 12 in (a), of
   step 4b in (b).
5. **The recommendation may again read him too small** — his «forse non coglievi la profondità».
   *Answered in the options, not settled:* (a) is whole (steps 7, 9, 12 named, a ledger that only
   falls) but slow; (b) is the same depth now; the choice is his (Q-559).

## Not in this change, until his pick
Any code; any look; the icons' sheet; the pairs' study; the CSS's place rules (step 12); the
obsolete pages; recipes and variants (W-208).

## Stop
**A:** his answers to Q-559…Q-562. **B:** none here (no look is built); each later round its own.
