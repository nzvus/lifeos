# Change 2026-12-24-redraw — two blocks drawn again, and the way of drawing on trial

**Status:** opened 24 Dec by a lead. Pictures only: branch `redraw`, never merged; the look waits for the user.
**Zoom:** Z4 (the open block of «Ripeti», PL-44; the rough day and the day's closing, BD-46).
**ORCA cells:** none changed: only how they are drawn.
**Premises checked:** § «The faults, measured».

## Why (the user, 24 Dec 19:20, dictated; the inbox holds it whole)
«le chips dei giorni potrebbero scorrere tranquillamente su un'unica riga e iniziare la riga con una
piccola icona […] sotto a l'icona della scelta dell'orario […] poi si apre sotto […] Pensa a più opzioni
[…] non mi sembra affatto ben spaziato, ben ordinato, allineato […] non sembra un blocco che si riferisce
al piano […] L'icona […] della freccia circolare mi piace.»
«ci sono giorni in cui metto tutto e sono più o meno esatti […] due range configurabili su un'unica
tile, di quelle con le barre, tipo quelle del tempo […] Drag and drop? […] nemmeno chiudi giornata non mi
è mai piaciuto […] sono tutte scritte […] i testi non mi piacciono.»

## The options (kit pieces `RedrawRepeat`, `RedrawRange`; `localStorage.redraw` = «a1 b2»)
| | Shape | Reuses |
|---|---|---|
| **a1 (pick)** | two lines: days sliding; hour chip, three suns, tick; the hour opens the clock below | `k-moment`'s head tile, `k-livechips`' slide, `ClockPicker` |
| a2 | days sliding; one ruler of the day's three skies: drag = hour, a sky tapped = its part | the sky bands (VIS-61), the clock's mark |
| a3 | the week as seven columns, the meal standing at its hour or over its part | the week strip's day columns (VIS-63) |
| b1 | the clock's ruler with two flags | `ClockPicker` |
| **b2 (pick)** | the day's own bar goes on, hatched, between two handles | the day card's bar (VIS-51) |
| b3 | past days as columns, a window with two sides over them | the clock's «their hours» columns |

In all of (b) the start says «all logged»: the tick alone closes the day. Pulled, it says «≈ from–to».
«Manca qualcosa» (closed in part) has no key of its own now: the range says more. The user may want it back.

## The faults, measured (the refused drawings)
- **Ripeti:** 5 rows, about 262 px; days wrap 4 + 3 and leave a hole; gaps 8, 6 and 4 in one block; five
  widths (60, 76, 78, 95, 266); the clock inset 8 px; 11 words, 16 targets; the seven white days are the
  loudest thing on the page; no mark of the plan; ✓ and ✕ inside the clock seem to save only the hour.
- **The rough day:** 6 rows, about 264 px, 36 words; «Chiudi» and the levels answer one question twice; the
  levels look the same, the size of each is not seen; «come al solito» goes when the log is above it; a
  44 px field beside a 32 px key; the action at a list's end (VIS-110).
- **Not seen in any picture:** a finger dragging the clock inside the box **deletes the meal** (the row's own
  swipe takes it). It is in `plan-repeat`'s refused block too: driven there, one call with the meal's id
  went out. The app that is live has no clock inside a swiped row.

## The rules, and where each bit
| Rule | Where it bit |
|---|---|
| One grid, 4 px (PRD-31) | the block stood 10 px inside the box's edges, in my first drawing too |
| Planned = outline and hatch (VIS-22) | how the days say «plan» without a word |
| No action at a list's end (VIS-110) | the tick stands on the line it confirms |
| 44 px targets (PRD-12) | a 7 × 3 grid of cells fell: 29 × 32 each |
| Never under the finger (NN/g, sliders) | the number stands above the bar |
| A way without a drag (WCAG 2.5.7) | a tap on the bar brings the nearest end; the hour can be typed |
| A cut item says «slides» (NN/g, carousels) | Friday half seen; seven dots tell the days out of sight |
| One sign, one meaning (VIS-20) | a struck arrow for «stop» read as «forbidden»: now the lit tick |

## Where the app already has the combination (at 360: Oggi, a past day, Elenco, Come valutiamo, the gym, /kit)
| Combination | Pieces |
|---|---|
| Icon tile at a row's head | `k-moment` (`Box.tsx`), `k-chead` (`ChartHead.tsx`), `k-top.badged`, `k-blockhead`, `k-statorow` |
| Chips on one sliding line | `k-actrow`, `k-dockrow`, `nav.k-chips`, `k-sortband`, `k-livechips`, `k-livekeys` |
| Bar with a handle | only two: the clock's ruler (`ClockPicker.tsx`) and the weights' slider (`Slider.tsx`) |

About 22 kinds of sliding row: gaps 4, 6 and 8, heights 28 to 48. One row, one height, is work for the front end.

## The way of drawing: which step found what, and its cost
| Step | Found | Cost | For the whole front end |
|---|---|---|---|
| 1 Census, by script | the pieces reused; that a two-handle bar did not exist | a script, seconds a run | **keep**: once for the app, a table; not again for each block |
| 2 Faults measured | 15, against the 6 the user named | one script | **keep** |
| 3 Rules, a reader | 8 that bit; the no-drag way, the number above the finger | 80 k tokens, 1 min | **keep the table, drop the reading**: the same pages each time |
| 4 Three shapes each | b1–b3 were one idea in three skins, seen only by a critic | most of the building | **keep**, but first name each shape in one line and throw out twins |
| 5 `asked`, blind, one round | 18, none that stops the use; the hidden second handle | 50 k, 1 min | **keep**, first, before anything is polished |
| 5 `uniform`, three rounds | 25, 21, 11; none that stops the use | 389 k, 9 min | **one round**, then a script for gaps, edges, contrast |
| 5 `broken`, three rounds | 15, 13, 7; **all 7 that stop the use** (4, 2, 1) | 411 k, 33 min | **keep, every round**, with real touches, before any picture is shown |

Three rounds: 58, 34, 18 faults (110; 91 mended, 19 refused with a reason, each in the ledger's note
below). It stopped at the third round, not because a round came back empty: the last mends were driven
again by a script, not seen by a new critic.

**The lesson:** pictures hide what a finger does. The refused block deleted a meal, my first drawings did
too, and no picture, rule or measure said so. **Refused faults:** the hatch has two uses in the app already;
the hour is on its chip and its clock, as everywhere; the line's tile is 36 as its row; the app's clock
takes a scroll (its own fault, not the drawing's); opening scrolls the block into view; a day starts at
04; two close flags part; handles stand outside what they bound, so they cover b3's own column at the
start; suns 27 px wide at 320; a failed save closes the block; a2 shows three days at 320.
