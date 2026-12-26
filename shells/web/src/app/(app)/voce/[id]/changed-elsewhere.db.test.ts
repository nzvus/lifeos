// devices-9 (MOD-11, BD-44): a form opened here, a field changed on another device since, then saved
// here: only what was typed here is saved. The real pages, forms and actions.
import type { ReactElement } from "react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser, type TestDb } from "@lifeos/core/db/test-db";
import { readEntry, updateEntry, type CheckedEntry } from "@lifeos/core/entries";
import { createMovement, updateMovement } from "@lifeos/core/money";
import { readFoodChoices, readRecipeChoices } from "@lifeos/core/food/catalog";
import { createRecipe, replaceRecipe } from "@lifeos/core/food/recipes";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { opened } from "@/features/test-form";
import { composeRecipe } from "../../[area]/[type]/[id]/recipe-forms";
import EntryEditPage from "./page";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown; hook?: unknown });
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
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

const DAY = "2026-12-20";
const at = (h: string) => new Date(DAY + "T" + h + ":00+01:00");
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let rice: string;
let oil: string;
let n = 0;

const food = async (name: string) => {
  const [row] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "food", name })
    .returning({ id: s.catalogItems.id });
  await db
    .insert(s.catalogValues)
    .values({ userId: a.id, itemId: row!.id, field: "kcal", num: "100" });
  return row!.id;
};
const line = (itemId: string | null, name: string, quantity: string, kcal = "100") => ({
  itemId,
  productId: null,
  name,
  quantity,
  unit: "g",
  per100: { kcal },
});

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  state.db = db;
});
afterAll(() => close());
beforeEach(async () => {
  a = ownerFromVerifiedSession(
    await createTestUser(db as TestDb, "u" + ++n + "@example.com"),
  );
  state.owner = a;
  rice = await food("Rice");
  oil = await food("Oil");
});

const page = async (id: string) =>
  opened(
    (await EntryEditPage({ params: Promise.resolve({ id }) })) as ReactElement,
    state,
  );
