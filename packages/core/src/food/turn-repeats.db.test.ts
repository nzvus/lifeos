// «Tipo» on a thing repeated or in a ciclo (W-286, RP-09): the repeat turns with it, both ways, and
// plans the same days, at the same hour, with the same numbers; no day eaten moves; one «Annulla» puts
// all back; there and back, the same rows. Refused only where a turn (PL-02) or a step would be lost.
import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { IsoDate } from "../engines/time";
import { setEntryStatus } from "../entries";
import { setEstimateNum } from "../entries/estimate";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { IN_CYCLE } from "../plans/cycles-repo";
import { readDayPlans } from "../plans/read";
import { repeatEntry, type RepeatWhen } from "../plans/repeat";
import { changeRepeatOf, onRepeatDay, skipDay, stopRepeatOf } from "../plans/repeat-day";
import {
  at8,
  clock,
  EVERY_DAY,
  NOW,
  on,
  p,
  repeatBed,
  TODAY,
} from "../plans/test-repeat";
import { readThingDays } from "../plans/thing-days";
import { writeDayPlan } from "../plans/write-day";
import { logThing } from "../things/log";
import { act } from "../verbs";
import { run, type Verb } from "../verbs/door";
import { ownerTables, seeded, strayId, undoLoop } from "../verbs/property";
import { revert } from "../verbs/writer";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { addParent, setParentK } from "./kin";
import { ESTIMATE_FIELDS } from "./meal-estimate";
import { createEstimateRecipe, createRecipe, setRecipeFood } from "./recipes";
import { PRESET_FIELD } from "./states";
import { dayNumbers } from "./test-turn";
import { turnFood, turnFoodVerb } from "./turn";

const PANINO = {
  ...{ kcal: "620", protein: "31", carbs: "70", fat: "24.5", fibre: "5", salt: "2.3" },
  ...{ cents: "850", vitC: "12", fe: "4.1", protein_high: "20", grams: "330" },
};
const evening: RepeatWhen = { days: [1, 3, 5], at: { part: "evening" } };

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
let id: string;
const { item, rows } = repeatBed(() => ({ db, a, food: id }));
const saved = (name = "Panino", o = a) => createEstimateRecipe(db, o, name, PANINO);

beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  const user = async (name: string) =>
    ownerFromVerifiedSession(await createTestUser(t.db, name + "@example.test"));
  [a, b] = [await user("a"), await user("b")];
  id = await saved();
});
afterEach(() => close());

const log = async (
  thing: string,
  day: IsoDate = TODAY,
  minute = 480,
  amount?: number,
  o = a,
) => {
  const choices = await readFoodChoices(db, o, day);
  const recipes = await readRecipeChoices(db, o, day, choices);
  const r = await logThing(
    db,
    o,
    { key: "item:" + thing, day, minute, ...(amount ? { amount } : {}) },
    { clock, now: NOW, today: TODAY, choices, recipes },
  );
  if (!r.ok) throw new Error(r.refused);
  return r.id;
};
const repeat = async (entry: string, when = at8, o = a) => {
  const r = await repeatEntry(db, o, { id: entry, when, amounts: false, ...p });
  if (!r.ok) throw new Error(r.refused);
  return r.blockId;
};
const turn = async (to: "food" | "recipe", thing = id) =>
  expect(await turnFood(db, a, thing, to)).toEqual({ ok: true });
/** The days its repeats fill, with the hour of each. */
const fills = async (thing = id) => {
  const known = { clock, timing: { pastPlanned: "done" } } as never;
  const span = { from: on(1), to: on(8) };
  const got = await readThingDays(db, a, thing, span, { today: TODAY, known });
  return got!.days.flatMap((d) =>
    d.fills.map((f) => [d.day, f.blockId, f.minute, f.part]),
  );
};
/** What a day to come holds once it is written, without the ids; the micros and the kinds, on the line
 *  or read from the food, are in their own two. */
