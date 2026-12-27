// What a repeat of a kind alone never takes away nor puts twice (W-283, PL-44): a number or a note
// the user typed on its reminder; the one put by hand that stands for it, in its part of the day or
// moved from its hour; the length of a night with no hour yet.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadDay } from "../day";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import {
  createEntry,
  setEntryChoice,
  setEntryNote,
  setEntryNum,
  setEntryStatus,
  setEntryTime,
  trashEntry,
  updateEntry,
} from "../entries";
import { readNumberFields } from "../goals";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { dayBlocks, readPlanInput } from "./day-blocks";
import { readRepeat, repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { clock, EVERY_DAY, NOW, on, p, TODAY } from "./test-repeat";
import { writeDayPlan } from "./write-day";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let food: string;
let n = 0;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  [db, close] = [t.db as unknown as Db, t.close];
});
afterAll(() => close());
beforeEach(async () => {
  a = ownerFromVerifiedSession(
    await createTestUser(db as never, `kept${(n += 1)}@example.test`),
  );
  const [oats] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "food", name: "Avena" })
    .returning({ id: s.catalogItems.id });
  food = oats!.id;
});

const [SEVEN, TEN, NOON] = [420, 600, 720];
const MORNING: RepeatWhen = { days: EVERY_DAY, at: { part: "morning" } };
const at = (minute: number, days = EVERY_DAY): RepeatWhen => ({ days, at: { minute } });
const put = (
  kind: string,
  day: IsoDate,
  minute: number,
  status: "done" | "planned" = "planned",
  lasts = 0,
) =>
  createEntry(
    db,
    a,
    {
      ...{ kind, day, status, note: "" },
      values: kind === "water" ? [{ field: "ml", num: "500" }] : [],
      startAt: instantAt(day, kind === "sleep" ? minute - lasts : minute, clock),
      endAt: lasts
        ? instantAt(day, kind === "sleep" ? minute : minute + lasts, clock)
        : null,
      ...(kind === "meal"
        ? {
            lines: [
              {
                ...{ itemId: food, productId: null, name: "Avena", quantity: "60" },
                ...{ unit: "g", per100: { kcal: "370" } },
              },
            ],
          }
        : {}),
    },
    NOW,
  );
const repeat = async (id: string, when: RepeatWhen) => {
  const r = await repeatEntry(db, a, { ...p, id, when, amounts: false });
  if (!r.ok) throw new Error(r.refused);
  return r.blockId;
};
const items = async (day: IsoDate) => {
  await writeDayPlan(db, a, day, clock);
  const d = await loadDay(db, a, day);
  return [...d.timed, ...d.untimed];
};
const rows = async (day: IsoDate) =>
  (await items(day)).map((i) => [i.minute, i.status, i.source]);
/** What a coming day still gets from the repeats. */
const fills = async (day: IsoDate) => {
  const input = await readPlanInput(db, a, day, clock);
  const d = await loadDay(db, a, day);
  const there = [...d.timed, ...d.untimed].map((i) => ({
    ...{ id: i.id, day, kind: i.kind.key, itemId: null, category: null },
    ...{ minute: i.minute, status: i.status, blockId: i.blockId },
    foods: i.lines.flatMap((l) => (l.itemId ? [l.itemId] : [])),
  }));
  return dayBlocks({ ...input, day, voci: there, kindOf: () => null }).length;
};
/** A repeat from `TODAY`, tomorrow's row written; its id. */
const reminder = async (kind: string, when = at(TEN)) => {
  const first = await put(kind, TODAY, TEN, "done");
  await repeat(first, when);
  return { first, id: (await items(on(1)))[0]!.id };
};
/** Now, on the reminder's day. */
const then = (minute: number) => instantAt(on(1), minute, clock);
const WEEKDAY_OFF = EVERY_DAY.filter((d) => d !== 4); // on(1) is a Thursday

