# Change 2026-12-13-food-follows-day — the week's kcal shared by its days (the path's step 1)

**Status:** built, waiting for his look (the picture `LIFEOS/review/2026-12-13/food-follows-day/index.html`) before the merge; (Q-525 (a), his «sì … mi va bene, ok» 13 Dec, W-194; ADR-0070's path, step 1).
**Zoom:** Z3 (a body rule, `domains/body.md` BD-31; `domains/plan.md` PL-61); no look, no word, no pattern.
**ORCA cells:** none — a target is computed on read; no object, relation, action or attribute changes.
**Premises checked:** «every day's target is the same» — `dynamicTargets` opened, one kcal per week;
«a planned session's cost exists» — `plannedSessionCost` (`core/energy/day.ts`), used by Oggi's day
end; «a done session is priced by one function» — `priceSession`, opened; «sessions are read done
only» — `readSessions` → `doneWithValues` filters `status = done`, so planned ones need their own read;
«`core/day` cannot import `core/energy`» — `ensure.ts` imports `core/day`, the reverse would loop.
**Why:** W-193 (his 13 Dec: «Ha senso che se vado in palestra mangio di più. E quindi poi mi dico,
ok questa giornata voglio andare in palestra, voglio mangiare di più»); Q-525 (a).
**Reading list (read whole, 13 Dec):** `domains/body.md` (BD-13, BD-14, BD-16, BD-20, BD-30, BD-31),
`domains/plan.md` PL-61, BACKLOG Q-525 and W-193; `core/day/targets.ts`, `core/energy/{ensure,week,
day,read}.ts`; `app/(app)/oggi/day-page.tsx` (`plannedSessionCost`), the 11 readers of the targets
(`readDayTargets` 2, `readRangeTargets` 2, `readTargetsFor` 7).

## The lines it rests on
- BD-31: «the week keeps its kcal (the goal's pace); its days share them by what each holds — a day
  with a sessione, planned or done, gets its cost (BD-13, a previsto as BD-16), the others less;
  protein the same every day; moving the sessione moves the food.»
- BD-14: «The row shows the session's own cost; the day counts training × 0.75 (Careau 2021).»
- BD-16: «A previsto session enters only "a fine giornata": his median length (else 60 min) ×
  3.5–5 MET … it leaves when the day ends undone.»
- BD-30: «kcal = E − deficit … never under BMR.» PL-61: «a planned session raises its day and
  lowers the others».

## The rule, as built
Each day of an automatic week gets **the week's kcal − the mean of the 7 days' costs + its own
cost**, so the 7 days sum to 7 × the week's kcal (to the kcal: integers by largest remainder).
A day's cost = its done sessions' counted cost (`priceSession`'s `prior`, BD-13 × 0.75, its
midpoint) + on today and later days each session still planned at `plannedSessionCost`'s
`prior` (BD-16). Protein, and fat per kg, the same every day; fat at least 25 % of the day's kcal,
carbs the rest, fibre and the maxima by the day's kcal. A v1 check-in week and a day's own fixed
targets are unchanged.

## Decided by Claude (cheap: computed on read, nothing stored; undo = revert this change's commits)
- **The counted cost (× 0.75), not the burn.** The week's E learnt the training the body counts
  (BD-14); moving the full burn would move more than the week holds of it.
- **A planned session left on a past day counts 0** (BD-16: it leaves when the day ends undone):
  its kcal go back to the week's other days, the past ones too — moving the sessione moves the
  food, after the fact as well.
- **The floor stays BMR per day** (BD-30): when the week's kcal less the mean cost falls under the
  BMR, the base is the BMR and that week ends higher (`basis.floored`).
- **The read lives in `core/energy`** (it prices sessions; `core/day` may not import it): one
  read of the week's sessions, done and planned, beside the decisions.

## Proof (the path's step 1 row)
A property test: for any 7 costs the days sum to the week; days with no sessione in a week with
none equal the old target; then a replay on his export, old against new per day, shown to him
before the merge (his targets change on merge).
