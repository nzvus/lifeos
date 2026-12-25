// FD-08 (W-56): kinds typed by hand over their macro are saved and marked «da controllare» — on an
// ingrediente or a marca in its box, on a typed pasto and a rough food in the save's answer.
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { createEstimateRecipe } from "@lifeos/core/food/recipes";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { doubtWords } from "@/features/food/doubt-words";
import { estimateSet } from "../../[area]/[type]/[id]/food-actions";
import { saveEntryNum, type Place } from "../day-acts";
import { readLibrary } from "./library-data";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "test-secret-0123456789-0123456789-0123" }),
}));

const TODAY = "2026-12-20";
const OVER = "pectine 9\u00a0g su 6\u00a0g di fibre";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  Object.assign(state, { db, owner: a });
});
afterAll(() => close());
let food: string;
const item = async (catalog: string, parentId?: string, source = "typed") => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({
      userId: a.id,
      catalog,
      name: `${catalog} ${++n}`,
      parentId: parentId ?? null,
    })
    .returning();
  await db
    .insert(s.catalogValues)
    .values([
      { userId: a.id, itemId: r!.id, field: "fibre", num: "6" },
      ...(source === "typed"
        ? []
        : [{ userId: a.id, itemId: r!.id, field: "fibre_pectin", num: "9", source }]),
    ]);
  return r!;
};
beforeEach(async () => {
  food = (await item("food")).id;
});
const said = async () => {
  const { clock } = await readClock(db, a);
  const { opened } = await readLibrary(
    ...([db, a, TODAY, clock, undefined, true, false, false, "foods", food] as const),
  );
  return (opened!.food.doubts ?? []).map(doubtWords);
};

it("an ingrediente: typed, marked; the box says it, so the save does not", async () => {
  expect(await estimateSet(food, "fibre_pectin", 5)).not.toHaveProperty("doubt");
  expect(await said()).toEqual([]);
  expect(await estimateSet(food, "fibre_pectin", 9)).not.toHaveProperty("doubt");
  expect(await said()).toEqual([OVER]);
});

it("a source's kinds are shares, never marked (W-179)", async () => {
  food = (await item("food", undefined, "USDA 1")).id;
  expect(await said()).toEqual([]);
});

it("a marca's: marked on its ingrediente, by its name among more than one", async () => {
  const one = await item("product", food);
  await estimateSet(one.id, "fibre_pectin", 9);
  expect(await said()).toEqual([OVER]);
  await item("product", food);
  expect(await said()).toEqual([`${one.name}: ${OVER}`]);
});

it("a typed pasto: the save says it, for a kind and for its macro", async () => {
  const id = await createEstimateRecipe(db, a, "Panino", { fibre: "10" });
  expect(await estimateSet(id, "fibre_pectin", 9)).not.toHaveProperty("doubt");
  const doubt = `, da controllare: ${OVER}`;
  expect(await estimateSet(id, "fibre", 6)).toMatchObject({ ok: true, doubt });
  expect(await estimateSet(id, "kcal", 300)).not.toHaveProperty("doubt");
});

it("a rough food on its day: the save says it", async () => {
  const [e] = await db
    .insert(s.entries)
    .values({ userId: a.id, kind: "meal", day: TODAY, status: "done" })
    .returning();
  await db.insert(s.entryLines).values({
    ...{ userId: a.id, entryId: e!.id, position: 0 },
    ...{ name: "Zuppa", quantity: "100", unit: "g" },
  });
  const at = {
    db,
    owner: a,
    keep: async (write: () => Promise<unknown>) => ({ value: await write(), undo: "t" }),
    landed: () => {},
  } as unknown as Place;
  expect(await saveEntryNum(at, e!.id, "stima:fibre", 6)).toEqual({ undo: null });
  expect(await saveEntryNum(at, e!.id, "stima:fibre_pectin", 9)).toEqual({
    undo: null,
    doubt: `, da controllare: ${OVER}`,
  });
});
