/**
 * core/plans/write-day.ts — the Piano written into today (PL-40, MOD-33; Q-17 (a), change
 * 2026-11-07-piano): on the first read of a day as today, each blocco that falls on it and the
 * day does not cover yet becomes a planned entry carrying its `block_id` (source «template»):
 * a meal as a meal with the meal's foods and the blocco's servings, a routine as a planned
 * session, a type as an entry of that type with its defaults (an activity's category), at the
 * time `dayBlocks` gives it; a blocco of foods (PL-44) as an entry of its kind with them, a
 * routine with its exercises, one for a part of the day with that part and no hour. Never twice: a blocco with an entry on the day — even trashed («Togli»)
 * — is not written again (the unique index on day + blocco holds it too). What cannot be written
 * (a route, a saved estimate, a type whose required fields have no default, a ciclo's step
 * until its blocchi exist, Q-18) stays a computed row. Days to come and past days are never
 * written (PL-41, DT-03).
 */
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { pgError, UNIQUE_VIOLATION } from "../db/pg-error";
import {
  catalogItems,
  catalogParts,
  entries,
  entryLines,
  entryValues,
} from "../db/schema";
import { readClock, readUserKinds } from "../day";
import { dayMinute } from "../day/timeline";
import type { DayClock, IsoDate } from "../engines/time";
import { checkEntry, createEntry, type CheckedEntry } from "../entries";
import { DAY_PART, DAY_PARTS, partBounds, type DayPart } from "../entries/day-part";
import { checkedEntry } from "../entries/inputs";
import { createEntryVerb } from "../entries/write";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import { everyWay } from "../food/ways";
import { ESTIMATE_CONFIDENCE, recipeLines } from "../food/meal";
import { onUsualBrand } from "../food/usual-brand";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry, type Kind } from "../kinds";
import { loggedAs } from "../kinds/catalog";
import { call, defineVerb } from "../verbs/door";
import { blocksOn, readBlocks, type Block } from "./blocks";
import {
  coveredBy,
  covers,
  dayBlocks,
  readPlanInput,
  runningOn,
  startOf,
  type PlanEntry,
  type DayBlocksInput,
  type PlannedBlock,
  writtenOn,
} from "./day-blocks";
import { linesOn } from "./repeat-lines";

/** The day's live top-level entries as the Piano reads them (written ones with their blocco). */
async function readDayEntries(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
): Promise<PlanEntry[]> {
  const rows = await db
    .select({
      id: entries.id,
      kind: entries.kind,
      itemId: entries.itemId,
      startAt: entries.startAt,
      status: entries.status,
      blockId: entries.blockId,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.day, day),
        isNull(entries.parentId),
        isNull(entries.deletedAt),
      ),
    );
  return rows.map((r) => ({
    id: r.id,
    day,
    kind: r.kind,
    itemId: r.itemId,
    category: null,
    minute: r.startAt ? dayMinute(r.startAt, day, clock) : null,
    status: r.status,
    blockId: r.blockId,
  }));
}

/** The hour (a wall minute) or the part of the day a thing is repeated at. */
type Place = { minute: number } | { part: DayPart };
/** Whether a blocco's own hour, or part of the day, is this one. */
export const standsAt = ({ when: w }: Block, place: Place) =>
  "part" in place
    ? w.kind === "part" && w.part === place.part
    : w.kind === "time" && w.atMin % 1440 === place.minute;
/** `id`: the blocco the entry stands for; `at`: the one that repeats its thing at a place. */
export type RepeatsOf = { id: string | null; at: (place: Place) => string | null };

/** Whether a blocco comes back by days and holds one thing: a repeat (PL-44). */
export const oneThing = (b: Block) =>
  (b.recurrence.type === "daily" || b.recurrence.type === "weekdays") &&
  (!!b.lines || (b.kind === null && b.items.length === 1));

/**
 * The repeats there are of an entry's thing, among the blocchi that come back by days and hold
 * this one thing (PL-44), whatever the day it is asked from: the same thing at the same hour or
 * part is the same repeat, or it would be planned twice. Its own is that one, else the one it
 * fulfils that day; never a type's, a rotation, a ciclo's.
 */
