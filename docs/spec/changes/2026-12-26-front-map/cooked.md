# A cooked dish as an ingrediente: built 1 Jan 2027, look A (W-286 (2b), Q-692 (a), Q-693 (a))

The pictures: `~/Projects/LIFEOS/review/2026-12-31/cooked/index.html`, on the app's real pages with a made-up ragù (5 foods, 1.410 g raw, 980 g cooked), 360 and 320 px. The drawing's code is `drawing.patch` there.

## The flow
1. One ricetta is chosen (the one on, in the pasto's box). The user types its **cooked weight**, the one thing the app cannot know.
2. The app works out every value per 100 g: the ricetta's total × 100 ÷ weight (kcal, macros, their kinds, micros, cost). Under a weight that could not hold its macros (over 100 g in 100 g) it says «—», never a wrong number.
3. A new ingrediente is made with the pasto's name. The pasto, its ricette, days and plans are not touched. «Annulla» takes it back (PAT-21).
4. Its box says «Ricetta» (a tap goes to the pasto) and «Peso cotto». It is bought «già cotto», so its stati offer only keeping and warming (FD-96). No «+ Marca» and no barcode: it is not bought.

## The looks
- **A, recommended: from the pasto.** One new key among the box's actions; the box is redrawn as the ingrediente it would make, hatched, with the weight's field open; tick or cross. It is what «Unisci» does (`way-of.tsx`): the change is seen before it is written. While typing it shows kcal, macros and €/kg; the micros come with the box, or the field would move under the finger.
- **B: from the list of ingredienti.** «Ragù 980» typed at the list's head, as an assunzione's «Nome e dose» (W-42); the row under it changes; «+» makes it. Shorter, but only a shut row is seen, a pasto of several ricette needs another choice, and the page must send the pasti's numbers too (today it sends none, W-10).
- **Not drawn, C: weighed in the other pasto's line** (× 1 turned into grams). It makes a thing inside an amount, unseen (`kinds.md` 10), and asks the whole pot's weight while a plate is being weighed.

## When the ricetta changes later (Q-691 (a))
- The ingrediente keeps its numbers: that pot was cooked the old way. Its «Peso cotto» tile is outlined and says «ricetta cambiata». No day moves.
- The next pot: its weight typed on «Peso cotto» works the values out again from the ricetta of now, for the days to come. No second key. The same weight typed again counts too (`ValueEditor.again`).

## What is stored: no migration
- The row: `catalog_items`, catalog `food`, **`based_on_id` = the ricetta** (`recipe` or `recipe_way`). The column is there, moves with a join (`merge.ts` 304), comes back with a restore, and no reader gives it a meaning on a food today.
- `cookedGrams`, a new field in `catalog_values`. Not `grams`: that is the mark by which «Tipo» turns a food back into a pasto (`turn.ts`).
- Each value a normal row with source `cooked`, said «ricetta»; a kind in grams `typed:cooked` (Q-689 (a)). `sourceKind` must answer null for it, else it reads as «stima».
- «Changed» is worked out on read, never stored: a value still `cooked` that differs from the ricetta's today. One the user typed since is theirs and is not compared.

## Measured on the 24 pictures, and what is left to mend
- By script, 360 and 320 px: the page never wider than the screen; no word clipped outside a row that scrolls sideways (but «Olio extravergine di oliva», there today); A's field stays at one height at every weight; title to keys 226 and 216 px, so both fit over a keyboard once the box is scrolled up. The preview and the made box say the same: 139 kcal, 11 · 6 · 7 · 1 g, 7,44 €/kg.
- **Not 44 px:** the new key, the tick, the cross and «Ricetta» are 40 px high, as every key of that row is today. A change of the kit's row, not of this one.
- **At 320** two tiles run past the edge of their sideways row: «ricetta cambiata» and «€/kg». To mend in the build: the words become «cambiata».
- Not seen: a real phone, its keyboard, no network, a pasto with several ricette.

## The build
1. **core** `food/cooked.ts`: `cookedPer100` (pure; each line after its preset stati, held pasti too) and one verb, make or weigh again. Tests: totals = 100 g × weight; a value missing in one food stays missing or «at least», never 0; refused with no foods, an impossible weight, a taken name; «Annulla» leaves every table equal.
2. **Past days first.** Weighing again changes the food, and past lines read vitamins, kinds and water from it (`kinds.ts`): it goes through `keep-past.ts`, or waits for Q-691 (a)'s own step. Test: a day eaten reads the same before and after.
3. **web** A's key and box, the two tiles, the word «ricetta» as a source. In the kit, a field that tells what is being typed (`ValueEditor`; today it speaks only when it shuts) and the key's icon.
4. Edges as tests: the ricetta archived (the tile stays, the pasto no longer opens), joined (`based_on_id` follows), binned; an ingrediente never offered inside its own ricetta (a circle).

## The question
**Where do you turn a cooked dish into an ingrediente?** «Rests on: the pictures; `way-of.tsx` (a change drawn before it is done), `MakeInPlace.tsx` (name and dose in one line), `shelves.tsx` (the list of ingredienti is sent no pasto), `based_on_id` on 0 foods in the code.»
- (a) **recommended:** in the pasto's box: a key, the weight, every value seen before you say yes.
- (b) In the list of ingredienti: «Ragù 980» in one line, only its row seen.
- (c) Both: (a) now, (b) once the list is sent the pasti.
