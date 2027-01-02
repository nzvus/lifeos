/**
 * core/plans/write-day.ts — the Piano written into today (PL-40, MOD-33; Q-17 (a), change
 * 2026-11-07-piano): on the first read of a day as today, each blocco that falls on it and the
 * day does not cover yet becomes a planned entry carrying its `block_id` (source «template»):
 * a meal as a meal with the meal's foods and the blocco's servings, a routine as a planned
 * session, a type as an entry of that type with its defaults (an activity's category), at the
 * time `dayBlocks` gives it; a blocco of foods (PL-44) as an entry of its kind with them, a
 * routine with its exercises, one for a part of the day with that part and no hour; a kind alone
 * (W-283) with what comes back of it (`repeat-kind.ts`), a number only the user can say left to be
 * asked; an esercizio (W-283) as a session of it alone, a percorso as the tragitto or the run its
 * add writes (`logRoute`), with the percorso's values of that day and no set yet. Never twice: a
 * blocco with an entry on the day — even trashed («Togli») — is not written again (the unique index
 * on day + blocco holds it too). What cannot be written (a percorso no «Ripeti» put there, a saved
 * estimate, a type whose required fields have no default, a ciclo's step until its blocchi exist,
 * Q-18) stays a computed row. Days to come and past days are never
 * written (PL-41, DT-03).
 */
import { and, eq, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { pgError, UNIQUE_VIOLATION } from "../db/pg-error";
import { catalogItems, entries, entryValues } from "../db/schema";
import type { DayClock, IsoDate } from "../engines/time";
import { checkEntry, type CheckedEntry } from "../entries";
import { DAY_PART } from "../entries/day-part";
import { checkedEntry, time } from "../entries/inputs";
import { entryLater } from "../entries/write";
import { dishWeight, type DishWeight } from "../food/dish-weight";
import { ESTIMATE_CONFIDENCE, recipeLines } from "../food/meal";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry, type Kind } from "../kinds";
import { usualMinutes } from "../training/run";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import {
  categories,
  dayBlocks,
  foodsOf,
  readDayEntries,
  readPlanInput,
  startOf,
  type PlanEntry,
  type DayBlocksInput,
  type PlannedBlock,
} from "./day-blocks";
import { blockParts, blocksFrom, kindAgain } from "./blocks";
import { spanAt } from "./repeat-kind";
import type { KnownClock } from "./plan-day-once";
import { readPlanned, readPlannedOnce, type Along } from "./planned-reads";
import { linesOn } from "./repeat-lines";
import { entryMade, RUN_OF, writesItself, type MadeAs } from "./repeat-thing";

/** The planned written today (how many); 0 when nothing was due or all is covered. */
export async function writeDayPlan(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
): Promise<number> {
  return (await writeDayPlanAnd(db, owner, day, clock)).wrote;
}

/**
 * `writeDayPlan`, and the Piano's input it read, as `readPlanInput` would read it after the
 * writes (read-door 5f, Q-616 (a)): Oggi plans the rest of today from it, not reading it again.
 * The writes touch only today's entries; of what the input holds that is `written`, so the
 * blocchi written now join it — and those another tab wrote first (the unique index): they are
 * on the day too. The blocchi, their objects and the days before are not written.
 */
export async function writeDayPlanAnd(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
): Promise<{ wrote: number; input: DayBlocksInput }> {
  let n = 0;
  for (let read = 1; ; read += 1) {
    const { held, input } = await readPlanDay(db, owner, day, clock);
    const rows = await plannedRows(db, owner, day, clock, held, input);
    const onDay = new Set(input.written);
    let moved = false;
    for (const { e, exercises } of rows) {
      const as = JSON.stringify(input.blocks.find((b) => b.id === e.blockId));
      try {
        if (await call(db, owner, writePlannedSessionVerb, { e, exercises, as })) n++;
      } catch (err) {
        if (err instanceof Moved) {
          moved = true;
          continue;
        }
        // Another tab wrote it first: never twice (PL-40).
        if (pgError(err)?.code !== UNIQUE_VIOLATION) throw err;
      }
      onDay.add(e.blockId);
    }
    // changed at each read: left for the next opening, a computed row till then
    if (!moved || read === READS)
      return { wrote: n, input: { ...input, written: onDay } };
  }
}

/** How often the day is read when a blocco of it changes meanwhile (W-287 (4)). */
const READS = 3;
/** A blocco is no more as the day was read: its row is not written. */
class Moved extends Error {}

/**
 * The day's entries with what says which blocco each stands for (its category, its foods), and
 * the Piano's input.
 */
