// «Ripeti» on an esercizio alone, on a percorso walked and on one run (W-283, PL-44, PL-40, BD-43,
// TRAIN-37): each planned, repeated, opened, moved, taken out and stopped, each act taken back by
// one «Annulla»; planned it says nothing was done, and a run's set comes with its tick alone.
import { and, asc, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadDay } from "../day";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { daySteps } from "../energy/day";
import { readEnergyRows } from "../energy/read";
import { instantAt, type IsoDate } from "../engines/time";
import { setEntryStatus, setEntryTime, trashEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createRoute } from "../movement/routes";
import { logThing } from "../things/log";
import { addExercise, dropExercise, substituteExercise } from "../training/session";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { readBlocks, setBlockWhat } from "./blocks";
import { readRepeat, repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { changeRepeatOf, onRepeatDay, putAndRepeat, skipDay } from "./repeat-day";
import { canRepeat, thingOf } from "./repeat-thing";
import { clock, EVERY_DAY, NOW, on, p, repeatBed, TODAY } from "./test-repeat";
import { planOn, readPlanDay, writeDayPlan } from "./write-day";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
const { item } = repeatBed(() => ({ db, a, food: "" }));
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  [db, close] = [t.db as unknown as Db, t.close];
});
afterAll(() => close());
const user = async () =>
  ownerFromVerifiedSession(
    await createTestUser(db as never, `train${(n += 1)}@example.test`),
  );
beforeEach(async () => {
  a = await user();
});

const [TEN, ELEVEN, NOON] = [600, 660, 720];
const every = (minute: number, days = EVERY_DAY): RepeatWhen => ({
  days,
  at: { minute },
});
const MORNING: RepeatWhen = { days: EVERY_DAY, at: { part: "morning" } };

const KINDS = ["exercise", "walk", "run"] as const;
type Kind = (typeof KINDS)[number];
/** The minutes each lasts, as its entry says. */
const LASTS = { exercise: null, walk: 18, run: 25 };
async function thing(kind: Kind) {
  if (kind === "exercise") return item("exercise", "Squat");
  const run = kind === "run";
  if (run) {
    const itemId = await item("exercise", "Corsa");
    const cardio = { userId: a.id, itemId, field: "pattern", text: "run" };
    await db.insert(s.catalogValues).values(cardio);
  }
  const id = await createRoute(db, a, {
    ...{ name: run ? "Giro del parco" : "Casa → palestra", mode: run ? "run" : "walk" },
    ...{ distanceKm: run ? 5 : 1.4, durationMin: LASTS[kind], mapsUrl: null },
    walkingM: run ? 5000 : 1400,
  });
  if (id === "taken") throw new Error(id);
  return id;
}
/** Put as the add puts it, at 20:00 of `TODAY`; an esercizio of today, at 08:00, still to come. */
async function put(id: string, day: IsoDate, minute: number, kind?: Kind) {
  const now = kind === "exercise" ? instantAt(TODAY, 480, clock) : NOW;
  const ctx = { clock, now, today: TODAY, choices: [] };
  const r = await logThing(db, a, { key: "item:" + id, day, minute }, ctx);
  if (!r.ok) throw new Error(r.refused);
  return r.id;
}
const repeat = async (id: string, when: RepeatWhen) => {
  const r = await repeatEntry(db, a, { ...p, id, when, amounts: false });
  if (!r.ok) throw new Error(r.refused);
  return r.blockId;
};
const open = (day: IsoDate) => writeDayPlan(db, a, day, clock);
const items = async (day: IsoDate) => {
  const d = await loadDay(db, a, day);
  return [...d.timed, ...d.untimed];
};
const its = async (day: IsoDate) => (await items(day))[0]!;
const rows = async (day: IsoDate) =>
  (await items(day)).map((i) => [i.minute, i.status, i.source]);
