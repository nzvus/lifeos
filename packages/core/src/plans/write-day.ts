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
import { and, eq, inArray, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { pgError, UNIQUE_VIOLATION } from "../db/pg-error";
import { catalogItems, catalogParts, entries, entryValues } from "../db/schema";
import { readUserKinds } from "../day";
import type { DayClock, IsoDate } from "../engines/time";
import { checkEntry, type CheckedEntry } from "../entries";
import { DAY_PART } from "../entries/day-part";
import { checkedEntry, time } from "../entries/inputs";
import { entryLater } from "../entries/write";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import { everyWay } from "../food/ways";
import { ESTIMATE_CONFIDENCE, recipeLines } from "../food/meal";
import { onUsualBrand } from "../food/usual-brand";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry, type Kind } from "../kinds";
import { itemValues } from "../catalog/item-values";
import { runExercise, usualMinutes } from "../training/run";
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
import { kindAgain, type Block } from "./blocks";
import { spanAt } from "./repeat-kind";
import type { KnownClock } from "./plan-day-once";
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
  const { held, input } = await readPlanDay(db, owner, day, clock);
  let n = 0;
  const onDay = new Set(input.written);
  for (const { e, exercises } of await plannedRows(db, owner, day, clock, held, input)) {
    try {
      const p = { e, exercises, ifLive: true };
      if (await call(db, owner, writePlannedSessionVerb, p)) n++;
    } catch (err) {
      // Another tab wrote it first: never twice (PL-40).
      if (pgError(err)?.code !== UNIQUE_VIOLATION) throw err;
    }
    onDay.add(e.blockId);
  }
  return { wrote: n, input: { ...input, written: onDay } };
}

/**
 * The day's entries with what says which blocco each stands for (its category, its foods), and
 * the Piano's input. `more`: a thing that is no blocco yet, whose foods must be read too.
 */
export async function readPlanDay(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
  more: readonly Block[] = [],
): Promise<{ held: PlanEntry[]; input: DayBlocksInput }> {
  const [dayEntries, input] = await Promise.all([
    readDayEntries(db, owner, day, clock),
    readPlanInput(db, owner, day, clock),
  ]);
  // An activity entry of today with its category covers a blocco of that category: read them.
  const known = await categories(db, owner, dayEntries);
  const blocks = [...input.blocks, ...more];
  return { held: await foodsOf(db, owner, known, { blocks }), input };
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
  /** `only`: this blocco's row alone, nothing read for the others; `known`: the clock's row, read. */
  p: { only?: string; known?: KnownClock } = {},
): Promise<PlannedRow[]> {
  const planned = planOn(day, held, input).filter(
    ({ block }) => !p.only || block!.id === p.only,
  );
  if (planned.length === 0) return [];
  const registry = kindRegistry(await readUserKinds(db, owner));
  // How an object's entry is made, from its catalog type (`entryMade`): a meal's with its lines,
  // a routine's or an esercizio's as a plain session, a percorso's along it.
  const madeOf = ({ itemId, block }: PlannedBlock) => {
    const it = itemId ? input.items.get(itemId) : undefined;
    return it && writesItself(block!, it.catalog) ? entryMade(it.catalog)!.made : null;
  };
  const needsMeal = planned.some((p) => madeOf(p) === "lines");
  const needsFood = needsMeal || planned.some((p) => p.block!.lines);
  const choices = needsFood
    ? await readFoodChoices(db, owner, day, undefined, p.known)
    : [];
  const recipes = needsMeal
    ? everyWay(await readRecipeChoices(db, owner, day, choices))
    : [];
  const byKey = new Map(choices.map((c) => [c.key, c]));
  // a meal's lines as a tap writes them (`logThing`): on the pack each ingredient names, else
  // his usual brand · confezione (Q-302 (a)), as eaten after its preset preps (Q-410 (a))
  const lines = new Map<string, NonNullable<CheckedEntry["lines"]>>();
  for (const p of planned) {
    const r = p.itemId ? recipes.find((x) => x.recipeId === p.itemId) : undefined;
    if (!r || r.estimate || r.parts.length === 0 || lines.has(r.recipeId)) continue;
    const got = recipeLines(r, byKey);
    if (got)
      lines.set(
        r.recipeId,
        await onUsualBrand(db, owner, day, got.lines, choices, got.stati),
      );
  }
  // a blocco of foods: its lines on that day's values, by blocco
  const repeated = new Map<string, NonNullable<CheckedEntry["lines"]>>();
  for (const { block } of planned)
    if (block!.lines)
      repeated.set(block!.id, await linesOn(db, owner, day, block!.lines, choices));
  const exercises = await exercisesOf(
    db,
    owner,
    planned.flatMap((p) => (madeOf(p) === "children" ? [p.itemId!] : [])),
  );
  const along = await alongOf(
    db,
    owner,
    planned.flatMap((p) => (madeOf(p) === "along" ? [p.itemId!] : [])),
  );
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
    /** Only while its blocco is live: a stop beside this one comes before it, or after (W-287). */
    ifLive: z.boolean().optional(),
  }),
  /** Its id; null: its blocco was stopped meanwhile, nothing written. */
  write: async (w, { e, exercises, binned, ifLive }): Promise<string | null> => {
    if (ifLive && e.blockId && !(await heldLive(w, e.blockId))) return null;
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

/**
 * Whether the blocco is live, held so to the end of the command.
 * shortcut: one whose hour or days changed since the day was read is written where they were; read
 * the day again under the lock when it is seen.
 */
async function heldLive(w: Writer, blockId: string) {
  const live = and(isNull(catalogItems.archivedAt), isNull(catalogItems.deletedAt));
  const [row] = await w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, blockId), live))
    .for("share");
  return !!row;
}