export async function readPlanDay(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
): Promise<{ held: PlanEntry[]; input: DayBlocksInput }> {
  const [dayEntries, input] = await Promise.all([
    readDayEntries(db, owner, day, clock),
    readPlanInput(db, owner, day, clock),
  ]);
  // An activity entry of today with its category covers a blocco of that category: read them.
  const known = await categories(db, owner, dayEntries);
  return { held: await foodsOf(db, owner, known, input), input };
}

/** A blocco's entry of a day, as it is written; `exercises`: its routine's. */
export type PlannedRow = {
  e: CheckedEntry & { blockId: string };
  exercises: string[];
};

/** What the Piano still plans on the day over these entries (`held`): pure, nothing read. */
export const planOn = (
  day: IsoDate,
  held: readonly PlanEntry[],
  input: DayBlocksInput,
): PlannedBlock[] =>
  dayBlocks({
    day,
    blocks: input.blocks,
    kindOf: (id) => input.items.get(id)?.kind ?? null,
    live: new Set([...input.items].flatMap(([id, it]) => (it.live ? [id] : []))),
    voci: held,
    written: input.written,
    binned: input.binned,
    bounds: input.bounds,
    history: input.history,
  }).filter((p) => p.block !== null);

/** What the Piano still has to write on the day over these entries (`held`), in its order. */
export async function plannedRows(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
  held: readonly PlanEntry[],
  input: DayBlocksInput,
  /**
   * `only`: this blocco's row alone, nothing read for the others; `known`: a verb's, the clock's row
   * read with the day (`readPlanDayOnce`), and then the rest is asked in one statement too; `hold`:
   * that verb's Writer, told the things those rows name, locked as they are read.
   */
  p: { only?: string; known?: KnownClock; hold?: Writer } = {},
): Promise<PlannedRow[]> {
  const planned = planOn(day, held, input).filter(
    ({ block }) => !p.only || block!.id === p.only,
  );
  if (planned.length === 0) return [];
  // How an object's entry is made, from its catalog type (`entryMade`): a meal's with its lines,
  // a routine's or an esercizio's as a plain session, a percorso's along it.
  const madeOf = ({ itemId, block }: PlannedBlock) => {
    const it = itemId ? input.items.get(itemId) : undefined;
    return it && writesItself(block!, it.catalog) ? entryMade(it.catalog)!.made : null;
  };
  const ids = (made: MadeAs) =>
    planned.flatMap((p) => (madeOf(p) === made ? [p.itemId!] : []));
  const due = {
    foods: planned.flatMap((p) => (p.block!.lines ?? []).flatMap((l) => l.itemId ?? [])),
    meals: ids("lines"),
    routines: ids("children"),
    routes: ids("along"),
  };
  const once = p.known && { known: p.known, hold: !!p.hold };
  const got = once ? await readPlannedOnce(db, owner, day, due, once) : null;
  if (got) p.hold?.holds(got.held);
  const { kinds, choices, recipes, onBrand, exercises, along } =
    got ?? (await readPlanned(db, owner, day, due));
  const registry = kindRegistry(kinds);
  const byKey = new Map(choices.map((c) => [c.key, c]));
  // a meal's lines as a tap writes them (`logThing`): on the pack each ingredient names, else
  // his usual brand · confezione (Q-302 (a)), as eaten after its preset preps (Q-410 (a))
  const lines = new Map<string, NonNullable<CheckedEntry["lines"]>>();
  for (const p of planned) {
    const r = p.itemId ? recipes.find((x) => x.recipeId === p.itemId) : undefined;
    if (!r || r.estimate || r.parts.length === 0 || lines.has(r.recipeId)) continue;
    const got = recipeLines(r, byKey);
    if (got) lines.set(r.recipeId, await onBrand(got.lines, choices, got.stati));
  }
  // a blocco of foods: its lines on that day's values, by blocco
  const repeated = new Map<string, NonNullable<CheckedEntry["lines"]>>();
  for (const { block } of planned)
    if (block!.lines)
      repeated.set(block!.id, await linesOn(block!.lines, choices, onBrand));
  return planned.flatMap((p) => {
    const made = madeOf(p);
    const way = made === "along" ? along.get(p.itemId!) : undefined;
    const e = entryOf(
      p,
      registry.get(way?.run ? "session" : p.kind),
      clock,
      day,
      made,
      (id) => lines.get(id) ?? null,
      recipes.find((x) => x.recipeId === p.itemId)?.cooked,
      repeated.get(p.block!.id),
      way,
    );
    const own =
      made === "one"
        ? [p.itemId!]
        : way?.run
          ? [way.run.id]
          : (exercises.get(p.itemId ?? "") ?? []);
    return e ? [{ e: { ...e, blockId: p.block!.id }, exercises: own }] : [];
  });
}

/**
 * A planned session with its routine's exercises, in order, as one started from it has them
 * (`startSession`): the gym opens on them, not on an empty session.
 */
