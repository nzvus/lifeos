// Cases of `food-cases.tsv` (W-286) that were right with no test of their own, each by its ID: what it
// does, the days eaten the same after it and after «Annulla» (MOD-11, ADR-0068).
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { mergeItemsVerb } from "../catalog/merge";
import { DAYS, TODAY } from "../catalog/test-past";
import * as s from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import { readBlocks } from "../plans/blocks";
import { clock } from "../plans/test-repeat";
import { readThingDays } from "../plans/thing-days";
import { writeDayPlan } from "../plans/write-day";
import { act } from "../verbs";
import { run } from "../verbs/door";
import { createEstimateRecipe, setRecipeFood } from "./recipes";
import {
  AT,
  ate,
  casesBed,
  db,
  hands,
  join,
  kcalOf,
  keeps,
  keepsDone,
  milk,
  nuts,
  o,
  ofEntry,
  makeDish,
  read,
  repeat,
  ways,
} from "./test-cases";

casesBed();
const does = async (verb: "archive" | "restore" | "delete", type: string, id: string) => {
  const r = await act(db, o, verb, type, id, {});
  if (!r.ok) throw new Error(r.refused);
  return r;
};
const PANINO = { kcal: "620", protein: "31", fat: "24.5", vitC: "12", grams: "330" };
const row = async (id: string) =>
  (await db.select().from(s.catalogItems).where(eq(s.catalogItems.id, id)))[0]!;

it("PA-04: the same shares at another size are two ricette", async () => {
  const dish = await makeDish("Gelato", [
    [milk, "100"],
    [nuts, "10"],
  ]);
  const meal = await makeDish("Gelato 2", [
    [milk, "200"],
    [nuts, "20"],
  ]);
  await ate(meal);
  await keeps(
    () => join(meal, dish),
    async (did) => {
      expect(did).toBe("way");
      expect((await ways(dish)).map(([name]) => name).sort()).toEqual([
        "Gelato",
        "Gelato 2",
      ]);
    },
  );
});

describe("a pasto's foods changed", () => {
  it("PA-12: the pasto that holds it changes with it, × its amount; the days eaten do not", async () => {
    const held = await makeDish("Gelato", [[milk, "200"]]);
    const cup = await makeDish("Coppa", [[held, "2"]]);
    await ate(cup);
    await ate(held);
    expect(await kcalOf(cup)).toBe(200);
    await keepsDone(
      () => setRecipeFood(db, o, held, milk, 300),
      async (did) => {
        expect(did).toBe(true);
        expect(await kcalOf(cup)).toBe(300);
      },
    );
    expect(await kcalOf(cup)).toBe(200);
  });

  it("PA-35: a day eaten keeps the lines it had", async () => {
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    await ate(dish);
    const lines = () => db.select().from(s.entryLines);
    const was = await lines();
    await keepsDone(
      async () => [
        await setRecipeFood(db, o, dish, milk, null),
        await setRecipeFood(db, o, dish, nuts, 50),
      ],
      async (did) => {
        expect(did).toEqual([true, true]);
        expect(await lines()).toEqual(was);
      },
    );
  });
});

describe("a pasto with ricette, archived and deleted", () => {
  const bed = async () => {
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    const way = await makeDish("Alle noci", [[nuts, "30"]], dish);
    return { dish, way, days: [await ate(dish), await ate(way, nuts)] };
  };

  it("PA-19: from the archive, out of the lists with its ricette; the days keep their name", async () => {
    const { dish, way, days } = await bed();
    await does("archive", "recipe", dish);
    await keepsDone(
      () => does("delete", "recipe", dish),
      async () => {
        expect(await read()).toEqual([]);
        for (const id of [dish, way]) expect((await row(id)).deletedAt).not.toBeNull();
        expect([await ofEntry(days[0]!), await ofEntry(days[1]!)]).toEqual([dish, way]);
        expect((await row(way)).name).toBe("Alle noci");
      },
    );
  });

  it("RI-16: a ricetta's days still count for its pasto", async () => {
    const { dish, days } = await bed();
    const known = { clock, timing: { pastPlanned: "done" } } as never;
    const uses = async () => {
      const span = { from: DAYS[0] as IsoDate, to: DAYS.at(-1) as IsoDate };
      const got = await readThingDays(db, o, dish, span, {
        today: TODAY as IsoDate,
        known,
      });
      return got?.days.flatMap((d) => d.uses.map((u) => u.id)).sort();
    };
    const was = await uses();
    expect(was).toEqual([...days].sort());
    await keepsDone(
      () => does("archive", "recipe", dish),
      async () => expect(await uses()).toEqual(was),
    );
  });
});

