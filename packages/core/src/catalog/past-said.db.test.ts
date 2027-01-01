// A food changed today never changes a day already eaten, and only a value that was missing is filled in
// (Q-691 (a), W-286 (2), MOD-11): the rows IN-22, IN-23 and MA-05 of `food-cases.tsv`, each undone by
// «Annulla», then random changes on random days. The joins are in `past-kept.db.test.ts`.
import type { PGlite } from "@electric-sql/pglite";
import { and, eq, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser, type TestDb } from "../db/test-db";
import { composeDay } from "../day";
import { readDaysAnd } from "../day/read";
import { createEntry, setEntryLineBrand } from "../entries";
import { addEntryLineVerb, setEntryLineBrandVerb } from "../entries/lines";
import { setEntryStatusVerb } from "../entries/status";
import { updateEntryVerb } from "../entries/write";
import { readFoodChoices, readFoodEstimates } from "../food/catalog";
import { createProductVerb, setEstimateVerb } from "../food/edit";
import { keptRows } from "../food/kept-line";
import { FIBRE_TYPES, KIND_FIELDS, lineEstimates } from "../food/kinds";
import { MICRO_FIELDS } from "../food/micros";
import { removeBrandVerb } from "../food/remove";
import { setSourceVerb } from "../food/set-source";
import { turnFoodVerb } from "../food/turn";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { EATEN_KINDS, kindRegistry } from "../kinds";
import { actVerb } from "../verbs";
import { run } from "../verbs/door";
import { ownerTables, seeded } from "../verbs/property";
import { revert, type Change } from "../verbs/writer";
import { mergeItemsVerb } from "./merge";
import { DAYS, past, TODAY, type Says } from "./test-past";

const AT = "2026-12-20T12:00:00.000Z";
let t: { db: TestDb; client: PGlite; close: () => Promise<void> };
let db: Db;
let o: Owner;
let people = 0;
let my: ReturnType<typeof past>;
// a database a test: each read checks again every answer its database gave before
// (`db/conditional.ts`, `sweep`), so the last tests paid for all of them (over 30 s in CI)
afterEach(() => t.close());
beforeEach(async () => {
  t = await createTestDb();
  db = t.db as unknown as Db;
  o = ownerFromVerifiedSession(await createTestUser(t.db, `s${people++}@example.test`));
  my = past(db, o);
});

/** A pasto logged as the app logs it. */
const log = (
  day: string,
  lines: { food: string; brand?: string | null; values?: Record<string, string> }[],
  status: "done" | "planned" = "done",
) =>
  createEntry(
    db,
    o,
    {
      ...{ kind: "meal", day, status, startAt: null, endAt: null, note: "", values: [] },
      lines: lines.map((l) => ({
        ...{ itemId: l.food, productId: l.brand ?? null, name: "Riga" },
        ...{ quantity: "100", unit: "g" },
        per100: {
          kcal: "100",
          protein: "5",
          carbs: "12",
          fat: "3",
          fibre: "2",
          ...l.values,
        },
      })),
    },
    new Date(AT),
  );
const does = (verb: unknown, input: unknown) =>
  run<unknown, unknown>(db, o, verb as never, input as never);
const says = (itemId: string, field: string, num: string | null) =>
  does(setEstimateVerb, { itemId, field, num });
const act = (verb: string, type: string, id: string | null, payload: unknown = {}) =>
  does(actVerb, { verb, type, id, payload, at: AT });
const brandOf = (foodId: string, brand: string, values: Record<string, string>) =>
  does(createProductVerb, { foodId, brand, values });
const bin = (productId: string) => does(removeBrandVerb, { productId, at: AT });
const unite = (keepId: string, goneId: string) =>
  does(mergeItemsVerb, { keepId, goneId, at: AT });