export const writePlannedSessionVerb = defineVerb({
  name: "writePlannedSession",
  input: z.object({
    e: checkedEntry,
    exercises: z.array(z.string()),
    /** In the Cestino from the start, as taken out at this hour (`trashPlanned`). */
    binned: time.optional(),
    /**
     * Its blocco as the day was read (`Block`, JSON), and only while it is so: a stop or a change
     * beside this one comes before it, or after (W-287).
     */
    as: z.string().optional(),
  }),
  /** Its id; null: its blocco was stopped meanwhile, nothing written. */
  write: async (w, { e, exercises, binned, as }): Promise<string | null> => {
    if (as && e.blockId && !(await heldAs(w, e.blockId, as))) return null;
    const id = crypto.randomUUID();
    await entryLater(w, id, e, binned);
    const made = exercises.map((itemId) => ({
      id: crypto.randomUUID(),
      kind: "session_exercise",
      day: e.day,
      status: "planned" as const,
      parentId: id,
      itemId,
      source: "typed" as const,
      ...(binned ? { deletedAt: binned } : {}),
    }));
    await w.addLater(entries, made);
    await w.addLater(
      entryValues,
      made.map((x, i) => ({ entryId: x.id, field: "position", num: String(i) })),
    );
    return id;
  },
});

/** Whether the blocco is live, held so to the end of the command; one no more `as` it was read throws. */
async function heldAs(w: Writer, blockId: string, as: string) {
  const live = and(isNull(catalogItems.archivedAt), isNull(catalogItems.deletedAt));
  const [row] = await w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, blockId), live))
    .for("share");
  if (!row) return false;
  // a statement of its own: it sees what the one that held the blocco wrote; with the owner's lock,
  // as a food it repeats may be joined into another beside it (W-280 (6))
  const [now] = blocksFrom(await w.underLock(blockParts(w.db, w.owner, [blockId])));
  if (JSON.stringify(now) !== as) throw new Moved(blockId);
  return true;
}

/** What one planned blocco is written as, or null when it cannot be an entry by itself. */
function entryOf(
  p: PlannedBlock,
  kind: Kind,
  clock: DayClock,
  day: IsoDate,
  /** How its object's entry is made; null: it holds none, or one with no such entry. */
  made: MadeAs | null,
  linesOf: (recipeId: string) => CheckedEntry["lines"] | null,
  /** What its ricetta weighs cooked, once weighed (W-159). */
  weight: DishWeight | undefined,
  /** A blocco of foods' own lines (PL-44). */
  own?: NonNullable<CheckedEntry["lines"]>,
  /** Its percorso, for a blocco of one. */
  way?: Along,
): CheckedEntry | null {
  const b = p.block!;
  // A blocco of an object makes an entry of that object's kind; one with no such entry is not
  // written by itself.
  if (p.itemId && made === null) return null;
  const lines = own ?? (p.itemId && made === "lines" ? linesOf(p.itemId) : undefined);
  if (lines === null) return null;
  const minute = startOf(p, clock.boundaryMin);
  const quantity = b.items.find((i) => i.itemId === p.itemId)?.quantity ?? null;
  const lasts = b.durationMin ?? (way ? (way.minutes ?? usualMinutes(!!way.run)) : null);
  const along = way?.run
    ? { label: way.run.name, durationMin: String(lasts) }
    : way?.values;
  const values: Record<string, string> = {
    ...Object.fromEntries(
      Object.entries(b.defaults).filter(
        (x): x is [string, string] => typeof x[1] === "string",
      ),
    ),
    ...(lines && quantity ? { servings: String(Number(quantity)) } : {}),
    ...along,
  };
  const again = kindAgain(b);
  const checked = checkEntry(
    kind,
    {
      day,
      status: "planned",
      startMin: minute,
      endMin: minute !== null && lasts ? minute + lasts : null,
      values,
      // a repeat's is the one its own voce had, in its defaults
      weight: lines ? (weight ?? dishWeight(b.defaults)) : undefined,
      note: "",
      forPart: p.part !== null,
      asks: again,
    },
    clock,
  );
  if (!checked.ok) return null;
  return {
    ...checked.entry,
    ...(again ? spanAt(kind, checked.entry.startAt, b.durationMin) : {}),
    ...(lines ? { lines } : {}),
    // a session of one esercizio, a run: what they are of is not the entry's own item
    ...(p.itemId && made !== "one" && !way?.run
      ? { itemId: p.itemId }
      : own && b.of
        ? { itemId: b.of }
        : {}),
    ...(own && values["estimated"] === "true" ? { confidence: ESTIMATE_CONFIDENCE } : {}),
    values: [
      ...checked.entry.values,
      ...(way?.run ? [{ field: RUN_OF, text: p.itemId! }] : []),
      ...(p.part && minute === null ? [{ field: DAY_PART, text: p.part }] : []),
    ],
  };
}
