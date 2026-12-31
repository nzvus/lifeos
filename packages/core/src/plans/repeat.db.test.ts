// «Ripeti» (PL-44): an entry repeated from the day after — written planned by the day's Piano
// (PL-40), done by its tick with the usual amounts, skipped, moved, changed and stopped; one left
// untapped on a day gone counts nothing (PL-41, PL-42, DT-03); another user's is refused.
import { and, eq, isNull } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
} from "vitest";
import { readDay } from "../day";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { createEntry, setEntryStatus, setEntryTime, trashEntry } from "../entries";
import { DAY_PART } from "../entries/day-part";
import type { CheckedLine } from "../entries/check";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { ask } from "../read/door";
import type { Verb } from "../verbs/door";
import { seeded, strayId, undoLoop } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { undo } from "../verbs";
import { readBlocks } from "./blocks";
import {
  namesIn,
  readRepeat,
  repeatEntry,
  repeatEntryVerb,
  stopRepeat,
  stopRepeatVerb,
  type Asked,
  type RepeatWhen,
} from "./repeat";
import { revive, type Change } from "../verbs/writer";
import { writeDayPlan, writePlannedSessionVerb } from "./write-day";

const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-11-11" as IsoDate; // a Wednesday
const TOMORROW = addDays(TODAY, 1);
const NOW = instantAt(TODAY, 1200, clock);
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const at8: RepeatWhen = { days: EVERY_DAY, at: { minute: 480 } };

