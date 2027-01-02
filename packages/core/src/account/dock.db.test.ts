import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readClock } from "../day/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import {
  cleanPins,
  cleanStep,
  dockBack,
  dockLeft,
  dockRow,
  DOCK_STEP,
  saveDock,
  stepBy,
  usualADay,
} from "./dock";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("the dock he edits (PAT-99)", () => {
  it("pins are ids, once each, however many (PAT-40: nothing dropped in silence)", () => {
    expect(cleanPins(null)).toEqual([]);
    expect(cleanPins([id(1), "x", 3, id(1), id(2)])).toEqual([id(1), id(2)]);
    // the steps and the water are things of the dock too (his 29 Nov)
    expect(cleanPins(["water", id(1), "steps", "kcal"])).toEqual([
      "water",
      id(1),
      "steps",
    ]);
    expect(cleanPins(Array.from({ length: 12 }, (_, i) => id(i)))).toHaveLength(12);
  });

  it("the row: his pins in his order, then four guessed assunzioni, the passi, the water last", () => {
    const known = new Set([1, 2, 3, 4, 5, 6].map(id));
    const named = ["steps", "water"];
    expect(dockRow([], [id(1), id(2), id(3), id(4), id(5)], known)).toEqual([
      ...[1, 2, 3, 4].map(id),
      ...named,
    ]);
    expect(dockRow([id(5), id(2)], [id(1), id(2), id(3), id(4)], known)).toEqual([
      ...[5, 2, 1, 3].map(id),
      ...named,
    ]);
    // More pins than four: all of them, no guess.
    expect(dockRow([1, 2, 3, 4, 5].map(id), [id(6)], known)).toEqual([
      ...[1, 2, 3, 4, 5].map(id),
      ...named,
    ]);
    // A pin that is no longer an «assunzione» (archived) is skipped, not shown broken.
    expect(dockRow([id(9), id(2)], [], known)).toEqual([id(2), ...named]);
    // The water has no fixed place: where he put it; what he took out is never guessed back.
    expect(dockRow(["water", id(2)], [id(1)], known, ["steps", id(1)])).toEqual([
      "water",
      id(2),
    ]);
  });

  it("a step is his or the standard: 500 passi (Q-97 (a)), 250 ml", () => {
    expect(cleanStep(null)).toEqual(DOCK_STEP);
    expect(cleanStep({ steps: 340, water: 500 })).toEqual({ steps: 300, water: 500 });
    expect(cleanStep({ steps: 20, water: 330 })).toEqual(DOCK_STEP);
  });

  it("usual times a day: the median of the days he took it, from 3 days up (Q-96 (a), MOD-51)", () => {
    const days = (itemId: string, ns: number[]) => ns.map((n) => ({ itemId, n }));
    const usual = usualADay([
      // his coffee: two in a day on 9 of 36 days — usually one
      ...days(id(1), [...Array(27).fill(1), ...Array(9).fill(2)]),
      ...days(id(2), [2, 2, 3, 2, 1]),
      ...days(id(3), [4, 4]),
    ]);
    expect([usual.get(id(1)), usual.get(id(2)), usual.get(id(3))]).toEqual([1, 2, 1]);
  });

  it("a thing leaves the row when it is done for the day; the passi stay (PAT-99)", () => {
    const row = [id(1), id(2), "steps", "water"];
    const usual = new Map([
      [id(1), 1],
      [id(2), 2],
    ]);
    const day = (taken: [string, number][], had: number, need: number | null = 2.5) => ({
      taken: new Map(taken),
      usual,
      water: { had, need },
    });
    expect(dockLeft(row, day([], 0))).toEqual(row);
    expect(
      dockLeft(
        row,
        day(
          [
            [id(1), 1],
            [id(2), 1],
          ],
          1,
        ),
      ),
    ).toEqual([id(2), "steps", "water"]);
    expect(dockLeft(row, day([[id(2), 2]], 2.5))).toEqual([id(1), "steps"]);
    // with no need known (no sex set) the water is never «done»
    expect(dockLeft(row, day([], 9, null))).toEqual(row);
    // a day with no water at all (an area without food): no chip
    expect(dockLeft(row, { taken: new Map(), usual, water: null })).toEqual([
      id(1),
      id(2),
      "steps",
    ]);
  });

  it("the edit in place (Q-98 (a)): «‹» moves a thing one place earlier, the first stays", () => {
    expect(dockBack(["a", "b", "c"], "c")).toEqual(["a", "c", "b"]);
    expect(dockBack(["a", "b", "c"], "b")).toEqual(["b", "a", "c"]);
    expect(dockBack(["a", "b", "c"], "a")).toEqual(["a", "b", "c"]);
    expect(dockBack(["a", "b"], "z")).toEqual(["a", "b"]);
  });

  it("the edit in place (Q-98 (a)): a step moves a notch inside its range, never past it", () => {
    const s = { steps: 500, water: 250 } as const;
    expect(stepBy(s, "steps", 1)).toEqual({ steps: 600, water: 250 });
    expect(stepBy(s, "steps", -1)).toEqual({ steps: 400, water: 250 });
    expect(stepBy({ ...s, steps: 100 }, "steps", -1)).toBeNull();
    expect(stepBy({ ...s, steps: 5000 }, "steps", 1)).toBeNull();
    expect(stepBy(s, "water", 1)).toEqual({ steps: 500, water: 500 });
    expect(stepBy(s, "water", -1)).toBeNull();
    expect(stepBy({ ...s, water: 500 }, "water", 1)).toBeNull();
  });

  describe("kept in his settings", () => {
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
    const dockIn = async (o: Owner) => (await readClock(db, o)).dock;

    it("saved with no settings row yet, next to what prefs hold, and his alone", async () => {
      const none = { pins: [], off: [], step: DOCK_STEP };
      expect(await dockIn(a)).toEqual(none);
      expect((await saveDock(db, a, { pins: [id(2), id(1)] })).pins).toEqual([
        id(2),
        id(1),
      ]);
      // what was stored before the dock was rethought: a bare list of ids
      await db
        .update(s.settings)
        .set({ prefs: { lunchFrom: 690, dock: [id(2), id(1)] } })
        .where(eq(s.settings.userId, a.id));
      expect(await dockIn(a)).toEqual({ ...none, pins: [id(2), id(1)] });
      const kept = {
        pins: [id(1), "steps"],
        off: ["water"],
        step: { steps: 300, water: 500 as const },
      };
      // what he put back in is no longer out
      expect(await saveDock(db, a, { ...kept, off: ["water", "steps"] })).toEqual(kept);
      expect(await dockIn(a)).toEqual(kept);
      const [row] = await db
        .select({ p: s.settings.prefs })
        .from(s.settings)
        .where(eq(s.settings.userId, a.id));
      expect(row?.p).toEqual({
        lunchFrom: 690,
        dock: kept.pins,
        dockOff: kept.off,
        dockStep: kept.step,
      });
      expect(await dockIn(b)).toEqual(none);
      // a ninth put in, a ninth taken out: both kept, and read back whole
      const many = {
        ...kept,
        pins: Array.from({ length: 9 }, (_, i) => id(i)),
        off: Array.from({ length: 9 }, (_, i) => id(20 + i)),
      };
      expect(await saveDock(db, a, many)).toEqual(many);
      expect(await dockIn(a)).toEqual(many);
      await saveDock(db, a, {});
      expect(await dockIn(a)).toEqual(none);
    });
  });
});
