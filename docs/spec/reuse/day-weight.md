# day-weight: what it adds (W-237)

## `AppRoll`
- Kind: Frame
- Asked: «rolls the lines too long for their tile once the page is drawn»; «a script asked for after the drawing»
- Found: AppWords used: its way of asking is now `useLater`, one for both; RollText used, whole and unchanged, it only comes later; PageSwipe, Swipe passed over: a finger's swipe between days; Page passed over: what a page is made of; AppLinks, Go passed over: they move between pages; PageSaid passed over: it says a toast; PartsBand passed over: the day's row at the top; LibraryMealBox passed over: it reads data as a box opens, not a script; ThemePicker passed over: a choice in Settings; useAgain passed over: it draws the day again after a write; ScoreAsk passed over: a criterion's «cos'è»
- Goes: `RollText` mounted by `AppFrame` in the first script
- For: a page's first script is 1 KB lighter; no touch
- Shows: nothing of its own: a cut line rolls as before
- Grows: no
- States: waiting and no network: the line ends with its «…», as under reduced motion; asked again when the network is back; the others are `RollText`'s
- Also: the gym's pieces in a session's row of the day take the same `useLater` in this change (`session-ground.ts`)
- Behind: nothing
