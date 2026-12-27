// A day taken out of a repeat by the entry planned by hand over it (PL-44, PL-40): the entry goes
// to the Cestino as that repeat's row, so the repeat stays out of that day alone, whatever is
// changed later, and no other repeat is hidden (`stands-for.ts`).
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import {
  addEntryLine,
  removeEntryLine,
  restoreEntry,
  setEntryStatus,
  trashEntry,
  trashPlanned,
  updateEntry,
} from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act, undo } from "../verbs";
import { defineVerb, run } from "../verbs/door";
import { recorded } from "../verbs/undo";
import { readBlocks } from "./blocks";
import { readPlanInput } from "./day-blocks";
import { repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { nameRow } from "./stands-for";
import { at8, clock, EVERY_DAY, on, p, repeatBed, TODAY } from "./test-repeat";
import { writeDayPlan } from "./write-day";

const [TOMORROW, FRIDAY] = [on(1), on(2)];
const every = (minute: number): RepeatWhen => ({ days: EVERY_DAY, at: { minute } });

describe("a day taken out of a repeat by hand (PL-44)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let food: string;
  let n = 0;
  let statements = 0;
  const { item, put, rows } = repeatBed(() => ({ db, a, food }));
  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    // a command's own statements too: they run inside its transaction
    const logger = { logQuery: () => void (statements += 1) };
    db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
    close = t.close;
  });
  afterAll(() => close());
  beforeEach(async () => {
    a = ownerFromVerifiedSession(
      await createTestUser(db as never, `out${(n += 1)}@example.test`),
    );
    food = await item("food", "Avena");
  });

  const repeat = (id: string, when = at8, amounts = false) =>
    repeatEntry(db, a, { id, when, amounts, ...p });
  const plan = (day: IsoDate, minute: number, what = food) =>
    put(day, "planned", what, minute);
  const write = (day = FRIDAY) => writeDayPlan(db, a, day, clock);
  const minutes = async (day = FRIDAY) =>
    (await rows(day)).map(
      (r) => (r.startAt!.getTime() - instantAt(day, 0, clock).getTime()) / 60_000,
    );
  const row = async (id: string) =>
    (await db.select().from(s.entries).where(eq(s.entries.id, id)))[0]!;
  /** Oats eaten today at eight, repeated from tomorrow. */
  const oats = async (when = at8) => {
    const id = await put(TODAY, "done");
    await repeat(id, when);
    return id;
  };
  /** The same at half past eight in the evening too, a repeat each. */
  const two = async () => {
    const id = await oats();
    await repeat(await plan(TODAY, 1230), every(1230));
    expect(await readBlocks(db, a)).toHaveLength(2);
    return id;
  };

  describe("the repeat is on the days it should be on", () => {
    it("a weekday added after: what was taken out of that day was never over the repeat", async () => {
      const id = await oats({ days: [3], at: { minute: 480 } });
      await trashEntry(db, a, await plan(FRIDAY, 540));
      await repeat(id);
      expect(await write()).toBe(1);
    });

    it("the foods changed after: what was taken out was another thing then", async () => {
      const id = await oats();
      const rice = await item("food", "Riso");
      await trashEntry(db, a, await plan(FRIDAY, 540, rice));
      await db
        .update(s.entryLines)
        .set({ itemId: rice })
        .where(eq(s.entryLines.entryId, id));
      await repeat(id, at8, true);
      expect(await write()).toBe(1);
    });

    it("two hours, the one taken out stopped after: the other is still there", async () => {
      const id = await two();
      await trashEntry(db, a, await plan(FRIDAY, 480));
      await stopRepeat(db, a, { id, ...p });
      await write();
      expect(await minutes()).toEqual([1230]);
    });

    it("two hours, the one taken out moved onto the other after: that one is still there", async () => {
      const id = await two();
      await trashEntry(db, a, await plan(FRIDAY, 480));
      await repeat(id, every(1230));
      await write();
      expect(await minutes()).toEqual([1230]);
    });

    it("two hours, one in the night: the one of that hour goes", async () => {
      await oats();
      await repeat(await plan(TODAY, 1470), every(30));
      await trashEntry(db, a, await plan(FRIDAY, 1470));
      await write();
      expect(await minutes()).toEqual([480]);
    });

    it("planned by hand, then «Annulla»: the repeat is back", async () => {
      await oats();
      const made = await recorded(() => plan(FRIDAY, 540));
      expect((await undo(db, a, made.changes)).ok).toBe(true);
      expect(await write()).toBe(1);
    });

    it("one eaten and then deleted: the repeat is still due", async () => {
      await oats();
      const own = await plan(FRIDAY, 540);
      await setEntryStatus(db, a, own, "done");
      await trashEntry(db, a, own);
      expect((await row(own)).blockId).toBeNull();
      expect(await write()).toBe(1);
    });

    it("asked on today's entry while one is still to begin: it begins the day after", async () => {
      const id = await put(TODAY, "done");
      await repeat(await plan(on(5), 480));
      await repeat(id);
      expect((await readBlocks(db, a)).map((b) => b.from)).toEqual([TOMORROW]);
      // its own now: changed, it keeps the day it began
      await repeat(id, every(555));
      expect((await readBlocks(db, a)).map((b) => b.from)).toEqual([TOMORROW]);
    });
  });

  describe("the repeat stays out of the day it was taken out of", () => {
    it("the taking out undone: the one by hand alone, no name on it; put again and taken out: none", async () => {
      await oats();
      const own = await plan(FRIDAY, 540);
      const before = await row(own);
      const out = await recorded(() => trashEntry(db, a, own));
      expect((await row(own)).blockId).toBe((await readBlocks(db, a))[0]!.id);
      expect((await undo(db, a, out.changes)).ok).toBe(true);
      expect(await row(own)).toEqual(before);
      expect(await write()).toBe(0);
      expect((await rows(FRIDAY)).map((r) => r.id)).toEqual([own]);
      await trashEntry(db, a, own);
      const again = await plan(FRIDAY, 480);
      expect(await write()).toBe(0);
      expect((await rows(FRIDAY)).map((r) => r.id)).toEqual([again]);
      await trashEntry(db, a, again);
      expect((await row(again)).blockId).toBeNull();
      expect(await write()).toBe(0);
    });

    it("by hand and repeated itself, its own repeat not there that day: the one it stood for", async () => {
      // repeated itself, from the day after its own; the morning's repeat came after
      const later = await plan(FRIDAY, 540);
      await repeat(later, every(1230));
      await oats();
      const [morning, evening] = (await readBlocks(db, a)).sort((x, y) =>
        (x.from ?? "").localeCompare(y.from ?? ""),
      );
      expect(evening!.from).toBe(on(3));
      const before = await row(later);
      expect(before.blockId).toBe(evening!.id);
      expect(await write()).toBe(0);
      const out = await recorded(() => trashEntry(db, a, later));
      expect(await write()).toBe(0);
      expect((await row(later)).blockId).toBe(morning!.id);
      expect((await undo(db, a, out.changes)).ok).toBe(true);
      expect(await row(later)).toEqual(before);
      // the same by «Togli i previsti», its own repeat stopped since
      await stopRepeat(db, a, { id: later, ...p });
      expect(await trashPlanned(db, a, [later])).toEqual([later]);
      expect(await write()).toBe(0);
      expect(await write(on(3))).toBe(1);
    });

    it("a repeat stopped: the row it wrote goes with no other's name, that one is still due", async () => {
      await oats();
      const late = await plan(TODAY, 1230);
      await repeat(late, every(1230));
      await write();
      // as when only the evening's is written yet
      const [early] = await rows(FRIDAY);
      expect(await minutes()).toEqual([480, 1230]);
      await db.delete(s.entries).where(eq(s.entries.id, early!.id));
      await stopRepeat(db, a, { id: late, ...p });
      expect(await rows(FRIDAY)).toEqual([]);
      expect(await write()).toBe(1);
      expect(await minutes()).toEqual([480]);
    });

    it("given back from the Cestino: that day's one row of the repeat, as it was", async () => {
      await oats();
      const own = await plan(FRIDAY, 540);
      await trashEntry(db, a, own);
      expect(await restoreEntry(db, a, own)).toBe(true);
      expect(await write()).toBe(0);
      expect(await rows(FRIDAY)).toMatchObject([
        { id: own, status: "planned", source: "typed" },
      ]);
      expect(await minutes()).toEqual([540]);
    });

    it("the repeat's hour changed after", async () => {
      const id = await oats();
      await trashEntry(db, a, await plan(FRIDAY, 540));
      await repeat(id, every(600));
      expect(await write()).toBe(0);
    });

    it("the repeat renamed after, on its page", async () => {
      await oats();
      await trashEntry(db, a, await plan(FRIDAY, 540));
      const [b] = await readBlocks(db, a);
      const r = await act(db, a, "edit", "block", b!.id, { name: "Colazione" });
      expect(r.ok).toBe(true);
      expect(await write()).toBe(0);
    });

    it("by the other ways too: «Togli i previsti», two at once, and the entry's own act", async () => {
      await two();
      const both = [await plan(FRIDAY, 480), await plan(FRIDAY, 1230)];
      expect((await trashPlanned(db, a, both)).sort()).toEqual([...both].sort());
      expect(await write()).toBe(0);
      const own = await plan(TOMORROW, 480);
      expect((await act(db, a, "trash", "meal", own, {})).ok).toBe(true);
      await write(TOMORROW);
      expect(await minutes(TOMORROW)).toEqual([1230]);
    });

    it("another screen wrote that repeat's row meanwhile: the entry goes all the same, unnamed", async () => {
      await oats();
      expect(await write()).toBe(1);
      const own = await plan(FRIDAY, 540);
      const [b] = await readBlocks(db, a);
      const bin = defineVerb({
        name: "bin",
        input: z.string(),
        write: async (w, id) => {
          await w.change(s.entries, eq(s.entries.id, id), { deletedAt: p.at });
          await nameRow(w, id, b!.id);
        },
      });
      expect((await run(db, a, bin, own)).ok).toBe(true);
      expect(await row(own)).toMatchObject({ deletedAt: p.at, blockId: null });
    });
  });

  describe("one planned by hand over it, its foods changed: the repeat's is not put beside it", () => {
    const milk = () => ({
      ...{ itemId: null, productId: null, name: "Latte", quantity: "200", unit: "g" },
      per100: { kcal: "64" },
    });
    const lineOf = async (id: string) =>
      (await db.select().from(s.entryLines).where(eq(s.entryLines.entryId, id)))[0]!.id;
    const block = async () => (await readBlocks(db, a))[0]!.id;

    it.each([
      ["a food added", async (id: string) => !!(await addEntryLine(db, a, id, milk()))],
      [
        "its food taken out",
        async (id: string) => !!(await removeEntryLine(db, a, id, await lineOf(id))),
      ],
    ])("%s; «Annulla» gives it back as it was", async (_, change) => {
      await oats();
      const own = await plan(FRIDAY, 540);
      const before = await row(own);
      const did = await recorded(() => change(own));
      expect((await row(own)).blockId).toBe(await block());
      expect(await write()).toBe(0);
      expect(await write(on(3))).toBe(1);
      expect((await undo(db, a, did.changes)).ok).toBe(true);
      expect(await row(own)).toEqual(before);
    });

    it("the same from its old page, which may tick it; moved to another day it is not there any more", async () => {
      await oats();
      const page = async (day: IsoDate, status: "planned" | "done") => {
        const own = await plan(FRIDAY, 540);
        const startAt = instantAt(day, 540, clock);
        const e = {
          kind: "meal",
          day,
          status,
          startAt,
          endAt: null,
          note: "",
          values: [],
        };
        const lines = [milk()];
        const did = await recorded(() => updateEntry(db, a, own, { ...e, lines }, []));
        expect(did.value).toBe(true);
        return { own, did };
      };
      const kept = await page(FRIDAY, "planned");
      expect(await write()).toBe(0);
      expect((await undo(db, a, kept.did.changes)).ok).toBe(true);
      expect((await row(kept.own)).blockId).toBeNull();
      await db.delete(s.entries).where(eq(s.entries.id, kept.own));
      const ticked = await page(FRIDAY, "done");
      expect(await write()).toBe(0);
      await db.delete(s.entryLines).where(eq(s.entryLines.entryId, ticked.own));
      await db.delete(s.entries).where(eq(s.entries.id, ticked.own));
      const moved = await page(on(5), "planned");
      expect((await row(moved.own)).blockId).toBeNull();
      expect(await write()).toBe(1);
      expect(await write(on(5))).toBe(1);
    });

    it("the repeat changed or stopped after: the one by hand stays as it was", async () => {
      const id = await oats();
      const own = await plan(FRIDAY, 540);
      await addEntryLine(db, a, own, milk());
      await repeat(id, every(600));
      expect(await minutes()).toEqual([540]);
      await stopRepeat(db, a, { id, ...p });
      expect(await minutes()).toEqual([540]);
    });

    it("one eaten, one of another thing, or beside the repeat's own row: no name", async () => {
      await oats();
      const rice = await plan(TOMORROW, 540, await item("food", "Riso"));
      const eaten = await plan(on(3), 540);
      await setEntryStatus(db, a, eaten, "done");
      await write();
      const beside = await plan(FRIDAY, 540);
      for (const id of [rice, eaten, beside]) {
        await addEntryLine(db, a, id, milk());
        expect((await row(id)).blockId).toBeNull();
      }
    });
  });

  it("the reads: none more for a day's input; a deletion asks only for one planned by hand", async () => {
    await oats();
    const count = async (ask: () => Promise<unknown>) => {
      statements = 0;
      await ask();
      return statements;
    };
    const input = () => count(() => readPlanInput(db, a, FRIDAY, clock));
    const plain = await input();
    const [hand, done] = [await plan(FRIDAY, 540), await put(TODAY, "done")];
    const eaten = await count(() => trashEntry(db, a, done));
    const byHand = await count(() => trashEntry(db, a, hand));
    expect(plain).toBe(5);
    expect(await input()).toBe(plain);
    await write(TOMORROW);
    const written = (await rows(TOMORROW))[0]!.id;
    expect(await count(() => trashEntry(db, a, written))).toBe(eaten);
    expect(byHand).toBeGreaterThan(eaten);
  });
});