/** Saved: the server opens the day. */
const saved = (saving: Promise<unknown>) => expect(saving).rejects.toThrow(/^\//);

describe("a logged meal in its composer", () => {
  let id: string;
  /** The meal written on another device. */
  const there = (over: object = {}, servings = "2") =>
    updateEntry(
      db,
      a,
      id,
      {
        kind: "meal",
        day: DAY,
        status: "done",
        startAt: at("13:00"),
        endAt: null,
        note: "",
        values: [
          { field: "role", text: "lunch" },
          { field: "servings", num: servings },
        ],
        ...over,
      } as unknown as CheckedEntry,
      ["role", "servings", "estimated"],
    );
  const now = async () => {
    const e = (await readEntry(db, a, id))!;
    return {
      start: e.start!.toISOString(),
      note: e.note,
      servings: Number(e.values["servings"] ?? 1),
      estimated: e.values["estimated"] === true,
      lines: Object.fromEntries(e.lines.map((l) => [l.name, Number(l.quantity)])),
    };
  };
  beforeEach(async () => {
    const [row] = await db
      .insert(s.entries)
      .values({ userId: a.id, kind: "meal", day: DAY, status: "done", source: "typed" })
      .returning({ id: s.entries.id });
    id = row!.id;
    await there({ lines: [line(rice, "Rice", "80"), line(oil, "Oil", "10")] }, "1");
  });

  it("only the note typed: the time, the servings and the foods changed since stay", async () => {
    const form = await page(id);
    await there({
      startAt: at("14:30"),
      lines: [line(rice, "Rice", "120"), line(oil, "Oil", "10")],
    });
    await saved(form.save({ note: "in terrazza" }));
    expect(await now()).toEqual({
      start: at("14:30").toISOString(),
      note: "in terrazza",
      servings: 2,
      estimated: false,
      lines: { Rice: 120, Oil: 10 },
    });
  });

  it("a food added here, another's quantity changed there: both", async () => {
    const egg = await food("Egg");
    const form = await page(id);
    // the box's own change of one quantity: the line stays the same
    await db
      .update(s.entryLines)
      .set({ quantity: "120" })
      .where(eq(s.entryLines.itemId, rice));
    const drawn = JSON.parse(form.fields["lines"]!) as object[];
    const typed = { lines: JSON.stringify([...drawn, { key: egg, quantity: "50" }]) };
    await saved(form.save(typed));
    const both = { Rice: 120, Oil: 10, Egg: 50 };
    expect((await now()).lines).toEqual(both);
    // the answer lost on the way, sent again: the egg is not there twice
    await saved(form.save(typed));
    expect((await now()).lines).toEqual(both);
    expect((await readEntry(db, a, id))!.lines).toHaveLength(3);
  });

  it("a quantity typed here on a meal saved again there: it, and the other food's", async () => {
    const form = await page(id);
    await there({ lines: [line(rice, "Rice", "80"), line(oil, "Oil", "15")] });
    const [first, second] = JSON.parse(form.fields["lines"]!) as [object, object];
    const lines = JSON.stringify([{ ...first, quantity: "95" }, second]);
    await saved(form.save({ lines }));
    expect((await now()).lines).toEqual({ Rice: 95, Oil: 15 });
  });

  it("a wrong quantity is said on its own food, though the one before it went there", async () => {
    const form = await page(id);
    await there({ lines: [line(oil, "Oil", "10")] });
    const [first, second] = JSON.parse(form.fields["lines"]!) as [object, object];
    const no = await form.save({
      lines: JSON.stringify([first, { ...second, quantity: "x" }]),
    });
    expect(Object.keys(no.errors)).toEqual(["line.1"]);
  });

  it("refused, then sent again: still against what it was opened with", async () => {
    const form = await page(id);
    await there({ startAt: at("14:30") });
    const no = await form.save({ note: "x", servings: "tante" });
    expect([no.errors["servings"], no.values["note"], no.n]).toEqual([
      "Scrivi le porzioni, per esempio 1 o 1,5.",
      "x",
      1,
    ]);
    await saved(form.save({ note: "x" }, no));
    expect(await now()).toMatchObject({
      start: at("14:30").toISOString(),
      note: "x",
      servings: 2,
    });
  });

  it("made an estimate there, a note typed here: the estimate stays", async () => {
    const form = await page(id);
    await there({
      lines: [line(null, "Pizza", "100", "700")],
      values: [
        { field: "role", text: "lunch" },
        { field: "estimated", bool: true },
      ],
    });
    await saved(form.save({ note: "fuori" }));
    expect(await now()).toMatchObject({
      note: "fuori",
      estimated: true,
      lines: { Pizza: 100 },
    });
  });
});

describe("a saved meal in its composer", () => {
  it("only the name typed: a quantity changed since stays", async () => {
    const lines = (grams: string) => [line(rice, "Rice", grams), line(oil, "Oil", "10")];
    const id = await createRecipe(db, a, "Riso all’olio", lines("80") as never);
    const el = composeRecipe(id) as ReactElement<object>;
    const draw = el.type as (p: object) => Promise<ReactElement>;
    const form = opened(await draw(el.props), state);
    const kept = { lines: lines("120") as never, estimate: false };
    expect(await replaceRecipe(db, a, id, "Riso all’olio", kept)).toBe("ok");
    await saved(form.save({ recipeName: "Riso in bianco" }));
    const [now] = await readRecipeChoices(db, a, DAY, await readFoodChoices(db, a, DAY));
    expect([now!.name, now!.parts.map((p) => Number(p.quantity))]).toEqual([
      "Riso in bianco",
      [120, 10],
    ]);
  });
});

describe("a movement in its form", () => {
  it("only the note typed: the amount, the shop and the time changed since stay", async () => {
    const m = {
      startAt: at("10:00"),
      cents: -1250,
      categoryId: null,
      shop: "Lidl",
      method: "card",
      note: "",
    };
    const id = await createMovement(db, a, { ...m, day: DAY });
    const form = await page(id);
    await updateMovement(db, a, id, {
      ...m,
      startAt: at("11:15"),
      cents: -1590,
      shop: "Conad",
      method: "cash",
    });
    // refused once: sent again it is still against what it was opened with
    const no = await form.save({ note: "pane", amount: "tanto" });
    expect(no.errors["amount"]).toBe("Scrivi quanto, per esempio 12,50.");
    await saved(form.save({ note: "pane" }, no));
    const e = (await readEntry(db, a, id))!;
    expect([
      e.note,
      e.money!.amountCents,
      e.money!.shop,
      e.money!.method,
      e.start!.toISOString(),
    ]).toEqual(["pane", -1590, "Conad", "cash", at("11:15").toISOString()]);
  });
});
