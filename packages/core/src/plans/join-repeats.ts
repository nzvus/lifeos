/**
 * core/plans/join-repeats.ts — two saved things made one, each with a repeat (PA-32 of W-286; PL-44):
 * at one hour or part of the day the repeats are one, on the days of both, as one moved onto another
 * is (`moveInto`); at another hour both stay. The kept thing may have two at that hour, on other days:
 * the one with most of its days takes it, and a day the other has stays the other's alone.
 */
import { and, eq } from "drizzle-orm";
import { clockFrom, clockJson } from "../day/read";
import { catalogValues, settings } from "../db/schema";
import { together } from "../db/together";
import { logicalDay } from "../engines/time";
import { ownedBy } from "../identity/owner";
import type { Writer } from "../verbs/writer";
import {
  blockParts,
  blocksFrom,
  daysOf,
  FROM,
  oneThing,
  parseRecurrence,
  WEEKDAYS,
  type Block,
} from "./blocks";
import { moveInto, recurrenceOn, standOf } from "./repeat";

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
  await w.send();
  const { set, ...rows } = await together(w.db, {
    ...blockParts(w.db, w.owner),
    set: w.db
      .select({ clock: clockJson })
      .from(settings)
      .where(ownedBy(settings, w.owner)),
  });
  const blocks = blocksFrom(rows).filter(oneThing);
  const kept = blocks.filter((b) => keepIds.includes(thingOf(b) ?? ""));
  const goes = blocks.filter(
    (b) => thingOf(b) === goneId && kept.some((k) => samePlace(b, k)),
  );
  if (!(await join()) || !goes.length) return;
  const { clock } = clockFrom(set[0]?.clock);
  const p = { today: logicalDay(at, clock), clock, at };
  const say = (b: Block, field: string, text: string) =>
    w.changeLater(
      catalogValues,
      and(eq(catalogValues.itemId, b.id), eq(catalogValues.field, field))!,
      { text },
    );
  // a second one into the same stands beside what the first left there
  const now = new Map(kept.map((b) => [b.id, b]));
  for (const own of goes) {
    const shared = (b: Block) => daysOf(own).filter((d) => daysOf(b).includes(d));
    const [into, ...rest] = [...now.values()]
      .filter((b) => samePlace(own, b))
      .sort((a, b) => shared(b).length - shared(a).length) as [Block, ...Block[]];
    // the first day of either, for each that has a day of it
    const since = (b: Block) =>
      own.from && b.from && own.from < b.from ? { ...b, from: own.from } : b;
    const others = rest.map((b) => (shared(b).length ? since(b) : b));
    await w.send();
    await moveInto(w, null, standOf(own), standOf(into), {
      ...p,
      others: others.map(standOf),
    });
    const theirs = others.flatMap(daysOf);
    const both = [...daysOf(into), ...daysOf(own).filter((d) => !theirs.includes(d))];
    const days = recurrenceOn(WEEKDAYS.filter((d) => both.includes(d)));
    await say(into, "recurrence", days);
    const next = { ...since(into), recurrence: parseRecurrence(days) ?? into.recurrence };
    for (const b of [next, ...others]) {
      if (b.from && b.from !== now.get(b.id)!.from) await say(b, FROM, b.from);
      now.set(b.id, b);
    }
  }
}
