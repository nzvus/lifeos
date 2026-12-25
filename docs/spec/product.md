# lifeos — product (the constitution)

Status: **approved 2026-11-06** (PROD-44, ADR-0061). With `model.md` and `patterns.md` it
replaces, as the source of truth, the v1 spec
(`docs/archive/spec-v1/01–08`), `docs/archive/spec-v2/*`, the dossiers' «decided» parts and the ledger's D lines.
Those are archived in `docs/archive/` (phase 2b, 6 Nov) as sources; where each ledger line went
is in `audit-2026-11/fold-*.md`. Domain rules: `domains/` (food, training, body, plan, data);
the look: `visual.md`.

Each rule has an ID that tests, PRs and changes cite (`PRD-07`). The source in brackets is a
ledger ID, a phase 1 answer (`n06`, `c11`, `x03`: `audit-2026-11/needs.md`) or a document.

## 1. What lifeos is
- **PRD-01** One person's app to log and understand the day: food, training, body, sleep, mind,
  money. It is temporally aware: everything is an entry in time, judged against his goals.
  [PROD-01…14, ADR-0053]
- **PRD-02** **The core is what he uses**: meals, coffee and creatine, gym, weight, sleep, steps,
  water (17 Oct → 4 Nov data). A pattern is proven on the core before a domain grows; a domain
  without data gets no new structure. [n13, needs §0]
- **PRD-03** Every macro- and micro-function is an instance of a few horizontal mechanisms
  (`model.md`, `patterns.md`). A new kind of thing is a registry entry, and a new kind of view an
  engine entry (MOD-56), never a new page or a page's drawing. [PROD-36, PROD-41, PROD-42, reframe §7]
- **PRD-04** **Four layers**, each built once, every place derived from them: **things** (entries,
  objects and their parts, signals: `orca/`, `model.md`) · **measures** (every number over a frame,
  with its references, certainty and score: MOD-40…57) · **views** (question × frame × level → an
  instrument, VIS-102) · **places** (presets of the two spaces, PRD-16). A change is made in
  the lowest layer it belongs to and reaches every place at once. [reframe §2, his «yc» 20 Nov]

## 2. Principles (each has a check in `patterns.md` §9)
| ID | Principle | Source |
|---|---|---|
| PRD-10 | One object, one page, the same actions | P1, n03 |
| PRD-11 | Edit where you read; it saves itself; «Salva» only while composing | P2, c11 |
| PRD-12 | The whole surface is the target, never under 44 px; named exceptions only: 36 px controls inside a 44 px row, calendar cells 36 × 46 at 320 px (his pick 6 Nov) | P3, UI-89 |
| PRD-13 | Decisions first: daily tasks in less than one screen | P4 |
| PRD-14 | One primary action per screen; one form per verb | P5 |
| PRD-15 | Lists and search from the kit | P6 |
| PRD-16 | One map (time built as one page, day · week · month: Q-527 (a), 13 Dec): two spaces — **time** (one timeline; its window and position are actions) and **things** (the catalog) — and the bar's five places by action as their presets; the area is a filter | P7, ADR-0063, reframe §3 (his «yc per ora», 20 Nov) |
| PRD-17 | Visible responses in his words; 24 h times | P8 |
| PRD-18 | System first: screens are composed from patterns, never drawn | P9, n12 |
| PRD-19 | Everything one tap away, never everything in view; as many levels as the data has (drill), at most two in view at once | c01, n12, his §99 |
| PRD-20 | Fewer written numbers, more information in channels: condense as much as possible without losing comprehensibility or beauty; each number with its «Perché?» | n05, his §100 |
| PRD-21 | Context shown beside the fact, never folded into the number | n08, c02 |
| PRD-22 | Never invent data: assumed values are low-confidence and stay out of trends until confirmed | c09, DATA-14 |
| PRD-23 | No judgement without coverage: below the threshold the app says «non so» | n11 |
| PRD-24 | Time is the container; roles and pre/post are derived labels | n04, c03 |
| PRD-25 | Engines are horizontal: progress, advice and prefill work on every kind | PROD-41 |
| PRD-26 | Every claim with a source (guideline, meta-analysis, convention), shown in its «Perché?» | PROD-29 |
| PRD-27 | No AI in the app for now; deterministic sources only (barcode, OFF) | PROD-24, c10 |
| PRD-28 | Dark first; one theme until the patterns are done | UI-74, x14 |
| PRD-29 | Nothing twice: a fact is carried by one channel and shown once in a box; a level grows what is already there, never adds a copy | his §83, §143, §272 |
| PRD-30 | A new piece copies the look of the pieces he approved; the kit is extracted from them, never drawn new or shrunk | his §12, §362, §369 |
| PRD-31 | Measured, never judged by eye: padding, gaps, alignment and widths checked by script, at 320 px first | his §18, §40, §148, §334 |

