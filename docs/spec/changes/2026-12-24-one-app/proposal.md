# Change 2026-12-24-one-app — one app from one set of pieces

**Status:** a study and a plan, 24 Dec. **No app code.** **Answered 24 Dec:** Q-680 (a), Q-681 (a),
Q-682 (a), the user's «yc», about 13:50. Version one comes first; its table, with owners, is at the head of `BACKLOG.md` «Ready».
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

24 Dec, about 10:22, the words on days not closed: «dobbiamo poter mettere a segnare un qualcosa di grossolano, ovvero le
calorie più o meno che si sono mangiate in totale […] comprese quelle già segnate». About 10:35: «ci mette 30 anni ad
avviarsi l'app, andare su oggi è troppo lenta». About 10:42, the band: «i dati di ieri e avant'ieri ci sono, ma quelli di oggi
no […] Mostra anche l'andamento dei passi, non un solo blocco, ma la progressione negli orari […] Quando rifarai l'app, se
necessario, dovrai mettere anche tutte queste cose.»

**Read as (Claude):** a cycle: complete one version, use it, look up, unify from the best, again. No try ever closed
the first half. And one law: a fact has one drawing and one formula; a wider view is the same piece with more time in it.

## 1. The app in one page
- **A thing** (pasto, sessione, sonno, passi, pesata…) goes on the **timeline**: added, repeated by itself and confirmed
  with one tap, or read from the band.
- It is **judged** at once, by its own history and by the goal ahead, with one voto.
- **Oggi, Andamento, Piano are one timeline** seen from three distances (Q-527 (a)): the day; the week and the months; the
  days to come. Wider = more days in the same piece, never another drawing of the fact.
- **The Elenco** holds the things themselves: the same box as on the timeline, with its whole past in it.
- **A goal** is a line on the drawings that are there. **The gym** is a sessione's box, open and live.
- The five keys of the bar stay where they are; Piano, Oggi and Andamento open that one page.

## 2. The pieces
121 facts shown today ([facts-map.tsv](facts-map.tsv), read from the screens' code). **108 go to eleven pieces: 79 the piece
already holds where it shows them today, 29 need it to learn a wider form.** 8 are the page's own frame (filters, search,
settings), 4 wait for the user's word (two measures compared; Soldi's month), 1 goes (the band's trial page). A twelfth piece
needs the user's yes.

| Piece (facts, new forms) | A day | A week, months | Ahead | Today's code | What goes |
|---|---|---|---|---|---|
| **Voto** (11) | the number, its criteria open | the mean, the days behind it | planned part hatched | `Score`, `ScoreBars` | the list of days by voto |
| **Energy** (9, 4 new) | eaten, spent, balance | a day's mean, same bars | planned part hatched | `EnergyBars`, `BalanceTile` | seven boxes of sentences in Andamento |
| **Nutrients** (6, 3 new) | four rings, the micros' skyline | the same, the mean | planned part hatched | `Nutrients` with `MacroRings`, `MicroSky` | only its flat bars |
| **Hours** (3) | the day hour by hour; **the band's steps grow here** | a column of 24 hours a day | the planned hours | `DayHours`, the strip's third level | nothing |
| **Days** (3, 1 new) | the week strip | pulled down to the month; **days not closed have their own mark** | the same, on | `DateNav` | `RangeNav` and its calendar |
| **Line** (26, 21 new) | the small line on a tile | the same line, tall, with goal and usual band | its dashed end | `Trend`, taking what `Chart` and `Progress` do | those two, once it does; three number grids |
| **Box** (7) | a thing, shut or open | its days on one line | dashed, a ring to confirm | `PlanBox`, `MealBox`, `ShutBox`, `EntryRow` | the old object and entry pages |
| **Fact** (30) | glyph, value, unit; hold it to change it | the mean and its Line | the goal's value | `SmallFacts`, `FactRow`, `MeasureNumber` | grey sentences |
| **Parts** (6) | what a thing is made of | by share | planned | `IngredientTable`, `Cube` | `Composer` |
| **Set** (6) | the live set, last time beside it | session by session | the proposed set | `LiveCard`, `LiveSteps` | the old save page |
| **Sky** (1) | weather and light | not shown | the forecast | `WeatherTile` | nothing |

**The looks are the ones on the user's phone; the wider forms are new.** So the first is tried by hand before anything is
deleted (slice 0). The frame around them is the closed list of `2026-12-17-front-uniform/plan.md` §13.

**Today's facts drawn two ways:** 32 of 119 read (a Reader's judgement from the code, by id with file and line:
`LIFEOS/review/2026-12-24/one-app/readers/facts.md`; a shut row and its own open drawing are not two). Voto F002 F016 F029 ·
Energy F003 F004 F006 F007 F008 · Nutrients F010 F011 F012 · Days F094 · Line F043 F048 F049 F052 F059 F060 F061 F062 F077 F081 ·
Fact F021 F030 F031 F032 F050 F053 F069 F078 · Parts F090 · Set F083. In 13 the number itself can differ: F002 F006 F012 F016
F021 F029 F030 F032 F048 F053 F059 F060 F061.

