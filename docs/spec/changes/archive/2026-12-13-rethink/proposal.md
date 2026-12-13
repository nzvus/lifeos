# Change 2026-12-13-rethink — the whole project thought again, then planned (a session only for this)

**Status:** opened 13 Dec by his W-190; **a planning session, no code.** It sets up how to plan, then
plans; nothing is built until his word on its result (stop C). It takes in change
`2026-12-13-condense` (paused at its task 2) and Q-520 (asked twice, not answered: it becomes a
question of phase 2 here).
**Zoom:** Z1–Z5 — the whole: names, folders, the model's engines, the patterns, the kit, the shells.
**ORCA cells:** none yet — phase 2 may change where an object, relation or action lives; each such
cell is named in its delta then.
**Premises checked:** «the writes go through many hands» — `src/core/verbs/index.ts` (`act`, line 85:
the one door, catalog things only) and `LIFEOS/review/2026-12-13/refactor/writes.mjs` (103 writes in
`src/core`, 5 with an undo; proposal of `2026-12-13-condense` «Task 2»); «the store on the phone
holds» — ADR-0069, trials 1 and 2 on his phone (BACKLOG W-187); «the old names are still
everywhere» — counted 13 Dec: 68 tracked files with `v1`/`v2` in their path, 476 lines in `src` and
`scripts` naming them (`git ls-files`, `git grep -iE '\bv[12]\b'`).
**Why:** W-190 (his 13 Dec, chat): «Secondo me va fatto tutto un, una sessione solo di, solo per
pensare e pianificare tutto, anche solo per impostare la pianificazione e poi pianificare e poi
eccetera. Quindi è un lavoro intensivo. Va pensato veramente bene […] si va pensato bene, anche se
questo significa rifare delle cose da zero. E pensando sempre alla velocità, l'efficienza,
l'efficacia, l'uniformità, l'astrazione, la generalizzazione, quindi risparmio del codice nel senso
che non copia e incolla ma astrare, quindi design pattern, tutte queste cose ben gerarchizzazione
ottima dei folder. Io ripulirei anche meglio la repo nel senso che rinominerei un po' di cose […]
vorrei qualcosa di veramente nuovo, fresco. […] Stupiscimi e non fare errori»; W-189 (the Piano and
Andamento must extend), W-187, W-178, W-122 (half the code), W-184 (proven well placed).
**And his W-192** (13 Dec): «ritmo e tutte ste cazzate sono cose deprecate. Quindi andrebbero fatte
da capo […] il piano sarebbe la cosa che userei di più […] alterno quasi sempre push e pull. Dovrei
aggiungere anche legs ovviamente. E pause»: in phase 2 the Piano's model (MOD-30…MOD-36, the words
ritmo · giornata tipo · ciclo) is **not a keeper** — it is designed again from zero, on his days
(Push/Pull every 1–2 days at 7–8, Legs and rest days to add; the same pasti back), and phase 3
says what of the old IDs and tables (`block`, `cycle`, `cycle_steps`) goes.

## What the session produces
One document a reader can follow from the reasons to the files: **the target** (what the project
is when done: its layers, folders, names, engines, how a new type, page or goal is added), **the
path** (rewrite or refactor, part by part, in order, each step proven equal on his export) and
**the ADR** that replaces the ones it overturns. Every claim in it is counted on the code or his
export (CLAUDE.md «Context, then plan, then work»), every number with its floor (floors.md).

## The scope, closed (his W-191: «cos'altro deve toccare… dimostrarmi che c'è un limite»)
**Why nothing is left out — argued from three premises, each checked by a script in phase 0:**
P1. every tracked file belongs to exactly one area of the table below (a partition of `git ls-files`,
1.562 files on 13 Dec: the script fails on a file with no area); P2. every quality an app can have is
one of ISO/IEC 25010's eight (suitability, performance, compatibility, usability, reliability,
security, maintainability, portability), and each has a row or is named «out» with its reason;
P3. every spec ID (371, and 365 ORCA cells: 736) and every open backlog item maps to a phase or to «dropped, why». Then the
scope cannot grow: a thing to touch is a file (P1), a quality (P2) or a promise (P3). Not a
machine-checked proof: argued from P1–P3, each counted.

**The reel's four goals** (`~/Syncthing/Hints/instagram/2026-12-11 hassan.builds_ DgwJk9zvRnI.md`, his
W-183, W-184), all four taken: **100× faster** (floors.md); **half the code, nothing broken** (W-122);
**every bug ever fixed a property test** — 219 `fix` commits, 0 property tests (12 test files draw
random inputs by hand); **every implicit invariant found, proven or broken by a counterexample** —
today 4 are written (CLAUDE.md «Invariants»), the rest live in code.

