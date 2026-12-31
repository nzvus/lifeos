// A join never moves a number of a day already eaten (W-286 (2), MOD-11): the rows IN-01, IN-02, IN-07,
// IN-17 and MA-02 of `food-cases.tsv`, then random pasts joined at random.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { composeDay } from "../day";
import { readClock, readDaysAnd } from "../day/read";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser, type TestDb } from "../db/test-db";
import { readFoodChoices, readFoodEstimates, readFoodWater } from "../food/catalog";
import { COMPOUND_FIELDS, mealCompounds } from "../food/compounds";
import { readCreatineDoses } from "../food/creatine-read";
import { dayFood, foodOf } from "../food/day";
import { KIND_FIELDS } from "../food/kinds";
import { dayMicros, MICRO_FIELDS } from "../food/micros";
import { foodParts } from "../food/score";
import { foodWater } from "../food/water";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { EATEN_KINDS, kindRegistry } from "../kinds";
import { act } from "../verbs";
import { run } from "../verbs/door";
import { ownerTables, seeded } from "../verbs/property";
import { revertSealed, sealUndo } from "../verbs/undo";
import { revert } from "../verbs/writer";
import { makeBrandOfVerb } from "./brand-of";
import { mergeItemsVerb } from "./merge";

const TODAY = "2026-12-20";
const AT = "2026-12-20T12:00:00.000Z";
const DAYS = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
let t: { db: TestDb; close: () => Promise<void> };
let db: Db;
let o: Owner;
let people = 0;

beforeAll(async () => {
  t = await createTestDb();
  db = t.db as unknown as Db;
});
afterAll(() => t.close());
beforeEach(async () => {
  o = ownerFromVerifiedSession(await createTestUser(t.db, `p${people++}@example.test`));
});

type Says = Record<string, number | string>;
const item = async (
  catalog: string,
  name: string,
  says: Says = {},
  parentId: string | null = null,
) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: o.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id });
  const values = Object.entries(says).map(([field, v]) => ({
    ...{ userId: o.id, itemId: r!.id, field, source: "label", confidence: "0.9" },
    ...(typeof v === "number" ? { num: String(v) } : { text: v }),
  }));
  if (values.length) await db.insert(s.catalogValues).values(values);
  return r!.id;
};
type Line = {
  food: string;
  marca?: string | undefined;
  grams?: number;
  values?: Record<string, number>;
};
/** One pasto eaten on `day`: its lines, each with its label's snapshot. */
const eaten = async (day: string, lines: Line[]) => {
  const [e] = await db
    .insert(s.entries)
    .values({ userId: o.id, kind: "meal", day, status: "done" })
    .returning({ id: s.entries.id });
  for (const [position, l] of lines.entries()) {
    const [row] = await db
      .insert(s.entryLines)
      .values({
        ...{ userId: o.id, entryId: e!.id, position, unit: "g", name: "Riga" },
        ...{ itemId: l.food, productId: l.marca ?? null },
        quantity: String(l.grams ?? 100),
      })
      .returning({ id: s.entryLines.id });
    const snapshot = l.values ?? { kcal: 100, protein: 5, carbs: 12, fat: 3, fibre: 2 };
    await db.insert(s.entryLineValues).values(
      Object.entries(snapshot).map(([field, n]) => ({
        ...{ userId: o.id, lineId: row!.id, field, num: String(n) },
      })),
    );
  }
};

