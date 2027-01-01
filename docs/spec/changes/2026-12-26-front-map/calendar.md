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
**Time** is asked with *whose* days (everything · one thing). Of one thing it has two levels, the row and the month: seven cells a finger can touch fill a phone's row, so a row that slides is already the week. It opens at the first.
**Answered 26 Dec:** first line, week, month (the master's pick, on the user's «Your call per le tre domande»); then, the same day, the user's «Yc» to the second page: **two levels, the row and the month.** The line scrolls through the whole history, «+N» at its two ends (the user's words, whole, in [proposal.md](proposal.md)). Drawn 26 Dec, job 3: `LIFEOS/review/2026-12-26/time-map/draw/row.mjs`; the page is `from-lifeos/time-map/`.

| Level | One thing (its box in the Elenco) | Everything (Oggi's head) |
|---|---|---|
| **Row** (it is the week too) | the days side by side, sliding: the last ten uses and what lies between, today in view, seven days to come; more than 3 empty past days are one tile with their number; «+10» uses before, «+7» days after | the week, as today, its hours as its second level |
| **Month** | the grid; a day's mark is fuller the more it was used; planned hatched; what repeats on its weekday's head | today's month, with the day's voto; a day not closed has an open mark, a rough one a wide one |

**In the row each day is a target,** 44 px from one to the next. On Oggi the week is the first level and a tap on a day there opens it: only the title and the dots change level, and the title goes
straight to the month. **The title stands in the row, since 1 Jan** (Q-694 (a), [month-line.md](month-line.md)): the month is a tile with its dots before the days, on Oggi beside the day's title with
the week's dots; over an open month its line is the months, as tiles.

The date chips of a scheda and an esercizio go: the past day tapped is the chip. «La prossima» is the first planned mark, or, with none planned, the proposal as today.

**Drawn 26 Dec:** it stands first under the title. The row is 84 px high at 360 and 320 (56 since 1 Jan, one whole cell fewer: Q-694 (a)), today in view, five or six whole cells at 360 and four or five at 320; a day opened adds 148, all in tiles (B): what is there is dark, its keys light, 44 px high, two a row, an odd first one alone. The month 258 px at 320; a day of the month is 32 × 36 px, under the 44 of PRD-12 (VIS-05 allows 36 × 46 there): open. In a scheda the day picked is
drawn by the session's panel that is there already; a pasto has no such panel, and its is not drawn yet. Not drawn: a planned day tapped, a coming day held, a day only a repeat fills.

## Which touch does what (26 Dec, second study: the user, «senza annullare o confermare, cioè creare cose per sbaglio»)
**Withdrawn:** a tap on an empty coming day planned it at once; a hold planned it and opened «Ripeti». Both wrote where the user was looking.

**The rule: looking never writes.** A touch on the calendar (a day, the row, «+N», the title, a swipe, back) moves or opens, and creates, confirms or takes out nothing; a value left half typed is saved on its own entry, as everywhere
(PAT-13). Only a key inside the opened day writes, or a value typed there (its lines and entries have no swipe: a finger that slides the days would take one out), one act a touch, and each has its «Annulla». Whole, 16 states × 7 touches: [days.tsv](days.tsv). **A key does what its label says or refuses:** the state it names (previsto, fatto) goes
with the write; if by then it would be the other one (the hour has come, midnight has passed) nothing is written and the label changes. Two uses on a day: each has its own keys.

| Key in the opened day | Where | What is written | How it is undone |
|---|---|---|---|
| **Put** (its label says the act and what it will be: «Prevedi alle 18:00», «Segna fatto»; the day is in the head above it) | every day but one a repeat fills or one planned and never ticked; an esercizio not on a past day (6 below) | one entry, the way of Oggi's add (`logThing`); past, with no hour (never made up, PRD-22) | «Annulla»; later, Take out |
| **Hour** | a use still planned and not running, today or to come | the entry's hour, and it stays planned; a repeat's: that day only. Before there is a use the hour is only part of Put's label: nothing is written | «Annulla» |
| **Done**; a scheda: **Start**, or «go on» when its session runs | today; a past day never ticked, a scheda too, but not an esercizio; never a day to come | the state, and today the hour of the tick (the planned one is kept, `status.ts`); Start goes to the gym, as the ring on Oggi | «Annulla»; later, the ring on that day; a Start: from the gym |
| **Take out** | a use that stands by itself. **Inside another thing (a cibo in a pasto, an esercizio in a session) there is none:** it would bin the whole pasto; only To the day. Nor in a session that runs | the entry goes to the Cestino. Where a repeat fills or stands under that day, today too: that day only, both | «Annulla»; later, the Cestino, or Put |
| **Repeat** (kit `Repeat`, as on the timeline) | today and coming days | opened: nothing. Its tick: how it comes back. On an empty day of a thing that does not repeat yet its tick puts the thing there too, one command: only if that weekday is still chosen and, today, only if the hour is still to come; else the toast says the first day. It never writes a fatto. Where it repeats already it puts nothing on the day | «Annulla» takes both back; later, the lit tick stops it |
| **To the day** | every day but today, and not in Oggi | nothing: Oggi opens on it (a session of the past is changed there) | back |

**Repeat, from a day:** it opens on that day's weekday, not on every day as on the timeline: the day was chosen. A new one starts on that day. Where the thing repeats already, the panel opens lit on **that** repeat, with its days: one not yet begun keeps its start; on one that runs a change counts from tomorrow and leaves today's row as it is (the code does neither today). The toast says from which day («da domani» is wrong for a chosen day). With two repeats, a row each by its hour, none opened for the user. Same piece, same look, same words; not a second way.

## The conflicts, each with its answer
| Two things that meet | Answer | Rests on |
|---|---|---|
| a slide of the row, the page's scroll | the browser decides by the first pixels: sideways is the row's, up and down the page's | `touch-action: pan-x pan-y` on a real scroller; no script |
| a slide of the row, the change of day on Oggi | the row's: the page's swipe never starts on what scrolls sideways | `PageSwipe` `owned` |
| a slide of the row, an entry's swipe (done · taken out) | the calendar keeps its fingers (`OWN_FINGER`), and 12 px round it no entry moves (`nearOwn`) | `SwipeRow.tsx`, `swipe-axis.ts` |
| the row at its end, one pull more | it stops there (`overscroll-behavior-x: contain`): nothing behind it moves; «+N» is tapped, never pulled | not tried on the phone |
| the phone's own back, from the screen's edge | the row begins 22 px in; a slide begun nearer is the phone's, and back writes nothing | the S22: not tried. On a computer, the finger taken away: no entry goes (31 Dec; before, it was deleted or marked done) |
| a sheet's own drag | none stands over a box: the last sheets go with their pages (kinds.md); up and down is the sheet's meanwhile | — |
| tap on a day, tap to shut | the day shuts by its own cell or by back; the calendar by its title: always where it was opened | — |
| a tap outside, a day opened | the day stays. Everywhere else a tap outside shuts what is grown (law, 6): here it would hide what was chosen | an exception, named in kinds.md |
| a hold, the phone's own long press | a hold is the tap: nothing to learn, nothing to slip into. The phone's menu is silenced | `hold.ts` has no such way yet: one to add |
| a finger lands on a day to scroll | it does nothing: the tap counts at the lift, and only if the finger stayed still | memory no-active-motion-on-touch |
| a day outside the month | it is blank and has no touch: no day is said twice; the swipe goes there | `DateNav` `.out` |
| Put where the thing stands already | a second one: a pasto is eaten twice in a day. It is below the first, its label says «un’altra volta»; the mark is fuller | `logThing`: each tap a new entry |
| Put where a repeat fills the day | not offered: the day has it already. Another hour is the use's own hour | `covers`: one entry stands for one repeat |
| Take out where a hand-made plan covers a repeat | **both go, for that day,** today too. Since 26 Dec the entry takes the repeat's name as it goes, so neither comes back; since 27 Dec also when a food is taken out of it or added | `stands-for.ts`; `oggi/take-out.db.test.ts`: every way out × seven cases |
| one day skipped, the repeat stopped | two keys, far apart: Take out (this day), the lit tick in «Ripeti» (for ever). Each says which in its toast, with words the app has (`i18n/repeat.ts`) | — |
| the repeat's days changed, a day planned by hand | the hand-made one stays: a change reaches only what the repeat wrote; an hour moved «this day only» stays too, on a weekday taken off as well (today's row, changed from its entry, still takes the new hour: PL-44) | `moveRows`, `movedBy` |
| a day skipped, then its repeat joined to another or made anew | the skip goes with it, or the day would fill again; where the other repeat filled that day too, it was left there and stays | `moveInto` |
| the hour of a planned one moved to now or before | it stays planned until Done; so on Oggi too, since 27 Dec (MOD-15) | `entries/timing.ts` `stateMoved`; `kept.db.test.ts` |
| planned and repeated by mistake, stopped a day later | the repeat ends, the first entry planned by hand stays: the toast says so | test 8: seen |
| «Ripeti» asked, then the day it started from taken out | the repeat stays, from the next of its days; the toast says so, and «Ripeti» is one tap on any of them | `trashEntry` does not touch the blocco |
| two writes, one «Annulla» | one command; undone together or refused together | test 9: seen |
| «Annulla» after something else changed the row | refused, and said why; nothing is half undone | `revert` |
| two keys tapped fast | the second does nothing: the place of a key that acted is dead until its answer is drawn and the finger has touched again; a write whose answer never came is asked again under the same id, stored once, and must give its «Annulla» too (`log.ts` 139 gives none) | `saving`, `ask-once.ts` |
| leaving with something chosen, not saved | kept, never written: the day keeps the edge of «being changed» and its key says the choice; opened again it is there. Gone when the app is shut, as «Ripeti» today | `features/day/kept.ts` |
| looking at today from the Elenco, before Oggi was opened | what repeats today is worked out, not written: only Oggi writes it | `writeDayPlan` has one caller |
| a day never opened, on which it should have come back | empty, not «missed»: nobody knows (DT-03, PL-40) | PL-40 |
| a state stored as skipped, from before | drawn as an empty day: there is no «Salta» (PAT-15) | — |

