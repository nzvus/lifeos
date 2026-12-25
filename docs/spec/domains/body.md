# Body — domain rules (weight, energy, sleep, movement)

Status: **draft 2026-11-06, phase 2b** (PRD-40). Only body rules, formulas, thresholds; the
horizontal is cited (MOD-10/12 entry and confidence, MOD-40…44, MOD-54/55, PAT-51/55). IDs `BD-nn`.
Sources: ledger IDs, phase 1 answers (`n10`, `x05`: `audit-2026-11/needs.md`), `v2/engines.md`,
dossiers, ADRs. «Today» = `src`, read 6 Nov. Ledger fold: `audit-2026-11/fold-body.md`.

## 1. Weight
- **BD-01** One estimator for every screen: the E4 Kalman filter, state [W, c, cT, k], daily step
  W += (weighed + k·estimated − c·B − cT·T − S) / ρ. ρ asymmetric: fat 9 440, lean 1 820 kcal/kg,
  fat share = FM / (FM + 10.4) (Forbes 1987, Hall 2008), never a flat 7 700. Scale noise 0.6 kg,
  variance × 2 for water that lasts days. Outputs W ± σ and E ± σ, used directly. [BODY-03,
  BODY-12, E4] — Today: partial: `engines/body/filter.ts` feeds targets and Energy; the weight
  chart smooths on its own (`features/progress/tracker.ts` `smoothWeight`): a second estimator.
- **BD-02** A weigh-in is never corrected, it gets a reliability: standard (fasted, after the
  toilet, known hour) 1 · unknown 0.75 · each clue multiplies: after food > 100 kcal 0.5, after
  training 0.6, from 12:00 0.7, before the toilet 0.85, yesterday's carbs ±30 % of the 14-day
  mean 0.8, salt +30 % 0.85, night < 6 h 0.9 · floor 0.25 · implausible jump 0.02. Clues shown
  in words (MOD-53). [BODY-22, ADR-0027, ADR-0031] — Today: partial: `weigh-in.ts`; the filter's
  run (`core/energy/week.ts`) passes only what was said, the hour and «implausible».
