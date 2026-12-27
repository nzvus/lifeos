/**
 * core/plans/thing-days.ts — the days of one thing (the change 2026-12-26-front-map,
 * `calendar.md`; W-219): when it was used, when it is planned, and the days only a repeat fills
 * (PL-40: worked out here, never written). A thing is a catalog item: a pasto with its ricette, a
 * cibo, an assunzione, a scheda, an esercizio, a percorso; which one is read from what holds its
 * id, never from a type's name (MOD-02).
 *
 * What a repeat fills is Oggi's own answer: `dayBlocks` over the same input, each day with its
 * 28 days before. Only from today on: a past day nobody opened stays empty (DT-03, PL-40). The
 * uses come from the read door's rows (PAT-114). However long the span, the statements are the
 * same: none is asked per day.
 * shortcut: a pasto held inside another pasto (MOD-23) is not one of its uses: the voce keeps the
 * foods, not the pasto they came from; when an entry's line names it.
 */
import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { unseen } from "../band/shown";
import { MAX_KIN_DEPTH } from "../catalog/family";
import type { ClockRead } from "../day";
import { dayMinute } from "../day/timeline";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, cycleStepItems, entries } from "../db/schema";
import { together } from "../db/together";
import { addDays, type IsoDate } from "../engines/time";
import { DAY_PART, dayPartOf, type DayPart } from "../entries/day-part";
import { pastState } from "../entries/timing";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { madeOf } from "../kinds/traits";
import { entryAsk, ROUTE_FIELD } from "../read/rows";
import { blockParts, blocksFrom, type Block } from "./blocks";
import {
  coveredBy,
  dayBlocks,
  PLAN_HISTORY_DAYS,
  planItemsAsked,
  planItemsFrom,
  runningOn,
  startOf,
  type DayBlocksInput,
  type PlanEntry,
  writtenAsked,
  writtenFrom,
} from "./day-blocks";
import { cycleParts, dayPlansFrom, type CycleRows } from "./read";
import { thingOf } from "./repeat-thing";

/** How many uses a page goes back by: the first one, and each «+N» before it. */
export const USES_BACK = 10;
/** How many days a page goes on by: after today, and each «+N» after them. */
export const DAYS_ON = 7;

/** Where in its day: a minute of the logical day (01:30 is 1530), else a part of it, else neither. */
type At = { minute: number | null; part: DayPart | null };

/** What the thing stands inside of that day: a cibo's pasto, an esercizio's session. */
export type ThingInside = {
  /** The voce it is part of; null where only a repeat fills the day. */
  id: string | null;
  /** Its saved thing's name, else its own; null for one with no name. */
  name: string | null;
};

/** One thing the opened day reads of a use: a food and how much, a percorso's minutes or metres. */
export type ThingShown = { of: string; n: number; unit: string };

export type ThingUse = At & {
  /** The voce: the thing's own, the pasto that holds the cibo, the esercizio in its session. */
  id: string;
  /** A planned one of a day gone reads as the user's setting says (`pastState`). */
  status: "planned" | "done";
  /** Its session is begun and not finished. */
  running: boolean;
  inside: ThingInside | null;
  /** A pasto's foods, a cibo's own in it, a percorso's length; none: its panel draws it. */
  shows?: ThingShown[];
  /** The blocco it was written from, or stands for that day: that one fills nothing beside it. */
  blockId: string | null;
};

/** What only a repeat fills: worked out, no voce is there. */
export type ThingFill = At & {
  /** Null for a ciclo's step that holds its scheda with no blocco. */
  blockId: string | null;
  inside: ThingInside | null;
};

export type ThingDay = {
  day: IsoDate;
  /** By their hour; one a voce, however many of its lines are the thing's. */
  uses: ThingUse[];
  /** Today and the days to come alone. */
  fills: ThingFill[];
  /** The blocchi taken off this day, today or to come: written on it, and binned. */
  off: string[];
};

/** A repeat by weekdays of this one thing, or of what holds it: the sign on its weekdays. */
export type ThingRepeat = {
  blockId: string;
  /** ISO weekdays, Monday 1. */
  days: number[];
  /** Its clock minute (0…1439) or its part of the day; null: placed by another. */
  at: { minute: number } | { part: DayPart } | null;
  /** The first day it fills; null: every day. */
  from: IsoDate | null;
  inside: ThingInside | null;
};

/**
 * The days asked: `open`, the last ten uses before today, today and the 7 days on; the ten uses
 * `before` a day; the 7 days `after` one; or the days from…to (a month).
 */