/** The hours a day only the repeats fill stands at: worked out, nothing written. */
const fills = async (day: IsoDate) => {
  const { held, input } = await readPlanDay(db, a, day, clock);
  return planOn(day, held, input).map((b) => b.minute);
};
const setsOf = async (id: string) =>
  db
    .select({
      ...{ durationS: s.trainingSets.durationS, distanceM: s.trainingSets.distanceM },
      ...{ startedAt: s.trainingSets.startedAt, status: s.entries.status },
    })
    .from(s.trainingSets)
    .innerJoin(s.entries, eq(s.entries.id, s.trainingSets.entryId))
    .where(eq(s.entries.parentId, id));
/** An act, taken back by its one «Annulla» to the very rows before it, then done again. */
async function undone<T>(act: () => Promise<T>): Promise<T> {
  const before = await ownerTables(db, a);
  const { changes } = await recorded(act);
  expect(await ownerTables(db, a)).not.toEqual(before);
  expect(await undo(db, a, changes)).toMatchObject({ ok: true });
  expect(await ownerTables(db, a)).toEqual(before);
  return act();
}
const PLANNED = (minute: number) => [[minute, "planned", "template"]];

describe.each(KINDS)("a %s", (kind) => {
  it("planned, repeated, opened, moved, taken out, stopped: the rows after each, one «Annulla» each", async () => {
    const t = await thing(kind);
    const first = await put(t, on(1), TEN);
    expect(await rows(on(1))).toEqual([[TEN, "planned", "typed"]]);
    const blockId = await undone(() => repeat(first, every(TEN))).then(
      async () => (await readBlocks(db, a))[0]!.id,
    );
    expect(await readRepeat(db, a, first, clock)).toEqual({
      ...every(TEN),
      differs: false,
    });
    expect(await readBlocks(db, a)).toMatchObject([
      {
        ...{ kind: null, area: "Corpo", from: on(2), durationMin: LASTS[kind] },
        items: [{ itemId: t }],
      },
    ]);
    // worked out on the days to come, written the first time a day is today's, never twice
    expect([await rows(on(2)), await fills(on(2))]).toEqual([[], [TEN]]);
    await undone(() => open(on(2)));
    expect([await open(on(2)), await rows(on(2))]).toEqual([0, PLANNED(TEN)]);
    // what it is of, how long it lasts; nothing says it was done
    const row = await its(on(2));
    expect([thingOf(row), canRepeat(row)]).toEqual([t, true]);
    const long = row.end && (row.end.getTime() - row.start!.getTime()) / 60_000;
    expect(long).toBe(LASTS[kind]);
    expect(row.children.map((c) => c.status)).toEqual(kind === "walk" ? [] : ["planned"]);
    expect(await setsOf(row.id)).toEqual([]);
    // its hour, that day only: a written one, and a day with none
    await undone(() => setEntryTime(db, a, row.id, NOON, clock, NOW));
    const act = { do: "time", minute: NOON } as const;
    await undone(() => onRepeatDay(db, a, { ...p, blockId, day: on(4), act }));
    expect([await rows(on(2)), await rows(on(4))]).toEqual([
      PLANNED(NOON),
      PLANNED(NOON),
    ]);
    // the whole repeat's: the days moved by hand stay
    await undone(() => changeRepeatOf(db, a, { ...p, blockId, when: every(ELEVEN) }));
    expect([await rows(on(2)), await fills(on(3))]).toEqual([PLANNED(NOON), [ELEVEN]]);
    // one day out, not written yet and written
    await undone(() => skipDay(db, a, { ...p, blockId, day: on(3) }));
    await undone(() => trashEntry(db, a, row.id));
    for (const day of [on(2), on(3)])
      expect([await open(day), await rows(day), await fills(day)]).toEqual([0, [], []]);
    expect(await fills(on(5))).toEqual([ELEVEN]);
    // stopped: its rows still planned go, the one put by hand stays
    await undone(() => stopRepeat(db, a, { ...p, id: first }));
    for (const day of [on(4), on(5)])
      expect([await rows(day), await fills(day)]).toEqual([[], []]);
    expect(await rows(on(1))).toEqual([[TEN, "planned", "typed"]]);
  });

  it("put by hand over the repeat's day it counts once, and its key opens on that repeat", async () => {
    const t = await thing(kind);
    const blockId = await repeat(await put(t, TODAY, TEN, kind), every(TEN));
    const hand = await put(t, on(1), NOON);
    expect(await fills(on(1))).toEqual([]);
    expect([await open(on(1)), await rows(on(1))]).toEqual([
      0,
      [[NOON, "planned", "typed"]],
    ]);
    expect(await readRepeat(db, a, hand, clock)).toMatchObject(every(TEN));
    // another thing of the same kind of entry is not that one
    await put(await item("exercise", "Panca"), on(2), TEN);
    expect(await fills(on(2))).toEqual([TEN]);
    // taken out it takes the repeat's day with it
    await trashEntry(db, a, hand);
    expect([await open(on(1)), await rows(on(1))]).toEqual([0, []]);
    expect((await readBlocks(db, a)).map((b) => b.id)).toEqual([blockId]);
  });

  it("in a part of the day no hour is made up; given one, or ticked, it lasts as it did", async () => {
    const t = await thing(kind);
    await repeat(await put(t, TODAY, TEN, kind), MORNING);
    await open(on(1));
    const { id } = await its(on(1));
    expect(await its(on(1))).toMatchObject({ start: null, end: null, minute: null });
    const ends = async () => {
      const i = await its(on(1));
      return i.end && [i.minute, (i.end.getTime() - i.start!.getTime()) / 60_000];
    };
    await undone(() => setEntryTime(db, a, id, TEN, clock, NOW));
    expect(await ends()).toEqual(LASTS[kind] && [TEN, LASTS[kind]]);
    await setEntryTime(db, a, id, null, clock, NOW);
    const tick = { at: instantAt(on(1), NOON, clock), today: on(1) };
    await undone(() => setEntryStatus(db, a, id, "done", tick));
    expect(await ends()).toEqual(LASTS[kind] && [NOON - LASTS[kind], LASTS[kind]]);
    // back to planned: as it was, a run with no set
    await undone(() => setEntryStatus(db, a, id, "planned"));
    expect(await setsOf(id)).toEqual([]);
    expect(await its(on(1))).toMatchObject({ start: null, end: null, status: "planned" });
    // the repeat moved from the part to an hour: the row still planned lasts as before
    await repeat(id, every(ELEVEN));
    expect(await rows(on(1))).toEqual(PLANNED(ELEVEN));
    expect(await ends()).toEqual(LASTS[kind] && [ELEVEN, LASTS[kind]]);
  });

  it("put on an empty day and repeated from it, as from Oggi: one command, one «Annulla»", async () => {
    const t = await thing(kind);
    const make = (when: RepeatWhen, day = on(3)) =>
      putAndRepeat(db, a, { key: "item:" + t, day, when, ...p });
    // of another weekday, nothing is left on the day, nor any value or esercizio of it
    await undone(() => make(every(TEN, [1])));
    expect(await db.select().from(s.entries).where(eq(s.entries.userId, a.id))).toEqual(
      [],
    );
    expect([await fills(on(3)), await fills(on(5))]).toEqual([[], [TEN]]);
    expect(await make(every(TEN))).toMatchObject({ ok: false, refused: "repeats" });

    a = await user();
    const other = await thing(kind);
    const both = { key: "item:" + other, day: on(3), when: MORNING, ...p };
    await undone(() => putAndRepeat(db, a, both));
    const hand = await its(on(3));
    expect([hand.start, hand.end, hand.status]).toEqual([null, null, "planned"]);
    expect([canRepeat(hand), thingOf(hand)]).toEqual([true, other]);
    // the day after has the same thing, made as the plan makes it
    await open(on(4));
    const next = await its(on(4));
    const says = ({ kind: k, values, children }: typeof next) => [
      ...[k.key, values, children.map((c) => c.item?.id)],
    ];
    expect(says(next)).toEqual(says(hand));
    expect(await setsOf(hand.id)).toEqual([]);

    a = await user();
    const at = { key: "item:" + (await thing(kind)), day: on(3), when: every(TEN), ...p };
    expect(await putAndRepeat(db, a, at)).toMatchObject({ ok: true, first: on(3) });
    const i = await its(on(3));
    const lasts = i.end && (i.end.getTime() - i.start!.getTime()) / 60_000;
    expect([i.minute, lasts, i.status]).toEqual([TEN, LASTS[kind], "planned"]);
    expect(await fills(on(4))).toEqual([TEN]);
    // another user's thing is none
    const theirs = { ...at, key: "item:" + other };
    expect(await putAndRepeat(db, a, theirs)).toEqual({ ok: false, refused: "cannot" });
  });

  it("another user's: refused, nothing written", async () => {
    const id = await put(await thing(kind), on(1), TEN);
    const before = await ownerTables(db, a);
    const b = await user();
    const ask = { ...p, id, when: every(TEN), amounts: false };
    expect(await repeatEntry(db, b, ask)).toEqual({ ok: false, refused: "gone" });
    expect(await readBlocks(db, b)).toEqual([]);
    expect(await ownerTables(db, a)).toEqual(before);
  });
});

