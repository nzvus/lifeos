// BD-40, W-256: what a day's steps read when the band's row and the user's own readings are both
// there. Every number here is made up: the repo is public.
import { describe, expect, it } from "vitest";
import { totalByDay } from "../engines/signals";
import { seeded } from "../verbs/property";
import { countsRead, sealOf, stepsRead, type StepsRow } from ".";
import { minutes, read, sec } from "./test-band";
import { sleepRows, stepCounts, withoutKept } from "./items";

const DAY = "2026-06-10";
// 100 steps at 08:30, 200 at 12:30, 50 at 18:30 (UTC); the band knows up to 20:00
const [fact] = read({
  minutes: minutes("2026-06-10T04:00Z", "2026-06-10T20:00Z", {
    "2026-06-10T08:30Z": 100,
    "2026-06-10T12:30Z": 200,
    "2026-06-10T18:30Z": 50,
  }),
});
const band: StepsRow = { day: DAY, at: null, steps: 350, band: sealOf(fact!) };
const typed = (at: string | null, steps: number): StepsRow => ({
  day: DAY,
  at: at === null ? null : new Date(`${DAY}T${at}Z`),
  steps,
});
const says = (...rows: StepsRow[]) =>
  stepsRead(rows).flatMap((r) =>
    r.steps === null ? [] : [[r.at?.toISOString().slice(11, 16) ?? null, r.steps]],
  );
const total = (...rows: StepsRow[]) =>
  totalByDay(
    countsRead(
      rows.map((r) => ({
        day: r.day,
        n: r.steps!,
        at: r.at?.getTime() ?? null,
        band: r.band,
      })),
    ),
  );

describe("steps: a correction of the user's wins, the band goes on from it (BD-40)", () => {
  it("no typed one: the band's", () => {
    expect(says(band)).toEqual([
      ["08:00", 0],
      ["09:00", 100],
      ["12:00", 100],
      ["13:00", 300],
      ["18:00", 300],
      ["19:00", 350],
      ["20:00", 350],
    ]);
    expect(total(band)).toEqual([expect.objectContaining({ day: DAY, n: 350 })]);
  });

  it("a typed count with no hour is the day's total, alone, before or after the band's row", () => {
    for (const rows of [
      [band, typed(null, 900)],
      [typed(null, 900), band],
      [typed("10:00", 40), typed(null, 900), band],
    ])
      expect(total(...rows)).toEqual([expect.objectContaining({ day: DAY, n: 900 })]);
    expect(says(band, typed("10:00", 40), typed(null, 900))).toEqual([[null, 900]]);
  });

  it("the no-hour total wins only where the typed ones alone read it, as with no band", () => {
    const [closing, later] = [typed(null, 5000), typed("17:00", 6500)];
    expect(total(closing, later)[0]!.n).toBe(6500);
    // 50 steps of the band's after 17:00
    expect(total(closing, later, band)[0]!.n).toBe(6550);
    expect(total(typed(null, 7000), later, band)[0]!.n).toBe(7000);
  });

  it("a typed count with an hour sets the count there; the band's later hours go on from it", () => {
    // 100 by 10:00 for the band; the user says 400: 300 more from there on
    expect(says(band, typed("10:00", 400))).toEqual([
      ["10:00", 400],
      ["08:00", 0],
      ["09:00", 100],
      ["12:00", 400],
      ["13:00", 600],
      ["18:00", 600],
      ["19:00", 650],
      ["20:00", 650],
    ]);
    // fewer, too
    expect(total(band, typed("10:00", 30))[0]!.n).toBe(280);
    // two corrections: each from its own moment
    expect(total(band, typed("10:00", 400), typed("14:00", 1000))[0]!.n).toBe(1050);
  });

  it("a count read off the wrist inside an hour changes nothing", () => {
    // between 12:00 and 13:00 the band went from 100 to 300: 250 is one of its own
    expect(total(band, typed("12:40", 250))[0]!.n).toBe(350);
    // 500 is 200 over the most the hour allows
    expect(total(band, typed("12:40", 500))[0]!.n).toBe(550);
  });

  it("a correction after all the band knows stands, and moves on when the band does", () => {
    expect(total(band, typed("21:00", 500))[0]!.n).toBe(500);
    const [later] = read({
      minutes: minutes("2026-06-10T04:00Z", "2026-06-10T23:00Z", {
        "2026-06-10T08:30Z": 100,
        "2026-06-10T12:30Z": 200,
        "2026-06-10T18:30Z": 50,
        "2026-06-10T22:10Z": 30,
      }),
    });
    const now = { ...band, steps: 380, band: sealOf(later!) };
    expect(total(now, typed("21:00", 500))[0]!.n).toBe(530);
  });

  it("steps with no known hour count from the end of the stretch they may be in", () => {
    const hours = Array<number | null>(24).fill(0);
    hours[6] = 100;
    const [from, to] = [sec("2026-06-10T02:00Z"), sec("2026-06-11T02:00Z")];
    const lost = { steps: 40, from: from + 10 * 3600, to: from + 12 * 3600 };
    const text = JSON.stringify({ print: "x", whole: true, from, to, hours, lost });
    const row = { ...band, steps: 140, band: text };
    expect(says(row)).toEqual([
      ["08:00", 0],
      ["09:00", 100],
      ["02:00", 140],
    ]);
    const atEnd = JSON.stringify({
      ...JSON.parse(text),
      lost: { steps: 40, from: to, to: to + 3600 },
    });
    expect(says({ ...row, band: atEnd }).at(-1)).toEqual([null, 140]);
  });

  it("random days: the count never drops, ends at the band's plus what the user moved", () => {
    const r = seeded(657);
    let moved = 0;
    for (let i = 0; i < 300; i++) {
      const steps = Object.fromEntries(
        Array.from({ length: r.int(1, 20) }, () => [
          new Date((sec("2026-06-10T04:00Z") + r.int(0, 900) * 60) * 1000).toISOString(),
          r.int(1, 90),
        ]),
      );
      const [f] = read({
        minutes: minutes("2026-06-10T04:00Z", "2026-06-10T19:00Z", steps),
      });
      const own = { ...band, steps: f!.values["steps"]!, band: sealOf(f!) };
      const minute = r.int(0, 899);
      const at = new Date((sec("2026-06-10T04:00Z") + minute * 60) * 1000);
      // what the band had counted by then, to the minute: typed, it moves nothing
      const had = Object.entries(steps)
        .filter(([k]) => Date.parse(k) < at.getTime())
        .reduce((a, [, n]) => a + n, 0);
      const same = { day: DAY, at, steps: had };
      expect(total(own, same)[0]!.n).toBe(own.steps);
      // far over it: the day grows, and later hours only add
      const by = r.int(2000, 5000);
      const more = { day: DAY, at, steps: had + by };
      const day = total(own, more)[0]!.n;
      expect(day).toBeGreaterThanOrEqual(had + by);
      expect(day).toBeLessThanOrEqual(own.steps + by);
      if (day > had + by) moved++;
      const after = says(own, more)
        .filter(([t]) => t !== null && String(t) > at.toISOString().slice(11, 16))
        .map(([, n]) => Number(n));
      expect(after).toEqual([...after].sort((a, b) => a - b));
      for (const n of after) expect(n).toBeGreaterThanOrEqual(had + by);
    }
    expect(moved).toBeGreaterThan(100);
  });

  it("two bands on a day are never added: the larger", () => {
    expect(total(band, { ...band, steps: 90 })[0]!.n).toBe(350);
  });

  it("a day with no row of the band's is the very rows given, another day beside it too", () => {
    const other = { day: "2026-06-09", at: null, steps: 7 };
    const rows = [typed("10:00", 5), typed(null, 3), other];
    expect(stepsRead(rows)).toBe(rows);
    expect(stepsRead([other, band])[0]).toBe(other);
  });
});

