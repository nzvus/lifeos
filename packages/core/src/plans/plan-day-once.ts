/**
 * core/plans/plan-day-once.ts — `readPlanDay` (`write-day.ts`) in one statement, for a verb: it
 * reads inside its transaction, where nothing is kept, so a trip each is only a wait (W-280 (5)).
 * Oggi's page asks the same parts one by one, each kept until its own rows are written.
 */
import { and, eq, inArray } from "drizzle-orm";
import { clockFrom, clockJson } from "../day/read";
import type { Db } from "../db/db";
import { catalogParts, entries, settings } from "../db/schema";
import { together } from "../db/together";
import type { DayClock, IsoDate } from "../engines/time";
import { partBounds } from "../entries/day-part";
import { ownedBy, type Owner } from "../identity/owner";
import { blockParts, blocksFrom, liveBlockIds, type Block } from "./blocks";
import {
  byFoods,
  categoriesAsked,
  categoriesFrom,
  dayEntriesAsked,
  dayEntryIds,
  foodsAsked,
  foodsFrom,
  needsBounds,
  pastAsked,
  planEntriesFrom,
  planItemsAsked,
  planItemsFrom,
  writtenAsked,
  writtenFrom,
  type DayBlocksInput,
  type PlanEntry,
} from "./day-blocks";

/** The user's clock and bounds, as `readClock` answers them. */
export type KnownClock = ReturnType<typeof clockFrom>;

export async function readPlanDayOnce(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
  /** A thing that is no blocco yet, whose foods must be read too. */
  more: readonly Block[] = [],
): Promise<{ held: PlanEntry[]; input: DayBlocksInput; known: KnownClock }> {
  const ids = dayEntryIds(db, owner, day);
  const holds = db
    .select({ id: catalogParts.partItemId })
    .from(catalogParts)
    .where(
      and(
        ownedBy(catalogParts, owner),
        inArray(catalogParts.itemId, liveBlockIds(db, owner)),
      ),
    );
  const got = await together(db, {
    onDay: dayEntriesAsked(db, owner, day),
    categories: categoriesAsked(db, owner, ids),
    foods: foodsAsked(db, owner, ids),
    past: pastAsked(db, owner, day),
    written: writtenAsked(db, owner, eq(entries.day, day)),
    ...blockParts(db, owner),
    items: planItemsAsked(db, owner, holds),
    set: db.select({ of: clockJson }).from(settings).where(ownedBy(settings, owner)),
  });
  const known = clockFrom(got.set[0]?.of);
  const blocks = blocksFrom(got);
  const { written, binned } = writtenFrom(got.written, clock, blocks);
  const onDay = categoriesFrom(planEntriesFrom(got.onDay, clock, day), got.categories);
  return {
    held: foodsFrom(onDay, byFoods(onDay, [...blocks, ...more]), got.foods),
    input: {
      blocks,
      items: planItemsFrom(got.items),
      history: planEntriesFrom(got.past, clock),
      written: new Set(written.map((r) => r.blockId)),
      binned,
      bounds: needsBounds(blocks)
        ? partBounds(clock.boundaryMin, known.roleBounds)
        : undefined,
    },
    known,
  };
}