it.each(["walk", "run"] as const)(
  "a %s repeated adds no step: planned the count is what it was, done it is inside it (BD-43)",
  async (kind) => {
    const day = on(1);
    const count = async () =>
      daySteps(await readEnergyRows(db, a, day, day), day, { kg: 80, heightCm: 180 });
    await repeat(await put(await thing(kind), TODAY, TEN), every(TEN));
    expect((await count()).total).toBeNull();
    await open(day);
    const row = await its(day);
    expect(await count()).toMatchObject({ total: null, spans: [] });
    const read = { key: "kind:steps", day, minute: 1140, amount: 9000 };
    const now = instantAt(day, 1200, clock);
    expect(
      await logThing(db, a, read, { clock, now, today: day, choices: [] }),
    ).toMatchObject({ ok: true });
    expect((await count()).total).toBe(9000);
    await setEntryStatus(db, a, row.id, "done", { at: now, today: day });
    const done = await count();
    expect(done.total).toBe(9000);
    expect(done.spans).toHaveLength(1);
  },
);

describe("a run's set comes with its tick (TRAIN-37)", () => {
  const ticked = async (id: string, day: IsoDate) =>
    setEntryStatus(db, a, id, "done", { at: instantAt(day, NOON, clock), today: day });

  it("planned by hand or by its repeat: no set; done: its minutes and km; «Annulla»: none", async () => {
    const t = await thing("run");
    const hand = await put(t, on(1), TEN);
    expect(await setsOf(hand)).toEqual([]);
    await repeat(hand, every(TEN));
    await open(on(2));
    for (const [id, day] of [
      [hand, on(1)],
      [(await its(on(2))).id, on(2)],
    ] as const) {
      await undone(() => ticked(id, day));
      expect(await setsOf(id)).toEqual([
        {
          ...{ durationS: 25 * 60, distanceM: "5000.0", status: "done" },
          startedAt: instantAt(day, TEN, clock),
        },
      ]);
      // the tick taken off later: its set goes, and ticked again it is one
      await undone(() => setEntryStatus(db, a, id, "planned"));
      expect(await setsOf(id)).toEqual([]);
      expect((await its(day)).children.map((c) => c.status)).toEqual(["planned"]);
      await ticked(id, day);
      expect(await setsOf(id)).toHaveLength(1);
    }
  });

  it("a set changed since stays when the tick is taken off, with what was typed", async () => {
    const id = await put(await thing("run"), TODAY, TEN);
    await db
      .update(s.trainingSets)
      .set({ distanceM: "4200" })
      .where(eq(s.trainingSets.userId, a.id));
    await setEntryStatus(db, a, id, "planned");
    expect(await setsOf(id)).toMatchObject([{ distanceM: "4200.0" }]);
  });

  it.each([{ distanceM: "4200" }, { rir: 2 }, { durationS: 1499 }])(
    "ticked, then %o typed on its set: it stays when the tick is taken off",
    async (typed) => {
      const id = await put(await thing("run"), on(1), TEN);
      await ticked(id, on(1));
      const mine = eq(s.trainingSets.userId, a.id);
      await db.update(s.trainingSets).set(typed).where(mine);
      const was = await db.select().from(s.trainingSets).where(mine);
      await setEntryStatus(db, a, id, "planned");
      expect(await db.select().from(s.trainingSets).where(mine)).toEqual(was);
    },
  );

  it("moved to an hour gone by it is still planned, no set: only its tick says it was run", async () => {
    const id = await put(await thing("run"), TODAY, 1320);
    await setEntryTime(db, a, id, TEN, clock, NOW);
    expect((await its(TODAY)).status).toBe("planned");
    expect(await setsOf(id)).toEqual([]);
    await ticked(id, TODAY);
    expect(await setsOf(id)).toMatchObject([{ startedAt: instantAt(TODAY, TEN, clock) }]);
  });

  it("its percorso's km changed: the days to come have the new ones", async () => {
    const t = await thing("run");
    await repeat(await put(t, TODAY, TEN), every(TEN));
    const km = and(
      eq(s.catalogValues.itemId, t),
      eq(s.catalogValues.field, "distanceKm"),
    );
    await db.update(s.catalogValues).set({ num: "6" }).where(km);
    await open(on(1));
    const { id } = await its(on(1));
    await ticked(id, on(1));
    expect(await setsOf(id)).toMatchObject([{ distanceM: "6000.0", durationS: 25 * 60 }]);
  });

  it("with no esercizio «Corsa» it is a tragitto, as its add makes it", async () => {
    const t = await thing("run");
    await repeat(await put(t, TODAY, TEN), every(TEN));
    await db
      .update(s.catalogItems)
      .set({ archivedAt: NOW })
      .where(and(eq(s.catalogItems.userId, a.id), eq(s.catalogItems.name, "Corsa")));
    await open(on(1));
    const row = await its(on(1));
    expect([row.kind.key, row.item!.id, row.status]).toEqual(["trip", t, "planned"]);
  });
});