export type ThingPage =
  "open" | { before: IsoDate } | { after: IsoDate } | { from: IsoDate; to: IsoDate };

export type ThingDays = {
  /** The span core worked out: ask `before` its `from`, `after` its `to`. */
  from: IsoDate;
  to: IsoDate;
  /** Only the days with something, the oldest first. */
  days: ThingDay[];
  /** There are uses before `from`. */
  more: boolean;
  /** The first day planned by a voce after `to`, whole; null: none, or a page of days gone. */
  later: ThingDay | null;
  repeats: ThingRepeat[];
};

type Known = Pick<ClockRead, "clock" | "timing">;

/** What every span of one answer is read with. */
type Ctx = {
  today: IsoDate;
  known: Known;
  /** Its id, and a pasto's ricette's: a voce of any is a use. */
  ids: ReadonlySet<string>;
  /** The things made of it: the pasti with this cibo, the schede with this esercizio. */
  holders: ReadonlySet<string>;
  input: DayBlocksInput;
  read: Awaited<ReturnType<typeof readRows>>;
};

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

/**
 * The days of the user's thing `id`; null when it is not the user's. Nothing is written.
 */
export async function readThingDays(
  ...asked: Parameters<typeof readThingAndDays>
): Promise<ThingDays | null> {
  return (await readThingAndDays(...asked))?.days ?? null;
}

/** The same, with the catalog the thing is in: what can be done on its days (`day-keys.ts`). */
export async function readThingAndDays(
  db: Db,
  owner: Owner,
  id: string,
  page: ThingPage,
  { today, known }: { today: IsoDate; known: Known },
): Promise<{ catalog: string; ids: ReadonlySet<string>; days: ThingDays } | null> {
  const read = await readRows(db, owner, id, page, today);
  const own = read.kin.find((r) => r.id === id);
  if (!own) return null;
  const input: DayBlocksInput = {
    blocks: blocksFrom(read),
    items: planItemsFrom(read.items),
    history: [],
    written: new Set(),
    binned: [],
    bounds: undefined,
  };
  const ctx: Ctx = {
    ...{ today, known, input, read },
    ids: new Set(
      read.kin.flatMap((r) => (r.id === id || r.parentId === id ? [r.id] : [])),
    ),
    holders: new Set(read.kin.flatMap((r) => (r.holds ? [r.id] : []))),
  };
  const { from, to, later, more } = read.span[0]!;
  return {
    catalog: own.catalog,
    ids: ctx.ids,
    days: {
      ...{ from, to, more, days: daysIn(ctx, from, to) },
      later: (later && daysIn(ctx, later, later)[0]) || null,
      repeats: repeatsIn(ctx),
    },
  };
}

/** The parts of a voce read with it: a session's esercizi. */
const PARTS = kindRegistry().all.flatMap((k) => (k.child ? [k.key] : []));

/**
 * All that the days asked are worked out from, in one statement: the thing with what is made of
 * it, its uses, the blocchi, the cicli, and the days a repeat may fill. The span hangs from the
 * uses (the tenth before today, the first planned past the end), so it is named in the statement
 * (`used`, `span`, `plan_days`) and no part waits for another's answer.
 */
