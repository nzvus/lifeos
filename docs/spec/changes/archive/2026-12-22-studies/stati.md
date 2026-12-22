# Study: a food's preps (stati), before step 8 — 22 Dec
Reads: W-167, W-166, W-141, W-72 (1)–(3), the item that waits on W-167, W-159; the archives
`2026-12-04-stato`, `2026-12-11-stati-2`, the rethink's path, `2026-12-17-recipes`; PAT-113,
FD-96, Q-416, Q-448…Q-460; `core/food/states.ts`, `start-name.ts`, the generated factors,
`preps-row.ts`, migrations 0014 and 0016; the export of 21 Dec, by script.
## The answer
**The study the backlog asks for was done and answered on 11 Dec, after the refusal, and is
live.** W-166 (refusal) → Q-455 → W-167 → Q-456 (a) «each kind one home» → Q-457 (a) the bought
marks as a set, chips in the row → Q-458 (b) → Q-459 (a), Q-460 (a); #519 is in main. The
«Left» lines of W-166, W-167 and W-141 were written before those answers and the 13 Dec sweep
kept them. The export says the model works. So: **no new model, no new look, no table in step
8's migration.** What is left is four gaps in data and sources (below).
## Counts (export of 21 Dec; scripts `stati.py`, `lines.py`, `miss.py`, `own.py`, `check.py` beside the page)
- Lines on done meals: 1.879. With a prep: **138** (first 29 Nov). By pick: stewed 95, pan 22,
  boiled 13, boiled + fridge + reheated 4, oven 3, boiled + fridge 1.
- Never on a line: steamed, fried, grill, freezer, the share eaten switched off. Never set: a
  prep off for a food (0 values), a factor typed by him (0 of 48 own factors).
- **Where a prep comes from:** 123 of 138 equal the preset of the line's saved meal (its own or
  a nested meal's); 14 differ or have no preset today; 1 is on a food logged alone. All 15 are
  on or before 10 Dec. **Since 11 Dec (11 days): 88 lines with a prep, 0 differ from their
  preset**; 5 lines have none though their meal presets one.
- **Coverage since 11 Dec:** of 54 lines of raw or dry meat, fish, eggs, legumes, tubers and
  grains (must be cooked to be eaten; a guess for oats), 50 carry a cottura.
