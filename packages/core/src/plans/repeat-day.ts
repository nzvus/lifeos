/**
 * core/plans/repeat-day.ts — a repeat acted on from a day (PL-44, PL-40, W-219; change
 * 2026-12-26-front-map, `calendar.md`): on the days to come a repeat is worked out as they are
 * read and no entry is there, so these verbs take its blocco and the day, not an entry.
 * `skipDay`: one day taken out: its planned row is written and binned (one put by hand over it
 * becomes that row, `nameRepeats`), so the day is not filled again (`writtenOn` counts it) and
 * the Cestino gives it back. `onRepeatDay`: its row written,
 * then the entry's own verb on it (its hour, its tick; a scheda's start needs the row alone).
 * `changeRepeatOf`, `stopRepeatOf`, `readRepeatOf`: the whole repeat, no row needed; a change
 * counts from tomorrow, one not begun keeps its first day. `putAndRepeat`: a thing that does not
 * repeat yet put on an empty day and repeated from it. Each is one command: undone whole or
 * refused whole, and asked again after its answer was lost it is stored once (`asked`, ADR-0070).
 */
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import * as z from "zod";
import { readClock } from "../day/read";
import type { Db } from "../db/db";
import { catalogItems, changes, entries, entryValues } from "../db/schema";
import {
  addDays,
  instantAt,
  isoWeekday,
  wallToDay,
  type DayClock,
  type IsoDate,
} from "../engines/time";
import { checkEntry } from "../entries/check";
import { hasBegun } from "../entries/begun";
import { DAY_PART, partBounds } from "../entries/day-part";
import { dayClock, time } from "../entries/inputs";
import { dropLines } from "../entries/lines";
import { setEntryStatusVerb } from "../entries/status";
import { setEntryTimeVerb } from "../entries/times";
import { trashPlannedVerb } from "../entries/trash";
import { createEntryVerb, statusAt } from "../entries/write";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import { onUsualBrand } from "../food/usual-brand";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { isoDay } from "../kinds/recurrence";
import { logTripVerb, type MODES } from "../movement/routes";
import { wroteBy } from "../sync/list";
import { foodTap } from "../things/log";
import { logActivityVerb } from "../training/activity";
import { readExercises, readRoutines } from "../training/read";
import { usualMinutes } from "../training/run";
import { startSessionVerb } from "../training/session";
import { anySet } from "../training/sets";
import { defineVerb, within } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { blocksOn, blockWhen, FROM, oneThing, type Block } from "./blocks";
import { covers, standsOn, type PlanEntry } from "./day-blocks";
import {
  asked,
  command,
  daysOf,
  end,
  firstDay,
  holdBlock,
  moveInto,
  moveRows,
  placeOf,
  repeatEntryVerb,
  repeatWhen,
  standOf,
  writeWhen,
  WEEKDAYS,
  type Asked,
  type RepeatNow,
  type RepeatWhen,
} from "./repeat";
import { readPlanDayOnce } from "./plan-day-once";
import { blockRow, readBlockOf, standing, standsAt } from "./repeat-read";
import { alongOf, type Along } from "./planned-reads";
import { plannedRows, writePlannedSessionVerb } from "./write-day";

/**
 * Why nothing was written. `gone`: not a live repeat of the user's; `past`: a day gone;
 * `not_today`: only today is ticked or started; `not_due`: the repeat does not fall on the day;
 * `out`: taken out of the day already; `there`: an entry put by hand stands for it, or the thing
 * is on the day; `done`, `running`: its entry is; `repeats`: the thing repeats already;
 * `cannot`: it makes no entry, or is no thing to repeat.
 */
type Why =
  | "gone"
  | "past"
  | "not_today"
  | "not_due"
  | "out"
  | "there"
  | "done"
  | "running"
  | "repeats"
  | "cannot";
/** `blockId`: the repeat that is there already (`repeats`). */
type No = { ok: false; refused: Why; blockId?: string };
/** `before`: what the commands with no answer wrote; the «Annulla» goes back before them too. */
type Yes<T> = { ok: true; before: Change[] } & T;
type Answer<T> = Yes<T> | No;

const no = (refused: Why): No => ({ ok: false, refused });

