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
4. [x] **Kit `Collection`** (head · one band · rows), gallery entry `/kit` and its photo; no caller
   swapped. Test cites PAT-110. *(+ PAT-111's piece, so stop B can show a marca held.)*
   Places: (a) composed from `ListHead`, `SortChips`'s band, `AddTile`'s chips and results, `List`,
   `InfoTile`; `ChoiceList` for the 7 `<select>`; none swapped here. (b) his Q-286 (a), Q-288 (a),
   his 3 Dec on PAT-111. (c) nothing leaves his screen (gallery only).
   Done 3 Dec: `packages/kit/src/Collection.tsx` (`pickSort`, `pickChip`: chips of one `group`
   are one choice, the others add up; `picked`/`onPicked` for Q-288's kept picks) and
   `ChoiceList.tsx` (PAT-111: a column of 44 px tiles, the current one marked, 10 then «+10»,
   the search past 10 in the `ListHead` look); gallery `#collezione`, `#tendina` and their CI
   photos; tests `collection-piece.test.tsx`, `choice-list.test.tsx`. Photos at 390/360/320:
   `LIFEOS/review/2026-12-03/slice4/`. Fixed before showing: the drop-down's search (no frame,
   128 px tall), options 32 px (now 44), the price on the marked tile (now its ink).
   **For stop B (not fixed, his pick Q-286 (a) put filters first):** at 320 with 3 filter chips
   the sort key that is on starts at the band's edge, half hidden.
5. [ ] *(photos shown 3 Dec, proposal §11; waits for his word and Q-290)* **Stop B**: `Collection` in the Elenco's cibi, the add on Oggi, a pasto's righe and a riga's marca held (PAT-111), on his
   30 Nov, 390 · 360 · 320, before | after; his word.
5b. [x] *(his «yc ap» 4 Dec on Q-291, Q-292, Q-294 (a); proposal §13)* **Round W-60** drawn on
   `one-collection-round` (the add's rows with their voto, a pasto's search in the riga's cells, the
   marca's confezione tiles). Round 1 refused (A, C), round 2 approved 4 Dec («yc»); merged into
   `one-collection` 4 Dec. Q-294's code with Q-293's migration.
6. [ ] **Part 1 done 4 Dec:** the round merged (stop B's swaps + round W-60 2); one kit shut row,
   `SHUT_ROW` + `ShutBox` (`ThingBox.tsx`), used by the Elenco's boxes and the add — pure, 0 pixels
   differ at 360 on the Elenco's cibi, pasti, esercizi, percorsi and the add; tests
   `thing-box.test.tsx` (class for class), `features/add/shut-row.test.ts`. **Q-296 (a)** merged 4 Dec: the
   add's schede and esercizi, paid by reading /oggi's goal rows once (41 → 39, the ceiling kept).
   The rest: every place swapped (`Find`, `AddTile`'s inside, the Elenco's head, `KinRows`, `MergeSheet`,
   the composers, the gym's add); the 7 `<select>` (PAT-111); kept picks (`lists.<place>`); the dead copies deleted; Q-267 (a)'s
   sideways cap and `.k-xorpanel`; the lint rule and its baseline.
6b. [ ] *(places 1–4 built 5 Dec on #484: `LineAdd`, `lineCibi`, `readJudgeRefs`, `KinRows` (Q-380 (a)), `MergeInPlace` (Q-381 (a)); `Capture` parked with PAT-10; waits for his look at the photos)* **Sweep A, plan (5 Dec; W-117 «va uniformato tutto», PAT-109, delta «PAT-41, to change»).**
   **Places:** of the 10 `<Find>` places, 4 are on current pages (PRD-55: Oggi, Elenco) and are swapped
   to `AddTile`: (1) `MealIngredients` — a pasto's righe in the Elenco: results the riga's own cells,
   the same node Oggi's `EntryRow` draws (Q-291 (a), Q-272 (a)), lifted into one shared piece, not
   copied; its cibi read as the add reads them (`rankNow`, `thingFacts`, voto) — **read when the add
   opens** (a server read, as `foodView` on a box's open; memory read-on-open-stamp), because the pasti
   shelf does not judge its cibi (`library-data.ts` l. 346, `scoreFoods` false, W-10) and a riga
   without its voto would be one piece with two looks; (2) `MakeInPlace` — a
   new pasto's first cibo, the same as (1); (3) kit `KinRows` — «+ genitore»: each candidate the
   caller's `ShutBox`; (4) kit `MergeSheet` — «Unisci»'s pick: each the type's `ShutBox` (the sheet
   itself is a pop-up against rule 05: a question after the swap, not in it). **Not swapped,
   by PRD-55:** `Composer`, `FoodSearch`, `BlockComposer`, `CycleComposer` (only on obsolete pages:
   voce, aggiungi/pasto, recipe/block/cycle/routine forms) — their `Find` rows go when each page is
   redone whole; `Capture` is drawn only by the gallery: deleted after a door count (memory
   delete-needs-coverage-count). PAT-41 rewritten: `Find` = the matcher (`find.ts`); its rows live
   only on those obsolete pages. Photos of each place before | after on his 4 Dec export, 360 + 320.
6a. [x] *(Q-294 (a), Q-297 (a))* **FD-95 built 4 Dec:** a riga's choice offers each tile cooked
   («Cotto · 800 g · marca», the cibo's `cooked.*`), the riga keeps `cooked` = 1; tests
   `cooked.test.ts`, `line-brand.db.test.ts`; `one-collection-packs` (0012) merged in. Left: «migrate v2».
