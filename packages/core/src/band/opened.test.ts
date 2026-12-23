// BD-40, BD-44 (W-256): what an opened row draws adds up to the number the row shows, or is not
// there. Made-up rows.
import { describe, expect, it } from "vitest";
import { item } from "../day/test-day";
import { openedNight, openedSteps, SEAL, sealOf, stepCounts, type Fact } from ".";
import { day, minutes, night, read } from "./test-band";

/** A fact as the entry the day holds. */
const entryOf = (f: Fact) =>
  item(f.kind, {
    start: f.startAt,
    end: f.endAt,
    values: {
      ...Object.fromEntries(Object.entries(f.values).map(([k, n]) => [k, String(n)])),
      [SEAL]: sealOf(f),
    },
  });
const walked = { "2026-06-11T06:10Z": 300, "2026-06-11T11:10Z": 900 };
const stepsOf = (more: Parameters<typeof read>[0]) =>
  entryOf(read(more).find((f) => f.kind === "steps" && f.day === "2026-06-11")!);
const sum = (hours: (number | null)[]) => hours.reduce<number>((a, n) => a + (n ?? 0), 0);

describe("a day's steps by the hour (BD-40)", () => {
  // 04:00 in Rome: the day's start
  const from = Date.parse("2026-06-11T02:00Z") / 1000;

  it("a whole day: 24 hours from the day's start, their sum the row's count", () => {
    const i = stepsOf({
      minutes: minutes("2026-06-11T00:00Z", "2026-06-12T03:00Z", walked),
    });
    const o = openedSteps(i)!;
    expect([o.from, o.to]).toEqual([from, from + 24 * 3600]);
    expect(o.hours).toHaveLength(24);
    expect([o.hours[4], o.hours[9]]).toEqual([300, 900]);
    expect(sum(o.hours)).toBe(Number(i.values["steps"]));
    expect(o).not.toHaveProperty("lost");
  });

  it("an hour still, 0; an hour the file does not hold, null", () => {
    const o = openedSteps(
      stepsOf({
        minutes: [
          ...minutes("2026-06-11T02:00Z", "2026-06-11T07:00Z", walked),
          ...minutes("2026-06-11T09:00Z", "2026-06-11T12:30Z", walked),
        ],
      }),
    )!;
    expect(o.hours).toEqual([0, 0, 0, 0, 300, null, null, 0, 0, 900, 0]);
    // known up to half past two: the last hour is half of one
    expect(o.to).toBe(from + 10.5 * 3600);
  });

  it("steps lost are said apart: hours + lost = the count (never a guessed hour)", () => {
    const i = stepsOf({
      minutes: [
        ...minutes("2026-06-10T22:00Z", "2026-06-11T07:00Z", walked),
        ...minutes("2026-06-11T09:00Z", "2026-06-12T03:00Z", walked),
      ],
      days: [day("2026-06-10T22:00Z", 1500, {}, 8)],
    });
    const o = openedSteps(i)!;
    expect(i.values["steps"]).toBe("1500");
    expect(o.lost).toMatchObject({ steps: 300 });
    expect(sum(o.hours) + o.lost!.steps).toBe(1500);
  });

  it("the user typed too: the hours stay the band's row's, whatever the day reads", () => {
    const band = stepsOf({
      minutes: minutes("2026-06-11T00:00Z", "2026-06-12T03:00Z", walked),
    });
    const typed = item("steps", { values: { steps: "8000" } });
    // the day reads the typed total alone; the band's row still says 1200, and its hours make it
    expect(stepCounts("2026-06-11", [band, typed]).map((r) => r.n)).toEqual([8000]);
    expect(sum(openedSteps(band)!.hours)).toBe(Number(band.values["steps"]));
    expect(openedSteps(typed)).toBeNull();
  });

  it("hours that do not make the count shown are not passed off as it", () => {
    const i = stepsOf({
      minutes: minutes("2026-06-11T00:00Z", "2026-06-12T03:00Z", walked),
    });
    expect(openedSteps({ values: { ...i.values, steps: "5000" } })).toBeNull();
    expect(openedSteps({ values: { [SEAL]: i.values[SEAL]! } })).toBeNull();
    expect(
      openedSteps({ values: { steps: "5000", [SEAL]: "not a text of its" } }),
    ).toBeNull();
  });
});

describe("a night's minutes (BD-44)", () => {
  const of = (more: Parameters<typeof night>[2]) =>
    entryOf(
      read({ nights: [night("2026-06-10T21:00Z", "2026-06-11T05:00Z", more)] })[0]!,
    );

  it("the four as given, and the rest of the night said apart", () => {
    expect(openedNight([of({})], 480)).toEqual({
      of: "sleep",
      minutes: { awakeMin: 5, deepMin: 60, lightMin: 200, remMin: 90 },
      unsaid: 125,
    });
  });

  it("one not given is not 0; none given, nothing", () => {
    const o = openedNight([of({ remMin: null, awakeMin: 0 })], 480)!;
    expect(o.minutes).toEqual({ awakeMin: 0, deepMin: 60, lightMin: 200 });
    const none = { awakeMin: null, deepMin: null, lightMin: null, remMin: null };
    expect(openedNight([of(none)], 480)).toBeNull();
    expect(openedNight([item("sleep")], 480)).toBeNull();
  });

  it("a night in pieces: the phases together; a typed piece is in what the band did not say", () => {
    const o = openedNight([of({}), of({ remMin: null }), item("sleep")], 1100)!;
    expect(o.minutes).toEqual({ awakeMin: 10, deepMin: 120, lightMin: 400, remMin: 90 });
    expect(o.unsaid).toBe(1100 - 620);
  });

  it("a night the user cut shorter than its phases has none; a rounded minute is no cut", () => {
    expect(openedNight([of({})], 300)).toBeNull();
    expect(openedNight([of({})], 353)).toMatchObject({ unsaid: 0 });
  });
});
