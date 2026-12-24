# Change 2026-12-24-one-app — one app from one set of pieces

**Status:** a study and a plan, 24 Dec. **No app code.** Nothing is built until the user answers Q-680, Q-681, Q-682.
**Zoom:** Z2 (places and measures, `product.md` PRD-01…04, PRD-16; one back function a fact, `model.md` MOD-40…43)
and Z3 (`patterns.md` PAT-90, PAT-108, PAT-114). No detail is decided here.
**ORCA cells:** none added. Read: the entry, the goal, the block (MOD-36), the measure. `cycle` and the day type go
at slice 4, after the user's word there.
**Premises checked:** § «Rests on».
**The history first:** [history.md](history.md): ten tries, what stopped each, the rule.

## Why (the user's words)
24 Dec, about 10:15 (dictated, whole): «Cioè, non lo so se avesse senso lavorare su andamento, ma sul front-end di
andamento, cioè, posso capire il back-end, ma il front-end? Il front-end va unificato ancora, solo dopo riutilizzeremo
gli stessi elementi per fare tutto. Cioè, ma allora, devi avere uno sguardo globale di tutta l'app, delle sue
funzionalità, della sua filosofia, guardare gli storici, inserire cose nella timeline e poi, con le loro valutazioni,
anche in base allo storico e anche in base al futuro, agli obiettivi che si sono messi, e poi l'andamento, vedere
effettivamente tutte quelle cose, lo storico, come stanno andando, anche ulteriori formazioni in più. Ma tutti gli
elementi grafici e anche di back-end devono essere riutilizzati, sono i medesimi, esattamente i medesimi. Non è che
devi crearne di nuovi simili, no, devono essere gli stessi. Semplicemente metti visioni diverse su livelli diversi,
magari più ampi. Aggiungi magari delle tile, ma non è che le stesse informazioni le rimostri in modo diverso, no.
Perciò magari va fatta tutta da capo l'app. Probabilmente sì. Va bene, però magari devi prendere giusto i look migliori
o le cose migliori, unificare tutto e rifarla da capo, può essere. Ti direi ovviamente di completare quello che
funziona, magari aggiungere giusto la cosa delle pianificazioni, nel senso che, pensandoci per bene, magari in un modo
un po' veloce, poi magari lo rifarai quando rifarai tutta l'app, però giusto per permettermi di mettere determinate
cose, schede, tipo di mettere che ogni mattina mi mangio quella cazzo di, cioè nella timeline c'ho già pianificato una
cosa così, a quell'orario o quella fascia oraria e quindi posso semplicemente cliccare ok invece di aggiungerlo ogni
volta col più.»

24 Dec, about 10:20 (whole): «Guarda prima anche a tutto lo storico, tutti i commit, tutto quello su cui abbiamo
lavorato, su cosa cercavamo di pianificare, eccetera. Molte volte ti ho detto di rifare l'app da capo e non siamo
arrivati mai a una conclusione. Questo perché speravo di completarla almeno in una versione per poi rifarla ogni volta
da capo come bonifica e unificazione, quindi magari lavorare sullo specifico su determinate cose per poi rialzare lo
sguardo e unificare tutto, prendere le cose migliori e unificare tutto.»

**Read as (Claude):** a cycle: complete one version, use it, look up, unify from the best, again. No try ever closed
the first half. And one law: a fact has one drawing and one formula; a wider view is the same piece with more time in it.

## 1. The app in one page
- **A thing** (pasto, sessione, sonno, passi, pesata…) goes on the **timeline**: added, repeated by itself and confirmed
  with one tap, or read from the band.
- It is **judged** at once, by its own history and by the goal ahead, with one voto.
- **Oggi, Andamento, Piano are one timeline**, looked at from three distances (Q-527 (a)): the day; the week and the
  months; the days to come. The same card and rows. Wider = more days in the same drawing, never another drawing.
- **The Elenco** holds the things themselves: the same box as on the timeline, with its whole past in it.
- **A goal** is a line on the drawings that are there. **The gym** is a sessione's box, open and live.

## 2. The pieces
119 facts shown today, counted from the screens' code ([facts-map.tsv](facts-map.tsv)): **118 of 119 go to one of ten
pieces**; the other is the band's trial page, which is leaving. An eleventh piece needs the user's yes.

