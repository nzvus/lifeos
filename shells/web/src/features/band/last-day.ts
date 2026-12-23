/** The last day the band's file knows, as its tiles show it (BD-44). Pure. */
import { BAND_FIELDS, type Fact } from "@lifeos/core/band";
import type { IsoDate } from "@lifeos/core/engines/time";

export type LastDay = {
  day: IsoDate;
  steps: { n: number; to: Date } | null;
  /** The longest of the day: a nap has no tile. */
  night: { from: Date; to: Date } | null;
  /** The first number the band gave of the body's day: the pulse at rest, when it has it. */
  vital: { field: (typeof BAND_FIELDS)["vitals"][number]; n: number } | null;
};

export function lastDay(facts: readonly Fact[]): LastDay | null {
  const day = facts.at(-1)?.day; // oldest first
  if (!day) return null;
  const out: LastDay = { day, steps: null, night: null, vital: null };
  for (const { more, values, startAt, endAt } of facts.filter((f) => f.day === day)) {
    if ("hours" in more)
      out.steps = { n: values["steps"] ?? 0, to: new Date(more.to * 1000) };
    else if ("minutes" in more) {
      if (!startAt || !endAt) continue;
      const was = out.night ? +out.night.to - +out.night.from : 0;
      if (+endAt - +startAt > was) out.night = { from: startAt, to: endAt };
    } else {
      const field = BAND_FIELDS.vitals.find((k) => values[k] !== undefined);
      if (field) out.vital = { field, n: values[field]! };
    }
  }
  return out;
}
