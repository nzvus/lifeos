# The count of the day — the tables for stop A (29 Nov)

A draft by Claude for his word; nothing here is decided (rule 1). No code, nothing drawn.
Counted on his export of 27 Nov (`lifeos-2026-11-27.json`: 772 voci fatte, 67 days) by
`LIFEOS/review/2026-11-29/count/count.py` — Claude's own sums of the rows, not the app's
code; the app's numbers may differ by rounding. Every voce counted, none sampled.

## 1. The one idea: a level, and how it comes from its parts
Today the model has a **voce** (a thing at an hour) and a **total** (a day's sum against a
range). The missing piece is the **level**: what the quantity is at any hour. The model
already has a name for it since 20 Nov — the **signal** («a level over time», MOD-01) — but
only five were listed and nothing reads them. So this is not a new thing: it is the signal,
finished. A signal is declared once, with five facts:

| Fact | What it says | Example |
|---|---|---|
| its **parts** | which voci and which field feed it, each with an hour or a span | acqua ← each bevuta's ml |
| how it **grows** | one of the four ways of §2, or a state | passi: reading |
| its **frame** | where it starts again from zero | the day · the week · never |
| its **budget** | the range it is judged against on that frame (MOD-64, decided) | acqua: the day's need |
| its **projection** | what the previsti still to come add (drawn dashed) | a previsto pasto's kcal |

Its total on the frame is always its parts read by its way of growing: «totals = parts,
computed on read, never stored» — the oldest invariant, now for every hour too.

## 2. The four ways a level grows (and the state)
| Way | The level at an hour is | A part is | Never |
|---|---|---|---|
| **sum** | the parts up to that hour, added | an increment at its hour | — |
| **reading** | the last reading up to that hour | a reading of a running total; the step between two readings is the increment | summed |
| **decay** | each part, faded by the time since it | a dose | reset at the day's start |
| **rate** | time itself × a rate, plus the parts | a span or an increment that adds to the rate | — |
| **state** (not an amount) | which state holds at that hour | a span: from – to | — |

A part with a **span** (a sessione, a tragitto, a night) spreads its amount over its span;
a part with one hour lands whole at that hour.

## 3. Every signal of what he uses, on his data
| Signal | Its parts | Grows | Frame | Budget | Judged by the hour | On his export |
|---|---|---|---|---|---|---|
| kcal mangiate | the righe of pasti and assunzioni | sum | day | the week's target (FD-20) | no (§5); at the day's end as today | 349 of 360 pasti have an hour; 53 of 55 days have 3 placed or more |
| macro · limiti · micro | the same righe | sum | day (limits: 7 days too) | FD-31, FD-40 | no | the same righe |
| costo | the same righe's price | sum | day | — | no | 742 of 2 192 righe carry a price (34 %) |
| acqua | each bevuta's ml | sum | day | the need (FD-70) | **yes, built** (FD-72: the need spread over the waking hours) | 97 of 100 placed; 19 of 28 days have 3 or more |
| caffeina rimasta | each dose | decay, ½ every 5 h (FD-61) | never (it crosses the night) | ≤ 400 mg a day; < 50 mg at bed (FD-62) | at bed, built | 91 of 94 assunzioni placed |
| scorte di creatina | each dose | decay, by the day (FD-63) | never | — | — | built |
| kcal spese | base by the hour; passi's increments; sessioni; tragitti on foot | rate + sum | day | — (BD-31: targets do not follow the day) | no | 44 of 49 sessioni have a span; passi: see §4 |
| bilancio | kcal mangiate − kcal spese | from two signals | day | the goal's deficit (BD-30) | no | W-14's balance, by the hour |
| passi | readings; spans on foot | reading | day | the goal (8 000) | «non so» under 3 placed (PRD-23) | 6 of 50 readings have an hour; never 2 in a day |
| movimento | sessioni, tragitti; the steps between two readings | state: in moto · fermo · non so | day | — | «non so» under 3 placed | 2 of 60 days have 3 placed (both are the test days of 4–5 Nov) |
| serie per muscolo | each serie | sum | week | 10–20 (TR-25) | — | 733 of 1 167 serie have a start |
| sonno | the night's pieces | state | the date of waking (BD-51) | 7–9 h | — | 47 of 47 with bed and wake |
| meteo · luce | read from outside | — | — | context only | — | built |

**What it shows.** Eleven things built one by one are one declaration each. Four are already
right (acqua, caffeina, creatina, sonno): the model is their rule written once. The lane
(VIS-64), the day's card, the band on top (W-17), «al momento» (MOD-63) and Andamento all
ask the same question — *this signal's level at this hour* — so each is a reader of the
same answer, never a formula of its own. Movement is the empty row: his data has no hours.

