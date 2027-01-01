// What a verb reads to write a day's row (W-280 (5); `scripts/floors.json`, `skipRepeat`): one
// statement for a repeat of foods, of a pasto, of a scheda, of a percorso, and the very rows the
// reads one by one give, on brands, packs, prices of one day, preps, a pasto in a pasto, a stima,
// a food in the archive.
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import { run } from "../verbs/door";
import { Writer } from "../verbs/writer";
import { readPlanDayOnce } from "./plan-day-once";
import { skipDayVerb } from "./repeat-day";
import { clock, on, p, repeatBed } from "./test-repeat";
import { plannedRows } from "./write-day";

it("one statement for each thing, a run's esercizio apart: the rows as read one by one", async () => {
  const t = await createTestDb({ reads: "plain" });
  let sent = 0;
  const logger = { logQuery: () => void (sent += 1) };
  const db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
  const a = ownerFromVerifiedSession(await createTestUser(db as never, "a@example.test"));
  const own = { userId: a.id };
  const { item: named, put, routine } = repeatBed(() => ({ db, a, food: "" }));
  const item = async (
    catalog: string,
    name: string,
    values: Record<string, string | number> = {},
    more: Partial<typeof s.catalogItems.$inferInsert> = {},
  ) => {
    const [x] = await db
      .insert(s.catalogItems)
      .values({ ...own, catalog, name, ...more })
      .returning({ id: s.catalogItems.id });
    const its = Object.entries(values).map(([field, v]) => ({
      ...{ ...own, itemId: x!.id, field },
      ...(typeof v === "number" ? { num: String(v) } : { text: v }),
    }));
    if (its.length) await db.insert(s.catalogValues).values(its);
    return x!.id;
  };
  const hold = (itemId: string, position: number, partItemId: string, defaults = {}) =>
    db.insert(s.catalogParts).values({
      ...{ ...own, itemId, position, partItemId, defaults },
      ...{ quantity: "60", unit: "g" },
    });

  const oats = await item("food", "Avena", { kcal: 370, group: "grains_whole" });
  const brands = [
    await item("product", "Una", { kcal: 360 }, { parentId: oats }),
    await item("product", "Altra", { kcal: 380 }, { parentId: oats }),
  ];
  const packs = [
    await item("format", "500 g", { size: 500 }, { parentId: brands[1]! }),
    await item("format", "1 kg", { size: 1000, kcal: 375 }, { parentId: brands[1]! }),
  ];
  const dear = { ...own, formatId: packs[1]!, shop: "x", day: on(-1), unit: "g" };
  const paid = { ...dear, packageQty: "1000", source: "manual" as const };
  await db.insert(s.priceObservations).values([
    { ...paid, cents: 100, createdAt: new Date("2026-11-10T08:00:00Z") },
    { ...paid, cents: 250, createdAt: new Date("2026-11-10T09:00:00Z") },
  ]);
  const eaten = await put(on(-1), "done", oats);
  await db.insert(s.entryLines).values({
    ...{ ...own, entryId: eaten, position: 1, itemId: oats, productId: brands[1]! },
    ...{ formatId: packs[1]!, name: "Avena", quantity: "40", unit: "g" },
  });
  const gone = await item("food", "Latte", { kcal: 50 }, { archivedAt: p.at });
  // another food, in no repeat: not read, and nothing of it is missed
  await item("food", "Pane", { kcal: 250 });

  const inside = await item("recipe", "Crema");
  await hold(inside, 0, oats, { stati: ["lessato"] });
  await hold(inside, 1, gone);
  const dish = await item("recipe", "Porridge");
  await hold(dish, 0, inside);
  const guess = await item("recipe", "Fuori", { kcal: 650 });
  const mark = { ...own, itemId: guess, field: "estimate", bool: true };
  await db.insert(s.catalogValues).values(mark);
  await hold(dish, 1, guess);
  await named("exercise", "Corsa");

  const walk = { mode: "walk", distanceKm: 1.4, durationMin: 20 };
  const said = { name: "Avena", per100: { kcal: "1" } };
  const things: [string, number, string, object, Record<string, string>?][] = [
    ["foods", 1, oats, { ...said, stati: ["lessato"] }, { kind: "meal" }],
    ["food in the archive", 1, gone, said, { kind: "meal" }],
    ["pasto", 1, dish, {}],
    ["scheda", 1, await routine(), {}],
    ["percorso", 1, await item("route", "Casa", walk), {}],
    ["run", 3, await item("route", "Giro", { ...walk, mode: "run" }), {}],
  ];
  const repeats: Record<string, string> = {};
  for (const [what, , id, defaults, more] of things) {
    const when = { when: "time", at: "08:00", from: on(0), area: "Cibo", ...more };
    const recurrence = JSON.stringify({ type: "daily" });
    repeats[what] = await item("block", what, { ...when, recurrence });
    await hold(repeats[what]!, 0, id, defaults);
    // beside one that is not: a repeat of archived things alone is stopped (W-286)
    if (id === gone) await hold(repeats[what]!, 1, oats, said);
  }

  const day = on(1);
  const { held, input, known } = await readPlanDayOnce(
    new Writer(db, a, { guess: true }),
    day,
    clock,
  );
  const rows = async (how: Parameters<typeof plannedRows>[6]) => {
    sent = 0;
    const got = await plannedRows(db, a, day, clock, held, input, how);
    return { got, sent };
  };
  const lines: Record<string, unknown> = {};
  for (const [what, reads] of things) {
    const only = repeats[what]!;
    const once = await rows({ only, known });
    expect([what, once.sent, once.got.length]).toEqual([what, reads, 1]);
    expect(once.got).toEqual((await rows({ only })).got);
    lines[what] = once.got[0]!.e.lines?.map((l) => [l.formatId, l.per100["cents"]]);
  }
  // on the pack most used, at the price written last; the archived food as it was, a stima as it is
  const usual = [packs[1], "25.00"];
  expect(lines).toMatchObject({
    foods: [usual],
    "food in the archive": [[null, undefined], usual],
    pasto: [usual, [undefined, undefined], [undefined, undefined]],
  });
  // all of the day's in one, but for the run's esercizio (2)
  const all = await rows({ known });
  expect([all.sent, all.got.length]).toEqual([3, things.length]);
  expect(all.got).toEqual((await rows({})).got);

  // the whole command: the lock, the day's plan, what is counted above, the row whole with the change;
  // a line with no food (the pasto's stima) asks where its numbers come from; the run's esercizio is
  // not held, so the change goes after the row
  for (const [what, reads] of things) {
    sent = 0;
    const got = await run(db, a, skipDayVerb, { ...p, blockId: repeats[what]!, day });
    const writes = what === "pasto" || what === "run" ? 4 : 3;
    expect([what, got.ok && got.value.ok, sent]).toEqual([what, true, writes + reads]);
  }
  await t.close();
});
