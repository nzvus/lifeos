// A new meal or movement whose answer never came, sent again from its form: stored once, with what
// was typed since (ADR-0070, W-279). And what these forms read of numbers and of an archived
// category. The real pages, forms and actions.
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser, type TestDb } from "@lifeos/core/db/test-db";
import { readEntry, trashEntry } from "@lifeos/core/entries";
import { createMovement } from "@lifeos/core/money";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { opened } from "@/features/test-form";
import EntryEditPage from "../voce/[id]/page";
import MealPage from "./pasto/page";
import MovementPage from "./spesa/page";
import { bought } from "../[area]/[type]/[id]/food-actions";
import { saveSettingsForm } from "../profilo/actions";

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
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

const DAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let rice: string;
let n = 0;

const item = async (catalog: "food" | "money_category", name: string) => {
  const [row] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name })
    .returning({ id: s.catalogItems.id });
  return row!.id;
};
beforeAll(async () => {
  ({ db, close } = await createTestDb());
  state.db = db;
});
afterAll(() => close());
beforeEach(async () => {
  delete state.at;
  a = ownerFromVerifiedSession(
    await createTestUser(db as TestDb, "again" + ++n + "@example.com"),
  );
  state.owner = a;
  rice = await item("food", "Rice");
  await db
    .insert(s.catalogValues)
    .values({ userId: a.id, itemId: rice, field: "kcal", num: "100" });
});

/** Saved: the server opens the day, which the browser never hears. */
const saved = (saving: Promise<unknown>) => expect(saving).rejects.toThrow(/^\//);
/** The form after an answer that never came. */
const lost = { errors: {}, values: {}, lines: [], n: 1 };
const stored = async () =>
  Promise.all(
    (
      await db
        .select({ id: s.entries.id })
        .from(s.entries)
        .where(and(eq(s.entries.userId, a.id), isNull(s.entries.deletedAt)))
    ).map((r) => readEntry(db, a, r.id)),
  );
const page = async (made: Promise<ReactElement>) => opened(await made, state);
const query = { searchParams: Promise.resolve({ giorno: DAY }) };

describe("a new movement", () => {
  it("sent again is one, with the amount typed since", async () => {
    const form = await page(MovementPage(query));
    await saved(form.save({ amount: "12,50", shop: "Lidl" }));
    await saved(form.save({ amount: "12,50", shop: "Lidl" }, lost));
    expect(await stored()).toMatchObject([{ money: { amountCents: -1250 } }]);
    await saved(form.save({ amount: "13", shop: "Lidl" }, lost));
    expect(await stored()).toMatchObject([
      { day: DAY, money: { amountCents: -1300, shop: "Lidl" } },
    ]);
  });

  it("deleted since, it is a new one; another form's is its own", async () => {
    const form = await page(MovementPage(query));
    await saved(form.save({ amount: "5" }));
    await trashEntry(db, a, (await stored())[0]!.id);
    await saved(form.save({ amount: "6" }, lost));
    await saved((await page(MovementPage(query))).save({ amount: "6" }));
    expect(await stored()).toHaveLength(2);
  });

  it("«1.234,50» is a thousand; «1.000», which may be one euro, is asked again", async () => {
    const form = await page(MovementPage(query));
    await saved(form.save({ amount: "1.234,50" }));
    expect(await stored()).toMatchObject([{ money: { amountCents: -123450 } }]);
    expect(await form.save({ amount: "1.000" })).toMatchObject({
      errors: { amount: expect.any(String) },
    });
  });
});

it("a movement whose category was archived since keeps it when its note is changed", async () => {
  const cat = await item("money_category", "Gifts");
  const id = await createMovement(db, a, {
    day: DAY,
    startAt: null,
    cents: -900,
    categoryId: cat,
    shop: "",
    method: "card",
    note: "",
  });
  await db
    .update(s.catalogItems)
    .set({ archivedAt: new Date() })
    .where(eq(s.catalogItems.id, cat));
  const form = await page(EntryEditPage({ params: Promise.resolve({ id }) }));
  expect(form.fields["category"]).toBe(cat);
  await saved(form.save({ note: "per Anna" }));
  expect(await readEntry(db, a, id)).toMatchObject({
    note: "per Anna",
    money: { categoryId: cat },
  });
});

describe("a new meal", () => {
  const lines = (quantity: string) => JSON.stringify([{ key: rice, quantity }]);
  const eaten = async () =>
    (await stored()).map((e) => ({
      lines: e!.lines.map((l) => Number(l.quantity)),
      of: e!.item?.name ?? null,
    }));

  it("sent again is one, with the grams typed since", async () => {
    const form = await page(MealPage(query));
    await saved(form.save({ start: "13:00", lines: lines("80") }));
    await saved(form.save({ start: "13:00", lines: lines("80") }, lost));
    expect(await eaten()).toEqual([{ lines: [80], of: null }]);
    await saved(form.save({ start: "13:00", lines: lines("90") }, lost));
    expect(await eaten()).toEqual([{ lines: [90], of: null }]);
  });

  it("saved as a meal too, sent again: its own name is not «taken»", async () => {
    const form = await page(MealPage(query));
    const typed = { lines: lines("80"), saveAs: "yes", recipeName: "Riso in bianco" };
    await saved(form.save(typed));
    await saved(form.save(typed, lost));
    expect(await eaten()).toEqual([{ lines: [80], of: "Riso in bianco" }]);
  });

  it("over 40 foods: refused in words on the form, its foods there", async () => {
    const many = JSON.stringify(
      Array.from({ length: 41 }, () => ({ key: rice, quantity: "10" })),
    );
    const form = await page(MealPage(query));
    state.at = await form.save({ lines: many });
    const html = renderToStaticMarkup(await MealPage(query));
    expect(html).toContain("Al massimo 40 ingredienti in un pasto.");
  });
});

it("«Confezioni» and «Vale come adesso» read «1.000» as a thousand", async () => {
  const data = new FormData();
  data.set("quantity", "500");
  data.set("packages", "1.000");
  await expect(bought(rice, rice, data)).rejects.toThrow("/cibo/cibo/" + rice);
  const [row] = await db
    .select({ num: s.entryValues.num })
    .from(s.entryValues)
    .where(and(eq(s.entryValues.userId, a.id), eq(s.entryValues.field, "packages")));
  expect(Number(row!.num)).toBe(1000);

  const form = new FormData();
  for (const [k, v] of Object.entries({
    timeZone: "Europe/Rome",
    boundary: "04:00",
    slackMin: "1.000",
  }))
    form.set(k, v);
  const first = { errors: {}, values: {}, saved: false, n: 0 };
  // a thousand minutes is out of its range: refused, never kept as one minute
  expect(await saveSettingsForm(first, form)).toMatchObject({
    saved: false,
    errors: { slackMin: expect.any(String) },
  });
});
