# Planning, for every kind of thing (2026-12-26-front-map, 5)

The user, 27 Dec: «la cosa della pianificazione dovrebbe valere non solo per le sessioni, ma per tutte le cose». Read in the code of main and of #789, nothing run on a screen. **46 of 46 types**
of the registry are placed: 20 entries, 1 part, 13 objects, 12 signals. It changes [calendar.md](calendar.md), «Which things»: repeating an esercizio and a percorso is asked now.

**In the way of every row:** (G1) mended 27 Dec: today has one «+» right after now. (G2) A coming day that only a repeat fills shows its row with
no hour and no «Ripeti», though core has them (`plans/repeat-day.ts`); it is taken out by the swipe, as every row (27 Dec). (G3) An entry with no hour has no clock to give it one. (G4) On a coming day the add stands only in a gap of the timeline.

## On Oggi
| Thing | Plan | Repeat | Hour | Take out |
|---|---|---|---|---|
| pasto, ricetta, cibo | works | works | works | works |
| assunzione, caffè | works | works | works | works |
| acqua | works | works, from a planned one; once drunk it goes in the water's box, which has no such key | works | works |
| peso, misure | works, as a reminder, empty till typed | works, the same | works | works |
| umore, nota | works, as a reminder | works, the same | works | works |
| sonno, pisolino | works | works, with its hours | works | works |
| scheda | works; later today by the «+» after now | works | works | works |
| esercizio | works; later today by the «+» after now | works | works | works |
| percorso | works | works | works | works |
| marca, confezione | no sense: picked on a cibo's line | no sense | no sense | no sense |
| passi, parametri vitali | no sense: counted by the phone or the band | no sense | a typed count: works | works |
| the 12 signals (meteo, creatina in corpo, …) | no sense: worked out | no sense | no sense | no sense |
| blocco, ciclo | no sense: they are the plan | no sense | G2 | G2 |
| spesa, scorta, uscita, attività and the other kinds put away (Q-85) | not offered in the app | — | old rows: works | old rows: works |

## From the Elenco
| Thing | Plan, repeat, hour, take out |
|---|---|
| scheda | in its box: the days, their hour, «Ripeti», out (#789); on a day gone done, with no serie (31 Dec) |
| pasto, ricetta, cibo, assunzione | missing: the same piece in their boxes; core takes them already. Today only «Registra», now, and a cibo has not even that |
| percorso | in its box, on a day gone too: done, with no hour (31 Dec) |
| esercizio | in its box; not on a day gone: it is its serie (calendar.md, core 6) |
| acqua, peso, misure, umore, nota, sonno | no box in the Elenco, so nowhere to stand: a new surface, not proposed. «Ripeti» on Oggi (a) gives them the reminder |
| marca, confezione, passi, signals | no sense, as above |

## What it takes; no migration in any
| | What | Size | Where |
|---|---|---|---|
| (a) built 27 Dec | «Ripeti» on a thing with no foods | small, core; the key there is | `whatOf` (`plans/repeat.ts`), `repeatRow`; a blocco of a kind is written already (`write-day.ts` `entryOf`). A repeated peso must ask for its number, never store the last as measured |
| (b) built 27 Dec | a scheda or an esercizio later today | small, core, and G1's place | `planTraining` (`things/log.ts`) answers null for today |
| (c) built 27 Dec | «Ripeti» on an esercizio | small to middle, core | `whatOf`, `write-day.ts`: a session of one |
| (d) built 27 Dec | «Ripeti» on a percorso | middle, core | `whatOf`, `write-day.ts` `entryOf` (a route is not written by itself); a run has no `itemId` |
| (e) | the days in the other boxes | the piece of #789 | `PLANS` (`plans/day-keys.ts`), `ThingDays` in the food's and the meal's box |
| G1 built 27 Dec | the «+» after now | small | `Timeline.tsx` |
| G2, G3 | «Ripeti» in a repeat's row; an hour for what has none | G2 waits for the grown tile (W-273 (3)), G3 is W-219 (1) | `EntryRow.tsx`, `DayView.tsx` |
