# Water, thirst and satiety through the day (study, 25 Dec 2026)

W-72 (3)–(5), with W-154's water, W-141 M8 and MOD-65. Nothing built. No value or count of the user's is in this
file. «Read» = opened at its source by the lead; «reader» = opened by a research agent, abstract or full text.

**Not covered.** The reader for the watch, the cooking yields, cold weather and caffeine's own error was stopped
by a safety filter before it wrote; its part was not redone. What is said on those below comes from the other two
readings or from this repo, and says so.

## 1. Water: the code today (origin/main 0716d517)

| Spec says built | The code | True |
|---|---|---|
| FD-70, BD-60: + 0.05 l per °C of the day's highest apparent over 25 | `packages/app/src/day/water.ts:155` passes `maxApparentC: null`; Oggi reads the weather for its card only | not wired |
| FD-70: sweat by intensity | the field exists; a session that names none is `moderate`, 1.0 l/h | half |
| FD-70: sweat by apparent temperature | `apparentC: null` for every session | not wired |
| FD-71: drinks + food water | `foodWaterL` never passed: `dailyNeed` takes away a fixed 20 % of the base (0.5 l men, 0.4 women) | not wired |
| FD-71: weighed before and after | `afterTraining` has no caller but its test | not wired |
| FD-72: 30 of 100 on 1.25 × the sweat drunk within 2 h | built, on the 1.0 l/h above | built, the source is misread (below) |

The food side is ready but unread: a food can hold `water` per 100 g, `applyPreps` moves it with the weight
(`core/food/states.ts:470`). No `water` is in a line's snapshot, so it is read from the catalogue. «In umido» has no
yield, so what a stew or a porridge takes up is not counted unless logged as a line.

**What the sources say of the numbers.**
- EFSA 2010: 2.5 / 2.0 l is an *adequate intake* of total water, from observed intakes and urine, for moderate
  weather and activity (PAL 1.6); no one's measured need. Food «normally» 20–30 % (reader). Below, the app's 20 % is its low end.
- Yamada 2022 (read; 5 604 people, labelled water): body, activity and weather explain 47.1 % of the turnover.
  So the need is a band. The reader's rough band is ± 1.1 l; it borrows another sample's spread.
- Heat: Yamada's curve gives + 74 ml per °C at 25 and + 92 at 30, on the *mean* temperature. The app's + 50 on the
  day's highest is the right size, not a measured rule.
- Lifting: 0.69 ± 0.18 l/h (read; 8 men, 1985, the only measure found). The app's 1.0 is about 1.5 times that.
- The need stays an estimate: said as «about», with its range.
- After training: 100–150 % of the loss matters with under 4 h to recover; over 12 h, food and drink as you like
  restore it (NATA 2017, read). The 2 h window fits two sessions in a day, not one.
- Water in food: no measured «absorption factor» was found by either reading. It counts whole, only later.

### The mend (small, its own item, no migration)
**One sum against one need:** drunk + water in food, against the *total* need (2.5 / 2.0 l + training), both shown. Not
a smaller drinks target: that would fall at each meal of an open day, and reach numbers too low to advise.
1. `readWaterWeek` brings the eaten lines and their foods' `water`; per line: grams eaten × water after its preps, the
   marca's value else its food's. A drink inside a meal counts here, once.
2. Food's water so far = the larger of that sum and today's fixed share × the part of the waking day gone. So a day
   with no meals logged reads as it does today, and a day half logged is never worse.
3. A gym session with no intensity: 0.7 l/h, the one measure found, not 1.0; other sessions keep theirs. (`SWEAT_RANGE.min`
   0.5 and its test stay.)
4. The voto's `afterTraining` goes: the total need already holds the sweat, and the 2 h race has no source for one session a
   day; its 30 points go to the other two by their weights. Kept only if another session starts within 4 h.
5. FD-70, FD-71, FD-72, BD-60 say «partial» until each is seen.