const written = async (day: IsoDate) => {
  await writeDayPlan(db, a, day, clock);
  return (await dayNumbers(db, a, day)).map(({ micros, kinds, totals }) => ({
    ...{ micros, kinds },
    totals: Object.fromEntries(
      [...ESTIMATE_FIELDS, "cents"].flatMap((f) => (f in totals ? [[f, totals[f]]] : [])),
    ),
  }));
};
/** The user's rows; a blocco's `defaults` whatever the order of its keys. */
const rowsNow = async (o = a) => {
  const all = await ownerTables(db, o);
  const plain = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(plain)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v)
              .sort(([x], [y]) => (x < y ? -1 : 1))
              .map(([k, x]) => [k, plain(x)]),
          )
        : v;
  for (const [table, list] of Object.entries(all))
    all[table] = list
      .map((r) => {
        const row = JSON.parse(r) as Record<string, unknown>;
        delete row["updatedAt"];
        if (row["field"] === "defaults") row["text"] = JSON.parse(String(row["text"]));
        return JSON.stringify(plain(row));
      })
      .sort();
  return all;
};
/** Only what the plan holds: the values a turned food says (its dose, its unit) stay on it. */
const plan = async () => {
  const blocks = new Set(
    (
      await db.select().from(s.catalogItems).where(eq(s.catalogItems.catalog, "block"))
    ).map((x) => x.id),
  );
  const all = await rowsNow();
  return ["catalog_parts", "catalog_values", "cycle_step_items"].map((t) =>
    all[t]!.filter((r) => {
      const row = JSON.parse(r) as { itemId: string; stepId?: string };
      return row.stepId !== undefined || blocks.has(row.itemId);
    }),
  );
};
const block = async (
  name: string,
  parts: [string, string | null][],
  recurrence = '{"type":"daily"}',
) => {
  const its = await item("block", name);
  await db.insert(s.catalogParts).values(
    parts.map(([partItemId, quantity], position) => ({
      ...{ userId: a.id, itemId: its, partItemId, quantity, position },
    })),
  );
  await db
    .insert(s.catalogValues)
    .values(
      Object.entries({ area: "Cibo", recurrence, when: "time", at: "13:00" }).map(
        ([field, text]) => ({ userId: a.id, itemId: its, field, text }),
      ),
    );
  return its;
};
const step = async (itemId: string) => {
  const cycle = await item("cycle", "Settimana");
  await db
    .insert(s.catalogValues)
    .values({ userId: a.id, itemId: cycle, field: "start", text: TODAY });
  const [row] = await db
    .insert(s.cycleSteps)
    .values({ userId: a.id, cycleId: cycle, position: 0, label: "Lun" })
    .returning({ id: s.cycleSteps.id });
  await db
    .insert(s.cycleStepItems)
    .values({ userId: a.id, stepId: row!.id, position: 0, itemId });
};

/** What is repeated, as a screen makes it; it answers a pasto that holds the thing, when one does. */
const CASES: Record<string, () => Promise<unknown>> = {
  "an entry of it": async () => repeat(await log(id)),
  "an entry × 2": async () => repeat(await log(id, TODAY, 480, 2)),
  "an entry with numbers of its own": async () => {
    const e = await log(id);
    await setEstimateNum(db, a, e, "kcal", 700);
    await setEstimateNum(db, a, e, "vitC", 90);
    return repeat(e);
  },
  "two repeats of it": async () => {
    await repeat(await log(id));
    return repeat(await log(id, on(-1), 1200), evening);
  },
  "a pasto that holds it × 1,5": async () => {
    const rice = await item("food", "Riso");
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: rice, field: "kcal", num: "350" });
    const meal = await createRecipe(db, a, "Riso e panino", []);
    await setRecipeFood(db, a, meal, rice, 100);
    await addParent(db, a, meal, id);
    await setParentK(db, a, meal, id, 1.5);
    await repeat(await log(meal));
    return { meal };
  },
};

it.each(Object.keys(CASES))(
  "%s: the same days, hour and numbers after the turn, and the same rows there and back",
  async (name) => {
    const its = (await CASES[name]!()) as { meal?: string };
    const shown = its.meal ?? id;
    const [eaten, days, first] = [
      await dayNumbers(db, a, TODAY),
      await fills(shown),
      await written(on(2)),
    ];
    expect(days.length).toBeGreaterThan(0);
    expect(first.length).toBeGreaterThan(0);
    const planned = await dayNumbers(db, a, on(2));
    const before = await plan();

    await turn("food");
    // the day written is not filled again, and no other lost its row
    const left = days.filter(([day]) => day !== on(2));
    expect((await fills(shown)).filter(([day]) => day !== on(2))).toEqual(left);
    expect(await dayNumbers(db, a, TODAY)).toEqual(eaten);
    expect(await dayNumbers(db, a, on(2))).toEqual(planned);
    expect(await writeDayPlan(db, a, on(2), clock)).toBe(0);
    expect(await written(on(9))).toEqual(first);

    await turn("recipe");
    expect(await plan()).toEqual(before);
    expect(await dayNumbers(db, a, TODAY)).toEqual(eaten);
    expect(await dayNumbers(db, a, on(2))).toEqual(planned);
    expect(await written(on(16))).toEqual(first);
  },
);