export async function repeatsOf(
  db: Db,
  owner: Owner,
  id: string,
  day: IsoDate,
  clock: DayClock,
): Promise<RepeatsOf> {
  const none: RepeatsOf = { id: null, at: () => null };
  const blocks = await readBlocks(db, owner);
  if (!blocks.some(oneThing)) return none;
  // it is judged by what it holds: with its own blocco its foods would not be read
  const dayEntries = (await readDayEntries(db, owner, day, clock)).map((v) =>
    v.id === id ? { ...v, blockId: null } : v,
  );
  const known = await foodsOf(db, owner, await categories(db, owner, dayEntries), {
    blocks,
  });
  const entry = known.find((v) => v.id === id);
  const its = entry ? blocks.filter((b) => oneThing(b) && covers(b, entry)) : [];
  if (!entry || !its.length) return none;
  const at = (place: Place) => its.find((b) => standsAt(b, place))?.id ?? null;
  if (entry.minute !== null) {
    const minute = entry.minute;
    let same = at({ minute: ((minute % 1440) + 1440) % 1440 });
    if (!same && its.some((b) => b.when.kind === "part")) {
      const { roleBounds } = await readClock(db, owner);
      const bounds = partBounds(clock.boundaryMin, roleBounds);
      const part = DAY_PARTS.find((p) => minute >= bounds[p][0] && minute < bounds[p][1]);
      same = part ? at({ part }) : null;
    }
    if (same) return { id: same, at };
  }
  const written = await writtenOn(db, owner, day);
  const due = blocksOn(blocks, day).flatMap(({ block }) =>
    written.has(block.id) ? [] : [block],
  );
  const stands = coveredBy(known, due, runningOn(blocks, day)).get(id);
  return { id: its.find((b) => b.id === stands)?.id ?? null, at };
}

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
      if (exercises.length)
        await call(db, owner, writePlannedSessionVerb, { e, exercises });
      else await createEntry(db, owner, e);
      n++;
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

/** What the Piano still has to write on the day over these entries (`held`), in its order. */
export async function plannedRows(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
  held: readonly PlanEntry[],
  input: DayBlocksInput,
): Promise<PlannedRow[]> {
  const planned = dayBlocks({
    day,
    blocks: input.blocks,
    kindOf: (id) => input.items.get(id)?.kind ?? null,
    live: new Set([...input.items].flatMap(([id, it]) => (it.live ? [id] : []))),
    voci: held,
    written: input.written,
    history: input.history,
  }).filter((p) => p.block !== null);
  if (planned.length === 0) return [];
  const registry = kindRegistry(await readUserKinds(db, owner));
  // How an object's entry is made, from its catalog type (MOD-14, `loggedAs`): a meal's with
  // its lines, a routine's as a plain session; another object (a route) is not written.
  const madeOf = (itemId: string) => {
    const it = input.items.get(itemId);
    return it ? (loggedAs(it.catalog)?.parts ?? null) : null;
  };
  const needsMeal = planned.some((p) => p.itemId && madeOf(p.itemId) === "lines");
  const needsFood = needsMeal || planned.some((p) => p.block!.lines);
  const choices = needsFood ? await readFoodChoices(db, owner, day) : [];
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
    planned.flatMap((p) =>
      p.itemId && madeOf(p.itemId) === "children" ? [p.itemId] : [],
    ),
  );
  return planned.flatMap((p) => {
    const e = entryOf(
      p,
      registry.get(p.kind),
      clock,
      day,
      madeOf,
      (id) => lines.get(id) ?? null,
      repeated.get(p.block!.id),
    );
    const own = (p.itemId && exercises.get(p.itemId)) || [];
    return e ? [{ e: { ...e, blockId: p.block!.id }, exercises: own }] : [];
  });
}

/**
 * A planned session with its routine's exercises, in order, as one started from it has them
 * (`startSession`): the gym opens on them, not on an empty session.
 */
export const writePlannedSessionVerb = defineVerb({
  name: "writePlannedSession",
  input: z.object({ e: checkedEntry, exercises: z.array(z.string()) }),
  write: async (w, { e, exercises }) => {
    const id = await createEntryVerb.write(w, e, null);
    const made = await w.add(
      entries,
      exercises.map((itemId) => ({
        kind: "session_exercise",
        day: e.day,
        status: "planned" as const,
        parentId: id,
        itemId,
        source: "typed" as const,
      })),
    );
    await w.add(
      entryValues,
      made.map((x, i) => ({ entryId: x.id, field: "position", num: String(i) })),
    );
    return id;
  },
});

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

