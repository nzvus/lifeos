// A thing whose name must be new, made and its answer lost, sent again with the id its screen made:
// the one stored, never «già c'è» about itself (ADR-0070, W-279). The real actions on real tables,
// every add of the Elenco and every form of a new thing.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { F } from "@lifeos/kit";
import { createTestDb, createTestUser, type TestDb } from "@lifeos/core/db/test-db";
import {
  createFood,
  createFormat,
  createProduct,
  setPackSize,
} from "@lifeos/core/food/edit";
import { createRecipe } from "@lifeos/core/food/recipes";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { createExercise } from "@lifeos/core/training";
import { act } from "@lifeos/core/verbs";
import { newExercise } from "./exercise-actions";
import {
  addBrand,
  addBrandFromCode,
  addPack,
  newFood,
  newFoodFromCode,
  newIntake,
  saveFood,
  saveProduct,
} from "./food-actions";
import { newMeal, wayAdd } from "./kin-actions";
import { createSaved } from "./recipe-actions";
import { newRoute } from "./route-actions";
import { newRoutine, saveRoutine } from "./routine-actions";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error("redirect " + to);
  },
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));
vi.mock("@/app/_server/clock", async () => ({
  ownerToday: async () => "2026-12-24",
  ownerClock: async () => ({
    clock: { zone: "Europe/Rome", dayStartMinute: 0 },
    weights: {},
  }),
}));
const LABEL = {
  ...{ barcode: "", name: "Zuppa", description: "Lidl", unit: "g", nova: "" },
  ...{ kcal: "50", protein: "2", carbs: "8", sugars: "3", fat: "1" },
  ...{ saturatedFat: "0.2", fibre: "1", salt: "0.7", packageSize: "", extras: {} },
};
vi.mock("@/app/_server/openfoodfacts", () => ({
  fetchOff: async () => ({ status: "found", prefill: LABEL }),
}));

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
  state.db = db;
});
afterAll(() => close());

/** What the person has before the add: the thing it goes on, or copies. */
type Has = Record<"rice" | "coop" | "meal" | "squat" | "push", string>;
let n = 0;
const person = async (): Promise<{ o: Owner; has: Has }> => {
  const o = ownerFromVerifiedSession(await createTestUser(db as TestDb, "p" + ++n));
  const id = (r: unknown) => (r as { id: string }).id;
  const rice = id(await createFood(db, o, "Riso", "g", { kcal: "350" }));
  const coop = id(await createProduct(db, o, rice, "Coop", { kcal: "340" }));
  const line = {
    ...{ itemId: rice, productId: null, name: "Riso", quantity: "80", unit: "g" },
    per100: { kcal: "350" },
  };
  const meal = await createRecipe(db, o, "Riso in bianco", [line]);
  const none = { pattern: null, equipment: null, sides: "both" } as const;
  const squat = id(await createExercise(db, o, "Squat", none));
  const push = id(await act(db, o, "create", "routine", null, { name: "Push" }));
  return { o, has: { rice, coop, meal, squat, push } };
};

