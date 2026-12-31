/**
 * core/plans/day-blocks.ts — the Piano of one day from his blocchi (PL-40, MOD-32; change
 * 2026-11-07-piano, slice 4): the blocchi whose frequency falls on it (`blocksOn`, PL-20, a
 * rotation's item by its last done one, PL-02) and each live ciclo's step due with its routine
 * (PL-30, PL-33) — its blocchi «nel ciclo» when it holds them (Q-18 (a)) —, placed by the planning engine (E3 `apply`: a clock time, «N min dopo/prima»
 * its anchor's done time first, then its planned one, wake / bed, else the default time of
 * PL-10…12) and left out when the day already has its entry, any status (covered: an entry of its
 * object, or of its type and category, PL-03). Computed on read, nothing stored (PL-41).
 * `dayBlocks` is pure; `readPlanInput` gathers what it needs in three narrow queries.
 */
import {
  and,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems, entries, entryLines, entryValues } from "../db/schema";
import { dayMinute } from "../day/timeline";
import {
  apply,
  type Block as EngineBlock,
  type DayEntry,
  type When,
} from "../engines/planning";
import { addDays, wallToDay, type DayClock, type IsoDate } from "../engines/time";
import { readClock } from "../day/read";
import { partAt, partBounds, type DayPart, type PartBounds } from "../entries/day-part";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { blocksOn, kindAgain, readBlocks, type Block } from "./blocks";
import { thingId } from "./entry-thing";
import { among } from "./items";
import { oneOfMany } from "./repeat-kind";
import { entryMade } from "./repeat-thing";
import { heldThing } from "./things-held";

/** An entry as the Piano reads it: what it is of, when, and how it went. */
export type PlanEntry = {
  id: string;
  day: IsoDate;
  kind: string;
  /** What it is of (`repeat-thing.ts` `thingOf`): a run's percorso, a session's one esercizio too. */
  itemId: string | null;
  /** An activity's category («study»), when it has one. */
  category: string | null;
  minute: number | null;
  status: "planned" | "done" | "skipped";
  /** The blocco it was written from (PL-40), when it was. */
  blockId?: string | null;
  /** The foods of its lines, when its reader knows them: what a blocco of foods is covered by. */
  foods?: readonly string[];
};

/** A blocco's row of the day in the Cestino: that day is without it (PL-44); where it stood. */
export type Binned = { block: Block; minute: number | null };

/** What a blocco, or a ciclo's step, still plans on the day. */
export type PlannedBlock = {
  /** «block:<id>» or «step:<ciclo id>». */
  key: string;
  /** The blocco; null for a ciclo's step. */
  block: Block | null;
  /** The ciclo's step: its ciclo and its words. */
  step: { cycleId: string; label: string } | null;
  /** Its object that day (a rotation's turn, the step's routine); null for a type. */
  itemId: string | null;
  /** The entry kind it makes: its type, or its object's (a meal makes a meal). */
  kind: string;
  minute: number | null;
  /** The part of the day it is for, when that is its when (PL-10): it then has no minute. */
  part: DayPart | null;
  durationMin: number | null;
};

/** Where a planned one stands on its day: a clock time before the day's boundary is its night. */
export const startOf = (p: PlannedBlock, boundaryMin: number): number | null =>
  p.minute !== null && p.block?.when.kind === "time"
    ? wallToDay(p.minute, boundaryMin)
    : p.minute;

export type StepDue = {
  cycleId: string;
  label: string;
  itemId: string | null;
  /** Its blocchi «nel ciclo» (Q-18 (a)): planned as blocchi, each with its own when. */
  blockIds?: readonly string[];
  /** «Sposta questa volta» (PL-43): a line's minute that day, by blocco id («step» for the
   *  routine it holds directly); a line anchored to it follows. */
  at?: Readonly<Record<string, number>>;
};

