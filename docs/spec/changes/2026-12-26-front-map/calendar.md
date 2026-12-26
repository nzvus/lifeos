# One piece for the days: past, planned, repeated (2026-12-26-front-map, 4)

## What is there today (read in the code, 26 Dec)
| What | Piece | Where | It lacks |
|---|---|---|---|
| the week, its bars, its 24 hours; the month under the title | kit `DateNav` (428 lines) | Oggi | the days of one thing; the mark of a day not closed (W-267) |
| a period and its month | kit `RangeNav` (107) | Andamento's old pages | the same grid, drawn a second time |
| a thing's own past | a row of date chips (`pick`, slot `uses`), with «La prossima» on a scheda | scheda, esercizio | days between, frequency; cibi and pasti say only «82 volte» |
| repeat: weekdays, an hour or a part of the day | kit `Repeat` (206), `core/plans/repeat.ts` (668) | an entry on Oggi | not from the Elenco; not seen on a calendar |
| how often, six ways | kit `Recurrence` (183), engine `recurrence.ts` | the old Piano's forms | in place; it goes with those pages |
| the hour | kit `ClockPicker` (428) | every hour typed | nothing: it stays, as the drawing of an hour inside Time |

**What the timeline's planning already does, and stays the one way to write:** a thing added on a coming day is saved planned (PAT-60, Q-438 (a)); «Ripeti» stores a
block, and the first opening of *today* writes it planned (PL-40, PL-44); on the days after, it is worked out as they are read and no entry is there; one tap on its ring says done; moved or deleted, that day only. No new table and no migration.

## The piece
**Time** is asked with *whose* days (everything · one thing) and draws three levels of the same tile. It opens at the first.

| Level | One thing (its box in the Elenco) | Everything (Oggi's head) |
|---|---|---|
| **Line** | 14 marks: the last 10 days, today, the next 3; the date of the last and of the next | the week, as today |
| **Week** | seven columns; each use at its hour, planned hatched | today's third level, the same drawing |
| **Month** | the grid; a day's mark is fuller the more it was used; planned hatched; what repeats on its weekday's head | today's month, with the day's voto; a day not closed has an open mark, a rough one a wide one |

**The line is one target** (14 marks at 360 px are under 26 px each), but for its two dates, the last and the next, each a key of its own: so the last session stays one tap
away, as its chip is. Days are touched from the week up. On Oggi the week is the first level and a tap on a day there opens it: only the title and the dots change level, and the title goes
straight to the month, as today.

| Touch | One thing | Everything |
|---|---|---|
| tap on the line, or on the title | the week; the title again, the month; again, the line | the title: the month, and back |
| tap on a past day | that use grows under the calendar: the session, the pasto of that day | that day |
| tap on a coming day, empty | **the thing is planned there**, at its usual hour, «Annulla» in the toast | that day |
| tap on a day planned by hand | that planned use grows: its hour, «Ripeti», take it out | that day |
| tap on a day that only a repeat fills | the repeat grows (its days, its hour, stop); «not this day» needs a write that `core` lacks for a day not opened yet | that day |
| hold a coming day | planned there, and «Ripeti» open on that weekday: two writes, one «Annulla» | — |
| swipe | the days before, after | the same |

The date chips of a scheda and an esercizio go: the past day tapped is the chip. «La prossima» is the first planned mark, or, with none planned, the proposal
as today.

**Drawn 26 Dec:** it stands first under the title. At 320 px: line 36, week 194, month 258 px high, nothing cut; a day of the month is 32 × 36 px, under the 44 of PRD-12 (VIS-05 allows 36 × 46 there): open. In a scheda the day picked is
drawn by the session's panel that is there already; a pasto has no such panel, and its is not drawn yet. Not drawn: a planned day tapped, a coming day held, a day only a repeat fills.

## Which things of the Elenco
| Thing | Its past | Planned on a day | Repeated | What is missing in `core` |
|---|---|---|---|---|
| pasto, with its ricette | yes | yes | yes | nothing |
| cibo | yes, its pasti too, marked lighter | yes, as a pasto of one line | yes | the days of a cibo inside pasti: a count today, not days |
| assunzione | yes | yes | yes | nothing |
| scheda | yes | yes | yes | nothing |
| esercizio | yes | yes, as a session of one (`planTraining`, Q-440 (a)) | **no**, but through its scheda | `whatOf` asks for a saved scheda |
| percorso | yes | yes | **no** | `repeat.ts` takes foods and routines only (`whatOf`); a trip is not written by a block |
| marca, confezione | inside their cibo's calendar, by their colour | with the cibo | with the cibo | — |
| goal | its days are a line, not a mark: a Fact | — | — | — |

**Missing in `core` for all of them, before step 4:** a repeat that starts on a day held, not the day after the entry (`repeat.ts` starts it from tomorrow or from the entry); a day skipped before it is
opened; the read below. Where an entry has none to repeat, the plan is written first and repeated after.

One read is new: a thing's days in a span, done, planned and to come (`dayBlocks` for those not written yet), through the read door (PAT-114, `ask` cut per day and per thing).

## Not decided here
«Every N days» and «N times a week» exist in the engine and are not in `Repeat`: they come back only if the user asks. Dragging a planned mark to another day waits for
W-219 (Q-670). A year in one view: not now, no question needs it.