describe("a rough pasto", () => {
  const typed = async (id: string) =>
    (await read()).flatMap((r) => [...(r.ways ?? []), r]).find((r) => r.recipeId === id)
      ?.estimate;

  it("RP-02: joined to one of foods, a ricetta beside, its numbers on it and none on the other", async () => {
    const dish = await makeDish("Gelato", [[milk, "200"]]);
    const meal = await createEstimateRecipe(db, o, "Gelato del bar", PANINO);
    await ate(meal, null, 100);
    const values = () =>
      db.select().from(s.catalogValues).where(eq(s.catalogValues.itemId, dish));
    await keeps(
      () => join(meal, dish),
      async (did) => {
        expect(did).toBe("way");
        expect((await ways(dish)).length).toBe(2);
        expect(
          Object.entries((await typed(meal))!).map(([f, n]) => [f, Number(n)]),
        ).toEqual(
          expect.arrayContaining(Object.entries(PANINO).map(([f, n]) => [f, Number(n)])),
        );
        expect(await values()).toEqual([]);
      },
    );
  });

  it("RP-06: archived and given back, its numbers as they were", async () => {
    const meal = await createEstimateRecipe(db, o, "Panino", PANINO);
    await ate(meal, null, 100);
    const was = await typed(meal);
    await keepsDone(
      async () => {
        await does("archive", "recipe", meal);
        expect(await read()).toEqual([]);
        return does("restore", "recipe", meal);
      },
      async () => expect(await typed(meal)).toEqual(was),
    );
  });
});

it("IN-13: an ingrediente given back, with the marche and confezioni that went with it", async () => {
  const brand = await hands.item("product", "Lidl", { kcal: 72 }, milk);
  const pack = await hands.item("format", "1 l", { size: 1000 }, brand);
  const old = await hands.item("product", "Vecchia", {}, milk);
  await hands.eaten(DAYS[0]!, [{ food: milk, brand }, { food: milk }]);
  await does("delete", "product", old);
  await does("archive", "food", milk);
  await keepsDone(
    async () => {
      await does("delete", "food", milk);
      for (const id of [milk, brand, pack])
        expect((await row(id)).deletedAt).not.toBeNull();
      return does("restore", "food", milk);
    },
    async () => {
      for (const id of [milk, brand, pack]) expect((await row(id)).deletedAt).toBeNull();
      // one step back: in the archive, where it was; the marca binned by itself stays binned
      expect((await row(milk)).archivedAt).not.toBeNull();
      expect((await row(old)).deletedAt).not.toBeNull();
    },
  );
});

describe("what the plan writes of a marca and a confezione", () => {
  const planned = async () => {
    const day = addDays(TODAY as IsoDate, 1);
    await writeDayPlan(db, o, day, clock);
    const lines = await db
      .select({ brand: s.entryLines.productId, pack: s.entryLines.formatId })
      .from(s.entryLines)
      .innerJoin(s.entries, eq(s.entries.id, s.entryLines.entryId))
      .where(eq(s.entries.day, day));
    return lines;
  };

  it("CO-10: a pasto's pack is on the planned line", async () => {
    const brand = await hands.item("product", "Lidl", { kcal: 72 }, milk);
    const pack = await hands.item("format", "1 l", { size: 1000 }, brand);
    const dish = await makeDish("Gelato", []);
    await db.insert(s.catalogParts).values({
      ...{ userId: o.id, itemId: dish, position: 0, partItemId: milk, quantity: "200" },
      defaults: { preferredProduct: brand, preferredFormat: pack },
    });
    await repeat(await hands.eaten(DAYS[0]!, [{ food: milk, brand, pack }], dish));
    expect(await planned()).toEqual([{ brand, pack }]);
  });

  it("MA-14: a marca joined into another, its repeat goes on with the kept one", async () => {
    const keepId = await hands.item("product", "Lidl", { kcal: 72 }, milk);
    const goneId = await hands.item("product", "Lidl bio", { kcal: 60 }, milk);
    await repeat(await hands.eaten(DAYS[0]!, [{ food: milk, brand: goneId }]));
    const on = async () =>
      (await readBlocks(db, o)).flatMap((b) => b.lines!.map((l) => l.productId));
    const input = { keepId, goneId, at: AT };
    const unite = () => run<unknown, unknown>(db, o, mergeItemsVerb as never, input);
    await keeps(unite, async () => expect(await on()).toEqual([keepId]));
    expect(await on()).toEqual([goneId]);
    await unite();
    expect(await planned()).toEqual([{ brand: keepId, pack: null }]);
  });
});