const whenOf = (b: Block): When => {
  const w = b.when;
  if (w.kind === "time") return { type: "at", min: w.atMin };
  if (w.kind === "after")
    return { type: "after", anchor: "block:" + w.anchorId, offsetMin: w.offsetMin };
  if (w.kind === "before")
    return { type: "after", anchor: "block:" + w.anchorId, offsetMin: -w.offsetMin };
  if (w.kind === "wake") return { type: "afterWake", offsetMin: w.offsetMin };
  if (w.kind === "bed") return { type: "beforeBed", offsetMin: w.offsetMin };
  return { type: "unset" };
};

const category = (b: Block) =>
  typeof b.defaults["category"] === "string" ? b.defaults["category"] : null;

/** The same foods, whatever their order (a blocco of foods, PL-44). */
const sameFoods = (b: Block, v: PlanEntry) => {
  const own = (b.lines ?? []).flatMap((l) => (l.itemId ? [l.itemId] : []));
  return own.length > 0 && !!v.foods && own.sort().join() === [...v.foods].sort().join();
};

/** The blocchi that have started by the day: an entry linked to another stands for any it covers. */
export const runningOn = (blocks: readonly Block[], day: IsoDate): ReadonlySet<string> =>
  new Set(blocks.filter((b) => !b.from || day >= b.from).map((b) => b.id));

/**
 * An entry covers a blocco when it is of one of its objects, or of its type (and category); one of
 * foods (PL-44) when it is of the same saved meal or the same foods, never by its type alone.
 */
export const covers = (b: Block, v: PlanEntry) =>
  b.lines
    ? v.kind === b.kind && ((!!b.of && v.itemId === b.of) || sameFoods(b, v))
    : b.kind
      ? v.kind === b.kind && (category(b) === null || v.category === category(b))
      : v.itemId !== null && b.items.some((i) => i.itemId === v.itemId);

/** What a blocco of a pasto is done by: that one, or any other ricetta of it (PA-31, MOD-21). */
const isIts = (b: Block, own: string, id: string) =>
  own === id || !!b.ways?.[own]?.includes(id);

/** Whether an entry is of another ricetta of the pasto a blocco repeats: it does it too. */
const doesIt = (b: Block, v: PlanEntry) =>
  v.itemId !== null &&
  (b.lines
    ? v.kind === b.kind && !!b.of && isIts(b, b.of, v.itemId)
    : !b.kind && b.items.some((i) => isIts(b, i.itemId, v.itemId!)));

const registry = kindRegistry();
const isOneOfMany = (b: Block) =>
  kindAgain(b) && registry.has(b.kind!) && oneOfMany(registry.get(b.kind!));

/** Whether an entry is at a blocco's own hour. */
const atItsHour = ({ when: w }: Block, { minute }: PlanEntry) =>
  w.kind === "time" &&
  minute !== null &&
  w.atMin % 1440 === ((minute % 1440) + 1440) % 1440;

/** Whether an entry's hour is inside a blocco's part of the day. */
export const inItsPart = (
  { when: w }: Pick<Block, "when">,
  minute: number | null,
  bounds: PartBounds | undefined,
) =>
  w.kind === "part" && minute !== null && !!bounds && partAt(bounds, minute) === w.part;

/**
 * Which entry stands for which blocco (one entry, one blocco), by entry id. One written from a
 * blocco is that blocco's, whatever it holds now; one repeated by hand (PL-44) still stands for
 * another's: its own starts the day after, or was stopped. Then the one at a blocco's hour; one
 * put again where a blocco was taken out (`binned`) is that one again, the others still due; then
 * any; of a kind that comes many times a day (`oneOfMany`), one inside its part of the day alone
 * (`bounds`: the parts' hours). Each time what it holds goes first, then another ricetta of its
 * pasto (`doesIt`): that ricetta's own repeat has it before the pasto's. `due`: those not written that day. The entries are taken by hour,
 * whatever order they were read in: a phone and the server must answer the same.
 */
