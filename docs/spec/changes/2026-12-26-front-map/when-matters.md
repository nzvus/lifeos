# Does the hour, the weekday or the distance matter? (W-284 (4), the «first»; 31 Dec 2026)

A measure on the user's export of 20 Dec; nothing built. Script, method and whole output are private: `LIFEOS/review/2026-12-31/when/`. Here only sums of effects and counts.

**Answer:** none of the three is beyond chance. For hour and distance, an effect of about one rep is ruled out in 7 of 8 readings; for the weekday the sessions are too few to say.
So no advice on when from the user's own sessions, and no hour, day or distance in what a planned session expects.

## Method, written before any result was looked at
- **Rows:** 400 exercise-sessions, 51 sessions, 15 exercises done 8 times or more with no gap over 21 days. No cardio, no warm-ups.
- **Performance:** load and reps as e1RM (TR-21, at all reps); reps alone where there is no load. Two readings: the first working set; the whole session, set k against set k.
- **Against what:** a level and a line in time for each exercise, so progress is not read as an effect. Also taken out: the place among its muscle's exercises (TR-20) and the sets done before.
- **Factors:** the hour of the start; the weekday; the days since that exercise, since its main muscle, since any session.
- **Chance:** 9,999 shuffles in blocks of 8 sessions in a row, and 9,999 flips of the sign by whole session; the larger p counts. Holm over the 10 tests. Interval: one session left out at a time.
- **What could be found:** effects planted in the user's own noise, 400 times. «Found» = 8 times of 10, at p 0.005 (the strictest step of the correction).
- **Words, fixed before:** 2.5 % is one rep at ten. «Not beyond chance» only if the whole interval stays inside ±2.5 %; else «too few to say».

## Result
| Factor | Reading | Effect | 95 % interval | p | p corrected | Found from | Verdict |
|---|---|---|---|---|---|---|---|
| Hour, 10 h later | first set | 0.0 % | −1.9 … +1.8 | 0.97 | 1 | 4.1 % | not beyond chance |
| | session | +0.3 % | −1.7 … +2.5 | 0.73 | 1 | 4.3 % | not beyond chance |
| Weekday, best minus worst | first set | 3.8 % | chance alone gives 1.3 … 4.4 | 0.03 | 0.29 | 5.3 % | too few to say |
| | session | 3.5 % | chance alone gives 1.3 … 4.2 | 0.21 | 1 | 5.7 % | too few to say |
| Days since the exercise, twice as many | first set | −0.8 % | −2.6 … +1.1 | 0.39 | 1 | 2.8 % | too few to say |
| | session | −0.1 % | −1.6 … +1.5 | 0.92 | 1 | 2.6 % | not beyond chance |
| Days since the muscle, twice as many | first set | −0.5 % | −2.0 … +1.1 | 0.51 | 1 | 2.9 % | not beyond chance |
| | session | +0.4 % | −1.1 … +2.0 | 0.51 | 1 | 3.0 % | not beyond chance |
| Days since any session, twice as many | first set | −0.1 % | −1.0 … +1.0 | 0.93 | 1 | 2.2 % | not beyond chance |
| | session | +0.1 % | −1.1 … +1.3 | 0.83 | 1 | 2.2 % | not beyond chance |

- **The noise is larger than what is looked for:** one exercise on one day is 7 to 8 % off its own line (SD).
- **Does the method cry for nothing?** No: the parity of the date gives p 0.87 and 0.25; 200 made-up factors gave p ≤ 0.05 in 2 %, so it is a little strict.
- **Does it see what is there?** Yes (added after the results): one place later among the muscle's exercises costs 6.6 % (3.5 … 9.5), p 0.0003, the direction W-221 found.
- **Another trend** (a curve; the mean of the last three), only the 41 sessions with the sets' clock, no far rows, net of sleep and kcal (38 sessions): nothing gets beyond chance.
- **The weekday is tied to the scheda:** on three weekdays it is mostly the same one (22 of 25 sessions). Its p of 0.03 goes to 0.16 on the sessions with the clock and 0.25 against the last three.
- **Second reading, km of percorsi in the day before:** −2.1 % and −2.8 %, p 0.05 and 0.04, not corrected, one of 8 second readings, on 6 sessions: too few to say.

## What follows
1. **Advice on when: no**, from hour and weekday. From distance: no «best day» either, among the gaps seen (nearly all from 1 to 8 days). After a longer gap: not measured.
2. **A planned session's expected target** takes no term for the hour, the day or the distance: the same number wherever the user puts it. What does move it is the place in the session (TR-20, built).
3. **What is left to say on when** is the standard, not the user's data: a muscle trained every week (TR-50, costanza) and its weekly sets (TR-25). If shown, it says so. Not decided here.
4. TR-60 and TR-61 stay: nothing here takes away their reason.
5. **Measure again** when the sessions are about 150: at three times the sessions the smallest effect found falls by about 1.7 (square root), the weekday's to about 3 %.

## Not seen
- The user follows the app's proposal, so a day with more in it can hide behind reps done as asked. This measures what was lifted, not what could have been.
- The user chose hour, day and gap: not a trial. Only 9 sessions begin after 14:00, so the evening is hardly there.
- Hours of the 10 sessions without a sets' clock are taken as typed. Stored load and `load_text` disagree on 12 rows of two exercises: the stored load is used; without them, the same.

## Beside it, W-219 (5): a ciclo's turn with no blocco
17 such steps in the export, **0 in the live ciclo**: 14 in four archived cicli, 3 in one in the bin. Only a live ciclo makes turns (`readCycles`, `live`), so none falls on a day now; an archived one taken up again would bring its own back.
