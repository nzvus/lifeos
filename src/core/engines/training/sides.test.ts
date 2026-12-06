import { describe, expect, it } from "vitest";
import { isPair, nextPosition, pairSides } from "./sides";

const row = (
  position: number,
  side: "left" | "right" | null,
  reps: number,
  more: {
    warmup?: boolean;
    rir?: number | null;
    startedAt?: number;
    endedAt?: number;
  } = {},
) => ({
  position,
  side,
  reps,
  loadKg: "10.00",
  durationS: null,
  rir: more.rir ?? null,
  warmup: more.warmup ?? false,
  startedAt: more.startedAt ?? null,
  endedAt: more.endedAt ?? null,
});

describe("TR-13 one side at a time: two rows read as one serie", () => {
  // his 5 Dec: Cable lateral raise, 12 · 11 · 10 at 10 kg, a side at a time
  const his = [
    row(0, "left", 12, { startedAt: 0, endedAt: 40 }),
    row(1, "right", 12, { startedAt: 50, endedAt: 90, rir: 2 }),
    row(2, "left", 11, { startedAt: 180, endedAt: 215 }),
    row(3, "right", 10, { startedAt: 225, endedAt: 262, rir: 1 }),
    row(4, "left", 10, { startedAt: 350, endedAt: 380 }),
    row(5, "right", 10, { startedAt: 390, endedAt: 425, rir: 0 }),
  ];

  it("six rows are three serie, each from sx's start to dx's end, with no side", () => {
    const series = pairSides(his);
    expect(series.map((s) => [s.position, s.startedAt, s.endedAt, s.side])).toEqual([
      [0, 0, 90, null],
      [2, 180, 262, null],
      [4, 350, 425, null],
    ]);
  });

  it("a serie's reps are what both sides reached; the RIR is the one said after the pair", () => {
    const series = pairSides(his);
    expect(series.map((s) => s.reps)).toEqual([12, 10, 10]);
    expect(series.map((s) => s.rir)).toEqual([2, 1, 0]);
    // each side's own numbers stay on the serie, sx first
    expect(series[1]!.sides?.map((x) => x.reps)).toEqual([11, 10]);
  });

  it("rows out of order are sorted first; the rows given are not changed", () => {
    const mixed = [his[1]!, his[0]!];
    expect(pairSides(mixed)).toHaveLength(1);
    expect(mixed[0]).toBe(his[1]);
    expect(his[0]!.side).toBe("left");
  });

  it("only sx then dx at the next position, of the same kind, is a pair", () => {
    expect(isPair(row(0, "left", 8), row(1, "right", 8))).toBe(true);
    expect(isPair(row(0, "right", 8), row(1, "left", 8))).toBe(false);
    expect(isPair(row(0, "left", 8), row(2, "right", 8))).toBe(false);
    expect(isPair(row(0, "left", 8, { warmup: true }), row(1, "right", 8))).toBe(false);
    expect(isPair(row(0, "left", 8), undefined)).toBe(false);
    // a serie of both sides together, and an imported side with no twin, stay as they are
    const alone = [row(0, null, 8), row(1, null, 8), row(2, "left", 6)];
    expect(pairSides(alone)).toEqual(alone);
  });

  it("a row read without its numbers still folds (the week's count)", () => {
    const thin = his.map(({ position, side, warmup }) => ({ position, side, warmup }));
    expect(pairSides(thin)).toHaveLength(3);
  });

  it("the next serie goes after a pair's dx row", () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([{ position: 0 }, { position: 1 }])).toBe(2);
    expect(nextPosition(pairSides(his))).toBe(6);
  });
});
