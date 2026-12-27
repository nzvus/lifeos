# What opens today, place by place (W-273 (1), 27 Dec 2026)

**Status:** the table of step 2 of [one-tile.md](one-tile.md) §4, read in the code of main `7ad476c97`; nothing pressed on a screen for it. The rows are [grown.tsv](grown.tsv).
The user picked way A, one thin line, 27 Dec (`from-lifeos/grown-tile/`); rows 1 to 6 are built so (W-273 (3)). The words below say what opened before.

## The count
31 places. They hold all 52 rows of `tiles.tsv` that say a fact or a thing opens (20 facts grow, 20 open below, 11 things grow, 1 opens below), and the tiles that are picked (marca, confezione, ricetta, stato, exercise).

| Same piece | Places | Which |
|---|---|---|
| Done | 9 | group and origin; a macro's ring and the kcal's bar (#794); a micro's line and a macro's kind; marca, confezione, ricetta, stato (food's box, line), marca · confezione on a line (W-273 (3)) |
| Yes | 12 | an exercise's chip, a line of a pasto, NOVA, the micros' chart, a criterion, the gym's voto, legend, numbers and block heads, sleep and its neighbours, a pasto's costs, the weather's small tile |
| No | 10 | the voto in a box, the day's voto, a box, a serie, a session picked, portions and a drink, words cut short, the weather's card, the old macro rows, a link |

**Its own code that goes with the 18 of the first count:** 271 lines of the kit and one of the app, counted block by block (`lines` in the tsv; what the new piece adds is not counted, nor the CSS).

## The best answer found: the group's tile, not the pack's
`useGrown` with `GrownPart` (group, ring, micro) is the only one of the 19 ways found that does all of this: the tile keeps its place, its ground runs down with no gap, one is open at a time, the same tap, a tap outside
and Esc shut it, the focus comes back, its end comes in sight above the dock, it moves in 240 ms and not at all with reduced motion, and it is loaded late. What it lacks, with the place that has it:

| Missing | Taken from |
|---|---|
| Its own colour: today its ground is grey | the pack's tile (`--kin`) |
| A tap that picks and grows, and a first tap that only picks | the stati on a line (`PrepTiles`) |
| The row slid so that the tile stays under the finger | the marche (`useRowSlide`) |
| Its long words behind one small key | a macro's ring (`k-grownask`) |
| From one tile to the next only the content changes | nobody: today the part shuts and opens again |

The other 18: the words under the stati; under the gym's legend, numbers and block heads (three near copies); the gym's voto and its held row; the chart and the costs of `SmallFact`; the micros' label; the open voto; its criterion; the day's voto;
the weather's tile; the line's choices; the explained tile; the second line; the macro's rows; the portions' tile.

## Two things to know before the piece is built
1. **The marca's tile does not say the picked pack's €/kg.** It says the median of all its packs (`choicePrices`, `cost.ts`; `boxes.tsx` `p.perKg`), and picking a pack does not change it. In the export of 20 Dec: 105 packs of 100 marche, 95 marche with one pack, 5 with two;
   of the 4 with two prices, 3 say a €/kg that is neither pack's (up to 2,5 times apart). So the name may take the €/kg's place **only if** the marca's tile follows the pack picked, as the box's numbers and voto already do. That is the pick here. Else the €/kg stays in the part.
   The voto counts the cheapest pack (`cheapest`, `library-data.ts`), the tile the median: two answers to one question, today.
2. **«None» needs a place.** Today a second tap on the marca, the pack or the stato that is on takes the pick off (Q-194 (a)); with the law it shuts the tile. So taking it off is a key inside:
   for a marca «the mean of all», which says something new in 6 foods of 84 (the others have one marca); for a pack nearly never (at most 4 of 105 have a value of their own): no key there.

**Which touch clears a stato today** (`PrepTiles.tsx`): the tap on one that is on **with its words open**. On a line: tap 1 sets it, tap 2 opens the words, tap 3 clears it. In a food's box one tap lights it with its words, the next clears it.
If a tap outside shut the words, one more tap opens them first. Another stato of the same group takes its place; the lock never clears; the hold in a food's box is «off for this food», another thing.

## What does not fit, and why
The reason stands on each row of the tsv. The two that look like they should: **the voto in a box** (its small bars are the large ones; a head left above would say the same bars twice) and **a serie** (its numbers are always grown, under it).
The day's voto is a second key to the strip under it: the mend is one key fewer.

## Drawn, waits for the user (W-273 (2))
`from-lifeos/grown-tile/`, over the real pages at 320, 360 and 390, each beside today's. **A**, one thin line (the pick: 48 px more for a pack at 360, the ring's look); **B**, the name on its own line (92); **C**, a word before each value (92).
All three: the tile's own colour, no gap, light to touch and dark to read, a dashed «+ Nome» where a pack has none. On a line of a pasto a pack is only read, with one key to its food (the line already ends with that key: one of the two goes), and a stato has «Togli».
A blind reader chose C for its words. One limit of the page: «Ingredienti» is 320 px high at most and scrolls inside, so a taller part there may end under its edge.
