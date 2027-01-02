// DT-67, W-233 (7): when the day goes to the band's app, on a made-up phone.
import { describe, expect, it, vi } from "vitest";
import { handOf, storeOf } from "./test-hand";
import {
  bandIn,
  left,
  MOST_A_DAY,
  printOfDay,
  turnWrist,
  wristKept,
  type WristDay,
} from "./wrist";

const TO = "AA:BB:CC:DD:EE:01";
const day = (more: Partial<WristDay> = {}): WristDay => ({
  t: "day",
  v: 1,
  d: "2027-01-02",
  q: 240,
  at: 600,
  p: [[1215, "dinner", "Riso e pollo", "567 kcal"]],
  x: [],
  g: 100,
  k: [1000, 900, 567],
  ...more,
});
const at = (hhmm: string, on = "2027-01-02") => new Date(`${on}T${hhmm}:00`);

/** A phone with the switch on, its day and its clock in the test's hand. */
function phone(on = true) {
  const kept = wristKept("me", storeOf(new Map()));
  if (on) turnWrist(kept, TO);
  const it = { day: day() as WristDay | null, now: at("10:00"), ok: true };
  const show = vi.fn(async (_o: { device: string; appId: string; payload: string }) =>
    it.ok ? { ok: true as const } : { ok: false as const, reason: "absent" as const },
  );
  const read = vi.fn(async () => it.day);
  const leave = (hhmm: string, on?: string) => {
    it.now = at(hhmm, on);
    return left({ show, read, kept, now: () => it.now });
  };
  return { it, kept, show, read, leave };
}

describe("the day sent to the band's app (DT-67)", () => {
  it("off as it comes: the day is not even read", async () => {
    const p = phone(false);
    await p.leave("10:00");
    expect(p.read).not.toHaveBeenCalled();
    expect(p.show).not.toHaveBeenCalled();
  });
  it("one message is the whole day, to the user's band and our app", async () => {
    const p = phone();
    await p.leave("10:00");
    expect(p.show.mock.calls).toEqual([
      [{ device: TO, appId: "dev.lifeos.app", payload: JSON.stringify(day()) }],
    ]);
  });
  it("only when something changed; the hour, the use and the gap alone are no change", async () => {
    const p = phone();
    await p.leave("10:00");
    p.it.day = day({ at: 700, g: 60, k: [1000, 940, 567] });
    await p.leave("11:40");
    expect(p.show).toHaveBeenCalledTimes(1);
    p.it.day = day({ k: [1100, 940, 567] });
    await p.leave("12:00");
    expect(p.show).toHaveBeenCalledTimes(2);
    // the day turned: another day, with the same things
    p.it.day = day({ k: [1100, 940, 567], d: "2027-01-03" });
    await p.leave("08:00", "2027-01-03");
    expect(p.show).toHaveBeenCalledTimes(3);
  });
  it.each([
    ["22:59", 1],
    ["23:00", 0],
    ["03:30", 0],
    ["06:59", 0],
    ["07:00", 1],
  ])("never at night: at %s, %i", async (hhmm, n) => {
    const p = phone();
    await p.leave(hhmm);
    expect(p.show).toHaveBeenCalledTimes(n);
  });
  it("ten minutes apart, and a most a day", async () => {
    const p = phone();
    const change = (n: number) => (p.it.day = day({ w: [n, 2000] }));
    await p.leave("10:00");
    change(1);
    await p.leave("10:09");
    expect(p.show).toHaveBeenCalledTimes(1);
    await p.leave("10:10");
    expect(p.show).toHaveBeenCalledTimes(2);
    for (let n = 2; n < 40; n += 1) {
      change(n);
      await p.leave(`${11 + Math.floor(n / 4)}:${(n % 4) * 15 || "00"}`);
    }
    expect(p.show).toHaveBeenCalledTimes(MOST_A_DAY);
    await p.leave("09:00", "2027-01-03");
    expect(p.show).toHaveBeenCalledTimes(MOST_A_DAY + 1);
  });
  it("turned off while the day is read: nothing goes", async () => {
    const p = phone();
    p.read.mockImplementation(async () => (turnWrist(p.kept, null), day()));
    await p.leave("10:00");
    expect(p.show).not.toHaveBeenCalled();
    expect(p.kept.get().to).toBeNull();
  });
  it("not given to Gadgetbridge: the next leaving tries again, and off stays off", async () => {
    const p = phone();
    p.it.ok = false;
    await p.leave("10:00");
    p.it.ok = true;
    await p.leave("10:01");
    expect(p.show).toHaveBeenCalledTimes(2);
    p.show.mockImplementation(
      async () => (
        turnWrist(p.kept, null),
        { ok: false as const, reason: "absent" as const }
      ),
    );
    p.it.day = day({ w: [1, 2] });
    await p.leave("10:30");
    expect(p.kept.get().to).toBeNull();
  });
  it("two leavings together send once; off and on again sends the same day anew", async () => {
    const p = phone();
    await Promise.all([p.leave("10:00"), p.leave("10:00")]);
    expect(p.show).toHaveBeenCalledTimes(1);
    turnWrist(p.kept, null);
    turnWrist(p.kept, TO);
    await p.leave("10:01");
    expect(p.show).toHaveBeenCalledTimes(2);
  });
  it("no day to read, or a store that refuses: nothing goes", async () => {
    const p = phone();
    p.it.day = null;
    await p.leave("10:00");
    expect(p.show).not.toHaveBeenCalled();
    p.it.day = day();
    const full = {
      ...p.kept,
      set: () =>
        void (() => {
          throw new Error("full");
        })(),
    };
    await expect(
      left({ show: p.show, read: p.read, kept: full, now: () => p.it.now }),
    ).rejects.toThrow("full");
    expect(p.show).not.toHaveBeenCalled();
  });
  it("the phone keeps a print, never a fact of the day (DT-60)", async () => {
    const held = new Map<string, string>();
    const kept = wristKept("me", storeOf(held));
    turnWrist(kept, TO);
    const show = async () => ({ ok: true as const });
    await left({ show, read: async () => day(), kept, now: () => at("10:00") });
    expect([...held.values()].join()).not.toMatch(/Riso|567/);
    expect(kept.get().print).toBe(printOfDay(day()));
  });
});

describe("which band (DT-67)", () => {
  const withBands = (rows: [string, string][] | null) => {
    const { hand } = handOf(["none"]);
    if (rows)
      hand.rows = async () => ({
        ok: true,
        name: null,
        size: null,
        at: null,
        ms: { copy: 0, check: 0, read: 0 },
        lists: { bands: { columns: ["IDENTIFIER", "TYPE_NAME"], rows } },
      });
    return bandIn(hand);
  };
  it("the one Band 10 of the file, whatever else is there", async () => {
    const other: [string, string] = ["AA:BB:CC:DD:EE:02", "GALAXY_BUDS"];
    expect(await withBands([other, [TO.toLowerCase(), "MIBAND10"]])).toEqual({ to: TO });
    expect(await withBands([other])).toEqual({ no: "none" });
    expect(await withBands(null)).toEqual({ no: "file" });
  });
  it("two: none is guessed", async () => {
    const two: [string, string][] = [
      [TO, "MIBAND10"],
      ["AA:BB:CC:DD:EE:03", "MIBAND10"],
    ];
    expect(await withBands(two)).toEqual({ no: "many" });
  });
});
