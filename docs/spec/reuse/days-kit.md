# The days of one thing (2026-12-26-front-map, 4; W-219, PAT-13)

## `MonthGrid`, `MonthDot`
- Kind: Time
- Asked: «one month grid of days, today and the days to come», «a day of the month tapped, a swipe to the next month»
- Found: DateNav used: its month is this grid; RangeNav used, the same; Repeat passed over: seven weekdays chosen, no dates; RepeatWait passed over: two empty lines while a repeat is read; DayPart passed over: a band of one day's hours; DayPlanBar passed over: a cycle's menu for one day; MeasureDays passed over: small columns of a value, no dates to touch; DayHours passed over: the hours of one day; Timeline passed over: the entries of one day by hour; PageSwipe passed over: it turns the whole page's day; Trend passed over: lines over weeks, no day to touch; DayCard passed over: one day's totals
- For: to see a month and touch a day of it; Oggi's title some times a day, a thing's days some times a week, one touch
- Shows: the day's number, then its mark, then the weekdays' letters, one signed where something comes back
- Grows: no
- States: a blank cell outside the month has no touch; the rest is what `cell` says of each day; 320 px: 32 × 36 px a day in a box, nothing cut
- Also: DateNav and RangeNav take it here, their HTML equal before and after
- Behind: nothing
- Goes: the grid written twice, in `DateNav.tsx` and in `RangeNav.tsx`

## `Time`, `.k-time`, `.k-timehead`, `.k-timerow`, `.k-timeday`, `.k-timeopen`, `.k-timeground`
- Kind: Time
- Asked: «the days of one thing in a row that slides, past to coming», «open one day in place and plan, move or take out what is on it»
- Found: DateNav used: its month, now `MonthGrid`, and its two dots; VariantRow passed over: its sliding row holds things to pick and rename, each as wide as its name; useOpenMove passed over: it holds one thing open or shut, here one day takes another's place, so `useLeave` under it; Repeat passed over: it writes how a thing comes back, the caller puts it in the opened day; RepeatWait passed over: the wait of that same block; ClockPicker passed over: an hour typed, the caller's too; DayView passed over: a whole day of everything; FactRow passed over: its tiles hold values and are typed in; PageSwipe passed over: it changes the page's day, and never starts here; DayPlanBar passed over: a cycle's menu for today; DayHours passed over: the hours of one day of everything; ShutBox passed over: a thing's shut row; List used: its «+N»; RangeNav passed over: it moves a page's period, it draws no day
- For: to see when, and to reach a day of it: some times a week, a tap to look
- Shows: when it was done, what is planned, today, how long between; a count as a bar with its goal
- Grows: the same tile, from the row to the month; a day grows in place under it, on one ground with its cell
- States: days.tsv, 16 states by 7 touches, each tried in `time.test.tsx`; never used: today and the coming days; very many: «+N» at the ends; empty days folded; 320 px: nothing cut; waiting, refused, make, undo, delete: the caller's, inside the opened day
- Also: the date chips of a scheda and of an esercizio take it, in step 4 of the front map
- Behind: the seven gaps of core in calendar.md, before a page uses it; nothing here
- Goes: the date chips (slot `uses`), with step 4

## `MoreKey`
- Kind: Key
- Asked: «a key +N that shows the next ones of a list», «more days at an end of the row, by a tap»
- Found: List used: this is its key, taken out; Key passed over: its ranks are words and icons of a page, none is this tile; Choices passed over: it picks one of a few; HeadChip passed over: on or off, at a list's head; SortChips passed over: it orders a list; ClockKey passed over: it starts the gym's clock; DoneCells passed over: cells that say done, no touch; DoneDay passed over: one day's state in words; Dock passed over: things to log today; StepTiles passed over: a number changed by a notch; MeasureDays passed over: a value's small columns; RangeNav passed over: it moves by a whole period, a page each; Trend passed over: lines over time
- For: to reach what is not in view, some times a week, one touch each
- Shows: how many the tap brings
- Grows: no
- States: none more: not drawn; 320 px: one tile of 44, in the row of days 42
- Also: List's own key is this one now
- Behind: nothing
- Goes: the button written inside `List.tsx`

## `Swipe.move`, `SideArrows.move`
- Kind: Time
- Asked: «a sideways swipe on the month goes to the one before or after»
- Found: Swipe used: it is the same swipe, given where to go; DateNav used: its month swipes by the same piece; RangeNav used, by the same piece too; ClockPicker passed over: a finger that drags an hour; Rail passed over: an entry's time at its left; DayView passed over: the filters of a day's items; Repeat passed over: its days slide by the browser's own scroll; PageSwipe passed over: a pill over the page and its links
- Goes: nothing, because the pages' months stay links; here the month changes inside its piece

## `useStillTap`
- Kind: Time
- Asked: «a long press on a piece held by a finger, its lift and its tap»
- Found: useHold passed over: it acts at 400 ms with the finger still down, and its lift is nothing; followPress used: the first 400 ms are its; useOwnPress passed over: it only refuses a click begun elsewhere; useAway passed over: a touch outside a piece; useHoldAway passed over: a held key of a row, acting while down; useValueEdit passed over: it opens a field to type in; useInside passed over: it brings pieces late, no touch in it
- Goes: nothing, because a hold that is a tap is new (calendar.md: «one to add»); it stands in `hold.ts` with the app's one long press
