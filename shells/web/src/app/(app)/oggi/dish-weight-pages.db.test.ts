// A dish weighed cooked on the screens that read or write a voce of it (W-159, FD-74): the water's page
// and «Come valutiamo» count the share eaten, and the composer keeps its weight and its grams. The real
// pages, forms and actions.
import { isValidElement, type ReactElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { and, eq, isNull, ne } from "drizzle-orm";
import { F } from "@lifeos/kit";
import { saveSettings } from "@lifeos/core/account/settings";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readEnergyRows } from "@lifeos/core/energy/read";
import { readEntry, setEntryServings } from "@lifeos/core/entries";
import { plateOf } from "@lifeos/core/food/dish-weight";
import { weighDish } from "@lifeos/core/food/weigh-dish";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { opened } from "@/features/test-form";
import TrackerPage from "../[area]/andamento/[tracker]/page";
import MealPage from "../aggiungi/pasto/page";
import EntryEditPage from "../voce/[id]/page";
import ScoresPage from "./andamento/come-valutiamo/page";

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

const DAY = "2026-12-02";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let stew: string;

const item = async (
  catalog: string,
  name: string,
  values: Record<string, number> = {},
) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name })
    .returning({ id: s.catalogItems.id });
  for (const [field, v] of Object.entries(values))
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: r!.id, field, num: String(v) });
  return r!.id;
};
const weigh = async (grams: number) =>
  expect(await weighDish(db, a, { id: stew, grams, today: DAY })).toBeNull();

beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "pages@example.test"));
  Object.assign(state, { db, owner: a });
  await saveSettings(db, a, {
    ...{ birthYear: null, heightCm: null, timeZone: "Europe/Rome" },
    ...{ sex: "male", boundaryMin: 240 },
  });
  const parts = [
    [await item("food", "Patate", { kcal: 80, water: 80 }), 3000],
    [await item("food", "Manzo", { kcal: 150, water: 70 }), 2000],
  ] as const;
  stew = await item("recipe", "Spezzatino");
  await db.insert(s.catalogParts).values(
    parts.map(([partItemId, n], position) => ({
      ...{ userId: a.id, itemId: stew, position, partItemId, quantity: String(n) },
    })),
  );
  // the water's pages draw a day with a drink on it
  const [drink] = await db
    .insert(s.entries)
    .values({ userId: a.id, kind: "water", day: DAY, status: "done", source: "typed" })
    .returning({ id: s.entries.id });
  await db
    .insert(s.entryValues)
    .values({ userId: a.id, entryId: drink!.id, field: "ml", num: "1000" });
  await weigh(3000);
});
afterEach(() => close());

/** Saved: the server opens the day. */
const saved = (saving: Promise<unknown>) => expect(saving).rejects.toThrow(/^\//);
const composer = async (query: Record<string, string>) =>
  opened(
    (await MealPage({
      searchParams: Promise.resolve({ giorno: DAY, ...query }),
    })) as ReactElement,
    state,
  );
const editor = async (id: string) =>
  opened(
    (await EntryEditPage({ params: Promise.resolve({ id }) })) as ReactElement,
    state,
  );
const meals = async () =>
  (
    await db
      .select({ id: s.entries.id })
      .from(s.entries)
      .where(
        and(
          eq(s.entries.userId, a.id),
          ne(s.entries.kind, "water"),
          isNull(s.entries.deletedAt),
        ),
      )
  ).map((e) => e.id);
/** One voce of the dish, from the composer: its id. */
const eaten = async (servings: string) => {
  const was = await meals();
  const form = await composer({ pasto: stew });
  await saved(form.save({ start: "13:00", servings }));
  return (await meals()).find((id) => !was.includes(id))!;
};
/** What a voce holds: the weight it was made with, the grams on the plate. */
const plate = async (id: string) => {
  const e = (await readEntry(db, a, id))!;
  const one = plateOf(e);
  return {
    weight: [e.values["cookedGrams"], e.values["cookedFrom"]].map((v) =>
      v == null ? null : Number(v),
    ),
    grams: one && Math.round(one * Number(e.values["servings"] ?? 1)),
  };
};

/** Every element of a drawn page with this prop, its props. */
function having(at: unknown, prop: string): Record<string, unknown>[] {
  if (Array.isArray(at)) return at.flatMap((x) => having(x, prop));
  if (!isValidElement(at)) return [];
  const props = at.props as Record<string, unknown>;
  return [...(prop in props ? [props] : []), ...having(props["children"], prop)];
}

it("the water's page and «Come valutiamo» count the share eaten, and so do the kcal", async () => {
  const id = await eaten("1");
  // 1,2 of the 3 kg: 0.4 of 2,4 + 1,4 l of water less the 2 kg lost. Under 0,5 l and over 1 l of it the
  // pages count no more by what was eaten
  await setEntryServings(db, a, id, String(1200 / 3000));
  const tracker = await TrackerPage({
    params: Promise.resolve({ area: "cibo", tracker: "acqua" }),
    searchParams: Promise.resolve({ fino: DAY, giorni: "7" }),
  });
  const scores = await ScoresPage({
    searchParams: Promise.resolve({ modello: "water", giorno: DAY }),
  });
  const chart = having(tracker, "data")[0]!["data"] as { y: number[] };
  expect(chart.y.at(-1)).toBeCloseTo(1 + 0.72, 6);
  expect(having(scores, "entry")[0]!["entry"]).toMatchObject({
    value: F.of(1.72, 2.5, "l"),
    pills: [{ t: "bevuti " + F.num(1, "l") }, { t: "nel cibo " + F.num(0.72, "l") }],
  });
  // 0.4 × (3000 × 0.8 + 2000 × 1.5)
  const { meals: rows } = await readEnergyRows(db, a, DAY, DAY);
  expect(rows.map((m) => m.kcal)).toEqual([2160]);
});

it("saved and edited in the composer, a voce keeps its weight and its grams", async () => {
  const id = await eaten("0,6");
  expect(await plate(id)).toEqual({ weight: [3000, 5000], grams: 1800 });
  // the grams typed on the day, 123 of 3000, then the dish weighed again
  await setEntryServings(db, a, id, (123 / 3000).toFixed(4));
  await weigh(4000);
  await saved((await editor(id)).save({ note: "in terrazza" }));
  expect(await plate(id)).toEqual({ weight: [3000, 5000], grams: 123 });
  // no longer of the dish: no weight of it either
  await saved((await editor(id)).save({ recipe: "" }));
  expect(await plate(id)).toEqual({ weight: [null, null], grams: null });
});

it("«Registra di nuovo»: the same share of the dish, to the gram", async () => {
  const id = await eaten("1");
  await setEntryServings(db, a, id, (123 / 3000).toFixed(4));
  await saved((await composer({ da: id })).save({ start: "20:00" }));
  const again = (await meals()).find((x) => x !== id)!;
  expect(await plate(again)).toEqual({ weight: [3000, 5000], grams: 123 });
});