/** What each line says of its food, by line, as the day drawn on `today` reads it. */
async function lines(today = TODAY) {
  const { days } = await readDaysAnd(
    ...([db, o, DAYS[0]!, TODAY, undefined, undefined, () => EATEN_KINDS] as const),
  );
  const registry = kindRegistry(days[0]?.userKinds ?? []);
  const all = days
    .map((d) => composeDay(d, registry))
    .flatMap((d) => [...d.timed, ...d.untimed].flatMap((i) => i.lines));
  const ids = all.flatMap((l) => [l.itemId, l.productId].flatMap((x) => x ?? []));
  const est = await readFoodEstimates(
    ...([db, o, [...new Set(ids)], await readFoodChoices(db, o, today)] as const),
  );
  return new Map(all.map((l) => [l.id, lineEstimates(l, est) ?? {}]));
}
const FIELDS = [...KIND_FIELDS, ...MICRO_FIELDS, "caffeine", "creatine", "water"];
/** Every value the lines said is still said, a macro's kinds as one; only what was missing may come. */
async function stillSaid(
  was: Awaited<ReturnType<typeof lines>>,
  why: string,
  on = TODAY,
) {
  const is = await lines(on);
  const units = (e?: Record<string, string>) =>
    keptRows(e, FIELDS, ["group", FIBRE_TYPES]);
  for (const [id, est] of was)
    for (const [unit, rows] of units(est))
      expect(units(is.get(id)).get(unit), `${why}: ${unit}`).toEqual(rows);
}
const keptOn = async () =>
  (
    await db
      .select({ field: s.entryLineValues.field })
      .from(s.entryLineValues)
      .where(
        and(eq(s.entryLineValues.userId, o.id), like(s.entryLineValues.field, "est%")),
      )
  ).map((r) => r.field);
const idOf = (r: unknown) => (r as { value: { id: string } }).value.id;

const RICH: Says = {
  ...{ vitC: 50, ca: 30, caffeine: 7, creatine: 2, water: 80, group: "fruit" },
  ...{ carbs_intrinsic: 3, carbs_free: 1, fibreTypes: "insoluble,pectin", edible: 80 },
};

describe("a food changed leaves the days eaten as they were (Q-691 (a), MOD-11)", () => {
  it("IN-22: a value corrected: one row a line, the next one eaten reads the new", async () => {
    const food = await my.item("food", "Kiwi", RICH);
    await log(DAYS[0]!, [{ food }]);
    await my.joinKeeps(() => says(food, "vitC", "60"));
    await says(food, "vitC", "60");
    expect(await keptOn()).toEqual(["est.vitC"]);
    await log(DAYS[1]!, [{ food }]);
    expect([...(await lines()).values()].map((e) => Number(e["vitC"]))).toEqual([40, 48]);
    // corrected again: each day what it said
    await my.joinKeeps(() => says(food, "vitC", "70"));
    await says(food, "vitC", null);
    expect([...(await lines()).values()].map((e) => Number(e["vitC"]))).toEqual([40, 48]);
  });

  it("IN-22: the group, the share eaten, the name a study's factors go by", async () => {
    const food = await my.item("food", "Broccoli", { ...RICH, group: "vegetables" });
    await log(DAYS[0]!, [{ food }, { food, values: { "stato.lessato": "1" } }]);
    for (const p of [
      { values: { group: "legumes" } },
      { values: { edible: 50 } },
      { name: "Verdura" },
    ])
      await my.joinKeeps(() => act("edit", "food", food, p));
  });

  it("IN-22: a kind said typed, or one more kind, moves no split of a macro", async () => {
    const food = await my.item("food", "Pane", RICH);
    await says(food, "carbs_free", "1");
    await log(DAYS[0]!, [{ food }]);
    await my.joinKeeps(() =>
      does(setSourceVerb, { of: "item", id: food, field: "carbs_free", source: "label" }),
    );
    await my.joinKeeps(() => says(food, "carbs_whole", "5"));
    await my.joinKeeps(() => says(food, "fibre_gos", "5"));
  });

  it("a missing value is filled in, on a line that keeps another too", async () => {
    const food = await my.item("food", "Mela", { vitC: 50 });
    await log(DAYS[0]!, [{ food }]);
    const rows = await ownerTables(db, o);
    const did: Change[][] = [];
    for (const [f, n] of [
      ["vitC", "60"],
      ["fe", "3"],
      ["fat_sfa", "2"],
      ["fe", "4"],
    ] as const) {
      const r = await says(food, f, n);
      if (r.ok) did.push(r.changes);
    }
    const [est] = [...(await lines()).values()];
    expect([est!["vitC"], est!["fe"], est!["fat_sfa"]].map(Number)).toEqual([50, 3, 2]);
    for (const c of did.reverse()) expect(await revert(db, o, c)).toEqual({ ok: true });
    expect(await ownerTables(db, o)).toEqual(rows);
  });

  it("a joined line is filled from no other food, one corrected before it too", async () => {
    const [keep, gone] = [
      await my.item("food", "Pera", { vitC: 5 }),
      await my.item("food", "Pera 2", { vitC: 50, ca: 9 }),
    ];
    await log(DAYS[0]!, [{ food: gone }]);
    await says(gone, "vitC", "55");
    await my.joinKeeps(() => unite(keep, gone));
    await unite(keep, gone);
    await my.joinKeeps(() => says(keep, "fe", "3"));
    await my.joinKeeps(() => says(keep, "ca", "3"));
  });

  it("one only planned follows its food until it is eaten", async () => {
    const food = await my.item("food", "Uva", { vitC: 50 });
    await log("2026-12-04", [{ food }], "planned");
    await db
      .update(s.entries)
      .set({ status: "planned" })
      .where(eq(s.entries.userId, o.id));
    await says(food, "vitC", "60");
    expect([...(await lines()).values()].map((e) => Number(e["vitC"]))).toEqual([60]);
  });
});