export function coveredBy(
  dayEntries: readonly PlanEntry[],
  due: readonly Block[],
  running: ReadonlySet<string>,
  binned: readonly Binned[] = [],
  bounds?: PartBounds | undefined,
): Map<string, string> {
  const used = new Map<string, string>();
  const byHour = [...dayEntries].sort(
    (a, b) => (a.minute ?? 1e9) - (b.minute ?? 1e9) || (a.id < b.id ? -1 : 1),
  );
  for (const v of byHour)
    if (v.blockId && running.has(v.blockId)) used.set(v.id, v.blockId);
  /** Those of them no entry that fits stands for. */
  const left = <T extends { block: Block }>(
    of: readonly T[],
    fits: (b: T, v: PlanEntry) => boolean,
  ) =>
    [covers, doesIt].reduce(
      (still, does) =>
        still.filter((b) => {
          const v = byHour.find((x) => !used.has(x.id) && does(b.block, x) && fits(b, x));
          if (v) used.set(v.id, b.block.id);
          return !v;
        }),
      of,
    );
  const later = left(
    due.map((block) => ({ block })),
    ({ block }, v) => atItsHour(block, v),
  );
  left(binned, ({ minute }, v) => v.minute === minute);
  left(later, ({ block: b }, v) => !isOneOfMany(b) || inItsPart(b, v.minute, bounds));
  return used;
}

/** Which entry stands for which of the blocchi that fall on the day, by entry id. */
export const standsOn = (
  day: IsoDate,
  dayEntries: readonly PlanEntry[],
  p: Pick<DayBlocksInput, "blocks" | "written" | "binned" | "bounds">,
) =>
  coveredBy(
    dayEntries,
    blocksOn(p.blocks, day).flatMap(({ block: b }) => (p.written.has(b.id) ? [] : [b])),
    runningOn(p.blocks, day),
    p.binned,
    p.bounds,
  );

/** Each rotation's last done object before the day (PL-02), by blocco id. */
export function lastDone(
  blocks: readonly Block[],
  history: readonly PlanEntry[],
): Map<string, string> {
  const out = new Map<string, string>();
  const done = history
    .filter((v) => v.status === "done" && v.itemId !== null)
    .sort((a, b) => a.day.localeCompare(b.day) || (a.minute ?? 0) - (b.minute ?? 0));
  for (const b of blocks.filter((x) => x.items.length > 1))
    for (const v of done) {
      // a ricetta eaten is its pasto's turn
      const its =
        b.items.find((i) => i.itemId === v.itemId) ??
        b.items.find((i) => isIts(b, i.itemId, v.itemId!));
      if (its) out.set(b.id, its.itemId);
    }
  return out;
}

