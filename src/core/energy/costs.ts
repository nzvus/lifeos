/**
 * core/energy/costs.ts — what each day of a week holds, for its share of the week's kcal
 * (BD-31, Q-525 (a)): a done session's counted cost (`priceSession`'s prior, BD-13 × 0.75,
 * BD-14), and from today on each session still planned at his usual length in BD-16's band.
 * A planned session left on a past day counts 0: it ended undone (BD-16).
 */
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import type { CostsOf, WeekCosts } from "../day/targets";
import type { Range } from "../engines/expenditure";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { plannedSessionCost, priceSession } from "./day";
import { readSessions, type EnergyRows } from "./read";

/** The done sessions before a week that set his usual length (BD-16). */
const USUAL_DAYS = 28;
const mid = (r: Range) => (r.low + r.high) / 2;
const num = (v: unknown) =>
  (typeof v === "number" || (typeof v === "string" && v !== "")) &&
  Number.isFinite(Number(v))
    ? Number(v)
    : null;

/** Pure: a week's 7 costs, Monday first, from its sessions done and the planned ones' days. */
export function weekCosts(
  week: { day: IsoDate; payload: Record<string, unknown> },
  done: EnergyRows["sessions"],
  plannedDays: readonly IsoDate[],
  today: IsoDate,
): WeekCosts {
  const kg = num(week.payload["trendKg"]);
  const bmr = num(week.payload["bmr"]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.day, i));
  if (kg === null || bmr === null) return { monday: week.day, costs: days.map(() => 0) };
  const planned = mid(
    plannedSessionCost(
      done.filter((s) => s.day < week.day),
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
        : db
            .select({ day: entries.day })
            .from(entries)
            .where(
              and(
                ownedBy(entries, owner),
                eq(entries.kind, "session"),
                eq(entries.status, "planned"),
                isNull(entries.deletedAt),
                gte(entries.day, today > first ? today : first),
                lte(entries.day, end),
              ),
            ),
    ]);
    const days = planned.map((p) => p.day as IsoDate);
    return weeks.map((w) => weekCosts(w, done, days, today));
  };
}