/** A refusal judged after a write: thrown, so the command writes nothing. */
class Refused extends Error {
  constructor(readonly answer: No) {
    super(answer.refused);
  }
}
const whole = <T>(r: Promise<Answer<T>>): Promise<Answer<T>> =>
  r.catch((e: unknown) => {
    if (e instanceof Refused) return e.answer;
    throw e;
  });

const now = { today: isoDay, clock: dayClock, at: time, asked: asked.optional() };

/** What the commands with no answer wrote; `done`: this one is among them. */
async function lostOnes(w: Writer, ask: Asked | undefined) {
  return lostOf(ask ? await wroteBy(w.db, w.owner, [...ask.lost, ask.id]) : [], ask);
}
const lostOf = (
  lost: readonly { id: string; rows: Change[] }[],
  ask: Asked | undefined,
) => ({
  before: lost.flatMap((l) => l.rows),
  done: lost.some((l) => l.id === ask?.id),
});

/**
 * `lostOnes` and the blocco's lock, one statement: the list is read as it was before the wait, as
 * two would.
 */
async function opened(w: Writer, ask: Asked | undefined, blockId: string) {
  const ids = ask ? [...ask.lost, ask.id] : [];
  const its = and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, blockId));
  const [row] = await w.db
    .select({
      lost: sql<{ id: string; rows: Change[] }[]>`lost`,
      // asked, or the lock would not be taken
      held: sql<number>`held`,
    })
    .from(
      sql`(with its as (select id from ${catalogItems} where ${its} for update)
      select (select count(*)::int from its) as held,
        (select coalesce(json_agg(json_build_object('id', change_id, 'rows', rows) order by seq), '[]')
          from ${changes}
          where ${ownedBy(changes, w.owner)} and ${inArray(changes.changeId, ids)}) as lost) as one`,
    );
  return lostOf(row!.lost, ask);
}

/** The day's one row of a blocco, binned or not. */
async function rowOf(db: Db, owner: Owner, blockId: string, day: string) {
  const [row] = await db
    .select({
      id: entries.id,
      status: entries.status,
      deletedAt: entries.deletedAt,
    })
    .from(entries)
    .where(
      and(ownedBy(entries, owner), eq(entries.day, day), eq(entries.blockId, blockId)),
    );
  return row;
}

/** A blocco on a day, held (`opened`): its row, what stands for it, and how rows are written there. */
async function onDay(w: Writer, blockId: string, p: { day: string; clock: DayClock }) {
  const day = p.day as IsoDate;
  const { held, input, known } = await readPlanDayOnce(w.db, w.owner, day, p.clock);
  if (!input.blocks.some((b) => b.id === blockId)) return null;
  const falls = blocksOn(input.blocks, day).map((d) => d.block);
  const stands = standsOn(day, held, input);
  const own = input.written.has(blockId)
    ? await rowOf(w.db, w.owner, blockId, day)
    : undefined;
  /** A blocco's row, whatever stands for it now; none when it makes no entry. */
  const rowsOf = (id: string) => {
    const others = held.flatMap((v) => {
      const its = stands.get(v.id);
      return its && its !== id ? [{ ...v, blockId: its }] : [];
    });
    const only = { only: id, known };
    return plannedRows(w.db, w.owner, day, p.clock, others, input, only);
  };
  /** The same written; its id. */
  const write = async (id: string) => {
    const made: string[] = [];
    for (const r of await rowsOf(id)) {
      const row = await within(w, writePlannedSessionVerb, r);
      if (row) made.push(row);
    }
    return made;
  };
  const hand =
    own && !own.deletedAt ? undefined : held.find((v) => stands.get(v.id) === blockId);
  return {
    own,
    stands,
    /** The entry put by hand that stands for it. */
    hand,
    due: falls.some((b) => b.id === blockId),
    rowsOf,
    write,
  };
}

const onBlock = z.object({ blockId: z.string(), day: isoDay, ...now });

