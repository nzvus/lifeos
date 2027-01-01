# One sign for each of the four questions (W-284 (5), drawn 1 Jan 2027, not built)

The user, 27 Dec: «Dobbiamo unificare la visualizzazione anche di questo», «rispetto a chi, rispetto a cosa».
Pictures: `~/Syncthing/.fleet-carry/from-lifeos/quattro-segni/index.html`, real pages of the made-up account, 14 places, each as today and in three languages, at 360 and 320.
Originals, the stylesheet and the script that draws: `LIFEOS/review/2027-01-01/four-signs/` (`code/`, `reuse.md`, `shots/measured.jsonl`).
The forecasts, the coming sessions' loads and a stima's ± are examples: the app does not work them all out.

**Answered 1 Jan: A, the fill, and no legend:** a tap says it (PAT-115).

## The three languages

| | When | What | How sure | Against what | A sum |
|---|---|---|---|---|---|
| **A, the fill** (recommended) | before or after the «now» line | solid done · hatch planned · dashed edge expected · a diagonal skipped · filled in part: half done | an edge that fades | a line with a full flag: set by the user · an empty flag: worked out · a band: a norm · dots: the user's usual | a thin strip of its parts |
| **B, the marks** | an arrow beside the mark | disc · ring · dot · half disc · barred ring | a whisker | a flag, a ruler or a clock at the line's end | a small pie |
| **C, two lanes** | what happened above, the plan below | thick lane, thin lane | a wedge | a triangle, a bracket or a circle at the edge | both lanes |

In all three colour only judges, and hatch and dash keep one meaning each: «too much» becomes a full red, «about» a fade, «missing» a tile turned off.

## The numbers, by script

Texts in no tile: as many as today in all 84 pictures of the three. No page wider than the screen, no new key under 44 px. Height as today, but: the day's rows in C, 45 px more; a scheda's coming
sessions, a new row of four tiles, 54 px more in all three.

## What each cannot draw well

- **A:** a plan whose hour is gone and one to come differ only by their place; a price has no line of time, so then and now rest on solid against dashed.
- **B:** crowds the kcal bar; one flag for a goal set and one worked out; a stima and a plan are one in a sum; at 320 a muscle's name is cut in the gym.
- **C:** the two lanes are thin on the bar; a day done is weaker in the month.
- **All:** the minerals' bars are too narrow for four signs. A goal given by someone else was not drawn: there is no such data.

## The build, after the answer

The kit's hatch, dash and lines first, once for all; then each owner its own: W-267 (the day's card, bar and rows), W-154 (charts, forecasts), W-271 (whose a target is), W-211 (the gym's advice and its
coming sessions), W-219 (the days and the month). The sleep chart's page is an old one: its norm goes on the sleep's tile. Not seen: a phone, a finger, the light theme.

## What a tap says of each sign today (1 Jan, `node scripts/signs.mjs --list`, read from the code, no tap tried)

| On the current pages | Silent | Of |
|---|---|---|
| signs: hatch, dash, dots, fade, flags, ticks | 102 | 123 |
| rows and words that only name marks (legends) | 13 | 13 |
| keys with an icon alone | 3 | 44 |

**Built 1 Jan, late:** of the 118 silent and owed above, 60 are left, and about half of those on no page in use. The day's card, rows and bar, the charts, the voto and the cube say
themselves (`energy-says`, `nutrient-says`, `row-says`, `charts-says`, `line-says`, `cube-says`, all through `valueSaid`). The day's, the voto's and the cube's legends are gone. Left on
pages in use: the live session (`LiveRun`, `LiveCard`, `Dock`), `Time`, `MonthGrid`, `DateNav`, the sleep's dial. The fill's own look (A) is not built: the hatch and dash are today's.

33 more signs mean nothing (a skeleton, a backdrop). The three keys: the day's «whole» or «roughly» tick, and in «Ripeti» the amounts and the part of the day: they only light.
The verdicts are in `scripts/signs.json`; the check in `npm run lint` lets both counts, silent and legends, only go down. It does not see a mark drawn by inline style or SVG attributes, nor if a sentence fits its mark.
