/**
 * What the Piano still plans on a day, as rows (PL-40; change 2026-11-07-piano), for Today and
 * Today · Piano: his blocchi and the day's ciclo steps (`core/plans` `readPlanInput`,
 * `dayBlocks`) against the day's entries, then `features/day/block-items`. Server only.
 */
import type { DayItem } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import type { DayClock, IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import { kindRegistry } from "@lifeos/core/kinds";
import { areaSlug, typeOfItem, typeSlug } from "@lifeos/core/kinds/catalog";
import {
  dayBlocks,
  planInputWith,
  readPlanInput,
  type CycleStepDue,
  type DayBlocksInput,
} from "@lifeos/core/plans";
import { thingOf } from "@lifeos/core/plans/repeat-thing";
import { blockItems, type PlanRow } from "@/features/day/block-items";
import { NAMES } from "@/features/day/words";

export async function planRows(
  db: Db,
  owner: Owner,
  p: {
    day: IsoDate;
    clock: DayClock;
    /** The day's entries, any status. */
    entries: readonly DayItem[];
    /** The day's ciclo steps (`readDayPlans`): rests and skipped ones plan nothing. */
    cycles: readonly CycleStepDue[];
    /** The minute now when the day is today; null for a day to come. */
    nowMinute: number | null;
    /** Today's input as `writeDayPlanAnd` handed it (read-door 5f, Q-616 (a)); else it is read. */
    input?: DayBlocksInput | undefined;
  },
): Promise<PlanRow[]> {
  const steps = p.cycles.filter((c) => !c.rest && !c.skipped);
  const stepItems = steps.flatMap((c) => (c.itemId ? [c.itemId] : []));
  const input = p.input
    ? await planInputWith(db, owner, p.input, stepItems)
    : await readPlanInput(db, owner, p.day, p.clock, stepItems);
  const registry = kindRegistry();
  return blockItems({
    day: p.day,
    planned: dayBlocks({
      day: p.day,
      blocks: input.blocks,
      kindOf: (id) => input.items.get(id)?.kind ?? null,
      live: new Set([...input.items].flatMap(([id, it]) => (it.live ? [id] : []))),
      voci: p.entries.map((i) => ({
        id: i.id,
        day: p.day,
        kind: i.kind.key,
        itemId: thingOf(i),
        category: i.subcategory,
        minute: i.minute,
        status: i.status,
        blockId: i.blockId,
        foods: i.lines.flatMap((l) => (l.itemId ? [l.itemId] : [])),
      })),
      written: input.written,
      binned: input.binned,
      bounds: input.bounds,
      history: input.history,
      steps: steps.map((c) => ({
        cycleId: c.cycleId,
        label: c.label,
        itemId: c.itemId,
        blockIds: c.blockIds,
        at: c.at,
      })),
    }),
    items: input.items,
    boundaryMin: p.clock.boundaryMin,
    nowMinute: p.nowMinute,
    cycleName: (id) => p.cycles.find((c) => c.cycleId === id)?.cycle,
    familyOf: (k) => registry.get(k).family,
    kindName: (k) => NAMES[k] ?? registry.get(k).name ?? k,
    objectOf: (catalog, id) => {
      const t = typeOfItem(catalog);
      return t
        ? { fam: t.hue, href: "/" + areaSlug(t) + "/" + typeSlug(t) + "/" + id }
        : null;
    },
  });
}
