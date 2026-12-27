/**
 * core/plans/stands-for.ts — a day taken out of a repeat by its entry (PL-44 «that day only»): one
 * planned by hand stands for the repeat of its thing that day, so put in the Cestino it takes that
 * repeat's name, as the row the repeat would have written. Written once a day, a trashed one
 * included (PL-40), it does not come back on that day, whatever the repeat becomes later. Part of
 * the command that bins it (`entries/trash.ts`): its «Annulla» takes the name off too. One whose
 * foods are changed takes it before (`keepRepeat`, `entries/lines.ts`), and so does an acqua, or
 * another kind the day may have many of, about to leave the hour it stands for the repeat at.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { readClock } from "../day/read";
import { pgError, UNIQUE_VIOLATION } from "../db/pg-error";
import { entries } from "../db/schema";
import type { IsoDate } from "../engines/time";
import { ownedBy } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { partBounds } from "../entries/day-part";
import type { Writer } from "../verbs/writer";
import { oneThing, readBlocks } from "./blocks";
import { oneOfMany } from "./repeat-kind";
import {
  categories,
  foodsOf,
  readDayEntries,
  runningOn,
  standsOn,
  writtenOn,
} from "./day-blocks";

type Gone = Pick<
  typeof entries.$inferSelect,
  "id" | "day" | "status" | "parentId" | "blockId" | "source"
>;

/**
 * Of the entries a command has just binned, or is about to change, those planned by hand: each its
 * repeat's row. One repeated itself, its own repeat not begun that day or stopped, stood for
 * another's (`coveredBy`) and takes that name; a row a repeat wrote never does: it goes with its own.
 */
export async function nameRepeats(w: Writer, gone: readonly Gone[]) {
  const planned = gone.filter(
    (r) =>
      r.status === "planned" && !r.parentId && (!r.blockId || r.source !== "template"),
  );
  if (!planned.length) return;
  const { db, owner } = w;
  const blocks = await readBlocks(db, owner);
  const repeats = new Set(blocks.filter(oneThing).map((b) => b.id));
  if (!repeats.size) return;
  const byHand = planned.filter(
    (r) => !r.blockId || !runningOn(blocks, r.day as IsoDate).has(r.blockId),
  );
  if (!byHand.length) return;
  const { clock, roleBounds } = await readClock(db, owner);
  const bounds = partBounds(clock.boundaryMin, roleBounds);
  for (const day of new Set(byHand.map((r) => r.day as IsoDate))) {
    const ids = byHand.filter((r) => r.day === day).map((r) => r.id);
    const there = await readDayEntries(db, owner, day, clock, ids);
    const held = await foodsOf(db, owner, await categories(db, owner, there), { blocks });
    const { written, binned } = await writtenOn(db, owner, [day, day], clock, blocks);
    const has = new Set(written.map((r) => r.blockId));
    // taken out of the day: only what was on it, not the entry itself by its own repeat's name
    const running = runningOn(blocks, day);
    const out = binned.filter((b) => running.has(b.block.id));
    const stands = standsOn(day, held, { blocks, written: has, binned: out, bounds });
    for (const id of ids) {
      const its = stands.get(id);
      if (its && repeats.has(its) && !has.has(its)) await nameRow(w, id, its);
    }
  }
}

/**
 * One planned by hand, about to lose or take a food: it stays the repeat's it stands for, whose
 * foods it may have no more, so taking a food out of a day never brings the repeat's own back.
 * `day`: the one it is on after; moved to another, it stands for nothing on the one it leaves.
 * shortcut: one repeated itself keeps its own name, and may let another's back; when it is seen.
 */
export async function keepRepeat(w: Writer, id: string, day?: string) {
  const unnamed = and(eq(entries.id, id), isNull(entries.blockId));
  const [row] = await w.db
    .select()
    .from(entries)
    .where(and(ownedBy(entries, w.owner), unnamed, isNull(entries.deletedAt)));
  if (row && (!day || row.day === day)) await nameRepeats(w, [row]);
}

const registry = kindRegistry();
/** Whether an entry of the kind stands for a repeat by its hour alone (`coveredBy`). */
export const manyADay = (kind: string) =>
  registry.has(kind) && oneOfMany(registry.get(kind));

/** The row named, unless another screen has just written that repeat's: then it goes unnamed. */
export async function nameRow(w: Writer, id: string, blockId: string) {
  await w.db.execute(sql`savepoint name_row`);
  try {
    await w.change(entries, eq(entries.id, id), { blockId });
  } catch (e) {
    if (pgError(e)?.code !== UNIQUE_VIOLATION) throw e;
    await w.db.execute(sql`rollback to savepoint name_row`);
  }
}
