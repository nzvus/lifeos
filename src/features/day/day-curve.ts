/**
 * The day's energy as it builds through the hours (his §264, the day's card redrawn; MOD-56 frame
 * day, Q-36 (a)): each eaten voce at its minute, accumulated — what was eaten, then what is still
 * planned continuing from it. Pure; the drawing is the kit's `DayHero`.
 */
import type { DayItem } from "@/core/day";
import { dayMinute } from "@/core/day";
import type { DayClock, IsoDate } from "@/core/engines/time";
import { lineTotals } from "@/core/food/totals";
import { isEaten } from "@/core/kinds";

export type DayCurve = {
  /** [minute of the day, kcal so far], from the first eaten voce. */
  done: [number, number][];
  /** From the last eaten point on, what is planned. */
  planned: [number, number][];
  eaten: number;
  withPlan: number;
};

const kcalOf = (i: DayItem) =>
  Number(
    lineTotals(
      i.lines,
      typeof i.values["servings"] === "string" ? i.values["servings"] : null,
    )["kcal"] ?? 0,
  );

export function dayCurve(
  items: readonly DayItem[],
  date: IsoDate,
  clock: DayClock,
): DayCurve {
  const timed = items
    .filter((i) => isEaten(i.kind.key) && i.start && i.status !== "skipped")
    .map((i) => ({
      m: dayMinute(i.start!, date, clock),
      k: kcalOf(i),
      done: i.status === "done",
    }))
    .filter((x) => x.k > 0)
    .sort((a, b) => a.m - b.m);
  // a voce with no time still counts in the totals, at the end of what it belongs to
  const untimed = items.filter(
    (i) => isEaten(i.kind.key) && !i.start && i.status !== "skipped",
  );
  let sum = 0;
  const done: [number, number][] = [];
  for (const x of timed.filter((t) => t.done)) done.push([x.m, (sum += x.k)]);
  const eatenUntimed = untimed
    .filter((i) => i.status === "done")
    .reduce((a, i) => a + kcalOf(i), 0);
  const eaten = sum + eatenUntimed;
  let plan = eaten;
  const last = done.at(-1)?.[0] ?? 0;
  const planned: [number, number][] = [];
  const ahead = timed.filter((t) => !t.done);
  if (ahead.length) planned.push([Math.max(last, ahead[0]!.m - 1), eaten]);
  for (const x of ahead) planned.push([x.m, (plan += x.k)]);
  plan += untimed
    .filter((i) => i.status === "planned")
    .reduce((a, i) => a + kcalOf(i), 0);
  return { done, planned, eaten, withPlan: plan };
}