## Which things
| Thing | Its marks | Put | Repeat | Opened, the day shows |
|---|---|---|---|---|
| pasto, with its ricette | days eaten; fuller when twice | yes | yes | that pasto with its amounts of that day |
| cibo | alone, and inside a pasto, lighter | yes, as a pasto of one line | yes | its grams that day, and in which pasto |
| assunzione | yes | yes | yes | its dose and hour |
| scheda | yes | yes; on a past day its session with no serie said (6 below) | yes | the session's panel, there already |
| esercizio | yes | today and coming, as a session of one | yes, from an empty day too (27 Dec). Its calendar says when its schede come back, not lit | its series that day |
| percorso | the days walked | yes | yes, from an empty day too (27 Dec) | its minutes and its part on foot |
| **the steps of a day** | **a bar, not a mark: as high as the count against the goal** | **never**: they are counted. No coming day has one | never | the count, its hours; on a past day the count can be typed, as today |

A percorso is planned; its steps are inside the day's count, never added (BD-43). So «i passi» are two calendars: the percorso's, with keys, and the count's, that only looks.

**Built, 27 Dec:** the scheda, then the five others: the place in a box is `features/library/days-place.tsx`. Which keys a day has is one pure function, `core/plans/day-keys.ts`: a new thing takes a line in `PLANS`. A second use
is offered at a free hour, never the one taken. Left out: a ciclo's turn with no blocco is begun today, never moved, skipped or repeated. Only an older step holds its scheda with no blocco; none is written since Q-18 (a).

