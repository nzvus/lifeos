/**
 * features/day/repeat-row.ts — what a repeated entry asks of the day's rows (PL-44): which entries
 * can be repeated, and where one planned for a part of the day stands. It has no hour and none is
 * made up (PRD-22): it goes in its part, after what that part already holds. Pure.
 */
import type { DayItem } from "@lifeos/core/day";
import { DAY_PART, dayPartOf, type DayPart } from "@lifeos/core/entries/day-part";
import type { RoleBounds } from "@lifeos/core/kinds";
import { hasLines, hasParts } from "@lifeos/core/kinds/traits";

export type RepeatRow = {
  /** It can be repeated: `kept` when it is of a repeat already, read as its key opens. */
  repeat?: "new" | "kept";
  /** Written by its repeat and not done: deleting it skips this day only. */
  comesBack?: true;
  /** Planned for a part of the day, with no hour: its rail still takes one. */
  inPart?: true;
};

const partOf = (i: DayItem): DayPart | null =>
  i.minute === null && i.status === "planned" ? dayPartOf(i.values[DAY_PART]) : null;

/** An entry of foods, or a session of a routine (`core/plans/repeat.ts`). */
export function repeatRow(i: DayItem): RepeatRow {
  const can = hasLines(i.kind) ? i.lines.length > 0 : hasParts(i.kind) && !!i.item;
  return {
    ...(can ? { repeat: i.blockId ? "kept" : "new" } : {}),
    ...(can && i.source === "template" && i.status === "planned"
      ? { comesBack: true }
      : {}),
    ...(partOf(i) ? { inPart: true } : {}),
  };
}

type Bounds = { boundaryMin: number; roleBounds: RoleBounds };
/** The parts of the day as the timeline draws them (`DayView`). */
const boundsOf = ({ boundaryMin, roleBounds: r }: Bounds) =>
  ({
    morning: [boundaryMin, r.lunchFrom],
    afternoon: [r.lunchFrom, r.dinnerFrom],
    evening: [r.dinnerFrom, 1440],
  }) satisfies Record<DayPart, [number, number]>;

/** A coming day's row for a part of the day: at that part's start, not at the day's end. */
export const atItsPart =
  (day: Bounds) =>
  <R extends { minute: number; part?: DayPart }>(r: R): R =>
    r.part ? { ...r, minute: boundsOf(day)[r.part][0] } : r;

/**
 * The untimed entries planned for a part of the day among the timed, each with its minute: after
 * the last of its part, and after now while the part runs (still to do); its part's start when it
 * is alone. `minuteOf` answers every timed row's.
 */
export function inTheirPart(
  timed: readonly DayItem[],
  untimed: readonly DayItem[],
  day: Bounds & { now: number | null },
  minuteOf: (i: DayItem) => number,
): { timed: DayItem[]; untimed: DayItem[]; minuteOf: (i: DayItem) => number } {
  const bounds = boundsOf(day);
  const at = new Map<string, number>();
  for (const i of untimed) {
    const part = partOf(i);
    if (!part) continue;
    const [from, to] = bounds[part] as [number, number];
    const { now } = day;
    const mine = timed.map(minuteOf).filter((m) => m >= from && m < to);
    const running = now !== null && now >= from && now < to;
    at.set(i.id, Math.min(to - 1, Math.max(from, ...mine, running ? now + 1 : from)));
  }
  if (at.size === 0) return { timed: [...timed], untimed: [...untimed], minuteOf };
  const placed = (i: DayItem) => at.get(i.id) ?? minuteOf(i);
  return {
    timed: [...timed, ...untimed.filter((i) => at.has(i.id))].sort(
      (a, b) => placed(a) - placed(b),
    ),
    untimed: untimed.filter((i) => !at.has(i.id)),
    minuteOf: placed,
  };
}
