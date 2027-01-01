// Another ricetta picked on a voce (W-286 (3), Q-695 (a); PA-28, RI-14 of `food-cases.tsv`): its foods
// are those of that ricetta logged afresh, in place; what the user said of the voce stays; no other day
// moves; one «Annulla» puts back the foods as they were.
import { and, asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { DAYS, TODAY } from "../catalog/test-past";
import * as s from "../db/schema";
import { createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import { setEntryLineQuantity, setEntryNote, setEntryStatus } from "../entries";
import { readFoodChoices } from "../food/catalog";
import { createEstimateRecipe } from "../food/recipes";
import {
  ate,
  casesBed,
  db,
  hands,
  LABEL,
  makeDish,
  milk,
  nuts,
  o,
  read,
} from "../food/test-cases";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { writeDayPlan } from "../plans/write-day";
import { repeatEntry } from "../plans/repeat";
import { at8, clock } from "../plans/test-repeat";
import { act } from "../verbs";
import { ownerTables } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { revert } from "../verbs/writer";
import { logThing } from "./log";
import { pickWay } from "./pick-way";
import { itemKey } from "./things";

casesBed();

const NOW = instantAt(TODAY, 780, clock); // 13:00
let dish: string;
let rich: string;
beforeEach(async () => {
  dish = await makeDish("Porridge", [[milk, "200"]]);
  rich = await makeDish(
    "Con le noci",
    [
      [milk, "150"],
      [nuts, "20"],
    ],
    dish,
  );
});

const log = async (id: string, minute = 480, day = TODAY as IsoDate, amount?: number) => {
  const r = await logThing(
    db,
    o,
    { key: itemKey(id), day, minute, ...(amount ? { amount } : {}) },
    {
      ...{ clock, now: NOW, today: TODAY as IsoDate },
      choices: await readFoodChoices(db, o, TODAY),
      recipes: await read(),
    },
  );
  if (!r.ok) throw new Error(r.refused);
  return r.id;
};
const pick = (id: string, way: string, owner: Owner = o) =>
  pickWay(db, owner, id, way, TODAY as IsoDate);

const entryOf = async (id: string) =>
  (await db.select().from(s.entries).where(eq(s.entries.id, id)))[0]!;
const valuesOf = async (id: string) =>
  Object.fromEntries(
    (await db.select().from(s.entryValues).where(eq(s.entryValues.entryId, id))).map(
      (v) => [v.field, v.num ?? v.text ?? v.bool],
    ),
  );
/** What it is made of: its ricetta, how sure it is, each line with its snapshot, no id of its own. */
const made = async (id: string) => {
  const { itemId, confidence } = await entryOf(id);
  const lines = await db
    .select()
    .from(s.entryLines)
    .where(eq(s.entryLines.entryId, id))
    .orderBy(asc(s.entryLines.position));
  const out = [];
  for (const { id: lineId, entryId: _, ...l } of lines) {
    const rows = await db
      .select()
      .from(s.entryLineValues)
      .where(eq(s.entryLineValues.lineId, lineId));
    out.push([l, rows.map((v) => [v.field, v.num, v.source].join()).sort()]);
  }
  const { estimated, label } = await valuesOf(id);
  return { itemId, confidence, estimated, label, lines: out };
};
/** What the user said of it: its day, hour, state, note, porzioni, its repeat. */
const said = async (id: string) => {
  const { day, startAt, endAt, status, note, blockId, source, deletedAt } =
    await entryOf(id);
  const { servings } = await valuesOf(id);
  return { day, startAt, endAt, status, note, blockId, source, deletedAt, servings };
};

describe("another ricetta picked on a voce", () => {
  it("its lines are that ricetta's logged afresh, both ways, on the usual marca", async () => {
    const brand = await hands.item("product", "Lidl", { kcal: 62 }, milk);
    await hands.item("format", "500 g", { size: 500 }, brand);
    await ate(null, milk);
    const id = await log(dish);
    for (const way of [rich, dish]) {
      expect(await pick(id, way)).toBe(true);
      const got = await made(id);
      expect(got.itemId).toBe(way);
      expect(got.lines.length).toBe(way === rich ? 2 : 1);
      expect(got).toEqual(await made(await log(way, 600)));
      expect((got.lines[0]![0] as { productId: string }).productId).toBe(brand);
    }
  });

  it("the hour, the porzioni and the note stay", async () => {
    const id = await log(dish, 500, TODAY as IsoDate, 1.5);
    await setEntryNote(db, o, id, "con calma");
    const was = await said(id);
    expect(was).toMatchObject({ servings: "1.5000", note: "con calma", status: "done" });
    expect(await pick(id, rich)).toBe(true);
    expect(await said(id)).toEqual(was);
  });

  it("planned stays planned, done stays done whatever its hour, skipped stays skipped", async () => {
    // one planned at an hour gone by, one done before its hour, one skipped
    const [late, early, skipped] = [
      await log(dish, 1200),
      await log(dish),
      await log(dish),
    ];
    const at = (minute: number) => ({ startAt: instantAt(TODAY, minute, clock) });
    await db
      .update(s.entries)
      .set(at(60 * 9))
      .where(eq(s.entries.id, late));
    await db
      .update(s.entries)
      .set({ ...at(1380), day: "2099-01-01" })
      .where(eq(s.entries.id, early));
    await setEntryStatus(db, o, skipped, "skipped");
    for (const [id, status] of [
      [late, "planned"],
      [early, "done"],
      [skipped, "skipped"],
    ] as const) {
      const was = await said(id);
      expect(was.status).toBe(status);
      expect(await pick(id, rich)).toBe(true);
      expect(await said(id)).toEqual(was);
      expect((await entryOf(id)).itemId).toBe(rich);
    }
  });

  it("foods changed by hand come back with «Annulla», every row as it was", async () => {
    const id = await log(dish);
    const [l] = await db.select().from(s.entryLines).where(eq(s.entryLines.entryId, id));
    await setEntryLineQuantity(db, o, id, l!.id, 333);
    const before = await ownerTables(db, o);
    const { value, changes } = await recorded(() => pick(id, rich));
    expect(value).toBe(true);
    expect(await ownerTables(db, o)).not.toEqual(before);
    expect(await revert(db, o, changes)).toEqual({ ok: true });
    expect(await ownerTables(db, o)).toEqual(before);
  });

  it("no other day moves, nor another voce of the same day (ADR-0068)", async () => {
    // two marche that differ: their mean goes by use, and a pick is a use
    await hands.item("product", "Lidl", { vitC: 90 }, milk);
    const coop = await hands.item("product", "Coop", { vitC: 1 }, milk);
    await hands.eaten(DAYS[0]!, [{ food: milk, brand: coop, values: LABEL }], dish);
    await ate(dish);
    await ate(rich, nuts);
    const id = await log(dish);
    const beside = await log(rich, 700);
    const was = [await hands.shown(), await made(beside)];
    expect(await pick(id, rich)).toBe(true);
    expect([await hands.shown(), await made(beside)]).toEqual(was);
  });

  it("asked twice, written once", async () => {
    const id = await log(dish);
    expect(await pick(id, rich)).toBe(true);
    const once = await ownerTables(db, o);
    const again = await recorded(() => pick(id, rich));
    expect(again).toEqual({ value: true, changes: [] });
    expect(await ownerTables(db, o)).toEqual(once);
  });

  it("another person's voce, or ricetta, is refused: nothing written", async () => {
    const id = await log(dish);
    const other = ownerFromVerifiedSession(
      await createTestUser(db as never, "other@example.test"),
    );
    const before = await ownerTables(db, o);
    expect(await pick(id, rich, other)).toBe(false);
    const [theirs] = await db
      .insert(s.catalogItems)
      .values({ userId: other.id, catalog: "recipe", name: "Loro" })
      .returning({ id: s.catalogItems.id });
    expect(await pick(id, theirs!.id)).toBe(false);
    expect(await ownerTables(db, o)).toEqual(before);
  });

  it("only a ricetta of its own dish, still offered; a voce of no pasto has none", async () => {
    const id = await log(dish);
    const plain = await log(milk);
    const pasta = await makeDish("Pasta", [[nuts, "80"]]);
    const before = await ownerTables(db, o);
    for (const way of [pasta, milk, crypto.randomUUID()])
      expect(await pick(id, way)).toBe(false);
    expect(await pick(plain, rich)).toBe(false);
    expect(await ownerTables(db, o)).toEqual(before);
    expect((await act(db, o, "archive", "recipe_way", rich, {})).ok).toBe(true);
    expect(await pick(id, rich)).toBe(false);
    expect((await entryOf(id)).itemId).toBe(dish);
  });

  it("a ricetta typed by eye: said so, and no more once another is picked", async () => {
    const rough = await createEstimateRecipe(db, o, "Al bar", { kcal: "500" });
    await db
      .update(s.catalogItems)
      .set({ catalog: "recipe_way", parentId: dish })
      .where(eq(s.catalogItems.id, rough as string));
    const id = await log(dish);
    expect(await pick(id, rough as string)).toBe(true);
    expect(await made(id)).toEqual(await made(await log(rough as string, 600)));
    expect((await made(id)).estimated).toBe(true);
    // a name typed on it was that one's
    await db
      .insert(s.entryValues)
      .values({ userId: o.id, entryId: id, field: "label", text: "Al bar sotto" });
    expect(await pick(id, rich)).toBe(true);
    expect(await made(id)).toEqual(await made(await log(rich, 600)));
  });

  it("the row of a repeat: that day alone, still the repeat's (PL-44)", async () => {
    const first = await log(dish);
    const r = await repeatEntry(db, o, {
      ...{ id: first, when: at8, amounts: false },
      ...{ today: TODAY as IsoDate, clock, at: NOW },
    });
    expect(r.ok).toBe(true);
    const [next, after] = ["2026-12-21", "2026-12-22"] as [IsoDate, IsoDate];
    await writeDayPlan(db, o, next, clock);
    const on = (day: string) =>
      db
        .select()
        .from(s.entries)
        .where(and(eq(s.entries.userId, o.id), eq(s.entries.day, day)));
    const [row] = await on(next);
    const was = await said(row!.id);
    expect(await pick(row!.id, rich)).toBe(true);
    expect(await said(row!.id)).toEqual(was);
    await writeDayPlan(db, o, next, clock);
    await writeDayPlan(db, o, after, clock);
    expect((await on(next)).map((e) => e.itemId)).toEqual([rich]);
    expect((await on(after)).map((e) => e.itemId)).toEqual([dish]);
  });

  it("one put by hand over a repeat stands for it still, its foods another's (PL-44)", async () => {
    const first = await log(dish);
    await repeatEntry(db, o, {
      ...{ id: first, when: at8, amounts: false },
      ...{ today: TODAY as IsoDate, clock, at: NOW },
    });
    const next = "2026-12-21" as IsoDate;
    const byHand = await log(dish, 480, next);
    expect(await pick(byHand, rich)).toBe(true);
    await writeDayPlan(db, o, next, clock);
    const rows = await db.select().from(s.entries).where(eq(s.entries.day, next));
    expect(rows.map((e) => e.id)).toEqual([byHand]);
  });
});