| Piece (facts) | A day | A week, months | Ahead | Today's code that becomes it | What goes |
|---|---|---|---|---|---|
| **Voto** (12) | the number and its criteria's columns | the same columns, each the mean, its days behind | what is planned, hatched | `Score`, `Skyline` | dots and numbers in the calendar's own form, the voto list by day |
| **Energy** (9) | eaten and spent bars, balance | the same bars, a day's mean | the planned part hatched | `EnergyBars`, `BalanceTile`, `DayHero` | seven boxes with sentences in Andamento |
| **Nutrients** (6) | four rings, the micros' skyline | the same rings and skyline, the mean | the planned part hatched | `MacroRings`, `MicroSky` | the flat bars of `Nutrients` |
| **Days** (6) | the week strip | the strip pulled down to the month | the same strip, on | `DateNav` | `RangeNav` and its calendar |
| **Line** (28) | the small line on a tile | the same line, long, with the goal and the usual band | its dashed end | `Trend` | `Chart`, `MeasureTree`, three bare number grids |
| **Row** (11) | a thing at its hour | its days on one line | dashed, with a ring to confirm | `EntryRow`, `ShutBox`, `DayPart` | the old entry page's header |
| **Fact** (32) | glyph, value, unit; hold it to change it | the mean, and its small Line | the goal's value | `SmallFact`, `FactRow`, `MeasureNumber` | grey sentences under titles |
| **Parts** (7) | what a thing is made of | the parts by share | the same, planned | `IngredientTable`, `Cube` | `Composer` |
| **Set** (6) | the live set, last time beside it | the esercizio's sets, session by session | the proposed set | `LiveCard`, `LiveSteps` | the old save page |
| **Sky** (1) | weather and light | not shown | the forecast | `WeatherTile` | nothing |

Around them the frame, which shows no fact: `Page`, `Head`, bottom bar, dock, list, «+», `Field`, actions, notice (the
closed list of `2026-12-17-front-uniform/plan.md` §13 and task 2, already in the kit).

**Today's facts drawn two ways:** 32 of 119 (the Reader's judgement from the code, by id in
`LIFEOS/review/2026-12-24/one-app/readers/facts.md`; a shut row and its own open drawing are not two). By job: F002 F016 F029 (voto) · F003 F004 F006 F007 F008
(energy) · F010 F011 F012 (nutrients) · F094 (days) · F043 F048 F049 F052 F059 F060 F061 F062 F077 F081 (over time) · F021 F030
F031 F032 F050 F053 F069 F078 (one value) · F090 (parts) · F083 (sets). In 13 the number itself can differ, not only the
drawing: F002 F006 F012 F016 F021 F029 F030 F032 F048 F053 F059 F060 F061.

**The back, each once.** Already one: the registry (`core/kinds`), the write door (80 verbs), the judge
(`engines/judgements`), the usual (`engines/standard`). To make one:
| Job | Today | Becomes |
|---|---|---|
| Read a fact over a time | 112 readers; `ask` (`core/read/door.ts`) takes a day, a week or a range and no screen calls it | `ask`, called by each piece with its frame |
| A pasto's voto | Oggi gives the judge the portion and the moment (`day-rows.ts:142`), Andamento gives `null` (`andamento/page.tsx:216`): two numbers possible for one pasto | one builder of the judge's context |
| A night's hours | whole nights on Oggi; bare pieces averaged in Andamento (`progress/period.ts:196`) | `sleepOfDay` |
| The day's steps | with the spans on foot in the energy; readings only elsewhere | `daySteps` |
| The weight's trend | six smoothings | one |
| A day's kcal | the sum written four times | one |
| What repeats | block, cycle, day type | the block alone |

## 3. From zero, or piece by piece
| | A. A new app beside this one | B. This app, page by page |
|---|---|---|
| Written again | all that draws the current pages: about 32,300 lines in `app` and `features` moved or rewritten before the user can leave this one | the period form of ten pieces, and one page a slice |
| Kept as it is | core, kit, the 28 tables | the same |
| Deleted | at the end, all at once | each slice, with its page: 24 pages, about 8,500 lines only they use |
| Tables | none needed | none needed; six empty or left ones dropped last (`cycle_steps`, `cycle_step_items`, `invites`, `receipts`, `money_lines`, `receipt_aliases`), dump first, on the user's «migrate» |
| The user is without | every new thing till the switch; then all changes at once | nothing; one page changes at a time |
| How long | **guess:** version 2 built 56 % of its requests in 22 days, so about 40 | **guess:** six slices of 2 to 4 days with the user's look and one (making in place, 12 pages) of a week: about 4 weeks; the first after 3 days |
| Data | never moved: same tables | never moved: same tables |
| If it stops half way | the work is lost, as with version 2 | what is done stays, and works |

**Pick: B, with the user's «da capo» kept where it is true:** each page is written new, from the pieces, never patched;
the old page and what only it used go in the same slice. The engine, the pieces and the data are not redone: they are
the part that works. A was tried on 15 October and ended «completamente inusabile».

## 4. The looks
Three jobs have two real drawings that can be photographed side by side: the macros, the days, the energy. They are on the user's page, made-up data, nothing drawn new. Q-682.

