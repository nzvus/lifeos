# Tasks — one collection (his «yc» on Q-286…Q-289, 3 Dec)

1. [x] Stop A: his «yc» on Q-286…Q-289 (proposal §9).
   Places: none (a decision, no code).
2. [x] **Engine** kit `collection.ts` (pure, knows no type): match (`find.ts`'s matcher over the
   given fields), filter (chips), order (keys both ways, «Adesso», preferiti, empty last), cap
   (10 / «+10»; 6 / «+n» sideways). Tests cite MOD-66, PAT-40, PAT-41, PAT-42.
   Places: (a) every matcher and ranker today — kit `find.ts` (`find`, `usesAtHour`), `AddTile`
   `addResults`, `features/library/library.ts` `listRows`, `core/food/choices.ts` (×2),
   `FoodSearch`, `LinePicks`, `core/things` `rankNow`, `core/food/usual.ts`; none swapped in this
   slice. (b) his answers: Q-267 (a), Q-286…Q-289 (a). (c) nothing leaves his screen.
   Done 3 Dec: `packages/kit/src/collection.ts`; parity with `listRows` (7 keys × 2 ways) and
   `rankNow` (20 random rounds) in `features/library/collection-parity.test.ts`; a broken preferiti
   order makes it fail (checked).
3. [ ] *(built with slice 5's places, not before: «adesso» and «fav» in `list.sort` would change the
   Elenco's band unseen; Claude, 3 Dec)* **Declarations**: `catalog.ts` `list` gains `filters`, «adesso» and «fav» keys; `search`
   read at last; `core/things` gives each thing its search fields and numbers; preferiti in prefs
   (`fav`), seeded with the dock's pins. Tests cite MOD-66, MOD-67.
4. [ ] **Kit `Collection`** (head · one band · rows), gallery entry `/kit` and its photo; no caller
   swapped. Test cites PAT-110.
5. [ ] **Stop B**: `Collection` in the Elenco's cibi, the add on Oggi, a pasto's righe and a riga's marca held (PAT-111), on his
   30 Nov, 390 · 360 · 320, before | after; his word.
6. [ ] Every place swapped (`Find`, `AddTile`'s inside, the Elenco's head, `KinRows`, `MergeSheet`,
   the composers, the gym's add); the 7 `<select>` (PAT-111); kept picks (`lists.<place>`); the dead copies deleted; Q-267 (a)'s
   sideways cap and `.k-xorpanel`; the lint rule and its baseline.
