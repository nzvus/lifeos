// W-260 (MOD-23, PAT-21): a pasto's riga changed in its box and taken back with «Annulla» — the real
// table's callbacks, the real actions, the tables as they were.
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { IngredientTable } from "@lifeos/kit";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { ownerTables } from "@lifeos/core/verbs/property";
import { brandPick } from "@/features/box/brand-choice";
import { holdOnce, MealIngredients, swapOnce } from "@/features/library/MealIngredients";
import { heldWays } from "@/features/library/ways";
import { usePrepsRows } from "@/features/box/preps-row";
import type { Answer } from "@/features/objects/use-object-verbs";
import { revertToken } from "@/app/_server/undo";
import { readLibrary } from "../../../oggi/elenco/library-data";
import {
  heldAdd,
  heldSet,
  heldSwap,
  mealFood,
  mealFoodBrand,
  mealFoodPreps,
} from "./kin-actions";
import { mealPreps } from "./meal-preps";

type Table = ComponentProps<typeof IngredientTable>;
const state = vi.hoisted(
  () => ({}) as { db?: unknown; owner?: unknown; table?: unknown },
);
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));
vi.mock("@lifeos/kit", async (orig) => ({
  ...(await orig<typeof import("@lifeos/kit")>()),
  IngredientTable: (p: unknown) => {
    state.table = p;
    return null;
  },
}));

const TODAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let rice: string;
let milk: string;
let gone: string;
let goneToo: string;
let live: string;
let meal: string;

const item = async (catalog: string, name: string, parentId?: string, more = {}) =>
  (
    (await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog, name, parentId: parentId ?? null, ...more })
      .returning({ id: s.catalogItems.id })) as [{ id: string }]
  )[0].id;

/** The pasto's righe written as given, in order: the food, its grams, what it stores. */
const lines = async (...of: [string, number, Record<string, unknown>][]) => {
  await db.delete(s.catalogParts).where(eq(s.catalogParts.itemId, meal));
  await db.insert(s.catalogParts).values(
    of.map(([partItemId, q, defaults], position) => ({
      userId: a.id,
      itemId: meal,
      position,
      partItemId,
      quantity: String(q),
      defaults,
    })),
  );
};
const stored = async () =>
  (
    await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, meal))
      .orderBy(s.catalogParts.position)
  ).map((p) => [p.partItemId, Number(p.quantity), p.defaults]);

/** The box's table as the page draws it now, and the «Annulla» of its last change. */
async function box() {
  const { clock } = await readClock(db, a);
  const all = await readLibrary(
    db,
    a,
    TODAY,
    clock,
    undefined,
    false,
    true,
    false,
    "meals",
  );
  const own = all.lists.meals.find((m) => m.obj?.id === meal)!.meal!.ingredients!;
  let undo: (() => unknown) | undefined;
  const sent: Promise<unknown>[] = [];
  const kept =
    <A extends unknown[], R>(f: (...x: A) => Promise<R>) =>
    (...x: A) => {
      const p = f(...x);
      sent.push(p);
      return p;
    };
  const prepsOf = await mealPreps(meal);
  const Drawn = () =>
    createElement(MealIngredients, {
      stati: { prepsOf, row: usePrepsRows() },
      id: meal,
      ingredients: own,
      server: {
        hold: heldAdd,
        held: heldSet,
        swap: kept(heldSwap),
        food: kept(mealFood),
        brand: kept(mealFoodBrand),
        stati: kept(mealFoodPreps),
      },
      brandsOf: new Map([
        [rice, { marche: [{ id: live, name: "Marca viva", packs: [] }] }],
      ]),
      // as `useObjectVerbs` does: the answer's token is the toast's «Annulla»
      saved: async (answer: Promise<Answer>) => {
        const r = await answer;
        if (!r.ok) return r.refused;
        undo = () => revertToken(r.undo);
        return null;
      },
      refused: () => {},
      heldRow: (_: string, name?: string) => name ?? null,
      heldWays: (x: string) => heldWays(all.lists.meals, x),
      onHeld: () => {},
      not: new Set<string>([meal, ...own.held.map((h) => h.id)]),
    } as ComponentProps<typeof MealIngredients>);
  renderToStaticMarkup(createElement(Drawn));
  const table = state.table as Table;
  /** What the kit's row `i` hands its callbacks: its own line, else its key. */
  const row = (i: number) => table.rows[i]!;
  const name = (i: number) => row(i).line ?? row(i).key;
  return {
    rows: table.rows,
    name,
    amount: (i: number, v: number) => table.onSet(name(i), v),
    brand: (i: number, product: string | null) =>
      row(i).metaChoose!.save(brandPick(product, null)),
    prep: async (i: number, key: string) => {
      row(i).metaChoose!.stati!.onToggle(key);
      await Promise.all(sent);
    },
    out: async (i: number) => {
      table.onRemove(name(i));
      await vi.waitFor(() => expect(undo).toBeDefined());
    },
    undo: async () => {
      await undo!();
      await Promise.all(sent);
    },
  };
}
type Box = Awaited<ReturnType<typeof box>>;