- **BD-03** Weighing score parts (MOD-43): `reliable` (BD-02); `pace` = actual kg/week against the
  goal's, 1 from 0.8 × needed up to 1 % of W a week (Helms 2014), 0 at 0.5 % outside; a goal
  within 0.3 kg = keep ±0.25 %/week; `consistency` = plausible weigh-ins in the last 7 days, 5 =
  full (Zheng 2015: often is better; the count of 5 and BD-02's clues are the app's, said
  «dell'app*», W-162). The scale's number is never judged. [BODY-22] — Today: built (`weighing.ts`).
- **BD-04** Intake certainty per day, for the filter: closed complete ±10 % weighed, ±30 %
  estimates · closed partial: at least what was logged, else the neighbours, ±30 % · not closed:
  logged ≥ 60 % of the day's prior → as complete + 10 %, else as partial · unlogged: mean of the
  trusted days within ±7, ±35 % · not closed whole but **said roughly**: BD-46. [ADR-0041, ADR-0042, E4]
  — Today: built (`filter.ts`).
- **BD-05** k (estimated food): prior 1.15 ± 0.15; learnt only while estimates ≤ 50 % of logged
  kcal, else k = 1 and estimates only widen σ. If k settles outside 0.9–1.4: one advice (MOD-52)
  «le tue stime sono corte: aggiungi ~X %». [ADR-0042, BODY-18 F] — Today: partial: k learnt;
  the advice not built.
- **BD-06** Only done entries feed the filter and the calibration; planned ones never. [BODY-15]
  — Today: built (`core/energy/read.ts` reads done entries only).

## 2. Expenditure: the priors (E4a)
- **BD-10** BMR: Mifflin-St Jeor; Katch-McArdle (370 + 21.6 × lean kg) when a body fat % is
  measured (BD-70). [BODY-03, BODY-16, Frankenfield 2005] — Today: partial: `bmr()` has both;
  the day's pipeline never passes a measured % (`core/energy/day.ts` `DayBody`).
- **BD-11** Everyday factor × BMR by hours on feet (BD-42), walking excluded: 2 h 1.15–1.25 ·
  5 h 1.20–1.32 · 8 h 1.27–1.42, linear between, flat outside (FAO/WHO 2004 bands without
  walking; Levine NEAT). [BODY-19, ADR-0051] — Today: built (`everyday.ts`).
- **BD-12** Food's thermic effect 8–12 % of the day's intake, a share **inside** the everyday part
  («Digerire», di cui), never added on top. [BODY-20, ADR-0021, E4a] — Today: built; open defect
  (BODY-30): on a big-intake day the carve-out makes «La giornata» read «+ 0 kcal».
- **BD-13** A gym session, set by set, net of 1 MET: work time measured, else reps × 4 s; MET on
  work time by class (lower compound 6, upper 5, isolation 3.5–4, core 3.8) × intensity (load ÷
  e1RM against 0.75, clamped 0.6–1.3; RIR/Epley without e1RM); rests 1.5–2 MET; floor 3.5 MET
  over the session's minutes (Compendium 02054, Herrmann 2024); EPOC + 5–15 %; next-day tail
  3–5 % of BMR, halved for repeated work. Tonnage is a check.
- **BD-14** The row shows the session's
  own cost; the day counts training × 0.75 (Careau 2021), cT learns the rest. [BODY-04, BODY-14,
  BODY-20] — Today: built (`expenditure/training.ts`, `core/energy/day.ts`).
- **BD-15** Runs and walks with a distance: ACSM (±10 %), running from 134 m/min; other cardio:
  MET band × minutes (moderate 4–7). [energy-day slice 3] — Today: built (`acsm.ts`, `classes.ts`).
- **BD-16** A planned session enters only «a fine giornata»: his median length (else 60 min) ×
  3.5–5 MET, said «prevista»; it leaves when the day ends undone. [BODY-02] — Today: built.

## 3. Expenditure: learnt, calibrated, shown
- **BD-20** The expenditure is the filter's E ± σ (BD-01): learnt from intake and weight,
  automatic, nothing to accept, no stored factor; reversible: computed on read, the week (BD-30)
  remade by «Ricalcola la settimana» and, automatically, when a past day's food or a weigh-in
  changes. [BODY-13, BODY-30, c07, MOD-54] — Today: partial: the automatic stale remake not built.
- **BD-21** Priors of the factors: c 1 ± 0.12 (drift 0.015²/7 a day), cT 1 ± 0.25 (no drift),
  k as BD-05. Window: the 56 days before Monday; the week's E = mean of the filter's last 7 days.
  [E4, targets §9] — Today: built (`week.ts`).
- **BD-22** Calibration t of a day = the week's learnt E ÷ the same week's priors, used only
  within 0.6–1.6 (else the plain priors); every piece × t, so the pieces still add up; the ± is
  E's σ share; «tarato sulle tue pesate (× 0,99)». [BODY-30] — Today: built (`burn.ts` `tuneOf`).
- **BD-23** One number first, the width only when opened (PRD-19, PRD-20): the day «≈ 2.740 kcal»,
  a row «≈ 310 kcal»; the ± and the pieces in its «Perché?» (PAT-51). Without a learnt week: the
  priors' midpoint «≈ N kcal · dalla formula», the range only when opened, never narrower than
  ±15 % (O'Driscoll 2020). [n05, BODY-30, BODY-26; BODY-02 «ranges everywhere» superseded]
  — Today: partial: the fold head shows «± 280» (`oggi/day-page.tsx:684`); without a week, ranges.
- **BD-24** The pieces of a day: Base · La day (h in feet) · Steps · Training (× 0,75)
  · Digest, adding up to the total within 1 kcal. Progress → Energy: learnt E ± σ beside the
  sum of priors and the gap; c, cT, k with σ; any day's pieces by a day picker. [BODY-02, E4a,
  targets §10] — Today: partial: week means and gap built; the day picker not.
- **BD-25** Coverage (PAT-55): under 14 days of weigh-ins and food «stima dalla formula (pochi
  dati): si affina con le pesate»; no weigh-in in 7 days: «l'andamento è vecchio». [targets §6]
  — Today: partial: only the goal row says «nessuna pesata negli ultimi 7 giorni».

## 4. Energy of the day and the week's targets
- **BD-30** The week's energy is decided once (MOD-44), on the first open of a day in it:
  kcal = E − deficit; deficit = the goal's pace × ρ(W) ÷ 7, ≤ 500 kcal in a recomposition
  (Murphy & Koehler 2022); never under BMR. Protein, fat and the rest are food's (MOD-42).
  [targets §9, BODY-26] — Today: built (`week.ts`, `core/day/targets.ts`).
- **BD-31** **The food follows the day** (his W-193, Q-525 (a), 13 Dec; it replaces «targets do not
  follow the day», energy-day §9.3): the week keeps its kcal (the goal's pace); its days share them
  by what each holds — a day with a session, planned or done, gets its cost (BD-13, a planned
  as BD-16), the others less; protein the same every day; moving the session moves the food.
  [W-193, Q-525 (a); energy-day §9.3 replaced] — Today: built (`core/day/targets.ts` `shareWeek`,
  `core/energy/costs.ts` `weekCostsReader`): a day's cost is its sessions' counted cost (× 0.75), a
  planned one from today on at BD-16's band, one left undone on a past day 0; the goal sets the week
  (FD-21), the days share it; a goal's kind chosen on a screen: step 8 (W-196).
- **BD-32** The day's line, live: «Speso finora» is the spend's level at this minute from the
  signals' engine (MOD-65 «by rate»): a session, a span on foot and the steps between two
  readings where they happened, the rest of the day's total with the clock from the day's
  start; «a fine giornata» = the whole day + previste (BD-16); a past day: its total. WHEN the
  day ends THEN «finora» equals the day's total. [BODY-02; MOD-65] — Today: built
  (`features/day/burn.ts` `daySpend`, `core/energy/hours.ts`).

## 5. Inputs: steps, hours on feet, trips
- **BD-40** Steps are **readings** of the phone's count, each at its hour, confidence 1; several
  a day. The day's total is the last reading; the step between two readings is the increment
  (MOD-65 «by reading»). Readings are never summed. A reading with no hour is the day's closing
  total and is not placed in time; its hour is never guessed. WHEN the spans on foot of the day
  (BD-43) hold more steps than the last reading THEN the day's total is theirs (Q-90 (a): 3 of
  his 50 days, +75, +395, +5 650). No reading and no span → no steps piece (hours on feet and
  the learnt E carry the day); never a guess from a level, never an assumed baseline (PRD-22).
  **A period reads a day by its last reading by the hour** (or the closing one, with no hour,
  when it holds more), never the largest of the day — so a count typed again lower corrects
  the taps before it.
  **A day a device counted** is one entry: its count and, in one value, the steps of each hour from
  the person's day start and the moment it knows up to; steps whose minutes are lost are in the
  count, never at a guessed hour; WHEN those minutes come later THEN each step is counted once, on
  the day of its hour. WHEN the user typed too THEN a count with no hour is the day's
  total, alone, where the typed ones by themselves read it (it holds more than the last typed at an
  hour); one with an hour sets the count at that moment and the device's later hours go on
  from it. WHEN the user corrects the device's count THEN the correction is a reading of their own
  beside it, now, or with no hour on another day (the day's last minute, where a reading typed at
  an hour holds as much); a typed count with no hour already there is changed instead; the device's
  row goes on (W-256, 23 Dec).
  [BODY-32, n10, c06, BODY-01; Q-84 (a), 29 Nov; count-of-day `tables.md` §4 R1, R2, R5]
  — Today: built — every reading of the day is read (`core/energy/day.ts` `daySteps`); a
  period's readers take the last by hour (`core/engines/signals` `totalByDay`: Progress,
  Goals, Links, the tracker); a count at an hour is a reading of its own, one with no
  hour replaces the day's closing one (`core/entries` `readingOf`); a device's day by
  `core/band/which.ts` `stepsRead`, a correction by `core/entries/beside.ts`. Its hours reach its own
  row in Oggi (`core/band/opened.ts` `openedSteps`: only with the count they make, never beside a
  typed one), off (`BAND_SHOWN`), drawn by nothing yet.
  **His usual steps beyond the spans** (W-172, Q-478 (a), 12 Dec; the one exception to «never an assumed baseline»: the
  rate is his, learnt): WHEN a day has spans on foot and no reading at or after the last one's end THEN the total adds
  his own rate by the hour awake × the hours from waking to that end, marked «≈»; a reading after the spans wins. The
  rate: on each earlier day read (15) with a reading within 2 h after its last span, (reading − the spans before it) ÷ the
  hours from waking; the median of 3 days or more, held inside 156–625 an hour (2 500–10 000 over 16 h, Tudor-Locke &
  Bassett 2004); fewer days, no estimate. Priced as the incidental steps (BD-41). Built: `day.ts` `offSpanRate`.