const REFS = {
  ...{ kcal: 2200, protein: 120, fibre: 30, valueRef: 3 },
  micros: { vitC: 80, ca: 950, fe: 11, k: 3500, mg: 350, vitA: 750, folate: 330 },
};
/** Every number his past days show: the sums, the kinds, the micros, the compounds, the water, the voto. */
async function shown() {
  const choices = await readFoodChoices(db, o, TODAY);
  const { days } = await readDaysAnd(
    db,
    o,
    DAYS[0]!,
    DAYS.at(-1)!,
    undefined,
    undefined,
    () => EATEN_KINDS,
  );
  const registry = kindRegistry(days[0]?.userKinds ?? []);
  const all = days
    .map((x) => composeDay(x, registry))
    .flatMap((d) => [...d.timed, ...d.untimed].map((i) => ({ day: d.day, i })));
  const ids = [
    ...new Set(
      all.flatMap(({ i }) =>
        i.lines.flatMap((l) => [l.itemId, l.productId].flatMap((x) => x ?? [])),
      ),
    ),
  ];
  const estimates = await readFoodEstimates(db, o, ids, choices);
  const waters = await readFoodWater(db, o, ids);
  const out = all.map(({ day, i }) => {
    const f = foodOf(i, estimates);
    return {
      day,
      food: dayFood([f]),
      micros: dayMicros([f]),
      compounds: mealCompounds(i.lines, null, estimates),
      water: foodWater([i], estimates),
      waterAlone: foodWater([i], waters),
      voto: foodParts(f.lines, null, REFS),
    };
  });
  return { days: out, creatine: [...(await readCreatineDoses(db, o, "2026-12-05"))] };
}
/** `join`, its past days the same after it, and every row as it was after «Annulla». */
async function joinKeeps(join: () => ReturnType<typeof run<unknown, unknown>>) {
  const [before, rows] = [await shown(), await ownerTables(db, o)];
  const r = await join();
  if (!r.ok) throw new Error(r.detail);
  expect(await shown()).toEqual(before);
  expect(await revert(db, o, r.changes)).toEqual({ ok: true });
  expect(await ownerTables(db, o)).toEqual(rows);
  expect(await shown()).toEqual(before);
  return r;
}
const unite = (keepId: string, goneId: string) =>
  run<unknown, unknown>(db, o, mergeItemsVerb as never, { keepId, goneId, at: AT });
const brandOf = (keepId: string, goneId: string, brand = "Mutti") =>
  run<unknown, unknown>(db, o, makeBrandOfVerb as never, {
    ...{ keepId, goneId, brand, at: AT },
  });

const RICH = {
  ...{ kcal: 40, vitC: 50, ca: 30, caffeine: 7, creatine: 2, water: 80, group: "fruit" },
  ...{ carbs_intrinsic: 3, carbs_free: 1, fibreTypes: "insoluble,pectin" },
};
const FULL = Object.fromEntries(
  [...KIND_FIELDS, ...MICRO_FIELDS, ...COMPOUND_FIELDS, "water"].map((f, i) => [
    f,
    i + 0.5,
  ]),
);
const POOR = { kcal: 60, vitC: 10, carbs_whole: 8, group: "grains" };