describe("«Ripeti» on an entry (PL-44)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let n = 0;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
  });
  afterAll(() => close());
  const user = async () =>
    ownerFromVerifiedSession(
      await createTestUser(db as never, "u" + (n += 1) + "@example.test"),
    );
  beforeEach(async () => {
    a = await user();
  });

  const item = async (catalog: string, name: string, kcal?: string) => {
    const [r] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    if (kcal)
      await db
        .insert(s.catalogValues)
        .values({ userId: a.id, itemId: r!.id, field: "kcal", num: kcal });
    return r!.id;
  };
  const line = (itemId: string | null, name: string, quantity: string, kcal = "370") =>
    ({
      itemId,
      productId: null,
      name,
      quantity,
      unit: "g",
      per100: { kcal },
    }) satisfies CheckedLine;
  const eaten = (
    lines: CheckedLine[],
    over: Partial<Parameters<typeof createEntry>[2]> = {},
  ) =>
    createEntry(
      db,
      a,
      {
        kind: "meal",
        day: TODAY,
        status: "done",
        startAt: instantAt(TODAY, 470, clock),
        endAt: null,
        note: "today only",
        values: [],
        lines,
        ...over,
      },
      instantAt(TODAY, 600, clock),
    );
  const repeat = (id: string, when: RepeatWhen = at8, amounts = false, today = TODAY) =>
    repeatEntry(db, a, { id, when, amounts, today, clock, at: NOW });
  const stop = (id: string, today: IsoDate, owner = a) =>
    stopRepeat(db, owner, { id, today, clock, at: NOW });
  const rows = (day: IsoDate, owner = a) =>
    db
      .select()
      .from(s.entries)
      .where(
        and(
          eq(s.entries.userId, owner.id),
          eq(s.entries.day, day),
          isNull(s.entries.parentId),
          isNull(s.entries.deletedAt),
        ),
      );
  const amounts = async (id: string) =>
    (
      await db
        .select()
        .from(s.entryLines)
        .where(eq(s.entryLines.entryId, id))
        .orderBy(s.entryLines.position)
    ).map((l) => [l.name, Number(l.quantity)]);
  const oats = async () => {
    const food = await item("food", "Avena", "370");
    return { food, id: await eaten([line(food, "Avena", "60")]) };
  };

  it("a food: nothing today, from the day after one planned row with its amounts, opened twice still one", async () => {
    const { id } = await oats();
    expect(await repeat(id)).toMatchObject({ ok: true, did: "made", name: "Avena" });
    expect(await writeDayPlan(db, a, TODAY, clock)).toBe(0);
    expect(await rows(TODAY)).toHaveLength(1);
    expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(1);
    expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
    const [r] = await rows(TOMORROW);
    expect(r).toMatchObject({
      kind: "meal",
      status: "planned",
      source: "template",
      note: "",
      startAt: instantAt(TOMORROW, 480, clock),
    });
    expect(await amounts(r!.id)).toEqual([["Avena", 60]]);
  });

  it("one tap says done, at the minute tapped, with the usual amounts", async () => {
    const { id } = await oats();
    await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock);
    const [r] = await rows(TOMORROW);
    const tapped = instantAt(TOMORROW, 495, clock);
    await setEntryStatus(db, a, r!.id, "done", { at: tapped, today: TOMORROW });
    expect((await rows(TOMORROW))[0]).toMatchObject({ status: "done", startAt: tapped });
    expect(await amounts(r!.id)).toEqual([["Avena", 60]]);
  });

  it("chosen weekdays: written on those only", async () => {
    const { id } = await oats();
    await repeat(id, { days: [6, 1], at: { minute: 480 } });
    const written: number[] = [];
    for (let d = 1; d <= 7; d += 1)
      if (await writeDayPlan(db, a, addDays(TODAY, d), clock)) written.push(d);
    expect(written).toEqual([3, 5]); // Saturday 14, Monday 16
  });

  it("a meal of several foods with its saved meal and its servings; an estimate with no food; an intake", async () => {
    const oats = await item("food", "Avena", "370");
    const milk = await item("food", "Latte", "47");
    const saved = await item("recipe", "Porridge");
    const meal = await eaten(
      [
        line(oats, "Avena", "60"),
        line(null, "Miele di Ada", "10", "300"),
        line(milk, "Latte", "200", "47"),
      ],
      {
        itemId: saved,
        values: [
          { field: "servings", num: "2" },
          { field: "role", text: "breakfast" },
          { field: "roleSource", text: "manual" },
        ],
      },
    );
    const creatine = await item("food", "Creatina");
    const intake = await eaten([line(creatine, "Creatina", "5", "0")], {
      kind: "intake",
    });
    expect(await repeat(meal)).toMatchObject({ name: "Porridge" });
    await repeat(intake, { days: EVERY_DAY, at: { minute: 600 } });
    expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(2);
    const out = await rows(TOMORROW);
    const m = out.find((r) => r.kind === "meal")!;
    expect(m.itemId).toBe(saved);
    expect(await amounts(m.id)).toEqual([
      ["Avena", 60],
      ["Miele di Ada", 10],
      ["Latte", 200],
    ]);
    const values = await db
      .select()
      .from(s.entryValues)
      .where(eq(s.entryValues.entryId, m.id));
    expect(values.map((v) => [v.field, v.text ?? Number(v.num)]).sort()).toEqual([
      ["role", "breakfast"],
      ["servings", 2],
    ]);
    const i = out.find((r) => r.kind === "intake")!;
    expect(await amounts(i.id)).toEqual([["Creatina", 5]]);
  });

  it("a food changed since takes its values of the day; one of two archived comes back as it was (ADR-0007)", async () => {
    // a lone food archived stops its repeat (PL-70, `archived-repeat.db.test.ts`)
    const food = await item("food", "Avena", "370");
    const milk = await item("food", "Latte", "47");
    const id = await eaten([line(food, "Avena", "60"), line(milk, "Latte", "200", "47")]);
    await repeat(id);
    await db
      .update(s.catalogValues)
      .set({ num: "400" })
      .where(eq(s.catalogValues.itemId, food));
    await writeDayPlan(db, a, TOMORROW, clock);
    await db
      .update(s.catalogItems)
      .set({ archivedAt: new Date() })
      .where(eq(s.catalogItems.id, food));
    await writeDayPlan(db, a, addDays(TODAY, 2), clock);
    const kcal = async (day: IsoDate) => {
      const [v] = await db
        .select({ num: s.entryLineValues.num })
        .from(s.entryLineValues)
        .innerJoin(s.entryLines, eq(s.entryLines.id, s.entryLineValues.lineId))
        .where(
          and(
            eq(s.entryLines.entryId, (await rows(day))[0]!.id),
            eq(s.entryLineValues.field, "kcal"),
            eq(s.entryLines.itemId, food),
          ),
        );
      return Number(v!.num);
    };
    expect(await kcal(TOMORROW)).toBe(400);
    expect(await kcal(addDays(TODAY, 2))).toBe(370);
  });

  it("a scheda: planned with its exercises, so the gym opens on them", async () => {
    const push = await item("routine", "Push");
    const names = ["Panca", "Croci"];
    const ids: string[] = [];
    for (const x of names) ids.push(await item("exercise", x));
    await db.insert(s.catalogParts).values(
      ids.map((partItemId, position) => ({
        userId: a.id,
        itemId: push,
        position,
        partItemId,
      })),
    );
    const [done] = await db
      .insert(s.entries)
      .values({ userId: a.id, kind: "session", day: TODAY, status: "done", itemId: push })
      .returning();
    expect(await repeat(done!.id, { days: [4], at: { minute: 1080 } })).toMatchObject({
      name: "Push",
    });
    expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(1);
    const [r] = await rows(TOMORROW);
    expect(r).toMatchObject({ kind: "session", status: "planned", itemId: push });
    const children = await db
      .select({ itemId: s.entries.itemId, position: s.entryValues.num })
      .from(s.entries)
      .innerJoin(s.entryValues, eq(s.entryValues.entryId, s.entries.id))
      .where(eq(s.entries.parentId, r!.id))
      .orderBy(s.entryValues.num);
    expect(children.map((c) => c.itemId)).toEqual(ids);
  });

  it("a part of the day: no hour made up; its tick gives one, taken back it has none again", async () => {
    const { id } = await oats();
    await repeat(id, { days: EVERY_DAY, at: { part: "morning" } });
    await writeDayPlan(db, a, TOMORROW, clock);
    const day = await readDay(db, a, TOMORROW);
    const row = [...day.entries];
    expect(row[0]).toMatchObject({ startAt: null, status: "planned" });
    expect(day.values.find((v) => v.field === DAY_PART)?.text).toBe("morning");
    const tapped = instantAt(TOMORROW, 500, clock);
    await setEntryStatus(db, a, row[0]!.id, "done", { at: tapped, today: TOMORROW });
    expect((await rows(TOMORROW))[0]!.startAt).toEqual(tapped);
    await setEntryStatus(db, a, row[0]!.id, "planned");
    expect((await rows(TOMORROW))[0]).toMatchObject({ startAt: null, status: "planned" });
  });

  it("skipped: today's row gone and not written again, the day after it is back", async () => {
    const { id } = await oats();
    await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock);
    await trashEntry(db, a, (await rows(TOMORROW))[0]!.id);
    expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
    expect(await rows(TOMORROW)).toEqual([]);
    expect(await writeDayPlan(db, a, addDays(TODAY, 2), clock)).toBe(1);
  });

  it("moved today to an hour gone by, it is still planned: only the tap says done", async () => {
    const { id } = await oats();
    await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock);
    const [r] = await rows(TOMORROW);
    await setEntryTime(db, a, r!.id, 540, clock, instantAt(TOMORROW, 700, clock));
    expect((await rows(TOMORROW))[0]).toMatchObject({
      status: "planned",
      startAt: instantAt(TOMORROW, 540, clock),
    });
    // the blocco keeps its hour
    await writeDayPlan(db, a, addDays(TODAY, 2), clock);
    expect((await rows(addDays(TODAY, 2)))[0]!.startAt).toEqual(
      instantAt(addDays(TODAY, 2), 480, clock),
    );
  });

  it("changed from any of its rows: one blocco, today's row and the days to come at the new hour, the done ones as they were", async () => {
    const { id } = await oats();
    const made = await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock);
    const [r] = await rows(TOMORROW);
    expect(await readRepeat(db, a, r!.id, clock)).toEqual({
      days: EVERY_DAY,
      at: { minute: 480 },
      differs: false,
    });
    const got = await repeat(
      r!.id,
      { days: [4, 5], at: { minute: 555 } },
      false,
      TOMORROW,
    );
    expect(got).toEqual({ ...made, did: "changed", days: [4, 5] });
    expect(await readBlocks(db, a)).toHaveLength(1);
    expect((await rows(TOMORROW))[0]!.startAt).toEqual(instantAt(TOMORROW, 555, clock));
    expect((await rows(TODAY))[0]).toMatchObject({
      status: "done",
      startAt: instantAt(TODAY, 470, clock),
    });
    await writeDayPlan(db, a, addDays(TODAY, 2), clock);
    expect((await rows(addDays(TODAY, 2)))[0]!.startAt).toEqual(
      instantAt(addDays(TODAY, 2), 555, clock),
    );
    expect(await writeDayPlan(db, a, addDays(TODAY, 3), clock)).toBe(0);
  });

  it("amounts: today's stay today's until asked for every day", async () => {
    const { id } = await oats();
    await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock);
    const [r] = await rows(TOMORROW);
    await db
      .update(s.entryLines)
      .set({ quantity: "80" })
      .where(eq(s.entryLines.entryId, r!.id));
    expect((await readRepeat(db, a, r!.id, clock))!.differs).toBe(true);
    await repeat(r!.id, at8, false, TOMORROW);
    await writeDayPlan(db, a, addDays(TODAY, 2), clock);
    expect(await amounts((await rows(addDays(TODAY, 2)))[0]!.id)).toEqual([
      ["Avena", 60],
    ]);
    await repeat(r!.id, at8, true, TOMORROW);
    expect((await readRepeat(db, a, r!.id, clock))!.differs).toBe(false);
    await writeDayPlan(db, a, addDays(TODAY, 3), clock);
    expect(await amounts((await rows(addDays(TODAY, 3)))[0]!.id)).toEqual([
      ["Avena", 80],
    ]);
  });

  it("stopped: the row not yet done goes, the done one stays, nothing is written again; started again it is the same one", async () => {
    const { id } = await oats();
    const made = await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock);
    await setEntryStatus(db, a, (await rows(TOMORROW))[0]!.id, "done");
    const later = addDays(TODAY, 2);
    await writeDayPlan(db, a, later, clock);
    expect(await stop((await rows(later))[0]!.id, later)).toEqual([]);
    expect(await rows(later)).toEqual([]);
    expect((await rows(TOMORROW))[0]).toMatchObject({ status: "done" });
    expect(await writeDayPlan(db, a, addDays(TODAY, 3), clock)).toBe(0);
    expect(await readRepeat(db, a, id, clock)).toBeNull();
    expect(await stop(id, later)).toBe(false);
    expect(await repeat(id, at8, false, later)).toEqual({ ...made, did: "changed" });
    expect(await writeDayPlan(db, a, addDays(TODAY, 3), clock)).toBe(1);
  });

  it("«Annulla» puts back each: made, changed, stopped (PAT-21)", async () => {
    const { id } = await oats();
    const state = async () => ({
      blocks: await readBlocks(db, a),
      rows: (await rows(TOMORROW)).map((r) => [r.id, r.status, r.startAt]),
      link: (await rows(TODAY)).map((r) => r.blockId),
    });
    const none = await state();
    const made = await recorded(() => repeat(id));
    expect((await undo(db, a, made.changes)).ok).toBe(true);
    expect(await state()).toEqual(none);
    await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock);
    const before = await state();
    const changed = await recorded(() =>
      repeat(id, { days: [1], at: { part: "evening" } }, true, TOMORROW),
    );
    expect(await state()).not.toEqual(before);
    expect((await undo(db, a, changed.changes)).ok).toBe(true);
    expect(await state()).toEqual(before);
    const stopped = await recorded(() => stop(id, TOMORROW));
    expect(await state()).not.toEqual(before);
    expect((await undo(db, a, stopped.changes)).ok).toBe(true);
    expect(await state()).toEqual(before);
  });

  it.each([
    ["repeatEntry", repeatEntryVerb],
    ["stopRepeat", stopRepeatVerb],
    ["writePlannedSession", writePlannedSessionVerb],
  ] as unknown as [string, Verb<unknown, unknown>][])(
    "%s undone leaves every table as it was, on random runs (PAT-21, W-225)",
    async (_, verb) => {
      // a database of its own: a read checks again every answer its database gave before
      // (`db/conditional.ts`, `sweep`), so a loop paid for all the tests above it
      const [file, mine] = [db, await createTestDb()];
      db = mine.db as unknown as Db;
      onTestFinished(() => {
        db = file;
        return mine.close();
      });
      a = await user();
      const b = await user();
      const foods = [await item("food", "Avena"), await item("food", "Latte")];
      const push = await item("routine", "Push");
      const own = [
        await eaten([line(foods[0]!, "Avena", "60"), line(foods[1]!, "Latte", "200")]),
        await eaten([line(null, "Stima", "100")]),
        await eaten([line(foods[1]!, "Latte", "150")], { kind: "intake" }),
      ];
      for (const id of own) await repeat(id);
      await stop(own[1]!, TODAY);
      await repeat(own[2]!, { days: EVERY_DAY, at: { part: "evening" } });
      await writeDayPlan(db, a, TOMORROW, clock);
      // today's row with fewer foods than its repeat, taken as the new amounts
      const first = (await rows(TOMORROW)).find((x) => x.kind === "meal")!;
      const [last] = await db
        .select({ id: s.entryLines.id })
        .from(s.entryLines)
        .where(and(eq(s.entryLines.entryId, first.id), eq(s.entryLines.position, 1)));
      await db.delete(s.entryLines).where(eq(s.entryLines.id, last!.id));
      const ids = [...own, ...(await rows(TOMORROW)).map((x) => x.id)];
      const r = seeded(20261224);
      const anId = () => (r.next() < 0.05 ? strayId(r) : r.pick(ids));
      const input = (name: string) =>
        name === "writePlannedSession"
          ? {
              e: {
                kind: "session",
                day: r.pick([TODAY, TOMORROW]),
                status: "planned",
                startAt: null,
                endAt: null,
                note: "",
                values: [],
                itemId: push,
              },
              exercises: foods.slice(0, r.int(0, 2)),
            }
          : name === "stopRepeat"
            ? { id: anId(), today: TOMORROW, clock, at: "2026-11-12T10:00:00.000Z" }
            : {
                id: anId(),
                when: {
                  days: r.pick([EVERY_DAY, [1], [6, 7]]),
                  at: r.pick([{ minute: r.int(0, 1439) }, { part: "morning" }]),
                },
                amounts: r.next() < 0.5,
                today: TOMORROW,
                clock,
                at: "2026-11-12T10:00:00.000Z",
              };
      await undoLoop({ db, a, b }, [verb], verb, r, input, { keep: async () => {} });
    },
    // about 4 s alone; past 30 with other runs beside it (24 Dec)
    120_000,
  );

  it("repeated today, it still stands for the older blocco it fulfilled: nothing new today", async () => {
    const oats = await item("food", "Avena");
    const first = await eaten([line(oats, "Avena", "60")]);
    await repeat(first);
    // the day after he eats it before the day's Piano is written, and repeats that one too
    const own = await eaten([line(oats, "Avena", "80")], {
      day: TOMORROW,
      startAt: instantAt(TOMORROW, 470, clock),
    });
    await repeat(own, at8, false, TOMORROW);
    await writeDayPlan(db, a, TOMORROW, clock);
    expect((await rows(TOMORROW)).map((r) => r.id)).toEqual([own]);
  });

  it("a weekday taken off: the row still planned on it goes, a confirmed one stays, «Annulla» gives it back", async () => {
    const { id } = await oats();
    await repeat(id);
    await writeDayPlan(db, a, TOMORROW, clock); // a Thursday
    const row = (await rows(TOMORROW))[0]!;
    const noThursday: RepeatWhen = { days: [1, 3], at: { minute: 480 } };
    const off = await recorded(() => repeat(id, noThursday, false, TOMORROW));
    expect(await rows(TOMORROW)).toEqual([]);
    expect((await undo(db, a, off.changes)).ok).toBe(true);
    expect(await rows(TOMORROW)).toEqual([row]);
    await setEntryStatus(db, a, row.id, "done", { at: NOW, today: TOMORROW });
    await repeat(id, noThursday, false, TOMORROW);
    expect((await rows(TOMORROW)).map((x) => [x.id, x.status])).toEqual([
      [row.id, "done"],
    ]);
  });

  describe("an entry that stands for a blocco of the same one thing", () => {
    /** Oats repeated every day at 8; the day after, eaten at 7:50 before its row is written. */
    const stands = async (when: RepeatWhen = at8) => {
      const { food, id } = await oats();
      await repeat(id, when);
      const own = await eaten([line(food, "Avena", "60")], {
        day: TOMORROW,
        startAt: instantAt(TOMORROW, 470, clock),
      });
      await writeDayPlan(db, a, TOMORROW, clock);
      expect((await rows(TOMORROW)).map((x) => x.id)).toEqual([own]);
      return { food, own };
    };
    const at10: RepeatWhen = { days: EVERY_DAY, at: { minute: 600 } };

    it("its key opens on that one, a change changes it: never planned twice, «Annulla» whole", async () => {
      const { own } = await stands();
      expect(await readRepeat(db, a, own, clock)).toEqual({
        ...at8,
        differs: false,
      });
      const before = [await readBlocks(db, a), await rows(TOMORROW)];
      const did = await recorded(() => repeat(own, at10, false, TOMORROW));
      expect(did.value).toMatchObject({ ok: true, did: "changed" });
      expect(await readBlocks(db, a)).toHaveLength(1);
      const next = addDays(TOMORROW, 1);
      await writeDayPlan(db, a, next, clock);
      expect((await rows(next)).map((x) => x.startAt)).toEqual([
        instantAt(next, 600, clock),
      ]);
      // still of that one, though it starts the day after now
      expect(await readRepeat(db, a, own, clock)).toMatchObject(at10);
      for (const x of await rows(next))
        await db.delete(s.entries).where(eq(s.entries.id, x.id));
      expect((await undo(db, a, did.changes)).ok).toBe(true);
      expect([await readBlocks(db, a), await rows(TOMORROW)]).toEqual(before);
    });

    it("its tick stops that one; started again, it is the same one", async () => {
      const { own } = await stands();
      const [its] = await readBlocks(db, a);
      expect(await stop(own, TOMORROW)).toEqual([]);
      expect(await readBlocks(db, a)).toEqual([]);
      expect(await readRepeat(db, a, own, clock)).toBeNull();
      await repeat(own, at10, false, TOMORROW);
      expect((await readBlocks(db, a)).map((b) => b.id)).toEqual([its!.id]);
    });

    it("a second of the same day, a weekday with no row, a type's blocco: a new one, as before", async () => {
      const { food } = await stands();
      const second = await eaten([line(food, "Avena", "60")], {
        day: TOMORROW,
        startAt: instantAt(TOMORROW, 990, clock),
      });
      expect(await readRepeat(db, a, second, clock)).toBeNull();
      expect(await repeat(second, at10, false, TOMORROW)).toMatchObject({ did: "made" });
      a = await user();
      const mondays = await oats();
      await repeat(mondays.id, { days: [1], at: { minute: 480 } });
      const thursday = await eaten([line(mondays.food, "Avena", "60")], {
        day: TOMORROW,
      });
      expect(await readRepeat(db, a, thursday, clock)).toBeNull();
      a = await user();
      const block = await item("block", "Colazione");
      const said = { area: "Cibo", kind: "meal", recurrence: '{"type":"daily"}' };
      await db.insert(s.catalogValues).values(
        Object.entries(said).map(([field, text]) => ({
          ...{ userId: a.id, itemId: block },
          ...{ field, text },
        })),
      );
      expect(await readBlocks(db, a)).toHaveLength(1);
      const any = await oats();
      expect(await readRepeat(db, a, any.id, clock)).toBeNull();
    });
  });

  describe("a command whose answer was lost, asked again (ADR-0070)", () => {
    const asking = (id: string, when: RepeatWhen, asked: Asked) =>
      recorded(() =>
        repeatEntry(db, a, {
          ...{ id, when, amounts: false, today: TODAY, clock, at: NOW },
          asked,
        }),
      );
    const [one, two, three] = [1, 2, 3].map(
      (n) => "00000000-0000-4000-8000-00000000000" + n,
    ) as [string, string, string];
    /** Its «Annulla»: what was lost, then its own (`repeat-actions.ts`). */
    const back = async ({ value, changes }: Awaited<ReturnType<typeof asking>>) => {
      if (!value.ok) throw new Error(value.refused);
      const all = JSON.parse(JSON.stringify([...value.before, ...changes])) as Change[];
      return undo(db, a, all.map(revive));
    };

    it("the same choice: stored once, answered as the first, its «Annulla» takes it back", async () => {
      const { id } = await oats();
      const none = await rows(TODAY);
      await asking(id, at8, { id: one, lost: [] });
      const stored = await readBlocks(db, a);
      const again = await asking(id, at8, { id: one, lost: [] });
      expect(again.value).toMatchObject({ ok: true, did: "made", name: "Avena" });
      expect(again.changes).toEqual([]);
      expect(await readBlocks(db, a)).toEqual(stored);
      expect(await back(again)).toMatchObject({ ok: true });
      expect([await readBlocks(db, a), await rows(TODAY)]).toEqual([[], none]);
    });

    it("the choice changed between: «Annulla» goes back before the first", async () => {
      const { id } = await oats();
      const none = await rows(TODAY);
      await asking(id, at8, { id: one, lost: [] });
      const evening: RepeatWhen = { days: [2], at: { part: "evening" } };
      const other = await asking(id, evening, { id: two, lost: [one] });
      expect(other.value).toMatchObject({ ok: true, did: "made" });
      expect(await readBlocks(db, a)).toHaveLength(1);
      expect(await readRepeat(db, a, id, clock)).toMatchObject(evening);
      expect(await back(other)).toMatchObject({ ok: true });
      expect([await readBlocks(db, a), await rows(TODAY)]).toEqual([[], none]);
    });

    it("one that never arrived is stored now; a stop asked twice stops once", async () => {
      const { id } = await oats();
      const made = await asking(id, at8, { id: two, lost: [one] });
      expect(made.value).toMatchObject({ did: "made", before: [] });
      const p = { id, today: TODAY, clock, at: NOW, asked: { id: three, lost: [] } };
      expect(await stopRepeat(db, a, p)).toEqual([]);
      expect(await stopRepeat(db, a, p)).not.toEqual([]);
      expect(await stopRepeat(db, a, p)).not.toBe(false);
      expect(await readBlocks(db, a)).toEqual([]);
    });

    it("another user's command of that id is not theirs", async () => {
      const { id } = await oats();
      await asking(id, at8, { id: one, lost: [] });
      a = await user();
      const mine = await oats();
      const got = await asking(mine.id, at8, { id: one, lost: [] });
      expect(got.value).toMatchObject({ did: "made", before: [] });
      expect(await readBlocks(db, a)).toHaveLength(1);
    });
  });

  it("a name made from foods holds whole ones, no loose comma, 40 at most", async () => {
    expect(namesIn(["Pane di segale", "Burro", "Marmellata di albicocche"], 40)).toBe(
      "Pane di segale, Burro",
    );
    expect(namesIn(["Avena", "Latte"], 40)).toBe("Avena, Latte");
    expect(namesIn(["Yogurt greco", "x"], 12)).toBe("Yogurt greco");
    expect(namesIn(["Biscotti secchi, senza zuccheri aggiunti al cacao"], 16)).toBe(
      "Biscotti secchi",
    );
    const foods = ["Pane di segale", "Burro", "Marmellata di albicocche"];
    const lines: CheckedLine[] = [];
    for (const f of foods) lines.push(line(await item("food", f), f, "50"));
    for (const [name, minute] of [
      ["Pane di segale, Burro", 480],
      ["Pane di segale, Burro 2", 990],
    ] as const)
      expect(
        await repeat(await eaten(lines), { days: EVERY_DAY, at: { minute } }),
      ).toMatchObject({ name });
  });

  it("left untapped on a day gone: planned, with no kcal and nothing done (PL-41, PL-42; «da confermare», MOD-15)", async () => {
    const { id } = await oats();
    await db.insert(s.settings).values({
      userId: a.id,
      prefs: { timing: { slackMin: 20, pastPlanned: "unconfirmed" } },
    });
    const past = "2025-11-13" as IsoDate;
    await db
      .update(s.entries)
      .set({ day: addDays(past, -1) })
      .where(eq(s.entries.id, id));
    await repeatEntry(db, a, {
      id,
      when: at8,
      amounts: false,
      today: addDays(past, -1),
      clock,
      at: NOW,
    });
    expect(await writeDayPlan(db, a, past, clock)).toBe(1);
    expect((await readDay(db, a, past)).entries.map((e) => e.status)).toEqual([
      "planned",
    ]);
    const eatenThat = async () => {
      const read = async (fields: string[], type: string) => {
        const got = await ask(db, a, {
          types: ["meal"],
          fields,
          frame: { from: past, to: past },
          per: "day",
          aggregate: { type },
        });
        if (!got.ok) throw new Error(got.detail);
        return got;
      };
      const kcal = await read(["kcal"], "sum");
      const count = await read([], "count");
      const of = (r: typeof kcal) => {
        const p = r.measures[0]!.points[0];
        return [p?.done, p?.planned].map((x) =>
          x && "value" in x ? Number(x.value) : null,
        );
      };
      return { days: kcal.coverage.have, kcal: of(kcal), count: of(count) };
    };
    const left = await eatenThat();
    // unknown, not 0 (DT-03): nothing of that day is known as eaten
    expect(left).toEqual({ days: 0, kcal: [null, 222], count: [null, 1] });
    // confirmed the day after, it counts
    await setEntryStatus(db, a, (await rows(past))[0]!.id, "done");
    expect(await eatenThat()).toMatchObject({
      days: 1,
      kcal: [222, null],
      count: [1, null],
    });
  });

  it("another user's entry, or their blocco, is refused and nothing is written", async () => {
    const { id } = await oats();
    const owner = a;
    const b = await user();
    a = b;
    expect(await repeat(id)).toEqual({ ok: false, refused: "gone" });
    a = owner;
    await repeat(id);
    a = b;
    expect(await repeat(id)).toEqual({ ok: false, refused: "gone" });
    expect(await stop(id, TOMORROW, b)).toBe(false);
    expect(await readRepeat(db, b, id, clock)).toBeNull();
    expect(await readBlocks(db, b)).toEqual([]);
    expect(await writeDayPlan(db, b, TOMORROW, clock)).toBe(0);
    expect(await readBlocks(db, owner)).toHaveLength(1);
  });

  it("a weighing has nothing to repeat; the same name twice takes a number", async () => {
    const w = await eaten([], { kind: "measurement", values: [] });
    expect(await repeat(w)).toEqual({ ok: false, refused: "cannot" });
    const { food, id } = await oats();
    await repeat(id);
    const second = await eaten([line(food, "Avena", "30")]);
    const at10: RepeatWhen = { days: EVERY_DAY, at: { minute: 600 } };
    expect(await repeat(second, at10)).toMatchObject({ did: "made", name: "Avena 2" });
  });
});
