# Change 2026-12-24-rough-day — a day not closed, said roughly

**Status:** opened 24 Dec by a lead, the third of version one's seven (Q-681 (a)). Built, not merged:
its look and its migration wait for the user.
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
- Export of 20 Dec: 67 days closed (65 whole). The levels are computed from the person's own trusted
  days at run time; none of their numbers is in the code.
- Feasts: Hengist et al. 2020, *The physiological responses to maximal eating in men*, Br J Nutr
  (doi 10.1017/S0007114520001270), 14 men, pizza: comfortably full 1 584 kcal (95 % CI 1 364–1 804), «could
  not eat another bite» 3 113 (2 620–3 605). Read: the abstract, on the University of Bath and Bristol
  portals; the full text was not reachable. Beside it, the «6 000 calories» of a Christmas day in Mason et
  al. 2018 (BMJ 363:k4867) is a «might», not a measure: not used.
- **Assumed by this app, not by a source:** a feast day is their usual day with its biggest voce
  eaten to the limit; an enormous one, two such meals.

## What it does today and the least change
- **The day's voto:** a day with a breakfast logged is judged on it as if it were the whole day. With the
  mark, its food («obiettivi del giorno», «proteine distribuite») is not judged; the night and the habits are.
- **The limits' 7-day mean:** a marked day is in no other day's mean, its log being partial.
- **The week's targets:** nothing to change. They read E, the goal's pace and the sessions (BD-30, BD-31),
  never the food eaten: no day pays for a feast.
- Each meal logged keeps its own score.

## Decided by Claude (each undone as said)
1. Its own decision kind, `day_rough`, not a state of `day_closed`: a program that does not know the mark
   would read the day as closed whole. Cost: one migration that widens a check. Undo: `git revert`;
   the rows stay, read by nothing.
2. The range shown when tapped is what is stored: a frozen fact (MOD-44). Undo: store the level alone.
3. Four levels. Undo: `ROUGH_LEVELS`.
4. Its error is half its range, 30 % at least, as an estimate's (BD-04). Undo: `roughIntake`.
5. It counts while the day is not closed; closed, it waits, and is back when the day is opened again.
6. The usual day is kept in the week's decision (56 days), so weeks of feasts do not empty it and no
   page reads more; a week stored before this takes the days closed whole among the 15 the page holds.

## Not here
How a day not closed is drawn in the calendar: one item for the one app (BACKLOG, W-266).
