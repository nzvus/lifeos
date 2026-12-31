// MOD-11, W-286, ADR-0068: a price, a value, a food made or archived today moves no voto of a day
// eaten: each day is judged by the «valore» reference its week was given, on every screen the same.
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { setPackPriceVerb } from "@lifeos/core/food/edit";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { act } from "@lifeos/core/verbs/index";
import { run } from "@lifeos/core/verbs/door";
import { revert } from "@lifeos/core/verbs/writer";
import { phone, type Routes } from "@/app/api/sync/test-phone";
import { loadDay } from "./day-load";

const state = vi.hoisted(
  () => ({}) as { db?: unknown; owner?: Owner; session?: unknown },
);
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({
  requireOwner: async () => state.owner,
  getSession: async () => state.session,
}));
const { POST } = await import("../../api/sync/route");
const { GET } = await import("../../api/sync/load/route");
const { readLibrary } = await import("./elenco/library-data");
const { foodExtra } = await import("../[area]/[type]/[id]/food-extra");
const { default: ProgressPage } = await import("./andamento/page");
const routes: Routes = {
  POST,
  GET,
  signIn: (o) => void (state.session = { user: { id: o.id } }),
};

const TODAY = "2026-12-23";
const [THIS, LAST] = ["2026-12-21", "2026-12-14"];
/** Days eaten: one of this week, one of the last. */
const EATEN = ["2026-12-22", "2026-12-17"];
const MICROS = ["k", "ca", "fe", "mg", "vitC", "folate"];
/** kcal, protein, carbs, fat, fibre, cents: dear enough that no pasto is at the full «valore». */
const FOODS: [string, number, number, number, number, number, number][] = [
  ["Latte", 48, 3.4, 4.9, 1.6, 0, 12],
  ["Pere", 57, 0.4, 15, 0.1, 3.1, 25],
  ["Noci", 654, 15, 14, 65, 6.7, 150],
  ["Ceci", 120, 7, 18, 2, 6, 20],
  ["Riso", 350, 7, 78, 1, 1.4, 30],
  ["Uova", 140, 12, 1, 10, 0, 45],
];

let db: Db;
let client: Awaited<ReturnType<typeof createTestDb>>["client"];
let a: Owner;
let b: Owner;
let foods: Record<string, string>;
let pack: string;
const closes: (() => Promise<unknown>)[] = [];