export const skipDayVerb = defineVerb({
  name: "skipDay",
  input: onBlock,
  write: async (w, p): Promise<Answer<object>> => {
    const { before, done } = await opened(w, p.asked, p.blockId);
    const said = { ok: true, before } as const;
    if (done) return said;
    if (p.day < p.today) return no("past");
    const d = await onDay(w, p.blockId, p);
    if (!d) return no("gone");
    const there = d.hand ?? d.own;
    // out of the day already; one stored as skipped is drawn as an empty day (PAT-15)
    if ((!d.hand && d.own?.deletedAt) || there?.status === "skipped") return said;
    if (there?.status === "done") return no("done");
    if (there && (await hasBegun(w, there.id))) return no("running");
    if (!there && !d.due) return no("not_due");
    if (!there) {
      // nothing on the day: its row whole, for the Cestino to give back, and there from the start
      const rows = await d.rowsOf(p.blockId);
      for (const r of rows)
        await writePlannedSessionVerb.write(w, { ...r, binned: p.at }, null);
      return rows.length ? said : no("cannot");
    }
    // one put by hand over it becomes its row as it goes (`nameRepeats`); with its own row there, only another repeat this one stood for (it was made from it, and starts
    // later) can still fill the day
    const byHand = d.hand && !d.hand.blockId;
    const fills = d.own ? d.stands.get(d.own.id) : byHand ? undefined : p.blockId;
    const made = fills && !(fills === p.blockId && d.own) ? await d.write(fills) : [];
    const ids = [...made, there.id];
    const gone = await within(w, trashPlannedVerb, { ids, at: p.at });
    if (!gone.includes(there.id)) {
      // since it was read: out of the day by another's tap, or ticked, or a set saved in it (W-287)
      const its = and(ownedBy(entries, w.owner), eq(entries.id, there.id));
      const [now] = await w.db.select().from(entries).where(its);
      if (now && !now.deletedAt && now.status !== "skipped")
        throw new Refused(no(now.status === "done" ? "done" : "running"));
    }
    return said;
  },
});

/** One day, today or to come, taken out of a repeat; the day after still repeats. */
export const skipDay = (db: Db, owner: Owner, p: z.infer<typeof onBlock>) =>
  whole(command(db, owner, skipDayVerb, p));

export const onRepeatDayVerb = defineVerb({
  name: "onRepeatDay",
  input: onBlock.extend({
    act: z.discriminatedUnion("do", [
      /** Its hour, that day only (a wall minute). */
      z.object({ do: z.literal("time"), minute: z.number().int().min(0).max(1439) }),
      z.object({ do: z.literal("done") }),
      /** A scheda's: its session is there, the gym opens on it. */
      z.object({ do: z.literal("start") }),
    ]),
  }),
  write: async (w, p): Promise<Answer<{ id: string }>> => {
    const { before, done } = await opened(w, p.asked, p.blockId);
    if (done) {
      const row = await rowOf(w.db, w.owner, p.blockId, p.day);
      return row ? { ok: true, id: row.id, before } : no("gone");
    }
    if (p.day < p.today) return no("past");
    if (p.act.do !== "time" && p.day !== p.today) return no("not_today");
    const d = await onDay(w, p.blockId, p);
    if (!d) return no("gone");
    if (d.hand) return no("there");
    if (d.own?.deletedAt || d.own?.status === "skipped") return no("out");
    if (d.own?.status === "done") return no("done");
    if (d.own && p.act.do === "time" && (await anySet(w, d.own.id))) return no("running");
    if (!d.own && !d.due) return no("not_due");
    const id = d.own?.id ?? (await d.write(p.blockId))[0];
    if (!id) return no("cannot");
    if (p.act.do === "time") {
      const { minute } = p.act;
      const was = await within(w, setEntryTimeVerb, {
        id,
        minute,
        clock: p.clock,
        now: p.at,
      });
      if (was === undefined) throw new Refused(no("cannot"));
    }
    if (p.act.do === "done")
      await within(w, setEntryStatusVerb, {
        id,
        status: "done",
        tick: { at: p.at, today: p.today },
      });
    return { ok: true, id, before };
  },
});

/** A repeat's day with no entry yet, written and acted on; one Oggi wrote since is acted on. */
export const onRepeatDay = (
  db: Db,
  owner: Owner,
  p: z.infer<typeof onRepeatDayVerb.input>,
) => whole(command(db, owner, onRepeatDayVerb, p));

/** The first of these weekdays from `from` on. */
const firstOn = (days: readonly number[], from: IsoDate) =>
  WEEKDAYS.map((_, i) => addDays(from, i)).find((d) => days.includes(isoWeekday(d)))!;

