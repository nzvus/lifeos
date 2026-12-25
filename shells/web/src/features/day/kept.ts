/**
 * What was chosen on a day and not saved: an entry's «Ripeti» (PL-44), the day's bar (BD-46). In
 * memory, so there again when the day is, and gone when the app is shut. Written on a tap only,
 * never while drawing: the server's copy stays empty.
 */
import type { DayPulled } from "@lifeos/kit";
import type { RepeatsKept } from "./repeat";

export const kept = {
  /** By entry. */
  repeats: new Map() as RepeatsKept,
  /** By day. */
  totals: new Map<string, DayPulled>(),
};