async function person(email: string) {
  const o = ownerFromVerifiedSession(await createTestUser(db as never, email));
  const mine = { userId: o.id };
  await db
    .insert(s.settings)
    .values({ ...mine, timezone: "Europe/Rome", sex: "male", birthYear: 1990 });
  const item = async (catalog: string, name: string, parentId: string | null = null) =>
    (
      await db
        .insert(s.catalogItems)
        .values({ ...mine, catalog, name, parentId })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  const ids: Record<string, string> = {};
  for (const [name, ...v] of FOODS) {
    const itemId = (ids[name] = await item("food", name));
    const nums = [
      ...["kcal", "protein", "carbs", "fat", "fibre", "cents"].map((f, i) => [f, v[i]!]),
      ...MICROS.map((f, i) => [f, (v[1]! + i) / 2]),
    ] as [string, number][];
    await db
      .insert(s.catalogValues)
      .values(nums.map(([field, n]) => ({ ...mine, itemId, field, num: String(n) })));
  }
  const formatId = await item("format", "1 kg", ids["Riso"]!);
  await db.insert(s.catalogValues).values([
    { ...mine, itemId: formatId, field: "size", num: "1000" },
    { ...mine, itemId: formatId, field: "unit", text: "g" },
  ]);
  for (const day of [LAST, THIS])
    await db.insert(s.decisions).values({
      ...{ ...mine, kind: "week_targets", day },
      payload: { source: "auto", expenditureKcal: 2600, trendKg: 76, bmr: 1700 },
    });
  for (const day of EATEN) await eat(o, ids, day);
  return { o, ids, formatId };
}
/** A pasto of milk and pears eaten that day, its label's numbers and price kept on its lines. */
async function eat(o: Owner, ids: Record<string, string>, day: string) {
  const mine = { userId: o.id };
  const at = new Date(day + "T12:00:00Z");
  const [e] = await db
    .insert(s.entries)
    .values({ ...mine, kind: "meal", day, status: "done", startAt: at })
    .returning({ id: s.entries.id });
  for (const [position, [name, ...v]] of FOODS.slice(0, 2).entries()) {
    const [l] = await db
      .insert(s.entryLines)
      .values({
        ...{ ...mine, entryId: e!.id, position, itemId: ids[name]!, name },
        ...{ quantity: "200", unit: "g" },
      })
      .returning({ id: s.entryLines.id });
    await db.insert(s.entryLineValues).values(
      ["kcal", "protein", "carbs", "fat", "fibre", "cents"].map((field, i) => ({
        ...{ ...mine, lineId: l!.id, field },
        num: String(v[i]),
      })),
    );
  }
}

const known = () => readClock(db, a);
const open = async (o: Owner, date: string, on = db, write = true) =>
  loadDay(on, o, {
    ...{ date, now: new Date(), area: "oggi" as const, write },
    known: await readClock(on, o),
  });
/** A day's voti as its rows draw them: the pasto's, each line's, their «valore». */
const scores = async (o: Owner, day: string, on = db, write = true) => {
  const d = await open(o, day, on, write);
  const all = [...d.rows, ...d.untimed].map((r) => JSON.stringify(r));
  expect(all.join()).toContain('"key":"value"');
  return all;
};
const past = async (o: Owner) => [await scores(o, EATEN[0]!), await scores(o, EATEN[1]!)];
const weeks = async (o: Owner) =>
  (
    await db
      .select({ payload: s.decisions.payload })
      .from(s.decisions)
      .where(and(ownedBy(s.decisions, o), eq(s.decisions.kind, "week_targets")))
      .orderBy(s.decisions.day)
  ).map((r) => (r.payload as { valueRef?: number[] }).valueRef);
const forget = () =>
  db
    .update(s.decisions)
    .set({ payload: sql`${s.decisions.payload} - 'valueRef'` })
    .where(ownedBy(s.decisions, a));
/** Every price of his foods, times `n`. */
const prices = (o: Owner, n: number) =>
  db
    .update(s.catalogValues)
    .set({ num: sql`${s.catalogValues.num} * ${n}` })
    .where(and(ownedBy(s.catalogValues, o), eq(s.catalogValues.field, "cents")));
async function statements(run: () => Promise<unknown>) {
  const seen = [vi.spyOn(client, "query"), vi.spyOn(client, "transaction")];
  await run();
  const n = seen.reduce((sum, x) => sum + x.mock.calls.length, 0);
  for (const x of seen) x.mockRestore();
  return n;
}
/** The first voto with a «valore» found in what a page answers. */
function scoreIn(
  node: unknown,
  holds: (o: Record<string, unknown>) => boolean = () => true,
) {
  const seen = new Set<unknown>();
  const walk = (x: unknown, inside: boolean): unknown => {
    if (typeof x !== "object" || x === null || seen.has(x)) return undefined;
    seen.add(x);
    const o = x as Record<string, unknown>;
    const here = inside || holds(o);
    const score = o["score"] as { parts?: unknown[] } | undefined;
    if (here && score?.parts) return score;
    for (const v of Object.values(o)) {
      const got = walk(v, here);
      if (got) return got;
    }
    return undefined;
  };
  return walk(node, false) as { value: number; parts: { key: string; score: number }[] };
}
const valueIn = (v: ReturnType<typeof scoreIn>) =>
  v.parts.find((p) => p.key === "value")!.score;

afterEach(async () => {
  vi.useRealTimers();
  for (const c of closes.splice(0)) await c();
});
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(TODAY + "T18:00:00Z") });
  const t = await createTestDb();
  db = t.db as unknown as Db;
  client = t.client;
  closes.push(t.close);
  const [pa, pb] = [await person("a@example.test"), await person("b@example.test")];
  [a, b, foods, pack] = [pa.o, pb.o, pa.ids, pa.formatId];
  Object.assign(state, { db, owner: a });
});

