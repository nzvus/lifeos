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
2. [x] ~~The same for marche and confezioni~~ — **dropped, counted first** (4 Dec,
   `LIFEOS/review/2026-12-04/disusati/brands.py` on his 30 Nov export): 4 of his 121 cibi have two
   marche or more; a disusata marca would shorten a choice in 2 cibi (Macinato misto, Patate), a
   disusata confezione in 1 marca (Sale); the other disusate marche and confezioni belong to
   disusati cibi and leave with them. No structure for a case his data does not have (PRD-02);
   his delete list (W-65) removes them for real. Undo: a row's chip in `ChoiceList` (`collect`
   already sets apart). **Places:** none — nothing built, nothing taken off his screen.
3. [x] Stop B: his «Per il resto, ok. Your call» (W-78) → Q-310 (a), the chip as built.
   **Places:** none more — task 1's.
3b. [ ] W-78: «disusato» for every type of the Elenco (esercizi, schede, percorsi: their uses are
   sessions and tragitti), «preferito» its twin, both thresholds in Impostazioni; the mark's round
   first (Q-312), a pair per family: preferito and disusato (W-79).
   - [x] the round drawn and shown (proposal §4, 4 Dec): 8 families on his rows at 360, the
     hand's two tiles; asked Q-313 (the rule by use), Q-314 (the pair). **Places:** none built.
   - [x] «disusato» for esercizi, schede, percorsi (proposal §6, 4 Dec): each type's life on
     the read it has (`core/catalog/uses.ts`, `readExercises`), `core/training/disused.ts`,
     tests citing MOD-20. **Places:** (a) every place an esercizio, a scheda or a percorso is
     listed for picking — the Elenco's Esercizi (`Library.tsx`): built; its Schede and Percorsi
     (`ShelfList.tsx`, now a caller of kit `Collection`): built; the add on Oggi
     (`AddThings.tsx`): built; the day's «Allenati» (the two schede trained most,
     `day-page.tsx` 581: by use, a disusata never reaches it): unchanged; the gym's start page
     (`/palestra`), a sessione's «Aggiungi esercizio», a scheda's composer
     (`RoutineComposer.tsx`), `/aggiungi/attivita` (old pages: W-34, W-42, slice 6): untouched;
     «Unisci» and the doppioni (by name): unchanged. (b) his answers: W-78 («a tutti gli
     oggetti… anche riguardo il corpo»), Q-310 (a), W-65's keep as its twin. (c) taken off his
     screen: the disusati rows of the three first lists (45 esercizi, 6 schede, 2 percorsi on
     his export), under the chip and the search; `use-sort.ts` (dead).
   - [x] his «yc» 4 Dec → Q-313 (a), Q-314 (a) (W-81), built 4 Dec (proposal §7): «preferito»
     by use in `core/catalog/disused.ts` (tests citing MOD-20, Q-313), the mark on the kit
     `Box` entry (tests citing PAT-110, VIS-20), measured against the round's photo.
     **Places:** (a) every row of his things in a list — the Elenco's Ingredienti, Assunzioni,
     Pasti salvati, Esercizi (`Library.tsx` `row`): built; its Schede (`shelves.tsx`) and
     Percorsi (`route-box.tsx`): built; the add on Oggi and a riga's add (`add-things.ts`, one
     list of things): built; a marca · confezione choice (`ChoiceList`): no mark, tasks.md 2
     dropped their «disusato»; the dock (PAT-99, its own rule): unchanged; the gym's lists and
     the old pages (W-34, W-42): untouched. (b) his answers: W-78, W-79, Q-313 (a), Q-314 (a).
     (c) taken off his screen: nothing.
   - [ ] his hand (W-80): the two tiles on the open box — with task 3c's column (task 5's
     migration).
   - [x] the numbers in Impostazioni — his «yc» 4 Dec → Q-315 (a), built 4 Dec (proposal §8):
     `settings.prefs.use`, read with the day's clock (`readClock`), `core/account/use-rule.ts`
     (tests citing MOD-20, Q-315), the section «Preferiti e disusati» on `/profilo`.
     **Places:** (a) every reader of the two rules — the Elenco's lists (`library-data.ts`),
     its Schede and Percorsi (`shelves.tsx`), the add (`add-things.ts`): all three take his
     numbers; no other caller (grep `disusedIds|preferredIds|disusedFood|disusedTraining|
     preferredFood`). (b) his answers: W-78, Q-315 (a). (c) taken off his screen: nothing.
4. [x] Q-302 (a), the code (proposal §5, 4 Dec): a new riga and a pasto's new ingredient start
   on the marca · confezione he used most (`core/food/usual-brand.ts`; tests citing Q-302,
   PAT-111, MOD-51). **Places:** every door a new riga comes in by — a cibo or an assunzione
   tapped in the add and the dock (`logThing`): built; a riga added to a voce on the day
   (`addLine`): built; a pasto salvato logged (`foodTap`: its ingredient's confezione was
   dropped): built; a pasto's new ingredient and a new pasto's first cibo (`pastoFood`,
   `newPasto`): built; «Annulla» of a removed riga (`restoreLine`: the riga as it was) and a
   marca changed by hand (`setLineBrand`): his pick, unchanged; a «stima» (no cibo):
   unchanged; the old composer and `/aggiungi/*` (obsolete, W-42): untouched. Taken off his
   screen: nothing.
3c. [ ] W-80: his own choice per thing (preferito · disusato · none) wins over the rule; the
   hold sets it; a new table with the hold's tiles, after their round (proposal §8), not 0013.
5. [ ] Q-302 (a) with Q-311: one migration (the gaps, the receipts' prices), dry-run on his newest
   export, its own PR, he runs «migrate v2».
   - [x] the premise recounted (proposal §8, 4 Dec): definitions written in `q302/gaps.py`; on
     the 4 Dec export 72 pasto ingredients and 280 righe filled, the rest named; asked Q-317.
   - [x] the SQL and its dry-run (proposal §8): `drizzle/0013_data_repair_gaps.sql`, the fills,
     Q-317 (a) (a), 106 receipt prices; test in `data-repair.test.ts`.
   - [x] the receipts' letters (W-78) that name an existing confezione: A, C, G, I, J, L (§8).
   - [x] his «migrate v2» (4 Dec, run 47342584654, backup first), #463 merged; **seen** on his
     14:22 export: righe without marca 84, pasto ingredients without confezione 2, prices 214,
     the crema's marca «Esselunga».
   - [ ] B, H, K when their grams are known (a later migration).
6. [ ] Archive: the delta into `model.md`, `patterns.md`, `product.md`.
