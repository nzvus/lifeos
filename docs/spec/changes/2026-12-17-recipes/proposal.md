# Change 2026-12-17-recipes — a saved meal, its recipes and its portions (W-208, the study)

**Status:** stop A passed 18 Dec: Q-565 (b), Q-566 to Q-569 (a); the delta is final (22 Dec), the build in
`tasks.md`. The «(migration)» some answers name is not needed. Opened 17 Dec by his «ap» as a study only: rounds 0 and 1 of the `change` skill, up to
**stop A**. Nothing is built, no spec line outside this folder changes, no data is written.
**Zoom:** Z2 (the model: how a saved meal, a recipe and a variant relate, `model.md` §3), with one
Z1 line (a word of `product.md` §3) and Z4 rows after his pick.
**ORCA cells:** OBJ-25 «pasto salvato» (its definition), ATT-147 «genitori · figli», ACT-33 «start
from»; under option (b) or (c) one new object row («new OBJ ricetta», the next free number) and its
relationship to OBJ-25. None is written in `orca/` before stop A.
**Premises checked:** the § below, each with its file or its count.

## Why

His words, 15 Dec evening, on Q-547: verbatim and whole in
`archive/2026-12-15-write-door/proposal.md` § «His words, 15 Dec evening» (the lines from «il
porridge, ecco, questa apre una questione che riguarda le ricette» to «O magari facciamo
semplicemente tutte ricette»). Not copied again here. They join, each read whole in BACKLOG:

- **W-159** (7 Dec): «un pasto può avere più ricette… equipararlo alla visualizzazione e
  meccanismo… che sono le marche per gli ingredienti… vorrei evitare di… creare tanti pasti con lo
  stesso nome e poi uno, due, tre, quattro»; no keys «aggiungi genitore / figlio», a meal added as
  an ingredient from the one search; his doubts: must recipes share lines (4), which voto (5).
- **W-119 (5)**, Q-383 (5 Dec, parked by him): «una porzione di un pasto è un suo multiplier già
  salvato… o anche… una sua combinazione di quantità di ingredienti».
- **Q-547** (15 Dec, parked into this): what «Nell'Elenco» does on a voce whose meal holds another.
- **Q-459 (a)** (11 Dec): a meal's cooked weight «joins the study of ricette and porzioni».
- **W-167** (11 Dec): «nella composizione dei pasti, che in realtà in futuro saranno ricette».
- **W-28, Q-117 (a), Q-193 (a), Q-447 (a)**: a parent let go, a near parent offered (MOD-23).
- **R-333** (27 Nov): «le "versioni" credo esistano ancora, e devi eliminarle, adesso esistono
  genitori e figli, non "versioni" o quel che è».

## Reading list (searched 17 Dec, read)

Grep of `ricett`, `variant`, `MOD-23`, `ADR-0065`, `Q-383`, `Q-547`, `W-159`, `W-119`, `W-28`,
`R-333`, `parti da`, `porzion`, `genitor` in `docs/`, `RULES_LOG.md`, `ROADMAP.md` and memory (70
files hit); `Refused` in BACKLOG (3 marks: a word key, a pencil on a name, a look of the weather —
none on this topic, so no option here was refused before).

Read whole: `product.md`, `model.md`, `patterns.md`, `domains/food.md`; ADR-0060, ADR-0065;
BACKLOG W-208, W-159, W-119 with Q-383 and its study, Q-547; the archive's W-28, Q-117, Q-193,
Q-447, Q-459, R-333, Q-60; five-places `proposal.md` §157–§159 and §333–§336,
`deprecated-study.md` §0–§2; the rethink's «What the backlog changes in the path» 1; the
registry change's «Two slots, declared only»; `.claude/rules/spec.md`, `floors.md`; memories
most-scientific-model, model-as-picture, check-premise-on-export, export-meal-servings,
plan-entries-not-catalog, micros-computed-on-read, one-question-one-thing,
combined-looks-not-split-questions. Read by their rows on pasto, riga, porzioni and kin: `orca/`.
Code opened: `db/schema/definitions.ts`, `facts.ts`; `catalog/family.ts` whole; `food/kin.ts`,
`food/to-library.ts`, `food/preset.ts` whole; `food/recipes.ts` (`readRecipeFamily`,
`setRecipePartsVerb`), `food/meal.ts` (`recipeLines`), `things/log.ts` (a saved meal logged),
`kinds/catalog-type.ts` (`variants`), `features/library/kin.ts`, `i18n/food.ts`, `glossary.ts`.

