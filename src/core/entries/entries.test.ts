import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { loadDay } from "../day";
import { logicalDay } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry, type KindInput, kindSchema } from "../kinds";
import {
  checkEntry,
  createEntry,
  readingOf,
  enterable,
  readEntry,
  readTrash,
  restoreEntry,
  setEntryServings,
  setEntryLineQuantity,
  addEntryLine,
  removeEntryLine,
  setEntryChoice,
  setEntryNote,
  setEntryNum,
  setEntryStatus,
  setEntryTime,
  setEntryEnd,
  statusAt,
  swapPlannedStart,
  linkEntryItem,
  trashEntry,
  moveEntry,
  trashPlanned,
  updateEntry,
  type EntryInput,
} from "./index";

const reg = kindRegistry();
const rome = { timeZone: "Europe/Rome", boundaryMin: 240 };
const input = (over: Partial<EntryInput> = {}): EntryInput => ({
  day: "2026-10-15",
  status: "done",
  startMin: null,
  endMin: null,
  values: {},
  note: "",
  ...over,
});

describe("an entry typed by hand", () => {
  it("keeps numbers exact, with a decimal comma, and checks the kind's bounds", () => {
    const ok = checkEntry(
      reg.get("weigh_in"),
      input({ startMin: 8 * 60 + 14, values: { weightKg: "75,6", fasted: "true" } }),
      rome,
    );
    expect(ok).toEqual({
      ok: true,
      entry: {
        kind: "weigh_in",
        day: "2026-10-15",
        status: "done",
        startAt: new Date("2026-10-15T06:14:00Z"),
        endAt: null,
        note: "",
        values: [
          { field: "weightKg", num: "75.6" },
          { field: "fasted", bool: true },
        ],
      },
    });
    const bad = (values: Record<string, string>) =>
      checkEntry(reg.get("weigh_in"), input({ values }), rome);
    expect(bad({})).toEqual({ ok: false, errors: { weightKg: "required" } });
    expect(bad({ weightKg: "abc" })).toEqual({
      ok: false,
      errors: { weightKg: "number" },
    });
    expect(bad({ weightKg: "500" })).toEqual({ ok: false, errors: { weightKg: "max" } });
    expect(bad({ weightKg: "75,12345" })).toEqual({
      ok: false,
      errors: { weightKg: "number" },
    });
  });

  it("checks scales, integers and choices", () => {
    const c = (kind: string, values: Record<string, string>) =>
      checkEntry(reg.get(kind), input({ values }), rome);
    expect(c("checkin", { mood: "6" })).toEqual({ ok: false, errors: { mood: "max" } });
    expect(c("checkin", { mood: "3.5" })).toEqual({
      ok: false,
      errors: { mood: "integer" },
    });
    expect(c("water", { ml: "250.5" })).toEqual({ ok: false, errors: { ml: "integer" } });
    expect(
      checkEntry(
        reg.get("activity"),
        input({ startMin: 600, values: { category: "nap" } }),
        rome,
      ),
    ).toEqual({
      ok: false,
      errors: { category: "choice" },
    });
    expect(c("checkin", { mood: "4", moment: "morning" })).toMatchObject({ ok: true });
  });

  it("needs an interval's start, and its end after it; a night's bed is the day before", () => {
    const sleep = reg.get("sleep");
    expect(checkEntry(sleep, input(), rome)).toEqual({
      ok: false,
      errors: { start: "start_required" },
    });
    expect(checkEntry(sleep, input({ startMin: 480, endMin: 480 }), rome)).toEqual({
      ok: false,
      errors: { end: "end_before_start" },
    });
    const night = checkEntry(sleep, input({ startMin: -30, endMin: 7 * 60 }), rome);
    expect(night).toMatchObject({
      ok: true,
      entry: {
        startAt: new Date("2026-10-14T21:30:00Z"),
        endAt: new Date("2026-10-15T05:00:00Z"),
      },
    });
  });

  it("enters the plain kinds here, not the composite, child or pantry ones", () => {
    const keys = reg.all.filter(enterable).map((k) => k.key);
    expect(keys).toContain("water");
    expect(keys).toContain("sleep");
    for (const k of [
      "meal",
      "batch",
      "session",
      "session_exercise",
      "purchase",
      "movement",
    ])
      expect(keys).not.toContain(k);
  });

  it("takes a user's own kind by the same rules", () => {
    const def: KindInput = {
      key: "pushups",
      family: "train",
      domain: "training",
      shape: "instant",
      entry: "quick",
      fields: [{ key: "reps", type: "integer", min: 1, required: true }],
    };
    const kind = kindSchema.parse(def);
    expect(enterable(kind)).toBe(true);
    expect(checkEntry(kind, input({ values: { reps: "0" } }), rome)).toEqual({
      ok: false,
      errors: { reps: "min" },
    });
  });
});

