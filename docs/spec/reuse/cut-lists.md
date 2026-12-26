# cut-lists: what it adds (W-207 (2), PAT-40)

## `useNext`
- Kind: Key
- Asked: «count the rows shown and show ten more each tap»
- Found: List used: its own «+N» taken out of it, one source for both; Score, ScoreBars passed over: they draw a voto's criteria, all of them; StackCells, BandRows, PairTiles passed over: they draw the rows they are given and hold no count; usePrepsRows, usePairSteps, useShown, useChosen passed over: each keeps a value being saved, this one saves nothing; useSideMove passed over: a strip moved by a finger; Timeline passed over: a day's rows, all shown; BlockHead used, it carries the tile; LiveHead, LiveKeys passed over: the live screen's head and legend, no rows
- Goes: the cuts written in `sessionView`, `missingVolume`, `qualityBox`

## `BlockHead.more`, `.k-blockrow`
- Kind: Key
- Asked: «a block's title with its +N beside it»
- Found: BlockHead used; PairTiles, BandRows passed over: a «+N» under their rows is 50 px the gym's card has not at 360 × 649 (W-113); DateNav, PageHeader passed over: a day's and a page's head; LiveHead, LiveKeys passed over: the whole session's head and legend, not one block's
- Goes: nothing, because the head alone stays when all the rows fit

## `MissingDays`
- Kind: Fact
- Asked: «days with no data in one line»; «a line of words that shows more of them on a tap»
- Found: List passed over: the days are words of one line, a row each would change the page's look; DateNav passed over: it moves between days; PrepTiles passed over: a cibo's states; MeasureDays passed over: columns of a measure, and these days have none; InfoTile, AboutWords, SecondLine passed over: a tile of whole words, with no more to show; WeatherCard passed over: the weather grown; FactRow passed over: a thing's values, each in a tile; PrepTilesWaiting passed over: a row not read yet; Trend, Nutrients, Progress, PartsBand, ContextLine, FitLine, StackCells passed over: each draws a measure, not dates in words
- Goes: the «…» at the end of the line
- For: which days have no data, all of them; a tap for each ten more, once a week at most
- Shows: how many are missing, the last six days, «+N»
- Grows: the same tile, in its line, the days before put in front
- States: none missing: no line; seven or fewer: all shown, no key; thirty: three taps, the line wraps at 320; it writes nothing and asks nothing of the network
- Also: nothing else cuts dates in a line
- Behind: nothing
