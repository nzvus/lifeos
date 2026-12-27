# The days of a scheda in its box (2026-12-26-front-map, 4; W-219, PAT-13)

## `ThingDays`, `DayKeys`
- Kind: Time
- Asked: «the days of a thing first under its title», «the keys of the opened day that plan it, move it, take it out»
- Found: Time used: it draws the days, this reads them and fills the opened one; RangeNav passed over: it moves the period of a whole page, all things together, here the days of one thing slide in their own row; MonthDot passed over: it marks a day with its voto; DateNav passed over: it moves Oggi from day to day, all things; MonthGrid used, inside Time; ClockPicker used: it opens under «Cambia ora»; DayHours passed over: it draws one day's energy by the hour; DayPlanBar passed over: a ciclo's menu for today; useOpenMove passed over: Time opens and shuts its day; useHourKey passed over: it saves an hour of the clock's own keys, here the key says the hour it saves; LiveKeys passed over: a legend of marks; useSideMove passed over: a strip's swipe; ShutBox passed over: a thing's shut row
- For: to see when a scheda was done and is planned, and plan, move or take out one day of it: some times a week, one touch to look, one more to do
- Shows: the days; opened, what is there and at what hour, then its keys
- Grows: the same tile, from the row to the month; a day grows in place under it, its hour and «Ripeti» under its keys
- States: days.tsv, 16 states by 7 touches, each tried on the box (`thing-days.test.ts`); waiting: the row's own height; no answer: «Riprova»; refused: why, and the day read again; a chosen hour or repeat kept; one, two uses; 320 px: two keys a line; make, change, undo, delete: a key each, «Annulla»
- Also: esercizio, pasto, cibo, assunzione, percorso take them with a line each in `PLANS` (`plans/day-keys.ts`), one after the other
- Behind: core's `readThingDays`, `logThing`, `repeat-day.ts`: there already; two small reads more, `readRoutineSession`, `whatMade`
- Goes: the date chips of a scheda (slot `uses`), its half «Sessioni», `readRoutineSessions` with its cut at 12

## `PlanBox.time`
- Kind: Time
- Asked: «the days of a thing first under its title»
- Found: Time used: this is its place, given as a function since it comes late; RangeNav passed over: it moves the period of a whole page, all things together, here the days of one thing slide in their own row; MonthDot passed over: it marks a day with its voto; DateNav passed over: it moves Oggi from day to day, all things; ClockPicker passed over: it is one key's, under the opened day; MonthGrid used, inside Time; ThingDays used: it is what a scheda gives it; DayKeys used, inside it
- Goes: the row of picks a scheda put among its instruments

## `.k-btn[aria-pressed="true"]`
- Kind: Key
- Asked: «the key whose panel is open is lit»
- Found: .k-chip[aria-pressed="true"] passed over: its border and sheet are a chip's, here the two values of the chosen tile inside a grown part are used, on a `Key`; BandRows passed over: it draws foods against their range; BlockHead passed over: it heads a block of the gym; LiveHead passed over: a session's own screen; LiveKeys passed over: a legend of marks; LiveViews passed over: a session's views; useHourKey passed over: it saves the hour of the clock's own keys; useRowSlide passed over: it slides a row of chips, these keys do not slide; Progress passed over: a measure in time
- Goes: nothing, because these keys had no lit look on the day's ground

## `{common.verbs.retry}`, `{label[k]}`
- Kind: Key
- Asked: «the word on a key that asks the server again»
- Found: Key used: these are words on it; SavedForm passed over: it sends a form, and this is a read; ThingDays used: they are its keys; Confirm passed over: it asks before a delete, here «Annulla» comes after; ClockKey passed over: it starts and stops a rest; BandRows passed over: it draws foods against their range; BlockHead passed over: it heads a block of the gym; Choices passed over: it picks one of a few, here nothing is picked; MoreKey used, inside Time, for more days; List passed over: it draws rows, not one key; useInside used: it brings the grown part these keys stand in; icon passed over: why: a key says in words what it does and at what hour, as the approved drawing (r-previsto, r-vuoto)
- Goes: nothing, because the approved drawing has words on these keys

## `HourTile`, `.k-timehour`
- Kind: Time
- Asked: «the hour a thing stands at, planned or done», «a tap opens the clock of that hour»
- Found: Time used: its cell's marks are the tile's own (hatched planned, full done), and it stands under that cell; ClockPicker used: it opens under it, but its own hour is an 18 px white tile that rides a ruler, with no planned and no done; Rail passed over: the timeline's hour is written along an entry's rail, with its bar and icon, and no line of keys holds it; Repeat used, beside it: its hour is hatched when it is the one chosen, not when it is planned, and has no done; RepeatWait passed over: the place of «Ripeti» while it is read; TimeField passed over: a form's field, its time never planned nor done; DayHours passed over: a day's energy by the hour; useHourKey passed over: it guards a clock that saves by itself, here this tile saves; BandRows passed over: foods against their range; PairTiles passed over: two numbers of a session, last time and today
- For: what stands on the day and when, read at a look; one touch to move it, some times a month
- Shows: the state, drawn; the hour; an hour moved and not saved, its edge and its tick
- Grows: no: the clock opens under its whole line
- States: a place with nothing dashed; an add «+» and its hour; planned; running half and half; done; moved, not saved; waiting; no hour «—», a part of the day its sun (`PartSun`); at 320 «18:00» with its tick whole; undo by «Annulla»
- Also: esercizio, pasto, cibo, assunzione, percorso, when their days come (`PLANS`)
- Behind: nothing
- Goes: the tile with the state and the hour in words, over the keys

