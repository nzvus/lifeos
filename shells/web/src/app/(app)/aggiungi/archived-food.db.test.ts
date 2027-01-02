// An archived ingrediente a pasto holds, on the screens (IN-09, W-286 (2), MOD-20): every form that
// logs or saves the pasto keeps it, the lists read the pasto whole, and nothing offers the food.
// Core's own doors: `packages/core/src/food/archived-food.db.test.ts`.
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser, type TestDb } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { readEntry } from "@lifeos/core/entries";
import { readFoodChoices, readRecipeChoices } from "@lifeos/core/food/catalog";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { likelyFoods } from "@/features/library/library";
import { twinPairs } from "@/features/library/twins";
import { opened } from "@/features/test-form";
import { valueInputs } from "@lifeos/core/food/value-ref";
import { composeRecipe } from "../[area]/[type]/[id]/recipe-forms";
import { newMeal } from "../[area]/[type]/[id]/kin-actions";
import { addLine, logNow } from "../oggi/[[...day]]/actions";
import { readAddThings } from "../oggi/add-things";
import { readJudgeRefs, readLibrary } from "../oggi/elenco/library-data";
import EntryEditPage from "../voce/[id]/page";
import MealPage from "./pasto/page";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown; at?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => {
  const { actionHook } = await import("@/features/test-form");
  return { ...(await orig<object>()), useActionState: actionHook(state) };
});
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", async (orig) => ({
  ...(await orig<object>()),
  redirect: (to: string) => {
    throw Object.assign(new Error(to), { digest: "NEXT_REDIRECT;push;" + to + ";307;" });
  },
}));
vi.mock("@/app/_server/runtime", () => ({
  getDb: async () => state.db,
}));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "0123456789-0123456789-0123456789-0123" }),
}));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

const TODAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
let oats: string;
let ricotta: string;
let meal: string;

const item = async (catalog: string, name: string, parentId: string | null = null) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id });
  return r!.id;
};
const values = (itemId: string, of: Record<string, string>) =>
  db
    .insert(s.catalogValues)
    .values(
      Object.entries(of).map(([field, num]) => ({ userId: a.id, itemId, field, num })),
    );
const archive = () =>
  db
    .update(s.catalogItems)
    .set({ archivedAt: new Date() })
    .where(eq(s.catalogItems.id, ricotta));

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(TODAY + "T12:00:00Z") });
  ({ db, close } = await createTestDb());
  state.db = db;
});
afterAll(() => {
  vi.useRealTimers();
  return close();
});
beforeEach(async () => {
  a = ownerFromVerifiedSession(
    await createTestUser(db as TestDb, "archived" + ++n + "@example.com"),
  );
  state.owner = a;
  oats = await item("food", "Avena");
  await values(oats, { kcal: "370", protein: "13", cents: "20" });
  ricotta = await item("food", "Ricotta");
  await values(ricotta, { kcal: "150", protein: "9", cents: "50" });
  await values(await item("product", "Lidl", ricotta), { kcal: "140" });
  meal = await item("recipe", "Coppa");
  await db.insert(s.catalogParts).values(
    [oats, ricotta].map((partItemId, position) => ({
      ...{ userId: a.id, itemId: meal, position, partItemId, quantity: "100" },
    })),
  );
});

const ids = async () =>
  (
    await db
      .select({ id: s.entries.id })
      .from(s.entries)
      .where(and(eq(s.entries.userId, a.id), isNull(s.entries.deletedAt)))
  ).map((r) => r.id);
