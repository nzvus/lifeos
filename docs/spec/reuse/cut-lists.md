# cut-lists: what it adds (W-207 (2), PAT-40)

## `useNext`
- Kind: Key
- Asked: «count the rows shown and show ten more each tap»
- Found: List used: its own «+N» taken out of it, one source for both; Score, ScoreBars passed over: they draw a voto's criteria, all of them; StackCells, BandRows, PairTiles passed over: they draw the rows they are given and hold no count; usePrepsRows, usePairSteps, useShown, useChosen passed over: each keeps a value being saved, this one saves nothing; MoreKey used, drawn by it; useStillTap passed over: a calendar's day, where a hold is a tap; useSideMove passed over: a strip moved by a finger; Timeline passed over: a day's rows, all shown; BlockHead used, it carries the tile; LiveHead, LiveKeys passed over: the live screen's head and legend, no rows
- Goes: the cuts written in `sessionView`, `missingVolume`, `qualityBox`

## `BlockHead.more`, `.k-blockrow`
- Kind: Key
- Asked: «a block's title with its +N beside it»
- Found: BlockHead used; PairTiles, BandRows passed over: a «+N» under their rows is 50 px the gym's card has not at 360 × 649 (W-113); DateNav, PageHeader passed over: a day's and a page's head; LiveHead, LiveKeys passed over: the whole session's head and legend, not one block's
- Goes: nothing, because the head alone stays when all the rows fit

## `MissingDays`, `ChipRow.more`
- Kind: Fact
- Asked: «days with no data in one line»; «a line of words that shows more of them on a tap»
- Found: ChipRow used, each day a chip that only names; MoreKey used, the last chip; List passed over: a row each would change the page's look; DateNav passed over: it moves between days; Time passed over: a whole calendar, and these are the few days without; GrownPart passed over: what a tapped tile opens under itself, come late, and these days are in view from the start, in the row that is there; PrepTiles passed over: a cibo's states; MeasureDays passed over: columns of a measure, and these days have none; InfoTile, AboutWords, SecondLine passed over: a tile of whole words, with no more to show; DrawnTile passed over: a drawing with no words; WeatherCard passed over: the weather grown; FactRow passed over: a thing's values, each in a tile; PrepTilesWaiting passed over: a row not read yet; Trend, Nutrients, Progress, PartsBand, ContextLine, FitLine, StackCells passed over: each draws a measure, not dates
- Goes: the dates in words, the «…» at their end, «Mancano N giorni» loose under the box: its own tile says it
- For: which days have no data, all of them; a tap for each ten more, once a week at most
- Shows: how many are missing, the last six days, the newest first, «+N»
- Grows: the same tile, in its row, the days before put after
- States: none missing: no row; seven or fewer: all shown, no key; thirty: three taps, the row wraps at 320; it writes nothing and asks nothing of the network
- Also: a `ChipRow` with no «+N» stays sideways: its chips are all there
- Behind: nothing

## The end of a session (`FinishSheet`): nothing new
- Asked: «the muscles under 10 sets»; «the exercises with no set»
- Found: BlockHead, BandRows used, as the card's «Settimana», from one count (`weekGroups`, `weekRow`); LiveChips used, as the gym's row, each off as it will be, a tap goes back to it
- Goes: two bullets and three sentences of free text; the exercise beside each muscle (the card's «da aggiungere» says the first one); «aggiungilo ora da «Poi»», a place the gym no longer has