/** What a blocco repeats, as an entry of it is compared (`covers`). */
const asEntry = (b: Block): PlanEntry => ({
  id: "",
  day: "" as IsoDate,
  category: null,
  minute: null,
  status: "planned",
  kind: b.kind ?? "",
  itemId: b.of ?? b.items[0]?.itemId ?? null,
  foods: (b.lines ?? []).flatMap((l) => (l.itemId ? [l.itemId] : [])),
});
const repeatOf = (blocks: readonly Block[], thing: Block) =>
  blocks.filter((b) => b.id !== thing.id && oneThing(b) && covers(b, asEntry(thing)));

/** `first`: the day the change counts from, or the repeat starts on. */
export type RepeatSet = {
  blockId: string;
  name: string;
  days: number[];
  first: IsoDate;
};

/** A repeat as it stands now, and its first day from `day` on. */
async function asSet(w: Writer, id: string, day: IsoDate): Promise<RepeatSet | null> {
  const { blockId, old } = standing(await readBlockOf(w.db, w.owner, id), id);
  if (!old) return null;
  const [days, from] = [daysOf(old), old.values[FROM]];
  const first = firstOn(days, from && from > day ? from : day);
  return { blockId, name: old.name, days, first };
}

export const changeRepeatOfVerb = defineVerb({
  name: "changeRepeatOf",
  input: z.object({ blockId: z.string(), when: repeatWhen, ...now }),
  write: async (w, p): Promise<Answer<RepeatSet>> => {
    const { before, done } = await lostOnes(w, p.asked);
    const today = p.today as IsoDate;
    const tomorrow = addDays(today, 1);
    if (!done) {
      await holdBlock(w, p.blockId);
      const { held, input, known } = await readPlanDayOnce(w.db, w.owner, today, p.clock);
      const own = input.blocks.find((b) => b.id === p.blockId);
      if (!own) return no("gone");
      if (!oneThing(own)) return no("cannot");
      const at = p.when.at;
      const into = repeatOf(input.blocks, own).find((b) => standsAt(b, at));
      const both = into ? [own, into] : [own];
      const ids = both.map((b) => b.id);
      // the change counts from tomorrow: today's, when Oggi has not written it yet, stays
      for (const r of await plannedRows(w.db, w.owner, today, p.clock, held, input, {
        known,
      }))
        if (ids.includes(r.e.blockId)) await within(w, writePlannedSessionVerb, r);
      // one not yet begun keeps its first day; of two made one, the first of either
      const starts = both.map((b) => b.from ?? today);
      const from = firstDay(starts, today, today);
      const days = into
        ? WEEKDAYS.filter((d) => [...p.when.days, ...daysOf(into)].includes(d))
        : p.when.days;
      const { clock } = p;
      const by = { today: tomorrow, clock, at: p.at };
      const came = into && (await moveInto(w, null, standOf(own), standOf(into), by));
      const { id, at: was } = standOf(into ?? own);
      await writeWhen(w, id, { days, at }, from);
      await moveRows(w, id, tomorrow, { days, at }, { clock, at: p.at, was, came });
      await w.send();
    }
    const set = await asSet(w, p.blockId, tomorrow);
    return set ? { ok: true, ...set, before } : no("gone");
  },
});

/** A repeat's days and hour changed, by its blocco; moved onto another of its thing, one repeat. */
export const changeRepeatOf = (
  db: Db,
  owner: Owner,
  p: z.infer<typeof changeRepeatOfVerb.input>,
) => command(db, owner, changeRepeatOfVerb, p);

export const stopRepeatOfVerb = defineVerb({
  name: "stopRepeatOf",
  input: z.object({ blockId: z.string(), ...now }),
  write: async (w, p): Promise<Answer<object>> => {
    const { before, done } = await lostOnes(w, p.asked);
    if (done) return { ok: true, before };
    await holdBlock(w, p.blockId);
    if (!(await readRepeatOf(w.db, w.owner, p.blockId))) return no("gone");
    const row = await rowOf(w.db, w.owner, p.blockId, p.today);
    if (row && (await anySet(w, row.id))) return no("running");
    await end(w, p.blockId, p.today, p.at);
    return { ok: true, before };
  },
});

