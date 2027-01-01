// A pasto binned from the archive while the plan still holds it is refused, naming what holds it, as a
// food is (PA-20 of W-286; MOD-20): a blocco of it, its «Ripeti», one of its ricette, a ciclo's step.
// One never eaten, or its one entry binned, is used while a repeat is of it: archived, never deleted
// (PA-18). The same for each kind a repeat can be of; a tracker has no «Elimina» at all.
import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { removeBrand, removePack } from "../food/remove";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act } from "../verbs";
import { readBlocks } from "./blocks";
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

const under = async (catalog: string, name: string, parentId: string) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id });
  return r!.id;
};
/** Each kind: what is repeated from the one entry it is in, and what its bin is asked on. */
const KINDS: Record<string, () => Promise<[string, string]>> = {
  "a pasto": async () => {
    const toast = await item("recipe", "Toast");
    await once({ itemId: toast });
    return ["recipe", toast];
  },
  "a ricetta": async () => {
    await once({ itemId: way });
    return ["recipe_way", way];
  },
  "an ingrediente": async () => {
    await once({});
    return ["food", food];
  },
  "a marca": async () => {
    const brand = await under("product", "Lidl", food);
    await once({}, { productId: brand });
    return ["product", brand];
  },
  "a confezione": async () => {
    const brand = await under("product", "Lidl", food);
    const pack = await under("format", "500 g", brand);
    await once({}, { productId: brand, formatId: pack });
    return ["format", pack];
  },
};
/** Repeated from an entry of its own, that is then binned: the repeat alone is of it. */
const once = async (of: { itemId?: string }, line = {}) => {
  const id = await put(TODAY, "done");
  if (of.itemId) await db.update(s.entries).set(of).where(eq(s.entries.id, id));
  await db.update(s.entryLines).set({ name: "Avena a colazione", ...line });
  const r = await repeatEntry(db, a, { id, when: at8, amounts: false, ...p });
  if (!r.ok) throw new Error(r.refused);
  // as if it had never been there: a binned entry keeps its lines
  await db.delete(s.entries).where(eq(s.entries.id, id));
};
const blocco = async () => {
  const its = and(eq(s.catalogItems.userId, a.id), eq(s.catalogItems.catalog, "block"));
  return (await db.select().from(s.catalogItems).where(its))[0]!.name;
};

describe.each(Object.entries(KINDS))(
  "PA-18, PA-20 %s in a repeat alone",
  (kind, made) => {
    it("in the lists: not deleted, its archive offered, and its repeat said", async () => {
      const [type, id] = await made();
      expect(await act(db, a, "delete", type, id, {})).toEqual({
        ...{ ok: false, refused: "in_use", offer: "archive" },
      });
      const gone = await act(db, a, "archive", type, id, {});
      // the food of a marca or of a confezione goes on
      const goesOn = ["a marca", "a confezione"].includes(kind);
      expect(gone.ok && gone.stops).toBe(goesOn ? undefined : true);
    });
    it("from the archive: refused, the repeat named", async () => {
      const [type, id] = await made();
      expect(await bin(type, id)).toEqual(heldBy(await blocco()));
    });
  },
);

it("PA-18 the bin of a marca and of a confezione in a repeat alone: archived, not deleted", async () => {
  const [, pack] = await KINDS["a confezione"]!();
  expect(await removePack(db, a, pack)).toEqual({ how: "archived", ids: [pack] });
  const [row] = await db.select().from(s.catalogItems).where(eq(s.catalogItems.id, pack));
  const its = row!.parentId!;
  expect(await removeBrand(db, a, its)).toEqual({ how: "archived", ids: [its] });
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

describe("held only by what is out of the plan, or deleted", () => {
  const set = (id: string, life: object) =>
    db.update(s.catalogItems).set(life).where(eq(s.catalogItems.id, id));
  const out = {
    archived: { archivedAt: new Date() },
    deleted: { deletedAt: new Date() },
  };

  it.each(Object.entries(out))("a blocco %s: it lets go", async (_, life) => {
    await set(await blockOf(food), life);
    await set(await blockOf(dish, "Ogni sera"), life);
    expect(await bin("food", food)).toMatchObject({ ok: true });
    expect(await bin("recipe", dish)).toMatchObject({ ok: true });
  });

  it("a blocco archived, the thing never used: deleted, its archive not asked", async () => {
    await set(await blockOf(food), out.archived);
    expect(await act(db, a, "delete", "food", food, {})).toMatchObject({ ok: true });
  });

  it("a repeat stopped: its food goes, and the repeat given back brings nothing", async () => {
    const id = await put(TODAY, "done");
    const r = await repeatEntry(db, a, { id, when: at8, amounts: false, ...p });
    await stopRepeat(db, a, { id, ...p });
    expect(await bin("food", food)).toMatchObject({ ok: true });
    await set(r.ok ? r.blockId : "", { archivedAt: null });
    expect(await readBlocks(db, a)).toEqual([]);
  });

  // given back it would come without the food, unsaid
  it("a pasto deleted: refused, and named", async () => {
    for (const partItemId of [food, dish]) {
      const gone = await item("recipe", "Colazione di " + partItemId.slice(0, 4));
      const at = { userId: a.id, itemId: gone, partItemId, position: 0, quantity: "1" };
      await db.insert(s.catalogParts).values(at);
      await set(gone, out.deleted);
    }
    expect(await bin("food", food)).toEqual(heldBy("Colazione di " + food.slice(0, 4)));
    expect(await bin("recipe", dish)).toEqual(heldBy("Colazione di " + dish.slice(0, 4)));
  });
});
