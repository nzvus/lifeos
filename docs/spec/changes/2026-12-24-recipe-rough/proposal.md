# Change 2026-12-24-recipe-rough — the same dish in more ways, and a meal with no known ingredients, drawn again

**Status:** R1 and S2 chosen by the user on 25 Dec («Your call, come vuoi», as pictured) and built on main; the options
left out are on the local branch `recipe-rough-refused`.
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
- An ingredient put in a rough meal keeps the typed numbers and price as a line of the meal, summed with the foods' own; «Nell'Elenco» keeps both.

## The user's remark on S2's picture, 25 Dec (verbatim)
«Ma perché sono quadrate le cose dei macro? […] Perché il contorno deve essere fucsia? E perché sborda così tanto da
tutto il resto? […] se fosse una cosa graduale, tipo di luminosità, ok, ma un contorno vero e proprio sborda, o sbaglio?»
then «Sì, più che altro il fatto che sia diverso è indice del fatto che non riutilizzi gli stessi elementi, o sbaglio?»
- **Shape:** a state changes the line and the fill of one drawing, never its shape, size or place (PAT-103).
- **Fuchsia:** it was the photo's mark of the finger, not the app: marks are a hand outside the tile now.
- **The open entry's edge** (not merged, the user looks first): past the box today a line of 1 to 2 px, then a glow
  to 6 px at the sides and 13 px below; the try keeps both inside and lets them fade.

## The twins: does the kit's empty state keep the drawing? (read in `packages/kit`, 25 Dec)
| Piece | Same shape, size, place | |
|---|---|---|
| kcal bar, macros' rings, price tile (`.k-missing`) | yes | mended here, compared by `e2e/kit.spec.ts` |
| `MicroSky`, one micro not known | yes | its column stays, no fill |
| `MicroSky`, none known | yes, mended | every column, dashed |
| `MicroSky` waiting | yes, mended | every column, empty |
| `Score` bars, a criterion not known (`.k-voto-unknown`) | yes | dashed column of the same width |
| `Unknown` («non so») | yes, mended | the mark or the bar dashed, «—»; what is missing is for a reader |
| `MacroRings` read only, not known | yes | «—» in the ring, dashed now |
| `Nutrients` read only, kcal not known | yes, mended | «—» and the bar dashed |
| `TimeInput` empty | yes | muted «--:--» |
| `PrepTiles` with no source (`.nodata`) | yes | dashed edge |
| `BarcodeBand` nothing found | yes | colour only; its line of words is under it |
| `DayPart` empty | yes | fainter |
| `VariantRow` with one or none | kept | the «+» fills its row (VIS-111): no value is unknown there |
| `Box` planned | yes | fainter outline (VIS-22) |

## For the one food (found 25 Dec; the user, through the master: estimates and ingredients are to be ONE thing)
- A number a rough meal does not say counts as 0 in the day's macros and limits, its voto, the protein spread, the
  meal's «porzione» and Andamento's means (`features/progress/period.ts`); sugars typed do not reach the day's free sugars.
  The local branch `label-asks` makes them floors in the day («≥», judged only past the mark, Q-282 (a)). Unfinished:
  Andamento; one test red, «a day said roughly is not judged on its food»; its rings do not compile.
- Drawn on paper only: zuccheri and saturi as dashed arcs on the rings, Sale as a dashed column, one tap each.
- A rough meal with a food added cannot be given the numbers it lacks: (a) its rough line opens as its own box, or
  (b) the total is typed and that line takes the rest.
- A rough meal with the name of a saved one, its numbers not the same, is refused; the toast does not say to rename it.

## Left in the kit (measured 25 Dec, #732)
- Targets in an open box, px high: price 28, ricette «+» 32, kcal 36, the day's top tiles 37, actions 40, the halves 45.
  44 everywhere needs about 40 px more box: the user's choice.
- With the count open, four keys at 320 are cut by about 24 px (50 before). Claude's pick: the row is only the count's
  while it is open, as the note's field (PAT-13 R9); a new behaviour, not built.
- `core/engines/view/view.ts` does not say which drawing an unknown value left out: `MeasureView` always draws a bar.

## Not settled here
- «Stima 60 %» is out of the day's box, for every entry; its score still counts it (Claude's guess, in BACKLOG).
- The price tile of the day's card is cut at 360 («7 senza pre…») and stands alone in a row: main's too.
- Values typed on the day say «salvato» with no «Annulla»; the same in main.

Made-up data: a script of the round's own, deleted once it was over (git keeps it).