/** These routines' live exercises, in order; nothing read when there is none. */
async function exercisesOf(db: Db, owner: Owner, routines: readonly string[]) {
  const out = new Map<string, string[]>();
  if (routines.length === 0) return out;
  const rows = await db
    .select({ of: catalogParts.itemId, id: catalogParts.partItemId })
    .from(catalogParts)
    .innerJoin(
      catalogItems,
      and(
        eq(catalogItems.id, catalogParts.partItemId),
        ownedBy(catalogItems, owner),
        isNull(catalogItems.archivedAt),
        isNull(catalogItems.deletedAt),
      ),
    )
    .where(and(ownedBy(catalogParts, owner), inArray(catalogParts.itemId, [...routines])))
    .orderBy(catalogParts.itemId, catalogParts.position);
  for (const r of rows) out.set(r.of, [...(out.get(r.of) ?? []), r.id]);
  return out;
}

/** A percorso as its add takes it (`logRoute`): a run's esercizio when it is one. */
export type Along = {
  values: Record<string, string>;
  minutes: number | null;
  run: { id: string; name: string } | null;
};

/** These percorsi as they are now; nothing read when there is none. */
export async function alongOf(db: Db, owner: Owner, ids: readonly string[]) {
  const out = new Map<string, Along>();
  if (ids.length === 0) return out;
  const rows = await itemValues(db, owner, ids);
  const its = (id: string) => rows.filter((v) => v.itemId === id);
  const runs = rows.some((v) => v.field === "mode" && v.text === "run");
  const run = runs ? await runExercise(db, owner) : undefined;
  for (const id of ids) {
    const said = Object.fromEntries(
      its(id).flatMap((v) => {
        const x = v.num === null ? v.text : String(Number(v.num));
        return x === null ? [] : [[v.field, x]];
      }),
    );
    const { mode = "mixed", distanceKm = "", walkingM = "", durationMin } = said;
    out.set(id, {
      values: { mode, distanceKm, walkingM },
      minutes: durationMin ? Number(durationMin) : null,
      run: mode === "run" ? (run ?? null) : null,
    });
  }
  return out;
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
