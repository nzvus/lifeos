/** core/kinds/role.ts — a meal's role by its hour (MOD-02; the bounds are a setting): apart from the
 *  registry, whose checks of the user's own kinds no page needs. */
import type { MealRole } from "./entry-types";

/** Where lunch, the afternoon snack and dinner start, in clock minutes (v1 ADR-0011; a setting). */
export type RoleBounds = { lunchFrom: number; snackFrom: number; dinnerFrom: number };
export const DEFAULT_ROLE_BOUNDS: RoleBounds = {
  lunchFrom: 11 * 60,
  snackFrom: 15 * 60,
  dinnerFrom: 18 * 60 + 30,
};

/**
 * The role a meal's time gives it (v1 ADR-0011): before 05:00 a late snack,
 * then breakfast, lunch, snack and dinner from the person's bounds.
 * `minute` is the local clock minute.
 */
export function mealRoleAt(
  minute: number,
  bounds: RoleBounds = DEFAULT_ROLE_BOUNDS,
): MealRole {
  if (minute < 5 * 60) return "snack";
  if (minute < bounds.lunchFrom) return "breakfast";
  if (minute < bounds.snackFrom) return "lunch";
  if (minute < bounds.dinnerFrom) return "snack";
  return "dinner";
}
