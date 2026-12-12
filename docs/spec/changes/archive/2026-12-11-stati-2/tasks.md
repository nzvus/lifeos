# Tasks — 2026-12-11-stati-2

1. [x] The pasto's keeping row goes (W-102; PAT-113). Tests citing IDs: `stati-row.test.ts`
   (PAT-113, FD-96). Docs: this delta, BACKLOG.
   Places: (a) the row was drawn in two places — a pasto on Oggi (`EntryRow.tsx`, `day-page.tsx`
   `keepVotiOf`) and a saved pasto in the Elenco (`MealIngredients.tsx` `PastoBox`,
   `pasto-stati.ts`), plus the gallery (`stati-sample.tsx`): all three removed; (b) his answers on
   it after the round: W-102 (6 Dec) only; (c) off his screen: the row «In frigo · In freezer ·
   Scaldato» on a pasto — it goes to each riga's own row, already there (seen: Patate in «Purè e
   Ragù»); a genitore's riga in the Elenco has no row yet (task 2).
   Seen 11 Dec at 360 (`LIFEOS/review/2026-12-11/stati-2/`): before | after, Oggi 536 → 500 px,
   Elenco 551 → 515 px, no stati row in `k-zones`; no new page finding.
2. [x] D1: a figlio of an archived genitore (his porridge) changed again — Q-447 (a), his «yc»
   of 11 Dec (MOD-23). Tests citing IDs: `preset.db.test.ts`, `verbs.db.test.ts` (Q-447 (a),
   MOD-23). Seen 11 Dec on the local copy of his export (`stati-2/d1/q447-measures.txt`): the tap
   on «Lessato» saves, 60 g and 300 g unchanged, the link gone; no screen changed.
   Places: (a) the Elenco's pasto box (`pastoKin`, `MealIngredients`), the server's `ownLines`
   callers (`setRecipeFood`, `setRecipeFoodBrand`, `setRecipeFoodStati`), the archive verb; (b) his
   W-141 line of 6 Dec, W-159 (kinship restudied, session 4); (c) nothing leaves his screen.
3. [x] The study: M1–M9, the sources (`deep-research`: the microwave, cooling and freezing, the
   vitamin C a boil takes), its questions. Its table made 11 Dec (`stati-2/table.md`). Done 11 Dec:
   the proposal's «The study», the report and the picture on his 8 Dec (`stati-2/study/`); Q-448,
   Q-449, Q-450 asked.
4. [x] The round of the looks the study needs, on real markup: the «nessun dato» tile (M1, Q-416
   (a)), the start as bought shown and locked (M2), the yield and a stato on or off per cibo (M3),
   a pasto's cooked weight typed (M8), the new cottura's tile if Q-448 is (a).
   **Screen 1 approved 11 Dec** (Q-452 (a), his «yc»; built, the gallery's samples added) (the stati row: «nessun dato», the locked start, the fold, the ladle):
   proposal «The looks' round, screen 1» → Q-452. Tests citing IDs: `stati-row.test.ts` (PAT-113,
   W-141 M1, M2, Q-416 (a)), `states.test.ts` (Q-416 (a), Q-450 (a)). **Screen 2 drawn 11 Dec, look B refused the same day (W-166, W-167); Q-456 (a) by his «yc»: the stati by place — place 1 (the cibo's box) approved and built (Q-457 (a)); place 2 (the pasto) approved and built 11 Dec (Q-458 (b), his «yc»; proposal «place 2»; `stati-row.test.ts` cites Q-456 (a)); place 3 (the day): nothing to draw, it is Q-452 (a)'s row (proposal «place 3»)** (the cibo's own box:
   where the start is changed — two looks —, a stato off per cibo by a hold, the lock's words, a cibo
   with no gruppo): proposal «The looks' round, screen 2» → Q-453; the yield (M3) → Q-454. Tests
   citing IDs: `stati-row.test.ts` (PAT-113, FD-96, W-141 M2, M3, W-165), `states.test.ts` (FD-96,
   W-141 M2, M3), kit `stato-tiles.test.tsx` (PAT-113, W-165). **Screen 3** (a pasto's cooked weight, M8): studied 11 Dec → Q-459 (pick: it joins the study of ricette and porzioni).
5a. [x] The build of Q-448 (a), Q-449 (a), Q-450 (a), his «yc» of 11 Dec (FD-96): «In umido»,
   every factor from every source (`retention2.py` → `states-factors.generated.ts`), a measured
   food's own factor, potatoes kept and warmed. Tests citing IDs: `states.test.ts` (Q-448 (a),
   Q-449 (a), Q-450 (a), FD-96), `kinds.test.ts`, `edit.test.ts`, `states-combinations.test.ts`
   (every combination, «In umido» among them). Docs: this delta, BACKLOG.
   Places: (a) a riga's row on Oggi and in a pasto, the cibo's lens in the Elenco, the Piano's
   previsto and a preset (all through `statiFor`, `withOwn`); a riga's micros on each read
   (`lineEstimates`); (b) his W-141 lines of 6 and 9 Dec; (c) nothing leaves his screen: a tile joins
   the cottura row (seen at 360: six tiles, the row still one line, 266 of 266 px).
   Seen 11 Dec (`LIFEOS/review/2026-12-11/stati-2/build/`): the tile on his ragù's Carote, the tap
   saved and put back; his export before and after, cibo by cibo. The two measure findings on that
   photo (a `.k-stato` 28 px against the gallery's 32, an empty band of 40 px) are on main too.
5c. [x] His old righe of ragù and porridge «Lessato» → «In umido» (Q-451 (a), FD-96): migration
   0016 written and tried on his export 11 Dec (branch `stati-2-umido-preview`; test
   `data-repair-umido.test.ts`). **Run 11 Dec** on his «migrate v2», after #519 was live
   (production at aa9f22a1): run 48823118733, the dump first (`pre-migration-backup-v2-48823118733`,
   761 KB, 90 days). **Seen 11 Dec** on his export of 16:34 UTC: 39 righe `stato.inUmido`, 0 left, 3 presets.
5b. [x] (**11 Dec:** the looks built with their rounds; the three pairs built, `states.test.ts`; M8 → Q-459, M4 → Q-460 — closed by his two answers.) The build of the round's looks (task 4) after his word: «nessun dato» (M1, Q-450 (a)'s
   other half), the start shown and locked, the yield, a pasto's cooked weight; the pairs Bognár
   has and the app does not offer (uova lessate, patate al vapore, carne al vapore); M4 asked then.
