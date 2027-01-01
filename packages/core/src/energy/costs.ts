/**
 * core/energy/costs.ts — what each day of a week holds, for its share of the week's kcal
 * (BD-31, Q-525 (a)): a done session's counted cost (`priceSession`'s prior, BD-13 × 0.75,
 * BD-14), and from today on each session still planned at his usual length in BD-16's band.
 * A planned session left on a past day counts 0: it ended undone (BD-16).
 */
import type { Db } from "../db/db";
import type { CostsOf, WeekCosts } from "../day/targets";
import type { Range } from "../engines/expenditure";
import { addDays, type IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { entryRows } from "../read/rows";
import { plannedSessionCost, priceSession } from "./day";
import { readSessions, type EnergyRows } from "./read";
import { numOf } from "../entries/stored";

/** The done sessions before a week that set his usual length (BD-16). */
const USUAL_DAYS = 28;
const mid = (r: Range) => (r.low + r.high) / 2;

/** Pure: a week's 7 costs, Monday first, from its sessions done and the planned ones' days. */
export function weekCosts(
  week: { day: IsoDate; payload: Record<string, unknown> },
  done: EnergyRows["sessions"],
  plannedDays: readonly IsoDate[],
  today: IsoDate,
): WeekCosts {
  const kg = numOf(week.payload["trendKg"]);
  const bmr = numOf(week.payload["bmr"]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.day, i));
  if (kg === null || bmr === null) return { monday: week.day, costs: days.map(() => 0) };
  const planned = mid(
    plannedSessionCost(
      // the 28 days before this week, however many weeks the caller read: one day, one target
      done.filter((s) => s.day < week.day && s.day >= addDays(week.day, -USUAL_DAYS)),
      kg,
    ).prior,
  );
  return {
    monday: week.day,
    costs: days.map(
      (d) =>
        done
          .filter((s) => s.day === d)
          .reduce((a, s) => a + mid(priceSession(s, { kg, bmr }).prior), 0) +
        (d >= today ? plannedDays.filter((p) => p === d).length * planned : 0),
    ),
  };
}

/** Reads the weeks' sessions once (done with their sets, planned by day) and prices them. */
export function weekCostsReader(db: Db, owner: Owner, today: IsoDate): CostsOf {
  return async (weeks) => {
    if (weeks.length === 0) return [];
    const mondays = weeks.map((w) => w.day).sort();
    const first = mondays[0]!;
    const end = addDays(mondays.at(-1)!, 6);
    const [done, planned] = await Promise.all([
      readSessions(db, owner, addDays(first, -USUAL_DAYS), end),
      end < today
        ? []
        : // the door's rows (PAT-114; slice 3c)
          entryRows(db, owner, {
            types: ["session"],
            frame: { from: today > first ? today : first, to: end },
            fields: [],
            only: { status: ["planned"] },
            columns: ["day"],
          }).then((r) => r.entries),
    ]);
    const days = planned.map((p) => p.day);
    return weeks.map((w) => weekCosts(w, done, days, today));
  };
}
