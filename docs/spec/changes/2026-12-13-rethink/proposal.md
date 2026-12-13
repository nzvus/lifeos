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
P3. every spec ID (369) and every open backlog item maps to a phase or to «dropped, why». Then the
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
| App code | 116.416 lines (W-187) | half | no bound for lines (floors.md 6): a rule and a count |
| Speed, bytes, reads | floors.json: 36 of 159 measured | every row at its bound | floors.md, per case |
| The data | 31 tables, 18 migrations, `v2` in the Neon branch, the job, the exports' folder | one name each, no `v2`; his data never lost | ADR-0003's invariant; a rename is a migration proven on his export |
| Names | `entries` 1.908 against `voce` 594, `catalog` 679 against `cibo` 878 in `src`; 68 paths and 476 lines with `v1`/`v2` | one word per idea in code, one in his screens; 0 `v1`/`v2` | the glossary, checked by script |
| Tests | 327 files, 40.825 lines, 0 property tests | every invariant and every past fix a property | a property per invariant: no fewer can cover them |
| The spec | 43.270 doc lines, 369 IDs, 71 ADRs, 10 open changes | one truth per decision, the IDs alive only | each ID read by a test or a script, or dropped |
| The process (Claude's side, W-184 (1)) | CLAUDE.md 1.780 + 1.199 words, rules 5.573, skills 5.118, 108 memories, the backlog 79.185 words, 16 hooks | a session reads only what its step needs | the step's IDs and files (P-062): no fewer can decide it |
| Tooling | 49 scripts, 9 baselines, 3 workflows, 23 remote branches | one tool per job, baselines at 0, no stale branch | the same partition as P1 |
| Dependencies | 13 + 15 dev | each one needed, current | a package with no import goes |
| Security, privacy, backup | isolation in `core`, a restore drill (`docs/runbooks/restore-drill.md`) | proven by tests, drilled on a date | ADR-0003, ADR-0057 |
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

## Not in this session
Any code; any look; the Piano's and Andamento's screens (their models only).

## Stop
**C:** his word on the target and the path. Before it: none — the phases run one after another,
each one's hands shown in the chat as they are done.