## `{DRAWN[k]}`, `name("hour")`
- Kind: Key
- Asked: «the keys of the opened day that plan it, move it, take it out»
- Found: Key used: its drawing in place of words, the words whole for a screen reader; HourTile used: `name("hour")` is what it says; icon passed over: why: «Vai» keeps its word, a chevron alone does not say where; Time used: it draws the day over them; ShutBox passed over: a thing's shut row; useOpenMove passed over: Time opens and shuts the day; DoneDay passed over: a day's state as words, here the hour's tile draws it; LiveKeys passed over: a legend of marks; BlockHead passed over: it heads a block of the gym; BandRows passed over: foods against their range; PairTiles passed over: two numbers of a session
- Goes: the words on the keys, but «Vai»

## `WeekDots`
- Kind: Time
- Asked: «the days of the week a thing comes back on, seen before its panel is opened», «seven small dots, lit on some days, inside a key»
- Found: Repeat used: these are the seven dots of its own first tile, taken out of it whole, drawn as there; MonthDot passed over: it marks a day with its voto; SetDots passed over: a serie each, done or not; Progress passed over: a measure in time; DateNav passed over: it moves Oggi from day to day; MoreKey passed over: it brings more days; Say passed over: words, these are marks; useOwnPress passed over: a touch, these have none; useHourKey passed over: it saves an hour; MonthGrid passed over: a month of days, its head has the arrow on the weekday that repeats; ThingDays used: it shows them; PartSun passed over: a part of the day; ClockPicker passed over: it sets the hour of a day, these say its weekdays; BandRows passed over: foods against their range; Time passed over: the days by date, not by weekday; DayKeys used: they stand on its «Ripeti»; RangeNav passed over: it moves a period of Andamento, no weekday in it; RepeatWait passed over: the place while it is read; MeasureDays passed over: a measure by day
- For: to see at a look, before opening anything, that a scheda comes back and on which days
- Shows: seven dots, lit on its days
- Grows: no: its key opens «Ripeti»
- States: no day lit: it does not repeat; the key's name says the days
- Also: the other things' days, as they come (`PLANS`)
- Behind: nothing
- Goes: the same markup inside `Repeat`

## `.k-timehour[aria-pressed="true"]`
- Kind: Time
- Asked: «the hour a thing stands at, planned or done», «a tap opens the clock of that hour»
- Found: HourTile used: it is its own tile, open; .k-chip[aria-pressed="true"] passed over: its border and sheet are a chip's; .k-repeat-key[aria-pressed="true"] passed over: its hatch says a day is chosen, here the hatch says planned; .k-btn[aria-pressed="true"] passed over: its light tone is lost under the hatch of what is planned (a blind reader, 27 Dec), so the hour's is the tone of a lit «Ripeti»; Time used: its cell's marks are the tile's own (hatched planned, full done), and it stands under that cell; ClockPicker used: it opens under it, but its own hour is an 18 px white tile that rides a ruler, with no planned and no done; Rail passed over: the timeline's hour is written along an entry's rail, with its bar and icon, and no line of keys holds it; Repeat used, beside it: its hour is hatched when it is the one chosen, not when it is planned, and has no done; RepeatWait passed over: the place of «Ripeti» while it is read; TimeField passed over: a form's field, its time never planned nor done; DayHours passed over: a day's energy by the hour; useHourKey passed over: it guards a clock that saves by itself, here this tile saves; BandRows passed over: foods against their range; PairTiles passed over: two numbers of a session, last time and today
- For: to see which hour the open clock is of
- Goes: nothing, because the open hour had no tone of its own to see

## `MealBox.time`
- Kind: Time
- Asked: «the days of a thing first under its title»
- Found: PlanBox used: the pasto's box is one, and this hands its `time` on; Time used: it draws the days; useDaysPlace used: it makes what is handed on; ThingDays used: it is what stands there; DayKeys used, inside it; RangeNav passed over: it moves the period of a whole page, all things together; MonthDot passed over: it marks a day with its voto; DateNav passed over: it moves Oggi from day to day, all things; MonthGrid used, inside Time; ClockPicker used, under the opened day
- Goes: an esercizio's row of sessions (slot `uses`) where its days are drawn; the scheda's own mount of its days, now `days-place.tsx`, one for the six boxes
