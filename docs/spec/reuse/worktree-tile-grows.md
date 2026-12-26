# The same tile grows; one shape for an information tile (W-56, PAT-13, PAT-51)

## `useGrown`, `.k-grown`, `.k-facthead`, `.k-msky-cell`
- Kind: Choice
- Asked: «a tap outside shuts what is open in its place»
- Found: useShutOutside used; useAway passed over: it shuts too when the page is scrolled from outside, and a grown tile can be taller than the screen; ChoiceList used inside the grown tile; Drop passed over: it opens a list over the page, not the key itself; StepTile passed over: it holds − n + on one line and never widens; PrepTiles passed over: its hold turns the row into chips beside the tile; PrepTilesWaiting passed over: only a shimmer, it opens nothing; CubeKeys passed over: a legend that lights a part, nothing in it to open
- Goes: the row of choices beside a pinned tile (`Choices`, `.choosing`, `.k-factopen`, `.k-choicewhat`), the text tile under a row of facts, under a micro and under a kind

## `ChoiceList.inside`
- Kind: Choice
- Asked: «pick one of a few choices inside the open tile»
- Found: ChoiceList used; FactRow used, it holds the list in its own tile; Drop passed over: its list hangs over the page; PrepTiles passed over: made for the stato of a line, with its grams; PrepTilesWaiting passed over: it stands for preps being read; ChipRow passed over: a sideways row with no room for what each choice means; Choices passed over: bare keys of one word, no line that says what one is
- Goes: the second list of choices of `FactRow` (`Choices`), which drew its own keys

## `GrownPart`, `ReadTile`, `AboutTiles`, `SourceTiles`, `.k-grownpart`, `.k-readtile`, `.k-choicewhat`
- Kind: Fact
- Asked: «what a thing is, its whole text and its source, inside the open tile», «one line to read: its name in bold and what it says»
- Found: AboutTile passed over: one tile with a whole text and a coloured strip, folded at two lines; InfoTile passed over: the same shape with a colon, for a line outside a grown tile; AboutWords used, the words it says; useAbout used; ChoiceList used for the choices; FactRow used, it hangs the part from its tile; Progress passed over: it follows a measure in time, no text of a thing; DrawnTile passed over: it holds a drawing alone and a grown tile is words to read; ChartHead passed over: the top of a chart; Trend passed over: lines over time; ContextLine passed over: what surrounded an entry, beside it; LineAddRead passed over: it adds a food to a line
- For: to understand a value and change it, some times a day: one tap
- Shows: what it is, in its halves; what it counts in; whose words; where the number comes from
- Grows: the same tile, one level, its ground runs down into the row's width
- States: unknown: the dash stays in the head and the tiles below; a refused pick: the tile's red edge; 320 px: a tile a line where two do not fit, nothing cut
- Also: every `FactRow`, the micros' label, the kinds' rows, the kcal's and the macros' area in «Nutrienti»; the voto's criteria and the rings are the front map's first step
- Behind: nothing
- Goes: the text tiles opened under a row, each with its own way to shut

## `withSource`, `Nutrients.source`, `MicroSky.source`, `MacroColumns.source`
- Kind: Fact
- Asked: «where a food's number comes from, said and changed on the number»
- Found: Nutrients used; useSources used; AboutWords used in the open tile; MacroRings passed over: the four squares have no room for a word; DayTotal passed over: a day's sum has no single source; SayDay passed over: it types the day's kcal, its sources are not kept; Score passed over: a judgement computed on read, never typed; LibraryMealBox passed over: it only hands MealBox its preps
- Goes: nothing, because the grey word beside a micro stays and is only read from here
