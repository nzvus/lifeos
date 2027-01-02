/**
 * PRD-31, PAT-114 (Q-614 (a)): a page reads its clock row, his kinds, his foods and his exercises
 * once and hands them on. Each reader answers the same handed them as on its own, its week made
 * the same, by so many statements fewer: none is read twice.
 */
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { counting, createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock, readMicroTargets, readUserKinds } from "@lifeos/core/day";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import { ensureWeekTargets, readEnergyRows, readTargetsFor } from "@lifeos/core/energy";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { createRecipe } from "@lifeos/core/food/recipes";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { readExercises } from "@lifeos/core/training";
import { addContext } from "@/app/(app)/aggiungi/kinds";
import { readPricedDay } from "@/features/day/priced";
import { LIBRARY_USE_DAYS } from "@/features/library/library";
import { readLibrary } from "./elenco/library-data";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

const DAY = "2026-12-17"; // a Thursday: its week is made from the days before the 14th
const ROMA = { name: "Roma", latitude: 41.9, longitude: 12.5 };
const BODY = { sex: "male", birthYear: 1990, heightCm: "178.0" } as const;

let db: Db;
let sent: ReturnType<typeof counting>;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
let known: Awaited<ReturnType<typeof readClock>>;

const entry = async (kind: string, day: string) =>
  (
    await db
      .insert(s.entries)
      .values({ userId: a.id, kind, day, status: "done" })
      .returning({ id: s.entries.id })
  )[0]!.id;
const food = async (o: Owner, name: string, catalog = "food") =>
  (
    await db
      .insert(s.catalogItems)
      .values({ userId: o.id, catalog, name })
      .returning({ id: s.catalogItems.id })
  )[0]!.id;
const kind = (o: Owner, key: string, archivedAt: Date | null = null) =>
  db.insert(s.kinds).values({
    ...{ userId: o.id, key, name: key, domain: "mind", shape: "instant" },
    ...{ definition: { family: "habit", fields: [] }, archivedAt },
  });

beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  ({ close } = t);
  state.db = db = t.db as never;
  // the other person first: a read not held to its owner answers with his
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.invalid"));
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.invalid"));
  state.owner = a;
  const place = { ...ROMA, latitude: "41.9" };
  await db.insert(s.settings).values([
    { userId: b.id, sex: "female", birthYear: 2008, prefs: { place } },
    { userId: a.id, ...BODY, prefs: { place: ROMA } },
  ]);
  const weighed = await entry("weigh_in", "2026-12-10");
  await db
    .insert(s.entryValues)
    .values({ userId: a.id, entryId: weighed, field: "weightKg", num: "80" });
  await kind(b, "altrui");
  await kind(a, "respiro");
  await kind(a, "water", new Date());
  await entry("respiro", DAY);
  await food(b, "Altrui");
  await food(b, "Altrui", "exercise");
  const oats = await food(a, "Avena");
  await db
    .insert(s.catalogValues)
    .values({ userId: a.id, itemId: oats, field: "kcal", num: "370" });
  const line = { itemId: oats, productId: null, name: "Avena", quantity: "60" };
  await createRecipe(db, a, "Porridge", [{ ...line, unit: "g", per100: {} }]);
  await food(a, "Panca piana", "exercise");
  known = await readClock(db, a);
  sent = counting(t.client);
});
afterAll(() => close());
afterEach(() => void vi.useRealTimers());

const statements = async (read: () => Promise<unknown>) => {
  const before = sent.n;
  await read();
  return sent.n - before;
};
const weeks = () =>
  and(eq(s.decisions.userId, a.id), eq(s.decisions.kind, "week_targets"));
/** `read` on its own, then handed what the page read: the same, its week too, `fewer` sent. */
async function same<T>(fewer: number, read: (handed: boolean) => Promise<T>) {
  const run = async (handed: boolean) => {
    await db.delete(s.decisions).where(weeks());
    let answer!: T;
    const n = await statements(async () => (answer = await read(handed)));
    const made = await db
      .select({ day: s.decisions.day, payload: s.decisions.payload })
      .from(s.decisions)
      .where(weeks());
    return { n, answer, made };
  };
  const [alone, handed] = [await run(false), await run(true)];
  expect(handed.answer).toEqual(alone.answer);
  expect(handed.made).toEqual(alone.made);
  expect(alone.n - handed.n).toBe(fewer);
  return { answer: handed.answer, made: handed.made.map((w) => w.day) };
}
const body = (handed: boolean) => (handed ? known.body : undefined);

it("the clock's row holds his body and his city; a city with no number is none", async () => {
  expect([known.body, known.place]).toEqual([BODY, ROMA]);
  const theirs = await readClock(db, b);
  expect(theirs.body).toEqual({ sex: "female", birthYear: 2008, heightCm: null });
  expect(theirs.place).toBeNull();
});

