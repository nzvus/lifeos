// The days of a scheda from its box, on the real migrations (W-219, PAT-13, PL-44): each key's
// write and its «Annulla», the state it names checked again, asked twice stored once, and never
// another person's (ADR-0057).
import { and, eq, isNull } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readClock } from "@lifeos/core/day";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { Db } from "@lifeos/core/db/db";
import { isoWeekday, type IsoDate } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { EVERY_DAY, NOW, on, repeatBed, TODAY } from "@lifeos/core/plans/test-repeat";
import type { DayAct, DayAsk, DayDid } from "@/features/library/thing-day";
import { objectUndo } from "./actions";
import { routineView } from "./routine-view";
import { thingDayAct, thingDays } from "./thing-days";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));
vi.mock("@/app/_server/clock", () => ({
  ownerClock: async () => readClock(state.db as Db, state.owner as Owner),
}));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let push: string;
let n = 0;
const { rows, routine } = repeatBed(() => ({ db, a, food: "" }));
const user = async () =>
  ownerFromVerifiedSession(
    await createTestUser(db as never, `days${(n += 1)}@example.test`),
  );

// a database a test: each read checks again every answer its database gave before
// (`db/conditional.ts`, `sweep`), so the last tests paid for all of them (over 30 s in CI)
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  state.db = db;
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  state.owner = a = await user();
  push = await routine();
});
afterEach(async () => {
  vi.useRealTimers();
  await close();
});

const id = () => crypto.randomUUID();
type Part = DayAsk["part"];
const press = (
  day: string,
  part: Part,
  act: DayAct,
  by = { id: id(), lost: [] as string[] },
) => thingDayAct(push, { day, part, act, by });
const back = async (did: DayDid) => {
  expect(did).toMatchObject({ ok: true, undo: expect.any(String) });
  expect(await objectUndo((did as { undo: string }).undo)).toMatchObject({ ok: true });
};
const seen = async (day: IsoDate) =>
  (await thingDays(push, { from: day, to: day }))!.days[0];
const planned = async (day: IsoDate, minute: number | null = 1080) => {
  const did = await press(day, null, { do: "put", minute });
  expect(did).toMatchObject({ ok: true });
  return (await rows(day)).at(-1)!.id;
};
const every = { days: EVERY_DAY, at: { minute: 1080 } };
const repeat = async (day: IsoDate = on(1)) =>
  press(day, null, { do: "repeat", blockId: null, when: every });
const fillOf = async (day: IsoDate): Promise<Part> => ({
  key: "fill:" + (await seen(day))!.fills[0]!.blockId,
  state: "fill",
});

describe("the read", () => {
  it("opens on today and seven days on; a month; what is no page or no id is refused", async () => {
    expect(await thingDays(push, "open")).toEqual({
      ...{ from: TODAY, to: on(7), days: [], more: false, later: null, repeats: [] },
      ...{ catalog: "routine", today: TODAY, before: 0, after: 7 },
      boundary: expect.any(Number),
      now: expect.any(Number),
    });
    await planned(on(3));
    const month = await thingDays(push, { from: on(1), to: on(20) });
    expect(month!.days.map((d) => d.day)).toEqual([on(3)]);
    for (const p of [
      "all",
      { from: on(2), to: on(1) },
      { from: "2020-01-01", to: on(1) },
      { before: "2026-02-30" },
      { before: on(1), to: on(3) },
    ])
      expect(await thingDays(push, p as never)).toBeNull();
    expect(await thingDays("x", "open")).toBeNull();
  });

  it("past the twelfth session they go on, by «+N»", async () => {
    await db.insert(s.entries).values(
      Array.from({ length: 15 }, (_, i) => ({
        ...{ userId: a.id, kind: "session", day: on(-1 - i), status: "done" as const },
        itemId: push,
      })),
    );
    const open = (await thingDays(push, "open"))!;
    expect([open.days.length, open.before]).toEqual([10, 10]);
    const more = (await thingDays(push, { before: open.from }))!;
    expect([more.days.length, more.before]).toEqual([5, 0]);
  });
});

