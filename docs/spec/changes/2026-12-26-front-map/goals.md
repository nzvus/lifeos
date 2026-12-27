# Goals: whose, and which wins (W-284 (2) and (3))

**State, 27 Dec:** studied on paper, nothing built, no look decided. Read in today's code (af7fee64); counts from the export of 20 Dec, no screen opened.

**In short**
- **The pick, way B:** a goal row says only what a person said, on a measure written as data. The healthy range, the usual and what follows from the main goal are worked out on read.
  One function puts them in order: the first gives the colour, the others stay in view.
- **A new area of life** is then two rows (a tracker, a goal), no code. Today it is code in six places, and the category cannot be new at all.
- **The calorie gap:** the app's own plan is judged wrong. In 10 of the 10 weeks with a losing pace, eating exactly the plan falls outside the green (a recomposition judged as a loss).
- **The gym:** the voto and the live colour already judge against one plan, by the user's answers of 10 Dec. The later sets that follow a low first one cost little: 0.8 points of 100
  at the median, 4.2 at most. Leave both; say on a touch how much came from the first set.

## What the code does today
1. **The row can hold any goal, the code cannot.** `goals.metric` is free JSON with `source`, `what`, `unit`, `per`, `days` (`core/goals/read.ts`). But a new source needs
   new code in six places: `GOAL_KINDS` and `LIMITS` (`goals/write.ts`), `GOAL_MEASURES` (`read/measures.ts`), `GoalProgress`, `FAM` and `HREF`
   (`features/progress/goal-rows.ts`), `goalTitle` (`features/progress/goals.ts`). The export of 20 Dec already holds two goals of other areas of life
   (books, savings): their measure is `unknown`, their row says «nessun dato». Two of the three cases on paper are there already.
2. **Whose a goal is, is not stored.** Some old rows say it in words, in `metric.given`; nothing reads it, `createGoalVerb` does not write it.
3. **Who wins is fixed in code, and not said.** Kcal: the day's own numbers, then the week's stored ones, whose weight goal's pace beats the deficit goal, then 0
   (`core/day/targets.ts` `targetsOn`, `dynamicTargets`). Per source, the goal started last (`inForce`). So a deficit goal typed beside a weight goal does nothing.
4. **A goal changed in the week moves the kcal only on the next Monday:** the pace is stored in the week's decision (`energy/ensure.ts`). Protein and fat goals move at once.
5. **A norm is not a goal:** sleep 7–9 h, caffeine 400 mg, salt, 10–20 sets are constants in several files; the usual is worked out apart.

## The calorie gap, faults found by reading (not seen on a screen)
**Mended 27 Dec, W-271 (1) and (2):** the first three and the recomposition; M5 is open. What follows is the code before it.
- **To gain weight gives «keep».** With no kind on the goal, `weekGoal` reads «lose»; `planPace` with a target above today's weight answers «reached», pace 0. The form writes no
  kind, so a goal to gain, made there, asks for maintenance. W-271 (1) removes it: its first test is this case.
- **The judge does not read the kind.** `goalOf` (`day-energy.ts`) guesses it from the sign of the deficit and gives a range to «cut» alone; `balanceTone` (kit `energy.ts`) returns ink
  with no range, so its own lines for gaining and keeping are never reached.
- **Two densities.** The plan's deficit uses the body's own density (`bodyDensity`, `energy/week.ts`), the range that judges it a flat 7,700 kcal per kg (`RHO`): the plan and its
  good zone can disagree.
- **The day is judged before it ends:** M5 in [four-questions.md](four-questions.md).

- **A recomposition is judged as a loss.** `goalOf` gives any deficit the range of losing, 0.5–1 % a week; `RATE_RANGES` plans a recomposition at 0.25–0.5 %. Counted: the plan's own
  deficit is under the range that judges it in 10 of the 10 weeks with a pace. W-271 (2) removes it, with the two densities.

