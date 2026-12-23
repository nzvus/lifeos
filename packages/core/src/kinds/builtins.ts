/**
 * core/kinds/builtins.ts — the built-in kinds (kinds.md) as `Kind`s: a view of the registry's
 * entry types (`entry-types.ts`, MOD-01), kept for their callers until they read `Type` (the
 * path's step 3).
 */
import { MEAL_ROLES, type MealRole } from "./entry-types";
import { kindSchema, type KindInput } from "./kind";
import type { EntryType } from "./type";
import { TYPES } from "./types";

export { MEAL_ROLES, type MealRole };
/**
 * What is eaten or taken, counted in the day's nutrients and compounds: a meal,
 * and an «assunzione» (`intake`: coffee, creatine, a supplement; capture.md §4),
 * which has no role, no score and is never grouped with meals.
 */
export const EATEN_KINDS = ["meal", "intake"] as const;
export const isEaten = (key: string) => (EATEN_KINDS as readonly string[]).includes(key);

/**
 * An entry type as the `Kind` it was: its hue the family, its capture the entry mode. A Kind is what
 * a sheet asks and a box shows, so the type's `internal` fields (the band's, W-233) stay out of it.
 */
const asKind = ({ form, hue, capture, fields, ...rest }: EntryType): KindInput =>
  kindSchema.parse({
    ...rest,
    fields: fields.filter((f) => !f.internal),
    family: hue,
    entry: capture,
    child: form === "part",
  });

export const BUILTIN_KINDS: readonly KindInput[] = TYPES.flatMap((t) =>
  t.form === "entry" || t.form === "part" ? [asKind(t)] : [],
);
