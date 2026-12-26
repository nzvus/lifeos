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
