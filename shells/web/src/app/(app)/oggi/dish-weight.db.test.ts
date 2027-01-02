// A ricetta's cooked weight, typed, logged and weighed again (W-159, Q-699 (a), FD-74): half of it on the
// plate, its kcal and its water by hand, the server's and the device's the same, and no voce that moves.
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Asks } from "@lifeos/app/device/asks";
import { waterView } from "@lifeos/app/day/water";
import { saveSettings } from "@lifeos/core/account/settings";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { loadDays } from "@lifeos/core/day";
import { foodIds } from "@lifeos/core/day/food-ids";
import { readClock } from "@lifeos/core/day/read";
import { dayMinute } from "@lifeos/core/day/timeline";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import { readEntry, setEntryServings } from "@lifeos/core/entries";
import {
  readFoodChoices,
  readFoodEstimates,
  readRecipeChoices,
} from "@lifeos/core/food/catalog";
import { plateOf } from "@lifeos/core/food/dish-weight";
import { lineTotals } from "@lifeos/core/food/totals";
import { foodWater } from "@lifeos/core/food/water";
import { weighDish } from "@lifeos/core/food/weigh-dish";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { logThing } from "@lifeos/core/things/log";
import { pickWay } from "@lifeos/core/things/pick-way";
import { setBlockWhat } from "@lifeos/core/plans/blocks";
import { repeatEntry } from "@lifeos/core/plans/repeat";
import { writeDayPlan } from "@lifeos/core/plans/write-day";
import { act } from "@lifeos/core/verbs";
import { ownerTables } from "@lifeos/core/verbs/property";
import { recorded } from "@lifeos/core/verbs/undo";
import { revert } from "@lifeos/core/verbs/writer";
import { WATER_SAY } from "@/features/day/score";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-12-02";
const NOW = new Date("2026-12-02T12:00:00Z");
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let stew: string;
let way: string;

const item = async (
  catalog: string,
  name: string,
  values: Record<string, string | number> = {},
  parentId: string | null = null,
) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id });
  for (const [field, v] of Object.entries(values))
    await db.insert(s.catalogValues).values({
      ...{ userId: a.id, itemId: r!.id, field },
      ...(typeof v === "number" ? { num: String(v) } : { text: v }),
    });
  return r!.id;
};
const holds = (itemId: string, of: [string, number, Record<string, unknown>?][]) =>
  db.insert(s.catalogParts).values(
    of.map(([partItemId, n, defaults = {}], position) => ({
      ...{ userId: a.id, itemId, position, partItemId, quantity: String(n), defaults },
    })),
  );

beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "stew@example.test"));
  await saveSettings(db, a, {
    ...{ birthYear: null, heightCm: null, timeZone: clock.timeZone },
    ...{ sex: "male", boundaryMin: clock.boundaryMin },
  });
  const label = { protein: 5, carbs: 10, fat: 2, fibre: 1 };
  const potato = await item("food", "Patate", {
    ...{ ...label, kcal: 80, water: 80, group: "tubers" },
  });
  const meat = await item("food", "Manzo", {
    ...{ ...label, kcal: 150, water: 70, group: "meat" },
  });
  stew = await item("recipe", "Spezzatino");
  // the potatoes are fried first: 36 % of their weight, were the dish not weighed
  await holds(stew, [
    [potato, 600, { stati: ["inPadella"] }],
    [meat, 400],
  ]);
  way = await item("recipe_way", "Doppia carne", {}, stew);
  await holds(way, [[meat, 800]]);
});
afterEach(() => close());

const weigh = (grams: number, id = stew) => weighDish(db, a, { id, grams, today: TODAY });
const log = async () => {
  const choices = await readFoodChoices(db, a, TODAY);
  const got = await logThing(
    db,
    a,
    { key: "item:" + stew, day: TODAY, minute: 600 },
    {
      ...{ clock, now: NOW, today: TODAY, choices },
      recipes: await readRecipeChoices(db, a, TODAY, choices),
    },
  );
  if (!got.ok) throw new Error(got.refused);
  return got.id;
};
const weightsOf = async (id: string) => {
  const v = (await readEntry(db, a, id))!.values;
  return [v["cookedGrams"], v["cookedFrom"]].map((x) => (x == null ? null : Number(x)));
};

