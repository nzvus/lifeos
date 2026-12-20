/**
 * core/read/measures.ts — the backlog's reads as requests to the read door (PAT-114, MOD-56;
 * slice 6 of change 2026-12-19-read-door, the rethink's «backlog through the path» 4), drawn
 * nowhere: their screens are step 8's. A goal's measure (W-154, Decided 5: each equal on his
 * export to what the Obiettivi page's `progressOf` reads today), the additive parts of a pasto,
 * a day and a sessione (W-180, W-54 (5), Decided 3), and the hours a voce's type is usually done
 * (W-133, as `readEntryBand` reads them). The micros' mean is `read/micros.ts` (W-181, FD-41).
 */
import type { Db } from "../db/db";
import { bandOf, BAND_DAYS, BAND_OWN_MIN, type Band } from "../day/hours";
import { addDays, type IsoDate } from "../engines/time";
import type { Goal } from "../goals/read";
import type { Owner } from "../identity/owner";
import { EATEN_KINDS } from "../kinds/builtins";
import { ask, type ReadAnswer } from "./door";
import type { ReadRequest } from "./request";
import { SET_FIELDS, SPAN_FIELD } from "./rows";

/** The Monday of `day`'s ISO week. */
const mondayOf = (day: IsoDate) => {
  const t = new Date(day + "T00:00:00Z").getUTCDay();
  return addDays(day, -((t + 6) % 7));
};

/**
 * A goal's measure as the door's request, over the frame its progress reads (`progressOf`):
 * `weight` the weigh-ins' mean a day from its start (or the 28 days) to today; `steps` the day's
 * one reading over the 7 days to today; `study` the minutes of his activities of «study» from
 * Monday to today. `read` and `save` are measures no type logs (a book finished, money put
 * aside): «non so», `unknown`. The other words (`foodDeficit`, `proteinPerKg`, `fatPerKg`) are
 * parameters of the day's targets (`goals/food.ts`), not reads: null.
 */
type GoalMeasure = { ask: ReadRequest } | { unknown: true };

/** Each measure word a goal names (`goals.metric.source`), its request over today's frame. */
const GOAL_MEASURES: Record<
  string,
  (g: Pick<Goal, "source" | "since">, today: IsoDate) => GoalMeasure
> = {
  weight: (g, today) => ({
    ask: {
      types: ["weigh_in"],
      fields: ["weightKg"],
      frame: {
        from: g.since < addDays(today, -28) ? g.since : addDays(today, -28),
        to: today,
      },
      per: "day",
      aggregate: { type: "mean" },
    },
  }),
  steps: (_g, today) => ({
    ask: {
      types: ["steps"],
      fields: ["steps"],
      frame: { from: addDays(today, -6), to: today },
      per: "day",
      // the day's one reading (BD-40): its mean is it, and a steps voce with no count leaves
      // the day unknown (DT-03), where a sum would say 0
      aggregate: { type: "mean" },
    },
  }),
  study: (_g, today) => ({
    ask: {
      types: ["activity"],
      fields: [SPAN_FIELD],
      frame: { from: mondayOf(today), to: today },
      per: "frame",
      aggregate: { type: "sum" },
      choice: { field: "category", is: "study" },
    },
  }),
  read: () => ({ unknown: true }),
  save: () => ({ unknown: true }),
};

export function goalRequest(
  g: Pick<Goal, "source" | "since">,
  today: IsoDate,
): GoalMeasure | null {
  return Object.hasOwn(GOAL_MEASURES, g.source)
    ? GOAL_MEASURES[g.source]!(g, today)
    : null;
}

/** A goal's measure read: the door's answer, `unknown` («non so»), or null (not a measure). */
export async function readGoalMeasure(
  db: Db,
  owner: Owner,
  g: Pick<Goal, "source" | "since">,
  today: IsoDate,
): Promise<ReadAnswer | { unknown: true } | null> {
  const r = goalRequest(g, today);
  return r && "ask" in r ? ask(db, owner, r.ask) : r;
}

/** A pasto's fields split by riga (MOD-61): the entry and what hangs from it, one sum. */
export function mealByLineRequest(
  meal: { id: string; kind: string },
  fields: readonly string[],
): ReadRequest {
  return {
    types: [meal.kind],
    fields: [...fields],
    frame: { session: meal.id },
    per: "frame",
    aggregate: { type: "sum" },
    parts: "line",
  };
}

/**
 * A day's fields split by pasto: every eaten voce of the day (meals and intakes) a part — the
 * parts `features/day/nutrients.ts` `dayByMeal` draws today from the day whole (W-180's bars,
 * step 8).
 */
export function dayByMealRequest(day: IsoDate, fields: readonly string[]): ReadRequest {
  return {
    types: [...EATEN_KINDS],
    fields: [...fields],
    frame: { day },
    per: "day",
    aggregate: { type: "sum" },
    parts: "meal",
  };
}

/** A sessione's working sets and volume (`SET_FIELDS`) split by esercizio, the thing done. */
export function sessionByExerciseRequest(sessionId: string): ReadRequest {
  return {
    types: ["session_exercise"],
    fields: [...SET_FIELDS],
    frame: { session: sessionId },
    per: "frame",
    aggregate: { type: "sum" },
    parts: "exercise",
  };
}

/**
 * The hours a voce's thing is usually done (W-133; `readEntryBand`'s rule, Q-493 C3): his done
 * entries of its type over the 90 days to today, counted by hour of their start (`"end"`: of
 * their end, a night's wake); its own thing's hours when he did it at least 5 times, else its
 * type's. One request: the hours of the type, each cut by thing (`parts`).
 */
export function usualHoursRequest(
  kind: string,
  which: "time" | "start" | "end",
  today: IsoDate,
): ReadRequest {
  return {
    types: [kind],
    fields: [],
    frame: { from: addDays(today, -BAND_DAYS), to: today },
    per: "hour",
    aggregate: { type: "count" },
    parts: "exercise",
    hourBy: which === "end" ? "end" : "start",
  };
}

/** Pure: the band from the door's answer to `usualHoursRequest` (`bandOf`'s 24 shares). */
export function usualHoursOf(
  answer: Extract<ReadAnswer, { ok: true }>,
  itemId: string | null,
): Band | null {
  const points = answer.measures[0]?.points ?? [];
  const done = (n: string | undefined) => Number(n ?? 0);
  const all = points.map((p) => ({
    hour: p.hour!,
    n: p.done.known ? Number(p.done.value) : 0,
  }));
  const own = points.map((p) => ({
    hour: p.hour!,
    n: itemId ? done(p.parts?.find((x) => x.key === itemId)?.done) : 0,
  }));
  const ownCount = own.reduce((a, r) => a + r.n, 0);
  return bandOf(ownCount >= BAND_OWN_MIN ? own : all);
}

export async function readUsualHours(
  db: Db,
  owner: Owner,
  of: { kind: string; itemId: string | null },
  which: "time" | "start" | "end",
  today: IsoDate,
): Promise<Band | null> {
  const answer = await ask(db, owner, usualHoursRequest(of.kind, which, today));
  return answer.ok ? usualHoursOf(answer, of.itemId) : null;
}