**The lines this rests on (quoted):**

- MOD-23: «a meal's parent is one of its lines — another meal × a multiplier… WHEN a child's food
  is set under what a stored parent brings, or taken out, or the parent meal is deleted or
  archived THEN that parent is let go».
- MOD-20: «"variante di" is gone, his 27 Nov §333, R-333». MOD-21: «`parentId` means one thing per
  type, declared in its family rules (levels; no type has variants since R-333)».
- MOD-01: «variants? (object) its things may have variants, and what a variant may override;
  declared only, the model a study before step 8 (W-159, Q-383)».
- The rethink's path, 1: «One shape for "a thing with named variants" — a cibo's marche
  (ADR-0068), a pasto's ricette (W-159), a thing's porzioni… its study and question come before
  step 8, whose one migration carries its table if he wants it then».
- ADR-0065's tripwire: «a child that needs a parent with one of its quantities changed».
- ADR-0007, MOD-11: «a later catalog change never rewrites» a logged line.
- FD-93: «"× porzioni" multiplies every line»; FD-55: «"Porzione": a meal's ranges in its day»
  (the word is taken twice already: RULES_LOG 28 Nov).
- `product.md` §3: «pasto salvato» is the type's word; «ricetta» and «variante» are in no row,
  neither as a word nor under «Not». PAT-113 already writes «A saved meal's line (the ricetta)».

**Why «variante» was removed (R-333), opened at its source:** it was not refused as an idea. On 21
Nov he designed parents and children (ADR-0065) to replace ADR-0060's variant (one `parentId`, only
the differences stored); on 27 Nov he asked the old link deleted because the new one existed. His
words of 7 and 15 Dec are later and ask for «ricette o varianti» again, beside parents and
children: the later words win, and an option that uses the word names R-333 (option (c) does).

## Premises checked

