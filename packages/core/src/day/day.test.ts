import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { V2File } from "../account/export-file";
import { loadFile } from "../account/load-file";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { addDays } from "../engines/time";
import { loadDay, loadDays, readDays } from "./index";
import { dayMinute } from "./timeline";

/** v1's fixture with this test's post-workout meal, converted once before v1's converter left (Q-530 (a)). */
const fixture = (): V2File =>
  JSON.parse(
    readFileSync(
      new URL("../account/fixtures/everything-post-workout.json", import.meta.url),
      "utf8",
    ),
  ) as V2File;

const DAY = "2026-10-10";
const SESSION = "ef0a1dbe-7213-41fb-bd61-4b89f8ea3e71";
const BREAKFAST = "8735d0b0-1bc3-4f2d-a7af-7b27cd755b8e";
const UNTIMED_MEAL = "03d16a4d-4386-4fdd-8921-ce4cf3596ac2";

describe("one logical day (V-01)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const add = (owner: Owner, row: Partial<typeof s.entries.$inferInsert>) =>
    db
      .insert(s.entries)
      .values({ userId: owner.id, kind: "meal", day: DAY, status: "done", ...row })
      .returning({ id: s.entries.id })
      .then((r) => r[0]!.id);

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    // v1's post-workout moment (in v2 the role comes from the time, 19:30 in Rome): in the file.
    await loadFile(db as never, fixture(), a.id);
  });
  afterAll(() => close());

  it("reads a range as each of its days alone", async () => {
    const days = await loadDays(db, a, addDays(DAY, -1), addDays(DAY, 1));
    expect(days.map((d) => d.day)).toEqual([addDays(DAY, -1), DAY, addDays(DAY, 1)]);
    expect(days[1]).toEqual(await loadDay(db, a, DAY));
    expect((await loadDays(db, b, DAY, DAY))[0]!.timed).toEqual([]);
  });

  it("a range keeps a spesa and a pasto each on its own day, with what hangs from them (PAT-114, DT-30)", async () => {
    const [spent, ate] = ["2026-12-20", "2026-12-21"] as const;
    const item = async (catalog: string, name: string) =>
      (
        await db
          .insert(s.catalogItems)
          .values({ userId: a.id, catalog, name })
          .returning({ id: s.catalogItems.id })
      )[0]!.id;
    const [shop, carrot] = [await item("money", "Spesa"), await item("food", "Carote")];
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: carrot, field: "group", text: "veg" },
      { userId: a.id, itemId: carrot, field: "kcal", num: "41" },
    ]);
    const expense = await add(a, { kind: "expense", day: spent });
    const meal = await add(a, { day: ate });
    const theirs = await add(b, { kind: "expense", day: spent });
    await db.insert(s.moneyMovements).values([
      { userId: a.id, entryId: expense, amountCents: 1250, categoryId: shop },
      { userId: b.id, entryId: theirs, amountCents: 999 },
    ]);
    const mine = { userId: a.id, entryId: meal };
    await db.insert(s.entryValues).values({ ...mine, field: "servings", num: "2" });
    const [line] = await db
      .insert(s.entryLines)
      .values({
        ...mine,
        position: 0,
        itemId: carrot,
        name: "Carote",
        quantity: "91",
        unit: "g",
      })
      .returning({ id: s.entryLines.id });
    await db
      .insert(s.entryLineValues)
      .values({ userId: a.id, lineId: line!.id, field: "kcal", num: "41" });
    await db.insert(s.trainingSets).values({ ...mine, position: 0, reps: 5 });
    await db
      .insert(s.entryLinks)
      .values({ userId: a.id, fromId: meal, toId: expense, relation: "related" });

    const days = await readDays(db, a, spent, ate);
    const held = days.map((d) => [
      d.entries.map((e) => e.id),
      d.money.map((m) => [m.entryId, m.amountCents, m.categoryId]),
      d.values.map((v) => v.field),
      d.lines.map((l) => l.name),
      d.lineValues.map((v) => v.field),
      d.sets.map((x) => x.reps),
      d.links.map((l) => l.toId),
    ]);
    expect(held).toEqual([
      [[expense], [[expense, 1250, shop]], [], [], [], [], []],
      [[meal], [], ["servings"], ["Carote"], ["kcal"], [5], [expense]],
    ]);
    // the names and the drawings' words are the range's; a number is no drawing
    for (const d of days) {
      expect(d.items.map((i) => i.name).sort()).toEqual(["Carote", "Spesa"]);
      expect(d.itemValues).toEqual([{ itemId: carrot, field: "group", text: "veg" }]);
    }
  });

  it("sorts the timed entries by their minute of the day; sleep sits at the wake", async () => {
    const day = await loadDay(db, a, DAY);
    const order = day.timed.map((i) => [i.kind.key, i.minute]);
    expect(order).toEqual([
      ["sleep", 8 * 60 + 15],
      ["weigh_in", 8 * 60 + 30],
      ["meal", 9 * 60 + 30],
      ["batch", 10 * 60],
      ["session", 18 * 60],
      ["meal", 19 * 60 + 30],
    ]);
    expect(day.clock).toEqual({ timeZone: "Europe/Rome", boundaryMin: 240 });
  });

  it("keeps the untimed ones apart, and nests a session's exercises with their sets", async () => {
    const day = await loadDay(db, a, DAY);
    expect(day.untimed.map((i) => i.kind.key).sort()).toEqual(
      ["checkin", "journal", "meal", "steps"].sort(),
    );
    expect(day.untimed.find((i) => i.id === UNTIMED_MEAL)!.subcategory).toBeNull();
    const session = day.timed.find((i) => i.id === SESSION)!;
    expect(session.children.map((c) => c.kind.key)).toEqual(["session_exercise"]);
    expect(session.children[0]!.sets.length).toBeGreaterThan(0);
    expect(session.children[0]!.item?.name).toBeTruthy();
    for (const i of [...day.timed, ...day.untimed]) expect(i.kind.child).toBe(false);
  });

  it("names a meal by its role, or by its time when v1 called it post-workout; tags it by the session", async () => {
    const day = await loadDay(db, a, DAY);
    const meals = day.timed.filter((i) => i.kind.key === "meal");
    expect(meals.map((m) => m.subcategory)).toEqual(["breakfast", "dinner"]);
    expect(meals[1]!.values["role"]).toBeUndefined();
    expect(meals[1]!.tags).toEqual(["post-workout"]);
    expect(meals[0]!.tags).toEqual([]);
    expect(meals[0]!.lines.length).toBeGreaterThan(0);
    expect(Object.keys(meals[0]!.lines[0]!.values)).toContain("kcal");
  });

  it("puts 01:30 of the next night at the end of the logical day", async () => {
    const id = await add(a, { startAt: new Date("2026-10-10T23:30:00.000Z") });
    const day = await loadDay(db, a, DAY);
    expect(day.timed.at(-1)).toMatchObject({ id, minute: 24 * 60 + 90 });
    expect(day.timed.at(-1)!.subcategory).toBe("snack");
    await db.delete(s.entries).where(eq(s.entries.id, id));
  });

  it("folds a planned entry into the one that fulfils it", async () => {
    const planned = await add(a, {
      status: "planned",
      startAt: new Date("2026-10-10T07:00:00.000Z"),
    });
    await db
      .insert(s.entryLinks)
      .values({ userId: a.id, fromId: BREAKFAST, toId: planned, relation: "fulfils" });
    const day = await loadDay(db, a, DAY);
    const all = [...day.timed, ...day.untimed].map((i) => i.id);
    expect(all).not.toContain(planned);
    expect(day.timed.find((i) => i.id === BREAKFAST)!.fulfils).toBe(planned);
  });

  it("folds both planned entries one done fulfils, as the read door does (W-263)", async () => {
    const two = [];
    for (const hour of ["07", "08"])
      two.push(
        await add(a, {
          status: "planned",
          startAt: new Date(`2026-10-10T${hour}:00:00.000Z`),
        }),
      );
    await db.insert(s.entryLinks).values(
      two.map((toId) => ({
        userId: a.id,
        fromId: BREAKFAST,
        toId,
        relation: "fulfils" as const,
      })),
    );
    const day = await loadDay(db, a, DAY);
    const all = [...day.timed, ...day.untimed].map((i) => i.id);
    for (const id of two) expect(all).not.toContain(id);
  });

  it("shows another person nothing of mine, and me nothing of theirs", async () => {
    const theirs = await add(b, { startAt: new Date("2026-10-10T10:00:00.000Z") });
    const mine = await loadDay(db, a, DAY);
    expect([...mine.timed, ...mine.untimed].map((i) => i.id)).not.toContain(theirs);
    const their = await loadDay(db, b, DAY);
    expect(their.timed.map((i) => i.id)).toEqual([theirs]);
    expect(their.untimed).toEqual([]);
    expect(their.clock.timeZone).toBe("Europe/Rome");
  });

  it("an empty day is empty, not an error", async () => {
    const day = await loadDay(db, a, "2020-01-01");
    expect([day.timed, day.untimed]).toEqual([[], []]);
  });

  it("counts the day's minutes across a clock change", () => {
    const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
    // 25 Oct 2026: the clocks go back at 03:00. 23:00 local on the 25th is 22:00Z.
    expect(dayMinute(new Date("2026-10-25T22:00:00Z"), "2026-10-25", clock)).toBe(
      23 * 60,
    );
    expect(dayMinute(new Date("2026-10-26T01:00:00Z"), "2026-10-25", clock)).toBe(
      24 * 60 + 2 * 60,
    );
  });
});
