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
import { createExercise, startSession } from "@lifeos/core/training";
import { opened } from "@/features/test-form";
import EntryEditPage from "../voce/[id]/page";
import MealPage from "./pasto/page";
import MovementPage from "./spesa/page";
import { objectCreate } from "../[area]/[type]/[id]/actions";
import { bought, counted } from "../[area]/[type]/[id]/food-actions";
import { saveGoal } from "../oggi/andamento/obiettivi/nuovo/actions";
import { createTracker } from "../[area]/[type]/[id]/tracker-actions";
import { addGymExercise, startGym } from "../palestra/actions";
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
  const meals = async () =>
    (
      await db
        .select({ name: s.catalogItems.name, grams: s.catalogParts.quantity })
        .from(s.catalogItems)
        .innerJoin(s.catalogParts, eq(s.catalogParts.itemId, s.catalogItems.id))
        .where(and(eq(s.catalogItems.userId, a.id), eq(s.catalogItems.catalog, "recipe")))
    ).map((m) => [m.name, Number(m.grams)]);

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
    // what was typed since is the meal saved too, and it is still one
    const since = { ...typed, lines: lines("90"), recipeName: "Riso bollito" };
    await saved(form.save(since, lost));
    expect(await eaten()).toEqual([{ lines: [90], of: "Riso bollito" }]);
    expect(await meals()).toEqual([["Riso bollito", 90]]);
  });

  it("changed and saved as a meal, sent again: its own name is not «taken»", async () => {
    const first = await page(MealPage(query));
    await saved(first.save({ lines: lines("80") }));
    const [meal] = await stored();
    const form = await page(EntryEditPage({ params: Promise.resolve({ id: meal!.id }) }));
    const typed = { lines: lines("80"), saveAs: "yes", recipeName: "Riso in bianco" };
    await saved(form.save(typed));
    await saved(form.save(typed));
    expect(await eaten()).toEqual([{ lines: [80], of: "Riso in bianco" }]);
    expect(await meals()).toEqual([["Riso in bianco", 80]]);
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
  // emptied or not a number: refused, never kept as 0 (W-279); 0 typed is 0
  for (const [text, ok] of [
    ["", false],
    [" ", false],
    ["abc", false],
    ["1e2", false],
    ["0x10", false],
    ["0", true],
  ] as const) {
    form.set("slackMin", text);
    expect((await saveSettingsForm(first, form)).saved, text).toBe(ok);
  }
});

/** What a form posts, with the id its screen made. */
const posted = (made: string, typed: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({ ...typed, made })) data.set(k, v);
  return data;
};

describe("sent again after a lost answer, stored once", () => {
  const made = () => crypto.randomUUID();
  const numbers = async () =>
    (await stored()).map((e) =>
      Object.fromEntries(
        Object.entries(e!.values).map(([k, v]) => [k, Number(v) || String(v)]),
      ),
    );

  it("«Comprato»: one purchase, as typed the last time; deleted since, a new one", async () => {
    const id = made();
    const buy = (typed: Record<string, string>) =>
      saved(bought(rice, rice, posted(id, typed)));
    await buy({ quantity: "500", price: "3,98", shop: "Lidl" });
    await buy({ quantity: "500", price: "3,98", shop: "Lidl" });
    expect(await numbers()).toEqual([{ quantity: 500, priceCents: 398, shop: "Lidl" }]);
    await buy({ quantity: "1.000", price: "3,98" });
    expect(await numbers()).toEqual([{ quantity: 1000, priceCents: 398 }]);
    await trashEntry(db, a, (await stored())[0]!.id);
    await buy({ quantity: "250" });
    expect(await numbers()).toEqual([{ quantity: 250 }]);
    await saved(bought(rice, rice, posted(made(), { quantity: "250" })));
    expect(await stored()).toHaveLength(2);
  });

  it("«Ne ho»: one count", async () => {
    const id = made();
    await saved(counted(rice, posted(id, { left: "300" })));
    await saved(counted(rice, posted(id, { left: "200" })));
    expect(await numbers()).toEqual([{ quantity: 200 }]);
  });

  it("another person's id is never written over", async () => {
    const id = made();
    await saved(counted(rice, posted(id, { left: "300" })));
    const mine = a;
    const b = ownerFromVerifiedSession(
      await createTestUser(db as TestDb, "other" + n + "@example.com"),
    );
    state.owner = b;
    const [theirs] = await db
      .insert(s.catalogItems)
      .values({ userId: b.id, catalog: "food", name: "Rice" })
      .returning({ id: s.catalogItems.id });
    const taken = counted(theirs!.id, posted(id, { left: "9" }));
    await expect(taken).rejects.not.toThrow(/^\//);
    a = mine;
    expect(await numbers()).toEqual([{ quantity: 300 }]);
  });

  it("a new goal: one, with the value typed since", async () => {
    const id = made();
    const first = { errors: {}, values: {}, n: 0 };
    const goal = (value: string) =>
      saved(saveGoal(first, posted(id, { kind: "steps", value })));
    await goal("8000");
    await goal("8000");
    await goal("9000");
    const rows = await db.select().from(s.goals).where(eq(s.goals.userId, a.id));
    expect(rows.map((r) => Number(r.value))).toEqual([9000]);
  });

  it("a new object: one, its own name not «taken», nor a second under a new name", async () => {
    const id = made();
    const first = { errors: {}, values: {}, n: 0 };
    const route = (name: string, distanceKm: string) =>
      objectCreate("route", "", first, posted(id, { name, mode: "walk", distanceKm }));
    const rows = async () =>
      db
        .select({ name: s.catalogItems.name, km: s.catalogValues.num })
        .from(s.catalogItems)
        .innerJoin(s.catalogValues, eq(s.catalogValues.itemId, s.catalogItems.id))
        .where(
          and(
            eq(s.catalogItems.userId, a.id),
            eq(s.catalogItems.catalog, "route"),
            eq(s.catalogValues.field, "distanceKm"),
          ),
        );
    await saved(route("Casa", "2"));
    await saved(route("Casa", "2"));
    expect(await rows()).toMatchObject([{ name: "Casa" }]);
    await saved(route("Casa e lavoro", "3"));
    const now = await rows();
    expect(now.map((r) => [r.name, Number(r.km)])).toEqual([["Casa e lavoro", 3]]);
    // another form's own is still told the name is taken
    const other = posted(made(), { name: "Casa e lavoro", mode: "walk" });
    expect(await objectCreate("route", "", first, other)).toMatchObject({
      errors: { name: expect.any(String) },
    });
  });

  it("a session: one, though sent again after more than one tap's time", async () => {
    const id = made();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await saved(startGym("", id));
      vi.setSystemTime(Date.now() + 40_000);
      // from a form of its own the id comes after the form
      await saved(startGym("", new FormData(), id));
    } finally {
      vi.useRealTimers();
    }
    expect(await stored()).toHaveLength(1);
  });
});