- **BD-41** Steps priced by cadence, net of 1 MET by body mass: without minute counts 30 % in walks
  (≥ 100 steps/min, 3.0–3.8 MET), the rest incidental (2.0–2.5 MET). First subtract the steps of
  runs and walks priced by distance (run 165/min; walk metres ÷ (0.415 × height)). [E4a,
  Tudor-Locke 2018, ADR-0030] — Today: built (`day.ts`, `everyday.ts`).
- **BD-42** Hours on feet: a number 0–16, step 0.5, on the day. Unsaid → an old level read as
  hours (seduto 2 · misto 5 · in feet 8) → his median of the 14 days before (estimate 0.6) → 3 h
  (assumed 0.3); both marked «stima» until touched. Words only read the number: < 2 «quasi
  sempre seduto» · 2–4 «per lo più seduto» · 4–6 «metà e metà» · 6–8 «molto in piedi» · 8–10 «in
  piedi quasi tutto il giorno» · 10+ «lavoro fisico». [BODY-02, BODY-19, ADR-0051] — Today: built
  (`feet.ts`).
- **BD-43** A trip is a shortcut and a **span**: one tap logs a repeated trip (MOD-14,
  PAT-60), from – to, by what means, with its part on foot. Its steps on foot (metres ÷ 0,415 ×
  height; a run 165 a minute, BD-41) **detail** the readings around it: placed in its span,
  never added to them; two spans on foot that overlap count once, the longer. On a day with
  no reading they count alone. The energy prices its part on foot by distance and time (BD-15)
  inside the day's «Passi» piece (BD-24) and takes those steps out of the reading first
  (BD-41), as for a run in a session; a walk or a run takes the trip's own minutes, a trip
  that also rides takes its part on foot at 80 m a minute (the usual walking pace, Bohannon &
  Andrews 2011). [BODY-27, BODY-01, BODY-31, x05; his W-20, Q-84 (a), 29 Nov; count-of-day
  `tables.md` §4 R3, R4, R6, R8] — Today: built for the energy (`core/energy/day.ts`
  `daySteps`) and for its add: a route's row in the «+» panel logs it in place (ACT-18,
  `aggiungi/rank-actions.ts` `tripNow`, `core/movement` `tripEnd`); a new route is still
  made on an old page (step 5, his W-26).
