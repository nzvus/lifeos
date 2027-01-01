// Cases of `food-cases.tsv` mended (W-286), each by its ID: what a join, an archive or a bin does, every
// number of the days eaten before it the same after it and after «Annulla» (MOD-11, ADR-0068).
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addNotTwinsVerb, readNotTwins } from "../account/not-twins";
import { makeBrandOfVerb } from "../catalog/brand-of";
import { mergeItemsVerb } from "../catalog/merge";
import { DAYS } from "../catalog/test-past";
import * as s from "../db/schema";
import { addEntryLine } from "../entries";
import { putBackAside, putBackAsideVerb } from "../entries/aside";
import { readBlocks } from "../plans/blocks";
import { WAY_FIELD } from "../kinds/object-types";
import { act } from "../verbs";
import { run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { revert } from "../verbs/writer";
import { removeBrandVerb, removePackVerb } from "./remove";
import { createEstimateRecipe } from "./recipes";
import {
  AT,
  ate,
  casesBed,
  db,
  hands,
  join,
  kcalOf,
  keeps,
  LABEL,
  milk,
  nuts,
  o,
  ofEntry,
  makeDish,
  read,
  repeat,
  RICH,
  ways,
} from "./test-cases";
import { lineTotals } from "./totals";
import { turnFood } from "./turn";
import { joinMeal, nameTwice } from "./way-verbs";

casesBed();

describe("PA-06 a pasto with ricette joined", () => {
  const two = async () => {
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    const meal = await makeDish("Gelato 2", [[milk, "200"]]);
    const more = await makeDish("Alle noci", [[nuts, "30"]], meal);
    return { dish, meal, more };
  };

  it("its first made as the other: folded, the others go beside", async () => {
    const { dish, meal, more } = await two();
    await ate(dish);
    const was = await ate(meal);
    await ate(more, nuts);
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("way");
        expect(await ways(dish)).toEqual([
          ["Alle noci", 1],
          ["Gelato", 2],
        ]);
        expect((await read()).map((r) => r.name)).toEqual(["Gelato"]);
        expect(await ofEntry(was)).toBe(dish);
      },
    );
  });

  it("its first, folded, leaves the other's first its own name", async () => {
    const dish = await makeDish("Pasta", [[milk, "200"]]);
    await makeDish("Veloce", [[nuts, "30"]], dish);
    const meal = await makeDish("Pasta 2", [[milk, "200"]]);
    await db.insert(s.catalogValues).values({
      ...{ userId: o.id, itemId: meal, field: WAY_FIELD, text: "Veloce" },
      source: "typed",
    });
    await keeps(
      () => join(meal, dish),
      async () =>
        expect((await ways(dish)).map(([name]) => name)).toEqual(["Pasta", "Veloce"]),
    );
  });

  it("one folded holds nothing more: what it held can be deleted", async () => {
    const base = await makeDish("Base", [[nuts, "10"]]);
    const dish = await makeDish("Torta", [[milk, "200"]]);
    await makeDish("Con base", [[base, "1"]], dish);
    const meal = await makeDish("Torta 2", [[milk, "200"]]);
    await makeDish("Alla base", [[base, "1"]], meal);
    expect((await join(meal, dish)).ok).toBe(true);
    expect(await act(db, o, "archive", "recipe", base, {})).toMatchObject({ ok: true });
    expect(await act(db, o, "delete", "recipe", base, {})).toMatchObject({ ok: true });
  });

  it("any of its ricette made as one of the other's: each folded into its own, its repeat too", async () => {
    const { dish, meal, more } = await two();
    const own = await makeDish("Con noci", [[nuts, "30"]], dish);
    await makeDish("Misto", [[nuts, "10"]], meal);
    await ate(own, nuts);
    const was = await ate(more, nuts);
    await repeat(was);
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("way");
        expect(await ways(dish)).toEqual([
          ["Con noci", 2],
          ["Gelato", 0],
          ["Misto", 0],
        ]);
        expect((await readBlocks(db, o)).map((b) => b.of)).toEqual([own]);
      },
    );
  });

  it("a ricetta of it made as the other's first, its own first beside", async () => {
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    const meal = await makeDish("Coppa", [[nuts, "40"]]);
    const plain = await makeDish("Senza noci", [[milk, "200"]], meal);
    await ate(dish);
    await ate(plain);
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("way");
        expect(await ways(dish)).toEqual([
          ["Coppa", 0],
          ["Gelato", 2],
        ]);
      },
    );
  });

  it("every one of them: one pasto, as it was; two of one name and the same foods too", async () => {
    const { dish, meal, more } = await two();
    await makeDish("alle noci", [[nuts, "30"]], dish);
    await ate(more, nuts);
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("same");
        expect(await ways(dish)).toEqual([
          ["Gelato", 0],
          ["alle noci", 1],
        ]);
      },
    );
  });

  it("one name on two that differ is refused, and nothing is written; so is a pasto with itself", async () => {
    const { dish, meal } = await two();
    await makeDish("Alle noci", [[nuts, "99"]], dish);
    for (const [gone, keep, did] of [
      [meal, dish, "taken"],
      [dish, dish, "gone"],
    ] as const)
      expect(await join(gone, keep)).toMatchObject({ value: did, changes: [] });
    // PA-07: the name that is twice is told; none, when nothing stops it
    expect(await nameTwice(db, o, meal, dish)).toBe("Alle noci");
    expect(await nameTwice(db, o, dish, dish)).toBeNull();
    // the same by «Unisci» on its own page
    expect(await act(db, o, "merge", "recipe", meal, { into: dish })).toEqual({
      ...{ ok: false, refused: "name_taken", detail: "Alle noci" },
    });
  });

  it.each([
    ["the dish's", "folded", true, "200"],
    ["the dish's", "beside it", true, "150"],
    ["the meal's", "folded", false, "200"],
    ["the meal's", "beside it", false, "150"],
  ])(
    "%s archived ricetta of a name in use, the meal %s: it takes a number, and stops no join",
    async (_whose, _how, its, amount) => {
      const dish = await makeDish("Gelato", [[milk, "200"]]);
      const meal = await makeDish("Gelato 2", [[milk, amount]]);
      const old = await makeDish("ALLE noci", [[nuts, "99"]], its ? dish : meal);
      expect((await act(db, o, "archive", "recipe_way", old, {})).ok).toBe(true);
      const live = await makeDish("Alle noci", [[nuts, "30"]], its ? meal : dish);
      await ate(live, nuts);
      expect(await nameTwice(db, o, meal, dish)).toBeNull();
      await keeps(
        () => join(meal, dish),
        async (did) => {
          expect(did).not.toBe("taken");
          const rows = await db.select().from(s.catalogItems);
          const row = (id: string) => rows.find((r) => r.id === id);
          expect(row(live)).toMatchObject({ name: "Alle noci", archivedAt: null });
          expect(row(old)).toMatchObject({ name: "ALLE noci 2", parentId: dish });
          expect(row(old)!.archivedAt).not.toBeNull();
        },
      );
    },
  );

  it("a ricetta archived is no twin: the one in use stays", async () => {
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    const old = await makeDish("Vecchio", [[nuts, "30"]], dish);
    expect((await act(db, o, "archive", "recipe_way", old, {})).ok).toBe(true);
    const meal = await makeDish("Coppa", [[nuts, "30"]]);
    await ate(meal, nuts);
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("way");
        expect(await ways(dish)).toEqual([
          ["Coppa", 1],
          ["Gelato", 0],
        ]);
      },
    );
  });
});

