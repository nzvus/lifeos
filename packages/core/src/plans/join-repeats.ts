/**
 * core/plans/join-repeats.ts — two saved things made one, each with a repeat (PA-32 of W-286; PL-44):
 * at one hour or part of the day the repeats are one, on the days of both, as one moved onto another
 * is (`moveInto`); at another hour both stay.
 */
import { and, eq } from "drizzle-orm";
import { readClock } from "../day/read";
import { catalogValues } from "../db/schema";
import { logicalDay } from "../engines/time";
import type { Writer } from "../verbs/writer";
import { FROM, oneThing, parseRecurrence, readBlocks, type Block } from "./blocks";
import { daysOf, moveInto, recurrenceOn, standOf, WEEKDAYS } from "./repeat";

/** The saved thing a repeat is of; null: of foods, or of a kind alone. */
const thingOf = (b: Block) => b.of ?? b.items[0]?.itemId ?? null;
const samePlace = (a: Block, b: Block) =>
  JSON.stringify(a.when) === JSON.stringify(b.when);

/**
 * The repeats of the one that goes, each into one of `keepIds` at its place, once `join` is done: they
 * are read before it moves what names them. `join` answers whether it joined; if not, nothing is.
 */
export async function joinRepeats(
  w: Writer,
  { goneId, keepIds, at }: { goneId: string; keepIds: readonly string[]; at: Date },
  join: () => Promise<boolean>,
): Promise<void> {
  const blocks = (await readBlocks(w.db, w.owner)).filter(oneThing);
  const pairs = blocks.flatMap((own) => {
    const into =
      thingOf(own) === goneId &&
      blocks.find((b) => keepIds.includes(thingOf(b) ?? "") && samePlace(own, b));
    return into ? [{ own, into }] : [];
  });
  if (!(await join()) || !pairs.length) return;
  const { clock } = await readClock(w.db, w.owner);
  const p = { today: logicalDay(at, clock), clock, at };
  const say = (b: Block, field: string, text: string) =>
    w.change(
      catalogValues,
      and(eq(catalogValues.itemId, b.id), eq(catalogValues.field, field))!,
      { text },
    );
  // a second one into the same stands beside what the first left there
  const now = new Map(pairs.map(({ into }) => [into.id, into]));
  for (const { own, into: read } of pairs) {
    const into = now.get(read.id)!;
    await moveInto(w, null, standOf(own), standOf(into), p);
    const both = [...daysOf(own), ...daysOf(into)];
    const days = recurrenceOn(WEEKDAYS.filter((d) => both.includes(d)));
    await say(into, "recurrence", days);
    // the first day of either
    const first = own.from && into.from && own.from < into.from ? own.from : null;
    if (first) await say(into, FROM, first);
    const recurrence = parseRecurrence(days) ?? into.recurrence;
    now.set(into.id, { ...into, recurrence, from: first ?? into.from ?? null });
  }
}
