// An archived thing's repeat stops, for every kind, said by the verb; given back, it starts again
// (PA-15, PA-16 of W-286; PL-40, PL-70); a pasto planned is done by any of its ricette, one made on a
// ricetta only by that (PA-31; PL-02, PL-03, MOD-21).
import { and, eq, isNull } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import { createEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act, undo } from "../verbs";
import { readBlocks, type Block } from "./blocks";
import { coveredBy, lastDone, type PlanEntry } from "./day-blocks";
import { repeatEntry } from "./repeat";
import { at8, clock, NOW, on, p, repeatBed, TODAY } from "./test-repeat";
import { readThingDays } from "./thing-days";
import { writeDayPlan } from "./write-day";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
let food: string;
let milk: string;
let dish: string;
let way: string;
const { item, routine, rows } = repeatBed(() => ({ db, a, food }));

const kcal = (itemId: string) =>
  db.insert(s.catalogValues).values({ userId: a.id, itemId, field: "kcal", num: "100" });
const holds = (itemId: string, partItemId: string) =>
  db
    .insert(s.catalogParts)
    .values({ userId: a.id, itemId, partItemId, position: 0, quantity: "50" });
const line = (itemId: string, name: string) => ({
  ...{ itemId, productId: null, name, quantity: "50", unit: "g" },
  per100: { kcal: "100" },
});

// a database a test: each read checks again every answer its database gave before
// (`db/conditional.ts`, `sweep`), so the last tests paid for all of them (over 30 s in CI)
afterEach(() => close());
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(
    await createTestUser(db as never, `stops${(n += 1)}@example.test`),
  );
  food = await item("food", "Avena");
  milk = await item("food", "Latte");
  dish = await item("recipe", "Porridge");
  const [w] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "recipe_way", name: "Ricco", parentId: dish })
    .returning({ id: s.catalogItems.id });
  way = w!.id;
  await Promise.all([food, milk].map(kcal));
  await holds(dish, food);
  await holds(way, milk);
});

/** Eaten today at 8, of this saved pasto or none, these foods in it. */
const eat = (itemId: string | null, foods: string[], day: IsoDate = TODAY, min = 480) =>
  createEntry(
    db,
    a,
    {
      ...{ kind: "meal", day, status: "done", itemId, note: "", values: [] },
      ...{ startAt: instantAt(day, min, clock), endAt: null },
      lines: foods.map((f) => line(f, f === food ? "Avena" : "Latte")),
    },
    NOW,
  );
const repeat = async (id: string) => {
  const r = await repeatEntry(db, a, { id, when: at8, amounts: false, ...p });
  if (!r.ok) throw new Error(r.refused);
  return r.blockId;
};
const bin = async (type: string, id: string, verb: "archive" | "restore" = "archive") => {
  const r = await act(db, a, verb, type, id, {});
  if (!r.ok) throw new Error(r.refused);
  return r;
};
/** What a coming day shows in the calendar of the thing, and what it writes when it comes. */
const comes = async (thing: string, day: IsoDate) => {
  const known = { clock, timing: { pastPlanned: "done" } } as never;
  const days = await readThingDays(
    db,
    a,
    thing,
    { from: day, to: day },
    { today: TODAY, known },
  );
  const shown = days!.days.flatMap((d) => d.fills).length;
  await writeDayPlan(db, a, day, clock);
  return [shown, days!.repeats.length, (await rows(day)).length];
};
const catalog = () =>
  db
    .select()
    .from(s.catalogItems)
    .where(eq(s.catalogItems.userId, a.id))
    .orderBy(s.catalogItems.id);

/** A daily blocco of this thing, as its Composer makes one. */
const blockOf = async (thing: string) => {
  const block = await item("block", "Ogni giorno");
  await db
    .insert(s.catalogParts)
    .values({ userId: a.id, itemId: block, partItemId: thing, position: 0 });
  await db
    .insert(s.catalogValues)
    .values(
      Object.entries({ area: "Cibo", recurrence: '{"type":"daily"}' }).map(
        ([field, text]) => ({ userId: a.id, itemId: block, field, text }),
      ),
    );
};

/** Each kind of thing: what is repeated, and what its bin archives. */
const CASES: Record<string, () => Promise<[type: string, id: string]>> = {
  "PA-15 a pasto": async () => {
    await repeat(await eat(dish, [food]));
    return ["recipe", dish];
  },
  "PA-16 a pasto, a ricetta of it repeated": async () => {
    await repeat(await eat(way, [milk]));
    return ["recipe", dish];
  },
  "a ricetta": async () => {
    await repeat(await eat(way, [milk]));
    return ["recipe_way", way];
  },
  "an ingrediente eaten alone": async () => {
    await repeat(await eat(null, [food]));
    return ["food", food];
  },
  "a blocco of one ricetta, its pasto archived": async () => {
    await blockOf(way);
    return ["recipe", dish];
  },
  "a blocco of the pasto itself": async () => {
    await blockOf(dish);
    return ["recipe", dish];
  },
  "a scheda": async () => {
    const push = await routine();
    const session = await createEntry(
      db,
      a,
      {
        ...{ kind: "session", day: TODAY, status: "done", itemId: push, note: "" },
        ...{ startAt: instantAt(TODAY, 480, clock), endAt: null, values: [] },
      },
      NOW,
    );
    await repeat(session);
    return ["routine", push];
  },
};

