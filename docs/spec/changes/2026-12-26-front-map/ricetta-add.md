# The ricetta picked while adding: drawn, not built (W-286 (3))

The pictures: `~/Projects/LIFEOS/review/2026-12-31/ricetta-add/index.html`, the app's real pages with a made-up account, a pasto of 2 ricette and one of 5, 360 and 320 px. The drawing's code is `drawing.patch` there.

## How marca and confezione are chosen today
Not in the add. A tap logs the food on its usual pack; then its line, tapped, shows the others in one row of chips (kit `ChoiceList` `row`, `VariantChip`; Q-409 (c), Q-646 (a)). A pasto's ricette are already that row in the Elenco's box (`VariantRow`, PAT-103). So no new piece and no choice of look: one look, it needs a yes.

## The look
- **In the day.** One tap adds the most used ricetta and its box opens, as today. Under the price stand its ricette, the one added on. A tap on another gives the voce that one's foods, in place; hour, porzioni and note stay, one «Annulla».
- **In a pasto.** The pasto just put in opens the same chips under its line; a tap on another puts that one in, × k kept. Later a tap on the line opens and shuts them, as a food's.
- **Told apart by** what is not common: the short name (the title says the pasto), kcal, voto, the strip of its macros. Two that differ by one food say «Con le mandorle» and «Senza mandorle»; today the first repeats the pasto's name.
- A pasto of one ricetta stays as it is. Typing a ricetta's name still finds it.

## Measured (Chrome, 360 and 320 px)
| Case | Today | After |
|---|---|---|
| the most used, day or pasto | 2 taps | 2 taps |
| another one, day | 2 taps and its name typed (5 letters here) | 3 taps, nothing typed |
| another one, in a pasto | the same | 3 taps, nothing typed |
| a held pasto's own page | 1 tap | 3 taps, only where it has 2 ricette or more |
| shut rows: add 56 px, held line 96 px | | the same, 0 added |
| sent by the day's page | | 1.029 bytes for 7 ricette, 143 packed (of 47,5 KB) |

The page is never wider than the screen; the chips' row is 32 px, 28 in a line. In the Elenco the ricette are there already: 0 bytes, by the code. Pressed by script: the first row and the three taps, but with 5 letters of the pasto typed first; «nothing typed» is read from the list, where both pasti stand unsearched. Today's way to another one and the held pasto's page are read from the code and the list, not pressed.

## The build
1. **core**: a verb for a voce's ricetta: `foodTap`'s lines on the usual pack, through `updateEntry`. Tests: lines equal to that ricetta logged afresh; hour, porzioni, note kept; planned stays planned; foods changed by hand come back with «Annulla»; one voce of another user refused; asked twice, written once.
2. **core**: a verb to swap a held pasto in one write (the drawing takes out and puts in). Tests: × k and place kept, one undo, no loop, two ricette of one pasto held together.
3. **core** `wayLabels`: «Senza …», with its test; the same short names in the search and on a held line, today «Insalata di riso · Insalata di ris…».
4. **web**: the row in `EntryRow` and `MealIngredients`; the numbers are the add's own rows. **kit**: `IngredientTable`, a held line with choices; its grown chip's icon. Seen offline too (`device-acts.ts`), then `floors.json`'s rows.
5. Order: 1 and 3 (the day), then 2 (the pasto).

Not seen: a real phone; a voto on the chips (the made-up foods have none); an archived ricetta; no network. With 5 ricette two chips share a colour, as marche do today.

## The question
**When you add a pasto that has more ricette, is this how you choose one?** *Rests on: the pictures; `log.ts` (a tap logs the most used), `IngredientTable.tsx` (a marca's row), `ways.tsx` (the Elenco's chips); PAT-103, Q-409 (c), Q-565 (b), Q-646 (a). Changes Q-630 (a)'s tap on a held pasto, only where it has more ricette.*
- (a) **recommended:** yes: one tap adds the most used, its ricette stand in the box and under the line just added.
- (b) The same, but inside a pasto the line stays shut after the add, exactly as a marca: one tap more to choose.
- (c) Only in the day; inside a pasto as today, so a tap on it still goes to its page.