describe("RP-01 two rough pasti joined", () => {
  const PANINO = { kcal: "620", protein: "31", fat: "24.5", vitC: "12", grams: "330" };
  const rough = (name: string, numbers: Record<string, string> = PANINO) =>
    createEstimateRecipe(db, o, name, numbers);

  it("the same numbers and the same weight: one, its days with it", async () => {
    const [dish, meal] = [await rough("Panino"), await rough("Panino 2")];
    await ate(dish, null, 100);
    const was = await ate(meal, null, 100);
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("same");
        expect((await read()).map((r) => [r.name, r.uses])).toEqual([["Panino", 2]]);
        expect(await ofEntry(was)).toBe(dish);
      },
    );
  });

  it.each<[string, Record<string, string>]>([
    ["another number", { ...PANINO, kcal: "621" }],
    ["another weight", { ...PANINO, grams: "300" }],
    ["a number the other has not", { ...PANINO, fe: "4" }],
    ["no weight", { ...PANINO, grams: undefined as never }],
  ])("%s: two ricette", async (_, numbers) => {
    const dish = await rough("Panino");
    const meal = await rough(
      "Panino 2",
      Object.fromEntries(Object.entries(numbers).filter(([, v]) => v !== undefined)),
    );
    await ate(meal, null, 100);
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("way");
        expect((await ways(dish)).map(([name]) => name).sort()).toEqual([
          "Panino",
          "Panino 2",
        ]);
      },
    );
  });

  it("two with nothing typed, or one rough and one of foods, are not known to be one", async () => {
    const [dish, meal] = [await rough("Boh", {}), await rough("Boh 2", {})];
    expect(await joinMeal(db, o, meal, dish)).toBe("way");
    expect(await joinMeal(db, o, await makeDish("Riso", [[milk, "1"]]), dish)).toBe(
      "way",
    );
  });
});