describe("a join leaves the past days as they were (MOD-11)", () => {
  it("IN-01: two ingredienti, the one that goes eaten", async () => {
    const [keep, gone] = [
      await item("food", "Kiwi", POOR),
      await item("food", "Kiwi 2", RICH),
    ];
    await eaten(DAYS[0]!, [{ food: gone }]);
    await joinKeeps(() => unite(keep, gone));
  });

  it("IN-02: the kept one takes what it lacked, its own past days do not", async () => {
    const [keep, gone] = [
      await item("food", "Tè", POOR),
      await item("food", "Tè 2", RICH),
    ];
    await eaten(DAYS[0]!, [{ food: keep }]);
    await eaten(DAYS[1]!, [{ food: keep }, { food: gone, grams: 40 }]);
    await joinKeeps(() => unite(keep, gone));
  });

  it("a line with its stati keeps what they left of it", async () => {
    const [keep, gone] = [
      await item("food", "Broccoli", { ...POOR, group: "vegetables" }),
      await item("food", "Broccoli 2", { ...RICH, group: "vegetables", edible: 60 }),
    ];
    const values = { kcal: 30, carbs: 5, fibre: 3, "stato.lessato": 1 };
    await eaten(DAYS[0]!, [{ food: gone, values }]);
    await joinKeeps(() => unite(keep, gone));
  });

  it("a food with nothing known says nothing still", async () => {
    const [keep, gone] = [
      await item("food", "Tisana", RICH),
      await item("food", "Tisana 2"),
    ];
    await eaten(DAYS[0]!, [{ food: gone }]);
    await joinKeeps(() => unite(keep, gone));
  });

  it("two marche of one ingrediente: its lines with none read their mean", async () => {
    const food = await item("food", "Latte", { kcal: 60 });
    const a = await item("product", "Lidl", { vitC: 10 }, food);
    const b = await item("product", "Granarolo", { vitC: 30, water: 88 }, food);
    await eaten(DAYS[0]!, [{ food, marca: a }, { food, marca: b }, { food }]);
    await joinKeeps(() => unite(a, b));
  });

  it("IN-17: «È una marca di», the marca new: it takes every value with its source", async () => {
    const all = { ...RICH, dose: 30, cents: 250, nova: 1 };
    const [keep, gone] = [
      await item("food", "Passata", POOR),
      await item("food", "Passata M", all),
    ];
    await eaten(DAYS[0]!, [{ food: gone }]);
    await eaten(DAYS[1]!, [{ food: keep }]);
    await joinKeeps(() => brandOf(keep, gone));
    await brandOf(keep, gone);
    const [marca] = await db
      .select()
      .from(s.catalogItems)
      .where(
        and(eq(s.catalogItems.parentId, keep), eq(s.catalogItems.catalog, "product")),
      );
    const has = await db
      .select()
      .from(s.catalogValues)
      .where(eq(s.catalogValues.itemId, marca!.id));
    expect(
      Object.fromEntries(has.map((v) => [v.field, v.text ?? Number(v.num)])),
    ).toEqual(all);
    expect(new Set(has.map((v) => v.source + v.confidence))).toEqual(
      new Set(["label0.90"]),
    );
  });

  it("MA-02: two marche of two ingredienti are refused, nothing written", async () => {
    const [milk, oats] = [await item("food", "Latte"), await item("food", "Avena")];
    const a = await item("product", "Lidl", {}, milk);
    const b = await item("product", "Lidl bio", {}, oats);
    await eaten(DAYS[0]!, [{ food: oats, marca: b }]);
    const rows = await ownerTables(db, o);
    expect(await act(db, o, "merge", "product", b, { into: a })).toMatchObject({
      ok: false,
    });
    expect(await unite(a, b)).toMatchObject({ value: null });
    expect(await ownerTables(db, o)).toEqual(rows);
  });

  it("IN-07: the dock's pin goes to the kept one, once, and comes back", async () => {
    const [keep, gone] = [
      await item("food", "Caffè", RICH),
      await item("food", "Caffè 2", RICH),
    ];
    await db
      .insert(s.settings)
      .values({ userId: o.id, prefs: { dock: ["water", gone, keep], other: 1 } })
      .onConflictDoUpdate({
        target: s.settings.userId,
        set: { prefs: { dock: ["water", gone, keep], other: 1 } },
      });
    const r = await unite(keep, gone);
    expect((await readClock(db, o)).dock.pins).toEqual(["water", keep]);
    if (r.ok) expect(await revert(db, o, r.changes)).toEqual({ ok: true });
    expect((await readClock(db, o)).dock.pins).toEqual(["water", gone, keep]);
  });
});

it("a food eaten on 300 days: kept, sealed under what an action is sent (1 MB), undone", async () => {
  const [keep, gone] = [
    await item("food", "Pane", POOR),
    await item("food", "Pane 2", FULL),
  ];
  const rows = await db
    .insert(s.entries)
    .values(
      Array.from({ length: 300 }, () => ({
        ...{ userId: o.id, kind: "meal", day: DAYS[0]!, status: "done" as const },
      })),
    )
    .returning({ id: s.entries.id });
  await db.insert(s.entryLines).values(
    rows.map((e) => ({
      ...{ userId: o.id, entryId: e.id, position: 0, unit: "g", name: "Pane" },
      ...{ itemId: gone, quantity: "50" },
    })),
  );
  const before = await ownerTables(db, o);
  const r = await unite(keep, gone);
  if (!r.ok) throw new Error(r.detail);
  const kept = r.changes.filter((c) => c.table === "entry_line_values");
  expect(kept.flatMap((c) => c.after).length).toBe(300 * 39);
  const token = sealUndo(o, r.changes, "key")!;
  expect(token.length).toBeLessThan(700_000);
  expect(await revertSealed(db, o, token, "key")).toEqual({ ok: true });
  expect(await ownerTables(db, o)).toEqual(before);
});