- Keeping and warming: 5 lines, 7–10 Dec; none since (they left the saved meal, Q-458 (b)).
- Foods: 121 live; 40 are in a group that is offered a cottura; 11 were ever logged with one.
- Bought marks: stored on **1** food (equal to its name's guess). The name gives a mark to 23
  (dry 8, cooked 8, frozen 7), says «raw» on 8, nothing on 90. No name says two at once.
- A state in words in a name (W-72 (1)): 22 of 121 live foods; 0 of 102 brands, 0 of 105 packs,
  0 of 21 saved meals. One pair of foods differs only by a state word.
- Saved meals: 19 of 291 lines hold a preset (13 on live meals); 9 live meals hold another meal.
- 194 lines have no prep though their saved meal presets one today; 189 are before 11 Dec.
- Not countable: taps. The export holds no history; «changed» is read as «differs from the preset».
## The model, as built and as the sources say
| Thing | Lives on | Changes | Source in code |
|---|---|---|---|
| Bought marks (dry · frozen · cooked) | the food, one text list (`start`) | cooked: no cottura, reheat allowed; frozen: picks a study's frozen row; **dry: nothing** | name stems, else his |
| Share eaten | food or brand (`edible`), a line's number | every value | CREA, USDA SR |
| Cottura (7) | a saved meal's line (preset), a day's line | 9 micros (A, C, folate, B12, Ca, Fe, Mg, K, Na); the voto after it | median of USDA R6, Bognár 2002, Lee 2018, Bureau 2015 |
| Fridge · freezer · reheated | a day's line | starch → fibre (2 groups), potato's C and folate | four studies, USDA R6 one row |
| Own factor, prep off | the food (`stato.<key>.<x>`) | over the group's | his, or a table's row |
| Yield (CREA Tabella C) | code, by group | **only the food's water, read by nothing** | CREA |

Never changed by a prep: the weight he typed, price, NOVA, fat (no uptake in frying, no drip
from meat), salt taken from boiling water.
**Opened today:** EuroFIR D2.2.9 (Vásquez-Caicedo et al., BfEL, 2007, the PDF's text):
«Weight yields should be applied at recipe level · Nutrient retention factors should be applied
at ingredient level»; each compiler uses its own yields; microwave has no factors («Use general
factor for Cooked by Moist Heat»); factors exist only for dry heat, moist heat, fat or oil; the
rules follow Bognár 2002 and «need to be further validated»; cooking also brings «Fat uptake
(e.g. fried potatoes)» and «Salt absorption». USDA Table of Cooking Yields for Meat and Poultry,
Release 2 (2014, the PDF's text): yield = 100 × hot cooked weight / raw weight, with % moisture
change and **% fat change** per cut and method (ground beef and pork: patties, drained crumbles).
USDA Retention Factors R6 (2007; data.gov's page): 26 vitamins, minerals and alcohol, CC0; no
newer release named. Marconi et al. 2018 (Foods 7:2): «the lack of specific retention factors»
limits recipe calculations; micronutrients «exhibit greater variability».
**So:** the app's split is the standard's (retention per line, FD-96; yield per meal = the
cooked weight of Q-459 (a)); Q-448 (a) (no microwave prep) and Q-454 (a) (no yield per food)
stand. No better retention table was found than the four the code uses.
**Not opened today:** Bognár's PDF (at KIT's repository; read whole on 11 Dec, the proposal
says), USDA R6's data file, the yields' rows (Excel), FSANZ (403), the round photos, `retention2.py`.
## Gaps found
1. **48 own factors nobody typed.** Migration 0014 wrote them on 9 foods from one USDA R6 row
   each (source «USDA R6 …», confidence 0,80). `ownOver` puts a food's own factors above the
   studies, so on those 9 foods Q-449 (a)'s numbers never apply — on the very foods his 9 Dec
   remark named. The archive's «keep his typed factors» is wrong: 0 are typed. Lines moved
   today: 5 (one tuber, boiled); the Library's lens on 9 foods.
2. **The factors' generator is not in the repo.** `states-factors.generated.ts` says «rerun,
   never edit»; `retention2.py` and its source tables sit in a review folder off the repo.
3. **The yield cannot reach his cooked dishes from a table.** 95 of 138 lines are «stewed»,
   whose weight is «not known» in code; so water from food (W-72 (3)) needs the meal's cooked
   weight, which is the recipes change (Q-459 (a)).
4. **Presets to check by eye** (his data, his tap): 4 of 13 live presets look off against FD-96
   (boiled where the liquid is eaten; a preset his day lines always replaced).
5. Small: the soy group has no cottura row (11 lines of one food); fat for fried and salt from
   water are not modelled (0 fried lines).
## Options weighed (words only; nothing drawn)
Refused, never again: Q-453's looks A (a «bought» tile among the values) and B (four tall tiles
under the row); dropped by him: a second row for the locked ones.
- **(I) Stay as built; mend data and sources.** Cost: one data repair, one script moved, docs.
  Frees: step 8 carries nothing for the preps; step 9 moves the row as it is. **The pick** —
  since 11 Dec every line with a prep arrived from its recipe with no tap.
- (II) A day's tap offers «keep it in the recipe». Would have served 14 lines, all before the
  presets were his habit. Not needed now.
- (III) A usual cottura per food, for a food logged alone or a new recipe. 1 line in 138 is a
  food alone; 2 of 11 foods were cooked two ways. Not needed now.
- (IV) A prep of his own (Q-460 (a) stands), or the bought marks cut to «cooked» alone (the
  other two change almost nothing; Q-457 (a) is approved): not taken.
## Decided here (each cheap; undo = reopen the item)
- W-141 M2–M7, M9, W-166, W-167: answered by Q-448…Q-458; their «Left» lines close on his word
  (question 1). M8 stays with `2026-12-17-recipes`. M4 stays Q-460 (a).
- W-72 (1): the name's stems are enough (they catch every state word of his 22 names that the
  chain reads); no dictionary. The freed item's (ii) «start from kcal and water» closes: no
  wrong guess changes a number on his 40 foods (read by eye: a guess). Its (i), Open Food Facts
  categories, moves to the add's work: a barcode food has no group, so no row at all — the
  group is the first thing to read from the categories, «cooked» the second.
- W-72 (2): the tile's fill and its «cos'è» say what it changes (PAT-113); not seen today —
  checked on his phone when step 9 moves the Library. W-72 (3): after the recipes' cooked weight.
- Step 8's migration: no table and no column for the preps; only data repairs may ride in it.
## Order of slices for the later build
| # | Slice | Needs decided |
|---|---|---|
| 1 | Docs: close the stale «Left» lines; correct «his typed factors» in the archive's log | question 1 |
| 2 | Generator and its source tables into `scripts/`; a test: generated file = its output | nothing (USDA is CC0; the others as parsed numbers with their citation) |
| 3 | Data repair: the 48 table-made own factors out (dump first, the list kept) | question 2; his «migrate» |
| 4 | With the recipes change: a meal's cooked weight → its yield → water from food | that change's stop A |
| 5 | On first use only: fat for «fried», a row for soy, salt from boiling water | a source read whole each |

Parked, his data, not asked now: 189 old lines could take today's preset of their meal.
## Questions for him (two)
1. **Are the preps right as they are since 11 Dec, so that the three open items close?**
   (a) recommended: yes — nothing new is designed or built, only the mends above. Reason: since
   11 Dec every cooked line came from its saved meal, none changed by hand.
   (b) no: he still finds it «poco funzionale» — he says in which place (the food in the
   Library, the saved meal, the day) and what he tried to do. Rests on: the export of 21 Dec
   (88 lines, 0 differ); Q-456 (a), Q-457 (a), Q-458 (b). Changes no answered Q.
2. **48 cooking factors sit on 9 foods as if he had typed them; an old script did.**
   (a) recommended: delete them, so those foods take the newer numbers (a dump first; the list
   is kept, so they can be put back). (b) keep them. Rests on: the export (48 values, source
   «USDA R6», 0 typed), `states.ts` `ownOver`. It corrects the log of Q-449 (a).
