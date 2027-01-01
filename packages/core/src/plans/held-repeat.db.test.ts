// A pasto binned from the archive while the plan still holds it is refused, naming what holds it, as a
// food is (PA-20 of W-286; MOD-20): a blocco of it, its «Ripeti», one of its ricette, a ciclo's step.
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act } from "../verbs";
import { repeatEntry, stopRepeat } from "./repeat";
import { createCycle } from "./test-cycles";
import { at8, p, repeatBed, TODAY } from "./test-repeat";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let food: string;
let dish: string;
let way: string;
const { item, put } = repeatBed(() => ({ db, a, food }));

afterEach(() => close());
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(db as never, "held@example.test"));
  food = await item("food", "Avena");
  dish = await item("recipe", "Porridge");
  const [w] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "recipe_way", name: "Ricco", parentId: dish })
    .returning({ id: s.catalogItems.id });
  way = w!.id;
});

const blockOf = async (thing: string, name = "Ogni giorno") => {
  const block = await item("block", name);
  await db
    .insert(s.catalogParts)
    .values({ userId: a.id, itemId: block, partItemId: thing, position: 0 });
  return block;
};
/** An entry of this pasto, eaten today and repeated from tomorrow; its blocco. */
const repeated = async (of: string) => {
  const id = await put(TODAY, "done");
  await db.update(s.entries).set({ itemId: of }).where(eq(s.entries.id, id));
  const r = await repeatEntry(db, a, { id, when: at8, amounts: false, ...p });
  if (!r.ok) throw new Error(r.refused);
  return { id, block: r.blockId };
};
/** Archived, then binned from the archive. */
const bin = async (type: string, id: string) => {
  expect(await act(db, a, "archive", type, id, {})).toMatchObject({ ok: true });
  return act(db, a, "delete", type, id, {});
};
const heldBy = (detail: string) => ({ ok: false, refused: "held", detail });

it("a blocco of it: refused, named, as a food's", async () => {
  await blockOf(dish);
  await blockOf(food, "Ogni sera");
  expect(await bin("recipe", dish)).toEqual(heldBy("Ogni giorno"));
  expect(await bin("food", food)).toEqual(heldBy("Ogni sera"));
});

it("one of its ricette in a blocco: refused, named", async () => {
  await blockOf(way);
  expect(await bin("recipe", dish)).toEqual(heldBy("Ogni giorno"));
});

it("its «Ripeti», or a ricetta's: refused, named; stopped, it goes", async () => {
  const { id } = await repeated(dish);
  expect(await bin("recipe", dish)).toEqual(heldBy("Porridge"));
  await act(db, a, "restore", "recipe", dish, {});
  await stopRepeat(db, a, { id, ...p });
  expect(await bin("recipe", dish)).toMatchObject({ ok: true });
});

it("a ricetta's «Ripeti», its pasto binned: refused, named", async () => {
  await repeated(way);
  expect(await bin("recipe", dish)).toEqual(heldBy("Ricco"));
});

it("a ciclo's step: refused, named", async () => {
  const cycle = await createCycle(db, a, "Settimana", TODAY);
  const [step] = await db
    .insert(s.cycleSteps)
    .values({ userId: a.id, cycleId: cycle, position: 0 })
    .returning();
  await db
    .insert(s.cycleStepItems)
    .values({ userId: a.id, stepId: step!.id, position: 0, itemId: dish });
  expect(await bin("recipe", dish)).toEqual(heldBy("Settimana"));
});

it("another pasto holds it: let go, as before (Q-447 (a))", async () => {
  const other = await item("recipe", "Colazione");
  await db.insert(s.catalogParts).values({
    userId: a.id,
    itemId: other,
    partItemId: dish,
    position: 0,
    quantity: "1",
  });
  expect(await bin("recipe", dish)).toMatchObject({ ok: true });
});