describe("a marca leaves the days eaten without one as they were (IN-23, MA-05)", () => {
  /** A food with no value of its own, two marche that differ, eaten plain and on each. */
  const milk = async () => {
    const food = await my.item("food", "Latte", { water: 88 });
    const a = await my.item(
      "product",
      "Lidl",
      { vitC: 10, carbs_free: 2, ca: 120 },
      food,
    );
    const b = await my.item("product", "Coop", { vitC: 30, carbs_intrinsic: 4 }, food);
    await log(DAYS[0]!, [{ food }, { food, brand: a }, { food, brand: b }]);
    return { food, a, b };
  };

  it("one added", async () => {
    const food = await my.item("food", "Latte", { vitC: 5, caffeine: 1 });
    await log(DAYS[0]!, [{ food }]);
    await my.joinKeeps(() => brandOf(food, "Lidl", { vitC: "10" }));
    await my.joinKeeps(() =>
      act("create", "product", null, { name: "Coop", parentId: food }),
    );
    const c = idOf(await brandOf(food, "Bio", {}));
    await my.joinKeeps(() => says(c, "caffeine", "9"));
  });

  it("IN-23: one eaten more", async () => {
    const { food, b } = await milk();
    const was = await lines();
    for (let i = 0; i < 5; i++) await log(DAYS[1]!, [{ food, brand: b }]);
    await stillSaid(was, "eaten");
  });

  it("IN-23: 60 and 200 days gone by", async () => {
    const { food, b } = await milk();
    for (let i = 0; i < 5; i++) await log(DAYS[1]!, [{ food, brand: b }]);
    await log(DAYS[2]!, [{ food }]);
    const was = await my.shown();
    expect(await my.shown("2027-02-18")).toEqual(was);
    expect(await my.shown("2027-07-08")).toEqual(was);
  });

  it("a line moved to no marca keeps the mean of that moment", async () => {
    const { food, a, b } = await milk();
    const { days } = await readDaysAnd(
      ...([db, o, DAYS[0]!, DAYS[0]!, undefined, undefined, () => EATEN_KINDS] as const),
    );
    const e = composeDay(days[0]!, kindRegistry([])).untimed[0]!;
    const line = e.lines.find((l) => l.productId === a)!;
    await setEntryLineBrand(db, o, e.id, line.id, {
      ...{ itemId: food, productId: null, formatId: null, name: "Latte", unit: "g" },
      per100: { kcal: "60" },
    });
    const was = await my.shown();
    for (let i = 0; i < 5; i++) await log(DAYS[1]!, [{ food, brand: b }]);
    expect((await my.shown()).days[0]).toEqual(was.days[0]);
  });

  it("MA-05: one archived, given back, deleted", async () => {
    const { food, a, b } = await milk();
    await my.joinKeeps(() => bin(a));
    await bin(a);
    await log(DAYS[2]!, [{ food }]);
    const [was, rows] = [await lines(), await ownerTables(db, o)];
    const back = await act("restore", "product", a);
    await stillSaid(was, "given back");
    // its calcium, that the last pasto lacked, is filled in: from then on that pasto's too
    const filled = await lines();
    expect([...filled.values()].map((e) => Number(e["ca"]))).toContain(120);
    for (let i = 0; i < 5; i++) await log(DAYS[3]!, [{ food, brand: b }]);
    await says(b, "ca", "10");
    await stillSaid(filled, "eaten since", "2027-02-18");
    expect(back.ok && (await revert(db, o, back.changes))).toMatchObject({ ok: true });
    await stillSaid(was, "undone");
    expect((await ownerTables(db, o)).length).toBe(rows.length);
    await act("restore", "product", a);
    await my.joinKeeps(() => act("delete", "product", a));
    // never eaten nor priced: deleted, not archived
    const c = idOf(await brandOf(food, "Bio", {}));
    await says(c, "vitC", "90");
    await my.joinKeeps(() => bin(c));
  });

  it("its only marca archived: the plain line keeps what it read there", async () => {
    const food = await my.item("food", "Tè", { vitC: 1 });
    const a = await my.item("product", "Lidl", { vitC: 10 }, food);
    await my.eaten(DAYS[0]!, [{ food }]);
    await my.joinKeeps(() => act("archive", "product", a));
    await my.joinKeeps(() => says(a, "vitC", "20"));
  });

  it("the ingrediente archived, held by a pasto or let go by it", async () => {
    const food = await my.item("food", "Riso", { vitC: 1 });
    await my.item("product", "Lidl", { vitC: 10 }, food);
    const meal = await my.item("recipe", "Risotto");
    const part = {
      userId: o.id,
      itemId: meal,
      partItemId: food,
      position: 0,
      quantity: "9",
    };
    await db.insert(s.catalogParts).values(part);
    await log(DAYS[0]!, [{ food }]);
    await my.joinKeeps(() => act("archive", "food", food));
    await act("archive", "food", food);
    await log(DAYS[1]!, [{ food }]);
    const was = await my.shown();
    await db.delete(s.catalogParts).where(eq(s.catalogParts.itemId, meal));
    expect(await my.shown()).toEqual(was);
    await my.joinKeeps(() => act("restore", "food", food));
  });
});