- **BD-44** **The band** enters from the file Gadgetbridge exports (Q-624 (a)): the day's steps
  (BD-40), the night with its minutes awake, deep, light and REM, the body's day (pulse, stress,
  blood oxygen), at most 14 rows a day with one sleep, 2 more for each other one. A sleep begun, not ended and with no
  minute in any phase is none. Read again, nothing doubles; an older file undoes
  nothing; a row the user binned stays binned, and restored it takes what the band has said since.
  A piece binned as its night was joined is the plan's, not the user's. WHEN a night is both typed and the band's THEN with
  both ends within 30 minutes the band's times are read with the user's «Qualità», else the typed
  night, and the two are said to differ until one is binned; both stay stored (Q-657 (a), 23 Dec).
  A nap typed near the night is not compared. WHEN the user corrects the band's night THEN the
  correction stays on its row, theirs from then on: beside it, one under 30 minutes would lose to
  the band's times; a time said again at its own minute is no correction. WHEN the bed alone was
  corrected THEN it stays theirs and the waking still comes from the band. A night read whole over
  its pieces keeps one row, with the «Qualità» said on another.
  Health Connect waits for a second source. [BODY-32, BODY-28, W-233] — Today: the reader, the rule
  and the verb built (`core/band`); the phone app's page reads the file on opening and on return, at
  most once an hour, and sends only what is new (`features/band`), on since the user's yes of 23
  Dec (`BAND_WRITES`); no screen marks a night that differs. `/oggi/<day>?apri=steps|sleep` opens
  that row, the address of the Smartband row's tiles in Impostazioni (`features/band/door.ts`). A
  night's phases are handed to its row (`openedNight`; what the band gives no phase for is said
  apart), drawn by nothing yet. The body's day is written and on no screen (`core/band/shown.ts`)
  until its picture is seen (Q-662): built, right after the night, among the untimed with no night
  (Q-660 (a), `features/day/band-row.ts`). `scripts/band/rows.ts` counts the band's rows and takes
  them all to the bin; `past.ts` beside it counts the days Mi Fitness holds from before, writes them by hand once (none yet, Q-684), a day the user typed left whole, and takes them out by their mark.