/** A change of the box, what it stored, then its «Annulla»: every table as before. */
async function back(change: (b: Box) => Promise<unknown>) {
  const before = await ownerTables(db, a);
  const was = await stored();
  const b = await box();
  await change(b);
  const after = await stored();
  expect(after, "it wrote").not.toEqual(was);
  await b.undo();
  expect(await stored()).toEqual(was);
  expect(await ownerTables(db, a)).toEqual(before);
  return after;
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(TODAY + "T12:00:00Z") });
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "lines@example.test"));
  Object.assign(state, { db, owner: a });
  const at = new Date("2026-12-01T09:00:00Z");
  rice = await item("food", "Riso di prova");
  milk = await item("food", "Latte di prova");
  await db.insert(s.catalogValues).values([
    { userId: a.id, itemId: rice, field: "kcal", num: "350" },
    { userId: a.id, itemId: rice, field: "group", text: "grains_whole" },
    { userId: a.id, itemId: milk, field: "kcal", num: "48" },
  ]);
  gone = await item("product", "Marca tolta", rice, { deletedAt: at });
  goneToo = await item("product", "Marca in archivio", rice, { archivedAt: at });
  live = await item("product", "Marca viva", rice);
  meal = await item("recipe", "Ciotola di prova");
});
afterAll(() => {
  vi.useRealTimers();
  return close();
});

describe("a pasto's riga changed, then «Annulla» (W-260)", () => {
  it("on a marca no longer there, moved to another: the gone one is on it again", async () => {
    await lines([rice, 80, { preferredProduct: gone }], [milk, 200, {}]);
    expect(await back((b) => b.brand(0, live))).toEqual([
      [rice, 80, { preferredProduct: live }],
      [milk, 200, {}],
    ]);
  });

  it("taken out: it comes back in its place", async () => {
    await lines([rice, 80, { preferredProduct: live }], [milk, 200, {}]);
    expect(await back((b) => b.out(0))).toEqual([[milk, 200, {}]]);
  });

  it("taken out: it comes back on its own marca, or none, never the usual one", async () => {
    await lines([milk, 200, {}], [rice, 80, {}]);
    await back((b) => b.out(1));
    await lines([milk, 200, {}], [rice, 80, { preferredProduct: gone }]);
    await back((b) => b.out(1));
  });

  it("taken out: it comes back with its stati", async () => {
    await lines(
      [milk, 200, {}],
      [rice, 80, { preferredProduct: live, stati: ["lessato"] }],
    );
    await back((b) => b.out(1));
  });

  it("its amount typed: the stored one again, not the one shown", async () => {
    await lines([rice, 80.25, {}], [milk, 200, {}]);
    expect(await back((b) => Promise.resolve(b.amount(0, 90)))).toEqual([
      [rice, 90, {}],
      [milk, 200, {}],
    ]);
  });
});

it.each([0.25, 0.04, 80.25])(
  "%d g typed is stored, and read again, as typed (W-279)",
  async (g) => {
    await lines([rice, 80, {}], [milk, 200, {}]);
    await (await box()).amount(0, g);
    expect((await stored())[0]).toEqual([rice, g, {}]);
    expect((await box()).rows[0]!.value).toBe(g);
  },
);

describe("two righe of one food, one on a marca no longer there and one on none (W-260)", () => {
  beforeEach(() =>
    lines(
      [rice, 80, { preferredProduct: gone }],
      [rice, 30, {}],
      [rice, 5, { preferredProduct: goneToo }],
    ),
  );

  it("each shows its own amount, and no two share a name", async () => {
    const b = await box();
    expect(b.rows.map((r) => r.value)).toEqual([80, 30, 5]);
    expect(new Set([0, 1, 2].map(b.name)).size).toBe(3);
  });

  it.each([0, 1, 2])(
    "riga %i: its amount, its marca and its way out are its own",
    async (i) => {
      const was = await stored();
      const but = (to: unknown[][]) => was.flatMap((r, k) => (k === i ? to : [r]));
      const [food, q, d] = was[i] as [string, number, object];
      expect(await back((b) => Promise.resolve(b.amount(i, 44)))).toEqual(
        but([[food, 44, d]]),
      );
      expect(await back((b) => b.brand(i, live))).toEqual(
        but([[food, q, { preferredProduct: live }]]),
      );
      expect(await back((b) => b.out(i))).toEqual(but([]));
    },
  );

  it.each([0, 1, 2])("riga %i: its stati are its own", async (i) => {
    const was = await stored();
    const [food, q, d] = was[i] as [string, number, object];
    await (await box()).prep(i, "lessato");
    expect(await stored()).toEqual(
      was.map((r, k) => (k === i ? [food, q, { ...d, stati: ["lessato"] }] : r)),
    );
  });
});