describe("a day's voci (`items.ts`)", () => {
  const state = { class: "state", key: "sleep", fields: [], family: "sleep" } as never;
  const span = (from: string, to: string, text?: string) => ({
    kind: state,
    status: "done" as const,
    start: new Date(from),
    end: new Date(to),
    minute: 0,
    values: text ? { bandRead: text } : {},
  });
  const text = JSON.stringify({ print: "x", whole: true, minutes: {} });
  const theirs = span("2026-06-10T21:00Z", "2026-06-11T05:00Z");
  const close = span("2026-06-10T21:10Z", "2026-06-11T05:10Z", text);
  const far = span("2026-06-10T19:00Z", "2026-06-11T05:10Z", text);

  it("one of the two nights is read, the other kept; apart, the night says they differ", () => {
    expect(sleepRows([theirs, close], [])).toMatchObject({
      read: [close],
      kept: [theirs],
      differ: [],
    });
    expect(sleepRows([theirs, far], [])).toMatchObject({
      read: [theirs],
      kept: [far],
      differ: [far],
    });
    expect(withoutKept([theirs, close])).toEqual([close]);
    const old = [theirs];
    expect(withoutKept(old)).toBe(old);
  });

  it("a nap typed soon after the night does not make the two nights differ", () => {
    const nap = span("2026-06-11T06:20Z", "2026-06-11T06:50Z");
    expect(sleepRows([theirs, nap, close], [])).toMatchObject({
      read: [nap, close],
      kept: [theirs],
      differ: [],
    });
    // the first half of a night the band did not see is no nap: they differ
    const half = span("2026-06-10T17:10Z", "2026-06-10T20:40Z");
    expect(sleepRows([half, theirs, close], []).differ).toEqual([close]);
  });

  it("the band's night read both around the day and in it is one", () => {
    const again = { start: close.start, end: close.end, band: text };
    expect(sleepRows([close], [again]).pieces).toEqual([
      { start: close.start, end: close.end },
    ]);
  });

  it("the counts of a day with no band are its readings by the minute", () => {
    const i = { start: null, minute: 600, values: { steps: 5 } };
    expect(stepCounts(DAY, [i as never])).toEqual([{ day: DAY, n: 5, at: 600 }]);
  });
});