describe("a voto of a day eaten stays (MOD-11)", () => {
  it("a price, its «Annulla», a value, a food made, one archived: nothing moves", async () => {
    // before: as every page showed them; the first opening gives each week its numbers
    const first = await past(a);
    expect((await weeks(a)).map((r) => r?.length)).toEqual([7, 7]);
    const kept = await weeks(a);
    expect(await past(a)).toEqual(first);
    const other = await past(b);
    const others = await weeks(b);

    await prices(a, 2);
    expect(await past(a)).toEqual(first);
    // so it would have moved: the same day with no number kept, then the numbers put back
    await forget();
    expect(await scores(a, EATEN[0]!, db, false)).not.toEqual(first[0]);
    for (const [i, day] of [LAST, THIS].entries())
      await db
        .update(s.decisions)
        .set({
          payload: sql`${s.decisions.payload} || ${JSON.stringify({ valueRef: kept[i] })}::jsonb`,
        })
        .where(and(ownedBy(s.decisions, a), eq(s.decisions.day, day)));

    const priced = await run(db, a, setPackPriceVerb, {
      ...{ formatId: pack, cents: 90, day: TODAY },
    });
    expect(await past(a)).toEqual(first);
    expect(await revert(db, a, priced.ok ? priced.changes : [])).toEqual({ ok: true });
    expect(await past(a)).toEqual(first);
    const edit = { values: { protein: 30 } } as never;
    expect(await act(db, a, "edit", "food", foods["Ceci"]!, edit)).toMatchObject({
      ok: true,
    });
    const made = {
      name: "Lenticchie",
      values: { kcal: 110, protein: 9, cents: 5 },
    } as never;
    expect(await act(db, a, "create", "food", null, made)).toMatchObject({ ok: true });
    const gone = await act(db, a, "archive", "food", foods["Noci"]!, undefined as never);
    expect(gone).toMatchObject({ ok: true });
    expect(await past(a)).toEqual(first);
    expect(await weeks(a)).toEqual(kept);
    // the other person's days and numbers
    expect(await past(b)).toEqual(other);
    expect(await weeks(b)).toEqual(others);
  });

  it("one opening of today gives every week its number, those not opened too", async () => {
    await open(a, TODAY);
    const kept = await weeks(a);
    expect(kept.map((r) => r?.length)).toEqual([7, 7]);
    await prices(a, 3);
    const [now] = await scores(a, EATEN[1]!);
    expect(await weeks(a)).toEqual(kept);
    await prices(a, 2);
    expect((await scores(a, EATEN[1]!))[0]).toBe(now);
  });

  it("a pasto logged late on a past day is judged by that day's number", async () => {
    await past(a);
    await prices(a, 3);
    const late = "2026-12-16";
    await eat(a, foods, late);
    const [first] = await scores(a, late);
    await prices(a, 5);
    expect((await scores(a, late))[0]).toBe(first);
  });

  it("fewer than five priced: nothing stored, no write tried; filled as soon as it can be", async () => {
    const off = inArray(s.catalogValues.itemId, [foods["Ceci"]!, foods["Riso"]!]);
    const priced = and(
      ownedBy(s.catalogValues, a),
      eq(s.catalogValues.field, "cents"),
      off,
    );
    const was = await db.select().from(s.catalogValues).where(priced);
    await db.delete(s.catalogValues).where(priced);
    await open(a, TODAY);
    const lines = await db.$count(s.changes);
    await open(a, TODAY);
    expect(await weeks(a)).toEqual([undefined, undefined]);
    expect(await db.$count(s.changes)).toBe(lines);
    await db.insert(s.catalogValues).values(was);
    await open(a, TODAY);
    expect((await weeks(a)).map((r) => r?.length)).toEqual([7, 7]);
  });
});

