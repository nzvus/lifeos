/**
 * core/food/moment.ts — a meal's moment (MOD-43 «context», FD-51; his W-25, Q-181 (a), 1 Dec):
 * what a thing is for is known only on a day. «Prima di una sessione»: a session, fatta or
 * prevista, starts 0–90 minutes after the meal. There it is fuel (ISSN 2017, nutrient timing:
 * easily digested carbs, little fibre, in the hour before): carbs quality and sazietà are read
 * mirrored (fast, light = good) and densità weighs half. Pure: the day is the caller's.
 */
import type { DayItem } from "../day";
import type { FoodParts } from "./score";
import { partOf } from "../kinds/signals";

const mealPart = partOf("kcal_eaten", "meals");
const sessionPart = partOf("sessions_done");

export type Moment = "preSession";

/** The window before a session's start, in minutes (Q-181 (a)). */
export const PRE_SESSION_MIN = 90;
/** The Library names a moment only for a thing he used in it this many times (Q-181 (a)). */
export const MOMENT_USES = 3;

/** Each criterion's weight in a moment, as a factor of its own. */
export const MOMENT_WEIGHT: Record<Moment, Readonly<Record<string, number>>> = {
  preSession: { density: 0.5 },
};
/** The criteria a moment reads its own way: their reference is the moment. */
export const MOMENT_READS: Record<Moment, readonly string[]> = {
  preSession: ["carbsQuality", "satiety"],
};

const live = (i: DayItem) => i.status === "done" || i.status === "planned";

/** Whether minutes-to-the-next-sessione is the moment's (`null`: no session after). */
export const preSession = (minutesBefore: number | null) =>
  minutesBefore !== null && minutesBefore >= 0 && minutesBefore <= PRE_SESSION_MIN;

export function momentOf(meal: DayItem, items: readonly DayItem[]): Moment | null {
  const at = meal.minute;
  if (!mealPart(meal) || at === null) return null;
  return items.some(
    (s) => sessionPart(s) && live(s) && s.minute !== null && preSession(s.minute - at),
  )
    ? "preSession"
    : null;
}

/** The parts as the moment reads them; alone (`null`) as they are. */
export function inMoment<P extends Pick<FoodParts, "carbsQuality" | "satiety" | "fuel">>(
  parts: P,
  moment: Moment | null,
): P {
  return moment === "preSession"
    ? { ...parts, carbsQuality: parts.fuel.carbsQuality, satiety: parts.fuel.satiety }
    : parts;
}