describe("a value typed on a reminder is never lost", () => {
  const TYPED: Record<string, (id: string, now: Date) => Promise<unknown>> = {
    weigh_in: (id, now) => setEntryNum(db, a, id, "weightKg", 82.9, undefined, now),
    measurements: (id, now) => setEntryNum(db, a, id, "waistCm", 91, undefined, now),
    checkin: (id, now) => setEntryChoice(db, a, id, "moment", "morning", now),
    journal: (id, now) => setEntryNote(db, a, id, "dormito male", now),
  };
  it.each(Object.keys(TYPED))(
    "%s: typed, it is done at that moment; one «Annulla»; stopped or its weekday off, it stays",
    async (kind) => {
      for (const last of [
        (id: string) => stopRepeat(db, a, { ...p, today: on(1), id }),
        (id: string) =>
          repeatEntry(db, a, {
            ...{ ...p, today: on(1), id, amounts: false },
            when: at(TEN, WEEKDAY_OFF),
          }),
      ]) {
        const { first, id } = await reminder(kind);
        const before = await ownerTables(db, a);
        const { changes } = await recorded(() => TYPED[kind]!(id, then(660)));
        const [done] = await items(on(1));
        expect(done).toMatchObject({ id, status: "done", minute: 660 });
        expect(await undo(db, a, changes)).toMatchObject({ ok: true });
        expect(await ownerTables(db, a)).toEqual(before);
        await TYPED[kind]!(id, then(660));
        await last(first);
        expect((await items(on(1))).map((i) => i.id)).toEqual([id]);
        await trashEntry(db, a, id);
        await stopRepeat(db, a, { ...p, id: first });
      }
    },
  );

  it("a peso typed is in the week's numbers at once", async () => {
    const { id } = await reminder("weigh_in");
    await setEntryNum(db, a, id, "weightKg", 82.9, undefined, then(660));
    const got = await readNumberFields(db, a, "weigh_in", ["weightKg"], on(1), on(1));
    expect(got["weightKg"]).toEqual([{ day: on(1), n: 82.9 }]);
  });

  it("on a day to come nothing has happened yet: still planned, and never binned (MOD-15)", async () => {
    for (const kind of ["weigh_in", "journal"]) {
      const { first, id } = await reminder(kind);
      await TYPED[kind]!(id, NOW);
      expect((await items(on(1)))[0]).toMatchObject({ status: "planned" });
      await stopRepeat(db, a, { ...p, id: first });
      expect((await items(on(1))).map((i) => i.id)).toEqual([id]);
      await trashEntry(db, a, id);
    }
  });

  it("a nota written for an hour still to come waits for its tick (MOD-15); at its hour it is said", async () => {
    const id = await put("journal", on(1), NOON);
    await setEntryNote(db, a, id, "chiavi", then(TEN));
    expect((await items(on(1)))[0]).toMatchObject({ status: "planned", minute: NOON });
    await trashEntry(db, a, id);
    const { id: evening } = await reminder("journal", {
      ...{ days: EVERY_DAY, at: { part: "evening" } },
    });
    await setEntryNote(db, a, evening, "chiavi", then(TEN));
    expect((await items(on(1)))[0]).toMatchObject({ status: "planned", minute: null });
  });

  it("a night's quality typed while planned stays; an untouched reminder goes as before", async () => {
    const slept = await put("sleep", TODAY, SEVEN, "done", 485);
    await repeat(slept, at(SEVEN));
    const [night] = await items(on(1));
    await setEntryNum(db, a, night!.id, "quality", 4, undefined, then(TEN));
    await stopRepeat(db, a, { ...p, id: slept });
    expect((await items(on(1))).map((i) => i.status)).toEqual(["planned"]);
    const { first } = await reminder("weigh_in");
    await stopRepeat(db, a, { ...p, id: first });
    expect((await items(on(1))).map((i) => i.kind.key)).toEqual(["sleep"]);
  });
});

