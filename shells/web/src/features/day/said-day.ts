/** What the day's bar is drawn from (BD-46), on the server: its logged meals and what was said. */
import type { DaySaid } from "@lifeos/kit";
import type { Closure } from "@lifeos/core/day";
import type { RoughDay } from "@lifeos/core/engines/body";

export type LoggedMeal = { key: string; kcal: number; moment: string | null };

/** The meals eaten, one planned is not logged yet: the bar's parts, and their sum its start. */
export const loggedMeals = (
  meals:
    | readonly { key: string; kcal: number; sub?: string | null; planned?: boolean }[]
    | undefined,
): LoggedMeal[] =>
  (meals ?? [])
    .filter((m) => !m.planned && m.kcal > 0)
    .map((m) => ({ key: m.key, kcal: m.kcal, moment: m.sub ?? null }));

/** A day an older version closed «in part» is an open one: its range, or nothing said yet. */
export const saidOf = (closed: Closure | null, rough: RoughDay | undefined): DaySaid =>
  closed === "complete" ? "whole" : (rough ?? null);
