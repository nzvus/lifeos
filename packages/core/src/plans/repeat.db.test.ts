// «Ripeti» (PL-44): an entry repeated from the day after — written planned by the day's Piano
// (PL-40), done by its tick with the usual amounts, skipped, moved, changed and stopped; one left
// untapped on a day gone counts nothing (PL-41, PL-42, DT-03); another user's is refused.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readDay } from "../day";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { createEntry, setEntryStatus, setEntryTime, trashEntry } from "../entries";
import { DAY_PART } from "../entries/day-part";
import { pastState } from "../entries/timing";
import type { CheckedLine } from "../entries/check";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { ask } from "../read/door";
import type { Verb } from "../verbs/door";
import { seeded, strayId, undoLoop } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { undo } from "../verbs";
import { readBlocks } from "./blocks";
import {
  readRepeat,
  repeatEntry,
  repeatEntryVerb,
  stopRepeat,
  stopRepeatVerb,
  type RepeatWhen,
} from "./repeat";
import { writeDayPlan, writePlannedSessionVerb } from "./write-day";

const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-11-11" as IsoDate; // a Wednesday
const TOMORROW = addDays(TODAY, 1);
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
    repeatEntry(db, a, { id, when, amounts, today, clock });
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

  it("a food changed since takes its values of the day; one archived comes back as it was (ADR-0007)", async () => {
    const { food, id } = await oats();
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
    expect(await readRepeat(db, a, r!.id)).toEqual({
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
    expect(got).toEqual({ ...made, did: "changed" });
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
    expect((await readRepeat(db, a, r!.id))!.differs).toBe(true);
    await repeat(r!.id, at8, false, TOMORROW);
    await writeDayPlan(db, a, addDays(TODAY, 2), clock);
    expect(await amounts((await rows(addDays(TODAY, 2)))[0]!.id)).toEqual([
      ["Avena", 60],
    ]);
    await repeat(r!.id, at8, true, TOMORROW);
    expect((await readRepeat(db, a, r!.id))!.differs).toBe(false);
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
    expect(await stopRepeat(db, a, (await rows(later))[0]!.id, later)).toBe(true);
    expect(await rows(later)).toEqual([]);
    expect((await rows(TOMORROW))[0]).toMatchObject({ status: "done" });
    expect(await writeDayPlan(db, a, addDays(TODAY, 3), clock)).toBe(0);
    expect(await readRepeat(db, a, id)).toBeNull();
    expect(await stopRepeat(db, a, id, later)).toBe(false);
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
    const stopped = await recorded(() => stopRepeat(db, a, id, TOMORROW));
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
      const b = await user();
      const foods = [await item("food", "Avena"), await item("food", "Latte")];
      const push = await item("routine", "Push");
      const own = [
        await eaten([line(foods[0]!, "Avena", "60"), line(foods[1]!, "Latte", "200")]),
        await eaten([line(null, "Stima", "100")]),
        await eaten([line(foods[1]!, "Latte", "150")], { kind: "intake" }),
      ];
      for (const id of own) await repeat(id);
      await stopRepeat(db, a, own[1]!, TODAY);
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
            ? { id: anId(), today: TOMORROW, at: "2026-11-12T10:00:00.000Z" }
            : {
                id: anId(),
                when: {
                  days: r.pick([EVERY_DAY, [1], [6, 7]]),
                  at: r.pick([{ minute: r.int(0, 1439) }, { part: "morning" }]),
                },
                amounts: r.next() < 0.5,
                today: TOMORROW,
                clock,
              };
      await undoLoop({ db, a, b }, [verb], verb, r, input, { keep: async () => {} });
    },
    // the loop runs 19 to 38 s on a busy machine, as band/write's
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

  it("left untapped on a day gone: planned, with no kcal and nothing done, even with «confermato» (PL-41, PL-42)", async () => {
    const { id } = await oats();
    await db.insert(s.settings).values({
      userId: a.id,
      prefs: { timing: { slackMin: 20, pastPlanned: "confirmed" } },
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
    expect(pastState("planned", past, TODAY, "confirmed")).toBe("done");
    expect(pastState("planned", past, TODAY, "confirmed", true)).toBe("planned");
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
    expect(await stopRepeat(db, b, id, TOMORROW)).toBe(false);
    expect(await readRepeat(db, b, id)).toBeNull();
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
    expect(await repeat(second)).toMatchObject({ did: "made", name: "Avena 2" });
  });
});