describe("one put by hand stands for the repeat, as a pasto's", () => {
  const MANY = ["meal", "water", "checkin", "journal"];
  it.each(MANY)(
    "%s in a part of the day: an hour inside it is that one",
    async (kind) => {
      await repeat(await put(kind, TODAY, TEN, "done"), MORNING);
      expect(await fills(on(1))).toBe(1);
      const id = await put(kind, on(1), TEN);
      expect(await fills(on(1))).toBe(0);
      expect(await readRepeat(db, a, id, clock)).toMatchObject({
        at: { part: "morning" },
      });
      expect(await rows(on(1))).toEqual([[TEN, "planned", "typed"]]);
      await trashEntry(db, a, id);
      expect(await rows(on(1))).toEqual([]);
    },
  );
  it("an acqua elsewhere in the day is another glass", async () => {
    await repeat(await put("water", TODAY, TEN, "done"), MORNING);
    const id = await put("water", on(1), 900);
    expect(await fills(on(1))).toBe(1);
    expect(await readRepeat(db, a, id, clock)).toBeNull();
    // the night after the morning before: past midnight is no morning
    await put("water", on(1), 1500);
    expect(await fills(on(1))).toBe(1);
  });

  const now = then(TEN + 30);
  const AWAY: Record<string, (id: string) => Promise<unknown>> = {
    "moved to another hour": (id) => setEntryTime(db, a, id, NOON, clock, NOW),
    "moved on its sheet": (id) =>
      updateEntry(
        db,
        a,
        id,
        {
          ...{ kind: "water", day: on(1), status: "planned", note: "", values: [] },
          ...{ startAt: then(NOON), endAt: null },
        },
        [],
      ),
    "ticked at another": (id) =>
      setEntryStatus(db, a, id, "done", { at: now, today: on(1) }),
  };
  it.each(
    MANY.flatMap((k) =>
      Object.keys(AWAY)
        .filter((how) => k === "water" || !how.includes("sheet"))
        .map((how) => [k, how] as const),
    ),
  )("%s at its hour, %s: still one", async (kind, how) => {
    const first = await put(kind, TODAY, TEN, "done");
    await repeat(first, at(TEN));
    const id = await put(kind, on(1), TEN);
    const before = await ownerTables(db, a);
    const { changes } = await recorded(() => AWAY[how]!(id));
    expect(await fills(on(1))).toBe(0);
    expect((await items(on(1))).map((i) => i.id)).toEqual([id]);
    // the day after repeats
    expect(await fills(on(2))).toBe(1);
    expect(await undo(db, a, changes)).toMatchObject({ ok: true });
    expect(await ownerTables(db, a)).toEqual(before);
  });
});

describe("a night or a nap repeated in a part of the day has its own length", () => {
  const LASTS = { sleep: 485, nap: 25 };
  const its = async () => {
    const [i] = await items(on(1));
    const m = (t: Date | null) => t && (t.getTime() - then(0).getTime()) / 60_000;
    return [i!.status, m(i!.start), m(i!.end)];
  };
  const part = async (kind: "sleep" | "nap") => {
    await repeat(await put(kind, TODAY, SEVEN, "done", LASTS[kind]), MORNING);
    const [i] = await items(on(1));
    expect(await its()).toEqual(["planned", null, null]);
    return i!.id;
  };
  it.each([
    ["sleep", [SEVEN - 485, SEVEN]],
    ["nap", [SEVEN, SEVEN + 25]],
  ] as const)(
    "%s: given an hour, a night wakes there, a nap starts there",
    async (kind, given) => {
      const id = await part(kind);
      const tick = { at: then(TEN), today: on(1) };
      await setEntryTime(db, a, id, SEVEN, clock, NOW);
      expect(await its()).toEqual(["planned", ...given]);
      // ticked, it keeps its planned hours (Q-508 (a))
      await setEntryStatus(db, a, id, "done", tick);
      expect(await its()).toEqual(["done", ...given]);
      await setEntryStatus(db, a, id, "planned");
      await setEntryTime(db, a, id, null, clock, NOW);
      expect(await its()).toEqual(["planned", null, null]);
      await setEntryTime(db, a, id, SEVEN, clock, NOW);
      expect(await its()).toEqual(["planned", ...given]);
    },
  );
  it.each([
    ["sleep", [TEN - 485, TEN]],
    ["nap", [TEN - 25, TEN]],
  ] as const)(
    "%s ticked with no hour: it is just over, by one «Annulla»",
    async (kind, ticked) => {
      const id = await part(kind);
      const before = await ownerTables(db, a);
      const { changes } = await recorded(() =>
        setEntryStatus(db, a, id, "done", { at: then(TEN), today: on(1) }),
      );
      expect(await its()).toEqual(["done", ...ticked]);
      expect(await undo(db, a, changes)).toMatchObject({ ok: true });
      expect(await ownerTables(db, a)).toEqual(before);
      await setEntryStatus(db, a, id, "done", { at: then(TEN), today: on(1) });
      await setEntryStatus(db, a, id, "planned");
      expect(await its()).toEqual(["planned", null, null]);
      // on a day gone nobody knows when: none is made up (PRD-22)
      await setEntryStatus(db, a, id, "done", {
        at: instantAt(on(2), TEN, clock),
        today: on(2),
      });
      expect(await its()).toEqual(["done", null, null]);
    },
  );
});