describe.each(Object.entries(CASES))("%s archived", (_, made) => {
  it("its repeat stops, said, shown and written alike; «Annulla» and «Ripristina» start it again", async () => {
    const [type, id] = await made();
    expect(await comes(id, on(1))).toEqual([1, 1, 1]);
    const live = await catalog();
    const gone = await bin(type, id);
    expect(gone.stops).toBe(true);
    expect(await comes(id, on(2))).toEqual([0, 0, 0]);
    // «Annulla»: every row as it was
    expect(await undo(db, a, gone.undo!)).toMatchObject({ ok: true });
    expect(await catalog()).toEqual(live);
    expect(await comes(id, on(3))).toEqual([1, 1, 1]);
    await bin(type, id);
    expect(await comes(id, on(4))).toEqual([0, 0, 0]);
    await bin(type, id, "restore");
    expect(await comes(id, on(5))).toEqual([1, 1, 1]);
  });
});

it("one with something left goes on, and nothing is said: two foods, a pasto's food, a rotation", async () => {
  await repeat(await eat(null, [food, milk]));
  expect((await bin("food", food)).stops).toBeUndefined();
  expect((await comes(milk, on(1)))[2]).toBe(1);
  await bin("food", food, "restore");
  await repeat(await eat(dish, [food], TODAY, 600));
  expect((await bin("food", food)).stops).toBeUndefined();
  // another's repeat is another's
  const b = ownerFromVerifiedSession(
    await createTestUser(db as never, `else${(n += 1)}@example.test`),
  );
  expect(await readBlocks(db, b)).toEqual([]);
  expect(await act(db, b, "archive", "recipe", dish, {})).toMatchObject({ ok: false });
  // its ricetta alone: the pasto's own repeat goes on
  expect((await bin("recipe_way", way)).stops).toBeUndefined();
  expect(await comes(dish, on(2))).toEqual([1, 1, 2]);
});

it("an archived thing's entry is not repeated anew", async () => {
  const id = await eat(dish, [food]);
  await bin("recipe", dish);
  const r = await repeatEntry(db, a, { id, when: at8, amounts: false, ...p });
  expect(r).toEqual({ ok: false, refused: "cannot" });
  const blocks = and(
    eq(s.catalogItems.catalog, "block"),
    isNull(s.catalogItems.deletedAt),
  );
  const made = await db
    .select()
    .from(s.catalogItems)
    .where(and(eq(s.catalogItems.userId, a.id), blocks));
  expect(made).toEqual([]);
});

describe("PA-31 the pasto planned, another of its ricette eaten", () => {
  it("done by any of them; one made on a ricetta only by that", async () => {
    await repeat(await eat(dish, [food]));
    await eat(way, [milk], on(1), 720);
    await writeDayPlan(db, a, on(1), clock);
    expect((await rows(on(1))).map((r) => r.itemId)).toEqual([way]);
    // the calendar says the same
    expect((await comes(dish, on(1)))[0]).toBe(0);
  });
  it("one made on a ricetta stays due when another is eaten", async () => {
    await repeat(await eat(way, [milk]));
    await eat(dish, [food], on(1), 720);
    await writeDayPlan(db, a, on(1), clock);
    expect((await rows(on(1))).map((r) => r.itemId).sort()).toEqual([dish, way].sort());
  });
  it("its own repeat has a ricetta first, the pasto's stays due", () => {
    const at = (id: string, of: string, ways?: string[]) =>
      ({
        ...{ id, name: id, area: "Cibo", items: [], kind: "meal", lines: [], of },
        ...{ defaults: {}, when: { kind: "none" }, durationMin: null },
        recurrence: { type: "daily" },
        ...(ways ? { ways: { [of]: ways } } : {}),
      }) as unknown as Block;
    const eaten = {
      ...{ id: "e", day: TODAY, kind: "meal", itemId: "way", category: null },
      ...{ minute: 700, status: "done" },
    } as PlanEntry;
    const due = [at("pasto", "dish", ["way"]), at("ricetta", "way")];
    expect([...coveredBy([eaten], due, new Set())]).toEqual([["e", "ricetta"]]);
    expect([...coveredBy([eaten], due.slice(0, 1), new Set())]).toEqual([["e", "pasto"]]);
    // a rotation's turn: a ricetta eaten is its pasto's (PL-02)
    const turns = {
      ...at("cena", "x", undefined),
      ...{ kind: null, lines: null, of: null, ways: { dish: ["way"] } },
      items: ["dish", "other"].map((itemId) => ({ itemId, quantity: null })),
    } as Block;
    expect(lastDone([turns], [eaten]).get("cena")).toBe("dish");
  });
});