/** What the server's page reads of the day, and what the phone's worker does. */
const seen = async () => {
  const known = await readClock(db, a);
  const days = await loadDays(db, a, TODAY, TODAY, known);
  const items = days.flatMap((d) => [...d.timed, ...d.untimed]);
  const week = await readWaterWeek(db, a, TODAY, { known });
  const foods = await readFoodEstimates(db, a, week.days.flatMap(foodIds), []);
  const server = waterView(
    week.days,
    {
      ...{ date: TODAY, clock: week.clock, nights: week.nights, sex: week.sex },
      ...{ now: dayMinute(NOW, TODAY, week.clock), weights: week.weights, foods },
    },
    WATER_SAY,
  );
  const asks = new Asks(
    db,
    () => a,
    () => {},
  );
  const got = await asks.answer({
    ...{ do: "read" as const, day: TODAY, now: NOW.toISOString(), say: WATER_SAY },
  });
  return {
    grams: foodWater(items, foods).litres * 1000,
    kcal: items.reduce(
      (n, i) =>
        n + Number(lineTotals(i.lines, i.values["servings"] as string)["kcal"] ?? 0),
      0,
    ),
    server,
    device: (got as { view: unknown }).view,
  };
};

describe("a ricetta weighed cooked, on the day (W-159)", () => {
  it("half of it: half its kcal and half the water left; the phone says the same", async () => {
    expect(await weigh(800)).toBeNull();
    const id = await log();
    const plate = plateOf((await readEntry(db, a, id))!);
    expect(plate).toBe(800);
    // 400 g on the plate
    await setEntryServings(db, a, id, String(400 / plate!));
    const got = await seen();
    // 600 × 0.8 + 400 × 1.5 = 1080 kcal
    expect(got.kcal).toBeCloseTo(540, 6);
    // 480 + 280 of water, 200 g went: 560 in the dish
    expect(got.grams).toBeCloseTo(280, 6);
    expect(got.device).toBeTruthy();
    expect(got.device).toEqual(got.server);
  });

  it("weighed again, or for the first time, no voce moves; «Annulla» leaves every table equal", async () => {
    const plain = await log();
    await weigh(800);
    const id = await log();
    const [before, rows] = [await seen(), await ownerTables(db, a)];
    const { changes } = await recorded(() => weigh(600));
    expect(await weightsOf(id)).toEqual([800, 1000]);
    expect(await weightsOf(plain)).toEqual([null, null]);
    expect(await seen()).toEqual(before);
    expect(await revert(db, a, changes)).toEqual({ ok: true });
    expect(await ownerTables(db, a)).toEqual(rows);
  });

  it("another of its ricette picked brings its own weight, or none", async () => {
    await weigh(800);
    const id = await log();
    expect(await pickWay(db, a, id, way, TODAY)).toBe(true);
    expect(await weightsOf(id)).toEqual([null, null]);
    await weigh(700, way);
    await pickWay(db, a, id, stew, TODAY);
    await pickWay(db, a, id, way, TODAY);
    expect(await weightsOf(id)).toEqual([700, 800]);
  });

  it("the Piano writes a ricetta at its weight now, a repeat at its own voce's", async () => {
    await weigh(800);
    const id = await log();
    const on = { today: TODAY, clock, at: NOW };
    const when = { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 600 } };
    expect(await repeatEntry(db, a, { id, when, amounts: true, ...on })).toMatchObject({
      ok: true,
    });
    await weigh(700);
    const made = await act(db, a, "create", "block", null, {
      name: "Cena",
      values: { area: "Oggi", recurrence: '{"type":"daily"}', when: "time", at: "20:00" },
    });
    if (!made.ok) throw new Error(made.refused);
    await setBlockWhat(db, a, made.id, { items: [{ id: stew, quantity: 1 }] });
    const day = "2026-12-03";
    expect(await writeDayPlan(db, a, day, clock)).toBe(2);
    const planned = await db.select().from(s.entries).where(eq(s.entries.day, day));
    const weights = await Promise.all(planned.map((e) => weightsOf(e.id)));
    expect(weights.sort()).toEqual([
      [700, 1000],
      [800, 1000],
    ]);
  });

  it("grams are kept to the gram: 301 of 980 come back 301", async () => {
    await weigh(980);
    const id = await log();
    await setEntryServings(db, a, id, (301 / 980).toFixed(4));
    const e = (await readEntry(db, a, id))!;
    expect(Math.round(Number(e.values["servings"]) * plateOf(e)!)).toBe(301);
  });

  it("no weight its foods cannot come to, none above 50 kg, none for what has no foods", async () => {
    for (const grams of [0, -5, 60, 50_001]) expect(await weigh(grams)).toBe("weight");
    expect(await weigh(500, await item("recipe", "Vuoto"))).toBe("empty");
    expect(await weigh(500, crypto.randomUUID())).toBe("gone");
    const kept = s.catalogValues;
    expect(await db.select().from(kept).where(eq(kept.itemId, stew))).toEqual([]);
  });
});
