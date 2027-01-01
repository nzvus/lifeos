# Every fact against the four questions (W-284 (1), 27 Dec 2026)

**129 of 129 facts said**, one row each: [four-questions.tsv](four-questions.tsv) (when · what it is · how sure · against what · mixes · file and line).
**How it was read:** all 129 from the code that makes them: 42 on 27 Dec, the other 87, first judged from their line only, whole on 1 Jan (main at 6fef3bbbd): 65 of them changed
(22 as they were), most in which sign says it, 12 in their mixes. No screen was opened. Two are made and drawn nowhere: a pack's value for money (F033), a session's split by muscle (F073).
`kit.css` = `packages/kit/styles/kit.css`; D = `shells/web/src/features/day`; K = `packages/kit/src`.

**In short:** about 70 facts say nothing of how sure they are, about 57 show nothing they are held against (some need neither: the table says «none needed»).
«Planned» is the one state with a sign of its own, the hatch, and the hatch means five other things too.

## 1. One sign, several meanings
| Sign | What it means today | Where |
|---|---|---|
| **Hatch** | planned | `kit.css` 403, 3007, 5106, 12850, 14686, 15081 |
| | about, not sure: a rough day's range; advised hours that are an estimate | 8524; 8175 |
| | too much: the danger zone, the track over a limit | 5091, 5229; 14704 |
| | off: an exercise put away, a muscle not done | 13867, 14521 |
| | higher than the other voto; the half of a switch shown now | 11602; 6391 |
| **Dashed line** | planned: the ring on the rail, a folded part's icon, a set's frame, a pausa | 347, 4833, 10140, 13969 |
| | not known, empty | 11080, 13557, 14970 |
| | room to add | 3778, 4302, 15442 |
| | a target or a need | 9032, 12700, 13166, 14750 |
| | a record; the day's spend | 10060; 2832 |
| | only «the second line»: the waist, the volume | 11893, 12890 |
| **Flat band or line in a chart** | the user's goal: weight, steps | D/`weight-trend.ts`, D/`entry-grown.ts` |
| | a norm: 7–9 h of sleep, caffeine under 50 mg | D/`day-card.ts` `nightsSpark`, D/`compounds.ts` |
| | full: creatine at 100 % | D/`compounds.ts` `creatineTrend` |
| | the user's own mean: mood, energy, stress (the field is even called `goal`) | D/`entry-grown.ts` |
| **Green, amber, red** | against a norm, the user's goal, the plan, the last time, or a fixed 70 and 40 | the last column of the table |
| | the usual hours of sleep, green with no judgement in it | 12464 |
| **«→»** | with what is planned (macros) · from now to the goal (weight) | K/`MacroRings.tsx` 371, D/`day-card.ts` |
| **Weaker light** | planned (a box, a voto) · skipped · a goal with no data · not the one picked | 11424, 938, `goal-rows.ts` |
| **Dotted** | the last time · the usual · «touch for why» | 10549, 11564 · 9098 · 4193 |
| *read on 1 Jan:* **dashed** | also «now» in the day's hours; what the preps took off a micro; a ricetta not yet joined | `DayHours.tsx`; F028 |
| **«→»** | also from the first week to the last | F060 |
| **Weaker** | also the forecast of the hours | `DayHours.tsx` |
| **Green** | also «day said», and the stretch the weight may be in | F099, F112 |
| **Amber edge** | «to check», and «low» | F040, F085 |
| **A star, full or empty** | a record reached, or one within reach | F078 |
| **«—»** | not known; for the edible share, all of it | F035 |

## 2. One thing, several signs
| Thing | Its signs today |
|---|---|
| planned | hatch · dashed ring · dashed icon · weaker light · a voto at 0,75 · «→» · a grey number · the word «previsto» |
| a target | a notch (kcal bar) · a dashed tick (balance) · a dashed line (a need) · a solid line (a limit) · a green or red arc (rings) · a band (charts) · a strip of zones · «x / t kcal» |
| not sure | «≈» · «±» · «≥» · «stimato» on the row · a tile «stima» · «affidabilità n %» · a hatch · a band or fan of a fixed width |
| the usual, the last time | an arc · a soft band · a dotted line · a grey bar · a line called goal |
| to come | hatch · a fan (the weight, alone) · a plain solid line (caffeine to bedtime) · a date with «≈» · words |