describe("each key writes once, and its «Annulla» puts it back", () => {
  const D = on(3);

  it("put: planned at the hour in its label, with none when none is known", async () => {
    const did = await press(D, null, { do: "put", minute: 1080 });
    expect((await seen(D))!.uses).toMatchObject([{ status: "planned", minute: 1080 }]);
    await back(did);
    expect(await seen(D)).toBeUndefined();
    await planned(D, null);
    expect((await seen(D))!.uses).toMatchObject([{ status: "planned", minute: null }]);
  });

  it("put asked again after a lost answer: stored once, and its «Annulla» still there", async () => {
    const by = { id: id(), lost: [] };
    const act = { do: "put", minute: 1080 } as const;
    await press(D, null, act, by);
    const again = await press(D, null, act, by);
    expect(await rows(D)).toHaveLength(1);
    await back(again);
    expect(await rows(D)).toHaveLength(0);
  });

  it("put at a minute already planned that day: refused, but the same command asked again", async () => {
    const by = { id: id(), lost: [] };
    const act = { do: "put", minute: 1035 } as const;
    await press(D, null, act, by);
    expect(await press(D, null, act)).toEqual({ ok: false, refused: "changed" });
    expect(await press(D, null, act, by)).toMatchObject({ ok: true });
    expect(await rows(D)).toHaveLength(1);
    expect(await press(D, null, { do: "put", minute: 1095 })).toMatchObject({ ok: true });
    expect(await rows(D)).toHaveLength(2);
  });

  it("the hour: its entry's, still planned; a repeat's, that day only", async () => {
    const key = await planned(D);
    const did = await press(D, { key, state: "planned" }, { do: "hour", minute: 600 });
    expect((await seen(D))!.uses).toMatchObject([{ status: "planned", minute: 600 }]);
    await back(did);
    expect((await seen(D))!.uses).toMatchObject([{ minute: 1080 }]);
    const F = on(5);
    await repeat(on(4));
    const moved = await press(F, await fillOf(F), { do: "hour", minute: 600 });
    expect((await seen(F))!.uses).toMatchObject([{ minute: 600 }]);
    expect((await seen(on(6)))!.fills).toMatchObject([{ minute: 1080 }]);
    await back(moved);
    expect((await seen(F))!.fills).toMatchObject([{ minute: 1080 }]);
  });

  it("today, an hour gone by leaves it planned", async () => {
    await db.insert(s.entries).values({
      ...{ userId: a.id, kind: "session", day: TODAY, status: "planned", itemId: push },
    });
    const key = (await rows(TODAY))[0]!.id;
    await press(TODAY, { key, state: "planned" }, { do: "hour", minute: 480 });
    expect((await seen(TODAY))!.uses).toMatchObject([{ status: "planned", minute: 480 }]);
  });

  it("a day gone: put done with no hour and no serie, its box drawing nothing of it", async () => {
    const P = on(-2);
    const did = await press(P, null, { do: "put", minute: null });
    const [u] = (await seen(P))!.uses;
    expect(u).toMatchObject({ status: "done", minute: null, running: false });
    // nothing to judge: no voto
    expect(await routineView(push, u!.id)).toEqual({
      on: u!.id,
      ground: null,
      voto: null,
    });
    await back(did);
    expect(await db.select().from(s.entries).where(eq(s.entries.userId, a.id))).toEqual(
      [],
    );
    // two on a day, as a pasto
    await press(P, null, { do: "put", minute: null });
    expect(await press(P, null, { do: "put", minute: null })).toMatchObject({ ok: true });
    expect(await rows(P)).toHaveLength(2);
  });

  it("a day gone, planned and never ticked: said done at its planned hour, with no end", async () => {
    const P = on(1);
    const key = await planned(P);
    const all = () => db.select().from(s.entries).where(eq(s.entries.userId, a.id));
    const before = await all();
    vi.setSystemTime(NOW.getTime() + 3 * 86_400_000);
    const did = await press(P, { key, state: "planned" }, { do: "done" });
    expect((await seen(P))!.uses).toMatchObject([{ status: "done", minute: 1080 }]);
    const after = await all();
    expect(after.find((e) => e.id === key)!.endAt).toBeNull();
    expect(after.find((e) => e.parentId === key)!.status).toBe("skipped");
    await back(did);
    const by = (x: { id: string }, y: { id: string }) => (x.id < y.id ? -1 : 1);
    expect((await all()).sort(by)).toEqual(before.sort(by));
  });

  it("out: the entry; where only a repeat fills the day, that day only", async () => {
    const key = await planned(D);
    const did = await press(D, { key, state: "planned" }, { do: "out" });
    expect(await seen(D)).toBeUndefined();
    await back(did);
    expect((await seen(D))!.uses).toHaveLength(1);
    await repeat(on(4));
    const F = on(5);
    const out = await press(F, await fillOf(F), { do: "out" });
    expect(await seen(F)).toMatchObject({
      uses: [],
      fills: [],
      off: [expect.any(String)],
    });
    expect((await seen(on(6)))!.fills).toHaveLength(1);
    await back(out);
    expect((await seen(F))!.fills).toHaveLength(1);
  });

  it("out, planned by hand over a repeat: both go, that day only", async () => {
    const key = await planned(D);
    await repeat(on(1));
    expect(await seen(D)).toMatchObject({ uses: [{ id: key }], fills: [] });
    const did = await press(D, { key, state: "planned" }, { do: "out" });
    expect(await seen(D)).toMatchObject({ uses: [], fills: [] });
    await back(did);
    expect(await seen(D)).toMatchObject({ uses: [{ id: key }], fills: [] });
  });

  it("a session done taken out: its box draws the one before it", async () => {
    const [old, last] = await db
      .insert(s.entries)
      .values(
        [on(-4), on(-2)].map((day) => ({
          ...{
            userId: a.id,
            kind: "session",
            day,
            status: "done" as const,
            itemId: push,
          },
        })),
      )
      .returning({ id: s.entries.id });
    expect((await routineView(push))!.on).toBe(last!.id);
    const did = await press(on(-2), { key: last!.id, state: "done" }, { do: "out" });
    expect((await routineView(push))!.on).toBe(old!.id);
    // the one of an opened day; one that is not there is the last
    expect((await routineView(push, last!.id))!.on).toBe(old!.id);
    await back(did);
    expect((await routineView(push, old!.id))!.on).toBe(old!.id);
  });

  it("repeat: put and repeated in one, changed, stopped", async () => {
    const did = await repeat();
    expect(did).toMatchObject({ repeat: { did: "made", first: on(1) } });
    const blockId = (await thingDays(push, "open"))!.repeats[0]!.blockId;
    const few = { days: [5], at: { minute: 600 } };
    const act = { do: "repeat", blockId, when: few } as const;
    const changed = await press(on(4), await fillOf(on(4)), act);
    expect(changed).toMatchObject({ repeat: { did: "changed", days: [5] } });
    expect((await thingDays(push, "open"))!.repeats).toMatchObject([few]);
    await back(changed);
    const stop = await press(on(4), await fillOf(on(4)), { do: "stop", blockId });
    expect((await thingDays(push, "open"))!.repeats).toEqual([]);
    await back(stop);
    expect((await thingDays(push, "open"))!.repeats).toHaveLength(1);
  });

  it("repeat from one planned by hand: from the day after it, and it says from when", async () => {
    const key = await planned(D);
    const act = { do: "repeat", blockId: null, when: every } as const;
    const did = await press(D, { key, state: "planned" }, act);
    expect(did).toMatchObject({ repeat: { did: "made", first: on(4) } });
    await back(did);
    expect((await seen(D))!.uses).toMatchObject([{ id: key, blockId: null }]);
  });

  it("a repeat moved onto another's hour is one with it; asked again it is stored once", async () => {
    const week = (day: IsoDate, minute: number) => ({
      ...{ days: [isoWeekday(day)], at: { minute } },
    });
    for (const [day, minute] of [
      [on(1), 1080],
      [on(3), 600],
    ] as const) {
      const act: DayAct = { do: "repeat", blockId: null, when: week(day, minute) };
      const key = await planned(day, minute);
      expect(await press(day, { key, state: "planned" }, act)).toMatchObject({
        ok: true,
      });
    }
    const both = (await thingDays(push, "open"))!.repeats;
    expect(both).toHaveLength(2);
    const [own, into] = both.map((r) => r.blockId);
    expect(both.map((r) => r.days)).toEqual([[isoWeekday(on(1))], [isoWeekday(on(3))]]);
    const F = on(8);
    const act: DayAct = {
      ...{ do: "repeat", blockId: own!, when: week(on(1), 600) },
    };
    const fill: Part = { key: "fill:" + own, state: "fill" };
    const by = { id: id(), lost: [] };
    expect(await press(F, fill, act, by)).toMatchObject({ ok: true });
    const one = (await thingDays(push, "open"))!.repeats;
    expect(one.map((r) => r.blockId)).toEqual([into]);
    const again = await press(F, fill, act, by);
    expect((await thingDays(push, "open"))!.repeats).toEqual(one);
    await back(again);
    expect((await thingDays(push, "open"))!.repeats).toHaveLength(2);
  });

  it("stopped, it says the first day still planned by hand; with none, nothing", async () => {
    const key = await planned(D);
    const act = { do: "repeat", blockId: null, when: every } as const;
    await press(D, { key, state: "planned" }, act);
    const blockId = (await thingDays(push, "open"))!.repeats[0]!.blockId;
    // one begun today is no plan that stays: it is being done
    const [begun] = await db
      .insert(s.entries)
      .values({
        ...{ userId: a.id, kind: "session", day: TODAY, status: "planned", itemId: push },
      })
      .returning({ id: s.entries.id });
    await db
      .insert(s.entryValues)
      .values({ userId: a.id, entryId: begun!.id, field: "readiness", num: "3" });
    const F = on(5);
    const stop = await press(F, await fillOf(F), { do: "stop", blockId });
    expect(stop).toMatchObject({ ok: true, stays: D });
    expect((await seen(D))!.uses).toMatchObject([{ id: key, status: "planned" }]);
    await back(stop);
    expect((await thingDays(push, "open"))!.repeats).toHaveLength(1);
    await press(D, { key, state: "planned" }, { do: "out" });
    const none = await press(F, await fillOf(F), { do: "stop", blockId });
    expect(none).toMatchObject({ ok: true });
    expect(none).not.toHaveProperty("stays");
  });

  it("start: one planned opens as it is, nothing written; a repeat's gets its session", async () => {
    await db.insert(s.entries).values({
      ...{ userId: a.id, kind: "session", day: TODAY, status: "planned", itemId: push },
    });
    const key = (await rows(TODAY))[0]!.id;
    expect(await press(TODAY, { key, state: "planned" }, { do: "start" })).toEqual({
      ...{ ok: true, undo: null, started: key },
    });
    await db.delete(s.entries).where(eq(s.entries.id, key));
    // a repeat made before today, Oggi not opened yet
    vi.setSystemTime(new Date(NOW.getTime() - 2 * 86_400_000));
    await repeat(on(-1));
    vi.setSystemTime(NOW);
    const did = await press(TODAY, await fillOf(TODAY), { do: "start" });
    const [session] = await rows(TODAY);
    expect(did).toMatchObject({ ok: true, started: session!.id });
  });
});

