// What `putAndRepeat` reads of its thing (W-280 (5)): one statement whatever the thing is, and the very
// tap the readers one by one give, a marca's pack and price, preps, a stima with a ricetta under it.
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import { onUsualBrand } from "../food/usual-brand";
import { ownerFromVerifiedSession } from "../identity/owner";
import { foodTap } from "../things/log";
import { seeded, strayId } from "../verbs/property";
import { Writer } from "../verbs/writer";
import { readTapped } from "./planned-reads";
import { putAndRepeat } from "./repeat-day";
import { at8, on, p, repeatBed, TODAY } from "./test-repeat";

it("one statement a thing, a run's esercizio and a stima with ricette apart: the same tap", async () => {
  const t = await createTestDb({ reads: "plain" });
  let sent = 0;
  const logger = { logQuery: () => void (sent += 1) };
  const db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
  const user = async (name: string) =>
    ownerFromVerifiedSession(await createTestUser(db as never, name + "@example.test"));
  const [a, b] = [await user("a"), await user("b")];
  const own = { userId: a.id };
  const { item, routine } = repeatBed(() => ({ db, a, food: "" }));
  const child = async (catalog: string, name: string, parentId: string) => {
    const row = { ...own, catalog, name, parentId };
    const [x] = await db.insert(s.catalogItems).values(row).returning();
    return x!.id;
  };
  const say = (itemId: string, field: string, v: string | number | true) =>
    db.insert(s.catalogValues).values({
      ...{ ...own, itemId, field },
      ...(v === true
        ? { bool: v }
        : typeof v === "number"
          ? { num: String(v) }
          : { text: v }),
    });
  const hold = (itemId: string, partItemId: string, defaults = {}) =>
    db.insert(s.catalogParts).values({
      ...{ ...own, itemId, position: 0, partItemId, defaults },
      ...{ quantity: "60", unit: "g" },
    });

  const oats = await item("food", "Avena");
  await say(oats, "kcal", 370);
  await say(oats, "group", "grains_whole");
  const brand = await child("product", "Una", oats);
  await say(brand, "kcal", 360);
  const pack = await child("format", "500 g", brand);
  await say(pack, "size", 500);
  const paid = { ...own, formatId: pack, shop: "x", day: TODAY, cents: 250 };
  await db
    .insert(s.priceObservations)
    .values({ ...paid, packageQty: "500", unit: "g", source: "manual" });
  const meal = await item("recipe", "Porridge");
  await hold(meal, oats, { stati: ["lessato"] });
  // a stima whose own ricetta has a name, with another of oats under it
  const guess = await item("recipe", "Fuori");
  await say(guess, "estimate", true);
  await say(guess, "kcal", 650);
  await say(guess, "way", "Al bar");
  await hold(await child("recipe_way", "In casa", guess), oats);
  await db.insert(s.catalogItems).values({ ...own, catalog: "exercise", name: "Corsa" });
  const run = await item("route", "Giro");
  await say(run, "mode", "run");

  const empty = await item("routine", "Vuota");
  const things: [string, string, number][] = [
    ["food", oats, 1],
    ["pasto", meal, 1],
    ["stima with ricette", guess, 2],
    ["scheda", await routine(), 1],
    ["esercizio", await item("exercise", "Corda"), 1],
    ["percorso", await item("route", "Parco"), 1],
    ["run", run, 3],
    ["scheda with no esercizio", empty, 1],
    ["nothing", strayId(seeded(1)), 1],
  ];
  const taps: Record<string, unknown> = {};
  for (const [what, id, reads] of things) {
    sent = 0;
    const got = await readTapped(new Writer(db, a, { guess: true }), TODAY, id);
    expect([what, sent]).toEqual([what, reads]);
    const tap = foodTap(id, got.choices, got.recipes);
    const choices = await readFoodChoices(db, a, TODAY);
    const plain = foodTap(id, choices, await readRecipeChoices(db, a, TODAY, choices));
    expect(tap).toEqual(plain);
    if (!tap || typeof tap === "string") continue;
    const lines = await got.onBrand(tap.lines, got.choices, tap.stati);
    expect(lines).toEqual(
      await onUsualBrand(db, a, TODAY, tap.lines, choices, tap.stati),
    );
    taps[what] = lines.map((l) => [l.name, l.formatId, l.per100["cents"]]);
  }
  expect(taps).toMatchObject({
    food: [["Avena", pack, "50.00"]],
    pasto: [["Avena", pack, "50.00"]],
    "stima with ricette": [["Al bar", undefined, undefined]],
  });

  // the command: its thing, the day's plan, the entry, its repeat (3), what it answers (2), the change
  const put = (id: string, who = a) => {
    sent = 0;
    return putAndRepeat(db, who, { ...p, key: "item:" + id, day: on(1), when: at8 });
  };
  expect(await put(oats)).toMatchObject({ ok: true });
  expect(sent).toBe(9);
  for (const id of [empty, "no id", strayId(seeded(2))])
    expect(await put(id)).toEqual({ ok: false, refused: "cannot" });
  // another's thing is nothing
  expect(await put(meal, b)).toEqual({ ok: false, refused: "cannot" });
  await t.close();
});