async function readRows(
  db: Db,
  owner: Owner,
  id: string,
  page: ThingPage,
  today: IsoDate,
) {
  const to =
    page === "open"
      ? addDays(today, DAYS_ON)
      : "before" in page
        ? addDays(page.before, -1)
        : "after" in page
          ? addDays(page.after, DAYS_ON)
          : page.to;
  const from =
    page === "open" || "before" in page
      ? // the day of the tenth use back, whole
        sql`coalesce((select min(day) from (select day from used
          where day < ${page === "open" ? today : page.before}
          order by day desc limit ${USES_BACK}) as back), ${page === "open" ? today : to})`
      : sql`${"after" in page ? addDays(page.after, 1) : page.from}`;
  // a page of days gone asks no Piano, nor what comes after it
  const plans = to >= today;
  const top = { types: "all", frame: {}, fields: [] } as const;
  const used = entryAsk(db, owner, {
    ...top,
    only: {
      top: true,
      uses: sql`(select id from kin where id = ${id} or parent_id = ${id})`,
    },
    columns: ["id", "day", "status"],
  });
  const uses = entryAsk(db, owner, {
    ...top,
    only: {
      top: true,
      ids: sql`(select used.id from used, span
        where used.day between span.a and span.b or used.day = span.later)`,
    },
    children: PARTS,
    plain: [DAY_PART, "label", ROUTE_FIELD],
    lines: { fields: [], columns: ["itemId", "name", "quantity", "unit"] },
    names: true,
    columns: [
      "id",
      "day",
      "status",
      "startAt",
      "endAt",
      "parentId",
      "itemId",
      "itemName",
      "plain",
      "lines",
      "begun",
      "blockId",
    ],
  });
  const narrow = ["id", "day", "kind", "itemId", "startAt", "status", "blockId"] as const;
  /** The entries of the days a repeat may fill, or of the 28 before each. */
  const near = (days: SQL) =>
    sql`(select e.id from ${entries} e
      where e.user_id = ${owner.id} and e.parent_id is null and ${days})`;
  const inDays = sql`exists (select from plan_days d where e.day between d.a and d.b)`;
  const past = entryAsk(db, owner, {
    ...top,
    only: {
      top: true,
      ids: near(sql`exists (select from plan_days d
        where e.day between d.a - ${sql.raw(String(PLAN_HISTORY_DAYS))} and d.a - 1)
        and not ${inDays}`),
    },
    columns: narrow,
  });
  const coming = entryAsk(db, owner, {
    ...top,
    only: { top: true, ids: near(inDays) },
    children: PARTS,
    plain: ["category", ROUTE_FIELD],
    lines: { fields: [], columns: ["itemId"] },
    columns: [...narrow, "parentId", "plain", "lines", "shown"],
  });
  // the objects of the blocchi and of the cicli's steps
  const held = sql`(select p.part_item_id from ${catalogParts} p
      join ${catalogItems} b on b.id = p.item_id and b.catalog = 'block'
      where p.user_id = ${owner.id} and b.deleted_at is null
    union select item_id from ${cycleStepItems} where ${ownedBy(cycleStepItems, owner)})`;
  const got = await together(
    db,
    {
      kin: db
        .select({
          id: sql<string>`id`,
          parentId: sql<string | null>`parent_id`,
          catalog: sql<string>`catalog`,
          holds: sql<boolean>`holds`,
        })
        .from(sql`kin`),
      span: db
        .select({
          from: sql<IsoDate>`a`,
          to: sql<IsoDate>`b`,
          later: sql<IsoDate | null>`later`,
          more: sql<boolean>`exists (select from used where day < a)`,
        })
        .from(sql`span`),
      ...blockParts(db, owner),
      items: planItemsAsked(db, owner, held),
      uses: uses.query,
      ...(plans && {
        ...cycleParts(db, owner),
        past: past.query,
        coming: coming.query,
        // the Cestino too: a blocco written on a day is never written on it again (PL-40)
        written: writtenAsked(
          db,
          owner,
          sql`exists (select from plan_days d where ${entries.day} between d.a and d.b)`,
        ),
      }),
    },
    [
      sql`kin(id, parent_id, catalog, holds) as ${kinOf(db, owner, id)}`,
      sql`used(id, day, status) as ${used.query}`,
      sql`edges(a, b) as (select ${from}::date, ${to}::date)`,
      sql`span(a, b, later) as (select a, b, ${
        plans
          ? sql`(select min(day) from used where status = 'planned' and day > b)`
          : sql`null::date`
      } from edges)`,
      sql`plan_days(a, b) as (
        select greatest(a, ${today}::date), b from span where b >= ${today}::date
        union select later, later from span where later is not null)`,
    ],
  );
  return {
    ...got,
    uses: uses.answer(got.uses).entries,
    plans: plans
      ? {
          cycles: got as CycleRows,
          past: past.answer(got.past!).entries,
          coming: coming.answer(got.coming!).entries,
          written: got.written!,
        }
      : null,
  };
}

/**
 * The thing's own ids and those of what is made of it, at any depth a pasto holds another
 * (MOD-23); its own row is not among them when it is not the user's.
 */
function kinOf(db: Db, owner: Owner, id: string) {
  const holds = sql<boolean>`${catalogItems.id} in (
    with recursive up(id, depth) as (
      select p.item_id, 1 from catalog_parts p
        where p.part_item_id = ${id} and p.user_id = ${owner.id}
      union
      select p.item_id, up.depth + 1 from catalog_parts p
        join up on up.id = p.part_item_id
        where p.user_id = ${owner.id} and up.depth <= ${MAX_KIN_DEPTH}
    ) select up.id from up)`;
  return db
    .select({
      id: catalogItems.id,
      parentId: catalogItems.parentId,
      catalog: catalogItems.catalog,
      holds,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        or(
          eq(catalogItems.id, id),
          // a pasto's ricette (MOD-21), those in the Cestino too: they were eaten
          and(
            eq(catalogItems.parentId, id),
            inArray(catalogItems.catalog, madeOf("food")),
          ),
          holds,
        ),
      ),
    );
}