describe("refused, and nothing written", () => {
  const D = on(3);
  const all = () =>
    db
      .select()
      .from(s.entries)
      .where(and(eq(s.entries.userId, a.id), isNull(s.entries.deletedAt)));

  it("a state that has become another, a key its day has not, what is no act", async () => {
    const key = await planned(D);
    const before = await all();
    const no = async (day: string, part: Part, act: unknown, why = "changed") =>
      expect(await press(day, part, act as DayAct)).toEqual({ ok: false, refused: why });
    await no(D, { key, state: "done" }, { do: "out" });
    await no(D, { key: id(), state: "planned" }, { do: "out" });
    await no(D, { key, state: "planned" }, { do: "start" });
    await no(on(-1), null, { do: "put", minute: 600 });
    await no(TODAY, null, { do: "put", minute: 1300 });
    await no(on(-1), null, { do: "repeat", blockId: null, when: every });
    await no(D, { key, state: "planned" }, { do: "hour", minute: 1500 }, "cannot");
    // a session is begun in the gym, never ticked here
    await no(D, { key, state: "planned" }, { do: "done" });
    await no(D, { key, state: "planned" }, { do: "eat" }, "cannot");
    await no("2026-02-30", null, { do: "put", minute: 600 }, "cannot");
    await no(D, { key, state: "planned" }, { do: "stop", blockId: id() }, "gone");
    expect(await all()).toEqual(before);
  });

  it("a Put on a day a repeat has filled since", async () => {
    await repeat();
    expect(await press(D, null, { do: "put", minute: 600 })).toEqual({
      ...{ ok: false, refused: "changed" },
    });
  });

  it("another person's days are never read nor written (ADR-0057)", async () => {
    const key = await planned(D);
    await repeat(on(4));
    const F = on(5);
    const fill = await fillOf(F);
    const blockId = fill!.key.slice(5);
    const before = await all();
    state.owner = await user();
    expect(await thingDays(push, "open")).toBeNull();
    const acts: [string, Part, DayAct][] = [
      [on(6), null, { do: "put", minute: 600 }],
      [D, { key, state: "planned" }, { do: "hour", minute: 600 }],
      [D, { key, state: "planned" }, { do: "out" }],
      [F, fill, { do: "out" }],
      [F, fill, { do: "repeat", blockId, when: every }],
      [F, fill, { do: "stop", blockId }],
    ];
    for (const [day, part, act] of acts)
      expect(await press(day, part, act)).toEqual({ ok: false, refused: "gone" });
    // by a thing of their own, the other's entry and repeat are still not reached
    const own = await routineOf(state.owner as Owner);
    for (const [day, part, act] of acts.slice(1))
      expect(
        await thingDayAct(own, { day, part, act, by: { id: id(), lost: [] } }),
      ).toMatchObject({ ok: false });
    expect(await all()).toEqual(before);
  });
});

const routineOf = async (owner: Owner) => {
  const was = a;
  a = owner;
  try {
    return await routine();
  } finally {
    a = was;
  }
};
