/**
 * day/water-hours.ts — the day's water hour by hour, for the row under the day's hours (W-269 (1)): what
 * was eaten and drunk as running totals, what is still planned over them, and what is due by each hour.
 * At «now» it is the water box's own number: the same parts (`water.ts`), the same share of the food's
 * (`foodCount`). Pure.
 */
import { awakeBy, dailyNeed, dueByNow, foodCount } from "@lifeos/core/engines/hydration";
import type { DayItem } from "@lifeos/core/day";
import { foodWater } from "@lifeos/core/food/water";
import type { WaterLane } from "@lifeos/kit";
import {
  done,
  eatenPart,
  num,
  sessionsOf,
  wakingHours,
  waterPart,
  type WaterContext,
} from "./water";

/** How sure the need is at the day's end, litres (`signals.md` §1: a rough figure, the app's). */
const NEED_SD = 1.1;
const STEP = 15;

type Point = WaterLane["pts"][number];
const ml = (l: number) => Math.round(l * 1000) / 1000;

/** The same line with no point that lies on the one between its neighbours. */
function thin(pts: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of pts) {
    const [a, b] = [out.at(-2), out.at(-1)];
    const on = (k: number) => {
      const whole = p[0] - a![0];
      const at = whole ? a![k]! + ((p[k]! - a![k]!) * (b![0] - a![0])) / whole : NaN;
      return Math.abs(at - b![k]!) < 0.002;
    };
    if (a && b && [1, 2, 3, 4].every(on)) out.pop();
    out.push(p);
  }
  return out;
}

export function waterHours(
  items: readonly DayItem[],
  ctx: WaterContext,
  frame: { at: number; end: number },
): WaterLane | null {
  const { sex } = ctx;
  if (sex === null) return null;
  // as the eaten's (`core/food/day.ts`): a plan left out of the day is none
  const planned = (i: DayItem) => i.status === "planned" && i.values["leftOut"] !== true;
  const hours = wakingHours(items, ctx);
  const needOf = (which: (i: DayItem) => boolean) =>
    dailyNeed({ sex, sessions: sessionsOf(items, which), maxApparentC: null }).total;
  const need = needOf(done);
  const needAtEnd = needOf((i) => done(i) || planned(i));
  // what has no hour stands from the day's start once it is done; a plan with none is nowhere yet
  const thing = (i: DayItem, litres: number) => ({
    m: i.minute ?? -Infinity,
    litres,
    planned: planned(i),
  });
  const here = items.filter((i) => done(i) || (planned(i) && i.minute !== null));
  const drinks = here
    .filter(waterPart)
    .map((i) => thing(i, (num(i.values["ml"]) ?? 0) / 1000));
  const food = here
    .filter(eatenPart)
    .map((i) => thing(i, foodWater([{ ...i, status: "done" }], ctx.foods).litres));
  const sum = (of: typeof food, m: number, before: boolean, plan: boolean) =>
    of.reduce(
      (a, x) => a + (x.planned === plan && (before ? x.m < m : x.m <= m) ? x.litres : 0),
      0,
    );
  const point = (m: number, before: boolean): Point => {
    const count = (eatenL: number) =>
      foodCount({
        sex,
        eatenL,
        // a meal not logged is guessed up to now, never ahead of it
        awake: awakeBy({ ...hours, now: Math.min(m, hours.now) }),
      }).counted;
    const eaten = sum(food, m, before, false);
    const had = count(eaten);
    return [
      m,
      ml(had),
      ml(sum(drinks, m, before, false)),
      ml(count(eaten + sum(food, m, before, true)) - had),
      ml(sum(drinks, m, before, true)),
    ];
  };
  const steps = new Set([...drinks, ...food].map((x) => x.m));
  const minutes = new Set([
    frame.at,
    frame.end,
    hours.wake,
    hours.bed,
    hours.now,
    ...steps,
  ]);
  for (let m = frame.at; m <= frame.end; m += STEP) minutes.add(m);
  const pts = [...minutes]
    .filter((m) => m >= frame.at && m <= frame.end)
    .sort((a, b) => a - b)
    .flatMap((m) =>
      steps.has(m) ? [point(m, true), point(m, false)] : [point(m, false)],
    );
  // what is due: as the box has it up to now, then on to the day's end, a session still to do in it
  const dueNow = dueByNow({ needL: need, ...hours });
  const due: [number, number][] = [
    [frame.at, 0],
    [Math.max(frame.at, hours.wake), 0],
    ...(hours.now > hours.wake && hours.now < hours.bed
      ? [[hours.now, ml(dueNow)] as [number, number]]
      : []),
    [Math.min(hours.bed, frame.end), ml(needAtEnd)],
    [frame.end, ml(needAtEnd)],
  ];
  return { pts: thin(pts), due, sd: NEED_SD };
}
