# worktree-band-sends: what it adds (W-233 (7), DT-67)

## `WristSwitch`
- Kind: Choice
- Asked: «one choice kept on this phone only, on or off»; «turn a setting of this phone on or off by a tap»
- Found: ThingBox with InfoTile and ActionRow used, as `BandBox` beside it does; Field passed over: its words stand in no tile (VIS-111); `OwnDay` passed over: it goes to an address of its own and holds no state; `BandBox` passed over: it says what was read from the band, and is open only when there is something to do; ThemePicker passed over: it sets the theme and nothing else; PrepTiles, PrepTilesWaiting, ChipRow passed over: they hold a food's own members; ChoiceList passed over: a drop-down, for a list that grows; SortChips passed over: it picks a list's order; SidewaysWheel passed over: it moves a sideways row, picks nothing; AsideSaid passed over: it says what waits, turns nothing; useOwnPress, useHold passed over: Field's own keys hear the tap; Pieces passed over: it only shows the pieces' examples; AppWords, AppRoll, Go passed over: scripts of every page, not of a setting
- Goes: nothing: the day was never sent
- For: the day sent to the band's app, turned on or off; a few times in all, one touch each
- Shows: on or off; under it, in a line, when it goes, then the last one sent, or what is missing to turn it on
- Grows: no
- States: a browser or an older app: not drawn; Oggi not on the phone, no file chosen, no Band 10 or two of them in it: stays off and says which; no network: works as with it; change and undo: the same key
- Also: nothing: no other thing sent to the band
- Behind: nothing: `features/band/wrist.ts`

## `WristRow`
- Kind: Choice
- Asked: «one choice kept on this phone only, on or off»; «a piece of the band's, its script asked for only in the phone app»
- Found: `withHand` of `Band.tsx` used, as `BandRow` and `BandDay` do: it is `WristSwitch` by its door, no drawing of its own; OwnDay passed over: it goes to an address of its own and holds no state; ThemePicker passed over: it sets the theme and nothing else; PrepTiles, PrepTilesWaiting, ChipRow passed over: they hold a food's own members; ChoiceList passed over: a drop-down, for a list that grows; SortChips passed over: it picks a list's order; SidewaysWheel passed over: it moves a sideways row, picks nothing; AsideSaid passed over: it says what waits, turns nothing; useOwnPress, useHold passed over: Field's own keys hear the tap; Pieces passed over: it only shows the pieces' examples; AppWords, AppRoll, Go passed over: scripts of every page, not of a setting
- Goes: nothing: the day was never sent
- For: `WristSwitch` in Impostazioni, one place
- Shows: what `WristSwitch` shows
- Grows: no
- States: as `WristSwitch`
- Also: nothing
- Behind: nothing