- **BD-45** **Movimento by the hour** (OBJ-48) is a state read by the signals' engine (MOD-65):
  **in moto** inside a span (a session, a trip); between two placed readings **fermo**
  when the steps made outside the spans are under 5 000 ÷ 16 an hour (the sedentary line of
  5 000 a day over 16 waking hours; Tudor-Locke & Bassett 2004), else in moto; where nothing
  was read, **non so** — never a guess (PRD-22). WHEN the day has under three placed readings
  or spans THEN nothing is read from their distribution (MOD-65). — Today: built
  (`core/engines/signals` `motionSpans`, `core/energy/hours.ts`); drawn nowhere yet (step 7).

- **BD-46** **A day's food said whole or roughly** (W-266; the user, 24 Dec: «due range configurabili
  su un'unica tile, di quelle con le barre», «i testi non mi piacciono», of three drawings this one):
  at the foot of Oggi's timeline, today or a day gone, the day's own bar goes on where the log stops,
  between two handles, its number over it, a tick beside it; no word. Untouched, the tick says all is
  logged (the day closed whole, MOD-44). Pulled, it says what was eaten in the WHOLE day as a range,
  what is logged included. Lit on a range, a tap opens the bar to be changed and writes nothing: that
  range holds till another, or «all logged», is said; lit on «all logged», it opens the day. The toast
  has «Annulla», after a lost answer too (ADR-0070); while it saves the tick waits; what was pulled
  and not said is kept for its day till the app is shut. WHEN a finger goes sideways THEN the
  nearest end follows it, by 100; at one place the way it goes picks the end; a tap brings the
  nearest end there, a press on an end holds it where it is; up and down is the page's; it never
  slides a row nor turns the day. The bar ends at 8 000 kcal, further for a day near it, 20 000 at
  most. The range is stored as pulled, a decision (MOD-44), never an entry, never macros; a low end
  never pulled is not stored: it is what is logged, read each time. WHEN food is logged after it
  THEN its low end moves up to the log and its high end stays, unless the log passes that too. The
  filter takes its middle, ± half its width, 30 % at least, so two ends close together are never
  surer than a logged day; it is not among the trusted days, its food is not judged («obiettivi»,
  «proteine»: MOD-43) unless that would score the day better than closed whole on its log: the lower
  of the two; it is in no other day's 7-day mean of the limits, and nothing is taken off the day
  after (study R-35). It is learnt as any day, on the Monday after. The day's card, the band and
  Andamento read it too, with nothing logged as well: the range with «≈», the balance (to the
  hundred) and the period's mean from its middle; macros and micros stay the log's. The week's
  targets read no day's food (BD-30, BD-31): no day pays for a feast. WHEN a day is closed
  whole THEN that alone is read. A day an older version closed «in part» keeps its meaning (BD-04)
  and is drawn open; a range said on it is read instead. — Today: built (`core/engines/body/rough.ts`,
  `core/day/rough.ts`, kit `DayTotal`, `features/day/SayDay.tsx`); how the calendar draws such a day:
  not built.

## 6. Sleep
- **BD-50** A night from pieces: pieces with 0 < length ≤ 14 h; overlaps merge (union); pieces
  join while the gap ≤ **G = 2 h**; a period has bed, wake, TST = Σ asleep, WASO = gaps,
  awakenings = their count. The stored kind (sleep / nap) never decides counting. [BODY-29,
  sleep §5] — Today: built (`core/engines/sleep/periods.ts`).
- **BD-51** Attribution: a period belongs to the **calendar date of its wake** (not the 04:00
  logical day); the longest TST of the date is «la notte», the others are naps; 24-h sleep = all
  of it (Jackson 2014). [BODY-29, sleep §5.3] — Today: built.
- **BD-52** The sheet places by instants: «Sveglia» = the latest instant at that clock time not
  after now within (D−1 04:00, D+1 04:00] (a past page: its own date); «A letto» the latest
  before it (< 24 h); a live line «Notte tra giovedì 29 e venerdì 30 · 3 h 30»; on joining
  «Aggiunto alla notte: in tutto …» with Annulla. [BODY-29, sleep §5.0, §6] — Today: partial:
  placing and the line built; the day chip per time and the joining toast not.