describe("PA-36 a day's numbers set aside, the pasto joined, the numbers put back", () => {
  const PANINO = { kcal: "900", protein: "40", vitC: "12" };
  const bed = async () => {
    const [dish, meal] = [
      await createEstimateRecipe(db, o, "Panino", PANINO),
      await createEstimateRecipe(db, o, "Panino 2", PANINO),
    ];
    const id = await hands.eaten(DAYS[0]!, [{ food: null, values: { kcal: 900 } }], meal);
    await db
      .insert(s.entryValues)
      .values({ userId: o.id, entryId: id, field: "estimated", bool: true });
    const line = { itemId: milk, productId: null, name: "Latte", quantity: "100" };
    const added = await addEntryLine(db, o, id, {
      ...line,
      ...{ unit: "g", per100: { kcal: "50" } },
    });
    // the food out again: what comes back is the pasto's alone
    await db.delete(s.entryLines).where(eq(s.entryLines.id, added as string));
    expect(await ofEntry(id)).toBeNull();
    return { dish, meal, id };
  };
  const kcal = async (id: string) => {
    const lines = await db
      .select()
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, id));
    const [v] = await db
      .select()
      .from(s.entryLineValues)
      .where(eq(s.entryLineValues.lineId, lines[0]!.id));
    const values = { kcal: v!.num! };
    return Number(lineTotals([{ quantity: lines[0]!.quantity, values }])["kcal"]);
  };

  it("the day follows the joins to the one kept, its numbers as typed; each «Annulla»", async () => {
    const { dish, meal, id } = await bed();
    const last = await createEstimateRecipe(db, o, "Panino 3", PANINO);
    const start = [await ownerTables(db, o), await hands.shown()];
    const did = [];
    for (const [gone, keep] of [
      [meal, dish],
      [dish, last],
    ] as const) {
      const r = await join(gone, keep);
      expect(r).toMatchObject({ value: "same" });
      if (r.ok) did.push(r.changes);
      expect(await hands.shown()).toEqual(start[1]);
    }
    const joined = await ownerTables(db, o);
    const back = await run(db, o, putBackAsideVerb, { id });
    expect([await ofEntry(id), await kcal(id)]).toEqual([last, 900]);
    if (back.ok) did.push(back.changes);
    expect(await revert(db, o, did.pop()!)).toEqual({ ok: true });
    expect(await ownerTables(db, o)).toEqual(joined);
    for (const changes of did.reverse())
      expect(await revert(db, o, changes)).toEqual({ ok: true });
    expect([await ownerTables(db, o), await hands.shown()]).toEqual(start);
    // no join any more: its own
    await putBackAside(db, o, id);
    expect(await ofEntry(id)).toBe(meal);
  });

  it("archived, never joined: it is still that day's", async () => {
    const { meal, id } = await bed();
    expect((await act(db, o, "archive", "recipe", meal, {})).ok).toBe(true);
    await putBackAside(db, o, id);
    expect(await ofEntry(id)).toBe(meal);
  });
});

