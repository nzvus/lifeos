/**
 * core/plans/stands-for.ts — a day taken out of a repeat by its entry (PL-44 «that day only»): one
 * planned by hand stands for the repeat of its thing that day, so put in the Cestino it takes that
 * repeat's name, as the row the repeat would have written. Written once a day, a trashed one
 * included (PL-40), it does not come back on that day, whatever the repeat becomes later. Part of
 * the command that bins it (`entries/trash.ts`): its «Annulla» takes the name off too. One whose
 * foods are changed takes it before (`keepRepeat`, `entries/lines.ts`), and so does an acqua, or
 * another kind the day may have many of, about to leave the hour it stands for the repeat at.
 */
import { and, eq, exists, isNull, sql } from "drizzle-orm";
import { clockFrom, clockJson } from "../day/read";
import { pgError, UNIQUE_VIOLATION } from "../db/pg-error";
import { entries, settings } from "../db/schema";
import { together } from "../db/together";
import type { IsoDate } from "../engines/time";
import { ownedBy } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { partBounds } from "../entries/day-part";
import type { Writer } from "../verbs/writer";
import { blockParts, blocksFrom, liveBlockIds, oneThing } from "./blocks";
import { oneOfMany } from "./repeat-kind";
import {
  byFoods,
  categoriesAsked,
  categoriesFrom,
  dayEntriesAsked,
  foodsAsked,
  foodsFrom,
  planEntriesFrom,
  runningOn,
  standsOn,
  writtenAsked,
  writtenFrom,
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
  const { clocks, ...rows } = await together(db, {
    ...blockParts(db, owner),
    clocks: db.select({ set: clockJson }).from(settings).where(ownedBy(settings, owner)),
  });
  const blocks = blocksFrom(rows);
  const repeats = new Set(blocks.filter(oneThing).map((b) => b.id));
  if (!repeats.size) return;
  const byHand = planned.filter(
    (r) => !r.blockId || !runningOn(blocks, r.day as IsoDate).has(r.blockId),
  );
  if (!byHand.length) return;
  const { clock, roleBounds } = clockFrom(clocks[0]?.set);
  const bounds = partBounds(clock.boundaryMin, roleBounds);
  for (const day of new Set(byHand.map((r) => r.day as IsoDate))) {
    const ids = byHand.filter((r) => r.day === day).map((r) => r.id);
    // the day's entries, what they say and hold, and what the repeats wrote there, at once
    const on = dayEntriesAsked(db, owner, day, ids).as("on");
    const its = db.select({ id: on.id }).from(on);
    const read = await together(db, {
      there: dayEntriesAsked(db, owner, day, ids),
      said: categoriesAsked(db, owner, its),
      foods: foodsAsked(db, owner, its),
      wrote: writtenAsked(db, owner, eq(entries.day, day)),
    });
    const there = categoriesFrom(planEntriesFrom(read.there, clock, day), read.said);
    const held = foodsFrom(there, byFoods(there, blocks), read.foods);
    const { written, binned } = writtenFrom(read.wrote, clock, blocks);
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

/** The entry `keepRepeat` names, to be asked with a verb's own read: none when there is no repeat to stand for. */
export const repeatAsked = ({ db, owner }: Writer, id: string) =>
  db
    .select({
      id: entries.id,
      day: entries.day,
      status: entries.status,
      parentId: entries.parentId,
      blockId: entries.blockId,
      source: entries.source,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.id, id),
        eq(entries.status, "planned"),
        isNull(entries.blockId),
        isNull(entries.deletedAt),
        exists(liveBlockIds(db, owner)),
      ),
    );

/**
 * One planned by hand, about to lose or take a food: it stays the repeat's it stands for, whose
 * foods it may have no more, so taking a food out of a day never brings the repeat's own back.
 * `day`: the one it is on after; moved to another, it stands for nothing on the one it leaves.
 * `read`: what the verb read of it (`repeatAsked`).
 * shortcut: one repeated itself keeps its own name, and may let another's back; when it is seen.
 */
export async function keepRepeat(
  w: Writer,
  id: string,
  day?: string,
  read?: readonly Gone[],
) {
  const [row] = read ?? (await repeatAsked(w, id));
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