**The back, each once.** Already one: the registry (`core/kinds`), the write door, the judge (`engines/judgements`), the usual
(`engines/standard`). To make one, each with the slice that first shows it:
| Job | Today | Becomes | Slice |
|---|---|---|---|
| Numbers over a time | many readers; `ask` (`core/read/door.ts`) takes a day, a week or a range and no screen calls it | the page asks once and hands the data down; voto and targets keep their own builders | 1 |
| A pasto's voto | Oggi gives the judge the portion and the moment (`day-rows.ts:142`), Andamento neither (`andamento/page.tsx:216`) | one builder of what the judge is given | 1 |
| A night's hours | four definitions; Oggi's own card takes one entry's end minus start (`day-card.ts`), its row the minutes asleep | `sleepOfDay`; **a number on Oggi may move, and the user is told** | 1 |
| The day's steps | with walks in the energy; readings only elsewhere | `daySteps` | 1 |
| A day's kcal | the sum written in four places | one | 1 |
| The weight's trend | several smoothings (two seen, six by the Reader's count) | one | 2 |
| What repeats | block, cycle, day type | the block | 4 |

## 3. From zero, or page by page
Both roads keep core, kit, tables and data, and must redo the same screens: about 32,300 lines of `app` and `features` reach
today's current pages, a good part of them computing, which would move and not be drawn again. The roads differ in *when*:
| | A. A new app beside this one | B. In this app, page by page |
|---|---|---|
| Each page | written new | written new |
| The user sees the new one | at the switch, or earlier in a second app with half the things | at every slice |
| The user is without | new things in the app they use, or two apps to keep right, until the switch | nothing; one page changes at a time |
| Old code | all goes at the end: cleaner, no old and new side by side in one tree | goes slice by slice: 24 pages, about 8,500 lines only they use; until then both stand |
| If it stops | two apps, or a switch before its time | the slices done stay |
| Data | does not move | does not move |
| How long | not known | not known before slice 0 |

**What version 2 says of A:** it was made beside the old app, took its place after 22 days with 157 of 280 requests built, and
the user had found it «completamente inusabile» a week before. Today's app is that one, mended for seven weeks. It also had to
build its engines, which A would not: so it warns about the switch, it does not prove the time.

**Pick: B, with the «da capo» kept where it is true:** pages and their loading are written new, never patched, and the old
one goes in the same slice. W-265 («made right by piece») holds: the look does not change, the composition does.

## 4. The looks
Three jobs have two real drawings that can be put side by side: the macros, the days, the energy. They are on the user's page,
real screens, made-up data, nothing drawn new. Q-682.