## Three ways
| | A. Every reference a row | **B. The row says who said it, the rest is worked out (pick)** | C. Each Fact names its judge in code |
|---|---|---|---|
| Where it lives | norm, usual and derived copied into `goals`, with `whose` and a rank | `goals` holds typed ones only; the norm in the registry (MOD-41), usual and derived on read | the registry: goal, norm or usual, per type |
| Who wins | the rank on the row | one order, one function, for every measure | written per type |
| A new area | rows, but its norm must be copied too | two rows | code |
| Breaks | a norm has two homes: new evidence does not reach old rows; the usual moves daily, so it is written daily, against «computed on read» | the callers listed below | «a new area is a new row» |

**Why B:** it is the only one that keeps one truth per number and needs no code for a new area. It needs no migration: `goals.metric` is free JSON, and the old words
(`weight`, `steps`, `study`…) are read as names for a measure, so no stored row changes.

## Way B, whole
**The row** (`goals.metric`): `measure` (the read door's own request: types, field, count or sum or mean, a choice's word) · `window` (day, week, month; which weekdays) · `name`, `unit`,
`category` · `whose`: `mine` or `given`, with who gave it (a doctor, a contract) · `main`, on one row at most · `silence`: what an empty day says, «no» for a count, «not known» for the rest (DT-03).

**Whose, five answers to «against what»:**
| Whose | From | Stored? |
|---|---|---|
| today's own number | the day's decision (`day_targets`) | yes, as now |
| typed: mine, or given by someone | the goal row | yes |
| from the main goal | formulas on the main goal's kind (kcal, protein; then W-271 (5)) | no |
| the norm | the registry's band, with its source | no, code |
| the usual | the last weeks | no |

**Which wins:** the first of that table that exists gives the colour; the rest stay in view, each saying whose it is.
1. Two typed on the same measure and window: if both can be met, the tighter bound; if not, the one begun last, and the other says it is not in use. Same measure, other window: both hold.
2. Typed by hand on a measure beats what the main goal says of it. Today it is the reverse for the deficit (FD-21): the typed one does nothing and nobody says so.
   Weeks already stored keep their number (MOD-44). For the goals in force on 20 Dec both give 0: nothing moves.
3. Outside the norm's safe edge the colour stays the goal's, and a warning stands beside it. Where the engine has a floor (kcal never under the BMR, FD-20) the number stops there and says why.
4. The usual never gives the colour where a norm exists (MOD-43); alone, it says it is only the usual.
5. A goal changed today counts from today: its deficit is worked out on read from the week's stored spend and weight, not frozen till Monday.

**What can hold a goal:** whatever the read door answers with one number per window: a number field, a count, a time. Not a voto (it is a judgement already), nor a norm's own parts.
The form offers what is logged, not a list in code.

## Tried on three goals outside food and gym
| | Books a month | Savings a month | One yes or no a day |
|---|---|---|---|
| Today | the goal is stored, «nessun dato»; the type `reading` counts time and pages, not books finished | stored, «nessun dato»; `movement` has no amount the door can read | cannot be made: `GOAL_KINDS` has three words |
| Row 1, the tracker | «libro finito», no field | «messi da parte», a number, € | its name, no field |
| Row 2, the goal | count, month, at least n | sum, month, at least n | count, day, at least 1, weekdays if wanted; `silence`: no |
| Whose | mine | mine, or given | mine; «at most 0» for a thing to stop |
| Norm, usual | none; the usual after some months | none; the same | none; days kept of the last ones |
| Fits with no code? | **yes, after the one build** | **yes**, but its family can only be one of six, money is not there | **yes** as a count; a yes/no **field** no: the door reads numbers only |

**Read, not run:** the door takes a tracker's key as any other type (`request.ts`, `door.ts` `kinds.has`). The first test of the build is this table, on PGlite. The export holds no tracker.

**What stops a new area today**, all in the one build:
- **Goals:** the six places of point 1 above; `inForce` keeps one goal per word, so a day's and a week's goal on the steps push each other out.
- **The type «tracker» is away** since 29 Nov (Q-85 (a), it had no use): the goal's form must make one itself, or the type comes back.
- **The category is a closed list:** `USER_FAMILIES` six, `DOMAINS` eight. The user asks for «nuove categorie, sottocategorie, macrocategorie».
  Pick: a path of names on the row (`["Crescita", "Libri"]`), its colour one of those that exist; the eight domains stay as the built-in types' own. A table of categories, which is a migration,
  only when renaming or ordering them is asked.