const FIRST = { errors: {}, values: {}, n: 0 };
const posted = (made: string, typed: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({ ...typed, made })) data.set(k, v);
  return data;
};
type Add = (made: string, has: Has, name?: string) => Promise<unknown>;
/** What is added, the name it is stored by, how it is sent; `brand`: its own row is the marca. */
const IN_PLACE: [string, string, Add][] = [
  ["an ingrediente", "Farro", (id) => newFood("Farro", false, id)],
  ["an assunzione", "Magnesio", (id) => newIntake("Magnesio 3 g", id)],
  ["an ingrediente by its code", "Zuppa", (id) => newFoodFromCode("20849054", id)],
  ["an esercizio", "Panca", (id) => newExercise("Panca", id)],
  ["a percorso", "Casa", (id) => newRoute("Casa", id)],
  ["a scheda", "Pull", (id) => newRoutine("Pull", id)],
  ["a pasto", "Cena", (id, h) => newMeal("Cena", h.rice, id)],
  ["a marca", "Lidl", (id, h) => addBrand(h.rice, "Lidl", h.coop, id)],
  [
    "a marca by its code",
    "Lidl",
    (id, h) => addBrandFromCode(h.rice, "20849054", [], id),
  ],
  ["a confezione", F.num(500, "g"), (id, h) => addPack(h.coop, 500, "g", id)],
  ["a ricetta", "Al forno", (id, h) => wayAdd(h.meal, "Al forno", h.meal, id)],
];
const lines = (h: Has, q = "80") => JSON.stringify([{ key: h.rice, quantity: q }]);
const FORMS: [string, string, Add][] = [
  [
    "the form of an ingrediente",
    "Farro",
    (id, _, name = "Farro") =>
      saveFood(
        null,
        FIRST,
        posted(id, { name, kcal: "340", unit: "g", brand: "Esselunga" }),
      ),
  ],
  [
    "the form of a marca",
    "Lidl",
    (id, h, name = "Lidl") =>
      saveProduct(h.rice, FIRST, posted(id, { name, kcal: "340", packageSize: "500" })),
  ],
  [
    "the form of a pasto",
    "Cena",
    (id, h, name = "Cena") =>
      createSaved(
        null,
        { ...FIRST, lines: [] },
        posted(id, { recipeName: name, lines: lines(h) }),
      ),
  ],
  [
    "the form of a scheda",
    "Pull",
    (id, h, name = "Pull") =>
      saveRoutine(
        {},
        { ...FIRST, name: "", order: [] },
        posted(id, { name, "line.0.key": h.squat }),
      ),
  ],
  [
    "a scheda from another",
    "Pull",
    (id, h, name = "Pull") =>
      saveRoutine(
        { from: h.push },
        { ...FIRST, name: "", order: [] },
        posted(id, { name, "line.0.key": h.squat }),
      ),
  ],
];

/** Whether it was told it is stored: null, `made`, `ok`, or the page it opens. */
const done = (add: Promise<unknown>): Promise<unknown> =>
  add.then(
    (r) =>
      r === null ||
      (typeof r === "object" && ("made" in r || (r as { ok?: boolean }).ok === true)) ||
      r,
    (e: Error) => e.message.startsWith("redirect ") || "no answer",
  );