/** A repeat stopped, by its blocco: what was done stays, its rows still planned go. */
export const stopRepeatOf = (
  db: Db,
  owner: Owner,
  p: z.infer<typeof stopRepeatOfVerb.input>,
) => command(db, owner, stopRepeatOfVerb, p);

/** How a repeat comes back, by its blocco, for the panel of a day with no entry; null: none. */
export async function readRepeatOf(
  db: Db,
  owner: Owner,
  blockId: string,
): Promise<RepeatNow | null> {
  const b = blockRow(await readBlockOf(db, owner, blockId), blockId);
  if (!b?.live) return null;
  return { days: daysOf(b), at: placeOf(blockWhen(b.values)), differs: false };
}

/** The user's live percorso, as its add takes it; null: none. */
async function liveRoute(w: Writer, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const live = and(isNull(catalogItems.archivedAt), isNull(catalogItems.deletedAt));
  const its = and(eq(catalogItems.id, id), eq(catalogItems.catalog, "route"), live);
  const [row] = await w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, w.owner), its));
  return row ? ((await alongOf(w.db, w.owner, [id])).get(id) ?? null) : null;
}

/** A percorso planned on a day (`logRoute`); for a part of the day, no hour is made up. */
async function putAlong(
  w: Writer,
  routeId: string,
  { values, minutes: own, run }: Along,
  p: { day: IsoDate; startAt: Date | null; at: Date },
) {
  const minutes = own ?? usualMinutes(!!run);
  const end = new Date((p.startAt ?? p.at).getTime() + minutes * 60_000);
  const number = (s: string | undefined) => (s ? Number(s) : null);
  const km = number(values["distanceKm"]);
  const its = { day: p.day, end, status: "planned" } as const;
  const id = run
    ? await within(w, logActivityVerb, {
        ...{ ...its, routeId, exerciseId: run.id, label: run.name },
        activity: { minutes, km, rpe: null },
      })
    : await within(w, logTripVerb, {
        ...{ ...its, minutes },
        route: {
          ...{ id: routeId, distanceKm: km, walkingM: number(values["walkingM"]) },
          mode: values["mode"] as (typeof MODES)[number],
        },
      });
  if (!p.startAt)
    await w.change(entries, eq(entries.id, id), { startAt: null, endAt: null });
  return id;
}

/** A thing of the catalog, as one tap takes it (`logThing`); null: none that repeats. */
async function thingOf(w: Writer, key: string, today: IsoDate) {
  const id = key.startsWith("item:") ? key.slice(5) : "";
  const blank = {
    id: "",
    name: "",
    defaults: {},
    when: { kind: "none" },
    durationMin: null,
    recurrence: { type: "daily" },
  } satisfies Partial<Block>;
  const choices = await readFoodChoices(w.db, w.owner, today);
  const recipes = await readRecipeChoices(w.db, w.owner, today, choices);
  const tap = foodTap(id, choices, recipes);
  if (typeof tap === "string") return null;
  if (tap) {
    const { db, owner } = w;
    const lines = await onUsualBrand(db, owner, today, tap.lines, choices, tap.stati);
    const of = tap.of?.itemId ?? null;
    const block: Block = { ...blank, area: "Cibo", items: [], kind: tap.kind, lines, of };
    return { block, tap: { ...tap, lines } };
  }
  const exercises = await readExercises(w.db, w.owner);
  const routine = (await readRoutines(w.db, w.owner, today, exercises)).find(
    (r) => r.id === id,
  );
  const alone = !routine && exercises.some((x) => x.id === id);
  const along = routine || alone ? null : await liveRoute(w, id);
  if (!routine && !alone && !along) return null;
  const items = [{ itemId: id, quantity: null }];
  const block: Block = { ...blank, area: "Corpo", items, kind: null };
  if (along) return { block, along };
  const exerciseIds = routine ? routine.exercises.map((x) => x.exerciseId) : [id];
  return { block, session: { routineId: routine?.id ?? null, exerciseIds } };
}

/** An entry this command made, gone from it: by name, so its «Annulla» knows each row. */
async function unwrite(w: Writer, id: string) {
  const its = or(eq(entries.id, id), eq(entries.parentId, id));
  const both = w.db
    .select({ id: entries.id })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), its));
  await dropLines(w, id);
  await w.drop(entryValues, inArray(entryValues.entryId, both));
  await w.drop(entries, eq(entries.parentId, id));
  await w.drop(entries, eq(entries.id, id));
}