describe("IN-06 what his receipts and «Sono diversi» say of the one joined", () => {
  /** A receipt's word and a line of it, for this thing. */
  const bought = async (productId: string, key: string) => {
    const [e] = await db
      .insert(s.entries)
      .values({ userId: o.id, kind: "movement", day: DAYS[0]!, status: "done" })
      .returning({ id: s.entries.id });
    const at = { userId: o.id, productId };
    await db.insert(s.moneyMovements).values({
      ...{ userId: o.id, entryId: e!.id, direction: "out", amountCents: 199 },
    } as never);
    await db.insert(s.moneyLines).values({
      ...{ ...at, movementId: e!.id, position: 0, description: key, amountCents: 199 },
    });
    await db.insert(s.receiptAliases).values({ ...at, key });
  };
  /** Each word with the thing it names, as its line has it. */
  const said = async () => {
    const words = await db.select().from(s.receiptAliases);
    const lines = await db.select().from(s.moneyLines);
    const of = (xs: [string, string | null][]) => Object.fromEntries(xs);
    const both = of(words.map((x) => [x.key, x.productId]));
    expect(of(lines.map((x) => [x.description, x.productId]))).toEqual(both);
    return both;
  };
  const differ = (a: string, b: string) => run(db, o, addNotTwinsVerb, { a, b });
  const pair = (a: string, b: string) => [a, b].sort().join("|");
  const unite = (keepId: string, goneId: string) =>
    run<unknown, unknown>(db, o, mergeItemsVerb as never, { keepId, goneId, at: AT });

  it("two marche: the words and the lines go to the kept one", async () => {
    const [a, b] = [
      await hands.item("product", "Lidl", { kcal: 60 }, milk),
      await hands.item("product", "Lidl bio", { kcal: 50, vitC: 9 }, milk),
    ];
    await hands.eaten(DAYS[0]!, [{ food: milk, brand: b }, { food: milk }]);
    await bought(a, "latte int");
    await bought(b, "latte bio");
    await keeps(
      () => unite(a, b),
      async () => expect(await said()).toEqual({ "latte int": a, "latte bio": a }),
    );
    expect(await said()).toEqual({ "latte int": a, "latte bio": b });
  });

  it("two ingredienti: their own, the marca both have, and the pairs he said differ", async () => {
    const other = await hands.item("food", "Latte 2", { ...RICH, vitC: 7 });
    const mine = await hands.item("product", "Lidl", {}, milk);
    const its = await hands.item("product", "Lidl", {}, other);
    await hands.eaten(DAYS[0]!, [{ food: other, brand: its }]);
    await bought(other, "latte");
    await bought(its, "latte lidl");
    await differ(other, nuts);
    await differ(milk, nuts);
    await differ(other, milk);
    await keeps(
      () => unite(milk, other),
      async () => {
        expect(await said()).toEqual({ latte: milk, "latte lidl": mine });
        // one answer where both had it, and none of a thing with itself
        expect([...(await readNotTwins(db, o))]).toEqual([pair(milk, nuts)]);
      },
    );
    expect(await readNotTwins(db, o)).toEqual(
      new Set([pair(other, nuts), pair(milk, nuts), pair(other, milk)]),
    );
  });

  it("the dock's pin and a pair, both of the one that goes", async () => {
    const other = await hands.item("food", "Latte 2", RICH);
    const prefs = { dock: ["water", other], notTwins: [pair(other, nuts)], more: 1 };
    await db
      .insert(s.settings)
      .values({ userId: o.id, prefs })
      .onConflictDoUpdate({ target: s.settings.userId, set: { prefs } });
    await keeps(
      () => unite(milk, other),
      async () => {
        const [row] = await db.select().from(s.settings);
        expect(row!.prefs).toEqual({
          dock: ["water", milk],
          notTwins: [pair(milk, nuts)],
          more: 1,
        });
      },
    );
  });

  it("«È una marca di»: what was bought is of the marca it becomes", async () => {
    const other = await hands.item("food", "Latte Mutti", RICH);
    await hands.eaten(DAYS[0]!, [{ food: other }]);
    await bought(other, "latte mu");
    const input = { keepId: milk, goneId: other, brand: "Mutti", at: AT };
    await keeps(
      () => run<unknown, unknown>(db, o, makeBrandOfVerb as never, input),
      async () => {
        const [brand] = await db
          .select()
          .from(s.catalogItems)
          .where(eq(s.catalogItems.parentId, milk));
        expect(await said()).toEqual({ "latte mu": brand!.id });
      },
    );
  });
});

