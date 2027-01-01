# w286-cooked-a: a cooked dish as an ingrediente (W-286 (2b), Q-693 (a), look A)

## `CookedBox`
- Kind: Thing
- Asked: «a pasto drawn as the ingrediente it would make, its cooked weight typed», «a thing drawn as it will be before it is written»
- Found: PlanBox used, the whole box, hatched as a thing not there yet; FactRow used, «Peso cotto» and «€/kg»; ActionRow used, the tick and the cross; ShutBox passed over: shut it shows no measures; Preview passed over: it marks the values of a thing already there, here all are new; MealBox, LibraryMealBox, MealIngredients passed over: they draw a pasto and edit its foods; VariantRow, VariantChip, BrandSelect passed over: they pick one of several; IngredientTable, RoutineExercises passed over: its foods do not change; GymCard passed over: a session's; useLiveGrown passed over: the gym's screen, one thing open at a time; ObjectDemo passed over: an example of the gallery; Library passed over: the list it stands in; ThingBox, ListHead, LineCells, HeldDayCard passed over: the box without its plan, a list's head, a line of a pasto, a day; useGoNew passed over: it opens a page; DrawnTile passed over: no words, no number
- Goes: nothing, because no box showed 100 g of a pasto
- For: a dish cooked once and weighed in other pasti, a few times a month: a tap, the weight, a tap
- Shows: the cooked weight, then kcal and macros of 100 g, then €/kg
- Grows: no: the pasto's own box is redrawn in its place
- States: no weight, an impossible one and a value its foods do not all say: «—»; a taken name, no network: said in the toast, the box stays; made: the pasto back, the toast with «Annulla»; left: the pasto back, open
- Also: «Unisci» (`way-of.tsx`) draws its box the same way already; nothing else
- Behind: `based_on_id`, the field `cookedGrams`, the verb `cookDish`, its read `readCookable`

## `useCook`
- Kind: Key
- Asked: «a pasto made an ingrediente, from a key of its box»
- Found: useJoin passed over: it picks another pasto, here a number is typed; useObjectVerbs used, its toast and its «Annulla»; ActionRow used, the key; useGone passed over: what was archived; usePartLight, MealBox, ReadPart passed over: they draw a pasto's parts; useHourKey passed over: an hour's key; useShelf passed over: a voce's row; MakeInPlace passed over: a list's head, a name typed
- Goes: nothing, because a dish could not be made an ingrediente