## 3. Words (one word, one sentence; UI in Italian)
The «Word» is what the screen says (Italian); the «Code» is the same idea's name in the code and in
the spec's own prose (English, Q-523 (b), Q-537 (a)); his words quoted «…» stay as he wrote them.

| Concept | Word | Sentence | Not | Code (Q-537 (a)) |
|---|---|---|---|---|
| a thing logged in time | **voce** | «una cosa fatta, a un'ora» | record, log | `entry` |
| state of a voce | **previsto · fatto · saltato** | — | pianificato, completato | `planned` · `done` · `skipped` |
| a thing you reuse | the type's own name: **ingrediente, marca, confezione, pasto salvato, esercizio, scheda, percorso, tracker** | «una cosa che riusi» | oggetto, item, formato (his «yc» on Q-144 (a), 30 Nov) | `ingredient`, `brand`, `format`, saved `meal`, `exercise`, `routine`, `route`, `tracker` |
| a brand of an ingrediente | **marca** | «la marca che compri» (his «yc» q3, 20 Nov) | prodotto | `brand` |
| one way of making a pasto salvato (MOD-21) | **ricetta** (the dish stays «pasto salvato») | «un modo di fare un pasto salvato» (Q-566 (a), 18 Dec) | variante | `way` |
| a trip, and the route it repeats | **tragitto** (the voce) · **percorso** (the object) | «il percorso di casa-lavoro» | — (his «yc» q4) | `trip` · `route` |
| money out, money in | **uscita** · **entrata**, by the sign | — | movimento (the body's, reframe §12; his «yc» q5) | `expense` · `income` |
| a gym session model | **scheda** | «gli esercizi di una sessione» | routine, modello, workout | `routine` |
| a gym visit | **sessione** | «quando ti alleni» | allenamento (as object) | `session` |
| a night | **sonno** | «quanto e come hai dormito» | sveglia (as the voce; his «yc» q6) | `sleep` |
| a weighing | **pesata** | «il peso di stamattina» | — («Peso» stays the measure's name; his «yc» q6) | `weighIn` |
| a ciclo's step with its lines: a day's prototype | **giornata tipo** (its lines: **riga**) | «le voci che tornano quando torna quel passo» | prototipo, modello (his «yc», 15 Nov, proposal §29) | `DayPlan` (its lines: `line`) |
| what repeats, named, shown as a tag on its line (stored as a `block`) | **ritmo** — only this; a goal's pace has no noun («vai a −0,3 kg/sett.») | «ogni giorno, lun · mer · ven, a turno» | settimana tipo, periodizzazione, ricorrenza (his «yc», 15 Nov §32, §34; 20 Nov q9) | `block` |
| giornate tipo that advance one by one | **ciclo** | «una scheda dopo l'altra» | programma | `cycle` |
| il tempo after now | **Piano** (place) | «cosa ti aspetta» | routine | `plan` |
| a 0–100 judgement | **voto** | — | punteggio, score | `score` |
| a range with a source | **fascia**: da evitare · pessimo · ok · ottimo (FD-30) | «dove sta il numero» | range, soglia | `band` |
| a number the app computed | **stima** (pill) | «calcolato da …» | — | `estimate` |
| a food you buy and combine (the type) | **ingrediente** | «l'ingrediente di un pasto» (his 23 Nov, proposal §241) | cibo (as the type: «Cibo» is only the area) | `ingredient` |
| a thing he hardly uses, hidden but not archived (MOD-20) | **disusato** | «una cosa che non usi quasi mai» | nascosto, vecchio (his «300 a», 4 Dec) | `disused` |
| a thing he uses most, first in its list (MOD-20) | **preferito** | «le cose che usi di più, prima» (W-24, Q-313 (a)) | — | `fav` |
| the areas (a filter, never a page) | **Cibo · Corpo · Mente · Soldi** | — | Libreria | `food` · `body` · `mind` · `money` |
| the kcal, a macro, the micros: a tile of a thing's box | **misura** | «un numero della cosa» | nutriente (the half's name) (his «yc» 21 Nov, §183, §189) | `measure` |
| a view that answers one question (VIS-102) | **strumento** | — | feature | `tool` |
| a fact added to a strumento (VIS-101) · what a tap on it does (VIS-104) | **canale** · **comando** | — | — | `channel` · `command` |
| what stays lit while the rest dims | **filtro** | — | — | `filter` |
| how deep a piece is open (VIS-70) · how its parts are split | **livello** · **vista** (ingredienti · nutrienti) | — | — | `level` · `view` |
| a cell of a box's grid (PAT-105) | **tile** | — | tasto, cella | `tile` |
| the two spaces | **il tempo** · **le cose** | — | — | `time` · `things` |
| the five places | **Elenco · Piano · Oggi · Andamento · Obiettivi** | — | — | `library` · `plan` · `today` · `progress` · `goals` |

**13 Dec (W-192, Q-524 (a), MOD-68):** «ritmo», «giornata tipo», «ciclo» and «abitudine» leave the
screens with step 8 of the rethink's path; «impegno» (an «attività» voce) joins then.

**abitudine** = a ritmo whose object is a tracker («bere 2 l ogni giorno»): same structure,
its own word because he recognises it (PROD-45). Words outside this table fail the glossary test.
[CONTRA-04, PLAN-33, TRAIN-37, content.md §2]

## 4. Not now (his answers x01–x15, 6 Nov)
Receipt reading · bank/PayPal import and monthly reports · a pantry that plans (expiry,
places, minimums; the Pantry is only a filter of Library, his «yc» q8) · plan layers with cross rules ·
the mean across brands and formats inside meals · macros judged by absorption beyond DIAAS ·
chosen correlations, recovery and readiness scores · hunger 1–5 ·
weather saved as entries · several users, friends, packs · Obsidian, home automation, rewards ·
themes beyond dark · goals with no data (log them or remove them: one on a measure nothing
offered logs is not listed). Each comes back only as a `changes/` proposal with data that asks
for it. What he does not use is **put away** in the registry (MOD-01 `away`), never deleted:
money, the pantry, cucinato, attività, lettura, faccenda, his own trackers (Q-85 (a), 29 Nov).
[PROD-40]

## 5. How the spec works
- **PRD-40** Three horizontal files (`product`, `model`, `patterns`) + `domains/<area>.md` for
  rules and formulas only. A rule lives in one file; others cite its ID. [PROD-37, PROD-39]
- **PRD-41** A change is a folder `docs/spec/changes/YYYY-MM-DD-name/` with `proposal.md`
  (why, his words), `delta.md` (requirements ADDED / MODIFIED / REMOVED, WHEN/THEN) and
  `tasks.md`. Approved → built → the delta is merged into the spec and the folder moves to
  `changes/archive/`. One change open at a time. A change runs as one or more rounds of
  ADR-0064 (ORCA tables in `orca/`, Double Diamond, zoom Z1–Z5, stops A and B); its proposal
  says its **Zoom** and its **ORCA cells**. [PROD-38, OpenSpec model, ADR-0064]
- **PRD-42** A requirement is «built» only when a test cites its ID. `check.py` reads «Today:
  built» in the spec (in `patterns.md`: a kit ✓ with no ✗) and fails when no test under
  `src`, `e2e`, `eslint`, `packages/kit` or `scripts` names the ID, unless the ID is in
  `docs/spec/untested.txt` (the baseline of 6 Nov, which may only shrink: a tested or unbuilt ID
  listed there fails too). ADRs stay for expensive choices and cite the requirement IDs they
  decide. — Today: built (`scripts/check.py`, `scripts/guards.test.mjs`).
- **PRD-43** His words still become a line at once: in the open change's
  `proposal.md`, or in `changes/BACKLOG.md` (fleet's six sections, W-nn and Q-nn kept; a moved or
  answered item goes under «Done» with the date). His loose notes go first in
  `~/Syncthing/Inbox/lifeos.md` (Open · Done), moved by `/triage` [his «yc» on Q-28, 24 Nov, W-06]

## 6. Process (CLAUDE.md «Process rules» is the operational copy)
- **PRD-50** Decide per pattern, never per screen; a screen remark changes a pattern or is
  dropped with a reason. [PROD-39]
- **PRD-51** «Procedi senza di me» covers details inside the approved spec only; a new pattern,
  type, word or expensive choice is a question. [PROD-39]
- **PRD-52** Adding a document removes or archives one. [PROD-39]
- **PRD-54** Context, then plan, then work, on every topic: a reading list searched for the
  topic, all of it read, a plan resting on quoted lines, his word when it is a design or a
  costly choice, the effect checked on his data. [his 27 Nov, §353]
- **PRD-55** Only Today, Come judge, Library and the gym session (`/corpo/sessione`, change
  `2026-12-04-gym`) are current; the gym's save page stays old until redone (his «tieni conto che è
  vecchio», 15 Dec, Q-551 (a)); an obsolete page is not worked on before it is redone whole; the
  types first, then the summary pieces, then the pages. WHEN work touches the gym session THEN it is
  a current page's work (its approved looks, the floors), not an obsolete page's patch.
  [his 20 Nov §105, 24 Nov §272, 27 Nov §346, 15 Dec]
- **PRD-53** Rule of three: a shape used a third time becomes a kit piece; a copy-paste detector
  keeps it honest: `jscpd` on `src` and `packages/kit/src` inside `npm run lint` (CI),
  failing when duplicated lines rise above `scripts/cpd-baseline.json` (909 on 6 Nov) or drop
  without the baseline lowered. [c12, PROD-43] — Today: built (`scripts/cpd.mjs`).
