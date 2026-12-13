import { describe, expect, it } from "vitest";
import { caffeineLeft } from "../../food/compounds";
import {
  decayAt,
  increments,
  totalByDay,
  motionSpans,
  onceEach,
  rateAt,
  readingAt,
  readingTotal,
  spreadBy,
  sumAt,
  track,
  type Part,
} from "./level";

const h = (hh: number, mm = 0) => hh * 60 + mm;

describe("the signals' engine: a level from its parts (MOD-65)", () => {
  it("by sum: the parts up to that minute, a span spread over its time", () => {
    const water: Part[] = [
      { at: h(8), amount: 250 },
      { at: h(13), amount: 500 },
      { at: h(18), end: h(19), amount: 600 },
    ];
    expect(sumAt(water, h(7))).toBe(0);
    expect(sumAt(water, h(13))).toBe(750);
    expect(sumAt(water, h(18, 30))).toBe(1050);
    expect(sumAt(water, h(23))).toBe(1350);
    expect(spreadBy({ at: h(9), end: h(9), amount: 5 }, h(9))).toBe(5);
  });

  it("the total on the frame equals the parts, at every minute after the last (MOD-65 WHEN 1)", () => {
    const parts: Part[] = [
      { at: h(8), amount: 420 },
      { at: h(12), end: h(13), amount: 800 },
    ];
    const total = parts.reduce((a, p) => a + p.amount, 0);
    for (const m of [h(13), h(20), h(28)]) expect(sumAt(parts, m)).toBe(total);
  });

  it("by decay: the engine gives caffeine's own formula (FD-61: half every 5 h)", () => {
    const day = new Date("2026-11-23T00:00:00Z").getTime();
    const doses = [
      { at: new Date(day + h(8) * 60_000), mg: 80 },
      { at: new Date(day + h(15) * 60_000), mg: 160 },
    ];
    const parts = doses.map((d) => ({
      at: (d.at.getTime() - day) / 60_000,
      amount: d.mg,
    }));
    for (const m of [h(7), h(8), h(13), h(23, 30)])
      expect(decayAt(parts, m, 300)).toBeCloseTo(
        caffeineLeft(doses, new Date(day + m * 60_000)),
        9,
      );
    expect(decayAt(parts, h(13), 300)).toBeCloseTo(40, 9);
  });

  it("by rate: time × a rate from the frame's start, plus its parts", () => {
    const session: Part[] = [{ at: h(18), end: h(19), amount: 300 }];
    expect(rateAt(1.5, h(4), session, h(4))).toBe(0);
    expect(rateAt(1.5, h(4), session, h(14))).toBe(900);
    expect(rateAt(1.5, h(4), session, h(18, 30))).toBe(1.5 * 870 + 150);
    expect(rateAt(1.5, h(4), session, h(28))).toBe(1.5 * 1440 + 300);
  });
});

describe("passi by reading (BD-40)", () => {
  const readings = [
    { at: h(14, 10), amount: 4200 },
    { at: h(23), amount: 10300 },
  ];

  it("the last reading up to that hour, never summed; the step between two is the increment", () => {
    expect(readingAt(readings, [], h(9))).toBe(0);
    expect(readingAt(readings, [], h(15))).toBe(4200);
    expect(readingAt(readings, [], h(23))).toBe(10300);
    expect(readingTotal(readings, [])).toBe(10300);
    expect(increments(readings).map((r) => r.step)).toEqual([4200, 6100]);
  });

  it("a reading under 15 min after the one before replaces it (Q-186); 15 min apart, both stay", () => {
    const typo = [
      { at: h(13, 42), amount: 3000 },
      { at: h(13, 43), amount: 6000 },
    ];
    expect(increments(typo).map((r) => [r.at, r.step])).toEqual([[h(13, 43), 6000]]);
    const apart = [
      { at: h(13, 0), amount: 3000 },
      { at: h(13, 15), amount: 6000 },
    ];
    expect(increments(apart).map((r) => r.step)).toEqual([3000, 3000]);
  });

  it("a reading with no hour is the day's closing total and is not placed (R2)", () => {
    const closing = [{ at: null, amount: 9000 }];
    expect(readingAt(closing, [], h(22))).toBe(0);
    expect(readingTotal(closing, [])).toBe(9000);
    expect(increments(closing)).toEqual([]);
  });

  it("a span on foot details the readings: placed in time, never added (BD-43)", () => {
    // his 4 Nov: a reading of 10 000, a walk of 1 200 m ≈ 1 580 steps
    const walk: Part[] = [{ at: h(17, 18), end: h(17, 35), amount: 1580 }];
    const day = [{ at: null, amount: 10000 }];
    expect(readingTotal(day, walk)).toBe(10000);
    expect(readingAt(day, walk, h(17, 35))).toBe(1580);
  });

  it("the spans hold more than the last reading: the day's total is theirs (Q-90 (a))", () => {
    // his 1 Oct: 4 250 read, a run of 60 min = 9 900 steps
    const run: Part[] = [{ at: h(18), end: h(19), amount: 9900 }];
    expect(readingTotal([{ at: null, amount: 4250 }], run)).toBe(9900);
  });

  it("no reading: the spans count alone; none of either: no steps (R6, PRD-22)", () => {
    expect(readingTotal([], [{ at: h(8), end: h(8, 20), amount: 1500 }])).toBe(1500);
    expect(readingTotal([], [])).toBeNull();
  });

  it("spans on foot that overlap count once, the longer (R4)", () => {
    // his 4 Nov: the same trip logged twice, and a walk that starts inside it
    const spans: Part[] = [
      { at: h(16, 51), end: h(17, 31), amount: 988 },
      { at: h(16, 51), end: h(17, 31), amount: 988 },
      { at: h(17, 18), end: h(17, 35), amount: 1580 },
    ];
    expect(onceEach(spans)).toHaveLength(1);
    expect(readingTotal([], spans)).toBe(988);
  });
});