| Area | Today (counted 13 Dec) | Bold target | Its bound, argued from |
|---|---|---|---|
| Adding a thing | a type's key named in 28–38 source files (`sleep` 28, `water` 30, `steps` 38) | **1 file**: its registry entry | a new type must be said once; every other place reads the registry |
| App code | 115.585 lines (`condense.py`; W-187 said 116.416) | half | no bound for lines (floors.md 6): a rule and a count |
| Speed, bytes, reads | floors.json: 37 of 158 measured, 0 at their bound | every row at its bound | floors.md, per case |
| The data | 31 tables, 18 migrations, `v2` in the Neon branch, the job, the exports' folder | one name each, no `v2`; his data never lost | ADR-0003's invariant; a rename is a migration proven on his export |
| Names | `entries` 1.908 against `voce` 594, `catalog` 679 against `cibo` 878 in `src`; 68 paths and 476 lines with `v1`/`v2` | one word per idea in code, one in his screens; 0 `v1`/`v2` | the glossary, checked by script |
| Tests | 330 files, 41.865 lines, 0 property tests | every invariant and every past fix a property | a property per invariant: no fewer can cover them |
| The spec | 43.304 doc lines, 371 IDs (+ 365 ORCA), 69 ADRs, 10 open changes | one truth per decision, the IDs alive only | each ID read by a test or a script, or dropped |
| The process (Claude's side, W-184 (1)) | CLAUDE.md 1.780 + 1.199 words, rules 5.573, skills 5.118, 98 memories, the backlog 79.346 words, 8 hooks (+ 7 global) | a session reads only what its step needs | the step's IDs and files (P-062): no fewer can decide it |
| Tooling | 34 scripts (+ 15 data files), 9 baselines, 3 workflows, 22 remote branches | one tool per job, baselines at 0, no stale branch | the same partition as P1 |
| Dependencies | 13 + 15 dev | each one needed, current | a package with no import goes |
| Security, privacy, backup | isolation in `core`, a restore drill (`docs/runbooks/restore-drill.md`) | proven by tests, drilled on a date | ADR-0003, ADR-0057 |
| Data fills (found by P1, phase 0) | 24 one-off scripts and their data on his food (`scripts/data`, `fill-foods*.ts`, …) | each one run, then archived; the next fill a tool's input, not a script | a fill is data: one reader of a file, no code per fill |
| Offline, sync, the phone | ADR-0069: trials 1 and 2 passed | the outbox exactly-once by a random-input test | ADR-0069's four next trials |
| Efficacy (his jobs) | not counted yet | taps and screens per job at their least | the choices a job needs: one tap each, none more |

## The phases (each ends with what it hands to the next)
0. **Set up the planning** (his «impostare la pianificazione»). The criteria fixed before any
   option, each a number taken from the code by a script, with today's value and a target:
   speed and efficiency (floors.md: time, bytes, reads per page and action), efficacy (taps and
   screens per job he does, from his export), uniformity (one anatomy, one door: the hands of
   DT-65), abstraction (**the files touched to add a type, a field, a page, a goal** — the measure
   of W-189), code saved (lines, copies), the folders (a rule a script checks), the names (no
   deprecated word: `v1`, `v2`, the old pages). Also the scope's three checks (P1–P3 above) as scripts, and **the planning's own floor**: the plan is
   whole when P1–P3 give 0 unassigned. Hands: a table of criteria, their scripts, their values today.
1. **The inventory.** What the app does — every job he does, from his export and the current pages
   (rule 12: Oggi, Come valutiamo, Elenco) — and what it must keep: his data, the decided IDs of the
   spec, the approved looks. What is deprecated or dead (rule 12's old pages, the writes only tests
   call, the `v2` names). Hands: the jobs, the keepers, the list to drop.
2. **The target, on paper, from scratch.** Two or three whole designs, weighed on phase 0's
   criteria: the registry as the one source (MOD-01); one write door and one read door keyed by
   it (Q-520, task 2b); the time engine shared by Oggi, the Piano (a previsto is a voce by its time,
   MOD-15) and Andamento (a field of a type over a period); the shells (web, phone: ADR-0069); the
   kit; the folder tree and its names. For each: what adding a type costs, in files. Hands: one
   design picked, with its reasons; the Piano's and Andamento's models drawn on it as pictures on
   one of his days (memory model-as-picture), never their looks.
3. **The path.** For each part: rewrite or refactor, and why; the order; the proof of equal for
   each step (floors.md 5); what runs in parallel with his use of the app; the renames as one
   step. Hands: the tasks, the ADR, the questions — one thing each (memory one-question-one-thing).
4. **His word** (stop C), then the build starts on the first task.

## Phase 0's hands (13 Dec): the criteria, one script, today's values
`python3 scripts/criteria.py` (`--save` stores them in `scripts/criteria.json`, `--md` prints a
table); it reuses `floors.py`, `condense.py`, `check.py` and `inventory.mjs`, so a count has one
script. 2,5 s.

| Criterion (his word) | What is counted | Today | Target | Bound or rule | Gap |
|---|---|---|---|---|---|
| velocità, efficienza | floors.json rows by state | 158 rows: 37 measured, **0 at their bound**, 121 unmeasured | every row `none` | per row (floors.md) | open: phase 2 |
| efficacia | app lines by what the current pages reach (rule 12); pages | current 84.461 · door 8.555 · **old 6.254** · tests only 1.226 · dead 0; 23 door pages, 4 old | taps and screens per job at their least | one tap per choice a job needs | **open: the jobs are phase 1's**; no per-job count yet |
| uniformità | hands of one job (condense.py) | kind-name compares 115 · writes outside the door 162 · `set…` 30 · server actions 117 · history comments 1.113 · place-styled css 833 | one door each: 0 by hand | a job said once | open |
| astrazione (W-189) | files naming a type's key / a field's key / touched by a commit that added a page | type: median 9,5, max 45 (`session`), `sleep` 28; field: median 6, max 30; page: median **19** (23 pages; max 984, the first build) | type 1, field 1, page 1–2 | a new thing said once; a page is its route | open |
| codice risparmiato | lines by zone; jscpd; lint baseline | 115.585 lines (core 34.382, features 26.401, kit 20.942, app 16.753, css 15.071); 42 clones, 418 lines; 44 files in the lint baseline | half; 0 clones; baseline 0 | none for lines (floors.md 6) | open |
| cartelle | code files, folders, sizes | 703 files in 104 folders; 0 over 800 lines, 52 over 400; 7 folders over 20 files; depth 6 | a rule a script checks (phase 2 writes it) | none (floors.md 6) | open |
| nomi | `v1`/`v2`; word pairs in `src` | 68 paths, 476 lines; `entries` 1.915 vs `voce` 594; `catalog` 680 vs `cibo` 878 | 0; one word per idea | the glossary | open |
| test | test files; property tests; fixes | 330 files, 41.865 lines; **0 property tests**; 219 `fix` commits | an invariant or a fix, a property | one property per invariant | open |
| il processo (W-184) | words a session may read | CLAUDE.md 1.780 + 1.199 global; rules 5.573; skills 5.118; 98 memories; backlog 79.346; 8 hooks | a step reads only its IDs and files | P-062 | open |
| strumenti, dipendenze, dati | scripts, baselines, branches, packages, tables | 34 scripts + 15 data files, 9 baselines, 3 workflows, 22 remote branches; 13 + 15 packages, 0 named nowhere (a word match, rough); 31 tables, 18 migrations | one tool per job, baselines 0, no stale branch | P1's areas | open |

**The scope's checks today:** **P1** 1.562 files, **0 unassigned** — but the first draft of the
areas had none for the 24 data-fill scripts: P1 found a 14th area, now in the table above. **P2**
8 of 8 qualities named. **P3** 736 IDs and 58 open backlog items, **794 unassigned**: that number
is the planning's floor, at 0 when phase 3 ends. **What phase 0 does not count yet:** taps per
job (phase 1 lists the jobs from his export), the time and bytes of 121 floors rows, the
invariants the code holds unwritten (phase 1).

## Phase 1's hands (13 Dec): his jobs, the keepers, the list to drop
`python3 scripts/criteria.py --export "<his export>"` counts the jobs; export `(5)`, 12 Dec: 83 days
of data, the last 30 (13 Nov–12 Dec) typed on 31 days, 722 voci, **24 a day**.

**His jobs** (typed, last 30 days). «Repeats» = how many distinct things those voci are. The bound
is argued from P1 «the app cannot know what he did until he says it» and P2 «what repeats can be
offered ranked by his usual at that hour (MOD-51), its time is now (MOD-15), its amount his
standard»: a repeat costs **one choice**, a new thing one choice per riga.

| Job | A day | Voci | Repeats | What it needs him to choose | Taps, bound | Today |
|---|---|---|---|---|---|---|
| log a pasto | 7,4 | 222 (median 5 righe) | **38 distinct**; 155 from a pasto salvato | which pasto; a new one: each riga | 1 (repeat) · 1 + righe | not measured |
| a gym serie (in a sessione) | 5,4 esercizi, 466 serie | 163 | 22 esercizi, 3 schede | reps and load only when they differ from his standard | 1 per serie | not measured |
| acqua | 5,3 | 160 | **2** (250 ml 131×, 500 ml) | the amount | 1 | 1 (ACT-10; +250 · +500) |
| creatina, caffè | 2,4 | 72 | **2** | which | 1 | not measured |
| passi | 1,4 | 41 | — (a count) | the number | 1 + digits | not measured |
| sonno | 1,0 | 29 | 1 | bed, wake, quality | 3 | not measured |
| pesata | 0,6 | 19 | — | the kg (+ 3 yes/no, 18 of 19 the same) | 1 + digits | not measured |
| tragitto | 0,3 | 10 | 3 percorsi | which | 1 | not measured |
| the catalog: new marca, formato, ingrediente, pasto | 3,7 | 111 made, 49 edited | — | their fields (labels: memory complete-every-field) | per field | not measured |
| prices | 1,6 | 47 typed (121 imported) | — | the price | 1 + digits | not measured |
| close the day; week targets; skip a ciclo's step | 0,8; 0,1; 0,1 | 23; 4; 3 | — | one tap | 1 | not measured |
| read the day, judge, look back, plan ahead | daily | no trace in the data | — | — | 0 to see, 1 per level (PRD-19) | not measured |

**Taps today are not measured** (the gap of phase 0). The phone's `timings` (ADR-0067) start in the
next export and give the taps that write, per page; a Playwright run per job on local data gives
the rest. Gap: **open**, measured before phase 2 weighs a design on efficacy.
**What the jobs say for the target:** nearly everything he logs is a repeat — 38 pasti for 222,
2 drinks, 2 doses, 3 schede, 3 percorsi. The add's first answer is «your usual, now», not a search.
**The Piano is not built** (his 13 Dec, chat, verbatim: «Il piano non è usato perché non è
implementato, genio del male.»): its page is «vecchia», a ritmo or a ciclo is set only on an old
object page (`block-actions.ts`, `cycle-actions.ts`), «Salva come giornata tipo» has no button
(MOD-31). So its 0 voci from a ritmo say nothing of his need: **a count on his export measures
only what is built**; a job with no screen yet (the Piano, Andamento, Obiettivi) gets its need
from his words (W-189, W-32, W-154, W-181), never from its use. He planned 19 pasti and 18
esercizi by hand in 30 days without it.

**The keepers** (nothing here is touched without proof on his export):
- **His data:** 15 tables with rows (entries 2.101, entry_values 4.213, entry_lines 2.641,
  entry_line_values 26.905, training_sets 1.948, catalog_items 631, catalog_values 6.428,
  catalog_parts 309, price_observations 233, decisions 81, cycle_steps 35, cycle_step_items 21,
  goals 9, money_movements 2, settings 1), his account, and `timings`.
- **The decided spec** (but not the Piano's model, W-192): 371 IDs + 365 ORCA cells (P3 gives each a phase); 165 «Today: built»
  lines; 56 WHEN/THEN rules and CLAUDE.md's 4 invariants (the properties' first list, with
  the 96 `throw`/refusals in `core`); the 22 «Refused» in BACKLOG (never offered again).
- **The approved looks:** the 5 pages marked «rifinita» (Oggi, an area's Oggi, the two Elenco,
  Come valutiamo) and the kit's 100 committed photos (PAT-94).

**The list to drop** (candidates: phase 3 decides each, with its proof):

| What | Size | Why it can go | Check before |
|---|---|---|---|
| 14 kit files only the gallery shows (Capture, ContextLine, Done, EmptyState, EntryHeader, Forms, MeasureTree, MeasureView, SortChips, Timer, Unknown, Why, timer, why) | 1.141 lines | no current page reaches them | inventory.mjs «old» |
| the 7 replaced pieces (`replaced.json`: EntrySheet, Composer, FinishSheet, GymDone, Capture, Find, ObjectForm) | 1.395 lines | each has its successor | their doors at 0 (memory delete-needs-coverage-count) |
| code only tests call (v1 parity 437, legacy Piano tables 172, …) | 1.226 lines | v1 retired (DT-42); the 4 old tables dropped by 0011 | his old files: loaded once more, or kept as data |
| 5 writes only tests call (linkEntryItem, moveEntry, setUserKindArchived, saveDayToStep, reorderExercises) | — | no screen calls them | saveDayToStep is MOD-31: kept as a model, rewritten |
| 5 empty tables (kinds, entry_links, receipts, money_lines, receipt_aliases) | 0 rows | product.md §4 «Not now», Q-17 (a) | a migration (rule 1: his word) |
| `v1`/`v2` names: 68 paths, 476 lines, the Neon branch, `migrate-v2`, the exports' folder, the export's format name | — | his W-190 | a rename is a migration and a job: one step |
| 22 old pages | — | rule 12: redone whole, not dropped — their jobs move into the current places | each job's door counted |
| 24 data-fill scripts | — | each ran once | kept in git history; the next fill is data |

**Fixed on the way (a twin):** `docs/spec/page-states.json` listed 6 routes deleted long ago and
missed `/[area]/percorso/nuovo`; corrected, `map.md` rebuilt, ARCHITECTURE's «24 old» → 22.

## Phase 2's hands (13 Dec): three designs, one pick, the Piano and Andamento on his days
**Read for it, whole:** this proposal and tasks; BACKLOG W-187 (its blocks), W-189…W-192, W-178,
W-122, W-184, W-154, W-181, W-32, Q-520; `product.md`, `model.md`, `patterns.md`,
`domains/plan.md`, `domains/data.md` (§1–§6); ARCHITECTURE.md; ADR-0061, 0066, 0069; the condense
change (proposal, tasks, delta); memories rule-01, rule-12, model-as-picture,
usability-study-before-a-screen, one-question-one-thing. **Not read whole:** `domains/food.md`,
`training.md`, `body.md`, `visual.md` — they hold formulas and looks, which no design here
changes (they stay specialisations, MOD §8); read whole in phase 3 for the parts each step moves.
**The picture:** `LIFEOS/review/2026-12-13/rethink/phase2.html` (his 10 Dec, blocks A1…F).

**The lines it rests on.** MOD-01 «Every type of thing is declared once in a registry … with one
shape»; PAT-24 «Every verb is one function … each result carries its exact undo»; MOD-15 «The time
decides the state»; MOD-56 «every number drawn … is a measure × a frame × a level»; ADR-0069
«every action is a `core` function with a typed input that both shells bind, a screen is a pure
piece (data in, intents out), an insert may be given its id»; W-187 «riutilizzare al massimo»,
«molto più responsiva e veloce»; W-189 «come dobbiamo impostare adesso il lavoro in modo che
possiamo estenderlo»; W-192 «ritmo e tutte ste cazzate sono cose deprecate … alterno quasi sempre
push e pull … aggiungere anche legs … e pause».

**The spine, the same in every design** (so it is not what the designs are weighed on):
1. **One registry, one shape** (MOD-01 as written, not as built): today three shapes — `Kind`
   (`core/kinds/kind.ts`, 20 voce kinds in `builtins.ts`), `CatalogType` (`catalog.ts`, its own
   zod), signals (`signals.ts`, read by one test) — and a type's words, «cos'è» and box hands
   outside it. Target: a type is one entry holding its words, its fields, its «cos'è», its box
   slots and its storage. **Adding a type: 1 file, 2 when it computes something of its own** (a
   specialisation, MOD §8). Today the pesata's key is in 23 non-test files (7 pages, 6 in
   `features`, 7 in `core`; `git grep`, 13 Dec).
