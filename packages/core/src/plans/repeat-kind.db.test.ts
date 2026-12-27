// «Ripeti» on a thing with no foods and no scheda (W-283, PL-44, PL-40): acqua, peso, misure,
// umore, nota, sonno, pisolino, each planned, repeated, moved and taken out as a pasto is; a number
// only the user can measure is never there until it is typed (MOD-12, PRD-22).
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { exportAll } from "../account/export";
import { loadDay } from "../day";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import {
  createEntry,
  setEntryNum,
  setEntryStatus,
  setEntryTime,
  trashEntry,
} from "../entries";
import type { CheckedEntry } from "../entries/check";
import { readNumberFields } from "../goals";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { ask } from "../read/door";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { readBlocks } from "./blocks";
import { dayBlocks, readPlanInput } from "./day-blocks";
import { readRepeat, repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { changeRepeatOf, onRepeatDay, skipDay } from "./repeat-day";
import { clock, EVERY_DAY, NOW, on, p, TODAY } from "./test-repeat";
import { writeDayPlan } from "./write-day";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  [db, close] = [t.db as unknown as Db, t.close];
});
afterAll(() => close());
const user = async () =>
  ownerFromVerifiedSession(
    await createTestUser(db as never, `kind${(n += 1)}@example.test`),
  );
beforeEach(async () => {
  a = await user();
});

const [TEN, ELEVEN, NOON] = [600, 660, 720];
const NAMES = { water: "Acqua", weigh_in: "Pesata" };
const every = (minute: number, days = EVERY_DAY): RepeatWhen => ({
  days,
  at: { minute },
});
type Values = CheckedEntry["values"];
const num = (field: string, v: string) => ({ field, num: v });

/** What each kind is given on its day, what comes back of it, and how long it lasts. */
const KINDS: Record<string, { said: Values; back: Values; lasts?: number }> = {
  water: { said: [num("ml", "500")], back: [num("ml", "500")] },
  weigh_in: {
    said: [
      num("weightKg", "83.4"),
      num("waistCm", "91"),
      { field: "fasted", bool: true },
    ],
    back: [],
  },
  measurements: { said: [num("waistCm", "91"), num("hipCm", "101")], back: [] },
  checkin: {
    said: [num("mood", "4"), num("stress", "2"), { field: "moment", text: "morning" }],
    back: [],
  },
  journal: { said: [], back: [] },
  sleep: { said: [num("quality", "4")], back: [], lasts: 485 },
  nap: { said: [], back: [], lasts: 25 },
};
const KEYS = Object.keys(KINDS);

/** One of the kind, at the minute it stands at on the rail; a pasto is of a food with no cibo. */
const put = (
  kind: string,
  day: IsoDate,
  minute: number,
  status: "done" | "planned" = "planned",
) => {
  const { said = [], lasts } = KINDS[kind] ?? {};
  const wakes = kind === "sleep";
  const at = (m: number) => instantAt(day, m, clock);
  return createEntry(
    db,
    a,
    {
      ...{ kind, day, status, values: said, note: "come oggi" },
      startAt: at(wakes ? minute - lasts! : minute),
      endAt: lasts ? at(wakes ? minute : minute + lasts) : null,
      ...(kind === "meal"
        ? {
            lines: [
              {
                ...{ itemId: null, productId: null, name: "Avena", quantity: "60" },
                ...{ unit: "g", per100: { kcal: "370" } },
              },
            ],
          }
        : {}),
    },
    NOW,
  );
};
const repeat = (id: string, when: RepeatWhen, over: object = {}, owner = a) =>
  repeatEntry(db, owner, { ...p, id, when, amounts: false, names: NAMES, ...over });
const open = (day: IsoDate) => writeDayPlan(db, a, day, clock);
const itemsOf = async (day: IsoDate) => {
  const d = await loadDay(db, a, day);
  return [...d.timed, ...d.untimed];
};
/** A day's rows as they stand: the hour on the rail, the state, who wrote it. */
const rows = async (day: IsoDate) =>
  (await itemsOf(day)).map((i) => [i.minute, i.status, i.source]);
/** The hours a day only the repeats fill stands at, no entry there. */
const fills = async (day: IsoDate) => {
  const input = await readPlanInput(db, a, day, clock);
  const there = (await itemsOf(day)).map((i) => ({
    ...{ id: i.id, day, kind: i.kind.key, itemId: null, category: null },
    ...{ minute: i.minute, status: i.status, blockId: i.blockId, foods: [] },
  }));
  return dayBlocks({ ...input, day, voci: there, kindOf: () => null }).map(
    (b) => b.minute,
  );
};
const its = async (day: IsoDate) => (await itemsOf(day))[0]!;