describe("a period's readings of a running total (BD-40)", () => {
  it("one a day, the largest of the readings with no hour; never their sum", () => {
    expect(
      totalByDay([
        { day: "2026-11-23", n: 4200 },
        { day: "2026-11-24", n: 9000 },
        { day: "2026-11-23", n: 11000 },
      ]),
    ).toEqual([
      { day: "2026-11-23", n: 11000 },
      { day: "2026-11-24", n: 9000 },
    ]);
  });

  it("with hours, the last reading: a count typed again lower corrects the taps (ACT-19)", () => {
    const day = "2026-11-29";
    expect(
      totalByDay([
        { day, n: 4200, at: 600 },
        { day, n: 5200, at: 720 },
        // the phone said 4 900: one tap too many, corrected
        { day, n: 4900, at: 725 },
      ]),
    ).toEqual([{ day, n: 4900, at: 725 }]);
    // the closing number, when it holds more than the last placed one (BD-40)
    expect(
      totalByDay([
        { day, n: 4900, at: 725 },
        { day, n: 9000, at: null },
      ]),
    ).toEqual([{ day, n: 9000, at: null }]);
  });
});

describe("movimento as a state (OBJ-48, BD-45)", () => {
  const frame = { at: h(4), end: h(28) };

  it("in moto inside a span, fermo or in moto between two readings, else non so", () => {
    const got = motionSpans(
      [{ at: h(18), end: h(19) }],
      [
        { at: h(9), amount: 500 },
        { at: h(13), amount: 700 },
        { at: h(17), amount: 6000 },
      ],
      [],
      frame,
    );
    expect(got).toEqual([
      { at: h(4), end: h(9), state: "unknown" },
      { at: h(9), end: h(13), state: "still" },
      { at: h(13), end: h(17), state: "moving" },
      { at: h(17), end: h(18), state: "unknown" },
      { at: h(18), end: h(19), state: "moving" },
      { at: h(19), end: h(28), state: "unknown" },
    ]);
  });

  it("the steps of a span on foot are not counted twice between two readings", () => {
    const walk = { at: h(10), end: h(10, 30), amount: 3000 };
    const got = motionSpans(
      [walk],
      [
        { at: h(9), amount: 1000 },
        { at: h(13), amount: 4100 },
      ],
      [walk],
      frame,
    );
    expect(got.filter((s) => s.at >= h(9) && s.end <= h(13))).toEqual([
      { at: h(9), end: h(10), state: "still" },
      { at: h(10), end: h(10, 30), state: "moving" },
      { at: h(10, 30), end: h(13), state: "still" },
    ]);
  });

  it("one closing number a day says nothing of when: non so (his 44 of 50 days)", () => {
    expect(motionSpans([], [{ at: null, amount: 9000 }], [], frame)).toEqual([
      { at: h(4), end: h(28), state: "unknown" },
    ]);
  });
});

describe("a level as a line to draw (VIS-64)", () => {
  it("a point at every cut inside the frame, its ends included", () => {
    const parts: Part[] = [
      { at: h(8), amount: 1 },
      { at: h(30), amount: 5 },
    ];
    expect(
      track(
        (m) => sumAt(parts, m),
        parts.map((p) => p.at),
        h(4),
        h(28),
      ),
    ).toEqual([
      [h(4), 0],
      [h(8), 1],
      [h(28), 1],
    ]);
  });
});