/** What one planned blocco is written as, or null when it cannot be an entry by itself. */
function entryOf(
  p: PlannedBlock,
  kind: Kind,
  clock: DayClock,
  day: IsoDate,
  madeOf: (itemId: string) => "lines" | "children" | null,
  linesOf: (recipeId: string) => CheckedEntry["lines"] | null,
  /** A blocco of foods' own lines (PL-44). */
  own?: NonNullable<CheckedEntry["lines"]>,
): CheckedEntry | null {
  const b = p.block!;
  const made = p.itemId ? madeOf(p.itemId) : null;
  // A blocco of an object makes an entry of that object's kind; one with no such entry (a
  // route) is not written by itself.
  if (p.itemId && made === null) return null;
  const lines = own ?? (p.itemId && made === "lines" ? linesOf(p.itemId) : undefined);
  if (lines === null) return null;
  const minute = startOf(p, clock.boundaryMin);
  const quantity = b.items.find((i) => i.itemId === p.itemId)?.quantity ?? null;
  const values: Record<string, string> = {
    ...Object.fromEntries(
      Object.entries(b.defaults).filter(
        (x): x is [string, string] => typeof x[1] === "string",
      ),
    ),
    ...(lines && quantity ? { servings: String(Number(quantity)) } : {}),
  };
  const checked = checkEntry(
    kind,
    {
      day,
      status: "planned",
      startMin: minute,
      endMin: minute !== null && b.durationMin ? minute + b.durationMin : null,
      values,
      note: "",
    },
    clock,
  );
  if (!checked.ok) return null;
  return {
    ...checked.entry,
    ...(lines ? { lines } : {}),
    ...(p.itemId ? { itemId: p.itemId } : own && b.of ? { itemId: b.of } : {}),
    ...(own && values["estimated"] === "true" ? { confidence: ESTIMATE_CONFIDENCE } : {}),
    values:
      p.part && minute === null
        ? [...checked.entry.values, { field: DAY_PART, text: p.part }]
        : checked.entry.values,
  };
}

/**
 * The foods of the day's entries no running blocco has, when a blocco of foods is there to be covered by
 * one (PL-44): one narrow read, none on a day with no such blocco or no such entry.
 */
async function foodsOf(
  db: Db,
  owner: Owner,
  dayEntries: PlanEntry[],
  { blocks }: Pick<DayBlocksInput, "blocks">,
): Promise<PlanEntry[]> {
  const kinds = new Set(blocks.flatMap((b) => (b.lines ? [b.kind] : [])));
  if (kinds.size === 0) return dayEntries;
  const ids = dayEntries.flatMap((v) =>
    kinds.has(v.kind) && !(v.blockId && runningOn(blocks, v.day).has(v.blockId))
      ? [v.id]
      : [],
  );
  if (ids.length === 0) return dayEntries;
  const rows = await db
    .select({ entryId: entryLines.entryId, itemId: entryLines.itemId })
    .from(entryLines)
    .where(and(ownedBy(entryLines, owner), inArray(entryLines.entryId, ids)));
  const foods = (id: string) =>
    rows.flatMap((r) => (r.entryId === id && r.itemId ? [r.itemId] : []));
  return dayEntries.map((v) => (ids.includes(v.id) ? { ...v, foods: foods(v.id) } : v));
}

/** The entries's activity categories (one narrow read), for a type blocco with a category. */
async function categories(
  db: Db,
  owner: Owner,
  dayEntries: readonly PlanEntry[],
): Promise<PlanEntry[]> {
  if (dayEntries.length === 0) return [];
  const rows = await db
    .select({ entryId: entryValues.entryId, text: entryValues.text })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, owner),
        eq(entryValues.field, "category"),
        isNotNull(entryValues.text),
        inArray(
          entryValues.entryId,
          dayEntries.map((v) => v.id),
        ),
      ),
    );
  const of = new Map(rows.map((r) => [r.entryId, r.text]));
  return dayEntries.map((v) => ({ ...v, category: of.get(v.id) ?? null }));
}
