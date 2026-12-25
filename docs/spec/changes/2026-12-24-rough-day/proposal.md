# Change 2026-12-24-rough-day — a day not closed, said roughly

**Status:** opened 24 Dec by a lead, the third of version one's seven (Q-681 (a)). Its look approved on
the pictures the same day («la roba delle calorie va bene, il range»), built; its migration waits.
**Zoom:** Z2 (what a day not closed says of its food: `domains/body.md` BD-04, BD-46; `model.md` MOD-44).
**ORCA cells:** ACT-50 (OBJ-66 change), ATT-170 (OBJ-66), REL-54.
**Premises checked:** § «Rests on».

## Why (the user's words, 24 Dec about 10:22, dictated, whole; W-266)
«Senti, per i giorni che non abbiamo chiuso, sì, per le giornate che non abbiamo chiuso, dobbiamo poter
mettere a segnare un qualcosa di grossolano, ovvero le calorie più o meno che si sono mangiate in totale,
oltre quelle già segnate, cioè comprese quelle già segnate, anzi. Più o meno indicativo per il fatto se si è
fatta una abbuffata o no, a quali livelli, eccetera. Giusto di calorie, giusto per non lo so se ha senso.
Magari ci pensiamo più in là? Anche nella visualizzazione delle giornate non chiuse, come dovrebbero essere
visualizzate nel calendario? Bisogna creare una visualizzazione al riguardo. Vabbè, forse ci penseremo quando
faremo il front-end, però, ciao. Adesso, soprattutto che son le feste, farò parecchie abbuffate e non
chiuderò quasi nessuna giornata, praticamente nessuna, e mi abbufferò quasi in tutte e non avrei idea di
quante calorie mangerò, probabilmente moltissime in certi giorni.»

## Rests on
- BD-04 today: a day not closed with under 60 % of its cost logged is read as the days around it. A feast
  is then read as a usual day while the scale goes up, so the expenditure is read lower than it is.
- Export of 20 Dec: 67 days closed, 65 whole, 2 «in part».
- Study R-35 (`research`, 2026-12-24-rough-day-calories). Taken from it: said days mend a lean only when
  the days left empty are the big ones, as the user says theirs will be; a person's day swings ±25 % and
  a logged one is itself wrong by ±10 to 30 %, so half the range is its error and never under 30 %; after
  one feast the next day's eating is not lower, so nothing is taken off it; it is shown as rough, «≈»,
  never as a logged day. Its three taps with their numbers are not used: the range is the user's own.

## What it does today and the least change
- **The day's voto:** a day with a breakfast logged is judged on it as if it were the whole day. With the
  mark, its food («obiettivi del giorno», «proteine distribuite») is not judged; the night and the habits are.
- **The limits' 7-day mean:** a marked day is in no other day's mean, its log being partial.
- **The week's targets:** nothing to change. They read E, the goal's pace and the sessions (BD-30, BD-31),
  never the food eaten: no day pays for a feast.
- Each meal logged keeps its own score.

## The look (the user, 24 Dec 19:20 and 21:15)
«ci sono giorni in cui metto tutto e sono più o meno esatti […] preferirei se fossero due range
configurabili su un'unica tile, di quelle con le barre […] Drag and drop? […] nemmeno chiudi giornata non
mi è mai piaciuto […] sono tutte scritte […] i testi non mi piacciono.» Of three drawings (branch
`redraw`, b1 to b3): «la roba delle calorie va bene, il range» = b2, the day's own bar.

## Decided by Claude (each undone as said)
1. Its own decision kind, `day_rough`, not a state of `day_closed`: a program that does not know the mark
   would read the day as closed whole. Cost: one migration that widens a check. Undo: `undo-0020.sql`.
2. The range as pulled is what is stored (MOD-44); food logged later moves its low end when read, never
   the row. Undo: `roughEaten`.
3. Its error is half its range, 30 % at least, as an estimate's (BD-04). Undo: `roughIntake`.
4. A day closed whole reads as closed and nothing else; saying a range, or opening that day again, takes
   the closure away, so no old mark comes back later. Undo: `sayDay` in `oggi/day-acts.ts`.
5. A day an older version closed «in part» is drawn open and keeps its row; a range said on it is read
   first. Undo: `saidOf`, `roughIn`, `kindOf`.
6. The bar grows past 8 000 kcal for a day near it or over it (the drawing ended there: such a day had
   nowhere to pull). Undo: `dayTotalTop`.
7. Of the celebration (W-152) the coriandoli, the tile's fill and the score's swell stay; the tick, sun
   and moon drawn in the old words tile go: at rest they would change the approved look. Undo: git.

After a critic used it (25 Dec; its findings, each mended):
8. A range never makes the day's score better than the same day closed whole on its log: the lower of
   the two, its parts with it (a feast went 63 → 100). Undo: `dayScore`, `withMeans`.