it("a food repeated from a day it was one: turned back, the same days and numbers, done by one eaten by hand", async () => {
  await turn("food");
  await repeat(await log(id, TODAY, 480, 100));
  const [days, first] = [await fills(), await written(on(1))];
  await turn("recipe");
  expect((await fills()).length).toBe(days.length - 1);
  expect(await written(on(2))).toEqual(first);
  await log(id, on(3));
  expect(await writeDayPlan(db, a, on(3), clock)).toBe(0);
  await turn("food");
  expect(await written(on(4))).toEqual(first);
});

it("its numbers corrected as an ingrediente: the repeat follows them, and goes back with them", async () => {
  await repeat(await log(id));
  await turn("food");
  await db
    .update(s.catalogValues)
    .set({ num: "200" })
    .where(and(eq(s.catalogValues.itemId, id), eq(s.catalogValues.field, "kcal")));
  expect((await written(on(1)))[0]!.totals["kcal"]).toBe(660);
  await turn("recipe");
  expect((await written(on(2)))[0]!.totals["kcal"]).toBe(660);
});

it.each(["food", "recipe"] as const)(
  "after it is a %s: one eaten by hand does it, it is ticked, skipped, changed and stopped",
  async (to) => {
    const its = await repeat(await log(id));
    await turn("food");
    if (to === "recipe") await turn("recipe");
    await log(id, on(1), 480);
    expect(await writeDayPlan(db, a, on(1), clock)).toBe(0);
    const later = { ...p, today: on(2), at: new Date(NOW.getTime() + 2 * 86_400_000) };
    const day = { ...later, blockId: its };
    expect(
      await onRepeatDay(db, a, { ...day, day: on(2), act: { do: "done" } }),
    ).toMatchObject({ ok: true });
    expect((await rows(on(2))).map((r) => r.status)).toEqual(["done"]);
    expect(await skipDay(db, a, { ...day, day: on(3) })).toMatchObject({ ok: true });
    expect(await writeDayPlan(db, a, on(3), clock)).toBe(0);
    expect(
      await changeRepeatOf(db, a, {
        ...day,
        when: { days: EVERY_DAY, at: { minute: 600 } },
      }),
    ).toMatchObject({ ok: true });
    expect((await fills()).map((f) => f[2])).toContain(600);
    expect(await stopRepeatOf(db, a, day)).toMatchObject({ ok: true });
    expect(await fills()).toEqual([]);
  },
);

it("planned already and turned: still one, ticked with its numbers", async () => {
  await repeat(await log(id, on(-1)));
  const first = await written(on(1));
  await turn("food");
  expect(await written(on(1))).toEqual(first);
  const [row] = await rows(on(1));
  await setEntryStatus(db, a, row!.id, "done");
  expect(await written(on(1))).toEqual(first);
});

it("a stopped repeat and one binned turn too: given back, right", async () => {
  const its = await repeat(await log(id));
  const [days, first] = [await fills(), await written(on(9))];
  await act(db, a, "archive", "block", its, {});
  await turn("food");
  expect(await fills()).toEqual([]);
  expect(await act(db, a, "restore", "block", its, {})).toMatchObject({ ok: true });
  expect(await fills()).toEqual(days);
  expect(await written(on(10))).toEqual(first);
});

it("the pasto itself in a blocco, × 2 or none said: the same day and hour, its grams, and back", async () => {
  await block("Pranzo", [[id, "2"]]);
  await block("Cena", [[id, null]]);
  const [days, before] = [await fills(), await plan()];
  expect(days.length).toBe(16);
  await turn("food");
  expect(await fills()).toEqual(days);
  expect((await written(on(1))).map((x) => x.totals["kcal"]).sort()).toEqual([1240, 620]);
  await turn("recipe");
  expect(await plan()).toEqual(before);
});

