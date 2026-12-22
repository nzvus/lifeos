# Study: small · touched, one behaviour for every row of things — 22 Dec (finished as a picture the same evening; the last section wins)
Nothing built. His words (whole in the inbox line «the user,
22 Dec about 16:50»): lists down refused; chips, the text running or symbols when small, opened
by a touch, «quella cosa dappertutto»; the pasti's display holds the macro beside voto and kcal.
Picture, table, scripts, markup: `LIFEOS/review/2026-12-22/small-touched/` (not in the repo).
Read: `design.md` whole, the brief's IDs, VIS-10, VIS-70, VIS-90, PAT-103, the refusals W-109,
W-110, 12 and 13 Dec, the memories, `variants.md`, `gym.md`; PAT-109 has no line in `docs/spec`.

## Counted (from `w214-down`'s 81 rows as drawn, seen again today; code read per piece)
- 22 kinds of sideways row on the current pages. By what a row holds: **things** 9 (a pasto's
  figli and genitori, a riga's marca, marche, confezioni, sessioni, a scheda's esercizi, the
  session's esercizi, a marca's voto column), **keys** 10 (sort, actions, the two halves, the
  list heads, barcode, day filters, dock, day actions, the models' links, save), **values** 3
  (fact tiles, micros, a percorso's facts).
- 8 of 22 take the behaviour, 1 goes away with the ricette (genitori), 13 do not.
- Of the 8, at 360 most items are cut or out of sight in 4 (figli, a riga's marca, both esercizi
  rows), in 2 more at 320 (marche, confezioni); sessioni is 5 to 6 swipes long. Tap and hold
  per row: read in the code, 22 of 22; tried on the screen: 3 of 22.

## The clashes (what a tap already means on a row of things)
| Row | Tap today | Hold today | Under the rule |
| --- | --- | --- | --- |
| Marche | picks, the box redraws; on the one on: un-picks (the mean, 13 Dec) | rename + bin | the same: picked = open |
| Confezioni | picks; its price: the price's field | grams + price + bin | the same; nothing more to show |
| A riga's marca | picks and saves, the row stays (Q-411) | – | the same |
| Sessioni | picks the date, the box redraws | – | the same |
| Esercizi (session, scheda) | goes to it / lights it | the row becomes its verbs | the same; one is always lit |
| Figli | number: − k +; **name: goes to that pasto** | – | the only true clash: see the rule |
| Cube keys, filters, sort, models, facts | zoom, filter, sort, go, edit | – | not rows of things: untouched |

## The rule, as far as it stands (leaned to, not approved)
1. **A row of things is one piece: `VariantChip` in `VariantRow`** (PAT-103). Small: its colour
   stripe (or its own symbol where the things of the row differ by symbol: esercizi), its name
   cut at the kit's own 14 ch, one value. Touched: its name whole and every value.
2. **The tap chooses, and the chosen one is the open one.** It is what the tap already does in 7
   of the 8 rows; nothing new is put on a tap. A second tap un-chooses only where the row may
   have none (marche: the mean, as built); elsewhere it does nothing. So a row always has at
   most one open, and with a chosen one its height never changes.
3. **A thing's tap never goes to another box.** The figli's «name goes to that pasto» ends with
   the ricette (Q-565 (b): a ricetta is chosen like a marca, the box redraws); no new gesture.
4. **The hold stays the edit** (PAT-13, Q-582 (a)): rename, bin, verbs. Untouched.
5. **Keys and values never take it** (a key acts, a value's tap is its edit): icons only, two
   items, numbers, a row whose longest name is under 14 ch with no value.
6. **The macro of a pasto** = the shut row's own strip (`k-ribbon`, PAT-105 «the strip split by
   kinds»), at the chip's foot, small and touched; kcal only when touched; the voto's number in
   its band's colour always. No gram numbers on a chip: the box above shows them (PRD-29).
7. **Text that runs:** at rest nothing runs in a row of things (a small chip ends with «…»);
   only a touched chip wider than its row rolls. Why: `RollText` moves each cut line by a frame
   loop for ever (`RollText.tsx` `tick`), and under reduced motion nothing runs at all, so the
   touch must be the way to read in any case.

A check a script could run (not written): each sideways row declares `things | keys | values`;
only a `things` row is `VariantRow`; a tap leaves the same chip under the point, the row's height
equal, and a touched chip not wider than its row has 0 letters cut, at 360 and 320.

## The piece reused, and where it already is
`VariantChip` (`packages/kit/src/VariantRow.tsx`): Marche, Confezioni, Sessioni (esercizio and
scheda boxes), a riga's marca (`ChoiceList` `row`), a choice's column (`ChoiceList`), the held
frame (name + price + bin). New places: the ricette (today `KinRows`' chips, same CSS family
`k-kin`), the esercizi (today `LiveChips`, 2 places: `Gym.tsx`, `PlanBox` `ground.chips`). In the
session the chip keeps the session's height (44), ground and ring: the place's own (PAT-102).

## Measured on the picture (CSS and markup injected over the real pages; `look.mjs`)
Every pair «open before × tapped», from the row's start and from the chip in view.
| Width | Taps | Same chip under the point | Row height changed | Rows under moved | Left edge still | Touched whole in view |
| --- | --- | --- | --- | --- | --- | --- |
| 360 | 187 | 187 | 0 px | 0 px | 114 (else the row slid, at most 157 px) | 157 |
| 320 (the earlier slide rule) | 179 | 179 | 0 px | 0 px | 170 | 92 |
Row heights: 28 (box rows), 44 (session). Three steps hold the chip: the row scrolls by what its
left edge moved; it slides on till its end shows, never past its start nor off the point; what is
left, the chip is widened to cover the point. **Open:** 30 of 187 touched chips still cut at 360,
none wider than its row (the slide's limits); the 320 run with the last rule not finished.

## Defects seen on the picture
- Fixed: brand tints lost; the lit esercizio fainter than the approved one; a 9 ch cut (now 14).
- Open: two esercizi with one movement share a symbol (only colour and marks tell them apart);
  the genitori row and «+ figlio» still drawn; a touched chip sometimes cut (above); the row's
  «+» slides out of sight when a far chip opens.
- Not done: the picture at 320; the side-by-side with the `/kit` gallery (`piecesOff`); Marche,
  Confezioni, Sessioni drawn (two of the three places drawn are new ones for the piece).

## IDs it would change (none changed yet)
PAT-103 (every row of things; small and touched; the ricette), VIS-10 (a small chip's name does
not roll), the session's esercizi row (round 18: symbol when small), MOD-23's kin chips (Q-565
(b)). Kept: PAT-13, PAT-102, PAT-105, VIS-06, VIS-110, VIS-111, PRD-29, PRD-30, Q-411, Q-582 (a).

## The build, when approved (slices; each with its tests)
1. Kit: `VariantChip` gains `symbol`, `values` (the first small, all touched), `strip`; the CSS of
   `look.patch`; the three steps in `VariantRow` (`variant-row.test.tsx`, a random-order test).
2. `RollText` skips a small chip (`roll-text.test.ts`), VIS-10's line; `ChoiceList` `row`: the
   price only touched (`choice-list.test.tsx`).
3. `LiveChips` drawn by `VariantChip`, the session's size kept (`live-run.test.tsx`), the held
   verbs row unchanged, compared with round 18's photos.
4. The ricette's row, with change `2026-12-17-recipes` slice 1; the check in `e2e/layout.spec.ts`.

## Finished, 22 Dec evening (job C1): what changed from the text above
Picture: `LIFEOS/review/2026-12-22/c1/` (`index.html`, `picture-360.png`, `picture-320.png`; `c1.mjs`,
`look.css`, `st.js`). Five places on real pages, before, small, touched, each from the real page in that
state, so the box round the row follows the touch.
- **One content for food** (ricette, marche, an ingredient's marca): small = name (11 ch), kcal, voto, macro
  strip; touched = the whole name and the price. The kcal is small too: the user names macro, voto and calorie
  together (changes rule 6). It is what Oggi's own pasto row holds.
- **A cut small name rolls**, as every line (VIS-10; «fai scorrere il testo»): rule 7's «at rest nothing runs»
  falls. In the photos motion is off, so it shows «…».
- **Esercizi:** the chip of today, its symbol with the kit's own mark of the tool (`Glyph` `equipment`) and its
  sets. Two that share both keep their name: 1 pair in Push, 0 in Pull and Legs; in the unused «Core» 2 pairs.
- **The touch:** the row slides so the chip is whole, clear of the fade, and still under the finger. Every pair
  measured: 295 at 360 (pasti 47, marche 15, a riga's 19, session 107, scheda 107), 282 at 320 (47, 15, 17, 102,
  101): under the finger all, height changed 0 px, letters cut 0; whole in view 295 and 274. The 8: one name
  («Overhead cable triceps extention») wider than a scheda's row at 320 rolls there.
- «Aggiungi un genitore» and the figli are gone from the picture.
- **Seen, not of this job:** the Elenco sorted by kcal says 465 for a pasto whose open box says 487 (another 516
  against 515): two reads of one number, to look at with B2.
The question is Q-646 in the backlog.