/** What the thing stands inside of in a blocco (and its object that day): null, by itself;
 *  undefined, it is not there. */
function insideOf(
  { ids, holders, input }: Ctx,
  block: Block | null,
  itemId: string | null,
): ThingInside | null | undefined {
  if (block?.lines) {
    if (block.of && ids.has(block.of)) return null;
    if (!block.lines.some((l) => l.itemId && ids.has(l.itemId))) return undefined;
    return !block.of && block.lines.length === 1
      ? null
      : { id: null, name: block.title ?? block.name };
  }
  if (!itemId) return undefined;
  if (ids.has(itemId)) return null;
  return holders.has(itemId)
    ? { id: null, name: input.items.get(itemId)?.name ?? null }
    : undefined;
}

/** The repeats of the thing by weekdays; never a rotation: its turn is not a weekday's. */
function repeatsIn(ctx: Ctx): ThingRepeat[] {
  return ctx.input.blocks.flatMap((b): ThingRepeat[] => {
    const r = b.recurrence;
    if (r.type !== "daily" && r.type !== "weekdays") return [];
    const item = b.items.length === 1 ? b.items[0]!.itemId : null;
    const inside = insideOf(
      ctx,
      b,
      item && ctx.input.items.get(item)?.live ? item : null,
    );
    if (inside === undefined) return [];
    const w = b.when;
    return [
      {
        blockId: b.id,
        days: r.type === "daily" ? EVERY_DAY : r.days,
        at:
          w.kind === "time"
            ? { minute: w.atMin % 1440 }
            : w.kind === "part"
              ? { part: w.part }
              : null,
        from: b.from ?? null,
        inside,
      },
    ];
  });
}

/** The days from…to with something, each with its uses and, from today on, its repeats. */
function daysIn(ctx: Ctx, from: IsoDate, to: IsoDate): ThingDay[] {
  const start = from > ctx.today ? from : ctx.today;
  const uses = usesIn(ctx);
  const plans = start <= to ? plansIn(ctx, start, to) : null;
  const live = new Set(ctx.input.blocks.map((b) => b.id));
  const out: ThingDay[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const plan = plans?.get(day);
    const d: ThingDay = {
      day,
      uses: uses
        .filter((u) => u.day === day)
        .map(({ root, written, use }) => ({
          ...use,
          blockId:
            plan?.covered.get(root) ?? (written && live.has(written) ? written : null),
        })),
      fills: plan?.fills ?? [],
      off: plan?.off ?? [],
    };
    if (d.uses.length || d.fills.length || d.off.length) out.push(d);
  }
  return out;
}

/** The uses read, each with the voce of the day it is on and that one's blocco. */
function usesIn({ read: { uses: rows }, today, known, ids }: Ctx) {
  const its = (id: unknown) => typeof id === "string" && ids.has(id);
  return rows
    .filter((r) => r.parentId === null)
    .map((r) => {
      const children = rows.filter((c) => c.parentId === r.id);
      const own = its(r.itemId) || its(r.plain[ROUTE_FIELD]);
      // the thing as one of its parts: alone when the voce is of nothing saved and has no other
      const part = own
        ? undefined
        : children.find((c) => its(c.itemId) && c.status !== "skipped");
      const parts = part ? children.length : r.lines.length;
      const alone = own || (r.itemId === null && parts === 1);
      const label = r.plain["label"];
      const name = r.itemName ?? (typeof label === "string" && label ? label : null);
      const minute = r.startAt ? dayMinute(r.startAt, r.day, known.clock) : null;
      const at = alone ? r : (part ?? r);
      const lasts = r.startAt && r.endAt ? r.endAt.getTime() - r.startAt.getTime() : 0;
      const shows: ThingShown[] =
        its(r.plain[ROUTE_FIELD]) || (own && !parts && !children.length)
          ? lasts > 0
            ? [{ of: "", n: Math.round(lasts / 60_000), unit: "min" }]
            : []
          : r.lines
              .filter((l) => own || its(l.itemId))
              .map((l) => ({ of: l.name, n: Number(l.quantity), unit: l.unit }));
      const use: Omit<ThingUse, "blockId"> = {
        id: at.id,
        // the door kept no skipped one
        status: pastState(at.status, r.day, today, known.timing.pastPlanned) as
          "planned" | "done",
        minute,
        part: minute === null ? dayPartOf(r.plain[DAY_PART]) : null,
        running: r.status === "planned" && r.begun,
        inside: alone ? null : { id: r.id, name },
        ...(shows.length ? { shows } : {}),
      };
      return { day: r.day, root: r.id, written: r.blockId, use };
    });
}

