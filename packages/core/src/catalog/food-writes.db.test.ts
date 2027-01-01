// What each write of a food or of a line sends to the database, held at its number (W-286 (2),
// `scripts/floors.json`): BEGIN, COMMIT and what the page asks are not in it.
import type { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import {
  addEntryLineVerb,
  removeEntryLineVerb,
  setEntryLineBrandVerb,
  setEntryLineQuantityVerb,
} from "../entries/lines";
import { setEntryStatusVerb } from "../entries/status";
import { setEntryTimeVerb } from "../entries/times";
import { createEntryVerb, linkEntryItemVerb, updateEntryVerb } from "../entries/write";
import { createProductVerb, setEstimateVerb } from "../food/edit";
import { makeWithPackVerb } from "../food/make-with-pack";
import { createEstimateRecipeVerb } from "../food/recipes";
import { removeBrandVerb, removePackVerb } from "../food/remove";
import { setSourceVerb } from "../food/set-source";
import type { IsoDate } from "../engines/time";
import { toLibraryVerb } from "../food/to-library";
import { turnFoodVerb } from "../food/turn";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { repeatEntry } from "../plans/repeat";
import { actVerb } from "../verbs";
import { run } from "../verbs/door";
import { revert } from "../verbs/writer";
import { makeBrandOfVerb } from "./brand-of";
import { mergeItemsVerb } from "./merge";

const AT = "2026-12-20T12:00:00.000Z";
const DAY = "2026-12-20";
let t: { client: PGlite; close: () => Promise<void> };
let db: Db;
let o: Owner;
let sent: string[] = [];
afterEach(() => t.close());
beforeEach(async () => {
  sends = {};
  t = await createTestDb({ reads: "plain" });
  const logger = { logQuery: (q: string) => void sent.push(q) };
  db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
  o = ownerFromVerifiedSession(await createTestUser(db as never, "a@example.test"));
});

async function item(
  catalog: string,
  name: string,
  says: Record<string, number | string> = {},
  parentId: string | null = null,
) {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: o.id, catalog, name, parentId })
    .returning();
  const rows = Object.entries(says).map(([field, v]) => ({
    ...{ userId: o.id, itemId: r!.id, field, source: "label" },
    ...(typeof v === "number" ? { num: String(v) } : { text: v }),
  }));
  if (rows.length) await db.insert(s.catalogValues).values(rows);
  return r!.id;
}
const line = (food: string, brand: string | null = null) => ({
  ...{ itemId: food, productId: brand, name: "Riga", quantity: "100", unit: "g" },
  per100: { kcal: "100", protein: "5" },
});
const meal = (status: "done" | "planned", ...lines: ReturnType<typeof line>[]) => ({
  ...{ kind: "meal", day: DAY, status, startAt: null, endAt: null, note: "" },
  values: [],
  lines,
});
/** What the test at hand sent: a write's statements / its «Annulla»'s. */
let sends: Record<string, string> = {};
async function both(name: string, verb: unknown, input: unknown) {
  sent = [];
  const r = await run<unknown, unknown>(db, o, verb as never, input as never);
  if (!r.ok) throw new Error(name + r.detail);
  const write = sent.length;
  sent = [];
  expect(await revert(db, o, r.changes)).toEqual({ ok: true });
  sends[name] = `${write}/${sent.length}`;
}
/** The statements held, BEGIN and COMMIT not in them: never more, and fewer is written here. */
const held = (table: string, column: number) =>
  Object.fromEntries(
    table
      .trim()
      .split("\n")
      .map((row) => [row.slice(0, 22).trim(), row.slice(22).trim().split(/ +/)[column]]),
  );
// never eaten, on a day planned, on a day eaten
// («deleted» with a day on it is refused: what is asked before it is known, and no write)
const FOOD = `
value                    3/3    3/3    4/6
value filled in          4/3    4/3    4/3
value taken away         4/3    4/3    5/6
kcal                    3/3    3/3    3/3
source of a kind         3/3    3/3    3/3
source of a vitamin      2/3    2/3    2/3
group                   3/3    3/3    4/6
share eaten             4/3    4/3    4/6
name                    3/3    3/3    3/3
archived                3/3    3/3    3/3
deleted                 3/3    2/0    2/0
merged                  4/5    4/7   4/11
given back              3/3    3/3    3/3
deleted, archived       3/3    3/3    3/3
given back, deleted     3/3    3/3    3/3
marca made              3/24   3/24   3/27
marca made, no value    3/22   3/22   3/22
pack binned              2/3    2/3    2/3
marca binned             3/3    3/3    4/6
marca archived          3/3    3/3    4/6
marca deleted           3/3    3/3    4/6
marca given back        3/3    3/3    3/3
joined                   3/5    3/7   3/11
made a marca            3/25   3/27   3/27`;
// the marche of the line's food say the same, or not
const LINE = `
logged                  3/16   3/16
logged, planned         2/16   2/16
ticked                   2/3    3/7
unticked                 2/3    3/5
line added               3/6    3/6
line's marca             3/8    3/9
line's marca off         3/8    3/8
line's quantity          2/3    2/3
line removed             3/5    3/5
hour, planned            2/3    2/3
hour ahead, eaten        2/3    2/3
sheet, said done         2/3    3/7
sheet, its foods too    3/10   3/10
by hand over a repeat    7/8    7/8`;
const act = (verb: string, type: string, id: string | null, payload: unknown = {}) =>
  ({ verb, type, id, payload, at: AT }) as const;