describe("one yardstick a day, on every screen", () => {
  it("Oggi's add, the Elenco and the food's box read the week's number", async () => {
    await open(a, TODAY);
    const { clock, weights } = await known();
    const library = async () => {
      const { lists } = await readLibrary(
        ...([db, a, TODAY, clock, weights, true, false, false, "foods"] as const),
      );
      return scoreIn(lists.foods.find((r) => r.name === "Pere"));
    };
    const box = async () => scoreIn(await foodExtra(db, a, foods["Pere"]!, {}));
    const add = async () =>
      scoreIn((await open(a, TODAY)).adds, (o) => o["title"] === "Pere");
    const all = async () => [await library(), await box(), await add()].map(valueIn);
    const [first, ...same] = await all();
    expect(same).toEqual([first, first]);
    expect(first).toBeLessThan(1);
    // the day's reference stands while the prices move: twice the price, half the «valore»
    await prices(a, 2);
    const half = await all();
    for (const v of half) expect(v).toBeCloseTo(first! / 2, 6);
    // with none stored each reads the live one, twice as low: as before the prices moved
    await forget();
    const live = [await library(), await box()].map(valueIn);
    for (const v of live) expect(v).toBeCloseTo(first!, 6);
  });

  it("Andamento gives every week of its range one, at once, and draws by them", async () => {
    const at = async () =>
      scoreIn(
        await ProgressPage({ searchParams: Promise.resolve({ giorni: "30" }) }),
        (o) => o["title"] === "Cibo",
      );
    const first = await at();
    expect((await weeks(a)).map((r) => r?.length)).toEqual([7, 7]);
    const kept = await weeks(a);
    await prices(a, 2);
    expect(await at()).toEqual(first);
    expect(await weeks(a)).toEqual(kept);
    expect(await weeks(b)).toEqual([undefined, undefined]);
  });
});

it("a full week costs no statement: a page that writes nothing, and the one read that finds its week", async () => {
  await open(a, EATEN[1]!);
  await open(a, EATEN[1]!);
  const full = await statements(() => open(a, EATEN[1]!));
  await forget();
  await open(a, EATEN[1]!, db, false);
  const only = await statements(() => open(a, EATEN[1]!, db, false));
  expect(full).toBe(only + 1);
  const filling = await statements(() => open(a, EATEN[1]!));
  expect(filling).toBeGreaterThan(full);
});

describe("a device", () => {
  it("reads the number at its next sync, never writes one; what it had to send goes too", async () => {
    const p = await phone(a, routes);
    closes.push(p.close);
    await p.settle();
    // read there before the server gave the week its number: live, nothing written
    const day = EATEN[0]!;
    const there = await scores(a, day, p.db, false);
    expect(await p.outbox()).toEqual([]);
    // a command waits on the device while the server's page gives the numbers
    const edit = { values: { protein: 8 } } as never;
    await act(p.db, a, "edit", "food", foods["Ceci"]!, edit);
    expect(await p.outbox()).toHaveLength(1);
    const page = await scores(a, day);
    expect(page).toEqual(there);
    await p.settle();
    expect(await p.outbox()).toEqual([]);
    const own = (on: Db) =>
      on
        .select()
        .from(s.decisions)
        .where(ownedBy(s.decisions, a))
        .orderBy(s.decisions.day);
    expect(await own(p.db)).toEqual(await own(db));
    const [chick] = await db
      .select({ num: s.catalogValues.num })
      .from(s.catalogValues)
      .where(
        and(
          eq(s.catalogValues.itemId, foods["Ceci"]!),
          eq(s.catalogValues.field, "protein"),
        ),
      );
    expect(Number(chick!.num)).toBe(8);
    // a price moved there, then here: the day eaten is the same on both
    await prices(a, 2);
    expect(await scores(a, day)).toEqual(there);
    await p.settle();
    expect(await scores(a, day, p.db, false)).toEqual(there);
  });
});
