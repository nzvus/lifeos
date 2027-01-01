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
  });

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