/** One value of every line, eaten or planned, in the order they were logged. */
const reads = async (field: string) =>
  [...(await lines()).values()].map((e) => (e[field] ? Number(e[field]) : null));
const undo = async (r: Awaited<ReturnType<typeof does>>) =>
  r.ok ? revert(db, o, r.changes) : r;
const share = (food: string, edible: number) =>
  act("edit", "food", food, { values: { edible } });
const planned = (food: string) => log(LATER, [{ food }], "planned");
const LATER = "2026-12-04";

describe("two changes, the first undone (Q-691 (a))", () => {
  it("the share, then a value: each its own", async () => {
    const food = await my.item("food", "Kiwi", RICH);
    await log(DAYS[0]!, [{ food }]);
    const first = await share(food, 60);
    const second = await says(food, "vitC", "100");
    expect(await undo(first)).toEqual({ ok: true });
    expect(await reads("vitC")).toEqual([40]);
    const rows = await ownerTables(db, o);
    await my.joinKeeps(() => share(food, 60));
    expect(await ownerTables(db, o)).toEqual(rows);
    expect(await undo(second)).toEqual({ ok: true });
    expect([await reads("vitC"), await keptOn()]).toEqual([[40], []]);
  });

  it("two kinds of one macro: the second still held once the first is back", async () => {
    const food = await my.item("food", "Noci", { fat_sfa: 50, fat_mufa: 20 });
    await log(DAYS[0]!, [{ food }]);
    const was = await my.shown();
    const first = await says(food, "fat_sfa", "10");
    await says(food, "fat_mufa", "90");
    expect(await undo(first)).toEqual({ ok: true });
    expect(await my.shown()).toEqual(was);
    expect([await reads("fat_sfa"), await reads("fat_mufa")]).toEqual([[50], [20]]);
  });

  it("a join, a value of the marca it moved, then the join undone", async () => {
    const [keep, gone] = [
      await my.item("food", "Pera", { vitC: 5 }),
      await my.item("food", "Pera 2", { ca: 9 }),
    ];
    const brand = await my.item("product", "Lidl", { vitC: 50 }, gone);
    await log(DAYS[0]!, [{ food: gone, brand }, { food: gone }]);
    const was = await my.shown();
    const joined = await unite(keep, gone);
    await says(brand, "vitC", "70");
    expect(await undo(joined)).toEqual({ ok: true });
    expect(await my.shown()).toEqual(was);
  });

  it("a line put on another marca, that one corrected, then put back: its first marca's", async () => {
    const food = await my.item("food", "Latte");
    const a = await my.item("product", "Lidl", { vitC: 10 }, food);
    const b = await my.item("product", "Coop", { vitC: 30 }, food);
    const id = await log(DAYS[0]!, [{ food, brand: a }]);
    const [line] = await db
      .select({ id: s.entryLines.id })
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, id));
    const to = { itemId: food, productId: b, formatId: null, name: "Latte", unit: "g" };
    const moved = await does(setEntryLineBrandVerb, {
      ...{ id, lineId: line!.id, to: { ...to, per100: { kcal: "60" } } },
    });
    await says(b, "vitC", "70");
    expect(await reads("vitC")).toEqual([30]);
    expect(await undo(moved)).toEqual({ ok: true });
    expect([await reads("vitC"), await keptOn()]).toEqual([[10], []]);
  });

  it("eaten between a change and its «Annulla»: as its food is again (ADR-0068)", async () => {
    const food = await my.item("food", "Kiwi", { vitC: 50 });
    await log(DAYS[0]!, [{ food }]);
    const first = await says(food, "vitC", "500");
    await log(DAYS[1]!, [{ food }]);
    expect(await reads("vitC")).toEqual([50, 500]);
    expect(await undo(first)).toEqual({ ok: true });
    expect(await reads("vitC")).toEqual([50, 50]);
  });
});