describe("writing an entry", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());

  it("writes it with its values; it shows on the owner's day only", async () => {
    const checked = checkEntry(
      reg.get("water"),
      input({ startMin: 10 * 60, values: { ml: "500" }, note: " dopo la corsa " }),
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!checked.ok) throw new Error("expected a valid entry");
    const id = await createEntry(db, a, checked.entry);
    const day = await loadDay(db, a, "2026-10-15");
    expect(day.untimed).toEqual([]);
    expect(day.timed).toHaveLength(1);
    expect(day.timed[0]).toMatchObject({
      id,
      status: "done",
      source: "typed",
      note: "dopo la corsa",
      values: { ml: "500.0000" },
    });
    expect((await loadDay(db, b, "2026-10-15")).timed).toEqual([]);
  });

  it("MOD-11: a drink's ml changed in place, within the type's bounds, only by its owner", async () => {
    const c = checkEntry(
      reg.get("water"),
      input({ startMin: 9 * 60, values: { ml: "500" } }),
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!c.ok) throw new Error("expected a valid entry");
    const id = await createEntry(db, a, c.entry);
    const ml = async () => Number((await readEntry(db, a, id))?.values["ml"]);
    expect(await setEntryNum(db, a, id, "ml", 300)).toBe(500);
    expect(await ml()).toBe(300);
    expect(await setEntryNum(db, b, id, "ml", 100)).toBeUndefined();
    expect(await setEntryNum(db, a, id, "ml", 0)).toBeUndefined();
    expect(await setEntryNum(db, a, id, "ml", 6000)).toBeUndefined();
    expect(await setEntryNum(db, a, id, "ml", 2.5)).toBeUndefined();
    expect(await setEntryNum(db, a, id, "nope", 10)).toBeUndefined();
    // a number its type requires is never taken away
    expect(await setEntryNum(db, a, id, "ml", null)).toBeUndefined();
    expect(await ml()).toBe(300);
  });

  it("MOD-11, PAT-13: a come stai's scale changed in place — a whole number from 1 to its top", async () => {
    const c = checkEntry(
      reg.get("checkin"),
      input({ startMin: 9 * 60, values: { mood: "3", energy: "2", stress: "2" } }),
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!c.ok) throw new Error("expected a valid entry");
    const id = await createEntry(db, a, c.entry);
    const mood = async () => Number((await readEntry(db, a, id))?.values["mood"]);
    expect(await setEntryNum(db, a, id, "mood", 5)).toBe(3);
    expect(await mood()).toBe(5);
    expect(await setEntryNum(db, a, id, "mood", 6)).toBeUndefined();
    expect(await setEntryNum(db, a, id, "mood", 0)).toBeUndefined();
    expect(await setEntryNum(db, a, id, "mood", 2.5)).toBeUndefined();
    expect(await setEntryNum(db, b, id, "mood", 1)).toBeUndefined();
    expect(await mood()).toBe(5);
    // null takes a number away (the «Annulla» of a first save, Q-387 (a))
    expect(await setEntryNum(db, a, id, "mood", null)).toBe(5);
    expect((await readEntry(db, a, id))?.values["mood"]).toBeUndefined();
    expect(await setEntryNum(db, b, id, "mood", null)).toBeUndefined();
  });

  it("Q-386 (a), Q-51 (a): a yes/no and a choice changed on their tiles — only their type, only by the owner", async () => {
    const w = checkEntry(
      reg.get("weigh_in"),
      input({ startMin: 7 * 60, values: { weightKg: "80", fasted: "true" } }),
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!w.ok) throw new Error("expected a valid entry");
    const id = await createEntry(db, a, w.entry);
    const values = async () => (await readEntry(db, a, id))?.values ?? {};
    expect(await setEntryChoice(db, a, id, "fasted", false)).toBe(true);
    expect(await setEntryChoice(db, a, id, "afterToilet", true)).toBeNull();
    expect((await values())["fasted"]).toBe(false);
    expect((await values())["afterToilet"]).toBe(true);
    // not his, not a yes/no, not its kind of value: nothing changes
    expect(await setEntryChoice(db, b, id, "fasted", true)).toBeUndefined();
    expect(await setEntryChoice(db, a, id, "weightKg", true)).toBeUndefined();
    expect(await setEntryChoice(db, a, id, "fasted", "yes")).toBeUndefined();
    expect(await setEntryChoice(db, a, id, "nope", true)).toBeUndefined();
    // «Annulla» of a value that was not there takes it away
    expect(await setEntryChoice(db, a, id, "afterToilet", null)).toBe(true);
    expect((await values())["afterToilet"]).toBeUndefined();
    expect((await values())["fasted"]).toBe(false);

    const c = checkEntry(
      reg.get("checkin"),
      input({
        startMin: 9 * 60,
        values: { mood: "3", energy: "2", stress: "2", moment: "morning" },
      }),
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!c.ok) throw new Error("expected a valid entry");
    const cid = await createEntry(db, a, c.entry);
    expect(await setEntryChoice(db, a, cid, "moment", "evening")).toBe("morning");
    expect(await setEntryChoice(db, a, cid, "moment", "noon")).toBeUndefined();
    expect((await readEntry(db, a, cid))?.values["moment"]).toBe("evening");
  });

  it("Q-387 (a): the nota typed in its band — trimmed, taken away by empty, only by the owner", async () => {
    const w = checkEntry(
      reg.get("weigh_in"),
      input({ startMin: 7 * 60, values: { weightKg: "80" }, note: "dopo la corsa" }),
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!w.ok) throw new Error("expected a valid entry");
    const id = await createEntry(db, a, w.entry);
    const note = async () => (await readEntry(db, a, id))?.note;
    expect(await setEntryNote(db, a, id, "  a digiuno  ")).toBe("dopo la corsa");
    expect(await note()).toBe("a digiuno");
    // not his, too long: nothing changes
    expect(await setEntryNote(db, b, id, "x")).toBeUndefined();
    expect(await setEntryNote(db, a, id, "x".repeat(2001))).toBeUndefined();
    expect(await note()).toBe("a digiuno");
    // «Annulla» of a nota that was not there: empty
    expect(await setEntryNote(db, a, id, "")).toBe("a digiuno");
    expect(await note()).toBe("");
  });

  it("MOD-15: the time decides — after now + 20 min previsto, at now or before fatto; saltato stays", async () => {
    const now = new Date("2026-11-15T15:00:00Z");
    const at = (min: number) => new Date(now.getTime() + min * 60_000);
    expect(statusAt("done", at(60), now)).toBe("planned");
    expect(statusAt("done", at(1), now)).toBe("done"); // «adesso» rounded up to the minute
    expect(statusAt("done", at(-60), now)).toBe("done");
    expect(statusAt("done", null, now)).toBe("done");
    expect(statusAt("skipped", at(60), now)).toBe("skipped");
    // His 20 Nov: at now or before it is fatto, whatever was tapped; the slack is 20 minutes.
    expect(statusAt("planned", at(-60), now)).toBe("done");
    expect(statusAt("done", at(15), now)).toBe("done");
    expect(statusAt("done", at(25), now)).toBe("planned");
    // The day's half, at the form's check: a day to come with no time is previsto too;
    // today and a past day keep «fatto».
    const rome = { timeZone: "Europe/Rome", boundaryMin: 240 };
    const on = (day: string) => {
      const r = checkEntry(
        reg.get("water"),
        { ...input({ startMin: null, values: { ml: "250" } }), day, status: "done" },
        rome,
        now,
      );
      if (!r.ok) throw new Error("expected a valid entry");
      return r.entry.status;
    };
    expect(on("2026-11-16")).toBe("planned");
    expect(on("2026-11-15")).toBe("done");
    expect(on("2026-11-14")).toBe("done");
    // Written through the repository with the real clock: an hour from now is previsto.
    const c = checkEntry(
      reg.get("water"),
      input({
        day: logicalDay(new Date(), rome),
        startMin: 10 * 60,
        values: { ml: "250" },
      }),
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!c.ok) throw new Error("expected a valid entry");
    const later = new Date(Date.now() + 3_600_000);
    const id = await createEntry(db, a, { ...c.entry, status: "done", startAt: later });
    expect((await readEntry(db, a, id))?.status).toBe("planned");
  });

  const planned = async (owner: Owner) => {
    const c = checkEntry(
      reg.get("water"),
      input({
        day: "2099-10-16",
        status: "planned",
        startMin: 600,
        values: { ml: "250" },
      }),
      rome,
    );
    if (!c.ok) throw new Error("expected a valid entry");
    return createEntry(db, owner, c.entry);
  };
  const statusOn = async (owner: Owner, id: string) =>
    (await loadDay(db, owner, "2099-10-16")).timed.find((i) => i.id === id)?.status;

  it("ticks a planned entry done, says what it was, and can put it back", async () => {
    const id = await planned(a);
    expect(await setEntryStatus(db, a, id, "done")).toBe("planned");
    expect(await statusOn(a, id)).toBe("done");
    expect(await setEntryStatus(db, a, id, "planned")).toBe("done");
    expect(await setEntryStatus(db, a, id, "skipped")).toBe("planned");
    expect(await statusOn(a, id)).toBe("skipped");
  });

  it("«ora della spunta»: ticked done today it takes the tick's time; Undo puts the planned one back", async () => {
    const id = await planned(a);
    const minute = async () =>
      (await loadDay(db, a, "2099-10-16")).timed.find((i) => i.id === id)?.minute;
    const plannedAt = await minute();
    const at = new Date("2099-10-16T06:30:00Z"); // 08:30 in Rome
    expect(await setEntryStatus(db, a, id, "done", { at, today: "2099-10-16" })).toBe(
      "planned",
    );
    expect(await minute()).toBe(8 * 60 + 30);
    expect(await setEntryStatus(db, a, id, "planned")).toBe("done");
    expect(await minute()).toBe(plannedAt);
    // A voce with no object gets one, once, and only his (proposal §31).
    const item = (
      await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog: "recipe", name: "Cena (Legs)" })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
    expect(await linkEntryItem(db, b, id, item)).toBe(false);
    expect(await linkEntryItem(db, a, id, item)).toBe(true);
    expect(await linkEntryItem(db, a, id, item)).toBe(false);
    // «tieni le 20:00» (proposal §23 Q2): the planned time back, still done; again = undo.
    await setEntryStatus(db, a, id, "done", { at, today: "2099-10-16" });
    expect(await swapPlannedStart(db, a, id)).not.toBeNull();
    expect(await minute()).toBe(plannedAt);
    expect(await swapPlannedStart(db, b, id)).toBeNull(); // not his
    await swapPlannedStart(db, a, id);
    expect(await minute()).toBe(8 * 60 + 30);
    expect(await setEntryStatus(db, a, id, "planned")).toBe("done");
    expect(await minute()).toBe(plannedAt);
    expect(await swapPlannedStart(db, a, id)).toBeNull(); // planned: nothing to swap
    // Ticked on another day (yesterday's plan, today): the planned time stays.
    await setEntryStatus(db, a, id, "done", { at, today: "2026-10-17" });
    expect(await minute()).toBe(plannedAt);
  });

  it("passi: a count replaces the reading of its own minute, or the closing one; another minute is a reading of its own (BD-40, ACT-19)", async () => {
    const day = "2026-10-26";
    const steps = (n: string, startMin: number | null) => {
      const c = checkEntry(
        reg.get("steps"),
        input({ day, status: "done", startMin, values: { steps: n } }),
        rome,
      );
      if (!c.ok) throw new Error("expected valid steps");
      return c.entry;
    };
    expect(await readingOf(db, a, "steps", day, null)).toBeNull();
    const at8 = steps("9000", 20 * 60);
    const placed = await createEntry(db, a, at8);
    // the reading of 20:00 is found at 20:00 only: not as the closing one, not at 20:01
    expect(await readingOf(db, a, "steps", day, at8.startAt)).toBe(placed);
    expect(await readingOf(db, a, "steps", day, null)).toBeNull();
    expect(
      await readingOf(db, a, "steps", day, steps("1", 20 * 60 + 1).startAt),
    ).toBeNull();
    const id = await createEntry(db, a, steps("12000", null));
    expect(await readingOf(db, a, "steps", day, null)).toBe(id);
    expect(await readingOf(db, b, "steps", day, null)).toBeNull();
    await updateEntry(db, a, id, steps("18000", null), ["steps", "walkingMin"]);
    const loaded = await loadDay(db, a, day);
    const all = [...loaded.timed, ...loaded.untimed].filter(
      (i) => i.kind.key === "steps",
    );
    expect(all.map((i) => Number(i.values["steps"])).sort()).toEqual([18000, 9000]);
  });

  it("moves an entry to the trash and back", async () => {
    const id = await planned(a);
    expect(await trashEntry(db, a, id)).toBe(true);
    expect(await statusOn(a, id)).toBeUndefined();
    expect((await readTrash(db, a, new Date())).map((t) => t.id)).toContain(id);
    expect(await readTrash(db, b, new Date())).toEqual([]);
    expect(
      (await readTrash(db, a, new Date(Date.now() + 31 * 86_400_000))).map((t) => t.id),
    ).not.toContain(id);
    expect(await trashEntry(db, a, id)).toBe(false);
    expect(await setEntryStatus(db, a, id, "done")).toBeNull();
    expect(await restoreEntry(db, a, id)).toBe(true);
    expect(await statusOn(a, id)).toBe("planned");
    expect(await restoreEntry(db, a, id)).toBe(false);
  });

  it("moves a planned entry, not a done one nor another person's", async () => {
    const id = await planned(a);
    const at = new Date("2099-10-16T16:00:00Z");
    expect(await moveEntry(db, a, id, at, null)).toBe(true);
    expect(await moveEntry(db, b, id, at, null)).toBe(false);
    await setEntryStatus(db, a, id, "done");
    expect(await moveEntry(db, a, id, at, null)).toBe(false);
  });

  it("sets a voce's time on its own day, or none, answering the old one (his §241 (j), MOD-15)", async () => {
    const id = await planned(a);
    const day = async () => {
      const d = await loadDay(db, a, "2099-10-16");
      return {
        minute: d.timed.find((i) => i.id === id)?.minute,
        untimed: d.untimed.some((i) => i.id === id),
      };
    };
    expect(await setEntryTime(db, a, id, 13 * 60 + 30, rome)).toBe(600);
    expect(await day()).toEqual({ minute: 810, untimed: false });
    // before the 04:00 boundary: the night after, still this day
    expect(await setEntryTime(db, a, id, 90, rome)).toBe(810);
    expect(await day()).toEqual({ minute: 1440 + 90, untimed: false });
    expect(await setEntryTime(db, a, id, null, rome)).toBe(90);
    expect(await day()).toEqual({ minute: undefined, untimed: true });
    expect(await setEntryTime(db, a, id, 600, rome)).toBeNull();
    expect(await statusOn(a, id)).toBe("planned");
    expect(await setEntryTime(db, b, id, 700, rome)).toBeUndefined();
    expect(await setEntryTime(db, a, id, 1440, rome)).toBeUndefined();
  });

  it("sets a night's bed or wake against its other end, answering the old one (Q-387 (a))", async () => {
    const night = checkEntry(
      reg.get("sleep"),
      input({ day: "2026-11-28", startMin: 43, endMin: 8 * 60 + 44 }),
      rome,
    );
    if (!night.ok) throw new Error("not checked");
    const id = await createEntry(db, a, night.entry);
    const span = async () => {
      const [r] = await db
        .select({ s: s.entries.startAt, e: s.entries.endAt, d: s.entries.day })
        .from(s.entries)
        .where(eq(s.entries.id, id));
      return [r!.s!.toISOString(), r!.e!.toISOString(), r!.d];
    };
    // a bed before midnight: the evening before, not the evening of its day
    expect(await setEntryEnd(db, a, id, "start", 23 * 60 + 30, rome)).toBe(43);
    expect(await span()).toEqual([
      "2026-11-27T22:30:00.000Z",
      "2026-11-28T07:44:00.000Z",
      "2026-11-28",
    ]);
    expect(await setEntryEnd(db, a, id, "end", 6 * 60 + 25, rome)).toBe(8 * 60 + 44);
    expect((await span())[1]).toBe("2026-11-28T05:25:00.000Z");
    // «Annulla»: the old minute back
    expect(await setEntryEnd(db, a, id, "start", 43, rome)).toBe(23 * 60 + 30);
    expect((await span())[0]).toBe("2026-11-27T23:43:00.000Z");
    expect(await setEntryEnd(db, b, id, "end", 400, rome)).toBeUndefined();
    expect(await setEntryEnd(db, a, id, "end", 1440, rome)).toBeUndefined();
    expect(await setEntryEnd(db, a, await planned(a), "end", 400, rome)).toBeUndefined();
  });

  it("never changes another person's entry", async () => {
    const id = await planned(a);
    expect(await setEntryStatus(db, b, id, "done")).toBeNull();
    expect(await trashEntry(db, b, id)).toBe(false);
    expect(await statusOn(a, id)).toBe("planned");
    await trashEntry(db, a, id);
    expect(await restoreEntry(db, b, id)).toBe(false);
  });

  it("«Togli i previsti»: only the planned ones, only the owner's", async () => {
    const [p1, p2, done, other] = [
      await planned(a),
      await planned(a),
      await planned(a),
      await planned(b),
    ];
    await setEntryStatus(db, a, done, "done");
    expect((await trashPlanned(db, a, [p1, p2, done, other])).sort()).toEqual(
      [p1, p2].sort(),
    );
    expect(await statusOn(a, done)).toBe("done");
    expect(await statusOn(b, other)).toBe("planned");
    expect(await trashPlanned(db, a, [])).toEqual([]);
  });

  it("edits an entry's managed fields and times; a field the form does not show stays", async () => {
    const weigh = reg.get("weigh_in");
    const first = checkEntry(
      weigh,
      input({
        day: "2099-10-16",
        startMin: 480,
        values: { weightKg: "75,6", waistCm: "80" },
      }),
      rome,
    );
    if (!first.ok) throw new Error("expected a valid entry");
    const id = await createEntry(db, a, first.entry);
    const edit = checkEntry(
      weigh,
      input({
        day: "2099-10-16",
        startMin: 500,
        values: { weightKg: "75,2" },
        note: "dopo",
      }),
      rome,
    );
    if (!edit.ok) throw new Error("expected a valid edit");
    expect(await updateEntry(db, a, id, edit.entry, ["weightKg", "fasted"])).toBe(true);
    const e = await readEntry(db, a, id);
    expect(e).toMatchObject({
      minute: 500,
      note: "dopo",
      values: { weightKg: "75.2000", waistCm: "80.0000" },
    });
    expect(await updateEntry(db, b, id, edit.entry, ["weightKg"])).toBe(false);
    expect(await readEntry(db, b, id)).toBeNull();
  });

  it("sets a meal's servings from the day's −/+, answers the old one for Undo, and only on meals", async () => {
    const meal = checkEntry(
      reg.get("meal"),
      input({ startMin: 13 * 60, values: { role: "lunch" } }),
      rome,
    );
    if (!meal.ok) throw new Error("expected a valid meal");
    const id = await createEntry(db, a, meal.entry);
    const servings = async () => (await readEntry(db, a, id))?.values["servings"];
    expect(await setEntryServings(db, a, id, "1.5")).toBeNull();
    expect(Number(await servings())).toBe(1.5);
    expect(await setEntryServings(db, a, id, "1")).toBe("1.5");
    expect(await servings()).toBeUndefined();
    expect(await setEntryServings(db, a, id, "0")).toBeUndefined();
    expect(await setEntryServings(db, a, id, "21")).toBeUndefined();
    expect(await setEntryServings(db, b, id, "2")).toBeUndefined();
    const water = await planned(a);
    expect(await setEntryServings(db, a, water, "2")).toBeUndefined();
  });

  it("changes one line's quantity of a meal on the day, only that voce, old one back for Undo (his §261; FD-93)", async () => {
    const meal = checkEntry(
      reg.get("meal"),
      input({ startMin: 13 * 60, values: { role: "lunch" } }),
      rome,
    );
    if (!meal.ok) throw new Error("expected a valid meal");
    const id = await createEntry(db, a, meal.entry);
    const [line] = (await db
      .insert(s.entryLines)
      .values({
        userId: a.id,
        entryId: id,
        position: 0,
        name: "Riso",
        quantity: "80",
        unit: "g",
      })
      .returning({ id: s.entryLines.id })) as [{ id: string }];
    const q = async () =>
      Number(
        (await db.select().from(s.entryLines).where(eq(s.entryLines.id, line.id)))[0]!
          .quantity,
      );
    expect(await setEntryLineQuantity(db, a, id, line.id, 120)).toBe("80");
    expect(await q()).toBe(120);
    expect(await setEntryLineQuantity(db, a, id, line.id, 0)).toBeUndefined();
    expect(await setEntryLineQuantity(db, a, id, line.id, 6000)).toBeUndefined();
    expect(await setEntryLineQuantity(db, b, id, line.id, 50)).toBeUndefined();
    expect(await q()).toBe(120);
    const water = await planned(a);
    expect(await setEntryLineQuantity(db, a, water, line.id, 50)).toBeUndefined();
  });

  it("adds and removes a line on the day, that voce only; Annulla puts back its own snapshot (his §261)", async () => {
    const meal = checkEntry(
      reg.get("meal"),
      input({ startMin: 13 * 60, values: { role: "lunch" } }),
      rome,
    );
    if (!meal.ok) throw new Error("expected a valid meal");
    const id = await createEntry(db, a, meal.entry);
    const riso = {
      itemId: null,
      productId: null,
      name: "Riso",
      quantity: "80",
      unit: "g",
      per100: { kcal: "350", protein: "7" },
    };
    const first = await addEntryLine(db, a, id, riso);
    const second = await addEntryLine(db, a, id, {
      ...riso,
      name: "Olio",
      quantity: "10",
      per100: { kcal: "884" },
    });
    expect(first && second).toBeTruthy();
    const lines = async () => (await readEntry(db, a, id))?.lines ?? [];
    expect((await lines()).map((l) => l.name)).toEqual(["Riso", "Olio"]);
    const gone = await removeEntryLine(db, a, id, first!);
    expect(gone).toEqual(riso);
    expect((await lines()).map((l) => l.name)).toEqual(["Olio"]);
    expect(await addEntryLine(db, a, id, gone!)).toBeTruthy();
    const back = (await lines()).find((l) => l.name === "Riso");
    expect(Number(back?.values["kcal"])).toBe(350);
    expect(await removeEntryLine(db, b, id, second!)).toBeUndefined();
    expect(await addEntryLine(db, b, id, riso)).toBeUndefined();
    expect(await addEntryLine(db, a, id, { ...riso, quantity: "0" })).toBeUndefined();
  });
});
