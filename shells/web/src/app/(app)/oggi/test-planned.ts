/**
 * What the tests of a planned thing share (PL-44, PL-40, W-219): a scheda, a pasto, a cibo, an
 * esercizio alone, a percorso walked or run put
 * on a day by hand or by its repeat, where it stands on Oggi and among its days in the Elenco,
 * and Oggi's acts with what each wrote. Made-up data; `at` answers the database and the user as
 * they are when asked. Only tests import it.
 */
import { loadDay, readClock } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import { instantAt, addDays, type IsoDate } from "@lifeos/core/engines/time";
import { createEntry } from "@lifeos/core/entries";
import { createFood } from "@lifeos/core/food/edit";
import { createRecipe } from "@lifeos/core/food/recipes";
import type { Owner } from "@lifeos/core/identity/owner";
import { createRoute } from "@lifeos/core/movement/routes";
import { readDayPlans } from "@lifeos/core/plans";
import { repeatEntry } from "@lifeos/core/plans/repeat";
import { onRepeatDay } from "@lifeos/core/plans/repeat-day";
import { clock, EVERY_DAY, on, repeatBed, TODAY } from "@lifeos/core/plans/test-repeat";
import { thingOf } from "@lifeos/core/plans/repeat-thing";
import { readThingDays } from "@lifeos/core/plans/thing-days";
import { writeDayPlan } from "@lifeos/core/plans/write-day";
import { logThing } from "@lifeos/core/things/log";
import { startSession } from "@lifeos/core/training";
import { recorded } from "@lifeos/core/verbs/undo";
import type { Change } from "@lifeos/core/verbs/writer";
import type { Place } from "./day-acts";
import { planRows } from "./plan-rows";

export const NOW = instantAt(TODAY, 540, clock); // 09:00
/** The hours of a first repeat, of a second one, and of what is put by hand. */
export const [EVENING, NIGHT, BY_HAND] = [1200, 1290, 1140] as const;
export const p = { today: TODAY, clock, at: NOW };

/** A command as the screen asks it, none before it lost. */
export const asks = () => ({ id: crypto.randomUUID(), lost: [] as string[] });
const byHour = (x: number | null, y: number | null) => (x ?? 0) - (y ?? 0);
/** Where the thing stands on a day, in both places. */
export const stands = (...minutes: number[]) => ({ onDay: minutes, inDays: minutes });

export const THINGS = ["scheda", "pasto", "cibo", "exercise", "walk", "run"] as const;
export type Kind = (typeof THINGS)[number];
export type Thing = {
  id: string;
  put: (day: IsoDate, minute: number) => Promise<string>;
};

export const DAYS = [
  ["today", TODAY],
  ["a coming day", on(3)],
] as const;

/** A thing put on a day one way, for what it is taken out of. */
export type Case = {
  name: string;
  /** What the day holds before and after, by its hours. */
  before: number[];
  after: number[];
  /** Puts it there; the entry to take out. */
  set: (t: Thing, day: IsoDate) => Promise<string>;
};

