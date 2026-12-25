# Change 2026-12-24-recipe-rough — the same dish in more ways, and a meal with no known ingredients, drawn again

**Status:** opened 24 Dec by a lead. Pictures only: branch `recipe-rough`, never merged; the choice waits for the user.
**Zoom:** Z4 (the meal's box in the Elenco and on the day: PAT-30, VIS-110, FD-92, W-159, W-56).
**ORCA cells:** none changed.
**Premises checked:** § «Counted».

## Why
The user refused «È una ricetta di…» and «Stima» (24 Dec, 21:15): a text key too long for the icon tiles, no clue
of what it does; «cos'è quella roba della stima?»; one tile alone in a row not filled. Read as: what the two things
ARE was not clear, before how they look. Standing words: W-159, no more meals called 1, 2, 3, 4, but the brands'
way; W-56, a rough meal can be kept and has a price; «i testi non mi piacciono».

## Counted (his export of 20 Dec, by the lead)
- Saved meals: 36, of them 21 not archived; at least 5 families of one dish by name (8, 4, 5, 2, 2).
- Since 15 Nov, 150 meals logged from a saved one: 92 with its same foods, 58 with others.
- Rough meals: 30 logged since 1 Oct, on 12 days or so, all from the day, none from the Elenco; one name came back once.
- Main today: a name with no food is already a rough meal on the day, and the books icon keeps it; in the Elenco a
  meal must have a first ingredient; a rough meal has no price.

## 1. The same dish, made in more than one way
| | Shape in one line | Reuses | To build it whole |
|---|---|---|---|
| R0 | main: the join icon, a paragraph, «Non si può annullare»; the changed meal overwrites the saved one | — | nothing |
| **R1 (pick)** | the join icon that is there; the dish drawn as it will be, then a tick or a cross | the merge search, the ricette chips, the «previsto» outline, the toast with «Annulla» | core verb and web are on this branch; tests, spec, `wayOf`'s end |
| R2 | from the dish, as brands: the row's «+» finds his own meals first, a new name last | the brands' row and «+», the add tile | as R1, and the row on the day |

- R1: two with the same foods and amounts become one, else both stay as ricette. On the day the books icon asks nothing:
  the same foods in other amounts update the ricetta, other foods make a new one beside it; the toast says which.
- R2 keeps the «+» first in the row, where the brands have it (VIS-110), not last as first written.
- R2's fault: on the day a tap on a chip writes over that ricetta, everywhere else a tap on a chip only shows it.
- A chip is named by the food the others do not have, never by a number (W-159).

## 2. A meal whose ingredients are not known
| | Shape in one line | Reuses | To build it whole |
|---|---|---|---|
| S0 | main: made on the day, four «—» tiles, no price; the Elenco asks for a first ingredient | — | nothing |
| S1 | in the Elenco a name and «+» make it; kcal, macros, price stand dashed and empty; the ingredient search is one more tile | the meal's box, the dashed outline of every «+», typing in place | on this branch; tests, spec |
| **S2 (pick)** | the same dashed tiles in the day's box, price too; nothing new in the Elenco | the same | on this branch; tests, spec |

- S2 is the pick because all 30 rough meals were made on the day. The box is one piece: S1 later costs only the
  Elenco's «+».
- An ingredient put in a rough meal drops the typed numbers and price: the foods' own take their place («Annulla» is there).

## Not settled here
- «Stima 60 %» was a tile of the day's box, main's own on every entry less than sure: how sure the entry is, and the
  word he refused. Out of S2's drawing here, for a rough meal only (`EntryRow.tsx`); the real build must take it out of
  the day's box or say it another way.
- The price tile of the day's card is cut at 360 («7 senza pre…») and stands alone in a row: main's too.
- Values typed on the day say «salvato» with no «Annulla»; the same in main.

Switch: `localStorage.rough` = «r1 s1», «r2 s2». Made-up data: `e2e/made-up-rough.ts`.
