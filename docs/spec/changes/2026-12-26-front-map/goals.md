# Goals: whose, and which wins (W-284 (2)) — the ground only

**State, 27 Dec:** read in today's code; the two or three ways, the pick, the three goals outside food and gym and the two worked cases are **not begun**.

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
- **To gain weight gives «keep».** With no kind on the goal, `weekGoal` reads «lose»; `planPace` with a target above today's weight answers «reached», pace 0. The form writes no
  kind, so a goal to gain, made there, asks for maintenance. W-271 (1) removes it: its first test is this case.
- **The judge does not read the kind.** `goalOf` (`day-energy.ts`) guesses it from the sign of the deficit and gives a range to «cut» alone; `balanceTone` (kit `energy.ts`) returns ink
  with no range, so its own lines for gaining and keeping are never reached.
- **Two densities.** The plan's deficit uses the body's own density (`bodyDensity`, `energy/week.ts`), the range that judges it a flat 7,700 kcal per kg (`RHO`): the plan and its
  good zone can disagree.
- **The day is judged before it ends:** M5 in [four-questions.md](four-questions.md).

## Next
The ways (a `whose` on the row and an order; or the goal as a line on the Fact it bounds with the norm beside it; or a third), each tried on: books a month, savings a month, one yes/no a
day. Then the gap and the gym's sets (91 of 155 lose «progressione»). The master's provisional rule holds till then: the user's goal gives the colour, the healthy range stays in view, a warning when unsafe.
