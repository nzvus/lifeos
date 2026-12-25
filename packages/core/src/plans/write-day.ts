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
import { readUserKinds } from "../day";
import { dayMinute } from "../day/timeline";
import type { DayClock, IsoDate } from "../engines/time";
import { checkEntry, createEntry, type CheckedEntry } from "../entries";
import { DAY_PART } from "../entries/day-part";
import { checkedEntry } from "../entries/inputs";
import { createEntryVerb } from "../entries/write";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import { everyWay } from "../food/ways";
import { ESTIMATE_CONFIDENCE, recipeLines } from "../food/meal";
import { onUsualBrand } from "../food/usual-brand";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry, type Kind } from "../kinds";
import { typeOfItem } from "../kinds/catalog";
import { call, defineVerb } from "../verbs/door";
import { blocksOn, readBlocks, type Block } from "./blocks";
import {
  coveredBy,
  dayBlocks,
  readPlanInput,
  runningOn,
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

/**
 * The blocco an entry of the day stands for, when that one comes back by days and holds this one
 * thing (PL-44): repeating the entry is changing it, or the thing would be planned twice. Null
 * for any other: a type's, a rotation, a ciclo's, one already written that day.
 */
export async function repeatOf(
  db: Db,
  owner: Owner,
  id: string,
  day: IsoDate,
  clock: DayClock,
): Promise<string | null> {
  const blocks = await readBlocks(db, owner);
  const oneThing = (b: Block) =>
    (b.recurrence.type === "daily" || b.recurrence.type === "weekdays") &&
    (!!b.lines || (b.kind === null && b.items.length === 1));
  if (!blocks.some(oneThing)) return null;
  const dayEntries = await readDayEntries(db, owner, day, clock);
  const known = await foodsOf(db, owner, await categories(db, owner, dayEntries), {
    blocks,
  });
  const written = await writtenOn(db, owner, day);
  const due = blocksOn(blocks, day).flatMap(({ block }) =>
    written.has(block.id) ? [] : [block],
  );
  const its = coveredBy(known, due, runningOn(blocks, day)).get(id);
  return blocks.some((b) => b.id === its && oneThing(b)) ? its! : null;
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
  const [dayEntries, input] = await Promise.all([
    readDayEntries(db, owner, day, clock),
    readPlanInput(db, owner, day, clock),
  ]);
  // An activity entry of today with its category covers a blocco of that category: read them.
  const withCategory = await foodsOf(
    db,
    owner,
    await categories(db, owner, dayEntries),
    input,
  );
  const planned = dayBlocks({
    day,
    blocks: input.blocks,
    kindOf: (id) => input.items.get(id)?.kind ?? null,
    live: new Set([...input.items].flatMap(([id, it]) => (it.live ? [id] : []))),
    voci: withCategory,
    written: input.written,
    history: input.history,
  }).filter((p) => p.block !== null);
  if (planned.length === 0) return { wrote: 0, input };
  const registry = kindRegistry(await readUserKinds(db, owner));
  // How an object's entry is made, from its catalog type (MOD-14 `savedFrom`): a meal's with
  // its lines, a routine's as a plain session; another object (a route) is not written.
  const madeOf = (itemId: string) => {
    const it = input.items.get(itemId);
    return it ? (typeOfItem(it.catalog)?.savedFrom?.parts ?? null) : null;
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
  let n = 0;
  const onDay = new Set(input.written);
  for (const p of planned) {
    const e = entryOf(
      p,
      registry.get(p.kind),
      clock,
      day,
      madeOf,
      (id) => lines.get(id) ?? null,
      repeated.get(p.block!.id),
    );
    if (!e) continue;
    const written = { ...e, blockId: p.block!.id };
    const own = (p.itemId && exercises.get(p.itemId)) || [];
    try {
      if (own.length)
        await call(db, owner, writePlannedSessionVerb, { e: written, exercises: own });
      else await createEntry(db, owner, written);
      n++;
    } catch (err) {
      // Another tab wrote it first: never twice (PL-40).
      if (pgError(err)?.code !== UNIQUE_VIOLATION) throw err;
    }
    onDay.add(p.block!.id);
  }
  return { wrote: n, input: { ...input, written: onDay } };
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
  // a clock time before the day's boundary is the night at its end (`setEntryTime`'s rule)
  const minute =
    p.minute !== null && p.minute < clock.boundaryMin && b.when.kind === "time"
      ? p.minute + 1440
      : p.minute;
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