export function planBed(of: () => { db: Db; a: Owner }) {
  const { item, routine } = repeatBed(() => ({ ...of(), food: "" }));
  /** A thing the add itself puts there (`logThing`): an esercizio, a percorso walked or run. */
  const added = (id: string): Thing => ({
    id,
    put: async (day, minute) => {
      const ask = { key: "item:" + id, day, minute };
      const now = day < TODAY ? instantAt(day, minute - 60, clock) : NOW;
      const today = day < TODAY ? day : TODAY;
      const r = await logThing(of().db, of().a, ask, { clock, now, today, choices: [] });
      if (!r.ok) throw new Error(r.refused);
      return r.id;
    },
  });
  async function thing(kind: Kind): Promise<Thing> {
    if (kind === "walk" || kind === "run") {
      const run = kind === "run";
      if (run) await item("exercise", "Corsa");
      const id = await createRoute(of().db, of().a, {
        ...{ name: run ? "Giro del parco" : "Al lago", mode: run ? "run" : "walk" },
        ...{ distanceKm: 3, durationMin: 20, walkingM: 3000, mapsUrl: null },
      });
      return added(id);
    }
    if (kind === "scheda") {
      const id = await routine();
      const exercise = (await of().db.query.catalogParts.findFirst({
        where: (t, { eq }) => eq(t.itemId, id),
      }))!.partItemId;
      const put = (day: IsoDate, minute: number) => {
        const startAt = instantAt(day, minute, clock);
        return startSession(of().db, of().a, {
          ...{ day, startAt, routineId: id, exerciseIds: [exercise] },
        });
      };
      return { id, put };
    }
    if (kind !== "pasto" && kind !== "cibo")
      return added(await item("exercise", "Squat"));
    const food = async (name: string) => {
      const r = await createFood(of().db, of().a, name, "g", { kcal: "370" });
      if (typeof r === "string") throw new Error(r);
      return r.id;
    };
    const line = (itemId: string, name: string) => ({
      ...{ itemId, productId: null, name, quantity: "60", unit: "g" },
      per100: { kcal: "370" },
    });
    const oats = line(await food("Avena"), "Avena");
    const lines = kind === "cibo" ? [oats] : [oats, line(await food("Latte"), "Latte")];
    const saved =
      kind === "pasto" ? await createRecipe(of().db, of().a, "Colazione", lines) : null;
    const put = (day: IsoDate, minute: number) => {
      const startAt = instantAt(day, minute, clock);
      const status = startAt > NOW ? ("planned" as const) : ("done" as const);
      const e = { kind: "meal", day, status, startAt, endAt: null, note: "", values: [] };
      return createEntry(
        of().db,
        of().a,
        { ...e, lines, ...(saved ? { itemId: saved } : {}) },
        NOW,
      );
    };
    return { id: saved ?? oats.itemId, put };
  }

  /** Repeated every day at that hour, from today on. */
  async function repeat(t: Thing, minute: number) {
    const was = addDays(TODAY, -1);
    const id = await t.put(was, minute);
    const when = { days: EVERY_DAY, at: { minute } };
    const r = await repeatEntry(of().db, of().a, {
      ...p,
      id,
      when,
      amounts: false,
      today: was,
    });
    if (!r.ok) throw new Error(r.refused);
    return r.blockId;
  }

  const readDay = async (day: IsoDate) => {
    const { db, a } = of();
    const d = await loadDay(db, a, day);
    const entries = [...d.timed, ...d.untimed];
    const cycles = (await readDayPlans(db, a, day, day, TODAY)).get(day)?.cycles ?? [];
    const nowMinute = day === TODAY ? 540 : null;
    const planned = await planRows(db, a, { day, clock, entries, cycles, nowMinute });
    return { entries, planned };
  };
  /** The rows of a day the Piano still plans, no entry there yet. */
  const filled = async (day: IsoDate) => (await readDay(day)).planned;
  /** The hours the thing stands at on Oggi: its entries, and the rows the Piano still plans. */
  async function onDay(t: Thing, day: IsoDate): Promise<(number | null)[]> {
    const { entries, planned } = await readDay(day);
    return [
      ...entries.flatMap((i) =>
        thingOf(i) === t.id || i.lines.some((l) => l.itemId === t.id) ? [i.minute] : [],
      ),
      ...planned.map((r) => r.minute),
    ].sort(byHour);
  }
  /** The same, among the thing's days in the Elenco. */
  async function inDays(t: Thing, day: IsoDate): Promise<(number | null)[]> {
    const { db, a } = of();
    const known = await readClock(db, a);
    const span = { from: day, to: day };
    const r = (await readThingDays(db, a, t.id, span, { today: TODAY, known }))!;
    return r.days
      .flatMap((d) => [...d.uses, ...d.fills].map((x) => x.minute))
      .sort(byHour);
  }
  const both = async (t: Thing, day: IsoDate) => {
    const there = await onDay(t, day);
    return { onDay: there, inDays: await inDays(t, day) };
  };
  const others = async (t: Thing, day: IsoDate) => {
    const near = day === TODAY ? [on(1), on(2)] : [TODAY, addDays(day, 1)];
    return [await both(t, near[0]!), await both(t, near[1]!)];
  };

  /** What each act of Oggi wrote, by its token. */
  const wrote = new Map<string, Change[]>();
  const place = (): Place => ({
    ...{
      db: of().db,
      owner: of().a,
      now: NOW,
      clock: async () => clock,
      landed: () => {},
    },
    keep: async (write, before = () => []) => {
      const { value, changes } = await recorded(write);
      const token = crypto.randomUUID();
      wrote.set(token, [...before(value), ...changes]);
      return { value, undo: token };
    },
  });
  const kept = (r: { undo: string | null } | null) => {
    if (!r?.undo) throw new Error("nothing written");
    return wrote.get(r.undo)!;
  };

  /** The repeat's row of a day, as it comes to be there: Oggi opened, or its hour touched. */
  async function written(blockId: string, day: IsoDate, minute: number) {
    const { db, a } = of();
    if (day === TODAY) {
      await writeDayPlan(db, a, day, clock);
      const d = await loadDay(db, a, day);
      return d.timed.find((i) => i.blockId === blockId)!.id;
    }
    const r = await onRepeatDay(db, a, {
      ...p,
      blockId,
      day,
      act: { do: "time", minute },
    });
    if (!r.ok) throw new Error(r.refused);
    return r.id;
  }

  const cases: Case[] = [
    {
      ...{ name: "planned by hand alone", before: [BY_HAND], after: [] },
      set: (t, day) => t.put(day, BY_HAND),
    },
    {
      ...{ name: "by hand over a repeat", before: [BY_HAND], after: [] },
      set: async (t, day) => {
        await repeat(t, EVENING);
        return t.put(day, BY_HAND);
      },
    },
    {
      ...{ name: "written by the repeat", before: [EVENING], after: [] },
      set: async (t, day) => written(await repeat(t, EVENING), day, EVENING),
    },
    {
      name: "by hand over one of two repeats",
      ...{ before: [EVENING, NIGHT], after: [NIGHT] },
      set: async (t, day) => {
        await repeat(t, EVENING);
        await repeat(t, NIGHT);
        return t.put(day, EVENING);
      },
    },
    {
      name: "by hand at another hour over two repeats",
      ...{ before: [BY_HAND, NIGHT], after: [NIGHT] },
      set: async (t, day) => {
        await repeat(t, EVENING);
        await repeat(t, NIGHT);
        return t.put(day, BY_HAND);
      },
    },
    {
      name: "written by one of two repeats",
      ...{ before: [EVENING, NIGHT], after: [NIGHT] },
      set: async (t, day) => {
        const first = await repeat(t, EVENING);
        await repeat(t, NIGHT);
        return written(first, day, EVENING);
      },
    },
    {
      name: "by hand beside the repeat's own row",
      ...{ before: [BY_HAND, EVENING], after: [EVENING] },
      set: async (t, day) => {
        await written(await repeat(t, EVENING), day, EVENING);
        return t.put(day, BY_HAND);
      },
    },
  ];

  /** Its rows of that day that Oggi has as entries: their ids by the hour. */
  async function entriesOn(day: IsoDate) {
    const d = await loadDay(of().db, of().a, day);
    return [...d.timed, ...d.untimed].map((i) => i.id);
  }

  return {
    thing,
    repeat,
    cases,
    both,
    inDays,
    others,
    place,
    kept,
    filled,
    entriesOn,
    written,
  };
}
