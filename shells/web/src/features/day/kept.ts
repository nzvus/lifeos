/**
 * What was chosen on a day and not saved: an entry's «Ripeti» (PL-44), the day's bar (BD-46). In
 * memory, so there again when the day is, and gone when the app is shut. Written on a tap only,
 * never while drawing: the server's copy stays empty.
 */
import type { DayPulled } from "@lifeos/kit";
import type { askedAgain, RepeatsKept } from "./repeat";

type TotalKept = { draft?: DayPulled | undefined; lost: Lost };
type Lost = Parameters<typeof askedAgain>[0]["lost"];

export const kept = {
  /** By entry. */
  repeats: new Map() as RepeatsKept,
  /** By day: what was pulled, and its commands whose answer never came. */
  totals: new Map<string, TotalKept>(),
};