describe("only what was eaten holds what it read (ADR-0068)", () => {
  const two = async () => {
    const food = await my.item("food", "Latte", { water: 88 });
    const a = await my.item("product", "Lidl", { vitC: 100 }, food);
    await my.item("product", "Coop", { vitC: 120 }, food);
    return { food, a };
  };
  const statusOf = (id: string, status: "done" | "planned" | "skipped") =>
    does(setEntryStatusVerb, { id, status });

  it("a planned one follows the mean till its tick, then keeps it; unticked it follows again", async () => {
    const { food, a } = await two();
    const id = await planned(food);
    expect(await keptOn()).toEqual([]);
    await says(a, "vitC", "500");
    expect(await keptOn()).toEqual([]);
    const rows = await ownerTables(db, o);
    const tick = await statusOf(id, "done");
    expect([await reads("vitC"), await keptOn()]).toEqual([[310], ["est.vitC"]]);
    await says(a, "vitC", "100");
    expect(await reads("vitC")).toEqual([310]);
    await my.joinKeeps(() => statusOf(id, "done"));
    const off = await statusOf(id, "planned");
    expect([await reads("vitC"), await keptOn()]).toEqual([[110], []]);
    expect(await undo(off)).toEqual({ ok: true });
    expect(await reads("vitC")).toEqual([310]);
    await says(a, "vitC", "500");
    expect(await undo(tick)).toEqual({ ok: true });
    expect((await ownerTables(db, o)).length).toBe(rows.length);
    expect(await keptOn()).toEqual([]);
  });

  it("said done, or planned again, from its sheet, with its lines or without", async () => {
    const { food } = await two();
    const id = await planned(food);
    const e = {
      ...{ kind: "meal", day: LATER, startAt: null, endAt: null, note: "", values: [] },
    };
    const line = {
      itemId: food,
      productId: null,
      name: "Riga",
      quantity: "9",
      unit: "g",
    };
    for (const with_ of [
      {},
      { lines: [{ ...line, per100: { kcal: "1", "est.vitC": "7" } }] },
    ]) {
      await does(updateEntryVerb, {
        ...{ id, managed: [], e: { ...e, ...with_, status: "done" } },
      });
      expect(await keptOn()).toEqual(["est.vitC"]);
      await does(updateEntryVerb, {
        ...{ id, managed: [], e: { ...e, ...with_, status: "planned" } },
      });
      expect(await keptOn()).toEqual([]);
    }
  });

  it("a line put in a planned pasto, or moved to no marca there", async () => {
    const { food, a } = await two();
    const id = await planned(food);
    const to = { itemId: food, productId: null, name: "Riga", unit: "g", per100: {} };
    await does(addEntryLineVerb, { id, line: { ...to, quantity: "9" } });
    const [line] = await db
      .select({ id: s.entryLines.id })
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, id));
    for (const productId of [a, null])
      await setEntryLineBrand(db, o, id, line!.id, { ...to, productId, formatId: null });
    expect(await keptOn()).toEqual([]);
    await statusOf(id, "done");
    expect(await keptOn()).toEqual(["est.vitC", "est.vitC"]);
  });

  it("a planned one whose food is joined to another is of that one", async () => {
    const [keep, gone] = [
      await my.item("food", "Pera", { vitC: 5 }),
      await my.item("food", "Pera 2", { vitC: 50 }),
    ];
    await planned(gone);
    await unite(keep, gone);
    expect([await reads("vitC"), await keptOn()]).toEqual([[5], []]);
  });
});