const SEEDS = Number(process.env.PAST_SEEDS ?? 6);
const FIELDS = {
  ...{
    vitC: 90,
    ca: 200,
    fe: 9,
    k: 500,
    caffeine: 40,
    creatine: 3,
    taurine: 9,
    water: 95,
  },
  ...{
    carbs_whole: 9,
    carbs_free: 9,
    fat_n3: 2,
    fat_sfa: 4,
    fibre_pectin: 2,
    edible: 99,
  },
  ...{ protein_high: 8, "stato.lessato.vitC": 90 },
};
it.each(Array.from({ length: SEEDS }, (_, i) => i + 1))(
  "a random past, joined at random: every number equal, then «Annulla» (seed %i)",
  async (seed) => {
    const r = seeded(seed);
    const says = () => ({
      ...Object.fromEntries(
        Object.entries(FIELDS).flatMap(([f, most]) =>
          r.next() < 0.5
            ? [[f, r.int(f === "edible" ? 40 : 0, most * 10) / 10 || 1]]
            : [],
        ),
      ),
      ...(r.next() < 0.8
        ? { group: r.pick(["fruit", "grains", "vegetables", "dairy"]) }
        : {}),
      ...(r.next() < 0.3 ? { fibreTypes: r.pick(["insoluble", "pectin,gos"]) } : {}),
    });
    // an edible share is 1 to 100; none on a creatine, whose stores read it as stored
    const clean = (v: Says, creatine: boolean) => {
      const { edible, creatine: g, ...rest } = v;
      if (creatine) return { ...rest, creatine: g ?? 1 };
      return { ...rest, ...(edible ? { edible: r.int(40, 100) } : {}) };
    };
    const foods: string[] = [];
    const marche = new Map<string, string[]>();
    for (let i = 0; i < 6; i++) {
      const doses = i === 0;
      const f = await item("food", `Cibo ${i}`, clean(says(), doses));
      foods.push(f);
      const mine: string[] = [];
      for (const name of ["Lidl", "Coop", "Mutti"].filter(() => r.next() < 0.45)) {
        const p = await item(
          "product",
          name,
          { ...clean(says(), false), ...(doses ? { edible: 100 } : {}) },
          f,
        );
        if (r.next() < 0.5)
          await item("format", r.pick(["500 g", "1 kg"]), { size: 500 }, p);
        mine.push(p);
      }
      marche.set(f, mine);
    }
    for (const day of DAYS)
      for (let n = r.int(1, 3); n > 0; n--)
        await eaten(
          day,
          Array.from({ length: r.int(1, 4) }, () => {
            const food = r.pick(foods);
            const mine = marche.get(food)!;
            return {
              food,
              marca: mine.length && r.next() < 0.6 ? r.pick(mine) : undefined,
              grams: r.int(5, 400),
              values: {
                ...{ kcal: r.int(1, 400), protein: r.int(0, 20), carbs: r.int(0, 60) },
                ...{ fat: r.int(0, 20), fibre: r.int(0, 9), salt: r.int(0, 20) / 10 },
                ...{ cents: r.int(10, 900) },
                ...(r.next() < 0.3 ? { "stato.lessato": 1 } : {}),
              },
            };
          }),
        );
    const start = [await shown(), await ownerTables(db, o)] as const;
    const did = [];
    for (let i = 0; i < 4; i++) {
      const keep = r.pick(foods);
      const mine = marche.get(keep)!;
      const [how, x, y] =
        r.next() < 0.3 && mine.length > 1
          ? ([unite, mine[0]!, mine[1]!] as const)
          : ([r.pick([unite, brandOf]), keep, r.pick(foods)] as const);
      const done = await how(x, y);
      if (done.ok) did.push(done.changes);
      expect(await shown(), `join ${i}`).toEqual(start[0]);
    }
    expect(did.flat().length).toBeGreaterThan(0);
    for (const changes of did.reverse())
      expect(await revert(db, o, changes)).toEqual({ ok: true });
    expect(await ownerTables(db, o)).toEqual(start[1]);
    expect(await shown()).toEqual(start[0]);
  },
);