## 3. The mixes that really occur
«Export»: 20 Dec, 1,227 entries over 90 days, counted by script. Facts: rows of the table with that mark.
| | The mix | What the user sees today | How often |
|---|---|---|---|
| M1 | **planned, its hour gone by, not ticked** | exactly a plan still to come: `present.ts:160` and `thing-day.ts` `markOf` have one «planned». Only «Abitudini» knows (0 points). K/`Done.tsx` has a «missed» cell, only the gallery hands it one | 10 facts; export 1 (repeats are newer than it) |
| M2 | **a repeat, not confirmed** | as one planned by hand (`block-items.ts:115`); only opened, a tile names the repeat | 7 facts; not in the export |
| M3 | **done and planned in one number** | the bar hatches the planned part, the number holds both and says neither: kcal eaten, a part of the day, the balance, the cost, the voto | 13 facts; every day with a plan |
| M4 | **a stima, or an assumed value, inside a sum** | the row says «stimato»; the day's kcal, macros and balance over it say nothing. A rough day has «≈» | 22 facts; export: 30 stime on 12 days, 32 unsure entries on 14 |
| M5 | **a day still going, judged** | the balance is coloured in the morning against a whole day's spend (`energy.ts` `balanceTone`); the older kcal bar waits for the night (`balance.ts:51`). A week's hours goal is amber on Monday | 13 facts; every day |
| M6 | **half done** | four ways: «in corso» on the row, half full and half hatched on its hour, a gauge inside, and in the days' row a plain «planned», for `markOf` counts what runs as planned | 7 facts; every session |
| M7 | **a proposal lowered live** | the next set's number starts on the forecast, with no trace that it was lowered; colour and voto both stay on the plan (Q-428 (a), Q-429 (a); corrected 27 Dec) | 3 facts; 155 of 420 exercises had a low first set (`first-set.mts`) |
| M8 | **a target nobody says whose** | today's kcal comes from the weight goal's pace, or the deficit goal, or a day's own numbers (`targets.ts` `deficitFrom`): the number is the same in all | 3 facts; every day |
| M9 | **a forecast drawn as a measure** | today's spend at the day's end, the caffeine left at bed, the time left, the weather's hours: solid as what was | 10 facts; every day |
| M10 | **a price of then and of now** | the entry's is the past one, the Elenco's is today's; no sign on either | 5 facts |

Three more, with no mark in the table: **a day not closed** looks as a closed or a rough one in the week and the month (67 closings stored over 90 days, W-267 (1)) ·
**what never was** (skipped, never planned, not logged) is one empty cell · **two sources that differ** (a night typed and the band's) say nothing (BD-44).
Read on 1 Jan: the hours' «adesso ±n» counts a planned meal, its hour gone and not ticked, as eaten (`DayHours.tsx` `eatenNow`, M1 with M3) · half an exercise is red against the whole of
the last time (F084, M6) · a repeated session's day box stays hatched once it is done (`ThisTime.tsx`) · «n volte» is 90 days on one page and 30 in the Elenco, in the same words (F026, F037).

## 4. What it asks of the drawings (W-284 (5)), nothing of a look decided
1. The four questions hold: none of the ten mixes needed a fifth. M3 and M4 need a sign on a **sum**, not on a thing.
2. Hatch and dash cannot both stay as they are: each must keep one meaning. Hatch is «planned» in most places; its other meanings must move.
3. «Gone by and not done» has no sign and no name in the data: the hour tells it, on read.
4. «Against what» is the poorest: a band is drawn the same for a goal, a norm and a habit, so the user cannot know who is judging.
5. Sureness is said at the part and lost at the sum: 30 stime, no day's total marked.