describe("the share eaten is the line's own, one row (FD-09)", () => {
  it("moved: one row, and what is filled in later reads by it", async () => {
    const food = await my.item("food", "Kiwi", RICH);
    await log(DAYS[0]!, [{ food }]);
    await my.joinKeeps(() => share(food, 50));
    await share(food, 50);
    expect(await keptOn()).toEqual(["est.edible"]);
    await says(food, "fe", "10");
    await says(food, "vitC", "70");
    expect([await reads("fe"), await reads("vitC")]).toEqual([[8], [40]]);
  });

  it("a food with none gets one: what was eaten was weighed as it is", async () => {
    const food = await my.item("food", "Clementine", { vitC: 50, creatine: 2 });
    await log(DAYS[0]!, [{ food }]);
    await my.joinKeeps(() => share(food, 77));
    await share(food, 77);
    await log(DAYS[1]!, [{ food }]);
    expect([await reads("vitC"), await keptOn()]).toEqual([[50, 38.5], ["est.edible"]]);
    const { creatine } = await my.shown();
    expect(creatine.map(([, g]) => g).sort()).toEqual([1.54, 2]);
  });

  it("the group of a line cooked: one row, its factors those of the group it had", async () => {
    const food = await my.item("food", "Broccoli", { ...RICH, group: "vegetables" });
    await log(DAYS[0]!, [{ food, values: { "stato.lessato": "1" } }]);
    await my.joinKeeps(() => act("edit", "food", food, { values: { group: "legumes" } }));
    await act("edit", "food", food, { values: { group: "legumes" } });
    expect(await keptOn()).toEqual(["est.group=vegetables"]);
  });
});

it("two changes of one food at once: the owner's lock before its lines are read", async () => {
  const food = await my.item("food", "Kiwi", { vitC: 50 });
  await log(DAYS[0]!, [{ food }]);
  const asked: string[] = [];
  const logger = { logQuery: (q: string) => void asked.push(q) };
  const heard = drizzle(t.client, { schema: s, logger }) as unknown as Db;
  await run(heard, o, setEstimateVerb, { itemId: food, field: "vitC", num: "60" });
  const first = (what: string) => asked.findIndex((q) => q.includes(what));
  expect(first("pg_advisory_xact_lock")).toBeGreaterThan(-1);
  // in the read's own statement since 1 Jan: then the write looks at the list's last line, which says
  // whether another change came between, and the verb runs again (`under-lock.db.test.ts`)
  expect(first("pg_advisory_xact_lock")).toBe(first('from "entry_lines"'));
  const writes = asked.slice(first("pg_advisory_xact_lock") + 1);
  expect(writes.filter((q) => q.includes("coalesce(max(l.seq), 0)"))).toHaveLength(1);
});