/** Planned, repeated, opened, moved, changed, taken out, stopped: every day after each act. */
async function whole(kind: string) {
  const said: unknown[] = [];
  const look = async (what: string) => {
    for (let d = 1; d <= 6; d += 1)
      said.push([what, d, await rows(on(d)), await fills(on(d))]);
  };
  const first = await put(kind, on(1), TEN);
  await look("planned");
  const made = await repeat(first, every(TEN));
  if (!made.ok) throw new Error(made.refused);
  const { blockId } = made;
  await look("repeated");
  said.push(await open(on(2)), await open(on(2)), await open(on(3)));
  await look("opened twice");
  // its hour, that day only: of a written one and of one not there yet
  await setEntryTime(db, a, (await its(on(2))).id, NOON, clock, NOW);
  const act = { do: "time", minute: NOON } as const;
  await onRepeatDay(db, a, { ...p, blockId, day: on(4), act });
  await look("moved");
  await repeat((await its(on(3))).id, every(ELEVEN));
  said.push(await readRepeat(db, a, (await its(on(3))).id, clock));
  await look("changed");
  // taken out: a written one, and a day only the repeat fills
  await trashEntry(db, a, (await its(on(3))).id);
  await skipDay(db, a, { ...p, blockId, day: on(5) });
  said.push(await open(on(3)), await open(on(5)));
  await look("taken out");
  await changeRepeatOf(db, a, { ...p, blockId, when: every(ELEVEN, [1, 2, 3, 4, 5]) });
  await look("weekdays");
  await stopRepeat(db, a, { ...p, id: first });
  await look("stopped");
  return said;
}

describe("a kind alone, repeated", () => {
  let meal: unknown[];
  it("a pasto, what each is compared with", async () => {
    meal = await whole("meal");
    expect(meal).toContainEqual(["opened twice", 2, [[TEN, "planned", "template"]], []]);
    expect(meal).toContainEqual(["taken out", 5, [], []]);
  });

  it.each(KEYS)(
    "%s: planned, repeated, moved, taken out, the same rows as a pasto",
    async (kind) => {
      expect(await whole(kind)).toEqual(meal);
    },
  );

  it.each(KEYS)("%s: what comes back, and no more", async (kind) => {
    const { back, lasts } = KINDS[kind]!;
    const id = await put(kind, TODAY, TEN, "done");
    await repeat(id, every(TEN));
    await open(on(1));
    const i = await its(on(1));
    expect(i).toMatchObject({ status: "planned", note: "", minute: TEN });
    const held = await db
      .select()
      .from(s.entryValues)
      .where(eq(s.entryValues.entryId, i.id));
    expect(held.map((v) => [v.field, Number(v.num)])).toEqual(
      back.map((v) => [v.field, Number(v.num)]),
    );
    const long = i.end && (i.end.getTime() - i.start!.getTime()) / 60_000;
    expect(long).toBe(lasts ?? null);
    // from an hour to a part of the day and back: no hour made up, its length its own again
    await repeat(i.id, { days: EVERY_DAY, at: { part: "morning" } });
    expect(await its(on(1))).toMatchObject({ start: null, end: null });
    await repeat(i.id, every(ELEVEN));
    const back2 = await its(on(1));
    expect(back2.minute).toBe(ELEVEN);
    const again = back2.end && (back2.end.getTime() - back2.start!.getTime()) / 60_000;
    expect(again).toBe(lasts ?? null);
  });

  it.each(KEYS)(
    "%s: asked twice, one; one «Annulla»; another user's, none",
    async (kind) => {
      const id = await put(kind, TODAY, TEN, "done");
      const before = await ownerTables(db, a);
      const b = await user();
      expect(await repeat(id, every(TEN), {}, b)).toEqual({ ok: false, refused: "gone" });
      expect(await readBlocks(db, b)).toEqual([]);
      expect(await ownerTables(db, a)).toEqual(before);
      const asked = { asked: { id: crypto.randomUUID(), lost: [] } };
      const { changes } = await recorded(() => repeat(id, every(TEN), asked));
      const once = await ownerTables(db, a);
      expect(await repeat(id, every(TEN), asked)).toMatchObject({
        ok: true,
        did: "made",
      });
      expect(await ownerTables(db, a)).toEqual(once);
      expect(await undo(db, a, changes)).toMatchObject({ ok: true });
      expect(await ownerTables(db, a)).toEqual(before);
    },
  );

  it("two waters at two hours are two repeats, the day's other glasses neither", async () => {
    const names = [];
    for (const minute of [TEN, NOON]) {
      const r = await repeat(await put("water", TODAY, minute, "done"), every(minute));
      if (r.ok) names.push(r.name);
    }
    expect(names).toEqual(["Acqua", "Acqua 2"]);
    expect((await readBlocks(db, a)).map((b) => b.title ?? b.name)).toEqual([
      "Acqua",
      "Acqua",
    ]);
    // a glass put by hand at another hour stands for neither, at its hour it does
    await put("water", on(1), 900);
    expect(await fills(on(1))).toEqual([TEN, NOON]);
    await put("water", on(1), NOON);
    expect(await fills(on(1))).toEqual([TEN]);
    // a weighing is one a day, whatever its hour
    a = await user();
    await repeat(await put("weigh_in", TODAY, TEN, "done"), every(TEN));
    await put("weigh_in", on(1), NOON);
    expect(await fills(on(1))).toEqual([]);
  });

  it("the ml changed on a day: said, and taken only when asked", async () => {
    await repeat(await put("water", TODAY, TEN, "done"), every(TEN));
    await open(on(1));
    const { id } = await its(on(1));
    expect(await readRepeat(db, a, id, clock)).toMatchObject({ differs: false });
    await setEntryNum(db, a, id, "ml", 250);
    expect(await readRepeat(db, a, id, clock)).toMatchObject({ differs: true });
    await repeat(id, every(TEN));
    expect((await readBlocks(db, a))[0]!.defaults).toEqual({ ml: "500" });
    await repeat(id, every(TEN), { amounts: true });
    expect((await readBlocks(db, a))[0]!.defaults).toEqual({ ml: "250" });
  });

  it("a type's blocco, no repeat of the user's, plans as before: a weighing asks for its form", async () => {
    const [b] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "block", name: "Peso" })
      .returning({ id: s.catalogItems.id });
    const text = {
      ...{ kind: "weigh_in", area: "Corpo", recurrence: '{"type":"daily"}' },
      ...{ when: "time", at: "10:00" },
    };
    await db.insert(s.catalogValues).values(
      Object.entries(text).map(([field, t]) => ({
        ...{ userId: a.id, itemId: b!.id, field, text: t },
      })),
    );
    expect(await open(on(1))).toBe(0);
    expect(await fills(on(1))).toEqual([TEN]);
  });

  it("a count through the day, a percorso, a session of no scheda: refused", async () => {
    for (const kind of ["steps", "trip", "session"]) {
      const id = await put(kind, TODAY, TEN, "done");
      expect(await repeat(id, every(TEN))).toEqual({ ok: false, refused: "cannot" });
    }
    expect(await readBlocks(db, a)).toEqual([]);
  });
});