const SAYS = { kcal: 60, vitC: 50, ca: 30, group: "fruit", carbs_free: 4 };
/** How the food was eaten before the write. */
const EATEN = {
  never: async () => {},
  planned: async (food: string) => {
    await run(db, o, createEntryVerb, meal("planned", line(food)));
  },
  eaten: async (food: string) => {
    await run(db, o, createEntryVerb, meal("done", line(food)));
  },
};

const value = (itemId: string, field: string, num: string | null) =>
  [setEstimateVerb, { itemId, field, num }] as const;
const edit = (id: string, payload: unknown) =>
  [actVerb, act("edit", "food", id, payload)] as const;

it.each(Object.keys(EATEN) as (keyof typeof EATEN)[])("a food %s", async (how) => {
  const food = await item("food", "Kiwi", SAYS);
  await EATEN[how](food);
  await both("value", ...value(food, "vitC", "60"));
  await both("value filled in", ...value(food, "fe", "1"));
  await both("value taken away", ...value(food, "ca", null));
  await both("kcal", ...edit(food, { values: { kcal: 70 } }));
  const src = { of: "item", id: food, source: "estimate" };
  await both("source of a kind", setSourceVerb, { ...src, field: "carbs_free" });
  await both("source of a vitamin", setSourceVerb, { ...src, field: "vitC" });
  await both("group", ...edit(food, { values: { group: "legumes" } }));
  await both("share eaten", ...edit(food, { values: { edible: 80 } }));
  await both("name", ...edit(food, { name: "Kiwi giallo" }));
  await both("archived", actVerb, act("archive", "food", food));
  const plum = await item("food", "Prugna", SAYS);
  await EATEN[how](plum);
  const plumDoes = (verb: string, payload?: unknown) =>
    [actVerb, act(verb, "food", plum, payload)] as const;
  await both("deleted", ...plumDoes("delete"));
  const into = await item("food", "Susina", { vitC: 5 });
  await both("merged", ...plumDoes("merge", { into }));
  await run(db, o, actVerb, plumDoes("archive")[1] as never);
  await both("given back", ...plumDoes("restore"));
  await both("deleted, archived", ...plumDoes("delete"));
  await run(db, o, actVerb, plumDoes("delete")[1] as never);
  await both("given back, deleted", ...plumDoes("restore"));
  const made = { foodId: food, brand: "Lidl", values: { kcal: "90", vitC: "9" } };
  await both("marca made", createProductVerb, made);
  await both("marca made, no value", createProductVerb, { ...made, values: {} });
  const brand = await item("product", "Coop", { vitC: 70 }, food);
  // on a food of its own: a marca that holds a pack is not deleted
  const pear = await item("product", "Lidl", {}, await item("food", "Pera"));
  const pack = await item("format", "500 g", { size: 500 }, pear);
  await both("pack binned", removePackVerb, { formatId: pack, at: AT });
  await both("marca binned", removeBrandVerb, { productId: brand, at: AT });
  await both("marca archived", actVerb, act("archive", "product", brand));
  await both("marca deleted", actVerb, act("delete", "product", brand));
  await run(db, o, actVerb, act("archive", "product", brand) as never);
  await both("marca given back", actVerb, act("restore", "product", brand));
  const other = await item("food", "Actinidia", { vitC: 5 });
  await both("joined", mergeItemsVerb, { keepId: other, goneId: food, at: AT });
  const pane = await item("food", "Pane", SAYS);
  await EATEN[how](pane);
  const asBrand = { keepId: other, goneId: pane, brand: "Forno", at: AT };
  await both("made a marca", makeBrandOfVerb, asBrand);
  expect(sends).toEqual(held(FOOD, Object.keys(EATEN).indexOf(how)));
});

