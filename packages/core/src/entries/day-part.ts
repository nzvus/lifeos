/**
 * core/entries/day-part.ts — the part of the day a planned entry is for, when it has no hour
 * («la mattina», PL-10): one of its values, as the planned time a tick keeps (`status.ts`). An
 * hour is never made up for it (PRD-22): the day draws it in that part, its tick gives it one.
 */
import type { RoleBounds } from "../kinds";

export const DAY_PART = "dayPart";
export const DAY_PARTS = ["morning", "afternoon", "evening"] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** A stored value as a part of the day, or null. */
export const dayPartOf = (v: unknown): DayPart | null =>
  DAY_PARTS.find((p) => p === v) ?? null;

/** Each part's first minute and the one after its last, as the timeline draws them. */
export const partBounds = (boundaryMin: number, r: RoleBounds) =>
  ({
    morning: [boundaryMin, r.lunchFrom],
    afternoon: [r.lunchFrom, r.dinnerFrom],
    evening: [r.dinnerFrom, 1440],
  }) satisfies Record<DayPart, [number, number]>;
export type PartBounds = ReturnType<typeof partBounds>;

/** The part a minute of the logical day falls in; null: the night after. */
export const partAt = (bounds: PartBounds, minute: number): DayPart | null =>
  DAY_PARTS.find((p) => minute >= bounds[p][0] && minute < bounds[p][1]) ?? null;