Counted on his newest export `lifeos-2026-12-16.json` by
`LIFEOS/review/2026-12-17/recipes/count.py` (tables: `counts.md` there; the app's own kin rules run
on it by `kin.mts` → `kin.txt`). Formulas copied from `core/catalog/family.ts` `expandParts` and
`lineKey` (a meal's foods), `core/food/totals.ts` (kcal = Σ per-100 × quantity ÷ 100 × `servings`),
`core/food/meal.ts` `recipeLines` (a saved meal put on a day copies each line at its saved amount:
so a voce's amounts are a copy, then his changes — never a default or a usual).

1. **The catalog.** 86 saved meals: **21 live**, 15 archived, 50 in the trash (16 of the 50 are the
   «Indiano ·» pack of 3 Oct, not his making). Names ending in a number: 1 of 21 live, 2 of 15
   archived, 6 of 50 in the trash.
2. **No two saved meals differ only by amounts.** Pairs with the same set of foods: **0 of the 21
   live, 0 of the 36 live or archived** (13 pairs only with the trash: his deleted doubles).
   Among the live: 7 pairs «one food more», 6 «one food swapped» — all six are the «GP …» flavours.
3. **Parents and children today (MOD-23).** 9 of 21 live meals hold another meal as a line; 16
   such lines in all states, **16 of 16 at × 1**; none two levels deep. Where they came from: 6
   («GP …» holding «Gelato Proteico») from the 27 Nov script that turned his old variants into
   children; 2 made by a script on 14 Dec (four meals within 300 ms), never logged; **1 by his own
   hand** («Gnocchi con Ragù di soia»). The app's own rules on the live meals find no other link
   and offer no near parent (`kin.txt`: stored 9, found 0, offered 0).
4. **His own «+ figlio», 29 Nov – 14 Dec:** 8 children made by hand (their names by the copy rule:
   «Ragù (2)» four times, «Purè (2)» twice, «Purè e Ragù (2)», and one renamed). **5 of 8 are in
   the trash** (three «Ragù (2)» deleted within two minutes of being made); 2 of the other 3 no
   longer hold their parent — «Ragù (2)» and «Purè (2)» are whole other amounts of the same dish,
   which a child cannot be (MOD-23 lets the parent go when a food goes under its share).
5. **The voci.** 478 meal voci on 76 days: **326 from a saved meal**, 152 from none (110 one food
   alone, 31 a stima, 11 composed on the day — 10 of the 11 hold exactly a saved meal's foods).
6. **Where the versions live: in the voci.** Of the 326, against the saved meal's **most logged**
   version: 178 the same, **67 amounts only, 81 with other foods** (69 of the 81: one food in, out
   or swapped). Against the meal's lines **today**: 116 · 87 · 123 (higher, since a meal edited
   later makes its old voci look changed; the truth is between the two). An amounts-only change
   moves a line by 24 % – 33 % – 65 % (quartiles).
7. **Side by side, not only one after the other.** 14 of the 28 logged saved meals were logged
   with more than one set of foods; **9 of the 14 went back and forth** between sets, 5 only moved
   on. So both exist: a recipe that changes for good, and versions kept at once.
8. **The porridge.** 104 voci on 62 days from 4 saved meals (2 live): **14 different sets of
   foods, 42 amount lists**; only the oats are in all (60 g × 81, 50 g × 16, 90 g × 5). The one
   live «Porridge Proteico: Lamponi, Cioccolato, Nocciola» alone: 75 voci, 7 sets, 33 amount
   lists, one portion 382 – 533 – 797 kcal.
9. **Gnocchi** (the second family): 66 voci on 51 days, 5 saved meals, 11 sets, 23 amount lists.
   **Gelato**: 18 voci, 8 saved meals (6 never or once logged), 6 sets.
10. **Portions.** `servings` is not × 1 on 49 of 326 voci (× 0,5 … × 3). An assunzione has one
    amount (creatina 65 of 65 at 3,41 g; the coffee capsule 54 of 57 at 7,2 g).
11. **Q-547's premise fails on his data.** It said the porridge voce «holds the saved meal
    "Porridge Proteico" × 1» and «26 of your voci hold another meal». On the 14 and the 16 Dec
    exports the porridge holds no meal (its parent, archived 5 Dec, was let go by Q-447's rule);
    voci whose meal holds another: **16 of 317** on 14 Dec, **19 of 326** on 16 Dec (14 «GP …», 5
    «Gnocchi con Ragù di soia»). The `kin` refusal is real for those 19; the porridge case was the
    local copy's older data.
12. **Each new word grepped** in `product.md` §3 and `orca/attributes.md`: «ricetta» — none
    (prose only, PAT-113); «variante» — none («variants» of an exercise in OBJ-27's sentence);
    «porzione» — taken twice (FD-55 the score's criterion, ATT-08 «porzioni» = servings), so no
    option names a level «porzione».
13. **«As it is» opened:** a level in the same table needs no column — `catalog_items.parent_id`
    with the unique name per `(user, catalog, parent)` (`definitions.ts`), as ingredient › brand;
    `entries.item_id` may point at any catalog item. But `family.ts` `variantsToKin` (the export
    loader) still turns a recipe whose parent is a recipe into a child: a level must be its own
    catalog key, or that loader reads the export's version.

**What the standards do** (leads; each page opened 17 Dec except where said):

- schema.org `Recipe`: ingredients and `recipeYield` («the quantity produced by the recipe»); no
  variant link for recipes, only `isBasedOn` («a resource from which this work is derived or from
  which it is a modification»). Variants exist for products: a `ProductGroup` is «a set of
  Products that vary on explicitly defined, specific dimensions only», a variant «inherits all
  product features from the base… unless defined locally».
- MacroFactor help, «Does editing a recipe… affect my food log history?»: editing «does NOT change
  historical copies… like a "snapshot"» — ADR-0007's rule.
- Mealie docs (a recipe manager): a planned recipe «has its own serving size, which you can adjust…
  without changing the recipe itself» — the portion belongs to the use, not to the recipe.
- Cooklang's spec: amounts scale with the servings, a quantity can be locked from scaling.
- **Not opened** (the search tool was out of budget, the help sites refuse scripts): MyFitnessPal's
  «meals» against «recipes», Cronometer's recipes with a cooked weight and a recipe as an
  ingredient. Named as leads only; nothing below rests on them.

## What — three things his data keeps apart

The counts show three different relations, today pressed into one («genitori e figli»):

| | What it is | His case | Today |
| --- | --- | --- | --- |
| **inside** | a meal is an ingredient of another | «Ragù di soia» in «Gnocchi con Ragù di soia» | MOD-23, works (9 of 21 live) |
| **another way** | the same dish made otherwise: other foods or other amounts | porridge with walnuts · with whey · with jam; GP pistacchio · nocciola | no home: a second saved meal («(2)»), or a change on the day that is lost (148 voci) |
| **how much** | the same recipe, more or less of it | × 0,5, × 2 | `servings` on the voce (49 voci); nothing saved |

## The options (the levels and their names)

Drawn on his 16 Dec (porridge at breakfast, «Gnocchi con Ragù di soia» twice), on the porridge and
on the gelato family: `LIFEOS/review/2026-12-17/recipes/picture.html` (made by `picture.py`;
lettered blocks; it draws the idea, not the app's look). Every option keeps «inside» as MOD-23 and
ADR-0065 have it, the snapshot of a logged voce (ADR-0007) and × servings (FD-93).

### (a) Everything is a recipe — one level, as today

Each way of making a dish is its own saved meal; a shared base is a meal inside (MOD-23); «+
figlio» stays the way to start one. Only the copy rule's name changes (no «(2)»: the new one asks
its name).

- **On his porridge:** to keep what he logged he would hold up to 14 saved meals named «Porridge…»
  (7 for the live one alone); today he holds 2 and changes the rest on the day.
- **His rows:** none change. **Migration:** none. **Spec:** MOD-23, ADR-0065 as they are; §3 as it
  is; PAT-103's copy name changes.
- **Rests on:** premise 2 (no amount-only twins exist, so the list is not crowded yet), premise 4
  (his 8 tries at it, 5 thrown away), W-159 («non mi piace»), W-208 («non voglio avere tremila
  ricette di un unico pasto»).
- **Weak:** it is what he asked to leave; versions stay unsaved or crowd the Elenco.

### (b) A saved meal has recipes — two levels, like an ingredient and its brands (recommended)

A **pasto salvato** is the dish and its name («Porridge proteico»). Under it, one or more
**ricette**: each has its own short name («lamponi e noci», «marmellata»), its own whole lines
(foods and amounts, its cookings), and may hold a meal inside (a GP ricetta holds the base). The
dish shows the ricetta he uses most; the others are one chip row in its box, as the brands are
(PAT-102 zone 4). A voce remembers which ricetta it came from. Nothing is imposed on how far two
ricette differ (his doubt W-159 (4)): amounts only, one food, or all of them — one mechanism for
«another way», so no line to draw between «a little» and «a lot».

- **On his porridge:** one row «Porridge proteico» in the Elenco; his 2 live and 2 archived porridge
  meals become its ricette if he joins them; a day's change can be kept as a new ricetta of the
  same dish in one tap («Nell'Elenco» asks: this ricetta, or a new one — Q-547's answer).
  **On the gelato:** 8 saved meals become 1 dish with 7 ricette, each still holding the base × 1.
- **His rows:** none change by themselves: a meal with no second ricetta is a dish with one, its
  lines where they are. Joining his families is his own act, one by one («È una ricetta di…», as
  «È una marca di…», PAT-43) or a data job he runs (Q-569).
- **Migration:** no column, no table. The level is `catalog_items.parent_id` under a new catalog
  key (premise 13), as a brand under its food. If he wants his families joined by a job, its SQL
  shape, per family, dry-run first on his export: (1) `update catalog_items set catalog =
  '<ricetta key>', parent_id = <the dish>, name = <the short name> where id in (<its meals>)`; (2)
  nothing on `catalog_parts` (lines stay on their item); (3) nothing on `entries` (a voce's
  `item_id` still names the same row). Never written or run here.
- **Spec:** MOD-21 gains a second «levels» family (pasto › ricetta); MOD-23 unchanged (inside);
  ADR-0065 stands; ADR-0060's variant does not come back (a ricetta stores whole lines, never
  differences — no resolver); MOD-01's `variants` slot is not used and goes; §3 gains «ricetta»
  (Q-566); PAT-103's «+ figlio» copy goes (W-159: no such key), a meal is added inside from the
  lines' search.
- **Rests on:** W-159 («equipararlo… alle marche»); the rethink's «one shape for a thing with named
  variants»; premise 6 (148 changed voci need a home), 7 (9 of 14 kept side by side), 2 and 4
  (twins by copy fail); FD-02 and ADR-0068 (a food reads its brands by his use) for the voto;
  schema.org (no recipe variant by differences in the standard); ADR-0007.
- **Weak:** one more level to learn; a dish with one ricetta must look exactly as today (else 13
  of 21 lone meals pay for 4 families); the chip row at 360 px is a design not drawn yet.

### (c) Recipe and variant — three ideas, by how much it changes (his 15 Dec sketch)

Other foods make another **ricetta** (a saved meal, as today); a small change makes a **variante**
under it, stored as its differences only (the amounts or the one food it changes): MOD-01's
`variants` slot, ADR-0060's shape.

- **On his porridge:** «Porridge proteico» with ricette by foods (walnuts, jam, whey…) and, under
  each, varianti by amounts (60 or 90 g of oats, 270 or 300 of milk).
- **His rows:** none change by themselves. **Migration:** the differences need a home —
  `catalog_parts.defaults` on a child row (no column, ADR-0060's way), or a table in step 8's one
  migration; its shape, if a table: (1) `create table catalog_variants (item_id, name, overrides
  jsonb, …)`; (2) owner and foreign key as every table (ADR-0057); (3) no row copied.
- **Spec:** brings «variante» back: **R-333 and PAT-17 are reversed in part** (the word and a
  link storing differences), MOD-20 and MOD-21 rewritten, a resolver read by every reader of a
  meal's foods again (removed 27 Nov, §335), §3 gains two words.
- **Rests on:** his 15 Dec words («se aggiungi ingredienti diversi… un tipo di ricetta. Se modifichi
  solo leggermente… una variante»); premise 6 (67 amounts-only against 81 other foods: both are
  common).
- **Weak:** the line between «slightly» and «different» has no measure on his data (69 of the 81
  food changes are one food: slight or not?); three things to name and place; differences break
  when the base changes (ADR-0065's tripwire, the reason the variant went); the most code.

**Claude's recommendation: (b).** It is the one most coherent with what he decided before —
«come le marche» (W-159), one shape for named variants (the rethink), levels declared per type
(MOD-21), the snapshot (ADR-0007), parents and children kept for what they do well (ADR-0065) —
and the most exact: a voce names the very recipe eaten, and no rule guesses what «slightly» means.
It needs no migration, and option (c) can still grow from it (a ricetta's saved amounts) if a
count later asks for it. It is his pick (CLAUDE.md rule 1): Q-565.

## Questions for him (drafts, Q-565 … Q-569; the boss writes them in BACKLOG)

- **Q-565** _(the model; rule 1. **Rests on:** premises 2, 4, 6, 7, 8; `family.ts`,
  `definitions.ts`; the picture)_ **How do we keep the different ways you make one dish?** Today
  your porridge is 2 saved meals but you logged it in 14 different sets of foods; the other ways
  are changed by hand each day, or saved as «Ragù (2)». (a) Everything stays a saved meal, one
  beside the other; only the «(2)» name goes. (b) **recommended:** a saved meal has **ricette**
  under one name, as an ingredient has brands: one row «Porridge proteico», its ricette as chips,
  the most used one shown; nothing changes for a meal made one way. (c) Two steps: other foods =
  another ricetta, a small change = a **variante** under it that stores only what differs (this
  brings back the «variante» you had removed on 27 Nov). Look at blocks C, D, E of the picture.
  Answer «Q-565 a», «b», «c», or «yc» for (b). Undo: write another letter; nothing is built.
- **Q-566** _(a word, `product.md` §3; only after Q-565 (b) or (c). **Rests on:** premise 12)_
  **What do we call one way of making a dish?** (a) **recommended:** «ricetta» — your own word on
  7 and 11 Dec, and the spec already says it; the dish stays «pasto salvato». (b) «variante». (c)
  «versione». «Porzione» is not offered: it already names the voto's criterion and the × n.
  Answer «Q-566 a/b/c».
- **Q-567** _(a model, your doubt of 7 Dec; only after Q-565 (b). **Rests on:** FD-02, ADR-0068)_
  **Which voto does a dish with several ricette show in the Elenco?** (a) **recommended:** the
  mean of its ricette weighted by how often you log each, as an ingredient reads its brands. (b)
  the most used ricetta's voto. Answer «Q-567 a/b».
- **Q-568** _(replaces Q-547; only after Q-565. **Rests on:** premise 11, `to-library.ts`)_
  **You changed a meal on the day and tap «Nell'Elenco»: what is saved?** (a) **recommended:** it
  asks once, two tiles: «this ricetta» (its lines become the day's) or «a new ricetta» of the same
  dish; a meal held inside is let go only in the one you save. (b) Always a new ricetta. (c)
  Always this one (today's way; refused when a meal inside lost a food — 19 of your voci). Answer
  «Q-568 a/b/c». Drawn as photos before it is built.
- **Q-569** _(your data; only after Q-565 (b). **Rests on:** premises 8, 9; the SQL shape above)_
  **Your existing families: who joins them?** (a) **recommended:** you, one at a time, from the
  box («È una ricetta di…»): gelato (8 meals), porridge (4), gnocchi (5) — you choose what is the
  same dish. (b) A job you run once, from a list Claude proposes and you tick first, tried on your
  export before. Answer «Q-569 a/b».

**Parked, not asked now:** a meal's cooked weight (Q-459 (a)) and saved amounts («porzioni»,
Q-383) — under (b) a ricetta already holds other amounts; a saved × n and a weight on the plate
come back with a count after the ricette are used. More doses for an assunzione: no case on his
data (premise 10).

## Not in this change

Any build, any screen; the Elenco's look for a dish with ricette (a design round after Q-565,
with its usability study since he works it by hand); the voce's door to its ricetta (PAT-104);
keys «+ genitore / + figlio» (W-159 (1), with the build); the list's name «Ingredienti» (W-159
(2)); the data job (Q-569).

## Conflicts between his older and newer words (named, his later words win when built)

1. 21 Nov §157 («+ figlio… una sua copia, con nome… secondo gli standard delle copie») against 7
   Dec W-159 («tanti pasti con lo stesso nome e poi uno, due, tre, quattro. Non mi piace») and
   his «non serve mettere un tasto aggiungi figlio».
2. 27 Nov R-333 («non "versioni"») against 7 and 15 Dec («ricette o varianti»): see «Why
   "variante" was removed» — the link went, the need came back.
3. 21 Nov («non ha senso eliminare genitori o figli… rilevate in automatico») against 30 Nov
   W-28 and Q-117 (a) (a parent let go): settled then, MOD-23 says it.
4. 15 Dec, inside his own words: «un tipo di ricetta… una variante» (two steps) against «o magari
   facciamo semplicemente tutte ricette» (one): that is Q-565.

## Critic pass (the study's five biggest weaknesses)

1. **«Changed on the day» has no exact count**: the saved meal's lines at logging time are not
   kept. Fixed as far as it goes: two bounds given (against today 210 of 326 changed, against the
   most logged 148), never one number.
2. **A family is Claude's rule** (same foods, one more, one swapped, a stored parent line): the
   porridge and gnocchi blocks were picked by name, since their saved meals share too little to
   be joined by rule. Named; Q-569 (a) leaves the grouping to him for that reason.
3. **The standards are thin**: three pages opened, the two best-known trackers not. Named in the
   §; no option rests on them. Open: one `WebSearch` each when the budget is back.
4. **Option (b)'s look is not drawn**: a chip row of ricette at 360 px may not fit 7 (gelato).
   Not fixed here (a study draws no screen): the design round after Q-565 starts from the brands'
   row, which holds the same count today.
5. **The recommendation leans on W-159's «come le marche»**, a sentence of 7 Dec he half took
   back in the same message («non so»). Named: the picture shows (a) and (c) whole, and Q-565 is
   asked with no build behind it.

## Stop

**A (here):** his word on Q-565, then Q-566…Q-569 as they become concrete. **B:** none in this
round (no look).

## Decided by Claude (17 Dec, «ap»; each cheap)

- The change folder opened for a study with no build: `delta.md` holds drafts for (b) only, marked
  so; `tasks.md` one done slice and the next open one. Undo: delete the folder (`git revert`).
- The second family drawn is the gelato (the only one built with parents today), the gnocchi
  counted in `counts.md`. Undo: `picture.py` takes another family.
- Voci counted: done and not in the trash (252 meal voci in the trash left out). Undo: `count.py`.
- No ORCA row written before stop A (the skill asks rows at Define; here three options disagree
  on them). Undo: write them after Q-565.
