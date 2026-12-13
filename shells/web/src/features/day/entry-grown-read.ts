/**
 * What `voceGrown` needs, read once for a day (PAT-108, types-left §4): for each type on the
 * day with no builder of its own, its value's 28 days — one narrow read per such type — and
 * his goal on it. Gives back the day's builder.
 */
import type { DayItem } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { readNumbers, type Goal } from "@lifeos/core/goals";
import type { Owner } from "@lifeos/core/identity/owner";
import { rowGrown } from "@/features/box/plan";
import type { Grown } from "./session-grown";
import { REACH_DAYS, entryGrown } from "./entry-grown";

/** What the day's row-grown entries read: each type's field, its days, his «at least» goal. */
export type EntryGrownData = {
  date: IsoDate;
  histories: Map<string, Awaited<ReturnType<typeof readNumbers>>>;
  aims: Map<string, { value: number; weekdaysOnly: boolean } | null>;
};

export async function readEntryGrown(
  db: Db,
  owner: Owner,
  items: readonly DayItem[],
  goals: readonly Goal[] | null,
  date: IsoDate,
): Promise<EntryGrownData> {
  const grows = new Map(
    items.flatMap((i) => {
      const g = rowGrown(i.kind.key);
      return g ? [[i.kind.key, g.key] as const] : [];
    }),
  );
  const histories = new Map(
    await Promise.all(
      [...grows].map(
        async ([kind, field]) =>
          [
            kind,
            // a reach's chart looks back 90 days (one number a day)
            await readNumbers(
              db,
              owner,
              kind,
              field,
              addDays(date, -(REACH_DAYS - 1)),
              date,
            ),
          ] as const,
      ),
    ),
  );
  // «at least» a day; a goal of its weekdays only says so (`progress/steps.ts`)
  const aim = (kind: string) => {
    const g = goals?.find(
      (x) => x.source === kind && x.target === "at_least" && x.value !== null,
    );
    return g ? { value: g.value!, weekdaysOnly: g.metric["days"] === "weekdays" } : null;
  };
  return { date, histories, aims: new Map([...grows.keys()].map((k) => [k, aim(k)])) };
}

/** The day's builder from what `readVoceGrown` read: pure, so the rows can be kept (DT-63). */
export const entryGrownOf =
  (d: EntryGrownData) =>
  (i: DayItem, burn: string | null = null): Grown | null =>
    d.histories.has(i.kind.key)
      ? entryGrown(
          i,
          d.histories.get(i.kind.key)!,
          d.aims.get(i.kind.key) ?? null,
          d.date,
          burn,
        )
      : null;