/** The lines of the only voce there, or of the one that is not `but`. */
const lines = async (but?: string) => {
  const [id] = (await ids()).filter((x) => x !== but);
  return (await readEntry(db, a, id!))!.lines.map((l) => ({
    ...{ item: l.itemId, product: l.productId, quantity: Number(l.quantity) },
    kcal: Number(l.values["kcal"]),
  }));
};
const saved = (saving: Promise<unknown>) => expect(saving).rejects.toThrow(/^\//);
const form = async (screen: ReactElement | Promise<ReactElement>) =>
  opened(await screen, state);
/** The async screen inside `composeRecipe`'s element, drawn as the server draws it. */
const inner = (el: ReactElement) =>
  (el.type as (p: unknown) => Promise<ReactElement>)(el.props);
const asked = (q: Record<string, string>) =>
  MealPage({ searchParams: Promise.resolve({ giorno: TODAY, ...q }) });
const tapped = async () => {
  expect(await logNow("item:" + meal)).toHaveProperty("id");
  return (await ids())[0]!;
};

// the web's callers of `formLines`, and the one tap (`logThing`) through its action
const DOORS: [string, () => Promise<Awaited<ReturnType<typeof lines>>>][] = [
  ["the tap, through its action", async () => (await tapped(), lines())],
  [
    "the form opened on the pasto",
    async () => {
      await saved((await form(asked({ pasto: meal }))).save({ start: "13:00" }));
      return lines();
    },
  ],
  [
    "«Registra di nuovo» of a voce of it",
    async () => {
      const id = await tapped();
      await saved((await form(asked({ da: id }))).save({ start: "13:00" }));
      return lines(id);
    },
  ],
  [
    "a voce of it changed in its form",
    async () => {
      const id = await tapped();
      const f = await form(EntryEditPage({ params: Promise.resolve({ id }) }));
      await saved(f.save({ note: "con Anna" }));
      return lines();
    },
  ],
];

describe("an archived ingrediente in a pasto", () => {
  it.each(DOORS)("logged whole, as before: %s", async (_door, log) => {
    const before = await log();
    expect(before.map((l) => l.item)).toEqual([oats, ricotta]);
    await db.delete(s.entries).where(eq(s.entries.userId, a.id));
    await archive();
    expect(await log()).toEqual(before);
  });

  it("the pasto changed in its own form keeps it", async () => {
    await archive();
    const f = await form(inner(composeRecipe(meal)));
    await saved(f.save({ recipeName: "Coppa grande" }));
    const parts = await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, meal))
      .orderBy(s.catalogParts.position);
    expect(parts.map((x) => [x.partItemId, Number(x.quantity)])).toEqual([
      [oats, 100],
      [ricotta, 100],
    ]);
  });

  const screens = async () => {
    const choices = await readFoodChoices(db, a, TODAY);
    const { clock } = await readClock(db, a);
    const none = new Map();
    const refs = await readJudgeRefs(
      db,
      a,
      TODAY,
      clock,
      undefined,
      choices,
      none,
      false,
    );
    const { things } = await readAddThings(db, a, TODAY, choices, [], refs);
    const { lists } = await readLibrary(db, a, TODAY, clock, undefined, true, true);
    return { choices, things, lists };
  };

  it("the Elenco and the add read the pasto as before; the food only in the archive", async () => {
    const was = await screens();
    await archive();
    const now = await screens();
    const row = (x: typeof now) => x.lists.meals.find((m) => m.name === "Coppa")!;
    const add = (x: typeof now) => x.things.find((t) => t.name === "Coppa")!;
    expect(row(now).meal!.ingredients!.own).toHaveLength(2);
    expect(row(now).values).toEqual(row(was).values);
    expect(row(now).meal!.ingredients).toEqual(row(was).meal!.ingredients);
    expect(add(now)).toEqual(add(was));
    const named = (xs: { name: string }[]) => xs.filter((x) => x.name === "Ricotta");
    expect(named(was.things)).toHaveLength(1);
    expect(named(now.things)).toEqual([]);
    expect(named(now.lists.foods)).toMatchObject([{ archived: true }]);
  });

  it("no search, no list of doubles, no pick takes it; its price moves no other's mark", async () => {
    await item("food", "La ricotta");
    const offered = await readFoodChoices(db, a, TODAY);
    expect(twinPairs(offered, new Set())).toHaveLength(1);
    await archive();
    const choices = await readFoodChoices(db, a, TODAY);
    const [dish] = await readRecipeChoices(db, a, TODAY, choices);
    expect(dish!.parts.map((x) => x.key)).toEqual([oats, ricotta]);
    const own = choices.filter((c) => c.foodId !== ricotta);
    expect(own.length).toBeLessThan(choices.length);
    expect(twinPairs(choices, new Set())).toEqual([]);
    const near = (of: typeof choices) => likelyFoods("Ricotta fresca", of);
    expect(near(choices)).toEqual(near(own));
    expect(valueInputs(choices)).toEqual(valueInputs(own));
    const html = renderToStaticMarkup(await asked({ pasto: meal }));
    expect(html).toContain("Cerca tra " + own.length + " cibi");
    expect(await newMeal("Un altro", ricotta)).toHaveProperty("refused");
    const id = await tapped();
    expect(await addLine(id, ricotta)).toBeNull();
    expect(await lines()).toHaveLength(2);
  });
});