export function dayBlocks(p: {
  day: IsoDate;
  blocks: readonly Block[];
  /** The entry kind an object makes (a meal a meal, a routine a session); null when none. */
  kindOf: (itemId: string) => string | null;
  /** The objects still live: an archived one leaves a rotation (PL-02). */
  live?: ReadonlySet<string>;
  /** The day's entries, any status. */
  voci: readonly PlanEntry[];
  /** The blocchi written on the day already, a trashed entry included: never twice (PL-40). */
  written?: ReadonlySet<string>;
  /** Of those, the ones taken out of the day: what is put there again stands for them. */
  binned?: readonly Binned[];
  /** The hours of the day's parts, when a repeat of one stands in them (`coveredBy`). */
  bounds?: PartBounds | undefined;
  /** The entries of the days before: the default time (PL-12) and the rotations' turn (PL-02). */
  history: readonly PlanEntry[];
  /** Each ciclo's step due that day, not a rest and not skipped (PL-31…33). */
  steps?: readonly StepDue[];
  wake?: number;
  bed?: number;
}): PlannedBlock[] {
  // A step that holds blocchi «nel ciclo» plans them (PL-30, Q-18 (a)), each with its own
  // when («30 min prima di» another); a step that holds a routine plans it as the step's row.
  const stepOf = new Map<string, StepDue>();
  for (const s of p.steps ?? [])
    for (const id of s.blockIds ?? []) if (!stepOf.has(id)) stepOf.set(id, s);
  // A blocco «nel ciclo» anchored to one of them comes with it (Q-24 (a)): the caffè «30 min
  // prima di» the Push. Chains follow (caffè before water before Push); a loop ends.
  for (let grew = true; grew;) {
    grew = false;
    for (const b of p.blocks) {
      const w = b.when;
      if (b.recurrence.type !== "inCycle" || stepOf.has(b.id)) continue;
      if (w.kind !== "after" && w.kind !== "before") continue;
      const s = stepOf.get(w.anchorId);
      if (s) {
        stepOf.set(b.id, s);
        grew = true;
      }
    }
  }
  const last = lastDone(p.blocks, p.history);
  // A blocco that holds nothing (no live object, no type) plans nothing.
  const due = [
    ...blocksOn(p.blocks, p.day, last, p.live),
    ...blocksOn(
      p.blocks
        .filter((b) => stepOf.has(b.id))
        .map((b) => ({ ...b, recurrence: { type: "daily" } as const })),
      p.day,
      last,
      p.live,
    ),
  ].filter(
    (d, i, all) =>
      (d.block.kind !== null || d.itemId !== null) &&
      !p.written?.has(d.block.id) &&
      all.findIndex((x) => x.block.id === d.block.id) === i,
  );
  const stepRows = (p.steps ?? []).filter((s) => (s.blockIds ?? []).length === 0);
  // «Sposta questa volta» (PL-43): that line at its new minute this day only.
  const movedTo = (s: StepDue | undefined, line: string): When | null => {
    const min = s?.at?.[line];
    return min === undefined ? null : { type: "at", min };
  };
  const kindOf = (b: Block, itemId: string | null) =>
    b.kind ?? (itemId ? p.kindOf(itemId) : null) ?? "";
  const engine: EngineBlock[] = [
    ...due.map(({ block: b, itemId }) => ({
      id: "block:" + b.id,
      kind: kindOf(b, itemId),
      item: itemId ?? undefined,
      when: movedTo(stepOf.get(b.id), b.id) ?? whenOf(b),
      durationMin: b.durationMin ?? undefined,
    })),
    ...stepRows.map((s) => ({
      id: "step:" + s.cycleId,
      kind: (s.itemId ? p.kindOf(s.itemId) : null) ?? "",
      item: s.itemId ?? undefined,
      when: movedTo(s, "step") ?? ({ type: "unset" } as When),
    })),
  ];
  const running = runningOn(p.blocks, p.day);
  // Which entry covers which blocco (one entry, one blocco): the engine reads it as `fromBlock`.
  const coverOf = (planEntries: readonly PlanEntry[], withSteps: boolean) => {
    const used = new Map(
      [
        ...coveredBy(
          planEntries,
          due.map((d) => d.block),
          running,
          withSteps ? p.binned : [],
          p.bounds,
        ),
      ].map(([id, b]) => [id, "block:" + b]),
    );
    const take = (key: string, fits: (v: PlanEntry) => boolean) => {
      const v = planEntries.find((x) => !used.has(x.id) && fits(x));
      if (v) used.set(v.id, key);
    };
    if (withSteps)
      for (const s of stepRows) {
        const kind = s.itemId ? p.kindOf(s.itemId) : null;
        if (kind) take("step:" + s.cycleId, (v) => v.kind === kind);
      }
    return used;
  };
  const asEntries = (
    planEntries: readonly PlanEntry[],
    withSteps: boolean,
  ): DayEntry[] => {
    const used = coverOf(planEntries, withSteps);
    return planEntries.map((v) => ({
      id: v.id,
      kind: v.kind,
      item: v.itemId ?? undefined,
      day: v.day,
      at: v.minute ?? undefined,
      status: v.status,
      fromBlock: used.get(v.id),
    }));
  };
  const planned = apply(
    engine,
    {
      date: p.day,
      entries: asEntries(p.voci, true),
      history: p.history.flatMap((v) =>
        // A past day's entry counts for its blocco by what it is of (PL-12 «that blocco»).
        asEntries([v], false),
      ),
      wake: p.wake,
      bed: p.bed,
    },
    (() => {
      let n = 0;
      return () => String(n++);
    })(),
  );
  const byKey = new Map(due.map((d) => ["block:" + d.block.id, d.block]));
  const steps = new Map(stepRows.map((s) => ["step:" + s.cycleId, s]));
  return planned
    .map((e) => {
      const key = e.fromBlock!;
      const block = byKey.get(key) ?? null;
      const step = steps.get(key) ?? (block ? stepOf.get(block.id) : undefined);
      const part = block?.when.kind === "part" ? block.when.part : null;
      return {
        key,
        block,
        step: step ? { cycleId: step.cycleId, label: step.label } : null,
        itemId: e.item ?? null,
        kind: e.kind,
        // moved for this day only (PL-43), it has a minute; else a part of the day has none
        minute:
          part && !movedTo(stepOf.get(block!.id), block!.id) ? null : (e.at ?? null),
        part,
        durationMin: e.durationMin ?? null,
      };
    })
    .sort((a, b) => (a.minute ?? 1e9) - (b.minute ?? 1e9));
}