/** «Archivia» as the door runs it, its toast's `stops` seen, the past as it was, one «Annulla». */
async function stopsAt(type: string, id: string) {
  const live = async () => (await readBlocks(db, o)).length;
  expect(await live()).toBe(1);
  await hands.joinKeeps(async () => {
    const r = await act(db, o, "archive", type, id, {});
    expect(r).toMatchObject({ ok: true, stops: true });
    expect(await live()).toBe(0);
    return { ok: true, value: r, changes: r.ok ? r.undo! : [] } as never;
  });
  expect(await live()).toBe(1);
}

describe("an archived thing stops its repeat, said, with one «Annulla» (PL-70)", () => {
  it("RI-06: the only ricetta repeated; its pasto stays", async () => {
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    const way = await makeDish("Alle noci", [[nuts, "30"]], dish);
    await ate(dish);
    await repeat(await ate(way, nuts));
    await stopsAt("recipe_way", way);
  });

  it("IN-21: an ingrediente eaten alone", async () => {
    await repeat(await hands.eaten(DAYS[0]!, [{ food: nuts, values: LABEL }]));
    await stopsAt("food", nuts);
  });
});

describe("MA-06 a marca never eaten that a pasto names, binned", () => {
  const bed = async () => {
    const brand = await hands.item("product", "Lidl", { kcal: 72, vitC: 3 }, milk);
    const dish = await makeDish("Gelato", []);
    const way = await makeDish("Alle noci", [], dish);
    const on = { userId: o.id, position: 0, partItemId: milk, quantity: "200" };
    const defaults = { preferredProduct: brand };
    await db.insert(s.catalogParts).values([
      { ...on, itemId: way, defaults },
      { ...on, itemId: dish },
    ]);
    // one that holds it changes with it; one archived, and one on no marca, do not
    const cup = await makeDish("Coppa", [[way, "1"]]);
    const old = await makeDish("Vecchio", []);
    await db.insert(s.catalogParts).values({ ...on, itemId: old, defaults });
    expect((await act(db, o, "archive", "recipe", old, {})).ok).toBe(true);
    await ate(way);
    return { brand, way, cup, dish };
  };
  const bin = (productId: string) =>
    run<unknown, unknown>(db, o, removeBrandVerb as never, { productId, at: AT });

  it("the pasto is of the plain ingrediente, and each that changes is told", async () => {
    const { brand, way, cup } = await bed();
    const was = await kcalOf(way);
    expect(was).toBe(144);
    await keeps(
      () => bin(brand),
      async (did) => {
        expect(did).toEqual({
          how: "deleted",
          ids: [brand],
          meals: [
            { id: way, name: "Alle noci", dish: "Gelato" },
            { id: cup, name: "Coppa", dish: null },
          ],
        });
        expect(await kcalOf(way)).toBe(100);
      },
    );
    expect(await kcalOf(way)).toBe(was);
  });

  it("archived, as one eaten is: the same; one no pasto names says nothing", async () => {
    const { brand } = await bed();
    await hands.eaten(DAYS[1]!, [{ food: milk, brand }]);
    await keeps(
      () => bin(brand),
      (did) =>
        expect(did).toMatchObject({
          how: "archived",
          meals: [{ name: "Alle noci" }, { name: "Coppa" }],
        }),
    );
    const other = await hands.item("product", "Coop", {}, nuts);
    const r = await bin(other);
    expect(r.ok && r.value).toEqual({ how: "deleted", ids: [other] });
  });
});