## 4. The rule for readings and spans (Q-84 (a)), replayed
| # | Rule | On his export |
|---|---|---|
| R1 | A **passi** voce is a reading of the phone's count at its hour. Several a day. The day's total is the last one; the step between two is the increment shown. Never summed (BD-40 holds). | 50 days, 50 readings, never two in a day: no total changes |
| R2 | A reading with **no hour** is the day's closing total: it counts, it is not placed on the lane. Its hour is never guessed (PRD-22). | 44 of 50: 23 came from v1 on 23 Oct with no hour; 21 typed in v2 with none (20 on their own day, at any hour from 8 to 22 — whether they were the whole day's count cannot be known) |
| R3 | A **span on foot** (a tragitto's metres on foot; a run or walk in a sessione) has its steps by the rule the app already has (`activitySteps`: a walk = metres ÷ 0,415 × height; a run = 165 a minute). It **details** a part of the readings around it: placed in time, never added. | 4–5 Nov: 4 and 3 tragitti, 5 136 and 5 005 steps on foot, readings 10 000 and 11 000: inside. 4 of the 7 overlap another in time (the same trip logged twice: test rows) |
| R4 | Spans on foot that overlap in time count once (the longer). | the 4 above |
| R5 | When the spans on foot hold more steps than the last reading, the day's total is the spans' (Q-90). | 3 of his 4 runs: 9 075 against 9 000 · 10 395 against 10 000 · 9 900 against 4 250 (1 Oct: the phone was not on him). Three days change: +75, +395, +5 650 |
| R6 | A day with **no reading**: its spans on foot count alone (the review's §6, his «yc»). | 15 of 49 sessioni fall on a day with no reading; none of them has a distance, so nothing changes today |
| R7 | A **sessione** is a span of movimento («in moto»); the gym adds no steps. A tragitto by bus or car is a span too, with its part on foot. | 44 spans; 5 days with two sessioni |
| R8 | The energy prices a span on foot by its distance and time (BD-15), and takes its steps out of the reading before pricing the rest by cadence (BD-41): today for a sessione's run, the same for a tragitto. | a tragitto's metres are read by nothing today (Q-81) |

## 5. «By this hour»: what his days say (a premise of the review, checked and dropped)
The review (§5) proposed «what is expected by each hour, from your own usual days». Replayed:
for each day, the share of the day's total reached by 10, 13, 16, 19 and 22, against (i) the
median of his 8 days before and (ii) a straight line over the waking hours (7:00–23:30).

| | 10 | 13 | 16 | 19 | 22 |
|---|---|---|---|---|---|
| kcal: his median share of the day, % | 16 | 43 | 54 | 75 | 100 |
| kcal: how wide his days are (quartiles apart, points) | 22 | 21 | 25 | 33 | 2 |
| kcal: miss of «his usual days» (median, points; 48 days) | 12 | 12 | 14 | 15 | 0 |
| kcal: miss of a straight line | 11 | 12 | 10 | 17 | 9 |
| acqua: miss of «his usual days» (16 days) | 17 | 29 | 25 | 21 | 0 |
| acqua: miss of a straight line | 18 | 15 | 21 | 21 | 9 |

**What it shows.** His days are too different from each other: his own usual curve misses by
12–15 points of the day at every hour, no better than a plain line (worse for water). A day
with a sessione reaches 40 % by 13:00, a day without 47 %: the day's shape depends on what
is in it, not on the clock. So: **no learnt curve**; a signal is drawn by the hour and
projected from the previsti (and, from step 5, from «what is next»), and it is **judged by
the hour only where a rule already predicts** — water today. The pasto stays judged by its
share (FD-55), the day at its end (FD-34). A new judgement by the hour comes only with a
replay that shows it predicts.

*Corrected 29 Nov, the same day:* the first count read a riga's kcal as the whole amount;
it is per 100 (the app: `core/food/totals.ts`, × quantity ÷ 100). The kcal rows above are
the recount; the conclusion did not change. Found while drawing his 23 Nov for the picture.

## 6. Conflicts — older words against newer
| # | Older | Newer | Proposed |
|---|---|---|---|
| C1 | BD-40, MOD-54: «one reading a day, typed once» | Q-84 (a): several readings, each at its hour | BD-40 and MOD-54 rewritten; «never summed» stays |
| C2 | BD-43: a tragitto «adds neither steps nor kcal» | W-20: «i tragitti aggiungono informazioni su come quei passi sono stati compiuti»; Q-84 (a) | BD-43 rewritten: it details; alone on a day with no reading (R3, R6) |
| C3 | reframe §12, ACT-19: a tap adds a «quanto» of steps (quanta are summed) | Q-84 (a): readings, never summed | the quanta go; ACT-19 becomes «a reading at its hour» |
| C4 | the review's §5: «expected by each hour, from your usual days» (Claude's) | his export (§5 above) | dropped |
| C5 | MOD-01: a «signal» | the review's «count of the day» | one thing, one name (Q-89) |
| C6 | W-20: «la distribuzione durante la giornata… anche dei voti» | his export: 2 of 60 days have 3 placed parts of movement | the model holds it from day one; the voto says «non so» until the data is there (PRD-23) |
| C7 | the review's §6: a new reading «already filled with what the app expects by that hour» | his export: 6 readings with an hour | no prefill until 3 readings near that hour (MOD-51's rule) |

## 7. The five weakest points (critic pass)
1. **Movement stays empty until he types hours.** 6 of 50 readings have one. The model cannot
   fix that; step 3 must make a reading one tap from the dock, or the lane shows nothing.
2. **«Anche dei voti» is not delivered now.** No new judgement by the hour comes out of this
   step: his data does not carry one yet (§5, C6).
3. **Kcal spese by the hour is half assumption**: the base spread evenly over 24 h, the
   steps between two readings spread evenly between them. It must be drawn as an estimate.
4. **R5 understates a day when the phone stayed home** (1 Oct: 4 250 read, a 9 900-step run:
   the true day is likely near their sum). The larger of the two is the most that is known.
5. **Six words of growth are new in the spec** (sum · reading · decay · rate · state, and
   «details»). They are for the model only; none reaches a screen.

## 8. Not counted (said, not guessed)
The spend by the hour and the balance by the hour (they need the app's energy engine: step
3 counts them with the real code before any rule is merged); caffeine in mg by the hour; the
serie per muscle by week; whether his 20 same-day readings with no hour were whole days.
