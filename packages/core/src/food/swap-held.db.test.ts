// A pasto held by another, on another ricetta of its dish (W-286 (3), Q-695 (a); PA-29 of
// `food-cases.tsv`; MOD-21, MOD-23): one write, its place and × k kept, never a loop.
import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import * as s from "../db/schema";
import { createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import { act } from "../verbs";
import { run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { addParent, setParentK, swapHeld, swapParentVerb } from "./kin";
import { ate, casesBed, db, kcalOf, keeps, makeDish, milk, nuts, o } from "./test-cases";

casesBed();

let dish: string;
let rich: string;
let light: string;
let menu: string;
beforeEach(async () => {
  dish = await makeDish("Porridge", [[milk, "200"]]);
  rich = await makeDish("Con le noci", [[nuts, "40"]], dish);
  light = await makeDish("Leggero", [[milk, "50"]], dish);
  menu = await makeDish("Pranzo", [
    [dish, "1"],
    [nuts, "15"],
  ]);
});
const holds = async (id = menu) =>
  (
    await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, id))
      .orderBy(asc(s.catalogParts.position))
  ).map((p) => [p.partItemId, Number(p.quantity), p.position]);
const swap = (from: string, to: string, child = menu) =>
  swapHeld(db, o, { childId: child, parentId: from, toId: to });
const refused = async (...p: Parameters<typeof swap>) => {
  const before = await ownerTables(db, o);
  expect(await swap(...p)).toBeNull();
  expect(await ownerTables(db, o)).toEqual(before);
};

describe("a held pasto on another of its ricette", () => {
  it("its place and × k stay, its foods are the other's; the days eaten never move; «Annulla»", async () => {
    await setParentK(db, o, menu, dish, 1.5);
    await ate(menu);
    await ate(dish);
    await keeps(
      () =>
        run<unknown, unknown>(db, o, swapParentVerb as never, {
          ...{ childId: menu, parentId: dish, toId: rich },
        }),
      async () => {
        expect(await holds()).toEqual([
          [rich, 1.5, 0],
          [nuts, 15, 1],
        ]);
        expect(await kcalOf(menu)).toBeCloseTo(((40 * 1.5 + 15) * 50) / 100, 5);
      },
    );
    expect((await holds())[0]).toEqual([dish, 1.5, 0]);
  });

  it("two ricette of one pasto held together: one changed, the other stays; never the same twice", async () => {
    expect(await addParent(db, o, menu, rich)).toBe(true);
    await refused(dish, rich);
    expect(await swap(dish, light)).toEqual([]);
    expect(await holds()).toEqual([
      [light, 1, 0],
      [nuts, 15, 1],
      [rich, 1, 2],
    ]);
  });

  it("never a loop, at any depth", async () => {
    // «Con le noci» holds the pasto that would hold it
    await db.insert(s.catalogParts).values({
      ...{ userId: o.id, itemId: rich, partItemId: menu, position: 1, quantity: "1" },
    });
    await refused(dish, rich);
    // a ricetta that holds another of its dish: never itself
    const both = await makeDish("Doppio", [[dish, "1"]], dish);
    await refused(dish, both, both);
    expect(await swap(dish, light, both)).toEqual([]);
  });

  it("only a live ricetta of the same pasto, of a line that is there, and the user's own", async () => {
    const pasta = await makeDish("Pasta", [[nuts, "80"]]);
    await refused(dish, pasta);
    await refused(dish, nuts);
    await refused(rich, light);
    await refused(dish, crypto.randomUUID());
    const other = ownerFromVerifiedSession(
      await createTestUser(db as never, "other@example.test"),
    );
    const before = await ownerTables(db, o);
    const p = { childId: menu, parentId: dish, toId: rich };
    expect(await swapHeld(db, other, p)).toBeNull();
    expect(await ownerTables(db, o)).toEqual(before);
    expect((await act(db, o, "archive", "recipe_way", rich, {})).ok).toBe(true);
    await refused(dish, rich);
  });

  it("asked twice, written once: the second answers what the first wrote, for its «Annulla»", async () => {
    const asked = { id: crypto.randomUUID(), lost: [] };
    const p = { childId: menu, parentId: dish, toId: rich, asked };
    expect(await swapHeld(db, o, p)).toEqual([]);
    const once = await ownerTables(db, o);
    const again = await swapHeld(db, o, p);
    expect(again!.map((c) => c.table)).toEqual(["catalog_parts"]);
    expect(await ownerTables(db, o)).toEqual(once);
  });
});