it("the micros' targets from his body: none under 18, none with no sex or year said", async () => {
  const fe = async (handed: boolean) =>
    (await readMicroTargets(db, a, DAY, body(handed)))?.find((m) => m.micro === "fe");
  expect((await same(1, fe)).answer?.value).toBe(11);
  // the other person is 18 in 2026, and a woman
  const at = async (day: string) =>
    (await readMicroTargets(db, b, day))?.find((m) => m.micro === "fe")?.value;
  expect([await at("2025-12-31"), await at("2026-01-01")]).toEqual([undefined, 16]);
  for (const no of [{ sex: null }, { birthYear: null }])
    expect(await readMicroTargets(db, a, DAY, { ...BODY, ...no })).toBeNull();
});

it("E5's rows and the priced day from his body; a day ahead, or no weight, is not priced", async () => {
  const rows = (h: boolean) => readEnergyRows(db, a, "2026-12-02", DAY, body(h));
  expect((await same(1, rows)).answer.profile).toEqual({ ...BODY, heightCm: 178 });
  const priced = (h: boolean) => readPricedDay(db, a, DAY, DAY, 80, body(h));
  // 10 × 80 kg + 6.25 × 178 cm − 5 × 36 years + 5
  expect((await same(1, priced)).answer?.priced.prior.bmr).toBe(1737.5);
  expect(await readPricedDay(db, a, DAY, "2026-12-16", 80)).toBeNull();
  expect(await readPricedDay(db, a, DAY, DAY, null)).toBeNull();
});

it("a week made from his body is stored the same; a day ahead makes none", async () => {
  const week = (h: boolean) =>
    ensureWeekTargets(db, a, DAY, known.clock, undefined, body(h));
  expect((await same(1, week)).made).toEqual(["2026-12-14"]);
  const on = (today: string) => (h: boolean) =>
    readTargetsFor(db, a, DAY, today, known.clock, body(h));
  expect((await same(1, on(DAY))).made).toEqual(["2026-12-14"]);
  expect((await same(0, on("2026-12-16"))).made).toEqual([]);
});

it("the water's week from his kinds, all its types or the box's", async () => {
  // a promise made once, as the page's: the query itself runs again on each await
  const kinds = Promise.resolve(await readUserKinds(db, a));
  for (const only of [undefined, () => ["respiro"]]) {
    const week = (h: boolean) =>
      readWaterWeek(db, a, DAY, {
        ...{ known, ...(only ? { only } : {}), ...(h ? { kinds } : {}) },
      });
    const { days } = (await same(1, week)).answer;
    expect(days.at(-1)!.untimed.map((i) => i.kind.name)).toEqual(["respiro"]);
  }
});

it("the add offers his kinds but the put away and the archived; a junk day is today (V-02, Q-85 (a))", async () => {
  // 02:00 in Rome: still the day before
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-17T01:00:00Z") });
  const rows = await readUserKinds(db, a);
  const add = (day?: string) => (h: boolean) =>
    addContext(db, a, day, h ? rows : undefined);
  const { answer } = await same(1, add("2026-12-01"));
  expect([answer.day, answer.today]).toEqual(["2026-12-01", "2026-12-16"]);
  for (const junk of [undefined, "ieri", "2026-12-1"])
    expect((await add(junk)(true)).day).toBe("2026-12-16");
  // no water: a row of his archives it (his own trackers are all put away with their type)
  expect(answer.kinds.map((k) => k.key)).toEqual(
    "steps weigh_in measurements sleep nap checkin journal".split(" "),
  );
  const away = ["respiro", "activity", "altrui", "steps"].map((k) => answer.away.has(k));
  expect(away).toEqual([true, true, false, false]);
});

it("the Library's lists from the foods and the exercises the page read", async () => {
  const foods = () => readFoodChoices(db, a, DAY, LIBRARY_USE_DAYS, known);
  const exercises = () => readExercises(db, a, DAY);
  const [f, e] = [await foods(), await exercises()];
  const nFoods = await statements(foods);
  expect(await readFoodChoices(db, a, DAY, LIBRARY_USE_DAYS)).toEqual(f);
  expect(await statements(() => readFoodChoices(db, a, DAY, LIBRARY_USE_DAYS))).toBe(
    nFoods + 1,
  );
  const list = (only: "foods" | "meals" | "exercises") => (h: boolean) =>
    readLibrary(
      ...([db, a, DAY, known.clock, known.weights] as const),
      ...([only === "foods", only === "meals", only === "exercises", only] as const),
      ...([undefined, known.use, known.rack] as const),
      h ? { known, ...(only === "exercises" ? { exercises: e } : { foods: f }) } : {},
    );
  // the foods and their clock; and, to judge them, his body for the micros and for the week made
  for (const only of ["foods", "meals"] as const) {
    const { answer, made } = await same(nFoods + 3, list(only));
    expect(answer.lists[only].map((r) => r.name)).toEqual([
      only === "foods" ? "Avena" : "Porridge",
    ]);
    expect(made).toEqual(["2026-12-14"]);
  }
  const { answer } = await same(await statements(exercises), list("exercises"));
  expect(answer.lists.exercises.map((r) => r.name)).toEqual(["Panca piana"]);
});