/** The day's live top-level entries as the Piano reads them (written ones with their blocco). */
export async function readDayEntries(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
  /** These too, though in the Cestino. */
  also: readonly string[] = [],
): Promise<PlanEntry[]> {
  return planEntriesFrom(await dayEntriesAsked(db, owner, day, also), clock, day);
}

/** An entry's columns the Piano reads. */
const PLAN_COLUMNS = {
  id: entries.id,
  kind: entries.kind,
  itemId: thingId,
  blockId: entries.blockId,
  startAt: entries.startAt,
  status: entries.status,
};

const topOn = (owner: Owner, day: IsoDate) =>
  and(ownedBy(entries, owner), eq(entries.day, day), isNull(entries.parentId));
/** `readDayEntries`' rows, asked. */
export const dayEntriesAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  day: IsoDate,
  also: readonly string[] = [],
) =>
  db
    .select(PLAN_COLUMNS)
    .from(entries)
    .where(
      and(
        topOn(owner, day),
        or(isNull(entries.deletedAt), inArray(entries.id, [...also])),
      ),
    );
/** Their ids, as a select inside another. */
export const dayEntryIds = (db: Pick<Db, "select">, owner: Owner, day: IsoDate) =>
  db
    .select({ id: entries.id })
    .from(entries)
    .where(and(topOn(owner, day), isNull(entries.deletedAt)));

/** The live entries of the 28 days before `day`, asked. */
export const pastAsked = (db: Pick<Db, "select">, owner: Owner, day: IsoDate) =>
  db
    .select({ ...PLAN_COLUMNS, day: entries.day })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        gte(entries.day, addDays(day, -PLAN_HISTORY_DAYS)),
        lt(entries.day, day),
        isNull(entries.parentId),
        isNull(entries.deletedAt),
      ),
    );

/** Rows of `PLAN_COLUMNS` as the Piano's entries; `day`: theirs, when they do not say it. */
export function planEntriesFrom(
  rows: readonly (Awaited<ReturnType<typeof dayEntriesAsked>>[number] & {
    day?: string;
  })[],
  clock: DayClock,
  day?: IsoDate,
): PlanEntry[] {
  return rows.map((v) => {
    const on = (v.day ?? day) as IsoDate;
    return {
      id: v.id,
      day: on,
      kind: v.kind,
      itemId: v.itemId,
      category: null,
      minute: v.startAt ? dayMinute(v.startAt, on, clock) : null,
      status: v.status,
      blockId: v.blockId,
    };
  });
}

/**
 * The blocchi written on the days from…to, a trashed entry included (PL-40: never twice), each
 * row with its day; `binned`: those in the Cestino, of a blocco still there.
 */