Later, before the warm months: `maxApparentC` from the weather Oggi already asks for (the device's worker has none:
its own slice). Food's water, (3) and (4) all change past voti, and the gauge gains a part: the user's word and a picture first.
Judged by: one day added by hand equals the box; the server's and the device's box equal; a day with no meals reads the same share
at bedtime as today's; the reads' ceiling (Oggi already reads the week's lines, the device's worker does not).

## 2. Dehydration or thirst through time

**Evidence.** A drink is taken up predictably (half in 11–13 min, all in 75–120; Péronnet 2012, reader). The urine that
follows is not: the same test repeated on the same people agrees at ICC 0.11–0.31 (2026, reader), and a day's urine
moves 23 % from day to day in one person (EHRS, reader). No model of thirst or hydration from logs, tried on free-living
people, was found. Thirst starts near + 2 % of plasma concentration, about 2 % of body mass (Kenefick 2018, reader).

**The error against the signal** (a body of 70 kg as the example; the reader's budget; its drink and food terms are assumptions):

| | 95 % | of body mass |
|---|---|---|
| a day's balance, urine known for the person | ± 1.0 l | 1.4 % |
| the same, urine not known | ± 1.8 l | 2.6 % |
| what matters | 0.7–1.4 l | 1–2 % |
| a session, a fixed rate | ± 0.6 l an hour | 0.9 % |
| a session, weighed before and after | ± 0.1–0.2 l (computed, not measured) | 0.2 % |

A small lack (1 %) cannot be seen; a large one (2 %) only if the person's urine were known, and it is not logged. The urine also
answers to what is drunk, and errors add up from day to day. By the hour no error is published.

**The opposite claim holds.** Healthy adults at rest in mild weather regulate well (Valtin 2002); drinking to thirst is the safest
rule in long exercise, since the danger there is drinking too much (consensus 2015). Mild lack does cost a little: − 0.14
on thinking tests at ≤ 2 % (33 studies; the interval touches 0) (reader).

**Verdict: no dehydration curve.** Kept: drunk + food against a need said as a band, and the weighing.

## 3. The one real check: weighing round a session

Sweat = kg before − kg after + litres drunk between − litres of urine. Same scale (0.1 kg), dry, same clothes. Within
one person the rate repeats at 5–7 % in the lab (Baker 2017, reader), so three to five sessions give a personal rate, which
replaces 0.7 l/h. Smallest form: two numbers and «drunk between» on the session. `afterTraining` is there. Sweat left
in clothes hides 8–10 % of it.

## 4. Satiety through time

**Evidence.** No model from a meal's composition to one person's fullness by the hour was found validated: the
nearest need hormones from blood (Krishnan 2016) or were never set against ratings (2024 simulator) (reader).
- The rating itself moves: the same meal twice, 14–19 mm apart on a 5 h mean, 32–64 on a peak, out of 100 (Raben 1995,
  read), against about 10 mm for a high-protein meal (Kohanmoo 2020, reader).
- It foretells little: r ≤ 0.26 with what is eaten next (Sadoul 2014, read).
- A curve would need about 20 constants; the reader found a human number for 6, none tried together.

| Input the user named | What is known | In a curve |
|---|---|---|
| food | per kcal: weight r 0.66, water 0.64, fibre 0.46, protein 0.37, fat − 0.43 (Holt 1995, read; 38 foods, 2 h) | an order between meals, no hours |
| water in food | soup against the same food dry: a quarter less eaten next (Rolls 1999, read) | the same |
| water drunk | mixed: beside food nothing (Rolls 1999, read); 350 ml after a shake, more fullness, most of the volume gone in 35 min (Camps 2018); half a litre before a meal, 13 % and 23 % less eaten (Davy 2008, Corney 2016) (reader) | short, not a dose rule |
| training | hunger down during hard work, back in 30–60 min; weights less clear (Dorling 2018, reader) | none |
| caffeine | no reliable effect (Schubert 2017, read, and 5 trials, reader) | none |
| sleep | short sleep: about + 385 kcal a day (Al Khatib 2017, reader) | a day's fact, not a curve |

**The opposite claim:** no paper says outright that a personal model cannot exist. People do differ in a stable way (Cheon & Mattes
2024), so one could be learnt from the person's own ratings: 4 to 7 days a meal, if rated all through; 17 to 54 if
rated once (reader's arithmetic).

**Verdict: no curve.** A plain hint on a meal: «holds longer than …», same kcal, with its reason. FD-51's satiety part reads
protein and fibre and leaves out the two strongest in the study it cites, weight and water. The food's water makes them
readable: grams per kcal joins the part. It moves meals' voti, so the user sees the before and after first.

## 5. The watch and the weather

- **Sweat:** two running watches miss by 151 and 218 ml on a mean loss of 659 (Carrier 2026, reader); nothing for lifting.
- **Hunger from a wrist:** one study, 5 people seated in a lab (reader). Nothing to use.
- **What the band already gives lifeos:** steps by hour, the night's phases, a day's pulse, stress and oxygen. They are signals
  of their own (counted), good beside water and meals; none is an input to thirst or satiety.
- **Weather:** the heat term of §1, one number a day. Session heat only for a session outdoors: the city's air is not the gym's.
- **Not known** (the reader stopped): the pulse as a sign of dehydration, cold and appetite, wrist pulse while lifting.

## 6. One shape for every signal

MOD-65 has the engine: parts, a way to grow, a frame. What it lacks is **how sure**. One word more in a signal's
declaration, and the drawing follows from it:

| Sure | Signals | Drawn |
|---|---|---|
| counted | kcal eaten, water (drunk, food), steps, cost | a line |
| modelled, low and high | caffeine left, the water need, sweat by a rate | a band, no line inside, words «tra … e …» |
| said by the person | hunger, energy, mood | dots, never joined |
| not known | dehydration, satiety by the hour | not drawn |

- Engine: `decayAt` run at the two ends of the half-life; `dueByNow` at the two ends of the need.
  Water's line and its band hold the same thing: drunk + food against the total need. `caffeineLeft`
  (`core/food/compounds.ts:37`) is a second copy of `decayAt`: it goes.
- Caffeine breaks the rule today: one line from one half-life, 5 h. With 2 to 8 h (EFSA 2015, `dossiers/compounds.md`), 100 mg at 14:00
  leaves 4 to 44 mg at 23:30, not «27» (computed). The repo holds three ranges: 2–8 h there, 2–10 h in `compounds.ts:6` with the same source
  (10 h: 52 mg, over the 50 mg line), 3/5/7 h in FD-61. Settled at the source when it is built; one range everywhere.
- The rule for words: a range or a comparison, its reason, never a state of the body («disidratato», «sazio al 70 %»)
  and never a promise by the hour.

## 7. Worth it or not, and the order

| | Verdict | Smallest form | When |
|---|---|---|---|
| food's water in the day | build | §1's mend | first after version one |
| caffeine as a band | build | `decayAt` twice, `DayHours` draws a band | with the steps hour by hour, on the next list |
| water's lane | build | `sumAt` + the due band, the same lane | with it |
| «holds longer» on a meal | plain hint | weight per kcal in FD-51's satiety | after the mend: it needs the water |
| weighing round a session | build | three numbers on a session | with the gym's save page |
| heat in the need | build | the forecast's highest, server then device | before the warm months |
| hunger asked by a tap | only if wanted | one tap before meals, dots | not before the user asks |
| dehydration by the hour, thirst | no | — | never from logs |
| satiety by the hour | no | — | unless their own ratings beat «time since the last meal» |
| water drunk, caffeine or training on satiety | no | — | — |

The readers' notes and search logs: `~/Syncthing/.fleet-carry/from-lifeos/signals/notes/` (hydration 45 searches, satiety 28).