2. **One write door** (PAT-24, Q-520 (a)'s shape): every write a verb — name, typed input checked
   against the registry, the owner, an id it may be given, its exact undo. Today 103 writing
   functions, 5 with an undo (`writes.mjs`). The verb is also the command a phone sends (ADR-0069).
3. **One read door:** «a field of a type over a frame» (MOD-56's measure × frame); Oggi's day,
   Andamento's period, a goal's check and the Piano's forecast are the same read with another frame
   or with the previsti counted. Today 79 `read…` functions; the 9 goals hold 9 hand-made `source`
   words (`steps`, `study`, `fatPerKg`, …; his export `(5)`).

**The three designs** (where the data lives and how a screen gets it):

| | 1 · Refactor in place | 2 · The app holds his data (pick) | 3 · The log is the truth |
|---|---|---|---|
| What | the condense plan: the spine under today's server pages and 117 actions; a phone shell later, as ADR-0069 wrote | one client app over `core` on a local Postgres (PGlite, OPFS, in a worker) in both shells — the phone (Capacitor) and the browser; every verb runs locally and goes to an outbox; one server route replays it through the same `core` on Neon and answers what changed since | as 2, but the commands are kept for ever and the tables are rebuilt from them |
| A tap | ≈ 350 ms of server work (ADR-0066's measure) | **5,7 ms** a write on his S22 (OPFS trial, W-187) | as 2 |
| Without network | nothing | works; «da inviare» | works |
| Write paths | the door + 117 actions (3.242 lines) + the phone's bindings | the door + 1 sync route | the door + 1 route |
| Pages written twice | 35 (server for the web, client for the phone) | 0 | 0 |
| Goes away | little in the web shell | the actions, ADR-0066's held pieces and W-183's kept reads (1.075 lines: `conditional.ts` 530, `kept.ts` 199, `store.ts` 94, `held.ts` 83 + 113 + 21, `reads-store.ts` 35), 126 `revalidatePath` | as 2, plus projections added |
| His data | tables as today | tables as today; the server stays the copy of record, dumped daily (ADR-0003) | changes form: the export, the dump and the restore drill redone |
| Risk | low | medium: the desktop browser's OPFS not tried; a new device loads his data once (4,9 s on the phone); a browser's storage cleared before its outbox left loses those writes | high: every command readable for ever |
| A type added | 1–2 files (the spine) | 1–2 | 1–2 |
| Taps per job | not measured (phase 1's gap): no design changes them | | |

**Pick: 2.** It is the only one that meets his «molto più responsiva e veloce» at the bound of a
tap — argued from P1 «a tap must write his voce somewhere» and P2 «the nearest place is the phone's
own store»: a tap costs one local write and a redraw, nothing over the network (floors.md: the
bound; the 5,7 ms is measured, the redraw not yet). It writes each page once (1 writes 35 twice),
and it is ADR-0069's own consequences taken to the end: «a screen is a pure piece», «every action
is a `core` function both shells bind» — the web becomes the same app in a browser, not a second
app. 3 adds a forever-readable log for a gain (history, merge) one person with one phone does not
need; 2 keeps its useful part: the outbox is the log until the server has it, and undo is the
inverse verb. **What 2 changes of past decisions:** ADR-0069's «the web stays server-drawn» (its
option A kept two kinds of page), ADR-0066 (B's held pieces go: nothing is sent at a tap), DT-60
(already replaced by ADR-0069), ADR-0019. A new ADR replaces them at stop C. **Its gaps:** the
browser's store (a trial on his desktop, as trials 1–2 were on the phone); a new device's first
load; the outbox exactly-once (ADR-0069's random-input trial); taps per job (open).

**The Piano, from zero** (W-192; picture block D). On his export `(5)`, 13 Nov – 12 Dec: 16
sessioni, Push and Pull alternating; between two, 2 days in 10 of 15 gaps (1 day 3, 3 days 2); the
start's median 08:18 (middle half 07:24–10:39); «Preworkout Savoiardi» a median 32 min before (20
times); creatina 30 times in 30 days; the porridge on 23 of 30 days. The model: **one object to
make, the sequence** — an ordered list that advances when he does a step, never by date (Push ·
pausa · Pull · pausa · Legs · pausa), each step carrying what goes with it at a time relative to it
(the Preworkout 32 min before); a pausa is a step. **Everything else is not set up: it is his usual,
offered** — for a coming day the proposal engine (MOD-51) draws dashed what he does at each hour;
a tap keeps it, as a previsto voce (MOD-15). Changes are verbs on a day (move, «oggi pausa»,
«come martedì»), each with its undo. Goes: ritmo, giornata tipo, ciclo — the words, `block`,
`cycle`, recurrence; his 35 `cycle_steps` and 21 items are read into his sequence, then archived
(a migration: his word). Words are his (Q-522).

**Andamento** (block E): every chart is the read door with a period; a goal is a bound on that
read (type · field · aggregate · frame · bound), under the macro goal (W-154); a forecast is the
same read after now, with the previsti. On his 30 days: sleep median 6 h 50 (28 nights), weight
77,0 → 77,0 kg (18), steps median 8.000 (26 days), vitamin D 1,5 of 15 µg (W-181).

**The folders and names of 2** (a rule a script checks, floors.md 6 — no bound for an order):
```
packages/model    the registry: every type, its fields, words, «cos'è» (was core/kinds, i18n by type, about.ts)
packages/core     door/ (verbs), read/ (the read door), engines/, db/ (schema, migrations), sync/;
                  one folder per specialisation: food/, training/, sleep/, energy/
packages/kit      the pieces, each with its own CSS (rule 07)
packages/app      the client app: places/ (oggi, elenco, piano, andamento, obiettivi), shell/
shells/web        Next: the app built static + routes auth, sync, health, tempi
shells/phone      Capacitor
```
Imports one way: model ← core ← app; kit ← app; the kit imports neither. Rule: a folder ≤ 20 files,
depth ≤ 3 under a package, every name a glossary word, no `v1`/`v2` (68 paths, 476 lines today).
Which words the code says (his screens' Italian, or English) is Q-523.

**Q-520:** every design takes (a)'s shape (the spine's door, the five storages under it); his word on Q-521 settles it too.

## Phase 2, the Piano again (13 Dec, his W-193 over Q-522)
His words (BACKLOG W-193, whole): «vorrei essere in grado di pianificarmi proprio le giornate …
Ha senso che se vado in palestra mangio di più … deve essere libera, non deve avere
necessariamente lo storico … non deve vedere solo il tempo, ma anche le altre cose». The first
model (a sequence that runs by itself + his usual filled in) is set aside: it was led by
history, and **his history says the opposite of his wish** — on 29 days with food logged
(13 Nov – 11 Dec) the gym days' median is 2.448 kcal (15 days), the others 2.675 (14), the day
after the gym 2.752 (12).

**What a planned day must weigh** (each: where the spec or code already has it; picture block G):

| Thing | His words | Already there | Gap |
|---|---|---|---|
| when | «mi alleno sempre agli stessi orari» | PAT-97 (the rail after now), MOD-15, PL-11 (wake, bed) | none |
| the gym or not, which scheda | «questa giornata voglio andare in palestra» | the next scheda by occurrence (`engines/planning/cycle.ts`), PL-52 Legs overdue (`idleSteps`) | becomes a suggestion, never placed by itself |
| what he eats, and how much | «voglio mangiare di più, voglio mangiare queste cose» | MOD-51 (his usual), FD-20 (the day's targets), MOD-61 (a day judged from its voci, previsti counted: DT-12) | the targets do not follow the day: BD-31, PL-61 → Q-525 |
| what the gym costs | «se vado in palestra mangio di più» | BD-13 (a session's cost), BD-16 (a previsto session in the day's spend) | split over the week: MOD-64 with the week as frame (Q-525 (a)) |
| a commitment | «ho un impegno quindi non lo fa» | the «attività» type with a category (DT-52), away since 29 Nov | back from away, as a busy span (Q-524 (a)) |
| a day to start from | «robe preconfigurate» (W-192) | MOD-14 «Salva come», PL-43 «Copia ieri» | a saved day: one verb, «come martedì» |
| sleep before an early gym | — (his 07:24–10:39 starts) | PL-11, the sleep voce | drawn, not judged (PRD-23) |
| water, creatina, caffè | — | the dock (PAT-99), his usual | none |
| what is in the house, the weather | — | product.md §4 «Not now» | out |

**The model (Q-524 (a)):** the Piano is the coming days, each made like Oggi and free; only
previsto voci are stored (MOD-15) — no sequence, ritmo or ciclo object; the app suggests (the
next scheda, his usual, a saved day) and judges the planned day before it happens; nothing moves
by itself. The targets (Q-525 (a)): the week's kcal kept (the goal's pace), split over its days by
what each holds (MOD-64, the week as the frame), protein the same every day — so moving the gym
moves the food. The size of the split comes from BD-13's session cost: not computed here.

## What the phone adds (13 Dec, his W-194 «cosa potremmo fare in più?»)
Ranked by the taps it saves on his jobs (phase 1's counts, 30 days); each a lead to try on his
phone, as trials 1–2 were (ADR-0069's report gives leads, not facts):

| Extra | His job it serves (30 days) | What changes | Needs |
|---|---|---|---|
| Health Connect: steps | passi typed 41 times | 0 taps: read every hour, typed only to correct (MOD-54's «native shell», BD-40) | the plugin, trial 4 of ADR-0069 |
| Health Connect: sleep | sonno every morning (36 of 62 typed by him) | proposed from the phone's night, one tap to keep | a source that writes it (a watch, or Samsung Health's own): his answer |
| a home-screen widget | acqua 160 voci (the most), creatina · caffè 72 | one tap without opening the app (the dock's chips, PAT-99) | the shell |
| notifications from the plan | the Piano's previsti (Q-524) | «Preworkout ora» 32 min before the gym; «la giornata è aperta» at night | local, no server |
| the gym's place | sessione 16, tragitti Casa-Palestra 10 | arriving offers «Inizia Pull»; the walk there logged with its distance | location, his yes (privacy) |
| the camera, native | catalog 111 made, labels typed by hand | barcode faster; a label read offline (deterministic, PRD-27) | a study: which reader |
| a smart scale or a watch | pesata 19 | read through Health Connect | only if he has one |
| hunger after a pasto | his «ho un sacco fame» (W-194) | one tap 1–5 an hour after, to find what keeps him full | product.md §4 «Not now» lifted: his word |

**Andamento, as drawn (block E), for his case:** one read — a field of a type over a period —
gives every chart; his weight 75,5 → 76,9 kg (weekly means, 3 Nov – 12 Dec) beside the pace his
goal asks (−0,37 kg a week), and the kcal of each week against the target the learnt expenditure
gives (BD-20; not computed here); a goal is a bound on such a read (W-154); a forecast is the same
read after now, with the Piano's previsti. Where the extra kcal came from is the same read cut by
pasto (MOD-61's parts), so the week says which pasti carried it.

## Phase 2 settled (13 Dec, his «yc»)
- **Design 2** (Q-521 (a)): one client app holding his data, in the phone and the browser; the spine
  (one registry shape, one write door with undo, one read door); one sync route.
- **The Piano** (Q-524 (a), W-193): coming days made freely like Oggi, the app suggests and judges,
  nothing placed by itself; an impegno is the «attività» type back from away. No sequence, ritmo,
  giornata tipo or ciclo object.
- **The food follows the day** (Q-525 (a)): the week's kcal kept, split by what each day holds;
  protein the same every day. Changes BD-31 and PL-61 (their delta in phase 3).
- **One page of il tempo** (Q-527 (a), W-195): day · week · month, the past solid, the future dashed
  and changed in place, the sessione opened from it; five keys kept, Oggi in the middle — Piano,
  Oggi and Andamento open it at another zoom and place (PRD-16 built as one page).
- **Words** (Q-523 (a), Claude's): the screens' Italian for domain things in code and tables,
  English for programming words; `v1`/`v2` gone; the table renames a migration (his word then).
- **Not settled here, for phase 3's order:** the phone's extras (W-194, «What the phone adds»);
  hunger 1–5 back from «Not now» (his word when its step comes).

## Phase 3's hands (13 Dec): the path
**Read for it, whole:** this proposal and tasks; BACKLOG W-187, W-189…W-195, the macro sessions'
table, Q-521…Q-527 (Done); `domains/data.md`, `domains/plan.md` (§1–§3, §7–§8); ADR-0019, 0066,
0069; the condense change's tasks; ARCHITECTURE.md; `scripts/criteria.py` (P3). **Read by their
IDs' headlines only** (every ID listed, `check.REQ_DEF`, 736 lines): `food.md`, `training.md`,
`body.md`, `visual.md` — no step changes a formula or a look of theirs except BD-31 (read whole);
each is read whole by the step that moves its files. **Counted for it (13 Dec, `git ls-files`,
`wc -l`, no tests):** `src/app` 16.753 lines (pages 4.566, action files 3.075, `_server` 312);
`core/plans` 2.170, `engines/planning` 651, `features/plan` 545; `core/convert` 2.645; the held
and kept pieces 1.075 (`conditional.ts` 530, `kept.ts` 199, kit `held.ts` 113, `store.ts` 94,
`held.ts` 83, `reads-store.ts` 35, `_server/held.ts` 21); 103 `revalidatePath`. His old Piano on
export `(5)`: 8 cicli (5 archived), 3 blocchi (Push, Pull, Legs), 35 steps, 21 items, **0 voci
written by them**; the 5 empty tables 0 rows each.

**Rewrite or refactor — the rule.** A part is **refactored** (moved and reshaped, its tests unchanged)
when design 2 keeps what it computes: the engines, the formulas, the presenters, the kit, the
schema. It is **rewritten** when design 2 removes the ground it stands on: a server page's loader
and its actions (the place reads and writes through the doors, on the device), the old Piano
(Q-524 (a): no ritmo, ciclo or giornata tipo), ADR-0066's held pieces (nothing is sent at a tap).
Counted so: about 83 % of the code is kept by refactor (W-187 (d): `core`, kit, `features`
minus 8 files, `i18n`), and what is rewritten is the web shell's 16.753 lines and the Piano's 3.366.

**The proof of equal, one tool for every step (floors.md 5).** `scripts/replay` (built in step 2,
then kept): his export loaded into a PGlite copy, every current page rendered at a fixed clock
(13 Dec 21:00, Europe/Rome), its DOM text and its data written to `LIFEOS/review/<date>/replay/`;
a step is equal when the files before and after are byte-equal, with **no test edited, skipped or
deleted** and the whole suite run on both sides. A move to the client (steps 7, 9) compares the
server page's output with the place's on the same export, plus the pixel compare at 360 with his
approved photos (memory pixel-compare-before-after). Each door adds **properties** on random
inputs (the reel's third goal): a verb then its undo leaves every table as it was; the sync gives
the same tables on both sides whatever the losses, repeats and order; the week's split sums to
the week (totals = parts).

**The path** (one change folder and one PR each, when it starts; ID order is the order of work):

| Step | What | Rewrite or refactor, why | Proof of equal | While he uses the app |
|---|---|---|---|---|
| **0** | The trials owed: OPFS in a worker in his desktop Chrome (the pass lines of ADR-0069); a new device's first load of his data, timed | — (trials, no app code) | the pass lines, fixed before | nothing changes — **done 13 Dec**: 4 of 4 met (W-187 «Step 0»); the first load's bytes an open row for step 6 |
| **1** | **The food follows the day** (Q-525 (a)): the week's kcal split over its days by what each holds (BD-13's session cost, a previsto session counted), protein flat — on today's Oggi | refactor: one pure engine in `core/energy`, today's screens | property: the days sum to the week's kcal; replay equal on every day with no session | his targets change the day it merges (his «sto ingrassando»: first) |
| **2** | **Names and folders** (Q-523 (a)): `packages/{model,core,kit}`, `shells/web` (today's Next app as it is); the domain words in Italian, `v1`/`v2` out of code, paths and scripts; table names untouched (Drizzle maps the new TS names to the old tables until step 8) | refactor, mechanical: one rename map applied by a script | the map's inverse applied to the new tree gives the old tree byte-equal; the suite's count and results equal; replay equal | one deploy, nothing on his screen moves |
| **3** | **The registry, one shape** (MOD-01): `Kind`, `CatalogType` and signals one entry each — words, fields, «cos'è», box slots, storage; the 115 compares by name read it (condense task 5) | refactor (strangler: the new shape first, the old ones read it, then go) | replay equal; every type's derived facts printed old and new, equal; files naming a type's key: median 9,5 → 1–2 (`criteria.py`) | nothing moves |
| **4** | **One write door** (PAT-24): the 103 writing functions as verbs — typed input checked by the registry, the owner, an id it may be given, its exact undo; each verb also writes its command (the outbox's row) | refactor: the old functions call the door until their callers move, then go | property per verb: do then undo = before; replay equal; writes outside the door 162 → 0 | the 117 actions still answer, now through the door |
| **5** | **One read door**: «a field of a type over a frame» (MOD-56); the 79 `read…` and the 9 goals' `source` words become reads of it (condense 2b) | refactor | replay equal; reads per page not up (`reads.db.test.ts`) | nothing moves |
| **6** | **The app holds his data** (ADR-0070): `packages/app` — PGlite on OPFS in a worker running `core`; sign-in; the first load; the outbox and the one sync route (replays commands through the same door; device + command id; «what changed since»); his isolation on both sides (DT-30) | **rewrite** (nothing like it exists) | property: two databases equal after any losses, repeats, reorders (ADR-0069's trial 4); the restore drill unchanged; the daily dump of the server unchanged | reached at one route only, his old pages unchanged |
| **7** | **Oggi in the app** = il tempo at the day zoom (Q-527 (a)), its approved look kept (rule 10) | the loader (`day-page.tsx` 719, `actions.ts` 629, …) **rewritten** as a place over the doors; `features/day`'s presenters and the kit **refactored** (moved) | the server Oggi's data and the place's equal on his export; pixel compare with the approved photos; the tap timed on his phone (floors: a write 5,7 ms + the redraw) | Oggi switches in one PR, the old page deleted in it; undo: revert |
| **8** | **Il tempo zoomed out** (Q-524, Q-527): the week ahead (free days, suggestions, the impegno = «attività» back from away), the weeks behind (Andamento: every chart a read), the obiettivi as bounds on a read (W-154), the sessione opened from it; **one migration**: the old Piano's tables out, the 5 empty tables out, every table renamed to its word (Q-523) | **rewrite**: `core/plans`, `engines/planning`, `features/plan` (3.366) go; the old Piano, Andamento, ciclo pages go | a usability study first (memory usability-study-before-a-screen), his look; the migration dry-run on his export (memory dry-run-migration-on-export), counts per table equal | his old Piano is unused (0 voci from it); Andamento's old page until this PR |
| **9** | **The rest into the app**: Elenco (approved look kept), Come valutiamo, Profilo, the add's last doors; the 22 old pages' jobs into the current places, each door counted (memory delete-needs-coverage-count); the 14 gallery-only kit files and the 7 replaced pieces out | loaders rewritten, pieces refactored | as step 7, per page | one place per PR |
| **10** | **The server down to its routes**: auth, sync, health, tempi, the static app; the 117 actions, the held pieces and the Neon layer (876: all of the 1.075 but `kept.ts`, which moves to the device, item 6 of «the backlog through the path»), 103 `revalidatePath`, ADR-0066's code out | delete (their callers are gone) | the build; every page's bytes and the floors rows re-measured | nothing he sees |
| **11** | **The phone shell** (Capacitor, ADR-0069's trial app grown): the same app; Health Connect's steps (41 typed in 30 days → 0), then the extras of «What the phone adds», one at a time, each his word | new, small: the shell only | trial 3 (sign-in in the web view), trial 5 (a week of steps) | installed by cable beside the browser |
| **12** | **The kit and the use**: the CSS with its piece (condense task 8, rule 07; 833 place rules), the comments' trial (task 7), the usability review (macro session 12) | refactor | pixel compare of every gallery photo | nothing moves, or his look approved |
| **13** | **The spec and the process**: every ID read by a test or a script, else dropped; P3 kept at 0; W-184, W-174 | — | `check.py`, `criteria.py` | nothing he sees |

**Why this order.** Step 1 first: it is the only step that changes his days at once (W-194: his
weekly weight 75,5 → 76,9 kg against a goal of −0,37 kg a week) and it needs nothing else — a
planned session is already a previsto voce (BD-16). Steps 2–5 before 6: the app on the device runs
`core` itself, so `core` must have one door in and one out before a second caller exists, or every
writing function is bound twice. Names before the doors (step 2) so the new code is written once
in its final words. Oggi (7) before il tempo zoomed out (8): the day zoom is Oggi, the approved
look, and the week and month are the same page drawn wider. The server shrinks (10) only after its
last caller moved; the phone shell (11) after the app is whole — it can move before 9 if he asks.
**The macro sessions meanwhile:** a fix inside a kit piece or a presenter runs any time between
steps (it moves with its file); a fix in a page's loader or action waits for its place's step
(7 for Oggi's, 9 for the Elenco's), or it is written twice. Sessions 10 and 11 are step 8;
session 5's speed is steps 6–10; session 8 is steps 2–5 and 9.

**The lines, against W-122's half** (no bound for lines, floors.md 6: a rule and a count; 115.585 today,
target 57.792): what the path removes by count — the web shell's actions and held pieces about 3.950 (`kept.ts` stays),
the Piano 3.366, the old pages and their pieces about 8.800 (old 6.254, gallery-only 1.141,
replaced 1.395), the tests-only code 1.226, the converter 2.645 if Q-530 (a) — **about 20.000, 17 %**.
The rest of the half is the hands made one (the 115 compares, 117 actions as one binding, 833 CSS
rules, 1.113 history comments): steps 3, 4, 10, 12, each with its count in `criteria.py`. Gap:
**open**, the next cut named per step; half is not promised before step 12 is counted.

**Floors.** The path re-measures every one of the 158 rows (steps 7–10 change every page and
action); a row's bound is argued in the step that moves it. The tap's bound for design 2 is argued
in phase 2 (P1 «a tap must write his voce somewhere», P2 «the nearest place is the device's own
store»): one local write (5,7 ms on his S22) and a redraw, not measured yet.

**P3 at 0:** every spec ID and open backlog item now names its step, «standing» (a rule every step
keeps: the process, the looks' rules), «done» or «dropped» with why — `scripts/criteria.json`
`phase_of`, 787 entries after the sweep of 13 Dec (736 IDs, 51 open items), made by
`LIFEOS/review/2026-12-13/rethink/phase_of.py` from rules by file and prefix plus 117 named by hand
(66 IDs: the Piano's, the doors', the data's; 51 open items, each by its «Sweep 13 Dec» line); the
rules are in its header. Today: 354 in step 3 (the ORCA rows the registry holds), 125 in step 2, 66
in 9, 50 in 12, 33 in 5, 27 in 8, 26 standing, 40 dropped, the rest one to 15 a step. Dropped: MOD-30…MOD-36, PL-01…03, PL-20…21, PL-30…33, PL-70…72 and the ORCA cells of
OBJ-30…32 (W-192, Q-524 (a)); DT-60, DT-62 replaced by ADR-0070.

**The ADR:** `docs/decisions/0070-one-app-holding-his-data.md`, **proposed** — accepted at stop C. It
replaces ADR-0019, ADR-0066 and ADR-0069's «the web stays server-drawn», and DT-60, DT-62.
**The delta:** `delta.md` (BD-31, PL-61, the Piano's IDs, PRD-16, PAT-03, PAT-97, DT-60, DT-62).
**Questions (one thing each): Q-528…Q-533**, in BACKLOG «Needs your answer».

## Phase 3, the backlog through the path (13 Dec, his words over phase 3's report)
His words (chat, 13 Dec, verbatim, whole): «I visto anche nel backlog perché va considerato anche
quello. Probabilmente va fatto un triage perché ci sono altre cose che forse vanno considerate nel
refactoring e a sto punto facciamo direttamente, non lo so.» **Read as (Claude):** phase 3 placed
the 62 open items by their heads only; each is read whole (`/triage tutto`, 13 Dec) for what it
asks of a step's design, what is done inside a step directly, and what stays a later fix.
**Contradicts, his later words win:** W-178 (12 Dec) «magari dopo che abbiamo corretto un po' di
cose» against W-190 (13 Dec) «una sessione solo per pensare e pianificare tutto»: the planning
first, as he said last; the defects get a slot of their own right after step 1 (below).

**What the backlog changes in the path** (each read whole in BACKLOG; the item's ID is the source):
1. **One shape for «a thing with named variants»** — a cibo's marche (ADR-0068), a pasto's ricette
   (W-159), a thing's porzioni (W-119 (5), Q-383 parked by him), the dock's amounts (Q-385): Claude's
   10 Dec reading already said «the same idea». **Step 3**'s registry leaves one slot for it
   (a type declares whether its things have variants and what a variant may override), so the
   ricette and porzioni are later an entry, not a new mechanism; its study and question come
   before step 8, whose one migration carries its table if he wants it then.
2. **A value is a band with its source** — a stima with every field as a range (W-55, W-56), a
   value judged on his usual and on a standard (W-162, Q-446 (a)), ranges as bands (memory
   most-scientific-model). **Step 3**: a field's value type holds low · high · source · confidence
   (MOD-12 already stores source and confidence), so a stima is a pasto whose values are bands.
3. **Each type × each action, one gesture** — confirm and un-confirm on every type (W-121 (2), said
   twice), a tap and a hold that clash (W-177 (1)), a standard action is its icon (W-156), every
   in-place opening by one rule (W-148 (4)). **Step 4** builds this table as the registry's verbs
   (the door knows each type's actions), so the places in steps 7–9 draw them from it; the looks
   stay step 12's.
4. **A read gives its parts** — every voto bar split like the macro bar by what makes it, previsti
   hatched (W-180, W-54 (5)), a thing's voto in its context (W-25, Q-181 (a)), Andamento's «where the
   kcal came from» (phase 2, block E), the micros' mean over a period (W-181), a goal on any measure
   (W-154), the best and likely hours on the clock (W-133). **Step 5**'s read door answers a value
   **and its parts** by a partition (voce, riga, esercizio, pasto), the previsti apart (MOD-61):
   one read for all of them.
5. **The stati of a cibo** (W-166 «può essere sia crudo e surgelato», W-167 «va ripensato…», W-141
   M2–M9, W-165 (2)(3)): the start as bought is a set, not one of four; his own stati with his
   factors. A model change: its study (session 3, «think first, build nothing») goes before step
   8, so its storage rides in the same one migration.
6. **Speed on the device** (W-183, W-185, the kept pieces of DT-63): in design 2 the server's
   reads and sends leave, but the computing moves to his phone — Oggi's page data took 49 ms warm
   on this desktop (W-185, slice 5e), a phone is slower. So **step 10 does not delete
   `core/db/kept.ts`**: the kept pieces move to the device with `core`; step 7 times Oggi's
   compute on his S22 and the floors row decides whether they stay. `conditional.ts`, `store.ts`
   and the held pieces still go (they serve Neon and the server only).
7. **The gym's waits** (W-54 (2) «c'è un caricamento… rallenta tutto», W-132 the sound with the
   screen hidden): design 2 answers both at their cause — a tap writes on the device (step 6),
   and the phone shell can ring a local notification when the pausa ends (step 11). The sessione
   moves into the app with il tempo (step 8), its pieces as they are.
8. **An export of a part** (W-160): with the data on the device, a part is a read over the local
   store; it goes with the export and the sync in **step 6**, not session 13.

**A defects slot, step 1b** (between steps 1 and 2; W-178's «dopo che abbiamo corretto», the
third-time rule): the open defects of pieces he uses today, each inside a kit piece or a
presenter, so nothing is lost when the places move — the «cos'è» tile's cut text and its «?»
(W-131, **the third time**, with W-141 (2), W-150), a voce on its way drawn in the old look (W-153
(2)), the toasts that go past the page on a scroll (W-130's defects), the price tile (W-149 (5),
Q-437 (a), Q-436 (a)), «Senza orario» seen (W-11), the «cos'è» rows of the card's open pieces
(W-173 (3)). Each one measured on the screen first; none is a new look.

**The macro sessions, folded into the path** (the session table is rewritten so in BACKLOG):
1 Cibi: i dati → his data lane + step 9 · 3 gli stati → study before 8, the look in 9 · 4
l'aggiunta → 7 (the add on Oggi), the variants' study before 8 · 5 velocità → 6–10 · 6 la scheda
del giorno → 1b and 7 · 7 la palestra → 1b and 8 · 8 i vecchi moduli → 2–5 and 9 · 9 le stime →
3 (bands) and 8 · 10 il Piano, 11 Andamento → 8 · 12 usabilità → 4 (the actions' table) and 12 ·
13 processo → 13, with W-174's small jobs any time.

## Not in this session
Any code; any look; the Piano's and Andamento's screens (their models only).

## Stop
**C:** his word on the target and the path. Before it: none — the phases run one after another,
each one's hands shown in the chat as they are done.