it.each([200, 330])(
  "a food of %i g corrected, its share said and taken back, is a pasto again (FD-92)",
  async (grams) => {
    const food = await my.item("food", "Panino", {
      ...{ kcal: 200, protein: 9, carbs: 20, fat: 9, fibre: 2 },
      ...{ grams, vitC: 12, ca: 30, fe: 2 },
    });
    await says(food, "fat_sfa", "3");
    await log(DAYS[0]!, [{ food }]);
    await says(food, "vitC", "5");
    await says(food, "fat_mufa", "2");
    await share(food, 50);
    await log(DAYS[1]!, [{ food }]);
    await act("edit", "food", food, { values: { edible: null } });
    await says(food, "ca", "70");
    // one joined to it says all of it itself
    const gone = await my.item("food", "Toast", { vitC: 80, k: 9 });
    await log(DAYS[2]!, [{ food: gone }]);
    await unite(food, gone);
    expect(await keptOn()).toContain("est.edible");
    const kept = await lines();
    // all but the weight a turned line says beside its numbers
    const shown = async () =>
      JSON.parse(
        JSON.stringify(await my.shown(), (k, v) => (k === "grams" ? undefined : v)),
      );
    const [was, rows] = [await shown(), await ownerTables(db, o)];
    const turned = await does(turnFoodVerb, { id: food, to: "recipe" });
    expect(turned).toMatchObject({ value: { ok: true } });
    expect(await shown()).toEqual(was);
    const back = await does(turnFoodVerb, { id: food, to: "food" });
    expect(back).toMatchObject({ value: { ok: true } });
    expect(await shown()).toEqual(was);
    expect(await undo(back)).toEqual({ ok: true });
    expect(await undo(turned)).toEqual({ ok: true });
    expect(await ownerTables(db, o)).toEqual(rows);
    expect([...kept.values()].map((e) => Number(e["vitC"]))).toEqual([12, 2.5, 80]);
  },
);

it("the creatine's doses are the day's own: the marca's, the share eaten, the only marca's (FOOD-40)", async () => {
  const [mono, mix, none] = [
    await my.item("food", "Creatina", { creatine: 100, edible: 50 }),
    await my.item("food", "Pre-allenamento", { creatine: 30 }),
    await my.item("food", "Barretta"),
  ];
  const strong = await my.item("product", "Lidl", { creatine: 40 }, mix);
  await my.item("product", "Coop", { creatine: 8, edible: 50 }, none);
  await log(DAYS[0]!, [{ food: mono }]);
  await log(DAYS[1]!, [{ food: mix, brand: strong }, { food: none }]);
  await log(DAYS[2]!, [{ food: mix }]);
  const { days, creatine } = await my.shown();
  const said = days.map((d) => [d.day, d.compounds.creatine]);
  expect(said).toEqual([
    [DAYS[0], 50],
    [DAYS[1], 48],
    [DAYS[2], 40],
  ]);
  expect(creatine.sort(([a], [b]) => a.localeCompare(b))).toEqual(said);
});

it("another person's lines and foods are never read nor written", async () => {
  const food = await my.item("food", "Kiwi", { vitC: 50 });
  await log(DAYS[0]!, [{ food }]);
  const [mine, rows] = [o, await ownerTables(db, o)];
  o = ownerFromVerifiedSession(await createTestUser(t.db, `s${people++}@example.test`));
  expect(await says(food, "vitC", "60")).toMatchObject({ value: "gone" });
  // a line of theirs that names it by hand reads nothing of it
  await log(DAYS[0]!, [{ food: await past(db, o).item("food", "Kiwi", { vitC: 9 }) }]);
  expect(await ownerTables(db, mine)).toEqual(rows);
});