export async function writtenOn(
  db: Db,
  owner: Owner,
  [from, to]: readonly [IsoDate, IsoDate],
  clock: DayClock,
  blocks: readonly Block[] | Promise<readonly Block[]>,
) {
  const days = and(gte(entries.day, from), lte(entries.day, to));
  return writtenFrom(await writtenAsked(db, owner, days), clock, await blocks);
}

/** `writtenOn`'s rows, asked, of the days said. */
export const writtenAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  days: SQL | undefined,
) =>
  db
    .select({
      day: entries.day,
      blockId: entries.blockId,
      startAt: entries.startAt,
      deletedAt: entries.deletedAt,
    })
    .from(entries)
    .where(and(ownedBy(entries, owner), days, isNotNull(entries.blockId)));

export function writtenFrom(
  rows: Awaited<ReturnType<typeof writtenAsked>>,
  clock: DayClock,
  blocks: readonly Block[],
) {
  const written = rows.map((r) => ({ ...r, blockId: r.blockId! }));
  const byId = new Map(blocks.map((b) => [b.id, b]));
  const binned = written.flatMap(({ day, blockId, startAt, deletedAt }) => {
    const block = deletedAt && byId.get(blockId);
    const minute = startAt ? dayMinute(startAt, day, clock) : null;
    return block ? [{ day, block, minute }] : [];
  });
  return { written, binned };
}

/** How far back the Piano reads his entries: four of each weekday (PL-12) and a rotation's turn. */
export const PLAN_HISTORY_DAYS = 28;

export type PlanItem = {
  name: string;
  catalog: string;
  kind: string | null;
  live: boolean;
};

/** Whether a repeat of a part of the day has to know which of many is its own. */
export const needsBounds = (blocks: readonly Block[]) =>
  blocks.some((b) => b.when.kind === "part" && isOneOfMany(b));

/**
 * What `dayBlocks` needs besides the day's own entries: his live blocchi, the objects they and the
 * steps hold (name, the entry kind they make, still live), and the entries of the 28 days before
 * `day`, narrow (no values but an activity's category is not read: a type blocco with a
 * category takes its type's time in history).
 */
export async function readPlanInput(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
  stepItems: readonly string[] = [],
) {
  const blocksRead = readBlocks(db, owner);
  const [blocks, past, { written, binned }] = await Promise.all([
    blocksRead,
    pastAsked(db, owner, day),
    writtenOn(db, owner, [day, day], clock, blocksRead),
  ]);
  // the parts' hours, read only where a repeat has to know which acqua is its own (W-283)
  const inPart = needsBounds(blocks);
  const [items, set] = await Promise.all([
    readPlanItems(db, owner, [
      ...new Set([...blocks.flatMap((b) => b.items.map((i) => i.itemId)), ...stepItems]),
    ]),
    inPart ? readClock(db, owner) : null,
  ]);
  return {
    blocks,
    items,
    history: planEntriesFrom(past, clock),
    written: new Set(written.map((r) => r.blockId)),
    binned,
    bounds: set ? partBounds(clock.boundaryMin, set.roleBounds) : undefined,
  };
}

/** The Piano's input of one day, as `readPlanInput` answers it. */
export type DayBlocksInput = Awaited<ReturnType<typeof readPlanInput>>;

/** His objects by id, as the Piano reads them (name, the kind they make, still live). */
const readPlanItems = async (db: Db, owner: Owner, ids: readonly string[]) =>
  planItemsFrom(ids.length === 0 ? [] : await planItemsAsked(db, owner, ids));

/** `planItemsFrom`'s rows, asked; the objects by id, or by a select of ids. */
export const planItemsAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  ids: readonly string[] | SQLWrapper,
) =>
  db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      is: heldThing(owner, sql`${catalogItems.id}`),
    })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, owner), among(catalogItems.id, ids)));