describe("a peso repeated leaves no measured number until it is typed", () => {
  const FIELDS = ["weightKg", "waistCm"];
  const week = { from: on(-1), to: on(2) };
  const door = {
    ...{ types: ["weigh_in"], fields: FIELDS, frame: week },
    ...{ per: "day", aggregate: { type: "mean" } },
  } as const;
  /** What the week says of the weight: the trend's and the goals' read, the door's, the day's. */
  const reads = async () => ({
    numbers: await readNumberFields(db, a, "weigh_in", FIELDS, week.from, week.to),
    door: await ask(db, a, door),
  });
  /** Every number the export says is of an entry, by entry. */
  const exported = async (id: string) =>
    (await exportAll(db, a, NOW)).tables["entry_values"]!.filter(
      (v) => (v as { entryId: string }).entryId === id,
    );

  it("planned and ticked it says nothing; typed, that day's number and no other's", async () => {
    await repeat(await put("weigh_in", TODAY, TEN, "done"), every(TEN));
    const before = await reads();
    expect(before.door).toMatchObject({ ok: true });
    expect(before.numbers["weightKg"]).toEqual([{ day: TODAY, n: 83.4 }]);
    await open(on(1));
    const { id } = await its(on(1));
    expect(await reads()).toEqual(before);
    expect(await exported(id)).toEqual([]);
    // the last weight is nowhere but on the day it was taken
    expect(JSON.stringify(await readBlocks(db, a))).not.toContain("83.4");
    const tick = { at: instantAt(on(1), 615, clock), today: on(1) };
    await setEntryStatus(db, a, id, "done", tick);
    expect(await its(on(1))).toMatchObject({ status: "done", values: {} });
    const { numbers, door: ticked } = await reads();
    expect(numbers).toEqual(before.numbers);
    expect(before.door.ok && ticked.ok && ticked.measures).toEqual(
      before.door.ok && before.door.measures,
    );
    await setEntryNum(db, a, id, "weightKg", 82.9);
    expect((await reads()).numbers["weightKg"]).toEqual([
      { day: TODAY, n: 83.4 },
      { day: on(1), n: 82.9 },
    ]);
    // the day after it asks again
    await open(on(2));
    expect((await its(on(2))).values).toEqual({});
  });
});