describe("an esercizio by hand over its repeat, changed in the gym, is still that one", () => {
  const child = async (id: string) => {
    const [x] = await db
      .select({ id: s.entries.id })
      .from(s.entries)
      .where(and(eq(s.entries.parentId, id), isNull(s.entries.deletedAt)))
      .orderBy(asc(s.entries.createdAt));
    return x!.id;
  };
  const WAYS: Record<string, (session: string, other: string) => Promise<unknown>> = {
    "another joins it": (id, other) => addExercise(db, a, id, other),
    "changed for another": async (id, other) =>
      substituteExercise(db, a, await child(id), other),
    "taken out": async (id) => dropExercise(db, a, await child(id), true),
  };
  it.each(Object.keys(WAYS))("%s", async (way) => {
    const t = await thing("exercise");
    await repeat(await put(t, TODAY, TEN, "exercise"), every(TEN));
    const other = await item("exercise", "Panca");
    const id = await put(t, on(1), NOON);
    await undone(() => WAYS[way]!(id, other));
    expect([await open(on(1)), (await items(on(1))).map((i) => i.id)]).toEqual([0, [id]]);
    expect(await fills(on(2))).toEqual([TEN]);
  });
});

it("a session of two esercizi and no scheda is of neither; a percorso put in a blocco by hand stays worked out", async () => {
  const [squat, bench] = [await thing("exercise"), await item("exercise", "Panca")];
  const id = await put(squat, on(1), TEN);
  await addExercise(db, a, id, bench);
  const ask = { ...p, id, when: every(TEN), amounts: false };
  expect(await repeatEntry(db, a, ask)).toEqual({ ok: false, refused: "cannot" });
  const [b] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "block", name: "Tragitto" })
    .returning({ id: s.catalogItems.id });
  const text = {
    ...{ area: "Corpo", recurrence: '{"type":"daily"}' },
    ...{ when: "time", at: "10:00" },
  };
  await db.insert(s.catalogValues).values(
    Object.entries(text).map(([field, x]) => ({
      ...{ userId: a.id, itemId: b!.id, field, text: x },
    })),
  );
  const what = [{ id: await thing("walk"), quantity: null }];
  expect(await setBlockWhat(db, a, b!.id, { items: what })).toBe("ok");
  expect([await open(on(2)), await fills(on(2))]).toEqual([0, [TEN]]);
});
