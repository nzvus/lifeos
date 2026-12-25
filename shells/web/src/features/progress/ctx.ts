/**
 * progress/ctx.ts — each day's context for its voti (`ScoreContext`), as Andamento, a tracker's page
 * and «Come valutiamo» judge a past day: from what the page read once for its whole period. Pure.
 */
import type { WeightBook } from "@lifeos/core/account/weights";
import type { DayClock, IsoDate } from "@lifeos/core/engines/time";
import type { ScoreContext } from "@/features/day/score";

/** His weigh-ins as the voti read them, oldest first, and the goal of weight they are held to. */
export function weighedFor<
  G extends { source: string; target: string; value: number | null },
>(weighings: readonly { day: IsoDate; n: number }[], goals: readonly G[]) {
  return {
    series: weighings
      .map((w) => ({ day: w.day, kg: w.n }))
      .sort((a, b) => a.day.localeCompare(b.day)),
    goal: goals.find(
      (g) => g.source === "weight" && g.target === "reach" && g.value !== null,
    ),
  };
}

export function ctxReader(read: {
  known: { clock: DayClock; weights: WeightBook };
  today: IsoDate;
  /** The minute it is today. */
  nowMinute: number;
  /** His weigh-ins, oldest first. */
  series: readonly { day: IsoDate; kg: number }[];
  /** His goal of weight, when he has one. */
  goal: { value: number | null; since: IsoDate; by: IsoDate | null } | undefined;
  nights: ScoreContext["nights"];
  sex: ScoreContext["sex"];
  foods: ScoreContext["foods"];
}): (day: IsoDate) => ScoreContext {
  const { known, today, nowMinute, series, goal, nights, sex, foods } = read;
  const weightGoal = goal ? { value: goal.value!, since: goal.since, by: goal.by } : null;
  return (date) => ({
    date,
    clock: known.clock,
    weighings: series.filter((w) => w.day <= date),
    weightGoal,
    nights,
    sex,
    foods,
    now: date === today ? nowMinute : null,
    weights: known.weights,
  });
}