## Worked case 1: the calorie gap
**Against whom:** the main goal, for the range; today's own number, if the user fixed the day, for the target. The gap's number never changes (W-271, Decided).
| Main goal | Range a week, % of weight (`pace.ts`) | For 75 kg, an example, kcal a day | Today |
|---|---|---|---|
| lose | −0.5 to −1.0 | −413 to −825 | judged so |
| recomposition, losing | −0.25 to −0.5 | −206 to −413 | judged as «lose»: its own plan is not green |
| recomposition, gaining | +0.05 to +0.15 | +41 to +124 | no colour |
| gain | +0.10 to +0.25 | +83 to +206 | no colour; from the form, «keep» |
| keep | ±0.25 (`weighing.ts` `KEEP_PCT`) | ±206 | no colour |

(kcal = % × 75 × 7,700 / 7; the build uses the body's own density, the plan's.) «Keep» needs no new number: the pesata's voto already allows ±0.25 %, and the kit's unused line says 200 kcal.

**How sure:** the range is often narrower than the doubt on the spend (±1 sigma of the week, 11 stored weeks): losing 3 of 11, keeping 3, recomposition 9, **gaining 11 of 11**. So one day cannot say
«right» or «wrong» for a gain. Pick: the colour only when the whole doubt falls on one side, else no judgement; the week's mean is the judge for gain and recomposition.
**When:** before the night the day is judged on eaten and planned against the spend expected at its end (FD-34), and never called wrong for what is not eaten yet (M5).
**Unsafe:** under the BMR, or faster than the range's `max`: the warning of rule 3.
**What it changes:** `weekGoal` (no kind: read from target against weight, not «lose»), `goalOf` (kind and range from `RATE_RANGES`, one density), `balanceTone` (three branches become one
range), `eatenStrip` and `balanceScale` (a window only for deficits). Judged by W-271's test: one day under each kind.

## Worked case 2: the gym's sets
**Corrected:** M7 said the live colour follows the lowered number. It does not. `setJudged` and `planAim` read the plan; only the number the keys start on is the forecast. So the user already settled it on
10 Dec: Q-428 (a) the colour stays on the plan, Q-429 (a) the next number starts on the forecast and the plan stays what judges. The master's leaning (live colour by the advice of now) would undo both.
**The user's question, answered:** no, following the lowered advice is not judged better than holding the first plan: every set is held to the plan made before.
**Is it unfair?** «progressione» is the **mean** of the sets' distance from the plan, not their sum: one low set of three, by 2 reps, costs nothing (−0.67, free down to −1); all three low by 2 cost a third of
its 30 points. Counted, today's proposal replayed, 420 exercises in 54 sessions:
| | Exercises that lose «progressione» | The voto of the session |
|---|---|---|
| Today, every set against the plan | 112, of which 91 after a low first set | as is |
| Later sets against the advice of then | 87 | up by 0.8 of 100 at the median, 2.5 at p90, 4.2 at most; 20 sessions by 1 or more |

**Pick: leave the voto and the colour as they are.** Judging by the advice would raise the voto of whoever does less, for less than a point, and split colour and voto, which Q-427 (a) joined.
What is missing is the reason: on a touch, the part's loss cut in two, «from the first set» and «from the later ones» (MOD-61's cuts, by set). It goes with W-211 (1), the reason of a set.
**Undo of the pick:** a second reference in `sessionCuts`, the forecast beside the plan; the script is `two-refs.mts`, in `LIFEOS/review/2026-12-27/first-set/` on x1yoga.

## The build, in order, when its turn comes (none of it here)
1. [done 27 Dec, but for the doubt: see W-271] W-271 (1) and (2) as in case 1, with `goalOf`'s range: no goal row changes shape. It waits for nothing else of this study.
2. The measure on the row and one `against(measure, day)`: replaces `GOAL_MEASURES`, `foodParams`, the order inside `targetsOn` and `goal-rows.ts`' tables. FD-20 and FD-21 say rule 2.
3. The form: any measure logged, or a new tracker made there; `whose`; the category's path. The three goals above are its test.
4. How each «whose» is drawn is W-284 (5): today a band looks the same for a goal, a norm and a habit.