9. The card, the band and Andamento read what was said: the range with «≈»; the balance, to the hundred,
   and the period's mean from its middle, the one the filter takes. Where the range has no room, the
   middle; in Andamento's rows the range alone, its target left out: with both, at 320 the day's name
   was cut. Macros and micros stay the log's: nothing was said of them. Undo: `EnergyData.said`,
   `period`.
10. The hours' chart draws no balance on such a day: the hours of the rest were never said. Undo:
   `DayHours`.
11. The lit tick on a range opens the bar to be changed and writes nothing: the range holds till another,
   or «all logged», is said. So a range is changed or closed, no more just taken away; «Annulla» of the
   first one does that. Undo: `DayTotal` (`opened`).
12. What was pulled and not said is kept for its day till it is said or the app is shut, in one place with
   «Ripeti»'s, which now outlives leaving the day too. Undo: `features/day/kept.ts`.
13. The low end is stored only when it was pulled (`low` null: what is logged, read each time), so a wrong
   log mended leaves nothing behind. No change to 0020: its check is on the kind. Undo: `roughInput`.
14. While it saves the tick waits, as «Ripeti»'s. Undo: `saving`.

After a second critic (25 Dec):
15. The tick acts only on a press that began on it: a 14 px pull at the bar's end lifted over it and
   saved the day. Undo: `useOwnPress` in `DayTotal`.
16. A pull that is the bar's own refuses its touch moves, so it leaves no throw of the page behind: the
   browser took the next tap as the hand that stops it, and the tick was deaf for up to 0,6 s. With
   `touch-action: none` it was deaf all the same (tried). Undo: `keep-pull.ts`.
17. The day is said by one command with the screen's id, as «Ripeti» (ADR-0070): asked again after a
   lost answer it is stored once, and its «Annulla» goes back before the lost one. No answer is said
   as «Forse non è salvato. Riprova.»: on one line at 320, where the two lines of «Ripeti»'s words
   cover the tick to press again. Cost: a transaction and the list of changes read, where it was one
   statement. Undo: `sayDay` in `core/day/rough.ts`.
18. A day said roughly with nothing logged is a day with food: card, band and Andamento's mean. Its
   macros are drawn at 0, as logged; in a period with other days only the logged ones make the grams'
   mean. Undo: `presentDay`'s `rough`, `period`.
19. A press on an end, 12 px each side, holds it where it is; the number moves only with the finger.
   Undo: `HOLD_PX`.
20. The balance's words go whole or not at all: «kcal sul consumo», «kcal», nothing. Undo: `.k-bal-n` in
   kit.css.
21. «Consumo appreso» stays as it is: learnt once a week, on Monday, from the 56 days before it, and a range
   is one of those days (`ensure.ts`, `week.ts`). So one said today counts from next Monday, as food logged
   late does; the number shown this week was made last Monday. Tests: `week.test.ts`, `ensure.test.ts`.

### Who reads a day's eaten total
| Reader | A day said roughly |
|---|---|
| The energy filter, so the use it learns | follows, from the next Monday: the middle (`roughIntake`) |
| Oggi's card (bar, balance, tone), the band, the same on a phone | follow |
| The day's score; the strip's numbers and Andamento's, one source | follow: the lower of the two |
| Andamento, 7, 30, 90 days and a month: rows, kcal's mean, the count of days | follow |
| A day's macros, micros, limits, meals' scores; their means in Andamento | the log's: only kcal were said |
| The other days' limits over 7 days | leave it out: its log is partial |
| The hours' chart | draws the log's meals, no balance |
| The use's part for digesting | the log's: it needs the macros; a little low on a feast |
| A meal's usual share of the day (`readUsualShares`) | the log's: shares between meals |
| What an add is judged on, the day's rest while composing | the log's, and what is planned |
| Export | the row as said, in `decisions`; the CSV's rows are entries, never a day's total |

## The migration
`drizzle/0020_day_rough.sql` drops the check on `decisions.kind` and puts it back with one word more; no
row is touched. With the code live and the migration not, only a range fails: it says «Non è stato
salvato. Riprova.» and nothing is written; closing the day, opening it and every page work.
A phone at the switch's level «oggi» (ADR-0070; off unless switched on) is another matter: its own
database already has the word, so it takes the range, and the server refuses it as a `conflict`
(`sync/batch.ts`). That change is then set aside alone, with the later ones that stand on it (Q-683 (a),
`device.ts`): the others are sent, and the page says it once. The range is then no more on
its day, only kept aside, and has to be said again after the migration. So: «migrate» first, or nobody at that level (read in
the code, not tried).

## Not here
How a day not closed is drawn in the calendar: one item for the one app (BACKLOG, W-266).