/** `id`: the entry put on the day; null: none, it comes from `first` on. */
export type RepeatPut = RepeatSet & { id: string | null };

/** Whether a planned one there is still to come: after now and the slack; a part, till its end. */
async function toCome(
  w: Writer,
  day: IsoDate,
  at: RepeatWhen["at"],
  startAt: Date | null,
  p: { clock: DayClock; at: Date },
) {
  const { roleBounds, timing } = await readClock(w.db, w.owner);
  if (!("part" in at))
    return statusAt("planned", startAt, p.at, timing.slackMin) === "planned";
  const [, last] = partBounds(p.clock.boundaryMin, roleBounds)[at.part];
  return instantAt(day, last, p.clock) > p.at;
}

export const putAndRepeatVerb = defineVerb({
  name: "putAndRepeat",
  input: z.object({
    /** The thing's key («item:<id>»): a food, a meal saved, a scheda, an esercizio, a percorso. */
    key: z.string(),
    day: isoDay,
    when: repeatWhen,
    ...now,
  }),
  write: async (w, p): Promise<Answer<RepeatPut>> => {
    const { before, done } = await lostOnes(w, p.asked);
    const day = p.day as IsoDate;
    const answer = async (blockId: string): Promise<Answer<RepeatPut>> => {
      const row = await rowOf(w.db, w.owner, blockId, day);
      const id = row && !row.deletedAt ? row.id : null;
      const set = await asSet(w, blockId, day);
      if (!set) return no("gone");
      return { ok: true, ...set, first: id ? day : set.first, id, before };
    };
    if (done) {
      const made = before.findLast((c) => c.table === "catalog_items");
      return made ? answer(String(made.after[0]?.["id"])) : no("gone");
    }
    if (p.day < p.today) return no("past");
    const thing = await thingOf(w, p.key, p.today as IsoDate);
    if (!thing) return no("cannot");
    const { held, input } = await readPlanDayOnce(w.db, w.owner, day, p.clock, [
      thing.block,
    ]);
    const [its] = repeatOf(input.blocks, thing.block);
    if (its) return { ...no("repeats"), blockId: its.id };
    if (held.some((v) => v.status !== "skipped" && covers(thing.block, v)))
      return no("there");

    const { at, days } = p.when;
    const startMin = "part" in at ? null : wallToDay(at.minute, p.clock.boundaryMin);
    const startAt = startMin === null ? null : instantAt(day, startMin, p.clock);
    const part = "part" in at ? [{ field: DAY_PART, text: at.part }] : [];
    let id: string;
    if (thing.tap) {
      const { kind, values, lines, of } = thing.tap;
      const typed = { status: "planned", startMin, endMin: null, note: "" } as const;
      const it = checkEntry(
        kindRegistry().get(kind),
        { day, values, ...typed },
        p.clock,
        p.at,
      );
      if (!it.ok) return no("cannot");
      const e = { ...it.entry, ...of, lines, values: [...it.entry.values, ...part] };
      id = await within(w, createEntryVerb, e);
    } else {
      id = thing.along
        ? await putAlong(w, thing.block.items[0]!.itemId, thing.along, {
            ...{ day, startAt, at: p.at },
          })
        : await within(w, startSessionVerb, { day, startAt, ...thing.session });
      await w.add(
        entryValues,
        part.map((v) => ({ entryId: id, ...v })),
      );
    }
    const made = await within(w, repeatEntryVerb, {
      id,
      when: p.when,
      amounts: false,
      today: p.today,
      clock: p.clock,
      at: p.at,
    });
    if (!made.ok) throw new Refused(no("cannot"));
    // the entry only said what repeats: the day is not one of its days, or its hour is gone
    const stays =
      days.includes(isoWeekday(day)) &&
      (p.day > p.today || (await toCome(w, day, at, startAt, p)));
    if (!stays) await unwrite(w, id);
    return answer(made.blockId);
  },
});
/** A thing that does not repeat yet, put on an empty day and repeated from it. */
export const putAndRepeat = (
  db: Db,
  owner: Owner,
  p: z.infer<typeof putAndRepeatVerb.input>,
): Promise<Answer<RepeatPut>> => whole(command(db, owner, putAndRepeatVerb, p));
