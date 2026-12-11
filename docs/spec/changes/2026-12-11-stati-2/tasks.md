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
4. [ ] The round of the looks the study needs, on real markup: the «nessun dato» tile (M1, Q-416
   (a)), the start as bought shown and locked (M2), the yield and a stato on or off per cibo (M3),
   a pasto's cooked weight typed (M8), the new cottura's tile if Q-448 is (a).
5. [ ] The build after his words on Q-448…Q-450 and on the round; M4 (his own stati) asked then.