describe("a pasto put inside another, its answer lost (ADR-0070)", () => {
  it("tapped again it is the same one: in once, said saved, one «Annulla» takes it out", async () => {
    const inside = await item("recipe", "Salsa di prova");
    await lines([rice, 80, {}]);
    const before = await ownerTables(db, a);
    let lose = true;
    const hold: typeof heldAdd = async (...p) => {
      const r = await heldAdd(...p);
      if (!lose) return r;
      lose = false;
      throw new Error("no answer");
    };
    await expect(holdOnce(hold, meal, inside)).rejects.toThrow("no answer");
    const again = await holdOnce(hold, meal, inside);
    expect(again).toMatchObject({ ok: true });
    expect(await stored()).toEqual([
      [rice, 80, {}],
      [inside, 1, {}],
    ]);
    // a new command for what is in already is still refused
    expect(await holdOnce(hold, meal, inside)).toEqual({ ok: false, refused: "invalid" });
    await revertToken((again as { undo: string }).undo);
    expect(await ownerTables(db, a)).toEqual(before);
  });
});

describe("a pasto held, made in more ways: another ricetta from its line (Q-695 (a), W-286 (3))", () => {
  let dish: string;
  let rich: string;
  let plain: string;
  beforeAll(async () => {
    dish = await item("recipe", "Budino di prova");
    rich = await item("recipe_way", "Budino di prova 2", dish);
    plain = await item("recipe", "Crema di prova");
    await db.insert(s.catalogParts).values(
      (
        [
          [dish, milk, 200],
          [rich, milk, 200],
          [rich, rice, 30],
          [plain, milk, 90],
        ] as const
      ).map(([itemId, partItemId, q], position) => ({
        ...{ userId: a.id, itemId, partItemId, position, quantity: String(q) },
      })),
    );
  });
  const held = (b: Box, i: number) => b.rows[i]!;

  it("its choices are the dish's ricette by their short names; shut, its row says which, open, the dish alone", async () => {
    await lines([rich, 1.5, {}], [milk, 50, {}]);
    const row = held(await box(), 0);
    expect(row.metaChoose!.options.map((o) => [o.value, o.label]).toSorted()).toEqual(
      [
        [dish, "Senza riso di prova"],
        [rich, "Riso di prova"],
      ].toSorted(),
    );
    expect(row.metaChoose).toMatchObject({ value: rich, open: false });
    expect(row.held).toMatchObject({
      node: "Budino di prova · Riso di prova",
      open: "Budino di prova",
      href: "/cibo/elenco?vista=pasti&apri=" + rich,
    });
  });

  it("another one tapped: its place and × k kept, the line the same; one «Annulla»", async () => {
    await lines([milk, 50, {}], [dish, 1.5, {}], [rice, 10, {}]);
    const was = (await box()).name(0);
    const after = await back((b) => held(b, 0).metaChoose!.save(rich));
    expect(after).toEqual([
      [milk, 50, {}],
      [rich, 1.5, {}],
      [rice, 10, {}],
    ]);
    await lines([milk, 50, {}], [rich, 1.5, {}], [rice, 10, {}]);
    expect((await box()).name(0)).toBe(was);
  });

  it("its × k typed and its way out go to the one on", async () => {
    await lines([rich, 1, {}], [milk, 50, {}]);
    expect(await back((b) => Promise.resolve(b.amount(0, 2)))).toEqual([
      [rich, 2, {}],
      [milk, 50, {}],
    ]);
    expect(await back((b) => b.out(0))).toEqual([[milk, 50, {}]]);
  });

  it("two ricette of one pasto held: two lines, each only what the other is not", async () => {
    await lines([dish, 1, {}], [rich, 2, {}]);
    const b = await box();
    expect(b.name(0)).not.toBe(b.name(1));
    // no other ricetta is left to either: a tap goes to the pasto, as with one
    expect(b.rows.map((r) => r.metaChoose)).toEqual([undefined, undefined]);
  });

  it("a pasto made one way: no choice, a tap goes to it", async () => {
    await lines([plain, 1, {}], [milk, 50, {}]);
    const row = held(await box(), 0);
    expect(row.metaChoose).toBeUndefined();
    expect(row.held!.href).toBeUndefined();
  });

  it("its answer lost, tapped again: written once, one «Annulla» puts the first back", async () => {
    await lines([dish, 1.5, {}]);
    const before = await ownerTables(db, a);
    let lose = true;
    const swap: typeof heldSwap = async (...p) => {
      const r = await heldSwap(...p);
      if (!lose) return r;
      lose = false;
      throw new Error("no answer");
    };
    await expect(swapOnce(swap, meal, dish, rich)).rejects.toThrow("no answer");
    const again = await swapOnce(swap, meal, dish, rich);
    expect(await stored()).toEqual([[rich, 1.5, {}]]);
    await revertToken((again as { undo: string }).undo);
    expect(await ownerTables(db, a)).toEqual(before);
  });
});