it.each([false, true])("a line of a food whose marche differ: %s", async (differ) => {
  const food = await item("food", "Kiwi", SAYS);
  const brand = await item("product", "Lidl", { vitC: 9 }, food);
  if (differ) await item("product", "Coop", { vitC: 70 }, food);
  const planned = async () => {
    const id = crypto.randomUUID();
    await run(db, o, createEntryVerb, meal("planned", line(food)) as never, { id });
    return id;
  };
  await both("logged", createEntryVerb, meal("done", line(food)));
  await both("logged, planned", createEntryVerb, meal("planned", line(food)));
  const [id, later] = [await planned(), await planned()];
  const tick = { id, tick: { at: AT, today: DAY } };
  await both("ticked", setEntryStatusVerb, { ...tick, status: "done" });
  await run(db, o, setEntryStatusVerb, { ...tick, status: "done" } as never);
  await both("unticked", setEntryStatusVerb, { ...tick, status: "planned" });
  await both("line added", addEntryLineVerb, { id, line: line(food) });
  const [on] = await db.select().from(s.entryLines).where(eq(s.entryLines.entryId, id));
  const to = { ...line(food, brand), formatId: null, quantity: undefined };
  const which = { id, lineId: on!.id };
  await both("line's marca", setEntryLineBrandVerb, { ...which, to });
  await run(db, o, setEntryLineBrandVerb, { ...which, to } as never);
  const none = { ...to, productId: null };
  await both("line's marca off", setEntryLineBrandVerb, { ...which, to: none });
  await both("line's quantity", setEntryLineQuantityVerb, { ...which, quantity: 50 });
  await both("line removed", removeEntryLineVerb, which);
  const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
  const hour = { minute: 300, clock, now: AT };
  await both("hour, planned", setEntryTimeVerb, { ...hour, id: later });
  // moved ahead of now it is planned again
  await both("hour ahead, eaten", setEntryTimeVerb, { ...hour, id, minute: 1380 });
  const { lines, ...e } = meal("done", line(food));
  await both("sheet, said done", updateEntryVerb, { id: later, e, managed: [] });
  const foods = { ...e, lines };
  await both("sheet, its foods too", updateEntryVerb, {
    id: later,
    e: foods,
    managed: [],
  });
  // put by hand where its repeat falls, a line more: it takes the repeat's name first
  const [today, next] = [
    new Date("2026-12-20T07:00:00Z"),
    new Date("2026-12-21T07:00:00Z"),
  ];
  const again = { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 480 } };
  const one = { ...meal("done", line(food)), startAt: today };
  const made = await run(db, o, createEntryVerb, one);
  if (!made.ok) throw new Error(made.detail);
  await repeatEntry(db, o, {
    ...{ id: made.value, when: again, amounts: false },
    ...{ today: DAY as IsoDate, clock, at: new Date(AT) },
  });
  const over = { ...one, status: "planned", day: "2026-12-21", startAt: next };
  const hand = await run(db, o, createEntryVerb, over);
  if (!hand.ok) throw new Error(hand.detail);
  await both("by hand over a repeat", addEntryLineVerb, {
    id: hand.value,
    line: line(food),
  });
  expect(sends).toEqual(held(LINE, Number(differ)));
});

// the whole of it on one that was there: a read, the rows, the line in the list
const WHOLE = `
food alone              3/24
food, marca, pack       3/24
marca and pack on it    3/24
a code on a pack         3/3
pasto to food            4/7
food to pasto            3/6
eaten, to food          4/24
pasto kept             10/26`;
it("a food with its marca and pack in one command, and «Tipo»", async () => {
  const values = { kcal: "100" };
  const food = { name: "Farro", unit: "g", values, barcode: null, extra: {} };
  const pack = { name: "500 g", unit: "g", size: "500", barcode: "8001" };
  const brand = { brand: "Lidl", values: {}, pack };
  await both("food alone", makeWithPackVerb, { food, brand: null });
  await both("food, marca, pack", makeWithPackVerb, { food, brand });
  const id = await item("food", "Kiwi", SAYS);
  await both("marca and pack on it", makeWithPackVerb, { food: { id }, brand });
  const lidl = await item("product", "Lidl", {}, id);
  await item("format", "500 g", { size: 500 }, lidl);
  await both("a code on a pack", makeWithPackVerb, { food: { id }, brand });
  const totals = { kcal: "620", protein: "31", carbs: "70", fat: "24", fibre: "5" };
  const rough = { name: "Panino", totals: { ...totals, grams: "330" } };
  const made = await run(db, o, createEstimateRecipeVerb, rough);
  const its = made.ok ? made.value : "";
  await both("pasto to food", turnFoodVerb, { id: its, to: "food" });
  const { itemId, ...bare } = { ...line(its), name: "Panino", per100: totals };
  expect(itemId).toBe(its);
  const eaten = meal("done", { ...bare, itemId: null } as never);
  const e = await run(db, o, createEntryVerb, eaten);
  const [one] = eaten.lines;
  const unnamed = { ...eaten, lines: [{ ...one!, name: "Calzone" }] };
  const kept = await run(db, o, createEntryVerb, unnamed);
  await both("pasto kept", toLibraryVerb, { id: kept.ok ? kept.value : "" });
  await run(db, o, linkEntryItemVerb, { id: e.ok ? e.value : "", itemId: its });
  await both("eaten, to food", turnFoodVerb, { id: its, to: "food" });
  const other = await run(db, o, createEstimateRecipeVerb, { ...rough, name: "Toast" });
  const toast = { id: other.ok ? other.value : "" };
  await run(db, o, turnFoodVerb, { ...toast, to: "food" });
  await both("food to pasto", turnFoodVerb, { ...toast, to: "recipe" });
  expect(sends).toEqual(held(WHOLE, 0));
});