## What core lacks, before any build
1. **Verbs for a repeat's day that has no entry yet:** read, change, stop, move the hour, by blocco and day; today every one asks for a live entry (`repeat.ts` `found`, `readRepeat`). Its row is written first, in the same command.
   A changed repeat that has not begun keeps its start (`repeat.ts` 522 writes tomorrow: it would fill the days before); today's row is left (329).
2. **Put and repeat as one verb;** the choice not saved kept by thing and day, not by entry (`kept.ts`).
3. **One day taken out of a repeat:** no new table. The planned row is written for its blocco and binned in one command; `writtenOn` counts binned rows, so the day is not filled again. One put by hand over it becomes that row, and is binned. Not written where the day holds a row of that blocco
   already (the unique index, `schema/facts.ts` 97). The Cestino lists it, and giving it back works. It goes along when a repeat joins another. A purge of the Cestino, if one is built, keeps the rows of a blocco on days to come.
4. **An hour never changes the state** of a planned entry: built (now or later, #768; an hour gone by, 27 Dec, MOD-15); Put and Done carry the state they said.
5. **Percorso:** built. Repeated: since 27 Dec. On a past day, since 31 Dec, done with no hour and so with no length (`tripEnd`); a run keeps its minutes, on its set. Its steps are inside the day's count, as ever.
6. **A scheda or an esercizio:** planned later today: built 27 Dec (`planTraining`). **A scheda done on a past day:** built 31 Dec: a session with no hour and no serie, its esercizi as «Finisci» leaves those with none. Counted: the scheda's times, its ciclo's turn.
   Not touched: voto (none), next advice, history, records, muscles, kcal; its box still opens on the last session with serie. **An esercizio on a past day: not built.** It is its serie: with none, its log, records and times would not have the day its calendar marks.
   It needs its serie typed there, with no hour (`saveSet` stamps one), and a look not drawn yet.
7. **The read:** a thing's days in a span, done, planned and to come, through the read door (PAT-114).

**Proven on a test database, 26 Dec** (made-up data; probe and answers in `LIFEOS/review/2026-12-26/time-map/`): 1 a repeat alone fills a coming day · 2 planned by hand over it: one, not two · 3 the hand-made one taken out: the repeat's comes
back · 4 written for its blocco and binned: the day stays empty, opened as today too · 5 the day after still repeats · 6 one «Annulla» brings the day back · 7 a repeat made from a coming day starts there, not before · 8 stopped from that
day: the days after go, that one stays · 9 planned and repeated, one «Annulla» takes both · 12 today, a hand-made one over a repeat taken out: Oggi writes the repeat's again · 13 planned at 21:00, moved at 19:45 to 20:00: stored **fatto**.
**The blind critic** (opus, 26 Dec, before the page): 22 finds, all taken above. **A second blind reader** (opus, 26 Dec), on every row: 15 finds, all taken: a running session had no row, a lit «Ripeti» on a day taken off stopped the whole repeat, its tick could write a fatto. **Not seen on a phone:** the back edge, the end of the row, a thumb that stops a running scroll on a key.

## Not decided here
«Every N days» and «N times a week» are not in `Repeat`: they come back only if the user asks. Dragging a mark to another day: not asked; W-219 drags an hour on Oggi (Q-670 (a)). A year in one view: not now.

## The same conflicts on Oggi (27 Dec)
27 rows of the table above, read for Oggi: 5 have no meaning there (a day is a page, the week has no end). **Of the other 22, 14 hold with a test** (`oggi/plan-conflicts.db.test.ts`, `oggi/take-out.db.test.ts`, `entries/kept.db.test.ts` and
the kit's own), 4 in part or not; the last 4 since 31 Dec: a slide of the week against the page's swipe, a finger that lands on a day to scroll and the page's back edge in `e2e/touch.spec.ts`, an entry's back edge in the kit's `finger.test.tsx`; no sheet has a drag.
**Every pair of sideways slides, 31 Dec** ([slides.tsv](slides.tsv)): 40 found, all tried with a finger's events (33 on the first day's builds, the last 7 later that day), with a hard flick and the finger taken away, on a computer, never on the phone.
A sixth fault, mended: under a finger on a row of tiles that slides, its entry moved too till the browser took the finger, 20 px, by a hard flick 150, and came back; now it never starts (`onSlidingRow`).
The four in part or not: stopping a repeat does not say the entry planned by hand stays; taking out the
day a repeat began on does not say the repeat stays; an add asked again after a lost answer gives no «Annulla»; one stored as skipped, from before, is drawn «saltato».
