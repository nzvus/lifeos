# day-toasts: what it adds (W-280 (2) (3), PAT-74, PAT-21)

## `KeyToast.leaving`, `WORDS.undo`
- Kind: Key
- Asked: «toast that says what happened, with Annulla»
- Found: Toast used, it stays the timed one; useDayToast used, the day's; KeyToast used, it now draws `useToast`'s message too, with «Annulla» as the word it was: icon passed over: the approved toast says the word (PAT-74); DayDock, Dock, StepTiles passed over: a strip of the day's chips and their numbers, they only send their message to it; SavedForm passed over: a save that failed says why under its own form; ObjectDemo, Pieces passed over: examples of the gallery; Confirm passed over: it asks before what cannot be undone, a toast says after
- Goes: the second drawing of the toast, in `Toast.tsx`
