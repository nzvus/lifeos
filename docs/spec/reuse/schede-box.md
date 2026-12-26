# schede-box (W-42, 26 Dec 2026): a scheda made and filled in its own box

Both are compositions on the Library's side: no new kit piece, prop, class or look.

## `RoutineExercises`
- Kind: Add
- Asked: «the exercises of a scheda: add one, move it, take it off» · «a tap opens the search in place, a hold types the place, a swipe takes off»
- Found: AddTile used (its search in the box, as a pasto's «Aggiungi un ingrediente»); IngredientTable used (the lines, the swipe, the number typed); ShutBox used (an exercise offered); AddThings passed over: it logs a thing on a day; LineAdd passed over: it offers foods with their kcal; MergeInPlace passed over: it joins two things in one; RoutinePlanBox used, this is its half «Esercizi»; RoutineShelf passed over: it is the list of the schede, not one's lines; GymAdd passed over: it adds to the session being done, not to the scheda; PickInPlace passed over: it picks one thing to join, under the actions row, and holds no lines; useOpenMove passed over: a hook of the way out, the add tile has its own; RoutineComposer passed over: the old form page, a whole order saved at once; MakeInPlace passed over: a list's head, it makes things; CodeBand passed over: it reads a barcode; PrepTiles passed over: a food line's preps; PrepTilesWaiting passed over: the same row while it is read
- Goes: the box's exercises as words only; the only way to fill a scheda from the Library (the old page `/corpo/scheda/<id>/componi`)
- For: say what a scheda holds; once every few weeks, so three touches may do (box, «Aggiungi un esercizio», the exercise)
- Shows: the exercise's name, its place, the door to its box
- Grows: the same tile, one level: the box's half opens in the box, the add tile turns into its search in its place
- States: empty «Aggiungi un esercizio» alone; waiting, the search's own; no network or refused, the app's toast, nothing changed; one; very many, the page's scroll; the longest name at 320 rolls; add, move, take off, each with «Annulla»
- Also: a pasto's lines already behave so; the gym's list of exercises is another lead's (the front end's redo, W-207)
- Behind: core `changeRoutineExercise`, one change on what the scheda holds then, its row held; no table changes; sync: none, a scheda is not kept on the device

## `RoutineShelf`
- Kind: Add
- Asked: «a list of schede with its plus that makes one and opens its box» · «the name typed in the search, one tap, the box opens»
- Found: MakeInPlace passed over: it is the head of the lists held on the device (foods, meals, exercises), the schede's rows are the page's; AddTile passed over: it picks from what exists; BarcodeBox passed over: it reads a code; MergeInPlace passed over: it joins two things; RoutineExercises passed over: one scheda's lines; ListHead used, by the shelf's Collection; RoutinePlanBox used, each row; VariantRow passed over: a food's marche; ShutBox passed over: a row that never opens; useShelf used, new here, its shared half; LineAddRead passed over: foods for a pasto's first line, the step refused on 26 Dec; AddThings passed over: it logs on a day; LineAdd passed over: foods with their kcal; HoldHead used, inside each box (the name held); VariantChip passed over: a marca's tile; InfoTile used, the list's empty words
- Goes: the schede's list in `elenco/shelves.tsx` with its link to the old form page; what it shares with the percorsi's shelf is one hook, `use-shelf.tsx`, taken out of `RouteShelf`
- For: make a scheda; a few times a year, one touch after its name
- Shows: the schede, the most trained first; the one just made, open
- Grows: the same tile, one level: the row opens in place
- States: empty, the list's words; refused (a name taken), said under the search; no network, the same; very many, «Mostra altri»; the longest name at 320 rolls; undo, the box's «Elimina»
- Also: the percorsi's list takes the same hook in this change
- Behind: core `createRoutine` as it was; the Library reads empty schede too (`readRoutines` `empty`); sync: none
