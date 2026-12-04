# Tasks — 2026-12-04-food-data

1. [x] Q-300 (a), ingredienti and pasti salvati: the rule (`core/catalog/disused.ts`, tests citing
   MOD-20), the all-time count on the two use reads (DB tests), the engine's «apart» chip
   (`collection.ts`, `Collection.tsx`, `AddTile.tsx`, tests citing PAT-110), the Elenco and the add.
   **Places:** (a) every place a cibo or a pasto is listed for picking — the Elenco's lists
   (`Library.tsx`: Ingredienti, Assunzioni, Pasti salvati): to build; the add on Oggi
   (`AddThings.tsx`): to build; a pasto's «+ Aggiungi un ingrediente» (`MealIngredients.tsx`, a
   search only: nothing listed before typing — unchanged, found by name as the rule says); a
   riga's add on the day (`EntryRow.tsx` 602, `rankNow` over the same things: to build with the
   add's things); «Unisci» and kin rows (by name: unchanged); the old `/aggiungi/pasto` composer
   (obsolete page, W-42: untouched). (b) his answers after Q-300: W-65 («lascia gli ingredienti
   dei pasti»), W-68 (rare precooked things join the delete list) — both kept. (c) taken off his
   screen: the disusati rows of the first list (64 cibi, 3 pasti on his export); they go under
   the chip «Disusati» and the search.
2. [ ] The same for marche and confezioni: a cibo's box and a riga's choice (`ChoiceList`).
3. [ ] Stop B: photos before | after at 360 on his data.
4. [ ] Q-302 (a): the gaps' migration (its own §; dry-run on his newest export; he runs «migrate v2»).
5. [ ] Archive: the delta into `model.md`, `patterns.md`, `product.md`.