describe("MA-14 a marca or a confezione repeated, then binned (PL-70)", () => {
  const bed = async () => {
    const brand = await hands.item("product", "Lidl", { kcal: 72 }, milk);
    const pack = await hands.item("format", "1 l", { size: 1000 }, brand);
    await repeat(await hands.eaten(DAYS[0]!, [{ food: milk, brand, pack }]));
    return { brand, pack };
  };
  const live = async () => (await readBlocks(db, o)).length;

  it.each(["brand", "pack"] as const)(
    "its %s: the repeat stops, said; «Annulla» and «Ripristina» start it again",
    async (which) => {
      const ids = await bed();
      expect(await live()).toBe(1);
      const bin = () =>
        which === "brand"
          ? run<unknown, unknown>(db, o, removeBrandVerb as never, {
              ...{ productId: ids.brand, at: AT },
            })
          : run<unknown, unknown>(db, o, removePackVerb as never, {
              ...{ formatId: ids.pack, at: AT },
            });
      await keeps(bin, async (did) => {
        expect(did).toMatchObject({ how: "archived", stops: true });
        expect(await live()).toBe(0);
      });
      expect(await live()).toBe(1);
      await bin();
      expect(await live()).toBe(0);
      const type = which === "brand" ? "product" : "format";
      expect(await act(db, o, "restore", type, ids[which], {})).toMatchObject({
        ok: true,
      });
      expect(await live()).toBe(1);
      // the same by «Archivia», as for every kind
      const r = await act(db, o, "archive", type, ids[which], {});
      expect(r).toMatchObject({ ok: true, stops: true });
    },
  );

  it("one of two foods, or a saved pasto's: it goes on, nothing said", async () => {
    const brand = await hands.item("product", "Lidl", { kcal: 72 }, milk);
    const on = { food: milk, brand };
    await repeat(await hands.eaten(DAYS[0]!, [on, { food: nuts }]));
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    await repeat(await hands.eaten(DAYS[1]!, [on], dish));
    const was = await live();
    await keeps(
      () =>
        run<unknown, unknown>(db, o, removeBrandVerb as never, {
          ...{ productId: brand, at: AT },
        }),
      async (did) => {
        expect(did).toEqual({ how: "archived", ids: [brand] });
        expect(await live()).toBe(was);
      },
    );
  });
});

it("IN-16: an ingrediente with a marca is refused as a pasto for it, one that never was one too", async () => {
  expect(await turnFood(db, o, nuts, "recipe")).toEqual({ ok: false, refused: "weight" });
  await hands.item("product", "Lidl", {}, nuts);
  const rows = await ownerTables(db, o);
  expect(await turnFood(db, o, nuts, "recipe")).toEqual({ ok: false, refused: "brands" });
  expect(await ownerTables(db, o)).toEqual(rows);
});
