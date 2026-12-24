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
   the row. Undo: `notUnder`.
3. Its error is half its range, 30 % at least, as an estimate's (BD-04). Undo: `roughIntake`.
4. A day closed whole reads as closed and nothing else; saying a range, or opening the day again, takes
   that closure away, so no old mark comes back later. Undo: `sayDay` in `oggi/day-acts.ts`.
5. A day an older version closed «in part» is drawn open and keeps its row; a range said on it is read
   first. Undo: `saidOf`, `roughIn`, `kindOf`.
6. The bar grows past 8 000 kcal for a day near it or over it (the drawing ended there: such a day had
   nowhere to pull). Undo: `dayTotalTop`.
7. Of the celebration (W-152) the coriandoli, the tile's fill and the score's swell stay; the tick, sun
   and moon drawn in the old words tile go: at rest they would change the approved look. Undo: git.

## The migration
`drizzle/0020_day_rough.sql` drops the check on `decisions.kind` and puts it back with one word more; no
row is touched. With the code live and the migration not, only a range fails: it says «Non è stato
salvato. Riprova.» and nothing is written; closing the day, opening it and every page work.
A phone at the switch's level «oggi» (ADR-0070; off unless switched on) is another matter: its own
database already has the word, so it takes the range, the server refuses the batch as a `conflict`
(`sync/batch.ts`) and the phone stops sending (`device.ts` `stop`) until the migration has run. So:
«migrate» first, or nobody at that level (read in the code, not tried).

## Not here
How a day not closed is drawn in the calendar: one item for the one app (BACKLOG, W-266).