describe("an exercise added in the gym and a new tracker, sent again", () => {
  const another = async () =>
    ownerFromVerifiedSession(
      await createTestUser(db as TestDb, "third" + n + "@example.com"),
    );
  const gym = async (of: Owner) => {
    const none = { pattern: null, equipment: null, sides: "both" } as const;
    const exercise = await createExercise(db, of, "Rematore", none);
    if (exercise === "taken") throw new Error("taken");
    const { id } = exercise;
    const session = await startSession(db, of, {
      ...{ day: DAY as never, startAt: new Date(), routineId: null, exerciseIds: [] },
    });
    return { id, session };
  };
  const parts = async (session: string) =>
    (await db.select().from(s.entries).where(eq(s.entries.parentId, session))).filter(
      (e) => !e.deletedAt,
    );

  it("the exercise: one; taken off since, a new one; another tap, another", async () => {
    const { id, session } = await gym(a);
    const made = crypto.randomUUID();
    expect(await addGymExercise(session, id, made)).toBe(true);
    expect(await addGymExercise(session, id, made)).toBe(true);
    expect((await parts(session)).map((e) => e.id)).toEqual([made]);
    await trashEntry(db, a, made);
    expect(await addGymExercise(session, id, made)).toBe(true);
    expect(await addGymExercise(session, id, crypto.randomUUID())).toBe(true);
    expect(await parts(session)).toHaveLength(2);
  });

  it("the exercise: another person's id is neither answered nor changed", async () => {
    const mine = await gym(a);
    const made = crypto.randomUUID();
    await addGymExercise(mine.session, mine.id, made);
    const [before] = await parts(mine.session);
    const b = (state.owner = await another());
    const theirs = await gym(b as Owner);
    await expect(addGymExercise(theirs.session, theirs.id, made)).rejects.toThrow();
    expect(await parts(theirs.session)).toEqual([]);
    expect(await parts(mine.session)).toEqual([before]);
  });

  const tracker = (made: string, name: string, family = "habit") =>
    createTracker(
      { errors: {}, n: 0 },
      posted(made, { name, family, shape: "instant", fields: "[]" }),
    );
  const trackers = async (of: Owner) =>
    (await db.select().from(s.kinds).where(eq(s.kinds.userId, of.id))).map((k) => [
      k.key,
      k.name,
      (k.definition as { family: string }).family,
    ]);

  it("the tracker: one, as typed the last time; another form's is its own", async () => {
    const made = crypto.randomUUID();
    await saved(tracker(made, "Mal di testa"));
    await saved(tracker(made, "Mal di testa"));
    expect(await trackers(a)).toEqual([["mal_di_testa", "Mal di testa", "habit"]]);
    await saved(tracker(made, "Emicrania", "body"));
    // what was logged on it names its key: it stays
    expect(await trackers(a)).toEqual([["mal_di_testa", "Emicrania", "body"]]);
    await saved(tracker(crypto.randomUUID(), "Mal di testa"));
    expect(await trackers(a)).toHaveLength(2);
  });

  it("the tracker: another person's id is never written over", async () => {
    const made = crypto.randomUUID();
    await saved(tracker(made, "Mal di testa"));
    const b = (state.owner = await another()) as Owner;
    await expect(tracker(made, "Suo")).rejects.not.toThrow(/^\//);
    expect(await trackers(a)).toEqual([["mal_di_testa", "Mal di testa", "habit"]]);
    expect(await trackers(b)).toEqual([]);
  });
});

it("a price of «1.000», which may be one euro, is asked again; «0» is free", async () => {
  const buy = (price: string) => bought(rice, rice, posted("", { quantity: "5", price }));
  await expect(buy("1.000")).rejects.toThrow("?dispensa=price");
  expect(await stored()).toHaveLength(0);
  await expect(buy("0")).rejects.toThrow(rice + "#dispensa");
  await expect(buy("1.234,50")).rejects.toThrow(rice + "#dispensa");
  const prices = await db
    .select({ num: s.entryValues.num })
    .from(s.entryValues)
    .where(and(eq(s.entryValues.userId, a.id), eq(s.entryValues.field, "priceCents")));
  expect(prices.map((p) => Number(p.num)).sort((x, y) => x - y)).toEqual([0, 123450]);
});
