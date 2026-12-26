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

## `AboutTile.open`, `AboutTile.note`, `AboutTile.more`
- Kind: Fact
- Asked: «what a thing is, its whole text and its source, inside the open tile»
- Found: AboutTile used; AboutWords used, the words it says; InfoTile used, the ground and the line; FactRow used, it opens the text in its tile; Progress passed over: it follows a measure in time, no text of a thing
- Goes: the text tiles opened under a row, each with its own way to shut

## `withSource`, `Nutrients.source`, `MicroSky.source`, `MacroColumns.source`, `MealBox.source`
- Kind: Fact
- Asked: «where a food's number comes from, said and changed on the number»
- Found: Nutrients used; useSources used; AboutWords used in the open tile; MacroRings passed over: the four squares have no room for a word; DayTotal passed over: a day's sum has no single source; SayDay passed over: it types the day's kcal, its sources are not kept; Score passed over: a judgement computed on read, never typed; LibraryMealBox passed over: it only hands MealBox its preps
- Goes: nothing, because the grey word beside a micro stays and is only read from here

## `Run`, `DrawnTile`
- Kind: Fact
- Asked: «a line of information with its name in bold and its text», «a tile that only shows a drawing, no tap»
- Found: InfoTile used, both are its two bodies; AboutTile used, it says its text with Run; AboutWords used, the same; useAbout used, it gives the text; useAboutFamily passed over: it reads many texts at once, this draws one; RollText passed over: it slides one line too long, a text must break; Why passed over: it is the open «Perché?» and holds an InfoTile; Cube passed over: a chart cut by chips, not words; Trend passed over: lines over the weeks; EditTile passed over: a tap picks it and a hold types; Unknown passed over: it says a number is missing; List passed over: rows of things that open; PlanBox passed over: the whole box of a planned thing; BandRows passed over: bars against a range
- Goes: the title on a line of its own (`.hd`), eight information tiles written by hand, `Say as="tile"`
- For: reading what a thing is; many times a day, no touch to read two lines, one for the rest
- Shows: the name, its note, the text
- Grows: the same tile, two lines to the whole text, in its place
- States: the longest text at 320 breaks inside the line; a drawing has no words; the others are the caller's
- Also: every information tile (33 of 33 places) takes the shape in this change
- Behind: nothing
