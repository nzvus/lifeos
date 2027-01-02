/**
 * The day's pasti that keep full longer than the person's own like them, each with why (FD-51,
 * W-268): `core/food/keeps-longer` over the days a page holds already, no read of its own. Before a
 * session nothing is said: there a light pasto is the right one (`moment.ts`). Pure.
 */
import type { Day, DayItem } from "@lifeos/core/day";
import { keepsLonger, type KeepsLonger } from "@lifeos/core/food/keeps-longer";
import { momentOf } from "@lifeos/core/food/moment";

export function longerOn(
  items: readonly DayItem[],
  /** The days up to this one, it too. */
  days: readonly Pick<Day, "timed" | "untimed">[],
  estimates: ReadonlyMap<string, Record<string, string>>,
  /**
   * The foods whose estimates were asked: a pasto of another is no measure. The list, not the map:
   * a device holds more foods than the server asks, and both must say the same.
   */
  asked: ReadonlySet<string>,
): Record<string, KeepsLonger> {
  const eaten = days
    .flatMap((d) => [...d.timed, ...d.untimed])
    .filter((i) =>
      i.lines.every((l) =>
        [l.itemId, l.productId].every((id) => id == null || asked.has(id)),
      ),
    );
  return Object.fromEntries(
    items.flatMap((i) => {
      if (i.status === "skipped" || momentOf(i, items)) return [];
      const why = keepsLonger(i, eaten, estimates);
      return why ? [[i.id, why] as const] : [];
    }),
  );
}