it("in a ciclo: its step keeps its blocco, on the same days", async () => {
  await step(await block("Nel ciclo", [[id, "2"]], IN_CYCLE));
  const steps = async () =>
    [...(await readDayPlans(db, a, TODAY, on(3), TODAY))].map(([d, x]) => [d, x.cycles]);
  const [days, dayPlans, before] = [await fills(), await steps(), await plan()];
  expect(days.length).toBeGreaterThan(0);
  await turn("food");
  expect(await fills()).toEqual(days);
  expect(await steps()).toEqual(dayPlans);
  await turn("recipe");
  expect(await plan()).toEqual(before);
});

it("refused, by name, nothing written: one of several in turn, a step that names it alone", async () => {
  const other = await saved("Toast");
  await block("A turno", [
    [id, "1"],
    [other, "1"],
  ]);
  await step(other);
  const before = await rowsNow();
  expect(await turnFood(db, a, id, "food")).toEqual({
    ...{ ok: false, refused: "held", name: "A turno" },
  });
  await db.delete(s.catalogParts).where(eq(s.catalogParts.partItemId, id));
  await db.delete(s.catalogParts).where(eq(s.catalogParts.partItemId, other));
  expect(await turnFood(db, a, other, "food")).toEqual({
    ...{ ok: false, refused: "held", name: "Settimana" },
  });
  expect((await rowsNow())["cycle_step_items"]).toEqual(before["cycle_step_items"]);
});

it("back to a pasto, refused where its blocco would lose something: a preparation, an amount no k says", async () => {
  const its = await block("Pranzo", [[id, "2"]]);
  await turn("food");
  const part = eq(s.catalogParts.itemId, its);
  const [held] = await db.select().from(s.catalogParts).where(part);
  const { defaults } = held!;
  const refused = async (why: object) => {
    const before = await rowsNow();
    expect(await turnFood(db, a, id, "recipe")).toEqual({
      ...{ ok: false, name: "Pranzo" },
      ...why,
    });
    expect(await rowsNow()).toEqual(before);
  };
  await db
    .update(s.catalogParts)
    .set({ defaults: { ...defaults, [PRESET_FIELD]: ["lessato"] } })
    .where(part);
  await refused({ refused: "preps" });
  await db.update(s.catalogParts).set({ defaults }).where(part);
  await db
    .update(s.catalogValues)
    .set({ num: "317" })
    .where(and(eq(s.catalogValues.itemId, id), eq(s.catalogValues.field, "grams")));
  await refused({ refused: "amount" });
});

it("another person's repeat of theirs never moves", async () => {
  const theirs = await saved("Panino", b);
  await repeat(await log(theirs, TODAY, 480, undefined, b), at8, b);
  await repeat(await log(id));
  const before = await rowsNow(b);
  await turn("food");
  await turn("recipe");
  expect(await rowsNow(b)).toEqual(before);
  expect(await turnFood(db, a, theirs, "food")).toEqual({ ok: false, refused: "gone" });
});

it("one «Annulla» puts back every row, on random runs with things repeated (PAT-21)", async () => {
  const toast = await saved("Toast");
  await turn("food", toast);
  const things = [id, toast];
  for (const x of things) {
    await repeat(await log(x));
    await repeat(await log(x, on(-1), 1200, x === id ? 2 : 100), evening);
  }
  await block("Pranzo", [[id, "2"]]);
  for (const k of [1, 2]) await writeDayPlan(db, a, on(k), clock);
  const verb = turnFoodVerb as unknown as Verb<unknown, unknown>;
  const r = seeded(20261231);
  const input = () => ({
    id: r.next() < 0.05 ? strayId(r) : r.pick(things),
    to: r.pick(["food", "recipe"]),
  });
  await undoLoop({ db, a, b }, [verb], verb, r, input);
  // and the plain one, seen to write
  const before = await ownerTables(db, a);
  const [{ catalog }] = (await db
    .select({ catalog: s.catalogItems.catalog })
    .from(s.catalogItems)
    .where(eq(s.catalogItems.id, id))) as [{ catalog: string }];
  const done = await run(db, a, turnFoodVerb, {
    id,
    to: catalog === "food" ? "recipe" : "food",
  });
  if (!done.ok) throw new Error(done.refused);
  expect(await ownerTables(db, a)).not.toEqual(before);
  await revert(db, a, done.changes);
  expect(await ownerTables(db, a)).toEqual(before);
  // 60 runs over a full bed: past 30 s on CI, as the other undo loops
}, 120_000);
