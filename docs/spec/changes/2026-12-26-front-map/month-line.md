# The month's name takes no line of its own (W-219 (7), built 1 Jan 2027, look A, Q-694 (a))

The user, 31 Dec: «non mi fa impazzire che la cosa della pianificazione abbia in alto la scritta dicembre che crea troppo spazio […] Oppure mettiamo la cosa superiore con i vari mesi?».
Pictures: `LIFEOS/review/2026-12-31/month-line/index.html`, on real pages of the made-up account, by one stylesheet over the kit's own markup (`code/`).

## The looks, each for every place

- **A, the month is a tile of the row (recommended).** «dic» and its two dots are a tile before the days, as big as a day. A tap opens the month: its line is then the months, tiles too, the one on lit; a tap on it goes back. On Oggi the tile goes up beside the title, with the week's three dots, and the line «Dicembre · sett. 51» goes.
- **B, the line of the months, always.** The user's own idea: any month in one tap, at both levels; but the line stays, and is higher.
- **C, at the row's end, then in the grid's empty cells.** A calendar tile at the right; in the month the name fills the empty cells. The lowest, but the key changes place from month to month, and a February of 28 days from a Monday (2027) has no empty cell.
- **In all three:** with a mouse the arrows leave the grid's sides: the months' tiles take their job (A, B), or they stand beside the name (C, and every period). The grid of Oggi no longer repeats the month. A row across two months: the tile says the month of the days beside it, the 1st says its own. A day opened and slid out of sight stands at the row's edge, its month over it.

## The numbers (px, by script; the same at 360 and 320, no page wider than the screen)

| Place, its height | Today | A | B | C |
|---|---|---|---|---|
| a box's row of days | 84 | **56** (−28) | 96 (+12) | 56 (−28) |
| with a day opened | 176 | **148** (−28) | 188 (+12) | 148 (−28) |
| a box's month | 258 | 268 (+10) | 268 (+10) | **228** (−30) |
| Oggi, its head | 226 | **182** (−44) | 226 | 226 |
| Oggi, its month open | 506 | 486 (−20) | 530 (+24) | **482** (−24) |
| a period (`RangeNav`) | 360 | 360 | 360 | 360 |

No cell smaller: a day of the row 42 × 46, a day of the month as today on the phone, and wider with a mouse (a box 26,6 → 35,7; Oggi 34,3 → 43,4; a period 30,9 → 40). The month's key: 32 px high today, 44 or more in all three.
**What A costs:** one whole day fewer in the row's sight (6 → 5 at 360, 5 → 4 at 320), it slides; 10 px more in a box's month; the week's number no longer on Oggi; away from today, «↩ oggi» is only its arrow, in the sun's place.

## The question

**Where does the month's name go?** One look for the boxes, Oggi and the periods together.
Rests on: `Time`, `DateNav`, `RangeNav`, `MonthGrid`, `Swipe` and their css, read; nine states photographed and measured at 360, 320 and with a mouse; changes calendar.md's «the title and the dots change level» only in where they stand.
(a) **A, a tile of the row** (recommended: it takes the line away where the user looks each time, and its keys keep their place from month to month) · (b) B, the line of the months · (c) C, at the row's end, then in the empty cells.

## The build, after the answer (A)

1. `Swipe`: the arrows given to the title's line; the 32 px of `.k-swipe:has(> .k-side)` go. Not the week's strip on Oggi: its arrows still take 32 px a side.
2. `Time`: the head a tile beside the row, its month from the first whole day in view (today: the middle one); the opened cell sticky, so `hidden` and its words go; today at 138 px, not 182.
3. The months' line, one piece for `Time` and `DateNav`: a move is `Swipe`'s own; its place in `docs/spec/reuse/`. Then `DateNav`: the tile by the title, `.k-monthname` and the line under the title go, in the areas too.
4. The reader hears the whole name («dicembre. Tocca per aprire il mese»). `time.spec.ts`, `layout.spec.ts`, the kit's photos; then the finger on the phone. The dots over a gym's bars and a chart: W-265 (6).
