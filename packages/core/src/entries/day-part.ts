/**
 * core/entries/day-part.ts — the part of the day a planned entry is for, when it has no hour
 * («la mattina», PL-10): one of its values, as the planned time a tick keeps (`status.ts`). An
 * hour is never made up for it (PRD-22): the day draws it in that part, its tick gives it one.
 */
export const DAY_PART = "dayPart";
export const DAY_PARTS = ["morning", "afternoon", "evening"] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** A stored value as a part of the day, or null. */
export const dayPartOf = (v: unknown): DayPart | null =>
  DAY_PARTS.find((p) => p === v) ?? null;