type DayRepeats = {
  fills: ThingFill[];
  off: string[];
  /** Which voce of the day stands for which blocco. */
  covered: ReadonlyMap<string, string>;
};

/** What the repeats make of each day from…to (today or to come), as Oggi works it out. */
function plansIn(ctx: Ctx, from: IsoDate, to: IsoDate) {
  const { today, known, input } = ctx;
  const { blocks } = input;
  const { cycles: rows, past, coming, written: on } = ctx.read.plans!;
  const out = new Map<IsoDate, DayRepeats>();
  const cycles = dayPlansFrom(rows, from, to, today);
  const { written, binned: gone } = writtenFrom(on, known.clock, blocks);
  const due = (day: IsoDate) =>
    (cycles.get(day)?.cycles ?? []).filter((c) => !c.rest && !c.skipped);
  // a day before is read narrow, as `readPlanInput` does: no category, no foods
  const history = [...past, ...coming.filter((r) => !r.parentId)].map((r): PlanEntry => ({
    id: r.id,
    day: r.day,
    kind: r.kind,
    itemId: r.itemId,
    category: null,
    minute: r.startAt ? dayMinute(r.startAt, r.day, known.clock) : null,
    status: r.status,
    blockId: r.blockId,
  }));
  const byId = new Map(history.map((v) => [v.id, v]));
  const held = (itemId: string | null) =>
    itemId ? { id: itemId, name: "", drawing: {} } : null;
  const itsThing = (r: (typeof coming)[number]) =>
    thingOf({
      kind: kindRegistry().get(r.kind),
      item: held(r.itemId),
      values: { [ROUTE_FIELD]: String(r.plain[ROUTE_FIELD] ?? "") },
      children: coming.flatMap((c) =>
        c.parentId === r.id ? [{ item: held(c.itemId) }] : [],
      ),
    });
  const shared = {
    blocks,
    kindOf: (id: string) => input.items.get(id)?.kind ?? null,
    live: new Set([...input.items].flatMap(([id, it]) => (it.live ? [id] : []))),
  };
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const since = addDays(day, -PLAN_HISTORY_DAYS);
    const base = {
      ...shared,
      day,
      history: history.filter((v) => v.day >= since && v.day < day),
      steps: due(day),
    };
    const there = coming
      .filter((r) => r.day === day && !r.parentId && r.shown && !unseen(r.kind))
      .map((r): PlanEntry => {
        const category = r.plain["category"];
        return {
          ...byId.get(r.id)!,
          category: typeof category === "string" ? category : null,
          itemId: itsThing(r),
          foods: r.lines.flatMap((l) => (l.itemId ? [l.itemId] : [])),
        };
      });
    const rows = written.filter((r) => r.day === day);
    const onDay = new Set(rows.map((r) => r.blockId));
    const binned = new Set(rows.flatMap((r) => (r.deletedAt ? [r.blockId] : [])));
    const takenOut = gone.filter((r) => r.day === day);
    // what falls on the day whatever it holds, then what is left of it
    const falls = dayBlocks({ ...base, voci: [] });
    const fallen = new Set(falls.flatMap((p) => (p.block ? [p.block.id] : [])));
    out.set(day, {
      fills: dayBlocks({
        ...base,
        voci: there,
        written: onDay,
        binned: takenOut,
      }).flatMap((p): ThingFill[] => {
        const inside = insideOf(ctx, p.block, p.itemId);
        if (inside === undefined) return [];
        const minute = startOf(p, known.clock.boundaryMin);
        return [
          {
            blockId: p.block?.id ?? null,
            minute,
            part: minute === null ? p.part : null,
            inside,
          },
        ];
      }),
      off: falls.flatMap((p) =>
        p.block &&
        binned.has(p.block.id) &&
        insideOf(ctx, p.block, p.itemId) !== undefined
          ? [p.block.id]
          : [],
      ),
      covered: coveredBy(
        there,
        blocks.filter((b) => fallen.has(b.id) && !onDay.has(b.id)),
        runningOn(blocks, day),
        takenOut,
      ),
    });
  }
  return out;
}
