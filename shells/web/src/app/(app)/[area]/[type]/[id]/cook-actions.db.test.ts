// Q-693 (a), W-286 (2b): a cooked dish made an ingrediente through the page's own actions, and what the
// Elenco then says of it: its two tiles, its key, and where it is never offered.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { per100Of } from "@lifeos/core/food/cooked";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { ownerTables } from "@lifeos/core/verbs/property";
import { revertToken } from "@/app/_server/undo";
import { Library } from "@/features/library/Library";
import type { LibraryRow } from "@/features/library/library";
import { cook as W } from "@/i18n/cook";
import { food } from "@/i18n/food";
import { readLibrary } from "../../../oggi/elenco/library-data";
import { objectVerb } from "./actions";
import { dishCook, dishPot } from "./cook-actions";
import { VERB_SERVER } from "./verb-server";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let dish: string;

const item = async (
  catalog: string,
  name: string,
  values: Record<string, number>,
  parts: [string, number][] = [],
) => {
  const [r] = (await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name })
    .returning({ id: s.catalogItems.id })) as [{ id: string }];
  for (const [field, num] of Object.entries(values))
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: r.id, field, num: String(num) });
  for (const [position, [partItemId, n]] of parts.entries())
    await db.insert(s.catalogParts).values({
      ...{ userId: a.id, itemId: r.id, position, partItemId, quantity: String(n) },
    });
  return r.id;
};

beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "cooked@example.test"));
  Object.assign(state, { db, owner: a });
  const label = { protein: 10, carbs: 20, fat: 5, fibre: 2, cents: 50 };
  const beef = await item("food", "Manzo", { ...label, kcal: 165 });
  const tomato = await item("food", "Passata", { ...label, kcal: 33 });
  dish = await item("recipe", "Ragù", {}, [
    [beef, 500],
    [tomato, 500],
  ]);
});
afterEach(() => close());

const list = async (only: "foods" | "meals") =>
  (
    await readLibrary(
      ...([db, a, "2026-12-20", (await readClock(db, a)).clock, undefined] as const),
      ...([only === "foods", only === "meals", false, only] as const),
    )
  ).lists;
const made = async () => (await list("foods")).foods.find((r) => r.name === "Ragù")!;
const by = () => ({ id: crypto.randomUUID(), lost: [] });
const drawn = (rows: LibraryRow[], view: "foods" | "meals") =>
  renderToStaticMarkup(
    createElement(Library, {
      ...{ foods: [], meals: [], exercises: [], [view]: rows, view, find: "Ragù" },
      server: VERB_SERVER,
    }),
  );

describe("a cooked dish in the Elenco (Q-693 (a))", () => {
  it("what is seen before the tick is what is stored; «Annulla» leaves every table equal", async () => {
    const before = await ownerTables(db, a);
    const pot = (await dishPot(dish))!;
    expect(pot.raw).toBe(1000);
    const r = await dishCook(dish, 800, false, by());
    const row = await made();
    expect(row.values["kcal"]).toBeCloseTo(per100Of(pot, 800).sums["kcal"]!, 3);
    expect(row.cooked).toEqual({
      ...{ name: "Ragù", grams: 800, href: "/cibo/elenco?vista=pasti&apri=" + dish },
    });
    if (!r.ok) throw new Error(r.refused);
    expect(await revertToken(r.undo)).toBe(true);
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("its box says «Ricetta» and «Peso cotto», with no barcode and no «+ Marca»", async () => {
    await dishCook(dish, 800, false, by());
    const html = drawn([await made()], "foods");
    expect(html).toContain(W.from);
    expect(html).toContain("apri=" + dish);
    expect(html).toContain(W.weight);
    expect(html).not.toContain(food.brands.add);
    expect(html).not.toContain(W.changed);
  });

  it("its ricetta archived: the tiles stay, neither opens it nor weighs it again", async () => {
    await dishCook(dish, 800, false, by());
    expect(await objectVerb("recipe", dish, "archive")).toMatchObject({ ok: true });
    const row = await made();
    expect(row.cooked).toEqual({ name: "Ragù", grams: 800 });
    const html = drawn([row], "foods");
    expect(html).toContain(W.from);
    expect(html).not.toContain("apri=" + dish);
    expect(html).not.toContain(W.weight + ": ");
  });

  it("a pasto with foods has the key, one with none has not", async () => {
    const { meals } = await list("meals");
    expect(drawn(meals, "meals")).toContain(`aria-label="${W.make}"`);
    const bare = { ...meals[0]!, meal: { ...meals[0]!.meal!, parts: [] } };
    expect(drawn([bare], "meals")).not.toContain(`aria-label="${W.make}"`);
  });

  it("never offered in its own ricetta (MOD-23)", async () => {
    await dishCook(dish, 800, false, by());
    const { foodId } = await made();
    expect((await list("meals")).meals[0]!.meal!.heldIn).toEqual([foodId]);
  });

  it("refused in words: an impossible weight, a name taken, one gone, no ricetta's id", async () => {
    const no = async (id: string, grams: number) => {
      const r = await dishCook(id, grams, false, by());
      return r.ok ? "" : r.refused;
    };
    const N = food.brands.facts.notTurned;
    expect(await no(dish, 50)).toBe(N.weight);
    expect(await no(dish, 0)).toBe(N.weight);
    expect(await no(crypto.randomUUID(), 800)).toBe(N.gone);
    expect(await dishPot("x")).toBeNull();
    await dishCook(dish, 800, false, by());
    expect(await no(dish, 800)).toBe("Ragù · " + N.taken);
  });
});