- **BD-53** Sleep score (registry `sleep` v2): duration 35 (25–50) = band(24-h h, 7–9, tolerance
  2 h) · regularity 35 (locked ≥ 30) = mean gap of bed and wake from the 7 main sleeps before,
  1 within 30 min, 0 at 2 h, needs 3 nights · continuity 10 (0–20) = WASO, 1 at ≤ 20 min, 0 at
  60, null for one piece with nothing typed · feel 20 = quality and the morning energy. Need
  7–9 h fixed (Hirshkowitz 2015; Windred 2024; Ohayon 2017). [BODY-29, BODY-24, BODY-07]
  — Today: built (`sleep.ts`, `judgements/registry.ts`).
- **BD-54** Naps are described, not scored: ≤ 30 min before 16:00 «breve, buon orario»; 30–60 min
  «possibile intontimento al risveglio»; ≥ 60 min «lungo» with the evidence's caveat; ending after
  17:00 «tardi: può spostare l'ora di dormire». [sleep §5.6] — Today: not built.
- **BD-55** Every reader uses the period: weigh-in «hours slept» = main TST; water's wake and bed;
  Today's countdown bed; the tracker's 24-h bars with naps lighter, «sotto le 7 h», «notti
  spezzate». Quality = the last piece's, else the mean of those said. [sleep §5.7] — Today:
  partial: readers built (`sleepOfDay`, `nightOf`); stacked naps, «notti spezzate» not.
- **BD-56** Awakenings typed on a one-piece night (count, minutes), optional. [sleep §4] — Today:
  not built.
- **BD-57** Sleep stays out of the expenditure (falsely precise). [BODY-24, ADR-0031]
  — Today: built.

## 7. Water and weather
- **BD-60** Water need: EFSA total water 2.5 l (men) / 2.0 l (women), ≈ 20 % from food; + sweat
  per session 0.5 / 1 / 1.5 l/h by intensity, + 0.05 l/h per °C apparent over 20 (0.5–2 l/h);
  + 0.05 l per °C of the day's highest apparent over 25; habitual caffeine counts as fluid; after
  weighed training replace 1.25–1.5 × the loss (ACSM 2007). Advice with its reason. [BODY-05,
  E10] — Today: built (`core/engines/hydration`).
- **BD-61** Weather: Open-Meteo hourly for his city, read live (one-hour cache), as context only
  (water's heat margin, the night's temperature beside sleep: MOD-53); never stored as entries.
  [BODY-06, E11, x11] — Today: built (Today's card).

## 8. Measurements
- **BD-70** Measurements (body fat %, waist, hip, neck, abdomen) on a weigh-in or alone. A
  measured body fat % replaces Deurenberg's estimate in BMR (BD-10) and in ρ's fat share.
  [BODY-16, ADR-0027] — Today: partial: fields exist; `week.ts` always estimates.
- **BD-71** Indices only as screening, in words, only when their inputs exist: BMI with the WHO
  bands («sovrastima chi ha muscoli»), waist ÷ height (0.5 line), FFMI with a body fat %, US Navy
  body fat from waist + neck. Built when measurements are logged (PRD-02). [BODY-16, BODY-22]
  — Today: not built in v2.

## 9. Correlations
- **BD-80** Only the six default pairs: sleep h → morning energy; sleep h → mood; steps → the next
  night's sleep; training minutes → the next night's sleep; training → the next day's energy;
  stress → the next night's sleep. Spearman ρ, bootstrap 95 % interval, «potrebbe essere caso»
  when it crosses 0, never advice; shown after ≥ 3 months of data and ≥ 21 paired days.
  [MOD-55, E8, BODY-10] — Today: partial: 90 days, n ≥ 21 (`progress/links.ts`); no 3-month gate.

## 10. Not done
- Steps by covered windows, a vertical movement layer, trips priced by speed or turned into steps,
  the incidental baseline, the > 30 % check, routing services, Maps distances, Timeline import
  (x05, c06: the learnt expenditure absorbs constant errors; routes only as a shortcut).
- A recovery score, measured readiness, chosen correlations, a learnt sleep need, SRI, a personal
  caffeine half-life (x08: months of complete daily data first).
- Weather stored as entries (x11). Check-in moments (PRD-02).
  A factor accepted by hand, `energy_corrections` (BODY-18, 21, 25: superseded by BD-20/22).