## 5. The order
**First, version one** (Q-681): seven things, closed.
| # | Thing | Words | Where it is, 24 Dec |
|---|---|---|---|
| 1 | What repeats is already on the day, one tap | 24 Dec, 10:15 | another lead, `plan-repeat`, begun |
| 2 | The band in Oggi, today's data too | 24 Dec, 10:35 and 10:42 | another lead, `band-seen`; the past days show |
| 3 | A rough kcal total for a day not closed | 24 Dec, 10:22 | not begun, as far as seen |
| 4 | Adding never opens an old page | W-42 | esercizi built, `data-w42`; assunzioni and percorsi left |
| 5 | From the day to the Elenco with one icon | W-159, W-56 | built, not merged |
| 6 | Food values to trust | W-201, W-246 | partly built, not merged |
| 7 | The app opens, and changes day, without waiting | 24 Dec, 10:35; W-237 | A1 built, #650, waits for the phone; A2 (Oggi drawn from the device at once) begun |

**It ends** when the seven are live and seven days have passed, each with something logged, with no defect open on the seven. In
those days only defects are mended. A new idea goes to the next list, or the user swaps it with one of the seven.
**The next list, already begun:** the steps' progress through the day and everything else the band gives; the calendar's mark for
days not closed; the band's past from Xiaomi's file; the gym's save page; writing with no network.

**Then the one app.** One number moves: **old pages left, 24 → 0** (22 gone, Profilo and Cestino written new).
0. **The trial.** One card, one week, on the user's phone; every old page still there. It is liked, or changed, before anything is
   deleted. **The time for the rest is counted from this slice, not promised now.**
1. **The day's card, wider:** the week, then the month. Out: Andamento's first page. Its links move under the card's own facts, so
   peso, sonno, acqua, passi, Obiettivi stay reachable while their pages stand; Soldi's month keeps its page.
2. **A thing's whole past in its own box.** First the table of all the band gives against what the app takes. Out: each measure's
   page. «Legami» and Soldi's month: the user's word is asked here.
3. **Goals as a line on those drawings,** made and changed on the Fact they bound; a goal with no drawing of its own (books, hours
   of study) is a Box. Out: Obiettivi's two pages; its key opens those boxes.
4. **The days to come.** Out: Piano, cycles, day types.
5. **Making and changing, only in place.** Every action in `tasks.md`'s table has its new place first.
6. **The gym's end and past in the sessione's box.**
7. **Profilo and Cestino from the same pieces;** the last tables.

**The quick planning folds in at slice 4.** Its lead stores a repeat as a block (MOD-36, no new table); the first read of the day
writes a normal planned entry; one tap makes it done. Rows and data stay: slice 4 adds the days ahead.

**What it changes in decisions already taken, said openly (Q-680 covers them):**
- Q-524 (a): nothing is placed by itself **unless the user set it to repeat**. Q-531 (a): old cycles still go to a file, the blocks stay.
- Q-643 (a), and the path in `ROADMAP.md`: Oggi from the device moves **up**, into version one; writing with no network, the gym
  and the Elenco on the device come **after slice 4**, not before Andamento and the Piano. Why: they would hold pages about to be
  rewritten. Weak side: the gym needs the network for longer.
- The path's steps: 5 to 7 end inside version one; 8 is slices 1 to 4 and its migration slice 7; 9 is slices 5 and 6; 10 and 11
  stay after. One plan, not two: `ROADMAP.md` is rewritten the day Q-680 is answered.
- Q-532 (a) holds: its five empty tables go at slice 7, with `invites` and the two old cycle tables (old rows, to a file first).

