# day-weight: what it adds (W-237)

## `AppRoll`
- Kind: Frame
- Asked: «rolls the lines too long for their tile once the page is drawn»; «a script asked for after the drawing»
- Found: AppWords used: its way of asking is now `useLater`, one for both; RollText used, whole and unchanged, it only comes later; PageSwipe, Swipe passed over: a finger's swipe between days; Page passed over: what a page is made of; AppLinks, Go passed over: they move between pages; PageSaid passed over: it says a toast; PartsBand passed over: the day's row at the top; LibraryMealBox passed over: it reads data as a box opens, not a script; ThemePicker passed over: a choice in Settings; useAgain passed over: it draws the day again after a write; ScoreAsk passed over: a criterion's «cos'è»; useInside passed over: it brings what a grown tile holds, by the same way, for the kit alone
- Goes: `RollText` mounted by `AppFrame` in the first script
- For: a page's first script is 1 KB lighter; no touch
- Shows: nothing of its own: a cut line rolls as before
- Grows: no
- States: waiting and no network: the line ends with its «…», as under reduced motion; asked again when the network is back; the others are `RollText`'s
- Also: the gym's pieces in a session's row of the day take the same `useLater` in this change (`session-ground.ts`)
- Behind: nothing

## `BarcodeBox`, `BlockComposer`, `CycleComposer`, `FoodForm`, `NewObjectForm`, `RoutineComposer`, `TrackerForm`
- Kind: Frame
- Asked: «a form drawn from a script of its own»; «a page never loads what it does not draw»
- Found: RoutineShelf used, RouteShelf used: the same way of `own-shelves.tsx`; the seven forms used, whole and unchanged: these are their doors in `own-forms.tsx`; AppWords passed over: `useLater` draws nothing till the page is idle, a form is the page's first drawing; Go, AppLinks passed over: they move between pages; AppTimer passed over: it times the waits; AuthForm passed over: the sign-in's, on a page of its own already; FormError, SavedForm passed over: a save's refusal; ToastSlot passed over: where a toast is drawn; PageSwipe passed over: a finger's swipe; SignOut passed over: it ends the session; useHeld passed over: lists of data, not scripts; RollText passed over: a line that rolls; ChoiceList passed over: the choices of one value, it makes nothing
- Goes: the forms' names in the pages' own files `*-forms.tsx`
- For: an object's page and the Elenco are lighter; no touch
- Shows: nothing of its own: the form, drawn by the server as before
- Grows: no
- States: waiting: a move to the form keeps the page the user is on; no network: the app's page of a page that failed, as when the form's own page is not fetched; the others are the form's
- Also: the seven forms take it in this change; the pasto's old `Composer` does not: its box replaces it (W-42)
- Behind: nothing
