/**
 * core/goals/write.ts — a new goal (V-09 editor): the person gives what,
 * the value and, for the weight, the date; the app derives the rest
 * (memory: ask the inputs, derive the numbers). A goal changes from a day
 * on: the new one starts today and the old one of the same metric stays in
 * the history (`inForce` reads the latest).
 */
import * as z from "zod";
import type { Db } from "../db/db";
import { goals } from "../db/schema";
import { GOAL_KINDS as WAYS, type GoalKind as Way } from "../engines/targets/pace";
import type { IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { call, defineVerb } from "../verbs/door";

const GOAL_KINDS = ["weight", "steps", "study"] as const;
type GoalKind = (typeof GOAL_KINDS)[number];
type GoalInput = {
  kind: string;
  /** A weight's: lose, gain, recomposition or keep, in the person's own words (W-271). */
  goalKind: string;
  value: string;
  by: string;
  weekdays: string;
};
type GoalError = "kind" | "goalKind" | "value" | "by";
/** A checked goal: a weight's says its kind, the others have none. */
type Checked = {
  kind: GoalKind;
  goalKind?: Way;
  value: string;
  by: IsoDate | null;
  weekdays: boolean;
};

const LIMITS: Record<GoalKind, [number, number]> = {
  weight: [30, 250],
  steps: [500, 50000],
  study: [0.5, 80],
};

/** Pure: the typed goal, or what is wrong; the weight's date must be after today. */
export function checkGoal(
  g: GoalInput,
  today: IsoDate,
): ({ ok: true } & Checked) | { ok: false; at: Partial<Record<GoalError, true>> } {
  const kind = GOAL_KINDS.find((k) => k === g.kind);
  if (!kind) return { ok: false, at: { kind: true } };
  const at: Partial<Record<GoalError, true>> = {};
  const goalKind = kind === "weight" ? WAYS.find((k) => k === g.goalKind) : undefined;
  if (kind === "weight" && !goalKind) at.goalKind = true;
  const raw = g.value.trim().replace(",", ".");
  const [lo, hi] = LIMITS[kind];
  if (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) < lo || Number(raw) > hi)
    at.value = true;
  // a weight kept has no day to reach it by
  const by = goalKind === "maintain" ? "" : g.by.trim();
  if (kind === "weight" && by !== "" && (!/^\d{4}-\d{2}-\d{2}$/.test(by) || by <= today))
    at.by = true;
  if (Object.keys(at).length > 0) return { ok: false, at };
  return {
    ok: true,
    kind,
    ...(goalKind ? { goalKind } : {}),
    value: raw,
    by: kind === "weight" && by !== "" ? by : null,
    weekdays: kind === "steps" && g.weekdays === "yes",
  };
}

/**
 * A new goal from `today` on (a verb through the door, PAT-24): `today` is in its input, so a
 * command replays the same row; takes the id it is given, stored once (`addMade`).
 */
export const createGoalVerb = defineVerb({
  name: "createGoal",
  input: z.object({
    kind: z.enum(GOAL_KINDS),
    // optional: a write a phone still holds from before it was asked has none
    goalKind: z.enum(WAYS).optional(),
    value: z.string(),
    by: isoDay.nullable(),
    weekdays: z.boolean(),
    today: isoDay,
  }),
  write: async (w, g, given) => {
    const metric =
      g.kind === "weight"
        ? { source: "weight", ...(g.goalKind ? { goalKind: g.goalKind } : {}) }
        : g.kind === "steps"
          ? {
              source: "steps",
              what: "passi",
              unit: "passi",
              per: "day",
              days: g.weekdays ? "weekdays" : null,
            }
          : { source: "study", what: "studio", unit: "h", per: "week", days: null };
    const row = await w.addMade(goals, given, {
      metric,
      target: g.kind === "weight" ? "reach" : "at_least",
      value: g.value,
      byDate: g.by,
      sinceDay: g.today,
    });
    return row.id;
  },
});

export function createGoal(
  db: Db,
  owner: Owner,
  g: Checked,
  today: IsoDate,
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<string> {
  const { kind, goalKind, value, by, weekdays } = g;
  const goal = { kind, ...(goalKind ? { goalKind } : {}), value, by, weekdays, today };
  return call(db, owner, createGoalVerb, goal, undefined, id);
}