## 5. The order
**First, version one** (Q-681): seven things, closed.
| # | Thing | Words | Where it is, 24 Dec |
|---|---|---|---|
| 1 | What repeats is already on the day, one tap | 24 Dec | another lead, `plan-repeat` |
| 2 | The band's sleep and steps in Oggi | 24 Dec | another lead, `band-seen` |
| 3 | A rough kcal total for a day not closed | 24 Dec | not begun |
| 4 | Adding never opens an old page | W-42 | esercizi built, `data-w42`; assunzioni and percorsi left |
| 5 | From the day to the Elenco with one icon | W-159, W-56 | built, `data-w159`, `data-w56`; not merged |
| 6 | Food values to trust | W-201, W-246 | partly built, not merged |
| 7 | The day changes without waiting | W-237 A1 | built, #650, waits for the user's phone |

It ends when the seven are live **and the user has used it for seven days**. In those days: only defects. A new idea goes
to the next list, or the user swaps it with one of the seven.

**Then the one app, seven slices.** Each is whole for the user, deletes its old pages, and moves one number: **old pages
left, 24 → 0**.
1. **The day's card, wider.** Pull the week strip: the same card for the week and the month. Out: Andamento's first page.
   Usable by itself. In it: the first five rows of the back's table, for what it shows.
2. **A thing's whole past in its own box:** peso, sonno, passi, acqua, an esercizio. Out: each measure's page, «Legami».
3. **Goals as a line on those drawings.** Out: Obiettivi and its form.
4. **The days to come on the same timeline.** Out: Piano, cycles, day types.
5. **Making and changing, only in place.** Out: the old object, add and entry pages.
6. **The gym's end and past in the sessione's box.** Out: its save page, `/palestra`.
7. **Profilo from the same pieces;** the six tables; what only old pages used.

The app that works with no network (W-237 A2, A3) comes after slice 4: before it, the timeline would be written twice.

**The quick planning folds in at slice 4.** Its lead stores a repeat as a block (MOD-36, no new table); the first read of
the day writes a normal planned entry; one tap makes it done. Rows and data stay. Slice 4 adds only the days ahead, and
takes away what the repeat does not use. So Q-524 (a) changes: nothing is placed by itself **unless the user set it to repeat**.

## Why this one ends
| What stopped the past tries | Here |
|---|---|
| A wider plan took over (1, 2, 4, 7, 8, 9) | two closed lists; a new idea waits, or takes a place; the user decides which |
| «Finished» by our list, not by use (3, 5) | seven days of use close version one; the user's use closes each slice |
| Drawn new, refused (6, 10) | only drawings already on the user's phone; Q-682 picks between them |
| The part not seen first, the seen part later | no slice without something the user sees; no back work alone |
| Old things left standing | a slice is not done while its old page exists: `pages left` in `check.py` |

**What could still break it:** (a) the user swaps the list often: then it is seen, one line a swap; (b) a card made for a
day reads badly at a month: slice 1 shows it first, in three days, and is undone by one revert; (c) other leads add
pages meanwhile: `check.py` fails on a new page not in the list.

## Rests on
- Facts: `facts-map.tsv`, read from the code of the screens, 275 places; not seen one by one on a screen.
- Pages: `LIFEOS/review/2026-12-17/front-uniform/pages.tsv`: 6 routes current, 24 obsolete, 3 sign-in.
- Lines by reach: imports walked from each page, tests out (`readers/back.md` §6): current only 3,772 + 13,049, both
  4,762 + 10,743; obsolete only 4,161 + 2,905 + 695 + 712.
- The two formulas for a pasto and a night: opened at the lines cited. **Not run on the user's data**: how often the two
  numbers differ is not known.
- Version 2's pace: 157 of 280 (`docs/archive/spec-v2/ledger.md`, `history.md` 3), 15 Oct to 6 Nov.

## Questions
- **Q-680. The road.** (a) this app, page by page, each written new from the pieces *(Claude's pick)* · (b) a new app beside
  this one. **Rests on:** §3. Changes Q-524 (a) as said in §5.
- **Q-681. The seven things that close version one.** (a) these seven *(Claude's pick)* · (b) one out, one in: the user
  names both. **Rests on:** §5, `history.md`.
- **Q-682. Which drawing stays, where there are two.** (a) Oggi's, all three *(Claude's pick)* · (b) the user
  names the pairs to turn. **Rests on:** §4; the user on 29 Nov: the gym's session and the pasto are «le cose che
  preferisco di più».

## Not in this change
App code; a new look; receipts, bank, runs, signals, portions; renaming the tables (Q-523's step waits for slice 7).
## Stop
Stop A: Q-680, Q-681, Q-682. Stop B: once a slice, on the user's phone.
