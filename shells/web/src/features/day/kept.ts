/**
 * What was chosen on a day and not saved: an entry's «Ripeti» (PL-44), the day's bar (BD-46), a
 * key of a thing's day (W-219), a day taken out of a repeat whose answer never came. In memory,
 * so there again when the day is, and gone when the app is shut. Written on a tap only, never
 * while drawing: the server's copy stays empty.
 */
import type { DayPulled, RepeatDraft } from "@lifeos/kit";
import type { Lost } from "./ask-once";
import type { RepeatsKept } from "./repeat";

/** By thing, day, part and key: the hour or the repeat chosen, and its commands never answered. */
type DayKept = { hour?: number; repeat?: RepeatDraft; lost: Lost };

type TotalKept = { draft?: DayPulled | undefined; lost: Lost };

export const kept = {
  /** By entry. */
  repeats: new Map() as RepeatsKept,
  /** By day: what was pulled, and its commands whose answer never came. */
  totals: new Map<string, TotalKept>(),
  /** A thing's days in its box (W-219): `<thing>|<day>|<part>|<key>`. */
  days: new Map<string, DayKept>(),
  /** By blocco and day. */
  skips: new Map<string, { lost: Lost }>(),
};
