// A set saved or changed while another screen, or the tap before, changed it too (audit of 24 Dec:
// gym-2, gym-3, devices-3, undo-5). TR-13, ACT-13, ADR-0070, W-260.
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { asc, eq, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entries, trainingSets } from "../db/schema";
import { changes } from "../db/schema/changes";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEntry, readEntryWithDays } from "../entries/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { setEntryStatus } from "../entries/status";
import { revert, Writer, type Change } from "../verbs/writer";
import { call } from "../verbs/door";
import {
  addSet,
  changeSet,
  changeSide,
  checkChange,
  checkSet,
  createExercise,
  finishSession,
  removeSet,
  startSession,
  substituteExercise,
} from ".";
import { readTrainingHistory } from "./history";
import { finishSessionVerb } from "./session";
import { removeSetVerb, saveSetVerb } from "./sets";

const T0 = Date.parse("2026-12-23T17:00:00Z");
const at = (s: number) => new Date(T0 + s * 1000);
const set = (reps: number, kg = "40") => {
  const c = checkSet({
    reps: String(reps),
    loadKg: kg,
    rir: "",
    durationS: "",
    warmup: false,
  });
  if (!c.ok) throw new Error(c.error);
  return c.set;
};
const id = () => crypto.randomUUID();

describe("a set saved or changed from two screens", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let ex: string;
  let session: string;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());
  let n = 0;
  beforeEach(async () => {
    const made = await createExercise(db, a, "Rematore " + n++, {
      pattern: null,
      equipment: null,
      sides: "both",
    });
    if (made === "taken") throw new Error("taken");
    const sid = await startSession(db, a, {
      day: "2026-12-23",
      startAt: at(0),
      routineId: null,
      exerciseIds: [made.id],
    });
    session = sid;
    ex = (await readEntry(db, a, sid))!.children[0]!.id;
  });
  const rows = () =>
    db
      .select()
      .from(trainingSets)
      .where(eq(trainingSets.entryId, ex))
      .orderBy(asc(trainingSets.position));
  const counts = async () => (await rows()).map((r) => [r.position, r.reps, r.rir]);
  const change = async (c: Parameters<typeof checkChange>[0], position = 0) => {
    const r = checkChange(c);
    if (!r.ok) throw new Error(r.error);
    return changeSet(db, a, ex, position, r.set);
  };

  it("a session opens for its own user alone: what a phone keeps by its id is theirs", async () => {
    expect((await readEntryWithDays(db, a, session))?.item.id).toBe(session);
    expect(await readEntryWithDays(db, b, session)).toBeNull();
  });

  it("each number changed alone keeps the others as stored (gym-2)", async () => {
    await addSet(db, a, id(), ex, 0, set(8), at(40));
    expect(await change({ reps: "9" })).toBe(true);
    expect(await change({ rir: "2" })).toBe(true);
    expect(await change({ loadKg: "22,5", perDumbbell: true })).toBe(true);
    expect((await rows())[0]).toMatchObject({
      reps: 9,
      rir: 2,
      loadKg: "45.00",
      loadEntry: "per_dumbbell",
      durationS: null,
      warmup: false,
    });
    expect(await change({ rir: "" })).toBe(true);
    expect(await counts()).toEqual([[0, 9, null]]);
    expect(await change({ rir: "1" }, 7)).toBe(false);
  });

  it("a change is checked: a count taken away, a bad number, nothing at all", () => {
    expect(checkChange({ reps: "" })).toEqual({ ok: false, error: "empty" });
    expect(checkChange({ durationS: " " })).toEqual({ ok: false, error: "empty" });
    expect(checkChange({ perDumbbell: true })).toEqual({ ok: false, error: "empty" });
    expect(checkChange({ reps: "9,5" })).toEqual({ ok: false, error: "reps" });
    expect(checkChange({ rir: "11" })).toEqual({ ok: false, error: "rir" });
    expect(checkChange({ durationS: "30" })).toEqual({
      ok: true,
      set: { durationS: 30 },
    });
  });

  it("the RIR said of a pair keeps each side's count (gym-3)", async () => {
    await addSet(db, a, id(), ex, 0, set(10), at(90), {
      startedAt: at(0),
      sides: { leftEnd: at(40), rightStart: at(50), left: 8 },
    });
    await change({ rir: "1" });
    expect(await counts()).toEqual([
      [0, 8, 1],
      [1, 10, 1],
    ]);
  });

  it("a set ticked on a page that has not read the last one goes after it (devices-3)", async () => {
    for (const p of [0, 1, 2]) await addSet(db, a, id(), ex, p, set(10 - p), at(40 + p));
    expect(await addSet(db, a, id(), ex, 2, set(5), at(300))).toBe(3);
    // a pair takes two places: neither may be another's
    const sides = { leftEnd: at(420), rightStart: at(430) };
    const pair = { startedAt: at(400), sides };
    expect(await addSet(db, a, id(), ex, 3, set(4), at(450), pair)).toBe(4);
    expect(await counts()).toEqual([
      [0, 10, null],
      [1, 9, null],
      [2, 8, null],
      [3, 5, null],
      [4, 4, null],
      [5, 4, null],
    ]);
  });

  it("the same set sent twice is one, wherever it went", async () => {
    await addSet(db, a, id(), ex, 0, set(10), at(40));
    const mine = id();
    expect(await addSet(db, a, mine, ex, 0, set(8), at(100))).toBe(1);
    expect(await addSet(db, a, mine, ex, 0, set(7), at(110))).toBe(1);
    // nothing written the second time: what is there may be another device's change since
    expect(await counts()).toEqual([
      [0, 10, null],
      [1, 8, null],
    ]);
    await change({ reps: "12" }, 1);
    expect(await addSet(db, a, mine, ex, 0, set(8), at(100))).toBe(1);
    expect((await counts())[1]).toEqual([1, 12, null]);
    expect(await addSet(db, b, id(), ex, 2, set(7), at(120))).toBeNull();
  });

  it("a set taken off elsewhere stays off when the phone sends it again", async () => {
    const [mine, other] = [id(), id()];
    const send = () => addSet(db, a, mine, ex, 0, set(8), at(100));
    expect(await send()).toBe(0);
    expect(await removeSet(db, a, ex, 0)).toBe(true);
    expect(await send()).toBe("off");
    expect(await rows()).toEqual([]);
    // the same tap on another set, and another person's list, know nothing of it
    expect(await addSet(db, a, other, ex, 0, set(9), at(200))).toBe(0);
    expect(await addSet(db, b, mine, ex, 0, set(8), at(100))).toBeNull();
  });

  it("taken off elsewhere, the phone's clock ahead of the server's: it stays off", async () => {
    const mine = id();
    const ahead = () => new Date(Date.now() + 10 * 60_000);
    expect(await addSet(db, a, mine, ex, 0, set(8), ahead())).toBe(0);
    expect(await removeSet(db, a, ex, 0, mine)).toBe(true);
    expect(await addSet(db, a, mine, ex, 0, set(8), ahead())).toBe("off");
    expect(await rows()).toEqual([]);
  });

  it("a place let free before the sets there is not taken: a new set goes after them", async () => {
    for (const p of [0, 1]) await addSet(db, a, id(), ex, p, set(8), at(100 + p));
    expect(await removeSet(db, a, ex, 0)).toBe(true);
    // a page that never read those two asks for the first place
    expect(await addSet(db, a, id(), ex, 0, set(9), at(300))).toBe(2);
  });

  it("a change, a side, a «Togli» by the set's id never touch another in its place", async () => {
    const [mine, other] = [id(), id()];
    await addSet(db, a, mine, ex, 0, set(8), at(100));
    await removeSet(db, a, ex, 0);
    const sides = { leftEnd: at(220), rightStart: at(230) };
    await addSet(db, a, other, ex, 0, set(9), at(300), { startedAt: at(200), sides });
    const c = checkChange({ reps: "12" });
    if (!c.ok) throw new Error(c.error);
    expect(await changeSet(db, a, ex, 0, c.set, mine)).toBe(false);
    expect(await changeSide(db, a, ex, 0, "left", 3, mine)).toBe(false);
    expect(await removeSet(db, a, ex, 0, mine)).toBe(false);
    expect((await counts()).map((r) => r[1])).toEqual([9, 9]);
    expect(await changeSide(db, a, ex, 0, "left", 7, other)).toBe(true);
    expect((await counts()).map((r) => r[1])).toEqual([7, 9]);
    expect(await removeSet(db, a, ex, 0, other)).toBe(true);
    expect(await rows()).toEqual([]);
  });

  it("a pair sent twice, its first answer lost, is one pair with its own times", async () => {
    const mine = id();
    const pair = {
      startedAt: at(0),
      sides: { leftEnd: at(40), rightStart: at(50), left: 8 },
    };
    for (const _ of [1, 2])
      expect(await addSet(db, a, mine, ex, 0, set(10), at(90), pair)).toBe(0);
    expect((await rows()).map((r) => [r.reps, r.startedAt, r.endedAt])).toEqual([
      [8, at(0), at(40)],
      [10, at(50), at(90)],
    ]);
  });

  it("a set is stored only on the exercise it was done on", async () => {
    const other = { exerciseId: id() };
    expect(await addSet(db, a, id(), ex, 0, set(8), at(40), other)).toBeNull();
    expect(await rows()).toEqual([]);
    const own = { exerciseId: (await readEntry(db, a, session))!.children[0]!.item!.id };
    expect(await addSet(db, a, id(), ex, 0, set(8), at(40), own)).toBe(0);
  });

  /** Another device's set stored at `position` after the places are read, before the write. */
  const meanwhile = (position: number, given = id()) => {
    const { add } = Writer.prototype;
    const spy = vi.spyOn(Writer.prototype, "add");
    spy.mockImplementationOnce(async function (this: Writer, ...args) {
      await this.db.insert(trainingSets).values({
        id: given,
        userId: a.id,
        entryId: ex,
        position,
        reps: 5,
        done: true,
        endedAt: at(99),
      });
      return add.apply(this, args) as never;
    });
  };
  afterEach(() => void vi.restoreAllMocks());

  it("two devices save a new set at the same moment: both stored, the later one after", async () => {
    await addSet(db, a, id(), ex, 0, set(8), at(40));
    meanwhile(1);
    const into: Change[] = [];
    const input = { exerciseEntryId: ex, position: 1, set: set(10), at: at(100) };
    expect(await call(db, a, saveSetVerb, { ...input, opts: {} }, into, id())).toBe(2);
    expect((await counts()).map((r) => r[1])).toEqual([8, 5, 10]);
    // its own row alone is in the list of changes: undone, the other's stays
    expect((await revert(db, a, into)).ok).toBe(true);
    expect((await counts()).map((r) => r[1])).toEqual([8, 5]);
  });

  it.each([0, 1])(
    "a pair meets another device's set at its place %i: whole, after it",
    async (p) => {
      meanwhile(p);
      const pair = { startedAt: at(0), sides: { leftEnd: at(40), rightStart: at(50) } };
      const mine = id();
      expect(await addSet(db, a, mine, ex, 0, set(10), at(90), pair)).toBe(p + 1);
      expect((await rows()).map((r) => [r.position, r.side, r.id === mine])).toEqual([
        [p, null, false],
        [p + 1, "left", true],
        [p + 2, "right", false],
      ]);
    },
  );

  it("the same set asked twice at the same moment is one", async () => {
    const mine = id();
    meanwhile(0, mine);
    expect(await addSet(db, a, mine, ex, 0, set(10), at(90))).toBe(0);
    expect(await counts()).toEqual([[0, 5, null]]);
  });

  const statusOf = async () =>
    (await db.select().from(entries).where(eq(entries.id, ex)))[0]!;

  it("finished on another device, then the phone's set lands: it counts as one saved before", async () => {
    await finishSession(db, a, session, at(600));
    expect((await statusOf()).status).toBe("skipped");
    expect(await addSet(db, a, id(), ex, 0, set(8), at(40))).toBe(0);
    const { status, itemId } = await statusOf();
    expect(status).toBe("done");
    const h = await readTrainingHistory(db, a, [itemId!], id(), "2026-12-24");
    expect(h.byExercise.get(itemId!)?.map((s) => s.sets.length)).toEqual([1]);
  });

  it("«Finisci» while a set is being saved: its exercise is done, not skipped", async () => {
    const { add } = Writer.prototype;
    const end = { sessionId: session, endAt: at(600) };
    let waits = false;
    vi.spyOn(Writer.prototype, "add").mockImplementationOnce(async function (
      this: Writer,
      ...args
    ) {
      // one connection here: a «Finisci» of another waits when the save holds the session's row
      const held = (await this.db.execute(
        sql`select 1 from entries where id = ${session} and xmax::text = txid_current()::text`,
      )) as unknown as { rows: unknown[] };
      waits = held.rows.length > 0;
      if (!waits) await finishSessionVerb.write(new Writer(this.db, a), end, null);
      return add.apply(this, args) as never;
    });
    expect(await addSet(db, a, id(), ex, 0, set(8), at(40))).toBe(0);
    if (waits) await finishSession(db, a, session, end.endAt);
    expect((await statusOf()).status).toBe("done");
  });

  it("«Cambia» while a set is being saved: the set stays on the exercise it was done on", async () => {
    const other = await createExercise(db, a, "Lat machine", {
      pattern: null,
      equipment: null,
      sides: "both",
    });
    if (other === "taken") throw new Error("taken");
    const was = (await statusOf()).itemId!;
    const input = { exerciseEntryId: ex, position: 0, set: set(8), at: at(40) };
    const save = (w: Writer) =>
      saveSetVerb.write(w, { ...input, opts: { exerciseId: was } }, id());
    const { change } = Writer.prototype;
    const waits = new Error("«Cambia» waits for the save");
    vi.spyOn(Writer.prototype, "change").mockImplementationOnce(async function (
      this: Writer,
      ...args
    ) {
      // one connection here: a save of another waits when «Cambia» holds the session's row
      const held = (await this.db.execute(
        sql`select 1 from entries where id = ${session} and xmax::text = txid_current()::text`,
      )) as unknown as { rows: unknown[] };
      if (held.rows.length > 0) throw waits;
      await save(new Writer(this.db, a));
      return change.apply(this, args) as never;
    });
    const swap = () => substituteExercise(db, a, ex, other.id);
    const first = await swap().catch((e: unknown) => {
      if (e !== waits) throw e;
      return "waits";
    });
    if (first === "waits") {
      await db.transaction((tx) => save(new Writer(tx as unknown as Db, a)));
      expect(await swap()).toBeNull();
    }
    expect([(await rows()).length, (await statusOf()).itemId]).toEqual([1, was]);
  });

  it("an exercise he skips himself stays skipped with a set, until «Finisci»", async () => {
    await setEntryStatus(db, a, ex, "skipped");
    await addSet(db, a, id(), ex, 0, set(8), at(40));
    expect((await statusOf()).status).toBe("skipped");
    await finishSession(db, a, session, at(600));
    expect((await statusOf()).status).toBe("done");
  });

  describe("a request of a closed tab lands after a newer one of the same phone", () => {
    // an order is said once: each test is a phone of its own
    let phone = "";
    beforeEach(() => void (phone = id().slice(0, 24)));
    /** The phone's own order: the n-th write it sent. */
    const nth = (n: number, of = phone) => of + n.toString(16).padStart(11, "0");
    const say = (c: Parameters<typeof checkChange>[0], mine: string, order: string) => {
      const r = checkChange(c);
      if (!r.ok) throw new Error(r.error);
      return changeSet(db, a, ex, 0, r.set, mine, order);
    };
    const one = async () => {
      const mine = id();
      await addSet(db, a, mine, ex, 0, set(8), at(40));
      return mine;
    };
    const pair = async () => {
      const mine = id();
      const sides = { leftEnd: at(40), rightStart: at(50) };
      await addSet(db, a, mine, ex, 0, set(10), at(90), { startedAt: at(0), sides });
      return mine;
    };

    it("the newer number stays", async () => {
      const mine = await one();
      expect(await say({ reps: "10", loadKg: "50" }, mine, nth(2))).toBe(true);
      expect(await say({ reps: "9", loadKg: "45" }, mine, nth(1))).toBe(true);
      expect((await rows())[0]).toMatchObject({ reps: 10, loadKg: "50.00" });
      expect(await say({ reps: "11" }, mine, nth(3))).toBe(true);
      expect(await counts()).toEqual([[0, 11, null]]);
    });

    it("the newer one says the number stored: it stays too", async () => {
      const mine = await one();
      await say({ reps: "8" }, mine, nth(2));
      await say({ reps: "9" }, mine, nth(1));
      expect(await counts()).toEqual([[0, 8, null]]);
      await removeSet(db, a, ex, 0, mine);
      const two = await pair();
      await say({ reps: "10" }, two, nth(4));
      await say({ reps: "9" }, two, nth(3));
      expect((await counts()).map((r) => r[1])).toEqual([10, 10]);
    });

    it("another number of the set, or another set's, does not stop it", async () => {
      const mine = await one();
      const other = id();
      await addSet(db, a, other, ex, 1, set(5), at(90));
      await say({ rir: "1" }, mine, nth(3));
      const c = checkChange({ reps: "6" });
      if (c.ok) await changeSet(db, a, ex, 1, c.set, other, nth(4));
      await say({ reps: "9" }, mine, nth(2));
      expect(await counts()).toEqual([
        [0, 9, 1],
        [1, 6, null],
      ]);
    });

    it("a side's count: each side by itself", async () => {
      const mine = await pair();
      const side = (s: "left" | "right", n: number, k: number) =>
        changeSide(db, a, ex, 0, s, n, mine, nth(k));
      expect(await side("right", 7, 3)).toBe(true);
      expect(await side("right", 12, 2)).toBe(true);
      expect(await side("left", 9, 1)).toBe(true);
      expect((await counts()).map((r) => r[1])).toEqual([9, 7]);
    });

    it("a late «Togli»: a set changed since stays", async () => {
      const mine = await one();
      await say({ reps: "9" }, mine, nth(2));
      expect(await removeSet(db, a, ex, 0, mine, nth(1))).toBe(false);
      expect(await counts()).toEqual([[0, 9, null]]);
      expect(await removeSet(db, a, ex, 0, mine, nth(3))).toBe(true);
    });

    it("a late «Togli»: a set put back since («Annulla») stays, stored already", async () => {
      const mine = await one();
      // the «Togli» hangs; sent again, the set is there, and says it is to stay
      const again = (order: string) =>
        addSet(db, a, mine, ex, 0, set(8), at(40), {}, order);
      expect(await again(nth(2))).toBe(0);
      expect(await removeSet(db, a, ex, 0, mine, nth(1))).toBe(false);
      expect(await counts()).toEqual([[0, 8, null]]);
      // it says no number: one sent before it, and landed late, is stored
      expect(await say({ reps: "9" }, mine, nth(1))).toBe(true);
      expect(await counts()).toEqual([[0, 9, null]]);
      expect(await removeSet(db, a, ex, 0, mine, nth(3))).toBe(true);
      expect(await again(nth(4))).toBe("off");
      expect(await rows()).toEqual([]);
    });

    it("put back as its «Togli» lands: told it is off, never that it is stored", async () => {
      const mine = await one();
      const { change } = Writer.prototype;
      vi.spyOn(Writer.prototype, "change").mockImplementationOnce(async function (
        this: Writer,
        ...args
      ) {
        await this.db.delete(trainingSets).where(eq(trainingSets.id, mine));
        return change.apply(this, args) as never;
      });
      expect(await addSet(db, a, mine, ex, 0, set(8), at(40), {}, nth(2))).toBe("off");
    });

    it("between two phones the last to arrive wins, as before", async () => {
      // between the two others, never one of them: drawn, it was one 2 times in 256
      phone = "7" + phone.slice(1);
      const mine = await one();
      await say({ reps: "10" }, mine, nth(9));
      for (const [k, of] of ["0a", "ff"].entries()) {
        await say({ reps: String(20 + k) }, mine, nth(1, of + phone.slice(2)));
        expect((await rows())[0]!.reps).toBe(20 + k);
      }
    });

    it("a device can read these lines in the list of changes", async () => {
      const mine = await one();
      await say({ reps: "10" }, mine, nth(2));
      const all = await db.select({ id: changes.changeId }).from(changes);
      expect(all.filter((c) => c.id.startsWith(phone)).length).toBeGreaterThan(0);
      expect(all.every((c) => z.uuid().safeParse(c.id).success)).toBe(true);
    });
  });

  it("a set taken off and put back is the same row, all of it (undo-5)", async () => {
    await db.insert(trainingSets).values({
      userId: a.id,
      entryId: ex,
      position: 0,
      reps: 12,
      loadText: "elastico rosso",
      loadApprox: true,
      distanceM: "400.0",
      speedKmh: "9.50",
      inclinePct: "1.5",
      done: true,
    });
    const before = await rows();
    const into: Change[] = [];
    expect(
      await call(db, a, removeSetVerb, { exerciseEntryId: ex, position: 0 }, into),
    ).toBe(true);
    expect(await rows()).toEqual([]);
    expect((await revert(db, a, into)).ok).toBe(true);
    expect(await rows()).toEqual(before);
  });
});