const SEEDS = Number(process.env.PAST_SEEDS ?? 4);
it.each(Array.from({ length: SEEDS }, (_, i) => i + 1))(
  "random changes on random days: what was said is said, then «Annulla» (seed %i)",
  async (seed) => {
    const r = seeded(seed);
    const field = () =>
      r.pick([
        "vitC",
        "ca",
        "fe",
        "caffeine",
        "creatine",
        "carbs_whole",
        "carbs_free",
        "fat_n3",
      ]);
    const values = () =>
      Object.fromEntries(
        Array.from({ length: r.int(0, 5) }, () => [field(), r.int(0, 90) / 10]),
      );
    const foods: string[] = [];
    const brands: { food: string; id: string }[] = [];
    for (let i = 0; i < 4; i++) {
      const food = await my.item("food", `Cibo ${i}`, {
        ...values(),
        ...(r.next() < 0.7 ? { group: r.pick(["fruit", "vegetables"]) } : {}),
        ...(r.next() < 0.3 ? { edible: r.int(40, 99) } : {}),
      });
      foods.push(food);
      for (const n of ["Lidl", "Coop", "Mutti"].filter(() => r.next() < 0.6))
        brands.push({ food, id: await my.item("product", n, values(), food) });
    }
    const eat = () => {
      const food = r.pick(foods);
      const of = brands.filter((b) => b.food === food);
      return log(r.pick(DAYS), [
        {
          food,
          brand: of.length > 0 && r.next() < 0.6 ? r.pick(of).id : null,
          ...(r.next() < 0.3 ? { values: { "stato.lessato": "1" } } : {}),
        },
      ]);
    };
    for (let i = 0; i < 10; i++) await eat();
    let rows = await ownerTables(db, o);
    let base = await lines();
    let did: { changes: Change[]; why: string }[] = [];
    for (let i = 0; i < 12; i++) {
      const was = await lines();
      const of = () =>
        brands.length > 0 && r.next() < 0.5 ? r.pick(brands).id : r.pick(foods);
      const [why, act_] = r.pick([
        [
          "value",
          () => says(of(), field(), r.next() < 0.2 ? null : String(r.int(0, 99))),
        ],
        [
          "marca",
          () => brandOf(r.pick(foods), `M${i}`, { [field()]: String(r.int(1, 99)) }),
        ],
        [
          "group",
          () => act("edit", "food", r.pick(foods), { values: { group: "legumes" } }),
        ],
        [
          "edible",
          () => act("edit", "food", r.pick(foods), { values: { edible: r.int(9, 99) } }),
        ],
        ["food archived", () => act("archive", "food", r.pick(foods))],
        ["food back", () => act("restore", "food", r.pick(foods))],
        [
          "archived",
          () => act("archive", "product", brands.length ? r.pick(brands).id : foods[0]!),
        ],
        [
          "back",
          () => act("restore", "product", brands.length ? r.pick(brands).id : foods[0]!),
        ],
        ["bin", () => bin(brands.length ? r.pick(brands).id : foods[0]!)],
        ["eaten", null],
      ] as const);
      if (act_) {
        const done = await act_();
        if (done.ok) did.push({ changes: done.changes, why: `${i} ${why}` });
      } else {
        // eaten more: what was undone before it stays undone
        // in any order at times: a refusal, or what was eaten before them all says the same
        const inOrder = r.next() < 0.5;
        for (const c of inOrder ? did.reverse() : did) {
          const back = await revert(db, o, c.changes);
          if (inOrder) expect(back).toEqual({ ok: true });
          else if (back.ok) await stillSaid(base, `${c.why} undone`);
        }
        if (inOrder) expect(await ownerTables(db, o)).toEqual(rows);
        await stillSaid(base, "undone");
        did = [];
        await eat();
        await stillSaid(base, "eaten");
        [rows, base] = [await ownerTables(db, o), await lines()];
      }
      if (act_) await stillSaid(was, `${i} ${why}`);
    }
    await stillSaid(await lines(), "later", "2027-03-01");
  },
  120_000,
);