/** Every live thing of theirs with what it holds, as text. */
const all = async (o: Owner) => {
  const mine = and(eq(s.catalogItems.userId, o.id), isNull(s.catalogItems.deletedAt));
  const items = await db.select().from(s.catalogItems).where(mine);
  const of = <T extends { itemId: string }>(
    rows: T[],
    id: string,
    say: (r: T) => string,
  ) =>
    rows
      .filter((r) => r.itemId === id)
      .map(say)
      .sort();
  const values = await db
    .select()
    .from(s.catalogValues)
    .where(eq(s.catalogValues.userId, o.id));
  const parts = await db
    .select()
    .from(s.catalogParts)
    .where(eq(s.catalogParts.userId, o.id));
  return items
    .map((i) => ({
      ...{ id: i.id, name: i.name, under: i.parentId },
      values: of(values, i.id, (v) => [v.field, v.num ?? v.text ?? v.bool].join("=")),
      parts: of(parts, i.id, (p) => p.partItemId + "×" + p.quantity),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
};
const named = async (o: Owner, name: string) =>
  (await all(o)).filter((i) => i.name === name).map((i) => i.id);

let a: { o: Owner; has: Has };
const as = (p: { o: Owner }) => void (state.owner = p.o);
beforeEach(async () => as((a = await person())));

describe.each([...IN_PLACE, ...FORMS])("%s", (_, name, add) => {
  const id = () => crypto.randomUUID();

  it("sent again with its id: the one stored, and said so", async () => {
    const made = id();
    expect(await done(add(made, a.has))).toBe(true);
    const first = await all(a.o);
    expect(await named(a.o, name)).toEqual([made]);
    expect(await done(add(made, a.has))).toBe(true);
    expect(await all(a.o)).toEqual(first);
  });

  it("another one of its name is still refused, nothing written", async () => {
    await done(add(id(), a.has));
    const first = await all(a.o);
    expect(await done(add(id(), a.has))).not.toBe(true);
    expect(await all(a.o)).toEqual(first);
  });

  it("deleted since: a new one", async () => {
    const made = id();
    await done(add(made, a.has));
    await db
      .update(s.catalogItems)
      .set({ deletedAt: new Date() })
      .where(eq(s.catalogItems.id, made));
    expect(await done(add(made, a.has))).toBe(true);
    const now = await named(a.o, name);
    expect([now.length, now.includes(made)]).toEqual([1, false]);
  });

  it("another person's id: refused, their row unchanged, none made", async () => {
    const made = id();
    await done(add(made, a.has));
    const first = await all(a.o);
    const b = await person();
    as(b);
    const theirs = await all(b.o);
    expect(await done(add(made, b.has))).not.toBe(true);
    expect([await all(a.o), await all(b.o)]).toEqual([first, theirs]);
  });
});

describe.each(IN_PLACE)("%s, changed in its box since", (_, name, add) => {
  it("sent again, the change stays", async () => {
    const made = crypto.randomUUID();
    await done(add(made, a.has));
    await db
      .insert(s.catalogValues)
      .values({ userId: a.o.id, itemId: made, field: "salt", num: "9" })
      .onConflictDoUpdate({
        target: [s.catalogValues.itemId, s.catalogValues.field],
        set: { num: "9" },
      });
    await db
      .update(s.catalogParts)
      .set({ quantity: "55" })
      .where(eq(s.catalogParts.itemId, made));
    const first = await all(a.o);
    expect(await done(add(made, a.has))).toBe(true);
    expect(await all(a.o)).toEqual(first);
    expect(await named(a.o, name)).toEqual([made]);
  });
});

describe.each(IN_PLACE)("%s, its name not its own any more", (_, name, add) => {
  const since = async (
    made: string,
    set: Partial<typeof s.catalogItems.$inferInsert>,
  ) => {
    await done(add(made, a.has));
    await db.update(s.catalogItems).set(set).where(eq(s.catalogItems.id, made));
    return (await all(a.o)).find((i) => i.id === made);
  };

  it("renamed since, its first name typed again: a new one, the first as it is", async () => {
    const made = crypto.randomUUID();
    const first = await since(made, { name: F.num(751, "g") });
    expect(await done(add(made, a.has))).toBe(true);
    expect((await all(a.o)).find((i) => i.id === made)).toEqual(first);
    const now = await named(a.o, name);
    expect([now.length, now.includes(made)]).toEqual([1, false]);
  });

  it("archived since: it is there already, and stays archived", async () => {
    const made = crypto.randomUUID();
    await since(made, { archivedAt: new Date() });
    const first = await all(a.o);
    expect(await done(add(made, a.has))).not.toBe(true);
    expect(await all(a.o)).toEqual(first);
    const of = eq(s.catalogItems.id, made);
    const [row] = await db.select().from(s.catalogItems).where(of);
    expect(row!.archivedAt).not.toBeNull();
  });
});

describe.each(FORMS)("%s, typed on since", (_, name, add) => {
  it("sent again, it is the same one with its new name; one taken is refused", async () => {
    const made = crypto.randomUUID();
    await done(add(made, a.has));
    const many = (await all(a.o)).length;
    expect(await done(add(made, a.has, "Altro"))).toBe(true);
    expect([await named(a.o, name), await named(a.o, "Altro")]).toEqual([[], [made]]);
    expect(await all(a.o)).toHaveLength(many);
    await done(add(crypto.randomUUID(), a.has));
    expect(await done(add(made, a.has, name))).not.toBe(true);
    expect(await named(a.o, "Altro")).toEqual([made]);
  });
});

describe("a form sent again, its unit, marca or confezione typed anew: one of each, as typed last", () => {
  const GTIN = "20849054";
  type Typed = Record<string, string>;
  const food = (made: string, typed: Typed) =>
    done(saveFood(null, FIRST, posted(made, { name: "Latte", kcal: "64", ...typed })));
  const brand = (made: string, typed: Typed) =>
    done(saveProduct(a.has.rice, FIRST, posted(made, { kcal: "340", ...typed })));
  /** What stands under a thing: each marca, its confezioni in brackets. */
  const under = async (id: string) => {
    const now = await all(a.o);
    const of = (parent: string) => now.filter((i) => i.under === parent);
    return of(id)
      .map((b) => `${b.name}[${of(b.id).map((p) => [p.name, ...p.values].join(" "))}]`)
      .sort();
  };
  const pack = (n: number, u: "g" | "ml", ...more: string[]) =>
    [F.num(n, u), ...[...more, `size=${n}.0000`, `unit=${u}`].sort()].join(" ");

  it("an ingrediente: g to ml, its marca and its confezione", async () => {
    const made = crypto.randomUUID();
    const first = { unit: "g", brand: "Lidl", packageSize: "500" };
    expect(await food(made, first)).toBe(true);
    const ids = (await all(a.o)).map((i) => i.id);
    for (const [typed, b, p] of [
      [{ unit: "ml" }, "Lidl", pack(500, "ml")],
      [{ unit: "ml", brand: "Coop" }, "Coop", pack(500, "ml")],
      [{ unit: "ml", brand: "Coop", packageSize: "1000" }, "Coop", pack(1000, "ml")],
      [{ brand: "", packageSize: "750" }, "marca non indicata", pack(750, "g")],
    ] as [Typed, string, string][]) {
      expect(await food(made, { ...first, ...typed })).toBe(true);
      expect(await under(made)).toEqual([`${b}[${p}]`]);
      const its = (await all(a.o)).find((i) => i.id === made)!;
      expect(its.values).toContain("unit=" + (typed["unit"] ?? "g"));
    }
    // the same rows all along: a price put on one since stays on it
    expect((await all(a.o)).map((i) => i.id)).toEqual(ids);
    expect(await food(made, { unit: "g", brand: "Lidl" })).toBe(true);
    expect(await under(made)).toEqual(["Lidl[]"]);
    expect(await food(made, { unit: "g" })).toBe(true);
    expect(await under(made)).toEqual([]);
    expect(await food(made, first)).toBe(true);
    expect(await under(made)).toEqual([`Lidl[${pack(500, "g")}]`]);
  });

  it("an ingrediente: a marca there since of the name typed now is refused, both stay", async () => {
    const made = crypto.randomUUID();
    await food(made, { brand: "Lidl", packageSize: "500" });
    await createProduct(db, a.o, made, "Coop", {});
    const was = await under(made);
    expect(await food(made, { brand: "Coop", packageSize: "500" })).toMatchObject({
      errors: { brand: expect.any(String) },
    });
    expect(await under(made)).toEqual(was);
  });

  it("what its marca was given in its box since stays", async () => {
    const made = crypto.randomUUID();
    await food(made, { brand: "Lidl" });
    const [its] = await named(a.o, "Lidl");
    await act(db, a.o, "edit", "product", its!, { values: { salt: 9 } });
    await food(made, { brand: "Lidl Bio" });
    const now = (await all(a.o)).find((i) => i.id === its)!;
    expect([now.name, now.values]).toEqual(["Lidl Bio", ["salt=9.0000"]]);
  });

  it("a marca: its name and its confezione", async () => {
    const made = crypto.randomUUID();
    const others = await under(a.has.rice);
    for (const [name, packageSize, p] of [
      ["Lidl", "500", pack(500, "g")],
      ["Lidl", "750", pack(750, "g")],
      ["Esselunga", "1000", pack(1000, "g")],
      ["Esselunga", "", ""],
    ] as const) {
      expect(await brand(made, { name, packageSize })).toBe(true);
      expect(await under(a.has.rice)).toEqual([...others, `${name}[${p}]`].sort());
    }
  });

  it("a marca: a size there since is refused, both stay", async () => {
    const made = crypto.randomUUID();
    await brand(made, { name: "Lidl", packageSize: "500" });
    const other = {
      name: F.num(750, "g"),
      unit: "g",
      size: "750",
      barcode: null,
    } as const;
    await createFormat(db, a.o, made, other);
    const was = await under(a.has.rice);
    expect(await brand(made, { name: "Lidl", packageSize: "750" })).toMatchObject({
      errors: { packageSize: expect.any(String) },
    });
    expect(await under(a.has.rice)).toEqual(was);
  });

  it("a code that went on a marca there already: one confezione, moved with it", async () => {
    const made = crypto.randomUUID();
    const send = (name: string, packageSize: string) =>
      brand(made, { name, packageSize, barcode: GTIN });
    const held = (n: number) => pack(n, "g", "barcode=" + GTIN);
    expect(await send("Coop", "500")).toBe(true);
    expect(await under(a.has.rice)).toEqual([`Coop[${held(500)}]`]);
    expect(await send("Coop", "750")).toBe(true);
    expect(await under(a.has.rice)).toEqual([`Coop[${held(750)}]`]);
    expect(await send("Lidl", "750")).toBe(true);
    expect(await under(a.has.rice)).toEqual(["Coop[]", `Lidl[${held(750)}]`]);
    // the marca is its own now: back to one that was there is refused, nothing moves
    expect(await send("Coop", "750")).toMatchObject({
      errors: { name: expect.any(String) },
    });
    expect(await under(a.has.rice)).toEqual(["Coop[]", `Lidl[${held(750)}]`]);
  });
});

it("a code added in place on a marca there, its confezione changed in the box since: it stays", async () => {
  const made = crypto.randomUUID();
  await createProduct(db, a.o, a.has.rice, "Lidl", {});
  LABEL.packageSize = "500";
  const send = () => done(addBrandFromCode(a.has.rice, "20849054", [], made));
  expect(await send()).toBe(true);
  const [pack] = await named(a.o, F.num(500, "g"));
  await setPackSize(db, a.o, pack!, "750", F.num(750, "g"));
  const first = await all(a.o);
  expect(await send()).toBe(true);
  expect(await all(a.o)).toEqual(first);
  LABEL.packageSize = "";
});

it("an assunzione sent again with another dose holds it, the same text leaves its own", async () => {
  const made = crypto.randomUUID();
  await newIntake("Magnesio 3 g", made);
  await act(db, a.o, "edit", "food", made, { values: { dose: 5, doseName: "capsula" } });
  const its = async () => (await all(a.o)).find((i) => i.id === made)!.values;
  await newIntake("Magnesio 3 g", made, false);
  expect(await its()).toEqual(expect.arrayContaining(["dose=5.0000", "unit=g"]));
  expect(await newIntake("Magnesio 4 ml", made, true)).toEqual({ made: "Magnesio" });
  expect(await its()).toEqual(
    expect.arrayContaining(["dose=4.0000", "unit=ml", "doseName=capsula"]),
  );
  expect(await named(a.o, "Magnesio")).toEqual([made]);
});

it("a form sent again with other numbers holds the last ones typed", async () => {
  const [food, brand, meal] = [0, 1, 2].map(() => crypto.randomUUID()) as [
    string,
    string,
    string,
  ];
  const save = async (kcal: string, grams: string) => {
    const label = { kcal, brand: "Esselunga", packageSize: grams };
    await done(saveFood(null, FIRST, posted(food, { name: "Farro", ...label })));
    await done(saveProduct(a.has.rice, FIRST, posted(brand, { name: "Lidl", ...label })));
    await done(
      createSaved(
        null,
        { ...FIRST, lines: [] },
        posted(meal, { recipeName: "Cena", lines: lines(a.has, grams) }),
      ),
    );
  };
  await save("340", "80");
  await save("350", "90");
  const now = new Map((await all(a.o)).map((i) => [i.id, i]));
  expect(now.get(food)!.values).toContain("kcal=350.0000");
  expect(now.get(brand)!.values).toContain("kcal=350.0000");
  expect(now.get(meal)!.parts).toEqual([a.has.rice + "×90.00"]);
});
