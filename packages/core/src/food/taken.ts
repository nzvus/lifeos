/**
 * core/food/taken.ts — how many times each «assunzione» was taken on a day (the dock, PAT-99:
 * a chip leaves once its thing is taken as often as he usually takes it, Q-96 (a)). Pure.
 */
import { partOf } from "../kinds/signals";

const intakePart = partOf("kcal_eaten", "intakes");

export function takenOn(
  items: readonly {
    kind: { key: string };
    status: string;
    lines: readonly { itemId: string | null }[];
  }[],
): Map<string, number> {
  const taken = new Map<string, number>();
  for (const i of items)
    if (intakePart(i) && i.status === "done")
      for (const l of i.lines)
        if (l.itemId) taken.set(l.itemId, (taken.get(l.itemId) ?? 0) + 1);
  return taken;
}