**Before slice 0, what is open is closed:** #650, #675, #681, #682 merged by their leads; #677, #678 merged or closed; #679 goes live as it is
(the user's yes, 24 Dec), and slice 1 deletes its pages; `2026-12-17-front-uniform` archived (its tasks 4, 6, 7 end here, 5 is #678).

## Why this one ends
| What stopped the past tries | Here |
|---|---|
| A wider plan took over (1, 2, 4, 7, 8, 9) | two closed lists; a new idea waits or takes a place, by the user's word. **This plan too is a wider plan:** so it takes over nothing till version one ends |
| «Finished» by our list, not by use (3, 5) | seven days of use close version one; the user's look closes each slice |
| Drawn new, refused (6, 10) | today's look; its wider form tried first, on one card |
| The part not seen first | no slice without something the user sees |
| Old things left standing | a slice is not done while its old page exists: `check.py` counts them, its first commit |

**What could still break it:** the list never closes (each swap is one line in this file, so it is seen); a day's card reads badly at a
month (slice 0 and 1 show it, one revert undoes it); other leads add pages (the check fails).

## Rests on
- Facts: 275 places in the code of 34 of 36 pages, not seen one by one on a screen; two facts of `DayHours` added by the Lead after
  the blind Reader found them missing. Which state each fact has is the Lead's judgement.
- Pages: `LIFEOS/review/2026-12-17/front-uniform/pages.tsv`: 6 routes current, 24 obsolete, 3 sign-in.
- Lines by reach, tests out (`readers/back.md` §6): current only 3,772 + 13,049, both 4,762 + 10,743; old only 4,161 + 2,905 + 695 + 712.
- The formulas for a pasto's voto and a night: opened at the lines cited. **Not run on the user's data.**
- Version 2: `docs/archive/spec-v2/ledger.md`, commit 15d288c0, `history.md` row 3.
- One blind Reader (opus) tried to break this plan, 24 Dec: 20 findings, all taken; the first version promised a time and called
  version 2 «lost», both wrong.

## Questions
- **Q-680. The road.** (a) in this app, page by page, each written new from the pieces, with the four changes to past decisions
  above *(Claude's pick)* · (b) a new app beside this one. **Rests on:** §3, §5.
- **Q-681. The seven things that close version one.** (a) these seven *(Claude's pick)* · (b) one out, one in: the user names
  both. **Rests on:** §5, `history.md`.
- **Q-682. Which drawing stays, where there are two.** (a) Oggi's, all three *(Claude's pick)* · (b) the user names the pairs to
  turn. **Rests on:** §4; W-265 «mi piace già come adesso».

## Not in this change
App code; a new look; receipts, bank, runs, signals, portions; the tables' new names (Q-523) before slice 7.
## Stop
Stop A: passed, 24 Dec. Stop B: once a slice, on the user's phone.

## Leads for the trial card of the week (research R-34, 24 Dec; not decided, read when the card is drawn)

[from a research session, archlinux] [from research, R-34] leads for the trial card of the week (from-lifeos/one-app/2-plan.html; it comes after the seven, nothing to do before). The user's words it rests on: «gli stessi elementi [...] non è che le stesse informazioni le rimostri in modo diverso, no». (1) On the day's card, with no move: the week's average a day, with «su N giorni»; a Lose It user complains that the week had gone one view away. (2) The week: the strip of the days pulled down becomes a grid, the same rows as today's card, seven columns, the chosen day boxed (MacroFactor's form; a touch on the chosen day again shows the week). A ring stays a ring, made small. Rows of small rings by seven days were seen in NO app: this is what the trial must prove; if the day that went over is not found at a glance, thin bars, and then in the day too. (3) The month: the calendar, one small ring a day, one number at a time (Bevel), or rings one inside the other (Apple). (4) Open days: the user leaves open just the days of a big meal, so an average of closed days only reads better than the truth: a day with the rough total counts, drawn as not exact; an open one without it does not count and is drawn open; open, empty and still to come must look different. Today, half done, stays out of the average. (5) Never a week's total against a day's goal. (6) Sleep in the week: seven upright bars on one clock (Oura). Steps: small bars by the hour in the day (Apple). (7) How to judge the week: five lines in the report. Pictures' links and the complaints: research studies/2026-12-24-one-app-day-week-month/report.md