export function planItemsFrom(
  rows: Awaited<ReturnType<typeof planItemsAsked>>,
): Map<string, PlanItem> {
  return new Map<string, PlanItem>(
    rows.map((r) => [
      r.id,
      {
        name: r.name,
        catalog: r.catalog,
        kind: entryMade(r.catalog)?.kind ?? null,
        live: !r.is?.gone,
      },
    ]),
  );
}

/**
 * A handed input (`writeDayPlanAnd`, read-door 5f, Q-616 (a)) with the ciclo steps' objects it
 * did not read: only those not among its items are read (none when every step holds a blocco's
 * object), so the answer is `readPlanInput(…, stepItems)`'s. The items are looked up by id, never
 * by their order.
 */
export async function planInputWith(
  db: Db,
  owner: Owner,
  input: DayBlocksInput,
  stepItems: readonly string[],
): Promise<DayBlocksInput> {
  const missing = [...new Set(stepItems.filter((id) => !input.items.has(id)))];
  if (missing.length === 0) return input;
  const more = await readPlanItems(db, owner, missing);
  return { ...input, items: new Map([...input.items, ...more]) };
}

/**
 * The foods of the day's entries no running blocco has, when a blocco of foods is there to be
 * covered by one (PL-44): one narrow read, none on a day with no such blocco or no such entry.
 */
export async function foodsOf<T extends PlanEntry>(
  db: Db,
  owner: Owner,
  dayEntries: T[],
  { blocks }: { blocks: readonly Block[] },
): Promise<T[]> {
  const ids = byFoods(dayEntries, blocks);
  return ids.length === 0
    ? dayEntries
    : foodsFrom(dayEntries, ids, await foodsAsked(db, owner, ids));
}

/** The entries whose foods say which blocco they stand for. */
export function byFoods(dayEntries: readonly PlanEntry[], blocks: readonly Block[]) {
  const kinds = new Set(blocks.flatMap((b) => (b.lines ? [b.kind] : [])));
  if (kinds.size === 0) return [];
  return dayEntries.flatMap((v) =>
    kinds.has(v.kind) && !(v.blockId && runningOn(blocks, v.day).has(v.blockId))
      ? [v.id]
      : [],
  );
}

/** The foods of these entries, asked; by id, or by a select of ids. */
export const foodsAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  ids: readonly string[] | SQLWrapper,
) =>
  db
    .select({ entryId: entryLines.entryId, itemId: entryLines.itemId })
    .from(entryLines)
    .where(and(ownedBy(entryLines, owner), among(entryLines.entryId, ids)));

export function foodsFrom<T extends PlanEntry>(
  dayEntries: T[],
  ids: readonly string[],
  rows: Awaited<ReturnType<typeof foodsAsked>>,
): T[] {
  const foods = (id: string) =>
    rows.flatMap((r) => (r.entryId === id && r.itemId ? [r.itemId] : []));
  return dayEntries.map((v) => (ids.includes(v.id) ? { ...v, foods: foods(v.id) } : v));
}

/** The entries's activity categories (one narrow read), for a type blocco with a category. */
export async function categories<T extends PlanEntry>(
  db: Db,
  owner: Owner,
  dayEntries: readonly T[],
): Promise<T[]> {
  if (dayEntries.length === 0) return [];
  const ids = dayEntries.map((v) => v.id);
  return categoriesFrom(dayEntries, await categoriesAsked(db, owner, ids));
}

/** The categories of these entries, asked; by id, or by a select of ids. */
export const categoriesAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  ids: readonly string[] | SQLWrapper,
) =>
  db
    .select({ entryId: entryValues.entryId, text: entryValues.text })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, owner),
        eq(entryValues.field, "category"),
        isNotNull(entryValues.text),
        among(entryValues.entryId, ids),
      ),
    );

export function categoriesFrom<T extends PlanEntry>(
  dayEntries: readonly T[],
  rows: Awaited<ReturnType<typeof categoriesAsked>>,
): T[] {
  const of = new Map(rows.map((r) => [r.entryId, r.text]));
  return dayEntries.map((v) => ({ ...v, category: of.get(v.id) ?? null }));
}
