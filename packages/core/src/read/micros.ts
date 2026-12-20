/**
 * core/read/micros.ts — the micros' mean over a period, with its coverage (W-181, FD-41, MOD-41;
 * PAT-114, slice 6 of change 2026-12-19-read-door), drawn nowhere: Andamento draws it in step 8.
 * Each day's micros are Oggi's own (`features/day/nutrients.ts` `presentDay`): the eaten voci of
 * the day as the day whole shows them (`readDaysAnd` of the eaten types, one request), each line
 * × its food's estimates read on this view, brand over food (`foodOf`, `dayMicros`; memory
 * micros-computed-on-read), sodium from the line's salt. A micro is judged on a day only when the
 * lines carrying a value for it make at least 80 % of the day's kcal (FD-41); the mean is of the
 * judged days, with how many were judged, logged and in the frame. The previsti apart, each day's.
 */
import Big from "big.js";
import type { Db } from "../db/db";
import { composeDay, readDaysAnd, type ClockRead, type Day } from "../day";
import { daysOf, type IsoDate } from "../engines/time";
import { MICROS, type Micro } from "../engines/targets";
import type { BrandChoice } from "../food/brands";
import { readFoodEstimates } from "../food/catalog";
import { foodOf, type FoodEntry } from "../food/day";
import { dayMicros } from "../food/micros";
import { lineTotals } from "../food/totals";
import type { Owner } from "../identity/owner";
import { EATEN_KINDS, isEaten, kindRegistry } from "../kinds";

/** FD-41: the share of the day's kcal the lines carrying a micro must make for it to be judged. */
export const MICRO_COVERAGE = new Big("0.8");

/**
 * Q-620 (a), FD-41 over a period: a micro's mean is known only when its judged days are at least
 * MICRO_COVERAGE of the period's logged days; below, «non so» (null), the counts still given.
 */
export function judgedEnough(judged: number, logged: number): boolean {
  return judged > 0 && new Big(judged).gte(MICRO_COVERAGE.times(logged));
}

export type MicroDay = {
  day: IsoDate;
  /** What the done voci brought, the micros some food carried (`dayMicros`). */
  done: Partial<Record<Micro, number>>;
  /** What the previsti still bring, apart (as Oggi draws them hatched, FD-34). */
  planned: Partial<Record<Micro, number>>;
  /** Of the done lines' kcal, the share whose food carries the micro (0…1); none: no kcal. */
  covered: Partial<Record<Micro, string>>;
};

export type MicroMeans = {
  days: MicroDay[];
  /** Per micro: the mean of its judged days, null when none («non so»), and the counts. */
  means: Record<
    Micro,
    { mean: number | null; judged: number; logged: number; of: number }
  >;
};

/** Does this line's food carry a value for the micro (sodium: the line's own salt)? */
const carries = (l: FoodEntry["lines"][number], m: Micro) =>
  m === "na" ? l.values["salt"] !== undefined : l.estimates?.[m] !== undefined;

/** Pure: the days' micros and their means, from the days composed and the foods' estimates. */
export function microMeansOf(
  days: readonly Day[],
  estimates: ReadonlyMap<string, Record<string, string>>,
  frame: { from: IsoDate; to: IsoDate },
): MicroMeans {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const out: MicroDay[] = [];
  for (const date of daysOf(frame)) {
    const d = byDay.get(date);
    const eaten = d ? [...d.timed, ...d.untimed].filter((i) => isEaten(i.kind.key)) : [];
    const done = eaten
      .filter((i) => i.status === "done")
      .map((i) => foodOf(i, estimates));
    const planned = eaten
      .filter((i) => i.status === "planned")
      .map((i) => foodOf(i, estimates));
    const kcalOf = (e: FoodEntry, l: FoodEntry["lines"][number]) =>
      new Big(lineTotals([l], e.servings)["kcal"] ?? 0);
    let all = new Big(0);
    const carrying = new Map<Micro, Big>();
    for (const e of done)
      for (const l of e.lines) {
        const kcal = kcalOf(e, l);
        all = all.plus(kcal);
        for (const m of MICROS)
          if (carries(l, m)) carrying.set(m, (carrying.get(m) ?? new Big(0)).plus(kcal));
      }
    out.push({
      day: date,
      done: done.length ? dayMicros(done) : {},
      planned: planned.length ? dayMicros(planned) : {},
      covered: all.gt(0)
        ? Object.fromEntries(
            MICROS.map((m) => [m, (carrying.get(m) ?? new Big(0)).div(all).toString()]),
          )
        : {},
    });
  }
  const logged = out.filter((d) =>
    byDay.get(d.day)
      ? [...byDay.get(d.day)!.timed, ...byDay.get(d.day)!.untimed].some(
          (i) => isEaten(i.kind.key) && i.status === "done",
        )
      : false,
  ).length;
  const means = Object.fromEntries(
    MICROS.map((m) => {
      const judged = out.filter(
        (d) => d.covered[m] !== undefined && new Big(d.covered[m]!).gte(MICRO_COVERAGE),
      );
      const sum = judged.reduce((a, d) => a.plus(d.done[m] ?? 0), new Big(0));
      return [
        m,
        {
          mean: judgedEnough(judged.length, logged)
            ? sum.div(judged.length).toNumber()
            : null,
          judged: judged.length,
          logged,
          of: out.length,
        },
      ];
    }),
  ) as MicroMeans["means"];
  return { days: out, means };
}

/**
 * The micros' mean from `from` to `to`: the eaten voci of the days (one request, his kinds
 * first), then their foods' estimates (`readFoodEstimates`, brand over food by `choices`, as
 * Oggi reads them).
 */
export async function readMicroMeans(
  db: Db,
  owner: Owner,
  frame: { from: IsoDate; to: IsoDate },
  choices: readonly BrandChoice[],
  known?: ClockRead,
): Promise<MicroMeans> {
  const { days: rows } = await readDaysAnd(
    db,
    owner,
    frame.from,
    frame.to,
    known,
    undefined,
    () => EATEN_KINDS,
  );
  const registry = kindRegistry(rows[0]?.userKinds ?? []);
  const days = rows.map((r) => composeDay(r, registry));
  const ids = new Set(
    days.flatMap((d) =>
      [...d.timed, ...d.untimed].flatMap((i) =>
        i.lines.flatMap((l) => [l.itemId, l.productId].filter((x): x is string => !!x)),
      ),
    ),
  );
  const estimates = ids.size
    ? await readFoodEstimates(db, owner, [...ids], choices)
    : new Map<string, Record<string, string>>();
  return microMeansOf(days, estimates, frame);
}
