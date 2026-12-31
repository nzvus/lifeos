// The days of a cibo, a pasto, a percorso and an esercizio from their boxes, on the real migrations
// (W-219 (6), PAT-13, PL-44, PRD-22): what each lets be done on a day, and what it never writes.
import { eq } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { readClock } from "@lifeos/core/day";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { Db } from "@lifeos/core/db/db";
import type { IsoDate } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { NOW, on, repeatBed, TODAY } from "@lifeos/core/plans/test-repeat";
import type { DayAct, DayAsk, DayDid } from "@/features/library/thing-day";
import { createRoute } from "@lifeos/core/movement/routes";
import { objectUndo } from "./actions";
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
let n = 0;
const { rows, item } = repeatBed(() => ({ db, a, food: "" }));
const user = async () =>
  ownerFromVerifiedSession(
    await createTestUser(db as never, `all-days${(n += 1)}@example.test`),
  );

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  state.db = db;
});
afterAll(() => close());
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  state.owner = a = await user();
});
afterEach(() => vi.useRealTimers());

const id = () => crypto.randomUUID();
const press = (
  thing: string,
  day: string,
  part: DayAsk["part"],
  act: DayAct,
  as?: string,
): Promise<DayDid> =>
  thingDayAct(thing, {
    ...{ day, part, act, by: { id: id(), lost: [] } },
    ...(as ? { as } : {}),
  });
const back = async (did: DayDid) => {
  expect(did).toMatchObject({ ok: true, undo: expect.any(String) });
  expect(await objectUndo((did as { undo: string }).undo)).toMatchObject({ ok: true });
};
const seen = async (thing: string, day: IsoDate) =>
  (await thingDays(thing, { from: day, to: day }))!.days[0];

const parts = (dish: string, foods: string[]) =>
  db.insert(s.catalogParts).values(
    foods.map((partItemId, position) => ({
      ...{ userId: a.id, itemId: dish, partItemId, position },
      ...{ quantity: "80", unit: "g" },
    })),
  );
const things: Record<string, () => Promise<string>> = {
  food: () => item("food", "Avena"),
  dish: async () => {
    const dish = await item("recipe", "Porridge");
    await parts(dish, [await item("food", "Avena")]);
    return dish;
  },
  route: async () => {
    const r = await createRoute(db, a, {
      ...{ name: "Casa", mode: "walk", distanceKm: 2, durationMin: 25 },
      ...{ walkingM: 2000, mapsUrl: null },
    } as never);
    return typeof r === "string" ? r : (r as { id: string }).id;
  },
  exercise: () => item("exercise", "Panca"),
};

describe.each(Object.keys(things))("the days of a %s (W-219 (6))", (what) => {
  it("planned on a day to come, moved, repeated, taken out, each with its «Annulla»", async () => {
    const it_ = await things[what]!();
    const put = await press(it_, on(3), null, { do: "put", minute: 1080 });
    const [u] = (await seen(it_, on(3)))!.uses;
    expect(u).toMatchObject({ status: "planned", minute: 1080, inside: null });
    if (what === "route") expect(u!.shows).toEqual([{ of: "", n: 25, unit: "min" }]);
    const part = { key: u!.id, state: "planned" } as const;
    const moved = await press(it_, on(3), part, { do: "hour", minute: 1140 });
    expect((await seen(it_, on(3)))!.uses[0]).toMatchObject({ minute: 1140 });
    await back(moved);
    const out = await press(it_, on(3), part, { do: "out" });
    expect(await seen(it_, on(3))).toBeUndefined();
    await back(out);
    await back(put);
    const when = { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 1080 } };
    const again = await press(it_, on(1), null, { do: "repeat", blockId: null, when });
    expect(again).toMatchObject({ ok: true });
    expect((await seen(it_, on(2)))!.fills).toHaveLength(1);
    await back(again);
    expect(await seen(it_, on(2))).toBeUndefined();
  });

  it("today: later than now it is planned; at an hour gone nothing is written", async () => {
    const it_ = await things[what]!();
    // it is 20:00
    for (const minute of [null, 1080, 1205])
      expect(await press(it_, TODAY, null, { do: "put", minute })).toMatchObject({
        ok: false,
      });
    expect(await rows(TODAY)).toHaveLength(0);
    const did = await press(it_, TODAY, null, { do: "put", minute: 1290 });
    if (what === "exercise") return expect(did).toMatchObject({ ok: false });
    const [u] = (await seen(it_, TODAY))!.uses;
    expect(u).toMatchObject({ status: "planned", minute: 1290 });
    const done = await press(
      it_,
      TODAY,
      { key: u!.id, state: "planned" },
      { do: "done" },
    );
    expect((await seen(it_, TODAY))!.uses).toMatchObject([{ status: "done" }]);
    await back(done);
    expect((await seen(it_, TODAY))!.uses).toMatchObject([{ status: "planned" }]);
  });

  it("a day gone: done with no hour, only where core can say it", async () => {
    const it_ = await things[what]!();
    const did = await press(it_, on(-2), null, { do: "put", minute: null });
    // an esercizio is its serie: none is said here
    if (what === "exercise") {
      expect(did).toMatchObject({ ok: false, refused: "changed" });
      return expect(await rows(on(-2))).toHaveLength(0);
    }
    const [u] = (await seen(it_, on(-2)))!.uses;
    expect(u).toMatchObject({ status: "done", minute: null });
    // a percorso with no hour has no length either
    expect(u!.shows?.map((x) => x.of)).toEqual(what === "route" ? undefined : ["Avena"]);
    await back(did);
    expect(await rows(on(-2))).toHaveLength(0);
    const wrong = await press(it_, on(-2), null, { do: "put", minute: 600 });
    expect(wrong).toMatchObject({ ok: false, refused: "changed" });
  });
});

it("what a repeat fills today is ticked in one, that day only", async () => {
  const oats = await things["food"]!();
  const when = { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 1290 } };
  await press(oats, on(1), null, { do: "repeat", blockId: null, when });
  const [f] = (await seen(oats, on(2)))!.fills;
  const key = "fill:" + f!.blockId;
  // it begins tomorrow: seen from the day after
  vi.setSystemTime(NOW.getTime() + 2 * 86_400_000);
  const did = await press(oats, on(2), { key, state: "fill" }, { do: "done" });
  expect((await seen(oats, on(2)))!.uses).toMatchObject([{ status: "done" }]);
  await back(did);
  expect((await seen(oats, on(2)))!.fills).toHaveLength(1);
});

it("a dish's ricetta on is the one put; another thing's id is refused", async () => {
  const dish = await things["dish"]!();
  const [way] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "recipe", name: "Al latte", parentId: dish })
    .returning({ id: s.catalogItems.id });
  await parts(way!.id, [await item("food", "Latte")]);
  const put = { do: "put", minute: 480 } as const;
  expect(await press(dish, on(2), null, put, way!.id)).toMatchObject({ ok: true });
  const [row] = await db
    .select()
    .from(s.entries)
    .where(eq(s.entries.day, on(2)));
  expect(row!.itemId).toBe(way!.id);
  expect((await seen(dish, on(2)))!.uses).toMatchObject([{ shows: [{ of: "Latte" }] }]);
  const other = await item("food", "Caffè");
  expect(await press(dish, on(3), null, put, other)).toMatchObject({ refused: "cannot" });
});
